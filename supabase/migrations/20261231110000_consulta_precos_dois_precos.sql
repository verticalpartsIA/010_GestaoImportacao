-- Consulta de Preços (4.7): quando o cliente pagou preços diferentes pelo mesmo produto no dia da última compra, mostra cada preço numa linha.
-- Antes, duas notas do mesmo dia viravam só a última, e dois preços na mesma nota viravam uma média que ninguém cobrou.
-- Só se aplica com o "Confirmo" do Gelson (Art. 14), antes do merge.
-- Desfazer: recriar consulta_precos_buscar como em 20261231090000_consulta_precos.sql.
/* A consulta do vendedor. p_filtro vem de interpretar() em src/consulta-precos-calc.js:
   { codigo, termos: [..], tipo, m1: [min,max], m2: [min,max], m3: [min,max] }.
   Uma linha por cliente e produto, com a compra mais recente; se nesse dia houve mais de um preço, uma linha para cada. Nunca devolve custo nem fornecedor. */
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
  ), do_dia as (
    -- Só o dia da compra mais recente de cada cliente e produto.
    select *, valor_produto / quantidade pu from (select i.*, max(emissao) over (partition by codigo_cliente, codigo_produto) ultimo from itens i) z where emissao = ultimo
  ), degraus as (
    -- Preço que sobe mais de 0,5% em relação ao anterior é outro preço; menos que isso é arredondamento.
    select *, case when pu > 1.005 * lag(pu) over (partition by codigo_cliente, codigo_produto order by pu, nf_id, seq) then 1 else 0 end muda from do_dia
  ), faixas as (
    select *, sum(muda) over (partition by codigo_cliente, codigo_produto order by pu, nf_id, seq) faixa from degraus
  ), ultimas as (
    select codigo_cliente, codigo_produto, faixa, string_agg(distinct ltrim(numero, '0'), ', ') numero, max(emissao) emissao, max(cliente) cliente, max(codigo) codigo,
      max(descricao) descricao, max(tipo) tipo, max(m1) m1, max(m2) m2, max(m3) m3, max(unidade) unidade, sum(quantidade) qtd, sum(valor_produto) valor, sum(ipi) ipi,
      max(vendedor_codigo) vendedor_codigo, max(codigo_pedido) codigo_pedido
    from faixas group by codigo_cliente, codigo_produto, faixa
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
      round(u.valor / u.qtd, 2) preco, round(u.ipi / u.qtd, 2) ipi, u.emissao data, u.numero nf,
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
