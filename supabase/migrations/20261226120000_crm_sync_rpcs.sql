-- CRM › Vendas e Metas — Fase 3 (issue #1543): fim dos full-table scans e atomicidade de crm_venda_itens.
-- Só service_role (chamadas pela Edge Function sync-vendas-omie, nunca pelo navegador).

-- 1) Substitui os 5 full-table scans (crm_vendas/crm_clientes/crm_produtos/crm_vendedores/crm_venda_itens)
--    por uma única consulta: clientes e produtos referenciados pelas vendas/itens já gravados que AINDA
--    não existem nos caches crm_clientes/crm_produtos. Clientes ordenados pelos pedidos mais recentes primeiro
--    (quem tem venda recente importa mais pra sincronizar agora).
create or replace function public.crm_ids_faltantes()
returns jsonb
language sql security definer
set search_path = public
as $$
  select jsonb_build_object(
    'clientes', coalesce((
      select jsonb_agg(codigo_cliente order by data_venda desc) from (
        select distinct on (v.codigo_cliente) v.codigo_cliente, v.data_venda
        from public.crm_vendas v
        where v.codigo_cliente is not null
          and not exists (select 1 from public.crm_clientes c where c.codigo = v.codigo_cliente)
        order by v.codigo_cliente, v.data_venda desc
      ) x
    ), '[]'::jsonb),
    'produtos', coalesce((
      select jsonb_agg(distinct i.codigo_produto) from public.crm_venda_itens i
      where i.codigo_produto is not null
        and not exists (select 1 from public.crm_produtos p where p.codigo_produto = i.codigo_produto)
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.crm_ids_faltantes() from public, anon, authenticated;
grant execute on function public.crm_ids_faltantes() to service_role;

-- 2) Troca os itens de um conjunto de pedidos numa única transação: remove os antigos e insere os novos.
--    Elimina o risco de um pedido ficar sem itens (crm_vendas atualizada, crm_venda_itens vazia) se a leitura
--    falhar/der timeout entre o DELETE e o INSERT que a Edge Function fazia em 2 chamadas separadas.
--    p_itens: array de objetos com as colunas de crm_venda_itens (codigo_pedido, seq, codigo_produto, codigo,
--    descricao, quantidade, valor_total).
create or replace function public.crm_substituir_venda_itens(p_codigos bigint[], p_itens jsonb)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if p_codigos is null or array_length(p_codigos, 1) is null then return; end if;
  delete from public.crm_venda_itens where codigo_pedido = any(p_codigos);
  if p_itens is null or jsonb_array_length(p_itens) = 0 then return; end if;
  insert into public.crm_venda_itens (codigo_pedido, seq, codigo_produto, codigo, descricao, quantidade, valor_total)
  select
    (x->>'codigo_pedido')::bigint, (x->>'seq')::int, (x->>'codigo_produto')::bigint,
    x->>'codigo', x->>'descricao', (x->>'quantidade')::numeric, (x->>'valor_total')::numeric
  from jsonb_array_elements(p_itens) x
  on conflict (codigo_pedido, seq) do update set
    codigo_produto = excluded.codigo_produto, codigo = excluded.codigo, descricao = excluded.descricao,
    quantidade = excluded.quantidade, valor_total = excluded.valor_total;
end;
$$;
revoke all on function public.crm_substituir_venda_itens(bigint[], jsonb) from public, anon, authenticated;
grant execute on function public.crm_substituir_venda_itens(bigint[], jsonb) to service_role;

notify pgrst, 'reload schema';
