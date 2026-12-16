-- Reforma tributária 2027 na Precificação de Elevador (15/12/2026, pedido do Financeiro).
-- PIS/COFINS viram CBS/IBS quando a chegada prevista do equipamento (NF de entrada) é >= à vigência.
-- Alíquota padrão da Contabilidade: CBS 10,4% (10,5% − 0,1% de IBS) + IBS 0,1%; editável, vai mudar.
-- Aditiva: sem a data de chegada o cálculo continua no modelo antigo; precificações salvas não mudam (snapshot).

alter table public.parametros_fiscais_elevador
  add column if not exists reforma_a_partir_de date not null default '2027-01-01',
  add column if not exists cbs_pct numeric not null default 0.104,
  add column if not exists ibs_pct numeric not null default 0.001,
  add column if not exists cbs_na_base_icms boolean not null default false;

alter table public.precificacoes_elevador
  add column if not exists data_chegada_prevista date;

notify pgrst, 'reload schema';
