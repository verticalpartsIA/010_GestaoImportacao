#!/usr/bin/env bash
# Testa as migrations da Fabricação única num Postgres LOCAL descartável. Uso: supabase/tests/fabricacao-unica/rodar.sh [pasta-do-postgres]
set -euo pipefail
cd "$(dirname "$0")/../../.."
BIN="${1:-$(ls -d /usr/lib/postgresql/*/bin | tail -1)}"; D=$(mktemp -d); P=${PGPORT_TESTE:-54399}; T=supabase/tests/fabricacao-unica
COMO=(); if [ "$(id -u)" = 0 ]; then chown postgres "$D"; COMO=(setpriv --reuid=postgres --regid=postgres --clear-groups); fi
"${COMO[@]}" "$BIN/initdb" -D "$D/pg" -U postgres --locale=C.UTF-8 -E UTF8 >/dev/null
"${COMO[@]}" "$BIN/pg_ctl" -D "$D/pg" -o "-p $P -k $D -c fsync=off -c listen_addresses=''" -l "$D/log" -w start >/dev/null
trap '"${COMO[@]}" "$BIN/pg_ctl" -D "$D/pg" -m immediate stop >/dev/null; rm -rf "$D"' EXIT
Q=("$BIN/psql" -h "$D" -p "$P" -U postgres -v ON_ERROR_STOP=1 -q -X -At)
antes() { "${Q[@]}" -f $T/stub-local.sql; "${Q[@]}" -f supabase/migrations/20261019200000_fabricacao_quadro_schema.sql -f supabase/migrations/20261020150000_fabricacao_quadro_fiacao.sql; sed '/envio da Separação ----------/,$d' supabase/migrations/20261022120000_fabricacao_corrimao_corte.sql | "${Q[@]}"
  awk '/create or replace function public._qc_dados_brutos/{f=1} f{print} /^end \$\$;/{if(f)exit}' supabase/migrations/20261121100000_qc_pedidos_arquivo.sql | "${Q[@]}"; "${Q[@]}" -f $T/dados.sql; }
antes 2>&1 | grep -v NOTICE || true
FOTO="select md5(string_agg(pg_get_functiondef(p.oid) || coalesce(proacl::text, ''), '' order by p.oid::regprocedure::text)) from pg_proc p where pronamespace = 'public'::regnamespace and prokind = 'f'"
F0=$("${Q[@]}" -c "$FOTO")
"${Q[@]}" -f supabase/migrations/20270102100000_fabricacao_unica_a.sql; "${Q[@]}" -f supabase/migrations/20270102100000_fabricacao_unica_a.sql 2>/dev/null # duas vezes: rodar de novo não quebra
F1=$("${Q[@]}" -c "$FOTO")
"${Q[@]}" -f $T/teste.sql 2>&1 | grep -E "ok |TUDO|ERR|FALH"
# duas conferências ao mesmo tempo nas duas unidades do mesmo pedido: o pedido tem que concluir
"${Q[@]}" -c "update pcp_pedidos set faturado=false; update pcp_ordens set status='em_producao', conferida_em=null, conferida_por=null, baixa_omie_em=null where numero in ('OP-0901','OP-0901-Q1','OP-0901-Q2')"
conf() { "${Q[@]}" -c "begin; set local role authenticated; select set_config('request.jwt.claims','{\"email\":\"confere@teste.local\"}',true); select fab_ordem_conferir('$1') is not null; select pg_sleep(0.7); commit" >/dev/null; }
conf 20000000-0000-0000-0000-000000000001 & A=$!; conf 20000000-0000-0000-0000-000000000002 & B=$!; wait $A; wait $B
[ "$("${Q[@]}" -c "select status from pcp_ordens where numero='OP-0901'")" = concluida ] && echo "ok duas conferências ao mesmo tempo concluem o pedido"
# duas pessoas marcando a mesma etapa ao mesmo tempo: uma marca, a outra recebe quem marcou
E1=$("${Q[@]}" -c "select id from fab_etapas where destino='corte' and ordem=1")
marca() { "${Q[@]}" -c "begin; select public_oficina_marcar('tokencorte00000000000001','$E1',true,'$1')->>'ja_por'; select pg_sleep(0.4); commit" | head -1; }
R=$( (marca Um & marca Dois & wait) | sed '/^$/d' | tr '\n' ' '); [ "$("${Q[@]}" -c "select count(*) from fab_historico where detalhe->>'passo'='$E1'")" = 1 ] && [ -n "$R" ] && echo "ok duas marcas ao mesmo tempo: vale a primeira (segunda recebeu: $R)"
if [ -f supabase/migrations/20270102110000_fabricacao_unica_b.sql ]; then
"${Q[@]}" -f supabase/migrations/20270102110000_fabricacao_unica_b.sql; "${Q[@]}" -f $T/teste-b.sql 2>&1 | grep -E "ok |TUDO|ERR|FALH"
if [ -f supabase/migrations/20270102120000_fabricacao_corrimao_por_linha.sql ]; then
"${Q[@]}" -f supabase/rollback/20270102120000_fabricacao_corrimao_por_linha.sql -f supabase/migrations/20270102120000_fabricacao_corrimao_por_linha.sql; "${Q[@]}" -f $T/teste-c.sql 2>&1 | grep -E "ok |TUDO|ERR|FALH"
"${Q[@]}" -c "drop function separacao_enviar_fabricacao(bigint, text, text); drop table estoque_separacao_pendencias; delete from fab_links where ordem_id in (select id from pcp_ordens where pedido_codigo = 70); delete from pcp_ordens where pedido_codigo = 70; delete from pcp_pedido_itens where codigo_pedido = 70; delete from pcp_pedidos where codigo_pedido = 70"
fi
"${Q[@]}" -f supabase/rollback/20270102110000_fabricacao_unica_b.sql >/dev/null; [ "$("${Q[@]}" -c "$FOTO")" = "$F1" ] && echo "ok desfazer B devolve as funções de antes" || { echo "FALHOU: desfazer não devolve as funções"; exit 1; }
fi
"${Q[@]}" -f supabase/rollback/20270102100000_fabricacao_unica_a.sql 2>/dev/null; [ "$("${Q[@]}" -c "$FOTO")" = "$F0" ] && echo "ok desfazer A devolve as funções de antes" || { echo "FALHOU: desfazer não devolve as funções"; exit 1; }
"${Q[@]}" -c "insert into pcp_ordens (quantidade) values (1)" && echo "ok criar ordem depois de desfazer"
echo "FIM: tudo passou"
