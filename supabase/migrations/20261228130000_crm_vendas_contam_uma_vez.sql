-- CRM › Vendas e Metas: cada venda conta uma vez, no mês da proposta original; o recebido não soma o
-- adiantamento junto com a parcela que ele baixou. Só colunas novas, preenchidas pelas funções
-- sync-vendas-omie e sync-recebimentos-omie. Idempotente. Aplicar ANTES de publicar as duas funções.
alter table public.crm_vendas
  add column if not exists numero_origem text,  -- proposta que este pedido entrega, repete ou refaz
  add column if not exists fora_motivo text;     -- 'entrega' ou 'repetida': aparece na lista, não soma
alter table public.crm_recebimentos
  add column if not exists adiantamento boolean not null default false;  -- título de adiantamento do cliente (origem ADVR)

notify pgrst, 'reload schema';
