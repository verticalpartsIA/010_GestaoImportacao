-- Financeiro & Preços › Fiscal & Reforma (5.7): acesso só de Gelson, Diego e Juliana (01/01/2027, pedido do Gelson).
-- A tela lê as notas de analise_notas, que tem RLS por analise_pode() (lista da CRM › Análise). Em vez de pôr alguém
-- nessa lista (o que abriria também a Análise), as notas chegam por funções SECURITY DEFINER que conferem uma lista
-- própria desta tela. Nenhuma tabela nova, nenhuma política de analise_notas muda, nada é gravado.
-- Rollback: drop function public.fiscal_ultima_leitura_notas(); drop function public.fiscal_notas_recuperacao();
--           drop function public.fiscal_reforma_pode(); drop function public.fiscal_reforma_email_permitido(text);

-- 1) Quem pode: lista fixa de 3 e-mails (nem Administrador entra por ser Administrador). Mudar a lista = nova migration.
create or replace function public.fiscal_reforma_email_permitido(p_email text)
returns boolean language sql immutable security definer set search_path = public as $$
  select lower(coalesce(p_email, '')) = any (array[
    'gelson.simoes@verticalparts.com.br',
    'diego@verticalparts.com.br',
    'juliana@verticalparts.com.br'
  ]);
$$;
revoke all on function public.fiscal_reforma_email_permitido(text) from public, anon, authenticated;
grant execute on function public.fiscal_reforma_email_permitido(text) to service_role;

create or replace function public.fiscal_reforma_pode()
returns boolean language sql stable security definer set search_path = public as $$
  select (select public.vp_usuario_ativo())
     and public.fiscal_reforma_email_permitido((select public.vp_email()));
$$;
revoke all on function public.fiscal_reforma_pode() from public, anon;
grant execute on function public.fiscal_reforma_pode() to authenticated, service_role;

-- 2) As notas com PIS destacado, só as colunas que a Recuperação usa. Quem não pode recebe erro, nunca lista vazia (Art. 9).
create or replace function public.fiscal_notas_recuperacao()
returns table (
  id bigint, numero text, data date, tipo_nf text, finalidade text, cfops text[],
  valor_produtos numeric, icms numeric, pis numeric, cofins numeric,
  cancelada boolean, inutilizada boolean, denegada boolean
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.fiscal_reforma_pode() then
    raise exception 'Acesso restrito ao Fiscal & Reforma' using errcode = '42501';
  end if;
  return query
    select n.id, n.numero, n.data, n.tipo_nf, n.finalidade, n.cfops,
           n.valor_produtos, n.icms, n.pis, n.cofins, n.cancelada, n.inutilizada, n.denegada
      from public.analise_notas n
     where n.pis > 0
     order by n.id;
end;
$$;
revoke all on function public.fiscal_notas_recuperacao() from public, anon;
grant execute on function public.fiscal_notas_recuperacao() to authenticated, service_role;

-- 3) Hora da última leitura das notas do Omie que terminou bem.
create or replace function public.fiscal_ultima_leitura_notas()
returns timestamptz language plpgsql stable security definer set search_path = public as $$
begin
  if not public.fiscal_reforma_pode() then
    raise exception 'Acesso restrito ao Fiscal & Reforma' using errcode = '42501';
  end if;
  return (select max(s.terminado_em) from public.analise_sync s where s.ok is true);
end;
$$;
revoke all on function public.fiscal_ultima_leitura_notas() from public, anon;
grant execute on function public.fiscal_ultima_leitura_notas() to authenticated, service_role;
