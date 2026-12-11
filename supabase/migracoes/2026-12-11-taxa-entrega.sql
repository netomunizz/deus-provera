-- ============================================================
--  2026-12-11 · Taxa de entrega no delivery
--  Só acrescenta uma coluna (começa em 0 em todas as comandas).
--  Não apaga nem muda nenhum dado que já existe.
--  Rode ANTES de publicar a versão nova do aplicativo.
-- ============================================================
begin;
alter table public.pedidos add column if not exists taxa_entrega numeric(10,2) not null default 0;
alter table public.pedidos drop constraint if exists pedidos_taxa_entrega_faixa;
alter table public.pedidos add constraint pedidos_taxa_entrega_faixa check (taxa_entrega between 0 and 20);
commit;
-- Para desfazer (só se precisar voltar a versão do aplicativo):
--   alter table public.pedidos drop constraint if exists pedidos_taxa_entrega_faixa;
--   alter table public.pedidos drop column if exists taxa_entrega;
