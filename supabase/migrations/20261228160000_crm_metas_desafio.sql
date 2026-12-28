-- CRM › Vendas e Metas — desafio (meta esticada) por empresa e vendedor. docs/modulos/02_crm.md, 2.7.7 e 2.7.8.
-- NÃO APLICAR sem o "Confirmo" do Gelson (Art. 14). Não grava nenhum valor.

-- 1) crm_metas passa a aceitar o tipo 'desafio': chave vazia = empresa; código do vendedor = o desafio dele. O histórico de
--    revisões, o motivo e a trava de mês fechado já valem para ele (são gatilhos da tabela inteira).
alter table public.crm_metas drop constraint if exists crm_metas_tipo_check;
alter table public.crm_metas add constraint crm_metas_tipo_check check (tipo in ('total', 'vendedor', 'familia', 'desafio'));

-- 2) O vendedor lê a própria meta e o próprio desafio. O da empresa (chave vazia) continua só da gestão.
drop policy if exists crm_metas_sel on public.crm_metas;
create policy crm_metas_sel on public.crm_metas for select to authenticated
  using ((select public.crm_metas_pode()) or (tipo in ('vendedor', 'desafio') and chave = any (((select public.crm_meus_vendedores())::bigint[])::text[])));

-- 3) O vendedor lê também o cadastro do cliente das propostas dele (antes, só de quem já comprou). Sem isto a tela não
--    reconhece a proposta feita a uma empresa do grupo e a conta na cobertura dele. A leitura das propostas segue a RLS delas.
drop policy if exists crm_clientes_sel on public.crm_clientes;
create policy crm_clientes_sel on public.crm_clientes for select to authenticated
  using ((select public.crm_metas_pode())
    or exists (select 1 from public.crm_vendas v where v.codigo_cliente = crm_clientes.codigo)
    or exists (select 1 from public.crm_propostas_omie p where p.codigo_cliente = crm_clientes.codigo));
create index if not exists crm_propostas_omie_cliente_idx on public.crm_propostas_omie (codigo_cliente);
