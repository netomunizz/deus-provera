-- ============================================================
--  Endurecimento de segurança (Security Advisor) - 09/12/2026
--  Rodar uma vez no SQL Editor de um banco que já existia.
--  Tudo num bloco: se qualquer teste do fim falhar, nada é gravado.
-- ============================================================
begin;

-- 1) Funções internas saem do schema exposto na API (public) para "privado".
--    Políticas e gatilhos apontam para a função pelo identificador interno,
--    então continuam funcionando depois da mudança de schema.
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;   -- as políticas rodam como o usuário logado

alter function public.meu_papel()          set schema privado;
alter function public.novo_usuario()       set schema privado;
alter function public.pedido_numero()      set schema privado;
alter function public.proteger_pagamento() set schema privado;
alter function public.pedido_versao()      set schema privado;
alter function privado.pedido_versao()     set search_path = public;

revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.meu_papel() to authenticated;

-- funções em plpgsql citam meu_papel pelo nome: recriar apontando para privado
create or replace function public.admin_definir_senha(uid uuid, nova text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if privado.meu_papel() not in ('admin','caixa') or privado.meu_papel() is null then
    raise exception 'Sem permissão';
  end if;
  if length(coalesce(nova, '')) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(nova, extensions.gen_salt('bf')),
         updated_at = now()
   where id = uid;
end $$;
revoke execute on function public.admin_definir_senha(uuid, text) from public, anon;
grant execute on function public.admin_definir_senha(uuid, text) to authenticated;

create or replace function privado.proteger_pagamento()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(privado.meu_papel(), '') in ('admin', 'caixa') then return new; end if;
  if tg_op = 'INSERT' then
    if new.pago or new.caixa_id is not null or coalesce(new.desconto, 0) <> 0 then
      raise exception 'Só o Administrador recebe pagamentos';
    end if;
  elsif old.pago
     or new.pago is distinct from old.pago
     or new.pagamentos is distinct from old.pagamentos
     or new.caixa_id is distinct from old.caixa_id
     or new.desconto is distinct from old.desconto
     or new.troco is distinct from old.troco
     or new.pagamento_grupo is distinct from old.pagamento_grupo then
    raise exception 'Só o Administrador recebe pagamentos';
  end if;
  return new;
end $$;
revoke execute on function privado.proteger_pagamento() from public, anon, authenticated;

-- 2) Visitante sem login (anon) não toca em nenhuma tabela, nem com RLS.
--    O app só usa o anon para perguntar existe_admin() antes do login.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
-- logado não precisa de TRUNCATE (que ignora RLS), REFERENCES nem TRIGGER
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- ---------- testes (desfeitos no fim, nada fica gravado) ----------
savepoint testes;
do $$
declare v_admin uuid; v_ped uuid; v_num int; v_ver int; v_qtd int; v_user uuid := gen_random_uuid(); v_papel text; v_ok boolean;
begin
  select id into v_admin from public.profiles where papel = 'admin' and ativo limit 1;
  if v_admin is null then raise exception 'TESTE: nenhum administrador ativo para simular'; end if;

  -- como usuário logado (administrador)
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  insert into public.pedidos default values returning id, numero into v_ped, v_num;
  if v_num is null then raise exception 'TESTE: número do pedido não foi gerado'; end if;
  update public.pedidos set itens = itens where id = v_ped returning versao into v_ver;
  if v_ver <> 1 then raise exception 'TESTE: versão da comanda não subiu (%)', v_ver; end if;
  select count(*) into v_qtd from public.produtos;
  if v_qtd = 0 then raise exception 'TESTE: logado não enxerga o cardápio'; end if;
  select public.existe_admin() into v_ok;
  if not v_ok then raise exception 'TESTE: existe_admin falhou logado'; end if;

  -- como visitante sem login
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  select public.existe_admin() into v_ok;
  if not v_ok then raise exception 'TESTE: existe_admin falhou sem login'; end if;
  begin
    perform 1 from public.produtos limit 1;
    raise exception 'TESTE: visitante ainda lê tabela';
  exception when insufficient_privilege then null;
  end;
  begin
    perform privado.meu_papel();
    raise exception 'TESTE: visitante ainda chama meu_papel';
  exception when insufficient_privilege then null;
  end;

  -- cadastro novo continua criando perfil sem papel
  perform set_config('role', 'postgres', true);
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values (v_user, 'teste-desfeito@exemplo.invalid', '{"username":"teste_desfeito","nome":"Teste"}', 'authenticated', 'authenticated');
  select papel into v_papel from public.profiles where id = v_user;
  if not found then raise exception 'TESTE: perfil não foi criado no cadastro'; end if;
  if v_papel is not null then raise exception 'TESTE: cadastro novo ganhou papel %', v_papel; end if;

  raise notice 'TESTES OK';
end $$;
rollback to savepoint testes;

commit;
