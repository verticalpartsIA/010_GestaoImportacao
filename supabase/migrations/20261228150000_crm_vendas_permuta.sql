-- CRM › Vendas e Metas: venda paga em permuta conta na meta e aparece identificada na lista e no total.
-- Só colunas novas, preenchidas por sync-vendas-omie. Idempotente. Nenhuma linha muda aqui.
-- Aplicar ANTES de publicar a função e ANTES do merge (a tela Metas pede as colunas).
-- NÃO APLICAR sem o "Confirmo" do Gelson (Art. 14).
alter table public.crm_vendas
  add column if not exists pagamento text,              -- 'permuta', 'parte_permuta' ou 'sem_cobranca'; nulo = cobrança normal
  add column if not exists permuta_valor numeric(14,2); -- parte paga em permuta, quando o pedido diz o valor

notify pgrst, 'reload schema';
