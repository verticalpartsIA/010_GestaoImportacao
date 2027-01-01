-- Desfaz a parte B: devolve as três funções exatamente como eram. As marcações continuam, pois as tabelas são as mesmas.
-- Ordem que terminou as etapas e ainda não foi conferida: na regra antiga ela já estaria concluída. O último comando LISTA essas ordens; concluir é decisão de pessoa.
drop trigger if exists trg_fab_guarda_fiscal on public.pcp_ordens;
drop trigger if exists trg_fab_tira_do_fiscal_novo on public.pcp_ordens;
drop trigger if exists trg_fab_tira_do_fiscal on public.pcp_ordens;
drop function if exists public.fab_guarda_fiscal();
drop function if exists public.fab_tira_do_fiscal();
create or replace function public.public_fab_flegar(p_token text, p_etapa uuid, p_flegado boolean, p_por text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_l public.fab_links%rowtype; v_total int; v_feitas int; v_por text; v_ord int;
begin
  select * into v_l from public.fab_links where token = p_token;
  if not found then raise exception 'fabricação: link inválido'; end if;
  if not exists (select 1 from public.fab_etapas where id = p_etapa and destino = v_l.destino) then raise exception 'fabricação: etapa inválida'; end if;
  if not p_flegado and not public.vp_usuario_ativo() then raise exception 'fabricação: só o sistema interno desmarca etapa'; end if;
  if p_flegado and exists (select 1 from public.fab_ocorrencias where ordem_id = v_l.ordem_id and status = 'aberta' and not tem_frente_trabalho) then
    raise exception 'fabricação: OP pausada por falta de material';
  end if;
  v_por := coalesce(nullif(btrim(p_por), ''), public.vp_email(), 'chão de fábrica');
  insert into public.fab_status (ordem_id, etapa_id, flegado, flegado_em, flegado_por)
  values (v_l.ordem_id, p_etapa, p_flegado, case when p_flegado then now() end, case when p_flegado then v_por end)
  on conflict (ordem_id, etapa_id) do update set flegado = excluded.flegado, flegado_em = excluded.flegado_em, flegado_por = excluded.flegado_por;
  select count(*) into v_total from public.fab_etapas where destino = v_l.destino;
  select count(*) into v_feitas from public.fab_status s join public.fab_etapas e on e.id = s.etapa_id where s.ordem_id = v_l.ordem_id and s.flegado and e.destino = v_l.destino;
  update public.pcp_ordens set
    status = case when v_feitas >= v_total then 'concluida' when v_feitas > 0 then 'em_producao' else 'aguardando' end,
    data_finalizacao = case when v_feitas >= v_total then current_date else null end,
    qtd_produzida = case when v_feitas >= v_total then quantidade else qtd_produzida end,
    updated_at = now()
  where id = v_l.ordem_id and status <> 'cancelada';
  return jsonb_build_object('ok', true, 'feitas', v_feitas, 'total', v_total);
end $$;

create or replace function public._qc_dados_brutos() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_cod text[]; v_ops jsonb; v_mae jsonb; v_status jsonb; v_chk jsonb; v_itq jsonb; v_ids bigint[]; v_ped jsonb; v_itens jsonb; v_fis jsonb;
  v_arq bigint[] := public._qc_cod_arquivados();
  v_opsativas uuid[];
begin
  select coalesce(array_agg(distinct codigo_produto), '{}') into v_cod from public.pcp_quadro_variante where codigo_produto is not null;

  select coalesce(array_agg(o.id), '{}') into v_opsativas from public.pcp_ordens o
   left join public.pcp_ordens m on m.id = o.ordem_mae_id
   where o.frente = 'quadro' and o.status in ('aguardando', 'em_producao')
     and not (coalesce(o.pedido_codigo, m.pedido_codigo) = any (v_arq));

  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'numero', o.numero, 'titulo', o.titulo, 'produto', o.produto, 'cliente', o.cliente,
           'status', o.status, 'prazo_entrega', o.prazo_entrega, 'data_abertura', o.data_abertura, 'pedido_codigo', o.pedido_codigo, 'ordem_mae_id', o.ordem_mae_id)), '[]'::jsonb)
    into v_ops from public.pcp_ordens o where o.id = any (v_opsativas);

  select coalesce(jsonb_object_agg(m.id::text, m.pedido_codigo), '{}'::jsonb) into v_mae
    from public.pcp_ordens m where m.id in (select ordem_mae_id from public.pcp_ordens where id = any (v_opsativas) and ordem_mae_id is not null);

  select coalesce(jsonb_agg(to_jsonb(s) || jsonb_build_object('fabricacao_quadro_itens',
           (select jsonb_build_object('id', i.id, 'texto', i.texto, 'ordem', i.ordem, 'peso', i.peso) from public.fabricacao_quadro_itens i where i.id = s.item_id))), '[]'::jsonb)
    into v_status from public.fabricacao_quadro_status s where s.ordem_id = any (v_opsativas);

  select coalesce(jsonb_agg(to_jsonb(i) order by i.ordem), '[]'::jsonb) into v_chk from public.fabricacao_quadro_itens i;

  select coalesce(jsonb_agg(jsonb_build_object('codigo_pedido', x.codigo_pedido, 'codigo', x.codigo, 'quantidade', x.quantidade)), '[]'::jsonb)
    into v_itq from public.pcp_pedido_itens x where x.codigo = any (v_cod) and not (x.codigo_pedido = any (v_arq));

  select coalesce(array_agg(distinct k), '{}') into v_ids from (
    select x.codigo_pedido k from public.pcp_pedido_itens x where x.codigo = any (v_cod)
    union select o.pedido_codigo from public.pcp_ordens o where o.id = any (v_opsativas) and o.pedido_codigo is not null
    union select m.pedido_codigo from public.pcp_ordens m where m.id in (select ordem_mae_id from public.pcp_ordens where id = any (v_opsativas) and ordem_mae_id is not null) and m.pedido_codigo is not null
  ) t where k is not null and not (k = any (v_arq));

  select coalesce(jsonb_agg(jsonb_build_object('codigo_pedido', p.codigo_pedido, 'numero_pedido', p.numero_pedido, 'etapa', p.etapa, 'origem', p.origem, 'cancelado', p.cancelado,
           'so_separacao', p.so_separacao, 'cliente_nome', p.cliente_nome, 'vendedor_nome', p.vendedor_nome, 'data_pedido', p.data_pedido, 'data_previsao', p.data_previsao)), '[]'::jsonb)
    into v_ped from public.pcp_pedidos p where p.codigo_pedido = any (v_ids);

  select coalesce(jsonb_agg(jsonb_build_object('codigo_pedido', i.codigo_pedido, 'codigo', i.codigo, 'descricao', i.descricao, 'unidade', i.unidade, 'quantidade', i.quantidade, 'obs_item', i.obs_item)), '[]'::jsonb)
    into v_itens from public.pcp_pedido_itens i where i.codigo_pedido = any (v_ids);

  select coalesce(jsonb_object_agg(c, q), '{}'::jsonb) into v_fis from (
    select cod c, coalesce(
             (select e.fisico from public.importacao_varejo_estoque e where upper(e.codigo) = cod limit 1),
             (select sum(p.quantidade) from public.pcp_estoque p where upper(p.codigo) = cod)) q
      from (select distinct upper(i.codigo) cod from public.pcp_pedido_itens i where i.codigo_pedido = any (v_ids) and position('#' in i.codigo) = 0) d
  ) z where q is not null;

  return jsonb_build_object('codigosQuadro', to_jsonb(v_cod), 'ops', v_ops, 'maePedido', v_mae, 'status', v_status, 'checklist', v_chk,
                            'itensQuadro', v_itq, 'pedidos', v_ped, 'itens', v_itens, 'fisico', v_fis);
end $$;

-- Guarda volta à versão da parte A (só protege quem conferiu).
create or replace function public.fab_guarda_conferencia() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    if new.conferida_em is not null or new.conferida_por is not null then raise exception 'fabricacao: a conferência final é feita na tela Fabricação'; end if;
    return new;
  end if;
  if (new.conferida_em, new.conferida_por, new.conferente_montou) is distinct from (old.conferida_em, old.conferida_por, old.conferente_montou)
     or (old.conferida_em is not null and new.status is distinct from old.status) then
    raise exception 'fabricacao: a conferência final é feita na tela Fabricação';
  end if;
  if new.frente = 'corrimao' and (new.liberada_em, new.liberada_por) is distinct from (old.liberada_em, old.liberada_por) then raise exception 'fabricacao: o corrimão é liberado na tela Fabricação'; end if;
  return new;
end $$;
notify pgrst, 'reload schema';
select o.numero, o.frente, 'todas as etapas feitas, sem conferência' as situacao from public.pcp_ordens o
 where o.frente in ('corrimao', 'corte') and o.status = 'em_producao' and not exists (select 1 from public.fab_etapas e where e.destino = o.frente
   and not exists (select 1 from public.fab_status s where s.ordem_id = o.id and s.etapa_id = e.id and s.flegado));
