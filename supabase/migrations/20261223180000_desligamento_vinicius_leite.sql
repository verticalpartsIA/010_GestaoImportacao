-- 23/12/2026 (Gelson): Vinicius Leite saiu da VerticalParts em 22/12/2026. Ele sai das listas de quem recebe
-- avisos e revisões de NCM; as revisões passam ao Alexandre (que já está nas listas). Cadastro, autoria e histórico
-- dele são preservados (inativado no vpsistema/HUB, não excluído). A revisão de NCM pendente dele já foi
-- transferida ao Alexandre direto no banco (decisoes_gerenciais 99c5ad20…, 23/12/2026).
create or replace function public.ncm_engenharia() returns text[] language sql immutable as $$
  select array['gelson.simoes@verticalparts.com.br','alexandre@verticalparts.com.br','automacao@verticalparts.com.br']
$$;

create or replace function public.ncm_revisores() returns text[] language sql immutable as $$
  select array['gelson.simoes@verticalparts.com.br','alexandre@verticalparts.com.br',
               'automacao@verticalparts.com.br','felipe.barros@verticalparts.com.br']
$$;
revoke all on function public.ncm_revisores() from public, anon;
grant execute on function public.ncm_revisores() to authenticated;
