-- Gestão Importação › Compras: pendentes e a caminho (no lugar do Painel). docs/modulos/07_suprimentos_importacao.md, 7.1.
-- Aplicada em 02/01/2027 com o "Confirmo" do Gelson (Art. 14).
-- Só leitura: uma função que junta P.I., lotes de cotação, solicitações, embarques e notas de importação numa chamada.
-- Devolve FATOS; a regra de prazo, previsão e situação fica em src/acompanhamento-compras-calc.js (com teste).
-- Não devolve preço nem nome de fornecedor: `forn` é só um número para saber se a nota e a P.I. são do mesmo fornecedor.
-- Desfazer: drop function public.compras_acompanhamento(); drop function public.compras_acompanhamento_acesso();

-- Quem abre: usuário ativo com "ver" no Painel da Gestão Importação, em P.I. ou em Importação (Administrador sempre).
create or replace function public.compras_acompanhamento_acesso() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.vp_usuario_ativo() and (public.vp_tem_capacidade('gi-painel', 'ver')
    or public.vp_tem_capacidade('pi-importacao', 'ver') or public.vp_tem_capacidade('importacao', 'ver'));
$$;

create or replace function public.compras_acompanhamento() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v jsonb;
begin
  if public.compras_acompanhamento_acesso() is not true then
    raise exception 'Sem acesso ao acompanhamento de compras.' using errcode = '42501';
  end if;

  with
  pis as (
    select p.*, trim(p.numero_pi) numero,
      -- duas primeiras palavras do nome, sem pontuação: "ACME PARTS CO.,LTD" = "Acme Parts Co., Ltd."
      substring(btrim(regexp_replace(upper(coalesce(p.fornecedor, '')), '[^A-Z0-9]+', ' ', 'g')) from '^\S+ \S+') chave
    from public.pi_importacao p
    where coalesce(p.status, '') <> 'Cancelada'
  ),
  cods as (
    -- o código digitado pode ter espaço, TAB ou minúscula; a comparação com a nota ignora isso
    select distinct upper(regexp_replace(i->>'codigo_produto', '\s', '', 'g')) cod
    from pis cross join lateral jsonb_array_elements(coalesce(pis.itens, '[]'::jsonb)) i
  ),
  nfs as (
    select n.nf_numero, n.data_emissao, upper(regexp_replace(n.codigo, '\s', '', 'g')) cod, sum(n.qtd) qtd,
      substring(btrim(regexp_replace(upper(max(n.fornecedor_nome)), '[^A-Z0-9]+', ' ', 'g')) from '^\S+ \S+') chave
    from public.importacao_varejo_nf_import n
    where n.data_emissao >= (select min(coalesce(data_primeiro_pagamento, data_abertura, created_at::date)) from pis)
    group by 1, 2, 3
  ),
  chaves as (
    select chave, row_number() over (order by chave) n from (select chave from pis union select chave from nfs) z where chave is not null
  ),
  mar as (
    select e.id, 'maritimo' tipo, e.nome_embarque nome, e.status_etapa etapa, coalesce(e.eta_atual, e.eta_santos, e.eta_original) eta_informada,
      -- o espelho copia o ETA digitado; só é rastreio quando o robô já leu o navio
      case when m.tracking_updated_at is not null then m.eta end eta_rastreio, m.tracking_updated_at rastreio_em,
      least(e.presenca_carga, (m.chegada_confirmada_em at time zone 'America/Sao_Paulo')::date) chegou_em, e.data_entrega entrega
    from public.embarques_importacao e
    left join lateral (select * from public.embarques x where x.origem_embarque_importacao_id = e.id order by x.created_at desc limit 1) m on true
  ),
  aer as (
    select ap.pi_id, a.id, 'aereo' tipo, a.nome, a.status_etapa etapa, coalesce(a.eta_atual, a.eta_original) eta_informada,
      null::date eta_rastreio, null::timestamptz rastreio_em, a.presenca_carga chegou_em, a.data_entrega entrega
    from public.embarques_aereos_pi ap join public.embarques_aereos a on a.id = ap.embarque_id
    where a.excluido_em is null
  ),
  lotes_teste as (
    select l.id from public.iv_cotacao_lotes l
    where l.titulo ilike 'teste%' or exists (select 1 from public.iv_cotacao_decisoes d join public.iv_cotacao_convites c on c.id = d.convite_id
      where d.lote_id = l.id and c.fornecedor_nome ilike 'teste%')
  )
  select jsonb_build_object(
    'hoje', (now() at time zone 'America/Sao_Paulo')::date,
    'pis', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'numero', p.numero, 'status', p.status, 'cotacao', p.numero_cotacao, 'lote_id', p.producao->>'origem_lote', 'lote', l.numero,
        'criada', (p.created_at at time zone 'America/Sao_Paulo')::date, 'abertura', p.data_abertura, 'pagamento', p.data_primeiro_pagamento,
        'prontidao', p.data_prontidao, 'forn', k.n,
        'teste', p.fornecedor ilike 'teste%' or exists (select 1 from lotes_teste t where t.id = l.id),
        'itens', coalesce((select jsonb_agg(jsonb_build_object('codigo', nullif(upper(regexp_replace(i->>'codigo_produto', '\s', '', 'g')), ''),
            'descricao', coalesce(i->>'descricao_produto', i->>'descricao'), 'quantidade', i->>'quantidade', 'unidade', i->>'unidade_medida') order by o)
          from jsonb_array_elements(coalesce(p.itens, '[]'::jsonb)) with ordinality z(i, o)), '[]'::jsonb),
        -- só o número do embarque: o nome digitado costuma trazer fornecedor e cliente
        'embarque', case when x.id is not null then jsonb_build_object('id', x.id, 'tipo', x.tipo, 'numero', substring(x.nome from '^\s*(\d+)'), 'etapa', x.etapa,
            'eta_informada', x.eta_informada, 'eta_rastreio', x.eta_rastreio, 'rastreio_em', (x.rastreio_em at time zone 'America/Sao_Paulo')::date,
            'chegou_em', x.chegou_em, 'entrega', x.entrega) end))
      from pis p
      left join public.iv_cotacao_lotes l on l.id::text = p.producao->>'origem_lote'
      left join chaves k on k.chave = p.chave
      left join lateral (
        select * from (select id, tipo, nome, etapa, eta_informada, eta_rastreio, rastreio_em, chegou_em, entrega, 1 ordem from mar where mar.id = p.embarque_id
          union all select id, tipo, nome, etapa, eta_informada, eta_rastreio, rastreio_em, chegou_em, entrega, 2 from aer where aer.pi_id = p.id) u
        order by ordem limit 1) x on true), '[]'::jsonb),
    'lotes', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'numero', l.numero, 'status', l.status,
        'criado', (l.created_at at time zone 'America/Sao_Paulo')::date, 'aprovado', (l.aprovado_em at time zone 'America/Sao_Paulo')::date,
        'enviado', (select (min(c.enviado_em) at time zone 'America/Sao_Paulo')::date from public.iv_cotacao_convites c where c.lote_id = l.id and c.removido_em is null),
        'teste', exists (select 1 from lotes_teste t where t.id = l.id),
        'itens', coalesce((select jsonb_agg(jsonb_build_object('codigo', i.codigo, 'descricao', i.descricao, 'quantidade', i.quantidade_pedida, 'unidade', i.unidade) order by i.ordem)
          from public.iv_cotacao_itens i where i.lote_id = l.id and i.removido_em is null), '[]'::jsonb)))
      from public.iv_cotacao_lotes l
      where l.status in ('rascunho', 'em_cotacao')
        or (l.status = 'aprovado' and not exists (select 1 from pis p where p.producao->>'origem_lote' = l.id::text))), '[]'::jsonb),
    'solicitacoes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'numero', s.numero, 'criada', (s.created_at at time zone 'America/Sao_Paulo')::date,
        'desejada', s.data_desejada, 'urgencia', s.urgencia,
        'itens', (select jsonb_agg(jsonb_build_object('codigo', i.codigo, 'descricao', i.descricao, 'quantidade', i.quantidade, 'unidade', i.unidade) order by i.ordem)
          from public.iv_solicitacao_itens i where i.solicitacao_id = s.id and i.removido_em is null and i.lote_id is null)))
      from public.iv_solicitacoes s
      where s.status in ('enviada', 'em_analise')
        and exists (select 1 from public.iv_solicitacao_itens i where i.solicitacao_id = s.id and i.removido_em is null and i.lote_id is null)), '[]'::jsonb),
    'notas', coalesce((select jsonb_agg(jsonb_build_object('numero', ltrim(n.nf_numero, '0'), 'data', n.data_emissao, 'codigo', n.cod, 'qtd', n.qtd, 'forn', k.n)
        order by n.data_emissao, n.nf_numero)
      -- interessam as notas de um código comprado ou de um fornecedor com P.I.
      from nfs n left join chaves k on k.chave = n.chave
      where n.cod in (select cod from cods where cod <> '') or n.chave in (select chave from pis where chave is not null)), '[]'::jsonb),
    -- os contadores do Painel antigo que não saem das listas acima
    'contadores', jsonb_build_object('ims', (select count(*) from public.ims_importacao where aprovado is false and arquivado is not true),
      'embarques', (select count(*) from public.embarques_importacao where status_etapa <> 'Concluído' and arquivado is not true)),
    'notas_em', (select max(updated_at) from public.importacao_varejo_nf_import),
    'feriados', coalesce((select jsonb_agg(f.data order by f.data) from public.calendario_feriados f where f.ativo and f.conta_no_sla), '[]'::jsonb)
  ) into v;
  return v;
end $$;

revoke all on function public.compras_acompanhamento(), public.compras_acompanhamento_acesso() from public, anon;
grant execute on function public.compras_acompanhamento(), public.compras_acompanhamento_acesso() to authenticated, service_role;
