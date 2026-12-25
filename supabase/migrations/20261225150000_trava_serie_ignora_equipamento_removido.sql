-- Trava do nº de série: equipamento removido no Passo 3 ainda ficava em equipamentosDetalhe e prendia o
-- elevador. Só vale o detalhe cujo Dossiê ou nº de série continua selecionado.
create or replace function public.ci_chaves_equipamento(f jsonb)
returns text[] language sql immutable set search_path = public as $$
  with man as (
    select upper(regexp_replace(v, '\s+', '', 'g')) k
      from jsonb_array_elements_text(case when jsonb_typeof(f->'equipamentosManuais') = 'array' then f->'equipamentosManuais' else '[]'::jsonb end) v
  ), det as (
    select upper(regexp_replace(coalesce(d->>'serie', ''), '\s+', '', 'g')) serie, upper(trim(coalesce(d->>'dossier', ''))) dossie
      from jsonb_array_elements(case when jsonb_typeof(f->'equipamentosDetalhe') = 'array' then f->'equipamentosDetalhe' else '[]'::jsonb end) d
     -- chip removido no Passo 3 sai do contrato (mesma regra do texto, equipamentosDescritos)
     where upper(regexp_replace(coalesce(d->>'dossier', ''), '\s+', '', 'g')) in (select k from man)
        or upper(regexp_replace(coalesce(d->>'serie', ''), '\s+', '', 'g')) in (select k from man where k <> '')
  ), atv as (
    select upper(regexp_replace(coalesce(nullif(a->>'identificador', ''), a->>'codigo', ''), '\s+', '', 'g')) k
      from jsonb_array_elements(case when jsonb_typeof(f->'ativosSnapshot') = 'array' then f->'ativosSnapshot' else '[]'::jsonb end) a
     where case when jsonb_typeof(f->'ativosIndices') = 'array' then f->'ativosIndices' else '[]'::jsonb end @> jsonb_build_array(a->'indice')
  ), todas as (
    -- códigos de Dossiê digitados não são nº de série: só entram quando não há série nenhuma
    select k from man where k not like 'DOS-%'
    union select serie from det where serie <> ''
    union select dossie from det where serie = ''
    union select k from atv
    union select k from man where k like 'DOS-%'
       and not exists (select 1 from det) and not exists (select 1 from man where k not like 'DOS-%')
  )
  select coalesce(array_agg(distinct k order by k), '{}'::text[]) from todas where coalesce(k, '') <> '';
$$;
