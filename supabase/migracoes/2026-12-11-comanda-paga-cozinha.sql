-- ============================================================
--  2026-12-11 · Comanda paga: cozinha ainda marca o andamento
--  Antes: comanda paga ficava travada para cozinha e garçom (nem
--  "começar" nem "entregue"), o que prendia na cozinha os pedidos
--  recebidos na hora de enviar ("Enviar e receber agora").
--  Agora: numa comanda paga, quem não é Administrador só muda o
--  andamento da cozinha e da entrega (status, itens entregues,
--  horários). Valores, itens, preços, nome e cancelar continuam
--  só com o Administrador.
--  Não muda nenhum dado. Só troca a função do gatilho.
-- ============================================================
begin;
-- o que pode mudar numa comanda já paga (andamento da cozinha e da entrega)
create or replace function privado.campos_entrega() returns text[] language sql immutable set search_path = public as $$
  select array['itens', 'status', 'pronto_em', 'entregue_em', 'entregue_por', 'entrega', 'saiu_em', 'concluido_em', 'versao']
$$;
-- itens sem as marcas de entrega: o resto (produto, preço, quantidade, opções) não pode mudar
create or replace function privado.itens_sem_marcas(i jsonb) returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg((e - 'entregue' - 'novo') order by o), '[]'::jsonb)
  from jsonb_array_elements(coalesce(i, '[]'::jsonb)) with ordinality as t(e, o)
$$;
create or replace function privado.proteger_pagamento()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(privado.meu_papel(), '') in ('admin', 'caixa') then return new; end if;
  if tg_op = 'INSERT' then
    if new.pago or new.caixa_id is not null or coalesce(new.desconto, 0) <> 0 then
      raise exception 'Só o Administrador recebe pagamentos';
    end if;
  elsif old.pago then
    -- comanda paga: cozinha e garçom ainda marcam o andamento e a entrega, nada de valores nem itens
    if (to_jsonb(new) - privado.campos_entrega()) is distinct from (to_jsonb(old) - privado.campos_entrega())
       or privado.itens_sem_marcas(new.itens) is distinct from privado.itens_sem_marcas(old.itens)
       or new.status = 'cancelado' then
      raise exception 'Comanda já paga. Só o Administrador pode mexer';
    end if;
  elsif new.pago is distinct from old.pago
     or new.pagamentos is distinct from old.pagamentos
     or new.caixa_id is distinct from old.caixa_id
     or new.desconto is distinct from old.desconto
     or new.troco is distinct from old.troco
     or new.pagamento_grupo is distinct from old.pagamento_grupo then
    raise exception 'Só o Administrador recebe pagamentos';
  end if;
  return new;
end $$;
drop trigger if exists pedidos_proteger_pagamento on public.pedidos;
create trigger pedidos_proteger_pagamento before insert or update on public.pedidos
  for each row execute function privado.proteger_pagamento();
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.meu_papel() to authenticated;
commit;
-- Para desfazer: rode de novo a função privado.proteger_pagamento da
-- migração 2026-12-09-seguranca.sql (versão anterior).
