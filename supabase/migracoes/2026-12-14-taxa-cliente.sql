-- ============================================================
--  2026-12-14 · Taxa de entrega no cadastro do cliente
--  Só ACRESCENTA uma coluna (vazia em todos). Não mexe em nenhuma
--  venda nem em nenhum cliente existente.
--  Desfazer: alter table public.clientes drop column taxa_entrega;
-- ============================================================
begin;
alter table public.clientes add column if not exists taxa_entrega numeric(10,2);
do $$ begin
  alter table public.clientes add constraint clientes_taxa_entrega_faixa check (taxa_entrega is null or (taxa_entrega >= 0 and taxa_entrega <= 20));
exception when duplicate_object then null; end $$;
commit;
