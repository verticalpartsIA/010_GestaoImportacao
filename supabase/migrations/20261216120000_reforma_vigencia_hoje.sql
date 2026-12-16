-- Reforma tributária (CBS/IBS) passa a valer a partir de 16/12/2026 (decisão do Gelson, 16/12/2026):
-- toda precificação calculada a partir desta data usa CBS/IBS no lugar de PIS/COFINS.
-- Precificações já salvas guardam o próprio snapshot e não mudam.
alter table public.parametros_fiscais_elevador
  alter column reforma_a_partir_de set default '2026-12-16';

update public.parametros_fiscais_elevador
   set reforma_a_partir_de = '2026-12-16'
 where id = 'default';

notify pgrst, 'reload schema';
