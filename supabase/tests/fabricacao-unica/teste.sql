-- Regras do banco da Fabricação única. Cada bloco falha com exceção; no fim sai "TUDO OK".
\set ON_ERROR_STOP on
create or replace function pg_temp.sou(p text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', case when p is null then '' else jsonb_build_object('email', p)::text end, false);
  execute 'set role ' || case when p is null then 'anon' else 'authenticated' end; end $$;
create or replace function pg_temp.recusa(p_sql text, p_msg text) returns void language plpgsql as $$ begin
  execute p_sql; raise exception 'DEVERIA RECUSAR: %', p_sql;
  exception when others then if sqlerrm like 'DEVERIA RECUSAR%' or sqlerrm not ilike '%' || p_msg || '%' then raise exception 'esperava "%", veio: %', p_msg, sqlerrm; end if; end $$;
create or replace function pg_temp.ok(p boolean, p_msg text) returns void language plpgsql as $$ begin if p is not true then raise exception 'FALHOU: %', p_msg; end if; raise notice 'ok %', p_msg; end $$;
grant execute on all functions in schema pg_temp to public;
create or replace function pg_temp.passo(p uuid, n int, g text default 'etapa') returns uuid language sql as $$ select (x->>'id')::uuid from jsonb_array_elements(fab_ordem_obter(p)->'passos') x where x->>'grupo' = g and (x->>'ordem')::int = n $$;
create or replace function pg_temp.todas(p uuid) returns void language plpgsql as $$ declare x jsonb; begin for x in select * from jsonb_array_elements(fab_ordem_obter(p)->'passos') loop if not (x->>'feita')::boolean then perform fab_etapa_marcar(p, (x->>'id')::uuid, true); end if; end loop; end $$;
grant execute on all functions in schema pg_temp to public;
\set q1 '''20000000-0000-0000-0000-000000000001'''
\set q2 '''20000000-0000-0000-0000-000000000002'''
\set q3 '''20000000-0000-0000-0000-000000000003'''
\set os '''20000000-0000-0000-0000-000000000006'''
\set c1 '''30000000-0000-0000-0000-000000000001'''
\set k1 '''40000000-0000-0000-0000-000000000001'''
\set velha '''20000000-0000-0000-0000-000000000009'''

-- quem entra
select pg_temp.sou(null);
select pg_temp.recusa('select fab_ordens_listar()', 'permission denied');
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:q1) || ')', 'permission denied');
select pg_temp.recusa('select _fab_do_token(''tokenquadro0000000000001'')', 'permission denied');
select pg_temp.recusa('select * from fab_historico', 'permission denied');
select pg_temp.sou('inativo@teste.local'); select pg_temp.recusa('select fab_ordens_listar()', 'entre de novo');
select pg_temp.sou('fora@teste.local'); select pg_temp.recusa('select fab_ordens_listar()', 'não tem acesso');
select pg_temp.recusa('select fab_ordem_obter(' || quote_literal(:q1) || ')', 'não tem acesso');
select pg_temp.sou('soquadro@teste.local');
select pg_temp.ok((select bool_and(x->>'tipo' = 'quadro') and count(*) = 4 from jsonb_array_elements(fab_ordens_listar()->'ordens') x), 'só Quadros de Comando vê só quadro');
select pg_temp.recusa('select fab_ordem_obter(' || quote_literal(:c1) || ')', 'não tem acesso');
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:c1) || ')', 'não tem acesso');
select pg_temp.recusa('select fab_sobra_registrar(' || quote_literal(:k1) || ', 1)', 'não tem acesso');
select pg_temp.recusa('select fab_link_obter(' || quote_literal(:c1) || ')', 'não tem acesso');

-- leitura
select pg_temp.sou('monta@teste.local');
select pg_temp.ok((select count(*) = 7 from jsonb_array_elements(fab_ordens_listar()->'ordens') x), 'lista as 7 abertas');
select pg_temp.ok((select count(*) = 1 from jsonb_array_elements(fab_ordens_listar(true)->'ordens') x), 'lista a concluída antiga');
select pg_temp.ok(jsonb_array_length(fab_ordem_obter(:q1)->'passos') = 10, 'quadro com pedido: 6 etapas + 4 de fiação');
select pg_temp.ok(jsonb_array_length(fab_ordem_obter(:os)->'passos') = 10 and fab_ordem_obter(:os)->>'pedido' = '1300', 'ordem de serviço usa o pedido da ordem-mãe');
select pg_temp.ok(jsonb_array_length(fab_ordem_obter(:c1)->'passos') = 6 and jsonb_array_length(fab_ordem_obter(:k1)->'passos') = 3, 'corrimão 6, corte 3');
select pg_temp.ok((select x->>'estoque' = '5.5' from jsonb_array_elements(fab_ordem_obter(:q1)->'materiais') x where x->>'codigo' = 'MP-003'), 'estoque soma os locais');
select pg_temp.ok(j->>'pedido' = '9007' and j->>'unidade' = '2' and j->>'unidades' = '2', 'número do Omie sozinho; "2 de 2" separado') from fab_ordem_obter(:q2) j;
select pg_temp.ok(j->>'origem' = 'ordem_servico' and j->>'unidades' = '1', 'ordem de serviço se identifica como tal') from fab_ordem_obter(:os) j;
select pg_temp.ok(j->'linhas' = '[{"seq": 1, "unidade": "M", "quantidade": 24.43}, {"seq": 2, "unidade": "M", "quantidade": 24.43}]' and (j->>'quantidade')::numeric = 24.43 and j->>'linha' = '1' and j->>'linhas_com_ordem' = '2' and j->>'pecas_da_linha' = '1', 'corrimão: cada linha do pedido é um comprimento') from fab_ordem_obter(:c1) j;
select pg_temp.ok(jsonb_array_length(j->'linhas') = 4 and j->'linhas'->0->>'quantidade' = '30', 'corte: lances do pedido, sem somar') from fab_ordem_obter(:k1) j;
reset role;
-- pedido dividido no Omie: registro antigo zerado, novo com o mesmo número; e número trocado
insert into pcp_pedidos (codigo_pedido, numero_pedido, etapa) values (94, '9011', '50'); insert into pcp_pedido_itens (codigo_pedido, seq, codigo, unidade, quantidade) values (94, 1, 'CA-10', 'M', 75); update pcp_pedido_itens set quantidade = 0 where codigo_pedido = 4; update pcp_pedidos set numero_pedido = '9999' where codigo_pedido = 1;
select pg_temp.ok(_fab_linhas(4, 'ca-10') = '[{"seq": 1, "unidade": "M", "quantidade": 75}]', 'registro zerado: vale o outro do mesmo número');
insert into pcp_pedidos (codigo_pedido, numero_pedido, etapa) values (95, '9011', '60'); insert into pcp_pedido_itens (codigo_pedido, seq, codigo, unidade, quantidade) values (95, 1, 'CA-10', 'M', 45);
select pg_temp.ok(_fab_linhas(4, 'CA-10') = '[]', 'dois registros com o item: não escolhe nenhum');
select pg_temp.ok(j->>'pedido' = '9999' and j->>'pedido_antes' = '9007', 'número trocado no Omie: mostra o de hoje e guarda o antigo') from pcp_ordens o, _fab_json(o, 'lista') j where o.numero = 'OP-0901-Q1';
delete from pcp_pedido_itens where codigo_pedido in (94, 95); delete from pcp_pedidos where codigo_pedido in (94, 95); update pcp_pedido_itens set quantidade = 30 where codigo_pedido = 4; update pcp_pedidos set numero_pedido = '9007' where codigo_pedido = 1;
select pg_temp.sou('monta@teste.local');
select pg_temp.ok(fab_ordem_obter(:velha)->>'conferida_por' is null, 'ordem antiga não ganha conferente');
select pg_temp.ok(fab_ordem_obter(:q1)->>'liberada_em' is not null, 'ordem existente nasce liberada');

-- marcar, repetir, desmarcar
select pg_temp.ok(fab_etapa_marcar(:q1, pg_temp.passo(:q1, 1), true)->'ordem'->>'status' = 'em_producao', 'primeira etapa põe em produção');
select pg_temp.sou('confere@teste.local');
select pg_temp.ok(fab_etapa_marcar(:q1, pg_temp.passo(:q1, 1), true)->>'ja_por' = 'monta@teste.local', 'segunda marca avisa quem marcou');
select pg_temp.ok((select x->>'por' = 'monta@teste.local' from jsonb_array_elements(fab_ordem_obter(:q1)->'passos') x where (x->>'id')::uuid = pg_temp.passo(:q1, 1)), 'o primeiro nome fica');
select pg_temp.sou('monta@teste.local');
select pg_temp.recusa(format('select fab_etapa_marcar(%L, %L, false)', :q1, pg_temp.passo(:q1, 1)), 'não pode desmarcar');
select pg_temp.recusa(format('select fab_etapa_marcar(%L, %L, true)', :q1, pg_temp.passo(:c1, 1)), 'não é desta ordem');
select pg_temp.recusa(format('select fab_etapa_marcar(%L, null, true)', :q1), 'não é desta ordem');
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:q1) || ')', 'não pode fazer a conferência');
select pg_temp.recusa('select fab_ordem_cancelar(' || quote_literal(:q1) || ', ''x'')', 'não pode cancelar');
select pg_temp.recusa('select fab_ordem_reabrir(' || quote_literal(:velha) || ', ''x'')', 'não pode reabrir');
select pg_temp.sou('confere@teste.local');
select pg_temp.ok(fab_etapa_marcar(:q1, pg_temp.passo(:q1, 1), false)->'ordem'->>'status' = 'aguardando', 'desmarcar a única etapa volta a aguardando');

-- problema que para e que não para
select pg_temp.recusa('select fab_problema(' || quote_literal(:q1) || ', ''abrir'', '' '', '''', true)', 'diga qual peça');
select pg_temp.recusa('select fab_problema(' || quote_literal(:q1) || ', ''abrir'', ''MP-001'')', 'dá para continuar');
select fab_problema(:q1, 'abrir', 'mp-001', null, false) is not null;
select pg_temp.recusa('select fab_problema(' || quote_literal(:q1) || ', ''abrir'', ''MP-001'', null, false)', 'já foi avisado');
select pg_temp.ok(fab_etapa_marcar(:q1, pg_temp.passo(:q1, 1), true)->>'ja_por' is null, 'falta que não para deixa marcar');
select pg_temp.ok((select count(*) = 1 and bool_and((x->>'para')::boolean) from jsonb_array_elements(fab_problema(:q1, 'abrir', 'MP-001', null, true)->'ordem'->'problemas') x), 'o mesmo problema piora sem duplicar');
select pg_temp.recusa(format('select fab_etapa_marcar(%L, %L, true)', :q1, pg_temp.passo(:q1, 2)), 'ordem parada');
select fab_problema(:q1, 'resolver', p_id => (fab_ordem_obter(:q1)->'problemas'->0->>'id')::uuid) is not null;
select pg_temp.recusa(format('select fab_problema(%L, ''resolver'', p_id => %L)', :q1, fab_ordem_obter(:q1)->'problemas'->0->>'id'), 'já tinha sido resolvido');
select pg_temp.ok(jsonb_array_length(fab_problema(:q1, 'abrir', null, 'A furadeira quebrou', false)->'ordem'->'problemas') = 2, 'problema só com texto');
select pg_temp.recusa(format('select fab_problema(%L, ''resolver'', p_id => %L)', :q2, fab_ordem_obter(:q1)->'problemas'->0->>'id'), 'já tinha sido resolvido');

-- conferência final
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:q1) || ')', 'ainda falta terminar 9');
select pg_temp.sou('monta@teste.local'); select pg_temp.todas(:q1); select pg_temp.todas(:q2);
select pg_temp.ok(fab_ordem_obter(:q1)->>'status' = 'em_producao', 'todas as etapas feitas NÃO concluem');
select fab_problema(:q1, 'abrir', null, 'Porta riscada', true) is not null;
select pg_temp.sou('confere@teste.local');
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:q1) || ')', 'problema aberto');
select fab_problema(:q1, 'resolver', p_id => (select (x->>'id')::uuid from jsonb_array_elements(fab_ordem_obter(:q1)->'problemas') x where (x->>'para')::boolean and (x->>'aberto')::boolean)) is not null;
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:q1) || ', 1)', 'causa da perda');
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:q1) || ', -1)', 'negativa');
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:q1) || ', 0, null, null, ''outro@teste.local'')', 'does not exist');
create temp table r as select fab_ordem_conferir(:q1, 1, 'Furo errado', '') j;
select pg_temp.ok(j->'ordem'->>'conferida_por' = 'confere@teste.local' and j->'ordem'->>'status' = 'concluida' and not (j->>'pedido_concluido')::boolean, 'quem confere é o login; o pedido espera a outra unidade') from r;
select pg_temp.ok((j->'ordem'->>'conferente_montou')::boolean, 'registra que quem conferiu também montou (marcou a etapa 1)') from r;
select pg_temp.recusa('select fab_ordem_conferir(' || quote_literal(:q1) || ')', 'já foi conferida por confere');
select pg_temp.recusa(format('select fab_etapa_marcar(%L, %L, false)', :q1, pg_temp.passo(:q1, 1)), 'já foi concluída');
select pg_temp.recusa('select fab_ordem_cancelar(' || quote_literal(:q1) || ', ''x'')', 'já foi concluída');
select pg_temp.ok((fab_ordem_conferir(:q2)->>'pedido_concluido')::boolean, 'a última unidade conclui o pedido');
select pg_temp.ok(not (fab_ordem_obter(:q2)->>'conferente_montou')::boolean, 'registra que quem conferiu não montou');
select pg_temp.ok((select status = 'concluida' and data_finalizacao is not null from pcp_ordens where numero = 'OP-0901'), 'ordem-mãe concluída (entra na fila do Fiscal)');

-- reabrir
select pg_temp.recusa('select fab_ordem_reabrir(' || quote_literal(:q2) || ', '' '')', 'por que');
select pg_temp.ok((fab_ordem_reabrir(:q2, 'Faltou etiqueta')->>'pedido_reaberto')::boolean, 'reabrir devolve o pedido para produção');
select pg_temp.ok((select status = 'em_producao' from pcp_ordens where numero = 'OP-0901') and fab_ordem_obter(:q2)->>'conferida_em' is null, 'sai da fila do Fiscal e volta a faltar conferência');
select pg_temp.ok(fab_ordem_obter(:q2)->'historico'->0->'detalhe'->>'conferida_por' = 'confere@teste.local', 'a conferência anterior fica no histórico');
select fab_ordem_conferir(:q2) is not null;
reset role; update pcp_pedidos set faturado = true where codigo_pedido = 1; select pg_temp.sou('confere@teste.local');
select pg_temp.ok(not (fab_ordem_reabrir(:q2, 'Voltou da obra')->>'pedido_reaberto')::boolean and (select status = 'concluida' from pcp_ordens where numero = 'OP-0901'), 'com nota emitida, reabrir não mexe no pedido');
select pg_temp.ok((fab_ordem_reabrir(:velha, 'Regularizar'))->'ordem'->>'status' = 'aguardando', 'ordem antiga pode ser reaberta');
reset role; update pcp_ordens set baixa_omie_em = now() where id = :q1; select pg_temp.sou('confere@teste.local');
select pg_temp.recusa('select fab_ordem_reabrir(' || quote_literal(:q1) || ', ''x'')', 'baixa de estoque');

-- cancelar
select pg_temp.recusa('select fab_ordem_cancelar(' || quote_literal(:q3) || ', '''')', 'motivo');
select pg_temp.ok(fab_ordem_cancelar(:q3, 'Cliente desistiu')->'ordem'->>'status' = 'cancelada', 'cancela com motivo');
select pg_temp.ok((select status = 'aguardando' from pcp_ordens where numero = 'OP-0902'), 'cancelar a única ordem NÃO manda o pedido para o Fiscal');
select pg_temp.recusa(format('select fab_etapa_marcar(%L, %L, true)', :q3, pg_temp.passo(:q3, 1)), 'cancelada');

-- com a Engenharia e não liberada
reset role; update pcp_ordens set devolvida_motivo = 'Item trocado' where id = :os; select pg_temp.sou('confere@teste.local');
select pg_temp.recusa(format('select fab_etapa_marcar(%L, %L, true)', :os, pg_temp.passo(:os, 1)), 'Engenharia');
reset role; update pcp_ordens set devolvida_motivo = null, liberada_em = null where id = :os; select pg_temp.sou('confere@teste.local');
select pg_temp.recusa(format('select fab_etapa_marcar(%L, %L, true)', :os, pg_temp.passo(:os, 1)), 'não foi liberada');

-- oficina: token
select pg_temp.sou(null);
select pg_temp.ok(public_oficina_obter('curto') is null and public_oficina_obter('naoexistenaoexiste') is null and public_oficina_obter(null) is null, 'link inválido não mostra nada');
select pg_temp.ok(not (public_oficina_obter('tokenquadro0000000000001') ? 'observacao') and public_oficina_obter('tokenquadro0000000000001')::text not like '%@%', 'a oficina não recebe e-mail nem observação interna');
create temp table et as select (x->>'id')::uuid id, (x->>'ordem')::int n from jsonb_array_elements(public_oficina_obter('tokencorrimao00000000001')->'passos') x; grant select on et to public;
select pg_temp.recusa(format('select public_oficina_marcar(''tokencorrimao00000000001'', %L, true, '' '')', (select id from et where n = 1)), 'seu nome');
select pg_temp.recusa(format('select public_oficina_marcar(''tokencorrimao00000000001'', %L, true, ''confere@teste.local'')', (select id from et where n = 1)), 'sem e-mail');
select pg_temp.recusa(format('select public_oficina_marcar(''tokenerradotokenerrado'', %L, true, ''Zé'')', (select id from et where n = 1)), 'link inválido');
select pg_temp.recusa(format('select public_oficina_marcar(''tokencorte00000000000001'', %L, true, ''Zé'')', (select id from et where n = 1)), 'não é desta ordem');
select pg_temp.recusa(format('select public_oficina_marcar(''tokenquadro0000000000001'', %L, true, ''Zé'')', (select id from et where n = 1)), 'concluída');
select pg_temp.ok(jsonb_array_length(public_oficina_marcar('tokencorrimao00000000001', (select id from et where n = 1), true, 'Zé')->'ordem'->'desfaz') = 1, 'a oficina marca e pode desfazer');
select pg_temp.ok(public_oficina_marcar('tokencorrimao00000000001', (select id from et where n = 1), true, 'Ana')->>'ja_por' = 'Zé', 'segunda pessoa vê quem marcou');
select pg_temp.recusa(format('select public_oficina_marcar(''tokencorrimao00000000001'', %L, false, ''Ana'')', (select id from et where n = 1)), 'menos de 10 minutos');
select public_oficina_marcar('tokencorrimao00000000001', (select id from et where n = 1), false, 'Zé') is not null;
select public_oficina_marcar('tokencorrimao00000000001', (select id from et where n = 1), true, 'Zé') is not null;
reset role; update fab_status set flegado_em = now() - interval '11 minutes' where flegado_por = 'Zé'; select pg_temp.sou(null);
select pg_temp.recusa(format('select public_oficina_marcar(''tokencorrimao00000000001'', %L, false, ''Zé'')', (select id from et where n = 1)), 'menos de 10 minutos');
select public_oficina_problema('tokencorrimao00000000001', 'abrir', 'Zé', null, 'Prensa parada', true) is not null;
select pg_temp.recusa(format('select public_oficina_marcar(''tokencorrimao00000000001'', %L, true, ''Zé'')', (select id from et where n = 2)), 'ordem parada');
select public_oficina_problema('tokencorrimao00000000001', 'resolver', 'Zé', p_id => (public_oficina_obter('tokencorrimao00000000001')->'problemas'->0->>'id')::uuid) is not null;

-- gravação direta: a conferência não se forja
select pg_temp.recusa('update pcp_ordens set conferida_em = now(), conferida_por = ''x'' where numero = ''OP-0910''', 'conferência final é feita');
select pg_temp.recusa('update pcp_ordens set status = ''em_producao'' where numero = ''OP-0901-Q1''', 'conferência final é feita');
select pg_temp.recusa('insert into pcp_ordens (quantidade, conferida_em) values (1, now())', 'conferência final é feita');
update pcp_ordens set observacao = 'texto' where numero = 'OP-0901-Q1';

-- sobra e links
select pg_temp.sou('monta@teste.local');
select pg_temp.recusa('select fab_sobra_registrar(' || quote_literal(:c1) || ', 1)', 'só das ordens de corte');
select pg_temp.ok((fab_sobra_registrar(:k1, 2.5, 'ponta')->'ordem'->'sobra'->>'quantidade')::numeric = 2.5, 'sobra do corte');
select pg_temp.ok(fab_link_obter(:q1) = '/fabricacao-quadro/tokenquadro0000000000001' and fab_link_obter(:c1) = '/fabricacao-oficina/tokencorrimao00000000001', 'links já entregues continuam os mesmos');
select pg_temp.ok(fab_link_obter(:q2) = fab_link_obter(:q2), 'pedir o link duas vezes dá o mesmo');
reset role;
select pg_temp.ok((select count(*) > 20 from fab_historico) and (select count(*) = (select count(*) from fab_historico) from vp_logs where modulo = 'Fabricação'), 'todo passo tem histórico e log');
-- corrimão: nasce sem liberar, o PCP diz em quantas peças cortar, cada peça é uma ordem
insert into pcp_pedidos (codigo_pedido, numero_pedido, etapa) values (60, '9014', '20');
insert into pcp_pedido_itens (codigo_pedido, seq, codigo, descricao, unidade, quantidade, obs_item) values (60, 3, 'CR-01', 'Corrimão', 'M', 84, 'Cortar em 3'), (60, 5, 'CR-01', 'Corrimão', 'M', 20, null), (60, 6, 'CR-KT', 'Kit', 'KIT', 1, null);
insert into pcp_ordens (id, frente, pedido_codigo, item_codigo, unidade_seq, quantidade, titulo, liberada_em) values ('60000000-0000-0000-0000-000000000001', 'corrimao', 60, 'CR-01', 1, 84, 'Corrimão — unidade 1/2', now());
insert into pcp_ordens (id, frente, pedido_codigo, item_codigo, unidade_seq, quantidade, titulo, liberada_em) values ('60000000-0000-0000-0000-000000000002', 'corrimao', 60, 'CR-01', 2, 20, 'Corrimão — unidade 2/2', now());
insert into pcp_ordens (id, frente, pedido_codigo, item_codigo, unidade_seq, quantidade, titulo, liberada_em) values ('60000000-0000-0000-0000-000000000003', 'corrimao', 60, 'CR-KT', 1, 1, 'Kit', now());
\set d1 '''60000000-0000-0000-0000-000000000001'''
\set d2 '''60000000-0000-0000-0000-000000000002'''
\set d3 '''60000000-0000-0000-0000-000000000003'''
create function pg_temp.pecas(p uuid) returns text language sql security definer as $$ select string_agg(x.quantidade::text || case when x.liberada_em is null then '?' else '' end, ' ' order by length(x.numero), x.numero) from public.pcp_ordens o, public._fab_pecas(o) x where o.id = p $$;
grant execute on function pg_temp.pecas(uuid) to public;
select pg_temp.ok((select bool_and(liberada_em is null) and min(item_seq) = 3 and max(item_seq) = 5 from pcp_ordens where pedido_codigo = 60), 'nasce sem liberar, com a linha do pedido gravada');
select pg_temp.sou('monta@teste.local');
select pg_temp.ok(j->>'metros_da_linha' = '84' and j->>'linha_obs' = 'Cortar em 3' and (j->>'divisivel')::boolean and not (j->'pode'->>'liberar')::boolean, 'a tela recebe os metros, a observação e quem pode') from fab_ordem_obter(:d1) j;
select pg_temp.recusa(format('select fab_etapa_marcar(%L, %L, true)', :d1, pg_temp.passo(:d1, 1)), 'não foi liberada');
reset role; insert into alcadas_capacidade (perfil_id, modulo, capacidade) values ('00000000-0000-0000-0000-0000000000a2', 'pcp', 'editar'); select pg_temp.sou('monta@teste.local');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L)', :d1), 'é o PCP'); -- quem só edita o PCP não libera
reset role; delete from alcadas_capacidade where perfil_id = '00000000-0000-0000-0000-0000000000a2'; select pg_temp.sou('monta@teste.local');
select pg_temp.recusa(format('update pcp_ordens set liberada_em = now() where id = %L', :d1), 'liberado na tela');
select pg_temp.sou('confere@teste.local');
reset role; update pcp_pedidos set etapa = '80' where codigo_pedido = 60; select pg_temp.sou('confere@teste.local');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L)', :d1), 'não está na etapa de fabricação');
reset role; update pcp_pedidos set etapa = '20' where codigo_pedido = 60; select pg_temp.sou('confere@teste.local');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L, ''{28,28}'')', :d1), 'as peças somam 56 m e a linha do pedido tem 84 m');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L, ''{84,0}'')', :d1), 'precisa dos seus metros');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L, ''{100,-16}'')', :d1), 'precisa dos seus metros');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L, ''{84,NULL}'')', :d1), 'precisa dos seus metros');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L, array_fill(2.1, array[41]))', :d1), 'no máximo 40');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L, ''{1,1}'')', :d3), 'não conta este item em metros');
select pg_temp.recusa(format('select fab_corrimao_liberar(%L)', :q1), 'não encontrada');
select pg_temp.ok(pg_temp.pecas(:d1) = '84?', 'recusa não deixa nada pela metade');
select pg_temp.ok(fab_corrimao_liberar(:d3)->'ordem'->>'liberada_em' is not null, 'item em peças: só libera');
select pg_temp.ok(fab_corrimao_liberar(:d2)->'ordem'->>'liberada_em' is not null and pg_temp.pecas(:d2) = '20', 'uma peça: liberar sem dizer nada');
select pg_temp.ok((fab_corrimao_liberar(:d1, '{28,28,28}')->'ordem'->>'pecas_da_linha') = '3' and pg_temp.pecas(:d1) = '28 28 28', 'três peças, todas liberadas');
select fab_corrimao_liberar(:d1, '{28,28,28}') is not null;
select pg_temp.ok(pg_temp.pecas(:d1) = '28 28 28', 'repetir o envio não duplica');
select pg_temp.ok((select string_agg((x->>'unidade') || '/' || (x->>'unidades') || ':' || (x->>'quantidade'), ' ' order by (x->>'unidade')::int) from jsonb_array_elements(fab_ordens_listar()->'ordens') x where x->>'pedido' = '9014') = '1/5:28 2/5:20 3/5:1 4/5:28 5/5:28', 'a peça vizinha continua sendo a 2');
select fab_corrimao_liberar(:d1, '{50,34}') is not null;
select pg_temp.ok(pg_temp.pecas(:d1) = '50 34' and (fab_ordem_obter(:d1)->>'unidades') = '4', 'refeita em duas: a terceira sai e não conta');
select fab_corrimao_liberar(:d1, '{84}') is not null; select pg_temp.ok(pg_temp.pecas(:d1) = '84', 'volta a ser uma só');
select fab_corrimao_liberar(:d1, '{40,44}') is not null;
select pg_temp.ok((fab_ordem_obter(:d1)->'historico'->0->>'acao') = 'Mudou a divisão em peças' and (fab_ordem_obter(:d1)->'historico'->0->'detalhe'->>'texto') = '40 m, 44 m', 'fica quem dividiu e como');
-- começou: não muda mais; cancelar uma peça não muda o nome das outras
select (x->>'id')::uuid as irma from jsonb_array_elements(fab_ordem_obter(:d1)->'pecas') x where (x->>'quantidade')::numeric = 44 \gset
select fab_etapa_marcar(:'irma', pg_temp.passo(:'irma', 1), true) is not null;
select pg_temp.recusa(format('select fab_corrimao_liberar(%L, ''{42,42}'')', :d1), 'já começou');
select pg_temp.ok(not (fab_ordem_obter(:d1)->>'divisivel')::boolean, 'a tela sabe que não muda mais');
select fab_etapa_marcar(:'irma', pg_temp.passo(:'irma', 1), false) is not null;
select fab_problema(:d1, 'abrir', null, 'Borracha com defeito', false) is not null;
select pg_temp.recusa(format('select fab_corrimao_liberar(%L, ''{42,42}'')', :d1), 'já começou');
select fab_ordem_cancelar(:d2, 'cliente desistiu') is not null;
select pg_temp.ok(j->>'unidade' = '4' and j->>'unidades' = '4', 'cancelar a 2 não muda o nome da 4') from fab_ordem_obter(:'irma') j;
reset role;
-- o pedido mudou no Omie antes de liberar: valem os metros de hoje
insert into pcp_ordens (id, frente, pedido_codigo, item_codigo, unidade_seq, quantidade, titulo) values ('60000000-0000-0000-0000-000000000004', 'corrimao', 60, 'CR-01', 2, 20, 'Corrimão');
update pcp_pedido_itens set quantidade = 21.5 where codigo_pedido = 60 and seq = 5;
select pg_temp.sou('confere@teste.local');
select pg_temp.ok((fab_corrimao_liberar('60000000-0000-0000-0000-000000000004')->'ordem'->>'quantidade')::numeric = 21.5, 'metros mudados no Omie antes de liberar');
reset role;
delete from pcp_ordens where pedido_codigo = 60; delete from pcp_pedido_itens where codigo_pedido = 60; delete from pcp_pedidos where codigo_pedido = 60;
select 'TUDO OK (parte A)' resultado;
