-- Depois da parte B: a última etapa não conclui, e ninguém conclui por fora.
\set ON_ERROR_STOP on
create or replace function pg_temp.sou(p text) returns void language plpgsql as $$ begin perform set_config('request.jwt.claims', case when p is null then '' else jsonb_build_object('email', p)::text end, false); execute 'set role ' || case when p is null then 'anon' else 'authenticated' end; end $$;
create or replace function pg_temp.ok(p boolean, p_msg text) returns void language plpgsql as $$ begin if p is not true then raise exception 'FALHOU: %', p_msg; end if; raise notice 'ok %', p_msg; end $$;
create or replace function pg_temp.recusa(p_sql text, p_msg text) returns void language plpgsql as $$ begin execute p_sql; raise exception 'DEVERIA RECUSAR: %', p_sql; exception when others then if sqlerrm like 'DEVERIA RECUSAR%' or sqlerrm not ilike '%' || p_msg || '%' then raise exception 'esperava "%", veio: %', p_msg, sqlerrm; end if; end $$;
grant execute on all functions in schema pg_temp to public;
select pg_temp.sou(null);
create temp table e2 as select (x->>'id')::uuid id, (x->>'ordem')::int n from jsonb_array_elements(public_oficina_obter('tokencorrimao00000000001')->'passos') x; grant select on e2 to public;
select public_fab_flegar('tokencorrimao00000000001', id, true, 'Zé') from e2 order by n;
select pg_temp.ok((public_fab_flegar('tokencorrimao00000000001', (select id from e2 where n = 6), true, 'Zé')->>'feitas')::int = 6, 'aba antiga da oficina continua marcando');
select pg_temp.ok((select status = 'em_producao' from pcp_ordens where numero = 'OP-0910'), 'a última etapa não conclui mais');
select pg_temp.recusa('update pcp_ordens set status = ''concluida'' where numero = ''OP-0910''', 'conferência final é feita');
select pg_temp.recusa(format('select public_fab_flegar(''tokencorrimao00000000001'', %L, false)', (select id from e2 where n = 1)), 'só o sistema interno');
update pcp_ordens set status = 'concluida' where numero = 'OP-0902'; -- sem ordem aberta, o PCP continua concluindo a ordem do pedido
select pg_temp.sou('confere@teste.local');
select pg_temp.ok(fab_ordem_conferir('30000000-0000-0000-0000-000000000001')->'ordem'->>'status' = 'concluida', 'a conferência conclui o corrimão');
reset role;
select pg_temp.ok((select count(*) = 1 from jsonb_array_elements(_qc_dados_brutos()->'ops') x where x->>'numero' = 'OP-0901-Q1'), 'quadro conferido continua no cálculo do pedido');
-- Fiscal: pedido com ordem aberta nunca fica na fila. Cobre a filha, a ordem sem mãe (Separação) e o outro registro do mesmo número no Omie.
create function pg_temp.fila(n text) returns boolean language sql volatile security definer as $$ select exists (select 1 from public.pcp_ordens m join public.pcp_pedidos p on p.codigo_pedido = m.pedido_codigo where m.frente = 'pedido' and m.status = 'concluida' and p.numero_pedido = n) $$;
create function pg_temp.pronta(p uuid) returns void language plpgsql security definer as $$ begin insert into public.fab_status (ordem_id, etapa_id, flegado, flegado_em, flegado_por) select p, e.id, true, now(), 'Zé' from public.fab_etapas e join public.pcp_ordens o on o.id = p and e.destino = o.frente on conflict (ordem_id, etapa_id) do update set flegado = true; end $$;
grant execute on function pg_temp.fila(text), pg_temp.pronta(uuid) to public;
insert into pcp_pedidos (codigo_pedido, numero_pedido, etapa) values (50, '9050', '20'), (51, '9050', '20');
insert into pcp_ordens (id, frente, pedido_codigo, quantidade, titulo) values ('50000000-0000-0000-0000-000000000000', 'pedido', 50, 1, 'Pedido 9050');
insert into pcp_ordens (id, frente, ordem_mae_id, pedido_codigo, quantidade, titulo) values ('50000000-0000-0000-0000-000000000001', 'corte', '50000000-0000-0000-0000-000000000000', 50, 1, 'Corte — A');
insert into pcp_ordens (id, frente, pedido_codigo, quantidade, titulo) values ('50000000-0000-0000-0000-000000000002', 'corte', 50, 1, 'Corte — B'), ('50000000-0000-0000-0000-000000000003', 'corte', 51, 1, 'Corte — C');
select pg_temp.pronta(id) from pcp_ordens where pedido_codigo in (50, 51) and frente = 'corte';
select pg_temp.sou('confere@teste.local');
select pg_temp.ok(not (fab_ordem_conferir('50000000-0000-0000-0000-000000000001')->>'pedido_concluido')::boolean and not pg_temp.fila('9050'), 'última filha pronta, mas há ordem sem mãe aberta: fora da fila');
select pg_temp.ok(not (fab_ordem_conferir('50000000-0000-0000-0000-000000000002')->>'pedido_concluido')::boolean and not pg_temp.fila('9050'), 'outro registro do mesmo número aberto: fora da fila');
select pg_temp.recusa('update pcp_ordens set status = ''concluida'' where id = ''50000000-0000-0000-0000-000000000000''', 'Ainda há 1 ordem aberta');
reset role;
select pg_temp.recusa('update public.pcp_ordens set status = ''concluida'' where id = ''50000000-0000-0000-0000-000000000000''', 'toda pronta');
select pg_temp.recusa('insert into public.pcp_ordens (frente, pedido_codigo, quantidade, status, titulo) values (''pedido'', 51, 1, ''concluida'', ''x'')', 'toda pronta');
insert into pcp_ordens (id, frente, pedido_codigo, quantidade, titulo) values ('50000000-0000-0000-0000-000000000004', 'corte', 50, 1, 'Corte — D'); -- acha a mãe pelo pedido
select pg_temp.pronta('50000000-0000-0000-0000-000000000004');
select pg_temp.sou('confere@teste.local');
select fab_ordem_conferir('50000000-0000-0000-0000-000000000003') is not null;
select pg_temp.ok((fab_ordem_conferir('50000000-0000-0000-0000-000000000004')->>'pedido_concluido')::boolean and pg_temp.fila('9050'), 'tudo conferido: entra na fila');
select pg_temp.ok((fab_ordem_reabrir('50000000-0000-0000-0000-000000000002', 'etiqueta')->>'pedido_reaberto')::boolean and not pg_temp.fila('9050'), 'reabrir uma ordem tira da fila');
select pg_temp.ok((fab_ordem_conferir('50000000-0000-0000-0000-000000000002')->>'pedido_concluido')::boolean and pg_temp.fila('9050'), 'conferida de novo: volta para a fila');
reset role;
insert into pcp_ordens (id, frente, pedido_codigo, quantidade, titulo) values ('50000000-0000-0000-0000-000000000005', 'corte', 50, 1, 'Corte — E');
select pg_temp.ok(not pg_temp.fila('9050'), 'ordem nova tira o pedido da fila');
update pcp_ordens set status = 'cancelada' where id = '50000000-0000-0000-0000-000000000005'; update pcp_ordens set status = 'concluida' where id = '50000000-0000-0000-0000-000000000000';
update pcp_pedidos set faturado = true where codigo_pedido = 50; update pcp_ordens set status = 'aguardando' where id = '50000000-0000-0000-0000-000000000005';
select pg_temp.ok(pg_temp.fila('9050'), 'nota já emitida: a ordem do pedido não muda');
delete from pcp_ordens where pedido_codigo in (50, 51) and frente <> 'pedido'; delete from pcp_ordens where pedido_codigo = 50; delete from pcp_pedidos where codigo_pedido in (50, 51);
insert into pcp_ordens (frente, quantidade, titulo) values ('corrimao', 1, 'Guarda');
select pg_temp.sou('confere@teste.local');
select pg_temp.recusa('update pcp_ordens set liberada_em = now() where titulo = ''Guarda''', 'liberado na tela');
reset role; delete from pcp_ordens where titulo = 'Guarda';
select 'TUDO OK (parte B)' resultado;
