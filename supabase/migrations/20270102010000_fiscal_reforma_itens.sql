-- Financeiro & Preços › Fiscal & Reforma (5.7), fase 2: itens das notas (emitidas e recebidas no Omie, e XML importado)
-- e a tabela oficial de classificação do IBS/CBS (CST × cClassTrib) da calculadora da Receita.
-- Pedido do Gelson (02/01/2027): compras pelas duas vias (Omie e XML), API da Receita mostrada no hub com leitura
-- diária, itens desde 2025. Quem vê: só quem passa em fiscal_reforma_pode() (Gelson, Diego e Juliana).
-- RLS ligada e SEM política (Art. 26): ninguém lê as tabelas direto; a tela usa as funções abaixo, que conferem o
-- acesso; as Edge Functions gravam com a chave de serviço. Nada é escrito no Omie nem na Receita.
-- Rollback: drop function public.fiscal_itens(date,date), public.fiscal_classificacoes_lista(), public.fiscal_sync_estado(),
--           public.fiscal_importar_xml(jsonb); drop table public.fiscal_nf_itens, public.fiscal_classificacoes, public.fiscal_sync;

create table if not exists public.fiscal_nf_itens (
  origem text not null check (origem in ('emitida', 'recebida', 'xml')),
  nota_ref text not null,            -- id da nota no Omie (nIdNF ou nIdReceb) ou a chave de acesso (XML)
  item integer not null,
  chave text, numero text, data date, tipo_nf text, finalidade text,
  emitente text,                     -- CNPJ de quem emitiu (compras); nulo nas notas da própria VerticalParts
  codigo text, descricao text, ncm text, cfop text,
  valor numeric(14,2) not null default 0, icms numeric(14,2) not null default 0, icms_st numeric(14,2) not null default 0,
  pis numeric(14,2) not null default 0, cofins numeric(14,2) not null default 0,
  cbs numeric(14,2) not null default 0, ibs numeric(14,2) not null default 0,
  cst_icms text, cst_pis text, cst_ibscbs text, cclasstrib text,
  cancelada boolean not null default false,
  bruto jsonb,                       -- o item como veio, para conferir os nomes de campo do Omie
  lido_em timestamptz not null default now(),
  primary key (origem, nota_ref, item)
);
create index if not exists fiscal_nf_itens_data_idx on public.fiscal_nf_itens (data);
create index if not exists fiscal_nf_itens_codigo_idx on public.fiscal_nf_itens (codigo);
create index if not exists fiscal_nf_itens_chave_idx on public.fiscal_nf_itens (chave);

create table if not exists public.fiscal_classificacoes (
  cst text not null, cclasstrib text not null, descricao text,
  p_red_ibs numeric, p_red_cbs numeric, vigencia_inicio date, vigencia_fim date,
  bruto jsonb, atualizado_em timestamptz not null default now(),
  primary key (cst, cclasstrib)
);

create table if not exists public.fiscal_sync (
  id bigserial primary key,
  fonte text not null check (fonte in ('itens', 'classificacoes')),
  iniciado_em timestamptz not null default now(), terminado_em timestamptz,
  ok boolean, linhas integer, erro text, detalhe jsonb
);

alter table public.fiscal_nf_itens enable row level security;
alter table public.fiscal_classificacoes enable row level security;
alter table public.fiscal_sync enable row level security;
revoke all on public.fiscal_nf_itens, public.fiscal_classificacoes, public.fiscal_sync from anon, authenticated;
grant select, insert, update, delete on public.fiscal_nf_itens, public.fiscal_classificacoes, public.fiscal_sync to service_role;
grant usage, select on sequence public.fiscal_sync_id_seq to service_role;

-- Itens de um período, sem o `bruto`. Um XML cuja chave já veio do Omie não se repete.
create or replace function public.fiscal_itens(p_de date, p_ate date)
returns table (
  origem text, nota_ref text, item integer, chave text, numero text, data date, tipo_nf text, finalidade text, emitente text,
  codigo text, descricao text, ncm text, cfop text, valor numeric, icms numeric, icms_st numeric, pis numeric, cofins numeric,
  cbs numeric, ibs numeric, cst_icms text, cst_pis text, cst_ibscbs text, cclasstrib text, cancelada boolean
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.fiscal_reforma_pode() then
    raise exception 'Acesso restrito ao Fiscal & Reforma' using errcode = '42501';
  end if;
  return query
    select i.origem, i.nota_ref, i.item, i.chave, i.numero, i.data, i.tipo_nf, i.finalidade, i.emitente,
           i.codigo, i.descricao, i.ncm, i.cfop, i.valor, i.icms, i.icms_st, i.pis, i.cofins,
           i.cbs, i.ibs, i.cst_icms, i.cst_pis, i.cst_ibscbs, i.cclasstrib, i.cancelada
      from public.fiscal_nf_itens i
     where i.data between coalesce(p_de, date '2025-01-01') and coalesce(p_ate, date '2099-12-31')
       and not (i.origem = 'xml' and exists (
             select 1 from public.fiscal_nf_itens o where o.origem <> 'xml' and o.chave = i.chave and i.chave is not null))
     order by i.data, i.origem, i.nota_ref, i.item;
end;
$$;

create or replace function public.fiscal_classificacoes_lista()
returns table (cst text, cclasstrib text, descricao text, p_red_ibs numeric, p_red_cbs numeric, vigencia_inicio date, vigencia_fim date, atualizado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.fiscal_reforma_pode() then
    raise exception 'Acesso restrito ao Fiscal & Reforma' using errcode = '42501';
  end if;
  return query select c.cst, c.cclasstrib, c.descricao, c.p_red_ibs, c.p_red_cbs, c.vigencia_inicio, c.vigencia_fim, c.atualizado_em
                 from public.fiscal_classificacoes c order by c.cst, c.cclasstrib;
end;
$$;

-- A última leitura de cada fonte (itens do Omie e tabela da Receita), para a tela dizer de quando são os dados.
create or replace function public.fiscal_sync_estado()
returns table (fonte text, iniciado_em timestamptz, terminado_em timestamptz, ok boolean, linhas integer, erro text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.fiscal_reforma_pode() then
    raise exception 'Acesso restrito ao Fiscal & Reforma' using errcode = '42501';
  end if;
  return query select distinct on (s.fonte) s.fonte, s.iniciado_em, s.terminado_em, s.ok, s.linhas, s.erro
                 from public.fiscal_sync s order by s.fonte, s.id desc;
end;
$$;

-- Importação de XML pela tela: a tela lê o arquivo e manda os itens; aqui só entra o que cabe nas colunas.
-- Uma nota importada de novo substitui os itens anteriores da mesma chave. Até 3.000 itens por chamada.
create or replace function public.fiscal_importar_xml(p_itens jsonb)
returns integer
language plpgsql volatile security definer set search_path = public as $$
declare
  n integer;
begin
  if not public.fiscal_reforma_pode() then
    raise exception 'Acesso restrito ao Fiscal & Reforma' using errcode = '42501';
  end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 or jsonb_array_length(p_itens) > 3000 then
    raise exception 'Envie de 1 a 3.000 itens' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_itens) e where coalesce(e->>'chave', '') !~ '^\d{44}$' or (e->>'data') is null) then
    raise exception 'Item sem chave de acesso de 44 dígitos ou sem data' using errcode = '22023';
  end if;
  delete from public.fiscal_nf_itens f
   where f.origem = 'xml' and f.nota_ref in (select distinct e->>'chave' from jsonb_array_elements(p_itens) e);
  insert into public.fiscal_nf_itens (origem, nota_ref, item, chave, numero, data, tipo_nf, finalidade, emitente, codigo, descricao,
                                      ncm, cfop, valor, icms, icms_st, pis, cofins, cbs, ibs, cst_icms, cst_pis, cst_ibscbs, cclasstrib, cancelada)
  select 'xml', e->>'chave', coalesce((e->>'item')::int, row_number() over ()::int), e->>'chave', left(e->>'numero', 20), (e->>'data')::date,
         left(e->>'tipo_nf', 1), left(e->>'finalidade', 2), left(e->>'emitente', 14), left(e->>'codigo', 60), left(e->>'descricao', 200),
         left(e->>'ncm', 8), left(e->>'cfop', 5),
         coalesce((e->>'valor')::numeric, 0), coalesce((e->>'icms')::numeric, 0), coalesce((e->>'icms_st')::numeric, 0),
         coalesce((e->>'pis')::numeric, 0), coalesce((e->>'cofins')::numeric, 0), coalesce((e->>'cbs')::numeric, 0), coalesce((e->>'ibs')::numeric, 0),
         left(e->>'cst_icms', 3), left(e->>'cst_pis', 2), left(e->>'cst_ibscbs', 3), left(e->>'cclasstrib', 6), false
    from jsonb_array_elements(p_itens) e
  on conflict (origem, nota_ref, item) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.fiscal_itens(date, date), public.fiscal_classificacoes_lista(), public.fiscal_sync_estado(), public.fiscal_importar_xml(jsonb) from public, anon;
grant execute on function public.fiscal_itens(date, date), public.fiscal_classificacoes_lista(), public.fiscal_sync_estado(), public.fiscal_importar_xml(jsonb) to authenticated, service_role;
