-- Comercial | Pré-venda › Consulta de Preços: cópia das notas de venda do Omie, busca e acesso. docs/modulos/04_comercial_pre_venda.md, 4.7.
-- Aplicada em 31/12/2026 com o "Confirmo" do Gelson (Art. 14).
-- Desfazer: drop function public.consulta_precos_custos(text[]), public.consulta_precos_clientes(text), public.consulta_precos_buscar(jsonb,bigint),
--   public.consulta_precos_gravar_notas(bigint[],jsonb), public.consulta_precos_acesso();
--   drop table public.consulta_precos_itens, public.consulta_precos_produtos, public.consulta_precos_acessos, public.consulta_precos_sync;
--   drop function public.consulta_precos_medida(text,int), public.consulta_precos_tipo(text), public.consulta_precos_junto(text), public.consulta_precos_norm(text);

-- Texto para busca: minúsculas, sem acento, só letras, números e a vírgula decimal. Mesma regra de norm() em src/consulta-precos-calc.js.
create or replace function public.consulta_precos_norm(t text) returns text
language sql immutable parallel safe set search_path = pg_catalog, pg_temp as $$
  select btrim(translate(regexp_replace(regexp_replace(
    translate(lower(translate(coalesce(t, ''), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ~', 'AAAAAEEEEIIIIOOOOOUUUUCN ')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
    '(\d)[.,](\d)', '\1~\2', 'g'), '[^a-z0-9~]+', ' ', 'g'), '~', ','));
$$;
-- Código sem separador: "VPER-172", "vper 172" e "VPER172" são o mesmo.
create or replace function public.consulta_precos_junto(t text) returns text
language sql immutable parallel safe set search_path = pg_catalog, pg_temp as $$
  select regexp_replace(public.consulta_precos_norm(t), '[^a-z0-9]', '', 'g');
$$;
-- "Elevador de Carga - 2000 - 12 - 35,76 - MRL" (kg, paradas, percurso em m) e "Escada Rolante - 35º - 1000mm 4500mm"
-- (graus, largura e desnível em mm). Fora desses formatos é peça.
create or replace function public.consulta_precos_tipo(d text) returns text
language sql immutable parallel safe set search_path = pg_catalog, pg_temp as $$
  select case
    when d ~* '^\s*elevador\y\D*\d+\s*[-–—]\s*\d+\s*[-–—]\s*\d' then 'elevador'
    when d ~* '^\s*escadas?\s+rolantes?\y\D*\d{1,2}\s*[°º]\D*\d{3,4}\s*mm\D*\d{3,5}\s*mm' then 'escada'
    when d ~* '^\s*esteiras?\s+rolantes?\y\D*\d{1,2}\s*[°º]\D*\d{3,4}\s*mm\D*\d{3,5}\s*mm' then 'esteira'
  end;
$$;
create or replace function public.consulta_precos_medida(d text, n int) returns numeric
language sql immutable parallel safe set search_path = pg_catalog, pg_temp as $$
  select replace((case public.consulta_precos_tipo(d)
    when 'elevador' then regexp_match(d, '^\s*elevador\y\D*(\d+)\s*[-–—]\s*(\d+)\s*[-–—]\s*(\d+(?:[.,]\d+)?)', 'i')
    else regexp_match(d, '^\s*\w+\s+\w+\D*(\d{1,2})\s*[°º]\D*(\d{3,4})\s*mm\D*(\d{3,5})\s*mm', 'i')
  end)[n], ',', '.')::numeric
  where public.consulta_precos_tipo(d) is not null;
$$;

-- Itens das notas de saída que são venda. O custo médio que vem na nota do Omie NÃO é guardado aqui.
create table if not exists public.consulta_precos_itens (
  nf_id bigint not null,
  seq integer not null,
  numero text,
  emissao date not null,
  cfop text not null,
  papel text not null check (papel in ('venda', 'faturamento', 'entrega')), -- faturamento = simples faturamento (x.922); entrega = x.116/x.117
  codigo_pedido bigint,
  codigo_cliente bigint not null,
  cliente text,
  vendedor_codigo bigint,
  codigo_produto bigint not null,
  codigo text,
  descricao text,
  unidade text,
  quantidade numeric(14,4) not null,
  valor_produto numeric(16,2) not null,  -- sem IPI, já com o desconto
  ipi numeric(16,2) not null default 0,
  busca text generated always as (public.consulta_precos_norm(coalesce(codigo, '') || ' ' || public.consulta_precos_junto(codigo) || ' ' || coalesce(descricao, ''))) stored,
  codigo_junto text generated always as (public.consulta_precos_junto(codigo)) stored,
  tipo text generated always as (public.consulta_precos_tipo(descricao)) stored,
  m1 numeric generated always as (public.consulta_precos_medida(descricao, 1)) stored,
  m2 numeric generated always as (public.consulta_precos_medida(descricao, 2)) stored,
  m3 numeric generated always as (public.consulta_precos_medida(descricao, 3)) stored,
  primary key (nf_id, seq)
);
create index if not exists consulta_precos_itens_produto on public.consulta_precos_itens (codigo_produto, codigo_cliente);
create index if not exists consulta_precos_itens_junto on public.consulta_precos_itens (codigo_junto);
create index if not exists consulta_precos_itens_pedido on public.consulta_precos_itens (codigo_pedido);

-- Cadastro de produtos do Omie: separa "nunca vendemos" de "não temos este produto".
create table if not exists public.consulta_precos_produtos (
  codigo_produto bigint primary key,
  codigo text,
  descricao text,
  preco numeric(16,4),
  execucao bigint,
  busca text generated always as (public.consulta_precos_norm(coalesce(codigo, '') || ' ' || public.consulta_precos_junto(codigo) || ' ' || coalesce(descricao, ''))) stored,
  codigo_junto text generated always as (public.consulta_precos_junto(codigo)) stored,
  tipo text generated always as (public.consulta_precos_tipo(descricao)) stored,
  m1 numeric generated always as (public.consulta_precos_medida(descricao, 1)) stored,
  m2 numeric generated always as (public.consulta_precos_medida(descricao, 2)) stored,
  m3 numeric generated always as (public.consulta_precos_medida(descricao, 3)) stored
);
create index if not exists consulta_precos_produtos_junto on public.consulta_precos_produtos (codigo_junto);

-- Quem vê custo e fornecedor. Os e-mails entram direto no banco, nunca neste arquivo: o repositório é público.
create table if not exists public.consulta_precos_acessos (
  email text primary key check (email = lower(email)),
  criado_em timestamptz not null default now()
);

create table if not exists public.consulta_precos_sync (
  id bigint generated always as identity primary key,
  iniciado_em timestamptz not null default now(),
  terminado_em timestamptz,
  de date,
  ate date,
  completa boolean not null default false,  -- leu desde a primeira nota
  ok boolean,
  erro text,
  detalhe jsonb
);

-- Fechadas (Art. 26): a tela só lê pelas funções abaixo.
alter table public.consulta_precos_itens enable row level security;
alter table public.consulta_precos_produtos enable row level security;
alter table public.consulta_precos_acessos enable row level security;
alter table public.consulta_precos_sync enable row level security;
revoke all on table public.consulta_precos_itens, public.consulta_precos_produtos, public.consulta_precos_acessos, public.consulta_precos_sync from anon, authenticated;

-- 'restrito' (vê custo e fornecedor), 'vendedor' ou nulo (não abre a tela).
create or replace function public.consulta_precos_acesso() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when not public.vp_usuario_ativo() then null
    when exists (select 1 from public.consulta_precos_acessos a where a.email = lower(public.vp_email())) then 'restrito'
    when public.vp_tem_capacidade('consulta-precos', 'ver') then 'vendedor'
  end;
$$;

-- Troca, de uma vez, os itens das notas lidas: nota cancelada depois da venda some da consulta.
create or replace function public.consulta_precos_gravar_notas(p_notas bigint[], p_linhas jsonb) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  delete from public.consulta_precos_itens where nf_id = any (p_notas);
  insert into public.consulta_precos_itens (nf_id, seq, numero, emissao, cfop, papel, codigo_pedido, codigo_cliente, cliente, vendedor_codigo,
    codigo_produto, codigo, descricao, unidade, quantidade, valor_produto, ipi)
  select x.nf_id, x.seq, x.numero, x.emissao, x.cfop, x.papel, x.codigo_pedido, x.codigo_cliente, x.cliente, x.vendedor_codigo,
    x.codigo_produto, x.codigo, x.descricao, x.unidade, x.quantidade, x.valor_produto, coalesce(x.ipi, 0)
  from jsonb_to_recordset(coalesce(p_linhas, '[]'::jsonb)) as x(nf_id bigint, seq int, numero text, emissao date, cfop text, papel text, codigo_pedido bigint,
    codigo_cliente bigint, cliente text, vendedor_codigo bigint, codigo_produto bigint, codigo text, descricao text, unidade text,
    quantidade numeric, valor_produto numeric, ipi numeric);
  get diagnostics n = row_count;
  return n;
end $$;

/* A consulta do vendedor. p_filtro vem de interpretar() em src/consulta-precos-calc.js:
   { codigo, termos: [..], tipo, m1: [min,max], m2: [min,max], m3: [min,max] }.
   Uma linha por cliente e produto, com a compra mais recente. Nunca devolve custo nem fornecedor. */
create or replace function public.consulta_precos_buscar(p_filtro jsonb, p_cliente bigint default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_codigo text := public.consulta_precos_junto(p_filtro->>'codigo');
  v_tipo text := p_filtro->>'tipo';
  v_termos text[];
  a1 numeric := (p_filtro#>>'{m1,0}')::numeric; b1 numeric := (p_filtro#>>'{m1,1}')::numeric;
  a2 numeric := (p_filtro#>>'{m2,0}')::numeric; b2 numeric := (p_filtro#>>'{m2,1}')::numeric;
  a3 numeric := (p_filtro#>>'{m3,0}')::numeric; b3 numeric := (p_filtro#>>'{m3,1}')::numeric;
  v_em timestamptz; v_linhas jsonb; v_total integer; v_cadastro jsonb;
begin
  if public.consulta_precos_acesso() is null then
    raise exception 'Sem acesso à Consulta de Preços.' using errcode = '42501';
  end if;
  -- Sem a leitura inteira das notas, "nunca vendemos" poderia ser mentira.
  if not exists (select 1 from public.consulta_precos_sync where ok and completa) then
    return jsonb_build_object('situacao', 'sem_carga', 'total', 0, 'linhas', '[]'::jsonb);
  end if;
  select max(terminado_em) into v_em from public.consulta_precos_sync where ok;

  select array_agg('%' || t || '%') into v_termos
  from (select public.consulta_precos_norm(value) t from jsonb_array_elements_text(coalesce(p_filtro->'termos', '[]'::jsonb)) limit 12) z where t <> '';
  -- Código exato ganha da busca por pedaço: "VPER-172" não traz o VPER-1720.
  if coalesce(v_codigo, '') = '' or not (exists (select 1 from public.consulta_precos_itens where codigo_junto = v_codigo)
      or exists (select 1 from public.consulta_precos_produtos where codigo_junto = v_codigo)) then
    v_codigo := null;
  end if;
  if v_codigo is null and v_termos is null and v_tipo is null then
    raise exception 'Escreva o nome ou o código do produto.' using errcode = '22023';
  end if;

  with itens as (
    select i.* from public.consulta_precos_itens i
    where case when v_codigo is not null then i.codigo_junto = v_codigo else
          (v_termos is null or i.busca like all (v_termos)) and (v_tipo is null or i.tipo = v_tipo)
      and (a1 is null or i.m1 between a1 and b1) and (a2 is null or i.m2 between a2 and b2) and (a3 is null or i.m3 between a3 and b3) end
      -- Simples faturamento e entrega são uma venda só: vale o preço da primeira nota.
      and (i.papel <> 'entrega' or not exists (select 1 from public.consulta_precos_itens f
        where f.codigo_produto = i.codigo_produto and f.codigo_cliente = i.codigo_cliente and f.papel = 'faturamento'))
      and not exists (select 1 from public.crm_vendas v where v.codigo_pedido = i.codigo_pedido and v.devolvido)
  ), por_nota as (
    select codigo_cliente, codigo_produto, nf_id, max(numero) numero, max(emissao) emissao, max(cliente) cliente, max(codigo) codigo, max(descricao) descricao,
      max(tipo) tipo, max(m1) m1, max(m2) m2, max(m3) m3, max(unidade) unidade, sum(quantidade) qtd, sum(valor_produto) valor, sum(ipi) ipi,
      max(vendedor_codigo) vendedor_codigo, max(codigo_pedido) codigo_pedido
    from itens group by codigo_cliente, codigo_produto, nf_id having sum(quantidade) > 0 and sum(valor_produto) > 0
  ), ultimas as (
    select distinct on (codigo_cliente, codigo_produto) * from por_nota order by codigo_cliente, codigo_produto, emissao desc, nf_id desc
  ), pedidos as (
    -- Venda fechada que ainda não tem nota (separar, faturar, pedido de venda). Poucas linhas: as medidas são calculadas na hora.
    select v.codigo_cliente, v.vendedor_codigo, v.data_venda, t.codigo_produto, t.codigo, t.descricao, t.quantidade,
      public.consulta_precos_tipo(t.descricao) tipo, public.consulta_precos_medida(t.descricao, 1) m1, public.consulta_precos_medida(t.descricao, 2) m2,
      public.consulta_precos_medida(t.descricao, 3) m3,
      public.consulta_precos_norm(coalesce(t.codigo, '') || ' ' || public.consulta_precos_junto(t.codigo) || ' ' || coalesce(t.descricao, '')) busca
    from public.crm_vendas v join public.crm_venda_itens t using (codigo_pedido)
    where v.etapa in ('20', '50', '80') and not v.cancelado and not v.devolvido and not v.pendente and v.fora_motivo is null
      and t.codigo_produto is not null and v.codigo_cliente is not null
      and not exists (select 1 from public.consulta_precos_itens i where i.codigo_pedido = v.codigo_pedido)
  ), abertos as (
    select distinct on (codigo_cliente, codigo_produto) * from pedidos p
    where case when v_codigo is not null then public.consulta_precos_junto(p.codigo) = v_codigo else
          (v_termos is null or p.busca like all (v_termos)) and (v_tipo is null or p.tipo = v_tipo)
      and (a1 is null or p.m1 between a1 and b1) and (a2 is null or p.m2 between a2 and b2) and (a3 is null or p.m3 between a3 and b3) end
    order by codigo_cliente, codigo_produto, data_venda desc
  ), linhas as (
    select u.codigo_cliente, u.cliente, u.codigo_produto, u.codigo, u.descricao, u.tipo, u.m1, u.m2, u.m3, u.unidade, u.qtd,
      round(u.valor / u.qtd, 2) preco, round(u.ipi / u.qtd, 2) ipi, u.emissao data, ltrim(u.numero, '0') nf,
      coalesce(u.vendedor_codigo, (select v.vendedor_codigo from public.crm_vendas v where v.codigo_pedido = u.codigo_pedido)) vendedor_codigo,
      case when a.data_venda > u.emissao then a.data_venda end pedido_em
    from ultimas u left join abertos a using (codigo_cliente, codigo_produto)
    union all
    select a.codigo_cliente, null, a.codigo_produto, a.codigo, a.descricao, a.tipo, a.m1, a.m2, a.m3, null, a.quantidade,
      null, null, null, null, a.vendedor_codigo, a.data_venda
    from abertos a where not exists (select 1 from ultimas u where u.codigo_cliente = a.codigo_cliente and u.codigo_produto = a.codigo_produto)
  ), prontas as (
    select l.*, coalesce(c.nome, l.cliente, 'Cliente ' || l.codigo_cliente) nome_cliente, ve.nome vendedor,
      count(*) over () total, row_number() over (order by (l.codigo_cliente = p_cliente) is true desc, l.preco desc nulls last, coalesce(c.nome, l.cliente), l.codigo) ordem
    from linhas l left join public.crm_clientes c on c.codigo = l.codigo_cliente left join public.crm_vendedores ve on ve.codigo = l.vendedor_codigo
  )
  select coalesce(max(total), 0), coalesce(jsonb_agg(jsonb_build_object(
    'cliente_codigo', codigo_cliente, 'cliente', nome_cliente, 'do_cliente', (codigo_cliente = p_cliente) is true, 'codigo', codigo, 'descricao', descricao,
    'tipo', tipo, 'm1', m1, 'm2', m2, 'm3', m3, 'unidade', unidade, 'quantidade', qtd, 'preco', preco, 'ipi', ipi, 'data', data, 'nf', nf,
    'vendedor', vendedor, 'pedido_em', pedido_em) order by ordem) filter (where ordem <= 300), '[]'::jsonb)
  into v_total, v_linhas from prontas;

  if v_total > 0 then
    return jsonb_build_object('situacao', 'ok', 'total', v_total, 'linhas', v_linhas, 'atualizado_em', v_em);
  end if;
  select jsonb_agg(jsonb_build_object('codigo', codigo, 'descricao', descricao, 'preco', nullif(preco, 0)) order by codigo) into v_cadastro from (
    select p.codigo, p.descricao, p.preco from public.consulta_precos_produtos p
    where case when v_codigo is not null then p.codigo_junto = v_codigo else
          (v_termos is null or p.busca like all (v_termos)) and (v_tipo is null or p.tipo = v_tipo)
      and (a1 is null or p.m1 between a1 and b1) and (a2 is null or p.m2 between a2 and b2) and (a3 is null or p.m3 between a3 and b3) end
    order by p.codigo limit 20) z;
  return jsonb_build_object('situacao', case when v_cadastro is null then 'nao_existe' else 'nunca_vendido' end,
    'total', 0, 'linhas', '[]'::jsonb, 'cadastro', coalesce(v_cadastro, '[]'::jsonb), 'atualizado_em', v_em);
end $$;

-- Escolha do cliente: qualquer vendedor consulta qualquer cliente.
create or replace function public.consulta_precos_clientes(p_busca text) returns table (codigo bigint, nome text, uf text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_termos text[];
begin
  if public.consulta_precos_acesso() is null then
    raise exception 'Sem acesso à Consulta de Preços.' using errcode = '42501';
  end if;
  select array_agg('%' || t || '%') into v_termos from (select t from regexp_split_to_table(public.consulta_precos_norm(p_busca), ' ') t where t <> '' limit 8) z;
  if v_termos is null then return; end if;
  return query select c.codigo, c.nome, c.uf from public.crm_clientes c
    where c.nome is not null and public.consulta_precos_norm(c.nome) like all (v_termos) order by c.nome limit 20;
end $$;

-- Custo e fornecedor da última compra: só para a lista restrita. Sem registro = a linha não volta ou volta vazia.
create or replace function public.consulta_precos_custos(p_codigos text[]) returns table (codigo text, fornecedor text, custo numeric, data date)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if public.consulta_precos_acesso() is distinct from 'restrito' then
    raise exception 'Custo e fornecedor são restritos.' using errcode = '42501';
  end if;
  return query select f.codigo, nullif(btrim(f.fornecedor_nome), ''), nullif(f.preco_unitario, 0), f.data_pedido
    from public.importacao_varejo_fornecedor f where f.codigo = any (p_codigos[1:300]);
end $$;

revoke all on function public.consulta_precos_acesso(), public.consulta_precos_gravar_notas(bigint[], jsonb), public.consulta_precos_buscar(jsonb, bigint),
  public.consulta_precos_clientes(text), public.consulta_precos_custos(text[]) from public, anon, authenticated;
grant execute on function public.consulta_precos_acesso(), public.consulta_precos_buscar(jsonb, bigint), public.consulta_precos_clientes(text),
  public.consulta_precos_custos(text[]) to authenticated;
grant execute on function public.consulta_precos_acesso(), public.consulta_precos_gravar_notas(bigint[], jsonb) to service_role;

-- Quem hoje abre os Formulários (vendedores e gestão comercial) começa com a Consulta de Preços. Administrador já passa.
insert into public.alcadas_capacidade (perfil_id, modulo, capacidade, concedido_por, concedido_em)
select distinct perfil_id, 'consulta-precos', 'ver', 'migration consulta_precos', now()
from public.alcadas_capacidade where modulo = 'formularios' and capacidade = 'ver'
on conflict (perfil_id, modulo, capacidade) do nothing;
