-- ============================================================
--  2026-12-14 · Modo de teste (vale para todos os aparelhos)
--  Só ACRESCENTA: tabela "sistema", coluna "teste" (falso em tudo
--  que já existe) e regras que protegem as vendas reais.
--  Nenhuma venda, caixa ou cliente existente é alterado.
--
--  Como funciona:
--   - Ligado o teste, o PRÓPRIO BANCO marca como teste tudo que for
--     lançado (comandas, caixas, clientes novos). O aparelho não decide.
--   - Uma linha real nunca vira teste e uma de teste nunca vira real.
--   - Comanda de teste só pode ser paga em caixa de teste, e vice-versa.
--   - Ao desligar, apaga SÓ o que está marcado como teste.
--
--  Desfazer (sem teste ligado e sem linhas de teste):
--    drop function public.modo_teste(boolean);
--    drop trigger pedidos_teste on public.pedidos; drop trigger caixas_teste on public.caixas;
--    drop trigger clientes_teste on public.clientes;
--    alter table public.pedidos drop column teste; alter table public.caixas drop column teste;
--    alter table public.clientes drop column teste; drop table public.sistema;
-- ============================================================
begin;

-- estado do sistema (uma linha só)
create table if not exists public.sistema (
  id          int primary key default 1 check (id = 1),
  modo_teste  boolean not null default false,
  teste_desde timestamptz,
  teste_por   text
);
insert into public.sistema (id) values (1) on conflict (id) do nothing;
alter table public.sistema enable row level security;
drop policy if exists sistema_sel on public.sistema;
create policy sistema_sel on public.sistema for select to authenticated
  using (privado.meu_papel() is not null);
-- ninguém altera direto: só pela função modo_teste()
revoke all on public.sistema from anon;
revoke insert, update, delete, truncate on public.sistema from authenticated;
grant select on public.sistema to authenticated;

-- marca de teste (tudo que já existe fica como real)
alter table public.pedidos  add column if not exists teste boolean not null default false;
alter table public.caixas   add column if not exists teste boolean not null default false;
alter table public.clientes add column if not exists teste boolean not null default false;
create index if not exists pedidos_teste_idx on public.pedidos (teste) where teste;

-- o banco decide a marca ao gravar; ninguém troca depois
create or replace function privado.marcar_teste()
returns trigger language plpgsql security definer set search_path = public as $$
declare t boolean;
begin
  if tg_op = 'INSERT' then
    select modo_teste into t from public.sistema where id = 1;
    new.teste := coalesce(t, false);
  elsif new.teste is distinct from old.teste then
    raise exception 'Não é permitido trocar a marca de teste';
  end if;
  -- comanda de teste só em caixa de teste (e real só em caixa real)
  if tg_table_name = 'pedidos' then
    if new.caixa_id is not null and exists (select 1 from public.caixas c where c.id = new.caixa_id and c.teste is distinct from new.teste) then
      raise exception 'Comanda e caixa precisam ser os dois de teste ou os dois reais';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists pedidos_teste on public.pedidos;
create trigger pedidos_teste before insert or update on public.pedidos
  for each row execute function privado.marcar_teste();
drop trigger if exists caixas_teste on public.caixas;
create trigger caixas_teste before insert or update on public.caixas
  for each row execute function privado.marcar_teste();
drop trigger if exists clientes_teste on public.clientes;
create trigger clientes_teste before insert or update on public.clientes
  for each row execute function privado.marcar_teste();

-- número da comanda: o teste conta separado, para não pular número das reais
create or replace function privado.pedido_numero()
returns trigger language plpgsql security definer set search_path = public as $$
declare t boolean;
begin
  new.dia := (now() at time zone 'America/Sao_Paulo')::date;
  select coalesce(modo_teste, false) into t from public.sistema where id = 1;
  perform pg_advisory_xact_lock(hashtext('pedido_' || new.dia::text || coalesce(t, false)::text));
  select coalesce(max(numero), 0) + 1 into new.numero
    from public.pedidos where dia = new.dia and teste = coalesce(t, false);
  return new;
end $$;

-- ligar / desligar (só Administrador). Desligar apaga só o que é teste.
create or replace function public.modo_teste(ligar boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare abertas int; np int; nc int; ncl int; nome text;
begin
  if coalesce(privado.meu_papel(), '') <> 'admin' then
    raise exception 'Só o Administrador liga ou desliga o modo de teste';
  end if;
  perform 1 from public.sistema where id = 1 for update;
  if ligar then
    select count(*) into abertas from public.pedidos
     where not teste and not pago and status <> 'cancelado';
    if abertas > 0 then
      raise exception 'Existem % comanda(s) aberta(s) de verdade. Receba ou exclua antes de ligar o teste.', abertas;
    end if;
    select coalesce(nullif(p.nome, ''), p.username) into nome from public.profiles p where p.id = auth.uid();
    update public.sistema set modo_teste = true, teste_desde = now(), teste_por = nome where id = 1;
    return jsonb_build_object('modo_teste', true);
  end if;
  delete from public.pedidos  where teste; get diagnostics np = row_count;
  delete from public.caixas   where teste; get diagnostics nc = row_count;
  delete from public.clientes where teste; get diagnostics ncl = row_count;
  update public.sistema set modo_teste = false, teste_desde = null, teste_por = null where id = 1;
  return jsonb_build_object('modo_teste', false, 'comandas', np, 'caixas', nc, 'clientes', ncl);
end $$;
revoke execute on function public.modo_teste(boolean) from public, anon;
grant execute on function public.modo_teste(boolean) to authenticated;
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.meu_papel() to authenticated;

-- todos os aparelhos ficam sabendo na hora
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sistema') then
    alter publication supabase_realtime add table public.sistema;
  end if;
end $$;

commit;
