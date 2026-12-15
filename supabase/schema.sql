-- =====================================================================
--  Sistema Lanchonete — banco de dados (Supabase / PostgreSQL)
--  Cole tudo no "SQL Editor" do Supabase e clique em "Run".
--  Pode rodar de novo sem problema (é idempotente).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
--  Tabelas
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text unique not null,
  nome       text not null default '',
  papel      text check (papel in ('admin','caixa','garcom','cozinha')),
  ativo      boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.produtos (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  preco      numeric(10,2) not null default 0,
  emoji      text default '🍽️',
  imagem_url text,
  grupos     jsonb not null default '[]'::jsonb,
  ativo      boolean not null default true,
  ordem      int not null default 0,
  demo       boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.clientes (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  telefone   text,
  obs        text,
  taxa_entrega numeric(10,2),
  demo       boolean not null default false,
  created_at timestamptz not null default now()
);
-- taxa de entrega do cliente (vazia = perguntar na hora)
alter table public.clientes add column if not exists taxa_entrega numeric(10,2);
do $$ begin
  alter table public.clientes add constraint clientes_taxa_entrega_faixa check (taxa_entrega is null or (taxa_entrega >= 0 and taxa_entrega <= 20));
exception when duplicate_object then null; end $$;

create table if not exists public.caixas (
  id               uuid primary key default gen_random_uuid(),
  aberto_em        timestamptz not null default now(),
  aberto_por       text,
  troco_inicial    numeric(10,2) not null default 0,
  fechado_em       timestamptz,
  fechado_por      text,
  dinheiro_contado numeric(10,2),
  resumo           jsonb,
  obs              text
);

create table if not exists public.pedidos (
  id              uuid primary key default gen_random_uuid(),
  numero          int,
  dia             date,
  cliente_id      uuid references public.clientes(id) on delete set null,
  cliente_nome    text,
  mesa            text,
  obs             text,
  itens           jsonb not null default '[]'::jsonb,
  status          text not null default 'novo'
                  check (status in ('novo','preparo','pronto','entregue','cancelado')),
  criado_em       timestamptz not null default now(),
  criado_por      text,
  pronto_em       timestamptz,
  entregue_em     timestamptz,
  entregue_por    text,
  cancelado_em    timestamptz,
  cancelado_por   text,
  subtotal        numeric(10,2) not null default 0,
  desconto        numeric(10,2) not null default 0,
  total           numeric(10,2) not null default 0,
  pago            boolean not null default false,
  pago_em         timestamptz,
  pago_por        text,
  caixa_id        uuid references public.caixas(id) on delete set null,
  pagamentos      jsonb not null default '[]'::jsonb,
  troco           numeric(10,2) not null default 0
);

-- grupo do produto (Acarajé, Pastel, Refrigerantes...)
alter table public.produtos add column if not exists categoria text not null default '';
-- reajuste de preço agendado: no dia reajuste_em o preço passa a ser reajuste_preco
alter table public.produtos add column if not exists reajuste_preco numeric(10,2);
alter table public.produtos add column if not exists reajuste_em date;
-- comandas recebidas juntas no caixa compartilham este código
alter table public.pedidos add column if not exists pagamento_grupo text;
-- delivery: tipo da comanda, endereço e andamento da entrega
alter table public.pedidos add column if not exists tipo text not null default 'local';
alter table public.pedidos add column if not exists endereco text;
alter table public.pedidos add column if not exists entrega text;
alter table public.pedidos add column if not exists saiu_em timestamptz;
alter table public.pedidos add column if not exists concluido_em timestamptz;
-- delivery: quanto foi cobrado pela entrega (de R$ 0 a R$ 20), já somado no subtotal
alter table public.pedidos add column if not exists taxa_entrega numeric(10,2) not null default 0;
alter table public.pedidos drop constraint if exists pedidos_taxa_entrega_faixa;
alter table public.pedidos add constraint pedidos_taxa_entrega_faixa check (taxa_entrega between 0 and 20);

create index if not exists pedidos_criado_idx on public.pedidos (criado_em);
create index if not exists pedidos_pago_idx   on public.pedidos (pago_em);
create index if not exists pedidos_caixa_idx  on public.pedidos (caixa_id);
create index if not exists pedidos_dia_idx    on public.pedidos (dia, numero);

-- ---------------------------------------------------------------------
--  Funções auxiliares
-- ---------------------------------------------------------------------

-- Funções internas ficam no schema "privado", que a API não expõe.
-- Só existe_admin e admin_definir_senha ficam em public, porque o app chama as duas.
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;   -- as políticas rodam como o usuário logado

-- Papel do usuário logado (null se inativo ou sem papel)
create or replace function privado.meu_papel()
returns text language sql stable security definer set search_path = public as $$
  select papel from public.profiles where id = auth.uid() and ativo
$$;

-- O sistema já foi instalado? (usado na tela de primeiro acesso)
-- Conta qualquer usuário: com gente cadastrada, a tela de "primeiro administrador" nunca aparece.
create or replace function public.existe_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles)
$$;
grant execute on function public.existe_admin() to anon, authenticated;

-- Cria o perfil quando um usuário é cadastrado.
-- Só o primeiro usuário de um sistema vazio vira administrador; os demais ficam sem
-- papel (não veem nada) até um administrador definir. Mesmo que o administrador mude
-- de papel ou seja excluído, um cadastro novo nunca vira administrador sozinho.
create or replace function privado.novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, nome, papel)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'nome', ''),
    case when exists (select 1 from public.profiles) then null else 'admin' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function privado.novo_usuario();

-- Admin troca a senha de qualquer usuário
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
grant execute on function public.admin_definir_senha(uuid, text) to authenticated;

-- Número do pedido: sequencial por dia, sem repetir
create or replace function privado.pedido_numero()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.dia := (now() at time zone 'America/Sao_Paulo')::date;
  perform pg_advisory_xact_lock(hashtext('pedido_' || new.dia::text));
  select coalesce(max(numero), 0) + 1 into new.numero
    from public.pedidos where dia = new.dia;
  return new;
end $$;

drop trigger if exists pedidos_numero on public.pedidos;
create trigger pedidos_numero before insert on public.pedidos
  for each row execute function privado.pedido_numero();

-- ---------------------------------------------------------------------
--  Segurança (RLS): só usuários com papel acessam os dados
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.produtos enable row level security;
alter table public.clientes enable row level security;
alter table public.caixas   enable row level security;
alter table public.pedidos  enable row level security;

-- profiles
drop policy if exists profiles_sel on public.profiles;
create policy profiles_sel on public.profiles for select to authenticated
  using (id = auth.uid() or privado.meu_papel() is not null);
drop policy if exists profiles_upd on public.profiles;
create policy profiles_upd on public.profiles for update to authenticated
  using (privado.meu_papel() in ('admin','caixa')) with check (privado.meu_papel() in ('admin','caixa'));

-- produtos
drop policy if exists produtos_sel on public.produtos;
create policy produtos_sel on public.produtos for select to authenticated
  using (privado.meu_papel() is not null);
drop policy if exists produtos_all on public.produtos;
create policy produtos_all on public.produtos for all to authenticated
  using (privado.meu_papel() in ('admin','caixa')) with check (privado.meu_papel() in ('admin','caixa'));

-- clientes
drop policy if exists clientes_sel on public.clientes;
create policy clientes_sel on public.clientes for select to authenticated
  using (privado.meu_papel() is not null);
drop policy if exists clientes_ins on public.clientes;
create policy clientes_ins on public.clientes for insert to authenticated
  with check (privado.meu_papel() is not null);
drop policy if exists clientes_upd on public.clientes;
create policy clientes_upd on public.clientes for update to authenticated
  using (privado.meu_papel() is not null) with check (privado.meu_papel() is not null);
drop policy if exists clientes_del on public.clientes;
create policy clientes_del on public.clientes for delete to authenticated
  using (privado.meu_papel() in ('admin','caixa'));

-- caixas
drop policy if exists caixas_sel on public.caixas;
create policy caixas_sel on public.caixas for select to authenticated
  using (privado.meu_papel() is not null);
drop policy if exists caixas_ins on public.caixas;
create policy caixas_ins on public.caixas for insert to authenticated
  with check (privado.meu_papel() in ('admin','caixa'));
drop policy if exists caixas_upd on public.caixas;
create policy caixas_upd on public.caixas for update to authenticated
  using (privado.meu_papel() in ('admin','caixa')) with check (privado.meu_papel() in ('admin','caixa'));
drop policy if exists caixas_del on public.caixas;
create policy caixas_del on public.caixas for delete to authenticated
  using (privado.meu_papel() in ('admin','caixa'));

-- pedidos
drop policy if exists pedidos_sel on public.pedidos;
create policy pedidos_sel on public.pedidos for select to authenticated
  using (privado.meu_papel() is not null);
drop policy if exists pedidos_ins on public.pedidos;
create policy pedidos_ins on public.pedidos for insert to authenticated
  with check (privado.meu_papel() is not null);
drop policy if exists pedidos_upd on public.pedidos;
create policy pedidos_upd on public.pedidos for update to authenticated
  using (privado.meu_papel() is not null) with check (privado.meu_papel() is not null);
drop policy if exists pedidos_del on public.pedidos;
create policy pedidos_del on public.pedidos for delete to authenticated
  using (privado.meu_papel() in ('admin','caixa'));

-- ---------------------------------------------------------------------
--  Fotos dos produtos (Storage)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('produtos', 'produtos', true)
on conflict (id) do nothing;

drop policy if exists produtos_img_ins on storage.objects;
create policy produtos_img_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'produtos' and privado.meu_papel() in ('admin','caixa'));
drop policy if exists produtos_img_upd on storage.objects;
create policy produtos_img_upd on storage.objects for update to authenticated
  using (bucket_id = 'produtos' and privado.meu_papel() in ('admin','caixa'));
drop policy if exists produtos_img_del on storage.objects;
create policy produtos_img_del on storage.objects for delete to authenticated
  using (bucket_id = 'produtos' and privado.meu_papel() in ('admin','caixa'));

-- ---------------------------------------------------------------------
--  Versão da comanda: vários garçons mexendo ao mesmo tempo não apagam
--  o item um do outro (o app só grava se a versão for a mesma que leu)
-- ---------------------------------------------------------------------
alter table public.pedidos add column if not exists versao int not null default 0;
create or replace function privado.pedido_versao()
returns trigger language plpgsql set search_path = public as $$
begin
  new.versao := coalesce(old.versao, 0) + 1;
  return new;
end $$;
drop trigger if exists pedidos_versao on public.pedidos;
create trigger pedidos_versao before update on public.pedidos
  for each row execute function privado.pedido_versao();

-- conferência do caixa (dinheiro, Pix, crédito, débito), feita ao fechar ou depois
alter table public.caixas add column if not exists conferencia jsonb;

-- caixa gravado: travado contra edição até o Administrador desgravar
alter table public.caixas add column if not exists gravado_em timestamptz;
alter table public.caixas add column if not exists gravado_por text;

-- ---------------------------------------------------------------------
--  Favoritos: itens já montados (produto + opções), um toque e lança
-- ---------------------------------------------------------------------
create table if not exists public.favoritos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos(id) on delete cascade,
  escolhas jsonb not null default '[]',
  ordem int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.favoritos enable row level security;
drop policy if exists favoritos_sel on public.favoritos;
create policy favoritos_sel on public.favoritos for select to authenticated
  using (privado.meu_papel() is not null);
drop policy if exists favoritos_all on public.favoritos;
create policy favoritos_all on public.favoritos for all to authenticated
  using (privado.meu_papel() in ('admin','caixa')) with check (privado.meu_papel() in ('admin','caixa'));

-- ---------------------------------------------------------------------
--  Tempo real (cozinha e caixa atualizam sozinhos)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['pedidos','produtos','clientes','caixas','profiles','favoritos'] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ============================================================
--  Só o Administrador recebe pagamento (vale mesmo se alguém
--  tentar mexer direto no banco, por fora do app)
-- ============================================================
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

-- funções sensíveis: ninguém de fora do login chama
revoke execute on function public.admin_definir_senha(uuid, text) from public, anon;
grant execute on function public.admin_definir_senha(uuid, text) to authenticated;
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.meu_papel() to authenticated;

-- versões antigas destas funções em public (instalações anteriores a 09/12/2026)
drop function if exists public.novo_usuario(), public.pedido_numero(), public.proteger_pagamento(),
  public.pedido_versao(), public.meu_papel();

-- visitante sem login (anon) não toca em nenhuma tabela, nem com RLS;
-- o app só usa o anon para perguntar existe_admin() antes do login
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
-- logado não precisa de TRUNCATE (que ignora RLS), REFERENCES nem TRIGGER
revoke truncate, references, trigger on all tables in schema public from authenticated;
-- fotos: só JPEG de até 5 MB
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'] where id = 'produtos';

-- ============================================================
-- Modo de teste (2026-12-14): marca 'teste' em pedidos, caixas e clientes
-- ============================================================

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
