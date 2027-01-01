-- Fabricação única, parte B: A VIRADA (31/12/2026). Aplicar junto com o merge da tela nova, antes dele (o merge leva cerca de 1 minuto para ir ao ar).
-- Antes da tela nova, corrimão e corte prontos ficam "em produção" sem botão de concluir; por isso as duas coisas vão juntas.
-- Depende da parte A. Desfazer: supabase/rollback/20270102110000_fabricacao_unica_b.sql, mais o revert do merge.
-- NÃO APLICAR sem o "Confirmo" (Art. 14).

-- 1. A última etapa de corrimão e corte não conclui mais a ordem: quem conclui é a conferência final.
--    A assinatura é a mesma, para uma aba antiga da oficina que ficou aberta continuar marcando.
create or replace function public.public_fab_flegar(p_token text, p_etapa uuid, p_flegado boolean, p_por text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_l public.fab_links%rowtype; o public.pcp_ordens; v_interno boolean := public.vp_usuario_ativo(); v_por text;
begin
  select * into v_l from public.fab_links where token = p_token;
  if not found then raise exception 'fabricação: link inválido'; end if;
  if not p_flegado and not v_interno then raise exception 'fabricação: só o sistema interno desmarca etapa'; end if;
  o := public._fab_travar(v_l.ordem_id);
  v_por := case when v_interno then public.vp_email() else coalesce(nullif(left(btrim(replace(coalesce(p_por, ''), '@', ' ')), 60), ''), 'chão de fábrica') end;
  perform public._fab_marcar(o, p_etapa, p_flegado, v_por, case when v_interno then 'hub' else 'oficina' end);
  return (select jsonb_build_object('ok', true, 'feitas', count(*) filter (where t.feita), 'total', count(*)) from public._fab_passos(o) t);
end $$;

-- 2. Pedidos com Quadro nos links públicos: o quadro conferido segue contando no percentual do pedido (a tela interna faz a mesma conta).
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

  -- Quadro já conferido continua contando (como 100%) enquanto o pedido dele estiver na lista; sem isto a barra cairia ao concluir.
  select v_opsativas || coalesce(array_agg(o.id), '{}') into v_opsativas from public.pcp_ordens o
   left join public.pcp_ordens m on m.id = o.ordem_mae_id
   where o.frente = 'quadro' and o.status = 'concluida' and o.conferida_em is not null
     and not (coalesce(o.pedido_codigo, m.pedido_codigo) = any (v_arq))
     and coalesce(o.pedido_codigo, m.pedido_codigo) in (
       select coalesce(a.pedido_codigo, am.pedido_codigo) from public.pcp_ordens a left join public.pcp_ordens am on am.id = a.ordem_mae_id where a.id = any (v_opsativas)
       union select x.codigo_pedido from public.pcp_pedido_itens x join public.pcp_pedidos p on p.codigo_pedido = x.codigo_pedido
        where x.codigo = any (v_cod) and p.etapa = '20' and not p.cancelado and not p.so_separacao);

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

-- 3. Concluir quadro, corrimão ou corte só pela conferência final, também para quem gravar direto (tela antiga do PCP em cache).
create or replace function public.fab_guarda_conferencia() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    if new.conferida_em is not null or new.conferida_por is not null or (new.status = 'concluida' and new.frente in ('quadro', 'corrimao', 'corte')) then
      raise exception 'fabricacao: a conferência final é feita na tela Fabricação';
    end if;
    return new;
  end if;
  if (new.conferida_em, new.conferida_por, new.conferente_montou) is distinct from (old.conferida_em, old.conferida_por, old.conferente_montou)
     or (old.conferida_em is not null and new.status is distinct from old.status)
     or (coalesce(new.frente, old.frente) in ('quadro', 'corrimao', 'corte') and new.status = 'concluida' and old.status <> 'concluida') then
    raise exception 'fabricacao: a conferência final é feita na tela Fabricação';
  end if;
  if new.frente = 'corrimao' and (new.liberada_em, new.liberada_por) is distinct from (old.liberada_em, old.liberada_por) then raise exception 'fabricacao: o corrimão é liberado na tela Fabricação'; end if;
  return new;
end $$;
-- 4. O faturamento é só depois da fabricação (decisão de 01/01/2027). A Emissão de NF lê a ordem do pedido concluída como "pronto para faturar", então:
--    a) ninguém, nem o PCP nem um acerto direto no banco, conclui a ordem do pedido com alguma ordem dele aberta. Num acerto à mão, conclua as filhas antes;
--    b) ordem nova ou reaberta tira o pedido da fila, a menos que a nota já tenha saído.
create or replace function public.fab_guarda_fiscal() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  if tg_op = 'UPDATE' and old.status = 'concluida' then return new; end if;
  v_n := public._fab_abertas(new);
  if v_n > 0 then raise exception 'fabricacao: o pedido só vai para o Fiscal com a fabricação toda pronta. Ainda há % aberta(s)', v_n || case when v_n = 1 then ' ordem' else ' ordens' end; end if;
  return new;
end $$;
drop trigger if exists trg_fab_guarda_fiscal on public.pcp_ordens;
create trigger trg_fab_guarda_fiscal before insert or update of status on public.pcp_ordens for each row when (new.frente = 'pedido' and new.status = 'concluida') execute function public.fab_guarda_fiscal();

create or replace function public.fab_tira_do_fiscal() returns trigger
language plpgsql security definer set search_path = public as $$
declare m public.pcp_ordens%rowtype;
begin
  -- a trava na mãe faz quem estiver concluindo o pedido neste instante esperar e contar de novo
  for m in select * from public.pcp_ordens x where x.frente = 'pedido' and x.status <> 'cancelada' and (x.id = new.ordem_mae_id or x.pedido_codigo in (select public._fab_do_mesmo_pedido(new.pedido_codigo))) order by x.id for update loop
    if m.status = 'concluida' and not exists (select 1 from public.pcp_pedidos p where p.codigo_pedido = m.pedido_codigo and p.faturado) then
      update public.pcp_ordens set status = 'em_producao', data_finalizacao = null, qtd_produzida = null, qtd_perdida = null, updated_at = now() where id = m.id;
      perform public._fab_log(m.id, 'Pedido saiu da fila do Fiscal: há ordem aberta', jsonb_build_object('ordem', new.numero), coalesce(nullif(public.vp_email(), ''), 'sistema'), 'hub');
    end if;
  end loop;
  return null;
end $$;
drop trigger if exists trg_fab_tira_do_fiscal_novo on public.pcp_ordens;
create trigger trg_fab_tira_do_fiscal_novo after insert on public.pcp_ordens for each row when (new.frente <> 'pedido' and new.status in ('aguardando', 'em_producao')) execute function public.fab_tira_do_fiscal();
drop trigger if exists trg_fab_tira_do_fiscal on public.pcp_ordens;
create trigger trg_fab_tira_do_fiscal after update of status on public.pcp_ordens for each row
  when (new.frente <> 'pedido' and new.status in ('aguardando', 'em_producao') and old.status in ('concluida', 'cancelada')) execute function public.fab_tira_do_fiscal();
revoke all on function public.fab_guarda_fiscal(), public.fab_tira_do_fiscal() from public, anon, authenticated;
notify pgrst, 'reload schema';
