-- CRM › Vendas e Metas: situação do recebimento de cada venda (contas a receber do Omie, só leitura).
-- Fechada como as demais crm_*: só a gestão lê; quem grava é a função sync-recebimentos-omie.
create table if not exists public.crm_recebimentos (
  codigo_titulo bigint primary key,
  numero_pedido text not null,
  parcela text,
  situacao text,
  valor numeric(14,2) not null default 0,
  vencimento date,
  atualizado_em timestamptz not null default now()
);
create index if not exists crm_recebimentos_pedido_idx on public.crm_recebimentos (numero_pedido);
alter table public.crm_recebimentos enable row level security;
revoke all on public.crm_recebimentos from anon, authenticated;
grant select on public.crm_recebimentos to authenticated;
grant all on public.crm_recebimentos to service_role;
drop policy if exists crm_recebimentos_sel on public.crm_recebimentos;
create policy crm_recebimentos_sel on public.crm_recebimentos for select to authenticated
  using ((select public.crm_metas_pode()));
notify pgrst, 'reload schema';
