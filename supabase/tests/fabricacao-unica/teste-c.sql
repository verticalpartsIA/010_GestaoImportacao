-- Parte 3: a ordem de corrimão nasce por linha do pedido. Roda como superusuário com o login no claim.
\set ON_ERROR_STOP on
create temp table _v (k text, v text);
create function pg_temp.ok(p boolean, p_msg text) returns void language plpgsql as $$ begin if p is not true then raise exception 'FALHOU: %', p_msg; end if; raise notice 'ok %', p_msg; end $$;
create function pg_temp.envia(p bigint, c text, d text) returns text language plpgsql as $$ declare v text; begin
  insert into estoque_separacao_pendencias (codigo_pedido, codigo) values (p, c);
  perform separacao_enviar_fabricacao(p, c, d);
  select string_agg(unidade_seq || ':' || quantidade::text, ' ' order by unidade_seq) into v from pcp_ordens where pedido_codigo = p and item_codigo = c and status <> 'cancelada'; return v; end $$;
create table if not exists estoque_separacao_pendencias (codigo_pedido bigint, codigo text, resolvido_em timestamptz, situacao text default 'na_operacao');
select set_config('request.jwt.claims', '{"email":"chefe@teste.local"}', false);
insert into pcp_pedidos (codigo_pedido, numero_pedido, etapa) values (70, '9070', '20');
insert into pcp_pedido_itens (codigo_pedido, seq, codigo, descricao, unidade, quantidade) values (70, 1, 'CR-A', 'Corrimão A', 'M', 24.43), (70, 2, 'CR-A', 'Corrimão A', 'M', 24.43), (70, 3, 'CR-B', 'Corrimão B', 'M', 28.7), (70, 4, 'CR-B', 'Corrimão B', 'm ', 31.34), (70, 5, 'CR-C', 'Corrimão C', 'M', 26.462), (70, 6, 'CR-K', 'Kit', 'KIT', 2), (70, 7, 'CA-X', 'Cabo', 'M', 40), (70, 8, 'CA-X', 'Cabo', 'M', 40), (70, 9, 'CR-Z', 'Corrimão Z', 'M', 0);
select pg_temp.ok(pg_temp.envia(70, 'CR-A', 'corrimao') = '1:24.43 2:24.43', 'duas linhas iguais: duas ordens de 24,43 m');
select pg_temp.ok(pg_temp.envia(70, 'CR-B', 'corrimao') = '1:28.7 2:31.34', 'comprimentos diferentes, na ordem do pedido');
select pg_temp.ok(pg_temp.envia(70, 'CR-C', 'corrimao') = '1:26.462', 'uma linha: uma ordem');
select pg_temp.ok(pg_temp.envia(70, 'CR-K', 'corrimao') = '1:1 2:1', 'item em peças: uma ordem por peça, como antes');
select pg_temp.ok(pg_temp.envia(70, 'CA-X', 'corte') = '1:80', 'corte: uma ordem com o total');
do $$ begin perform pg_temp.envia(70, 'CR-Z', 'corrimao'); raise exception 'DEVERIA RECUSAR'; exception when others then if sqlerrm not like '%quantidade zero%' then raise; end if; end $$;
select pg_temp.ok((select count(*) = 8 and count(distinct token) = 8 from fab_links l join pcp_ordens o on o.id = l.ordem_id where o.pedido_codigo = 70), 'cada ordem tem o seu link');
do $$ begin perform separacao_enviar_fabricacao(70, 'CR-A', 'corrimao'); raise exception 'DEVERIA RECUSAR'; exception when others then if sqlerrm not like '%já foi enviado%' then raise; end if; end $$;
do $$ begin insert into pcp_ordens (frente, pedido_codigo, item_codigo, unidade_seq, quantidade) values ('corrimao', 70, 'CR-A', 2, 1); raise exception 'DEVERIA RECUSAR'; exception when unique_violation then null; end $$;
select pg_temp.ok((select j->>'unidade' = '4' and j->>'unidades' = '7' and (j->>'quantidade')::numeric = 31.34 from pcp_ordens o, _fab_json(o, 'lista') j where o.pedido_codigo = 70 and o.item_codigo = 'CR-B' and o.unidade_seq = 2), 'a tela lê a linha certa');
\echo TUDO OK (parte C)
