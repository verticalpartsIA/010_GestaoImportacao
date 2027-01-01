-- Financeiro & Preços › Fiscal & Reforma (5.7), fase 3: CBS e IBS destacados por nota, para a aba Apuração e prazos.
-- Mesma trava da fase 1: só quem passa em fiscal_reforma_pode() (Gelson, Diego e Juliana; migration 20270101230000).
-- Entrega só o necessário: por nota, a data, o tipo, a finalidade, as marcas de cancelada/inutilizada/denegada e,
-- por CFOP, só cfop, cbs e ibs (sem valor, custo nem cliente). Desde 2026 (ano de teste, ADCT art. 125).
-- Nenhuma tabela nova, nada é gravado. Rollback: drop function public.fiscal_cbs_ibs_notas();
create or replace function public.fiscal_cbs_ibs_notas()
returns table (
  data date, tipo_nf text, finalidade text, cancelada boolean, inutilizada boolean, denegada boolean, por_cfop jsonb
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.fiscal_reforma_pode() then
    raise exception 'Acesso restrito ao Fiscal & Reforma' using errcode = '42501';
  end if;
  return query
    select n.data, n.tipo_nf, n.finalidade, n.cancelada, n.inutilizada, n.denegada,
           coalesce((select jsonb_agg(jsonb_build_object('cfop', e->>'cfop', 'cbs', coalesce((e->>'cbs')::numeric, 0), 'ibs', coalesce((e->>'ibs')::numeric, 0)))
                       from jsonb_array_elements(coalesce(n.por_cfop, '[]'::jsonb)) e), '[]'::jsonb)
      from public.analise_notas n
     where n.data >= date '2026-01-01'
     order by n.id;
end;
$$;
revoke all on function public.fiscal_cbs_ibs_notas() from public, anon;
grant execute on function public.fiscal_cbs_ibs_notas() to authenticated, service_role;
