-- Corrimão em metros: uma ordem por LINHA do pedido. Antes a função somava as linhas do mesmo código e duas peças de 24,43 m viravam uma de 48,86 m.
-- Só muda o que nasce daqui em diante. O índice uq_pcp_ordens_item_unidade continua valendo: unidade_seq é a posição da linha entre as do item.
-- A mesma regra na tela: src/pcp-plano-calc.js. Desfazer: supabase/rollback/20270102120000_fabricacao_corrimao_por_linha.sql
create or replace function public.separacao_enviar_fabricacao(p_codigo_pedido bigint, p_codigo text, p_destino text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_email text := public.vp_email(); v_cod text := upper(btrim(coalesce(p_codigo, '')));
  v_ped public.pcp_pedidos%rowtype; v_it record; v_qtd numeric; v_un int; v_i int; v_ops jsonb := '[]'::jsonb;
  v_op public.pcp_ordens%rowtype; v_pecas numeric[]; v_tok text; v_exist text; v_titulo text;
begin
  if not public.vp_usuario_ativo() or coalesce(v_email, '') = '' then raise exception 'fabricação: sem sessão ativa'; end if;
  if p_destino not in ('corrimao', 'corte') then raise exception 'fabricação: destino inválido'; end if;
  if not public.vp_tem_capacidade('separacao', 'enviar_fabricacao') then
    raise exception 'fabricação: sem a alçada "Separação › Enviar para fabricação"';
  end if;
  select * into v_ped from public.pcp_pedidos where codigo_pedido = p_codigo_pedido;
  if not found then raise exception 'fabricação: pedido não encontrado'; end if;
  select upper(codigo) codigo, max(descricao) descricao, max(unidade) unidade, sum(quantidade) quantidade into v_it
    from public.pcp_pedido_itens where codigo_pedido = p_codigo_pedido and upper(codigo) = v_cod group by upper(codigo);
  if not found then raise exception 'fabricação: o item % não faz parte do pedido', v_cod; end if;
  if not exists (select 1 from public.estoque_separacao_pendencias where codigo_pedido = p_codigo_pedido and codigo = v_cod and resolvido_em is null and situacao = 'na_operacao') then
    raise exception 'fabricação: marque primeiro o item como "Na operação" na separação';
  end if;
  select string_agg(numero, ', ' order by numero) into v_exist from public.pcp_ordens
   where pedido_codigo = p_codigo_pedido and item_codigo = v_cod and status <> 'cancelada';
  if v_exist is not null then raise exception 'fabricação: este item já foi enviado — %', v_exist; end if;

  v_qtd := v_it.quantidade;
  if upper(btrim(coalesce(v_it.unidade, ''))) in ('UN', 'PC', 'PR', 'PAR', 'KIT') then
    v_pecas := array_fill(1::numeric, array[greatest(1, ceil(v_qtd)::int)]);
    if array_length(v_pecas, 1) = 1 then v_pecas := array[v_qtd]; end if;
  elsif p_destino = 'corrimao' then
    -- em metros, uma ordem por linha do pedido, com os metros dela; se a linha for mais de uma peça, o PCP divide ao liberar
    select array_agg(quantidade order by seq) into v_pecas from public.pcp_pedido_itens where codigo_pedido = p_codigo_pedido and upper(codigo) = v_cod and quantidade > 0;
  else
    v_pecas := array[v_qtd];   -- corte: uma ordem por item; os lances são lidos no pedido
  end if;
  if coalesce(v_qtd, 0) <= 0 or v_pecas is null then raise exception 'fabricação: o pedido está com quantidade zero neste item; confira o pedido no Omie'; end if;
  v_un := array_length(v_pecas, 1);
  for v_i in 1..v_un loop
    v_titulo := coalesce(v_it.descricao, v_cod) || case when v_un > 1 then format(' — unidade %s/%s', v_i, v_un) else '' end;
    insert into public.pcp_ordens (titulo, frente, pedido_codigo, item_codigo, unidade_seq, quantidade, cliente, prazo_entrega, criado_por, observacao)
    values (v_titulo, p_destino, p_codigo_pedido, v_cod, v_i, v_pecas[v_i], v_ped.cliente_nome, v_ped.data_previsao, v_email,
            format('Enviada da Separação (pedido %s, item %s)', v_ped.numero_pedido, v_cod))
    returning * into v_op;
    v_tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.fab_links (ordem_id, destino, token, criado_por) values (v_op.id, p_destino, v_tok, v_email);
    v_ops := v_ops || jsonb_build_object('id', v_op.id, 'numero', v_op.numero, 'token', v_tok);
  end loop;
  return jsonb_build_object('ok', true, 'ops', v_ops);
end $$;
