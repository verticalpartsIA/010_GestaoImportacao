-- Fabricação única, parte A (31/12/2026). Só acrescenta: nenhuma tela de hoje usa o que está aqui.
-- Spec: docs/superpowers/specs/2026-12-31-fabricacao-unica.md · Regras: docs/modulos/13_fabricacao.md (13.13).
-- Desfazer: supabase/rollback/20270102100000_fabricacao_unica_a.sql
-- NÃO APLICAR sem o "Confirmo" (Art. 14).

-- ---------- 1. colunas ----------
alter table public.pcp_ordens
  add column if not exists liberada_em timestamptz,
  add column if not exists liberada_por text,
  add column if not exists devolvida_motivo text,
  add column if not exists conferida_em timestamptz,
  add column if not exists conferida_por text,
  add column if not exists conferente_montou boolean,
  add column if not exists omie_op_numero text,
  add column if not exists item_seq int;   -- corrimão em metros: a linha do pedido (pcp_pedido_itens.seq) de onde a peça veio
-- Toda ordem que já existe conta como liberada; quadro e corte criados pelo PCP e pela Separação nascem liberados (default). Corrimão não: ver trg_fab_corrimao_nasce.
-- A ordem automática (etapa 3) é que vai nascer sem liberação, gravando null de propósito.
update public.pcp_ordens set liberada_em = created_at, liberada_por = criado_por where liberada_em is null;
alter table public.pcp_ordens alter column liberada_em set default now();
-- Corrimão que já existe: grava de qual linha do pedido ele saiu (a mesma conta do gatilho trg_fab_corrimao_nasce).
update public.pcp_ordens o set item_seq = x.seq from (select i.codigo_pedido, upper(i.codigo) cod, i.seq, row_number() over (partition by i.codigo_pedido, upper(i.codigo) order by i.seq) n
  from public.pcp_pedido_itens i where i.quantidade > 0 and upper(btrim(i.unidade)) = 'M') x
 where o.frente = 'corrimao' and o.item_seq is null and x.codigo_pedido = o.pedido_codigo and x.cod = upper(o.item_codigo) and x.n = coalesce(o.unidade_seq, 1);

-- Problema pode ser um texto ("furadeira quebrou"), sem código de material. E passa a guardar quem avisou e quem resolveu.
do $$ declare t text; begin
  foreach t in array array['fab_ocorrencias', 'fabricacao_quadro_ocorrencias'] loop
    execute format('alter table public.%I alter column codigo_produto drop not null', t);
    execute format('alter table public.%I add column if not exists aberta_por text, add column if not exists resolvida_por text', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_codigo_ou_texto');
    execute format('alter table public.%I add constraint %I check (coalesce(btrim(codigo_produto), '''') <> '''' or coalesce(btrim(descricao_produto), '''') <> '''')', t, t || '_codigo_ou_texto');
  end loop;
end $$;

-- ---------- 2. histórico (só entra linha; só as funções abaixo escrevem) ----------
create table if not exists public.fab_historico (
  id bigint generated always as identity primary key,
  ordem_id uuid not null references public.pcp_ordens(id) on delete cascade,
  acao text not null,
  detalhe jsonb not null default '{}'::jsonb,
  por text,
  origem text not null check (origem in ('hub', 'oficina')),
  em timestamptz not null default now()
);
create index if not exists idx_fab_historico_ordem on public.fab_historico (ordem_id, id desc);
alter table public.fab_historico enable row level security;
revoke all on public.fab_historico from public, anon, authenticated;

-- ---------- 3. peças internas (ninguém chama de fora) ----------
create or replace function public._fab_eh_tipo(p_frente text) returns boolean
language sql immutable as $$ select coalesce(p_frente in ('quadro', 'corrimao', 'corte'), false) $$;

-- Tipos que a pessoa logada vê: a mesma regra do menu (menu-acesso-calc.js, QUEM_VE). Sem alocação gravada = vê tudo.
create or replace function public._fab_tipos_visiveis() returns text[]
language plpgsql stable security definer set search_path = public as $$
declare v_a text[];
begin
  if not public.vp_usuario_ativo() then return '{}'; end if;
  if public.vp_eh_admin() then return array['quadro', 'corrimao', 'corte']; end if;
  select coalesce(array_agg(a.grupo_modulo), '{}') into v_a
    from public.colaborador_alocacoes a join public.colaboradores_vpsistema c on c.id = a.colaborador_id
   where lower(c.email) = public.vp_email();
  if cardinality(v_a) = 0 or v_a && array['Fabricação', 'Logística Interna'] then return array['quadro', 'corrimao', 'corte']; end if;
  if 'Quadros de Comando' = any (v_a) then return array['quadro']; end if;
  return '{}';
end $$;

create or replace function public._fab_exigir_ver(p_frente text default null) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.vp_usuario_ativo() then raise exception 'fabricacao: entre de novo pela sua conta do portal'; end if;
  if p_frente is null then
    if cardinality(public._fab_tipos_visiveis()) = 0 then raise exception 'fabricacao: seu usuário não tem acesso à Fabricação'; end if;
  elsif not (p_frente = any (public._fab_tipos_visiveis())) then
    raise exception 'fabricacao: seu usuário não tem acesso a esta ordem';
  end if;
end $$;

create or replace function public._fab_log(p_ordem uuid, p_acao text, p_detalhe jsonb, p_por text, p_origem text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.fab_historico (ordem_id, acao, detalhe, por, origem) values (p_ordem, p_acao, coalesce(p_detalhe, '{}'::jsonb), p_por, p_origem);
  insert into public.vp_logs (modulo, acao, alvo, alvo_id, ator_nome, detalhe)
  select 'Fabricação', p_acao, o.numero, o.id::text, coalesce(p_por, 'oficina'), coalesce(p_detalhe, '{}'::jsonb) || jsonb_build_object('origem', p_origem)
    from public.pcp_ordens o where o.id = p_ordem;
end $$;

-- Pedido de venda da ordem: o dela ou, na Ordem de Serviço, o da ordem-mãe.
create or replace function public._fab_pedido(o public.pcp_ordens) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(o.pedido_codigo, (select m.pedido_codigo from public.pcp_ordens m where m.id = o.ordem_mae_id)) $$;

-- Todos os passos da ordem num formato só. As duas famílias de tabelas (quadro × corrimão e corte) ficam escondidas aqui.
-- Fiação só existe para quadro com pedido de venda (regra de 20/10/2026).
create or replace function public._fab_passos(o public.pcp_ordens)
returns table (id uuid, grupo text, ordem int, texto text, descricao text, peso numeric, feita boolean, feita_em timestamptz, feita_por text)
language sql stable security definer set search_path = public as $$
  select i.id, 'etapa', i.ordem, i.texto, null::text, i.peso, coalesce(s.flegado, false), s.flegado_em, s.flegado_por
    from public.fabricacao_quadro_itens i left join public.fabricacao_quadro_status s on s.item_id = i.id and s.ordem_id = o.id
   where o.frente = 'quadro'
  union all
  select i.id, 'fiacao', i.ordem, i.texto, i.descricao, 0::numeric, coalesce(s.flegado, false), s.flegado_em, s.flegado_por
    from public.fabricacao_quadro_fiacao_itens i left join public.fabricacao_quadro_fiacao_status s on s.item_id = i.id and s.ordem_id = o.id
   where o.frente = 'quadro' and public._fab_pedido(o) is not null
  union all
  select e.id, 'etapa', e.ordem, e.texto, null::text, e.peso, coalesce(s.flegado, false), s.flegado_em, s.flegado_por
    from public.fab_etapas e left join public.fab_status s on s.etapa_id = e.id and s.ordem_id = o.id
   where o.frente in ('corrimao', 'corte') and e.destino = o.frente
$$;

create or replace function public._fab_problemas(o public.pcp_ordens)
returns table (id uuid, codigo text, texto text, para boolean, aberto boolean, aberto_em timestamptz, aberto_por text, resolvido_em timestamptz, resolvido_por text)
language sql stable security definer set search_path = public as $$
  select q.id, q.codigo_produto, q.descricao_produto, not q.tem_frente_trabalho, q.status = 'aberta', q.aberta_em, q.aberta_por, q.resolvida_em, q.resolvida_por
    from public.fabricacao_quadro_ocorrencias q where o.frente = 'quadro' and q.ordem_id = o.id
  union all
  select f.id, f.codigo_produto, f.descricao_produto, not f.tem_frente_trabalho, f.status = 'aberta', f.aberta_em, f.aberta_por, f.resolvida_em, f.resolvida_por
    from public.fab_ocorrencias f where o.frente in ('corrimao', 'corte') and f.ordem_id = o.id
$$;

-- Código do item: ordens de corte antigas só trazem o código no título (mesma regra de FabOficinaCalc.codigoDaOrdem).
create or replace function public._fab_codigo(o public.pcp_ordens) returns text
language sql immutable as $$ select coalesce(o.produto, o.item_codigo, case when o.frente = 'corte' then substring(o.titulo from '^\s*Corte\s*[—–-]\s*(\S+)') end) $$;

-- Linhas do item no pedido do Omie, sem somar: no corrimão e no cabo cada linha é um comprimento em metros. Quando o pedido é dividido no Omie, o registro
-- antigo fica com quantidade zero: aí valem as linhas de outro registro do mesmo número, desde que só um tenha o item (com dois ou mais não dá para saber qual).
create or replace function public._fab_linhas(p_pedido bigint, p_codigo text) returns jsonb
language sql stable security definer set search_path = public as $$
  with l as (select i.codigo_pedido, i.seq, i.quantidade, upper(btrim(i.unidade)) unidade from public.pcp_pedido_itens i
              where upper(i.codigo) = upper(p_codigo) and i.quantidade > 0 and i.codigo_pedido in (
                select x.codigo_pedido from public.pcp_pedidos a join public.pcp_pedidos x on x.codigo_pedido = a.codigo_pedido or (x.numero_pedido = a.numero_pedido and x.origem = a.origem and not x.cancelado)
                 where a.codigo_pedido = p_pedido)),
  r as (select case when bool_or(codigo_pedido = p_pedido) then p_pedido when count(distinct codigo_pedido) = 1 then min(codigo_pedido) end reg from l)
  select coalesce(jsonb_agg(jsonb_build_object('seq', l.seq, 'quantidade', l.quantidade, 'unidade', l.unidade) order by l.seq), '[]'::jsonb) from l, r where l.codigo_pedido = r.reg $$;

-- Corrimão: ordens vivas que saíram da mesma linha do pedido. Sem divisão, é a própria ordem.
create or replace function public._fab_pecas(o public.pcp_ordens) returns setof public.pcp_ordens
language sql stable security definer set search_path = public as $$
  select i.* from public.pcp_ordens i where i.status <> 'cancelada' and (i.id = o.id or (o.item_seq is not null and i.frente = 'corrimao' and i.pedido_codigo = o.pedido_codigo and i.item_codigo = o.item_codigo and i.item_seq = o.item_seq)) $$;
-- Etapa feita, material pego ou problema anotado: daí em diante a divisão não muda.
create or replace function public._fab_comecou(o public.pcp_ordens) returns boolean
language sql stable security definer set search_path = public as $$
  select o.conferida_em is not null or o.status = 'concluida' or exists (select 1 from public._fab_passos(o) x where x.feita) or exists (select 1 from public._fab_problemas(o) y)
      or exists (select 1 from public.pcp_ordem_materiais m where m.ordem_id = o.id and m.separado > 0) $$;
-- Metros que as peças têm de somar: a linha do pedido hoje no Omie. Ordem antiga que juntou todas as linhas do item continua valendo a soma delas.
-- Sem a linha (pedido mexido), valem os metros da própria ordem. Nulo = o pedido não conta este item em metros, e não há o que dividir.
create or replace function public._fab_metros(o public.pcp_ordens) returns numeric
language sql stable security definer set search_path = public as $$
  with l as (select (x->>'seq')::int seq, (x->>'quantidade')::numeric q, x->>'unidade' un from jsonb_array_elements(public._fab_linhas(o.pedido_codigo, o.item_codigo)) x),
  p as (select sum(quantidade) q from public._fab_pecas(o))
  select case when o.frente <> 'corrimao' or o.item_codigo is null or o.pedido_codigo is null or exists (select 1 from l where un is distinct from 'M') then null
    when (select count(*) from l) > 1 and (select sum(q) from l) = p.q then p.q
    else coalesce((select q from l where seq = o.item_seq), p.q) end from p $$;
-- Quem libera o corrimão e diz em quantas peças cortar: o PCP (decisão de 01/01/2027). Alçada própria, para conceder só a quem decide.
create or replace function public._fab_pode_liberar() returns boolean
language sql stable security definer set search_path = public as $$ select public.vp_tem_capacidade('fabricacao', 'liberar_corrimao') $$;

-- O pedido só vai para o Fiscal com a fabricação toda pronta (decisão de 01/01/2027). Contam todas as ordens do número do pedido: as filhas da mãe, as que a Separação
-- criou sem mãe e as de outro registro do mesmo número no Omie.
create or replace function public._fab_do_mesmo_pedido(p_codigo bigint) returns setof bigint
language sql stable security definer set search_path = public as $$
  select p_codigo where p_codigo is not null union
  select x.codigo_pedido from public.pcp_pedidos a join public.pcp_pedidos x on x.numero_pedido = a.numero_pedido and x.origem = a.origem where a.codigo_pedido = p_codigo $$;
create or replace function public._fab_abertas(m public.pcp_ordens) returns int
language sql volatile security definer set search_path = public as $$
  select count(*)::int from public.pcp_ordens i where i.frente <> 'pedido' and i.status in ('aguardando', 'em_producao')
     and (i.ordem_mae_id = m.id or i.pedido_codigo in (select public._fab_do_mesmo_pedido(m.pedido_codigo))) $$;
-- A ordem do pedido (mãe). Corrimão e corte mandados pela Separação nascem sem ela: acha pelo pedido.
create or replace function public._fab_mae(o public.pcp_ordens) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(o.ordem_mae_id, (select m.id from public.pcp_ordens m where m.frente = 'pedido' and m.pedido_codigo = o.pedido_codigo and m.status <> 'cancelada' order by m.created_at desc limit 1)) $$;

-- p_modo: 'lista' | 'ordem' | 'oficina'. A oficina não recebe e-mail de ninguém, observação interna nem dado do vendedor.
create or replace function public._fab_json(o public.pcp_ordens, p_modo text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_cod text := public._fab_codigo(o); v_pcod bigint := public._fab_pedido(o); p public.pcp_pedidos%rowtype; v jsonb; v_of boolean := p_modo = 'oficina'; v_n int; v_de int; v_item int;
  v_pecas int; v_soma numeric; v_lista jsonb; v_intacta boolean;
begin
  select * into p from public.pcp_pedidos where codigo_pedido = v_pcod;
  -- "Quadro 1 de 2": posição entre as ordens do mesmo tipo no pedido. No corte só contam as do mesmo item. Cancelada continua contando, para as outras não
  -- mudarem de nome; só sai da conta a que foi substituída: lote refeito, mesma unidade refeita ou peça tirada de uma divisão (unidade_seq nula).
  select x.n, x.de into v_n, v_de from (
    select i.id, row_number() over (order by length(i.numero), i.numero) n, count(*) over () de
      from public.pcp_ordens i left join public.pcp_ordens m on m.id = i.ordem_mae_id
     where i.frente = o.frente and (i.id = o.id or i.pedido_codigo = v_pcod or i.ordem_mae_id = o.ordem_mae_id) and (o.frente <> 'corte' or public._fab_codigo(i) is not distinct from v_cod)
       and (i.status <> 'cancelada' or (coalesce(m.status, '') <> 'cancelada' and (i.item_codigo is null or (i.unidade_seq is not null and not exists (
             select 1 from public.pcp_ordens r where r.pedido_codigo = i.pedido_codigo and r.item_codigo = i.item_codigo and r.unidade_seq = i.unidade_seq and r.status <> 'cancelada')))))) x where x.id = o.id;
  -- As peças da mesma linha do pedido (uma só, se ninguém dividiu).
  if o.frente = 'corrimao' then
    select count(*), sum(x.quantidade), jsonb_agg(jsonb_build_object('id', x.id, 'numero', x.numero, 'quantidade', x.quantidade) order by length(x.numero), x.numero),
           not coalesce(bool_or(public._fab_comecou(x)), false)
      into v_pecas, v_soma, v_lista, v_intacta from public._fab_pecas(o) x;
    select count(distinct coalesce(i.item_seq, -i.unidade_seq)) into v_item from public.pcp_ordens i where i.pedido_codigo = o.pedido_codigo and i.item_codigo = o.item_codigo and i.status <> 'cancelada';
  end if;
  v := jsonb_build_object(
    'id', o.id, 'numero', o.numero, 'tipo', o.frente, 'codigo', v_cod, 'titulo', o.titulo, 'quantidade', o.quantidade, 'item_codigo', o.item_codigo,
    'descricao', coalesce((select d.descricao from public.pcp_produtos d where d.codigo = v_cod), (select d.descricao from public.importacao_varejo_produtos d where d.codigo = v_cod limit 1)),
    -- O número do pedido (ou da OS) no Omie é o código que as pessoas usam. Vale o que o Omie diz hoje; se a ordem nasceu com outro, ele vai em pedido_antes.
    'pedido', coalesce(p.numero_pedido, o.numero_pedido_omie), 'pedido_antes', case when o.numero_pedido_omie <> p.numero_pedido then o.numero_pedido_omie end,
    'pedido_codigo', v_pcod, 'origem', coalesce(p.origem, 'pedido_venda'), 'omie_etapa', p.etapa, 'omie_cancelado', coalesce(p.cancelado, false),
    'unidade', v_n, 'unidades', v_de, 'linha', o.item_seq, 'linhas_com_ordem', v_item, 'pecas_da_linha', v_pecas, 'soma_da_linha', v_soma, 'linhas', public._fab_linhas(v_pcod, v_cod),
    'cliente', coalesce(nullif(btrim(o.cliente), ''), p.cliente_nome), 'prazo', coalesce(p.data_previsao, o.prazo_entrega),
    'status', o.status, 'liberada_em', o.liberada_em, 'devolvida_motivo', o.devolvida_motivo,
    'conferida_em', o.conferida_em, 'data_finalizacao', o.data_finalizacao,
    'passos', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'grupo', x.grupo, 'ordem', x.ordem, 'texto', x.texto, 'descricao', x.descricao, 'peso', x.peso,
                'feita', x.feita, 'em', case when x.feita then x.feita_em end, 'por', case when not x.feita then null when v_of then split_part(x.feita_por, '@', 1) else x.feita_por end)
                order by x.grupo, x.ordem) from public._fab_passos(o) x), '[]'::jsonb),
    'problemas', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'codigo', x.codigo, 'texto', x.texto, 'para', x.para, 'aberto', x.aberto,
                'aberto_em', x.aberto_em, 'aberto_por', case when v_of then split_part(x.aberto_por, '@', 1) else x.aberto_por end,
                'resolvido_em', x.resolvido_em, 'resolvido_por', case when v_of then split_part(x.resolvido_por, '@', 1) else x.resolvido_por end)
                order by x.aberto desc, x.aberto_em desc) from public._fab_problemas(o) x), '[]'::jsonb),
    'sobra', (select jsonb_build_object('quantidade', b.quantidade, 'obs', b.obs, 'em', b.em) from public.fab_sobras b where b.ordem_id = o.id and o.frente = 'corte'));
  if v_of then
    return v || jsonb_build_object('materiais', coalesce((select jsonb_agg(distinct jsonb_build_object('codigo', m.codigo, 'descricao', coalesce(m.descricao, d.descricao)))
      from public.pcp_ordem_materiais m left join public.pcp_produtos d on d.codigo = m.codigo where m.ordem_id = o.id), '[]'::jsonb));
  end if;
  v := v || jsonb_build_object('conferida_por', o.conferida_por, 'conferente_montou', o.conferente_montou, 'vendedor', p.vendedor_nome, 'pedido_em', p.data_pedido,
    'faturado', coalesce(p.faturado, false), 'itens_pedido', o.itens_pedido, 'criada_em', o.created_at, 'baixa_omie_em', o.baixa_omie_em,
    'enviados', coalesce((select jsonb_agg(jsonb_build_object('destino', s.destino, 'por', s.por, 'em', s.em)) from public.separacao_destinos s where s.ordem_id = o.id), '[]'::jsonb));
  if p_modo = 'lista' then return v; end if;
  return v || jsonb_build_object(
    'pecas', coalesce(v_lista, '[]'::jsonb), 'metros_da_linha', case when o.frente = 'corrimao' then public._fab_metros(o) end,
    'divisivel', coalesce(v_intacta, false) and o.item_codigo is not null and o.pedido_codigo is not null and o.status not in ('cancelada', 'concluida'),
    'linha_obs', case when o.item_seq is not null then (select nullif(btrim(t.obs_item), '') from public.pcp_pedido_itens t where t.codigo_pedido = o.pedido_codigo and t.seq = o.item_seq and upper(t.codigo) = upper(o.item_codigo)) end,
    'observacao', o.observacao, 'omie_op_numero', o.omie_op_numero, 'previsao_inicio', o.previsao_inicio, 'data_abertura', o.data_abertura, 'numero_cotacao', o.numero_cotacao,
    'qtd_produzida', o.qtd_produzida, 'qtd_perdida', o.qtd_perdida, 'causa_perda', o.causa_perda, 'acao_corretiva', o.acao_corretiva,
    'mae', (select jsonb_build_object('id', m.id, 'numero', m.numero, 'status', m.status) from public.pcp_ordens m where m.id = o.ordem_mae_id),
    'irmas_abertas', (select count(*) from public.pcp_ordens i where i.ordem_mae_id = o.ordem_mae_id and i.id <> o.id and i.status in ('aguardando', 'em_producao')),
    'maquina', (select jsonb_build_object('kw', q.potencia_kw, 'v', q.tensao_v) from public.quadros_comando_maquina q where q.quadro_comando_id = o.quadro_comando_id limit 1),
    'materiais', coalesce((select jsonb_agg(jsonb_build_object('codigo', m.codigo, 'descricao', coalesce(m.descricao, d.descricao), 'unidade', coalesce(m.unidade, d.unidade),
        'necessario', m.necessario, 'estoque', coalesce(
          (select e.fisico from public.importacao_varejo_estoque e where upper(e.codigo) = upper(m.codigo) limit 1),
          (select sum(e.quantidade) from public.pcp_estoque e where upper(e.codigo) = upper(m.codigo)))) order by m.codigo)
      from public.pcp_ordem_materiais m left join public.pcp_produtos d on d.codigo = m.codigo where m.ordem_id = o.id), '[]'::jsonb),
    'historico', coalesce((select jsonb_agg(jsonb_build_object('acao', h.acao, 'detalhe', h.detalhe, 'por', h.por, 'origem', h.origem, 'em', h.em) order by h.id desc)
      from (select * from public.fab_historico where ordem_id = o.id order by id desc limit 100) h), '[]'::jsonb));
end $$;

-- Trava a linha da ordem até o fim da transação: duas pessoas na mesma ordem entram uma de cada vez.
create or replace function public._fab_travar(p_ordem uuid) returns public.pcp_ordens
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens%rowtype;
begin
  select * into o from public.pcp_ordens where id = p_ordem for update;
  if not found or not public._fab_eh_tipo(o.frente) then raise exception 'fabricacao: ordem não encontrada'; end if;
  return o;
end $$;

create or replace function public._fab_exigir_aberta(o public.pcp_ordens) returns void
language plpgsql immutable as $$
begin
  if o.status = 'cancelada' then raise exception 'fabricacao: esta ordem foi cancelada'; end if;
  if o.status = 'concluida' then raise exception 'fabricacao: esta ordem já foi concluída'; end if;
  if o.devolvida_motivo is not null then raise exception 'fabricacao: esta ordem está com a Engenharia'; end if;
  if o.liberada_em is null then raise exception 'fabricacao: esta ordem ainda não foi liberada'; end if;
end $$;

-- Marca ou desmarca um passo. Vale a primeira marca: a segunda pessoa recebe "ja_por" e nada muda.
create or replace function public._fab_marcar(o public.pcp_ordens, p_passo uuid, p_feita boolean, p_por text, p_origem text) returns text
language plpgsql security definer set search_path = public as $$
declare x record; v_n int;
begin
  perform public._fab_exigir_aberta(o);
  select * into x from public._fab_passos(o) t where t.id = p_passo;
  if not found then raise exception 'fabricacao: esta etapa não é desta ordem'; end if;
  if x.feita = p_feita then return case when p_feita then coalesce(x.feita_por, 'outra pessoa') end; end if;
  if p_feita and exists (select 1 from public._fab_problemas(o) q where q.aberto and q.para) then
    raise exception 'fabricacao: ordem parada. Resolva o problema antes de marcar a etapa';
  end if;
  if o.frente = 'quadro' and x.grupo = 'etapa' then
    insert into public.fabricacao_quadro_status (ordem_id, item_id, flegado, flegado_em, flegado_por) values (o.id, p_passo, p_feita, case when p_feita then now() end, case when p_feita then p_por end)
    on conflict (ordem_id, item_id) do update set flegado = excluded.flegado, flegado_em = excluded.flegado_em, flegado_por = excluded.flegado_por;
  elsif o.frente = 'quadro' then
    insert into public.fabricacao_quadro_fiacao_status (ordem_id, item_id, flegado, flegado_em, flegado_por) values (o.id, p_passo, p_feita, case when p_feita then now() end, case when p_feita then p_por end)
    on conflict (ordem_id, item_id) do update set flegado = excluded.flegado, flegado_em = excluded.flegado_em, flegado_por = excluded.flegado_por;
  else
    insert into public.fab_status (ordem_id, etapa_id, flegado, flegado_em, flegado_por) values (o.id, p_passo, p_feita, case when p_feita then now() end, case when p_feita then p_por end)
    on conflict (ordem_id, etapa_id) do update set flegado = excluded.flegado, flegado_em = excluded.flegado_em, flegado_por = excluded.flegado_por;
  end if;
  select count(*) into v_n from public._fab_passos(o) t where t.feita;
  update public.pcp_ordens set status = case when v_n > 0 then 'em_producao' else 'aguardando' end, updated_at = now() where id = o.id;
  perform public._fab_log(o.id, case when p_feita then 'Terminou a etapa' else 'Desmarcou a etapa' end,
    jsonb_build_object('passo', p_passo, 'texto', x.texto) || case when p_feita then '{}'::jsonb else jsonb_build_object('era_de', x.feita_por, 'era_em', x.feita_em) end, p_por, p_origem);
  return null;
end $$;

create or replace function public._fab_problema(o public.pcp_ordens, p_acao text, p_codigo text, p_texto text, p_para boolean, p_id uuid, p_por text, p_origem text) returns void
language plpgsql security definer set search_path = public as $$
declare v_t text := case when o.frente = 'quadro' then 'fabricacao_quadro_ocorrencias' else 'fab_ocorrencias' end;
  v_cod text := nullif(upper(left(btrim(coalesce(p_codigo, '')), 60)), ''); v_txt text := nullif(left(btrim(coalesce(p_texto, '')), 300), ''); v_id uuid; v_para boolean; v_det jsonb;
begin
  perform public._fab_exigir_aberta(o);
  if p_acao = 'abrir' then
    if v_cod is null and v_txt is null then raise exception 'fabricacao: diga qual peça falta ou qual é o problema'; end if;
    if p_para is null then raise exception 'fabricacao: diga se dá para continuar o trabalho'; end if;
    v_det := jsonb_build_object('codigo', v_cod, 'texto', v_txt, 'para', p_para);
    select x.id, x.para into v_id, v_para from public._fab_problemas(o) x
     where x.aberto and case when v_cod is not null then x.codigo = v_cod else x.codigo is null and lower(x.texto) = lower(v_txt) end limit 1;
    if v_id is not null and v_para = p_para then raise exception 'fabricacao: este problema já foi avisado e continua aberto'; end if;
    if v_id is not null then -- o mesmo problema piorou ou melhorou
      execute format('update public.%I set tem_frente_trabalho = $1, descricao_produto = coalesce($2, descricao_produto) where id = $3', v_t) using not p_para, v_txt, v_id;
    else
      execute format('insert into public.%I (ordem_id, codigo_produto, descricao_produto, tem_frente_trabalho, status, aberta_por) values ($1, $2, $3, $4, ''aberta'', $5)', v_t)
        using o.id, v_cod, v_txt, not p_para, p_por;
    end if;
    perform public._fab_log(o.id, case when p_para then 'Avisou um problema que parou o trabalho' else 'Avisou um problema' end, v_det, p_por, p_origem);
  elsif p_acao = 'resolver' then
    select jsonb_build_object('codigo', x.codigo, 'texto', x.texto) into v_det from public._fab_problemas(o) x where x.id = p_id and x.aberto;
    if v_det is null then raise exception 'fabricacao: este problema já tinha sido resolvido'; end if;
    execute format('update public.%I set status = ''resolvida'', resolvida_em = now(), resolvida_por = $1 where id = $2 and ordem_id = $3', v_t) using p_por, p_id, o.id;
    perform public._fab_log(o.id, 'Resolveu o problema', v_det, p_por, p_origem);
  else raise exception 'fabricacao: ação desconhecida'; end if;
end $$;

-- ---------- 4. funções do hub (só com login) ----------
create or replace function public.fab_ordens_listar(p_concluidas boolean default false) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_t text[];
begin
  perform public._fab_exigir_ver();
  v_t := public._fab_tipos_visiveis();
  return jsonb_build_object(
    'tipos', to_jsonb(v_t),
    'feriados', coalesce((select jsonb_agg(f.data) from public.calendario_feriados f where f.ativo and f.conta_no_sla and f.data > current_date - 400), '[]'::jsonb),
    'pode', public.fab_minhas_permissoes(),
    'ordens', coalesce((select jsonb_agg(public._fab_json(x, 'lista')) from (
      select * from public.pcp_ordens o where o.frente = any (v_t) and (
        (not p_concluidas and (o.status in ('aguardando', 'em_producao')
          -- corte pronto que ainda não foi enviado continua na lista de abertas (como na tela antiga)
          or (o.status = 'concluida' and o.frente = 'corte' and o.item_codigo is not null and o.pedido_codigo is not null
              and not exists (select 1 from public.separacao_destinos s where s.ordem_id = o.id))))
        or (p_concluidas and o.status = 'concluida'))
      order by coalesce(o.conferida_em, o.data_finalizacao::timestamptz, o.created_at) desc limit 300) x), '[]'::jsonb));
end $$;

create or replace function public.fab_minhas_permissoes() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('desmarcar', public.vp_tem_capacidade('fabricacao', 'editar_status_quadro'), 'conferir', public.vp_tem_capacidade('fabricacao', 'conferir_ordem'),
    'cancelar', public.vp_tem_capacidade('pcp', 'editar'), 'apontar_hh', public.vp_tem_capacidade('pcp', 'apontar_hh'), 'ver_hh', public.vp_tem_capacidade('pcp', 'ver_hh'),
    'enviar', public.vp_tem_capacidade('separacao', 'enviar_fabricacao'), 'liberar', public._fab_pode_liberar()) $$;

create or replace function public.fab_ordem_obter(p_ordem uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o public.pcp_ordens%rowtype;
begin
  select * into o from public.pcp_ordens where id = p_ordem;
  if not found or not public._fab_eh_tipo(o.frente) then perform public._fab_exigir_ver(); return null; end if;
  perform public._fab_exigir_ver(o.frente);
  return public._fab_json(o, 'ordem') || jsonb_build_object('pode', public.fab_minhas_permissoes(),
    'feriados', coalesce((select jsonb_agg(f.data) from public.calendario_feriados f where f.ativo and f.conta_no_sla and f.data > current_date - 400), '[]'::jsonb));
end $$;

create or replace function public.fab_etapa_marcar(p_ordem uuid, p_passo uuid, p_feita boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens; v_ja text;
begin
  perform public._fab_exigir_ver();
  o := public._fab_travar(p_ordem); perform public._fab_exigir_ver(o.frente);
  if p_feita is null then raise exception 'fabricacao: ação desconhecida'; end if;
  if not p_feita and not public.vp_tem_capacidade('fabricacao', 'editar_status_quadro') then raise exception 'fabricacao: seu usuário não pode desmarcar etapa'; end if;
  v_ja := public._fab_marcar(o, p_passo, p_feita, public.vp_email(), 'hub');
  return jsonb_build_object('ja_por', v_ja, 'ordem', public.fab_ordem_obter(p_ordem));
end $$;

create or replace function public.fab_problema(p_ordem uuid, p_acao text, p_codigo text default null, p_texto text default null, p_para boolean default null, p_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens;
begin
  perform public._fab_exigir_ver();
  o := public._fab_travar(p_ordem); perform public._fab_exigir_ver(o.frente);
  perform public._fab_problema(o, p_acao, p_codigo, p_texto, p_para, p_id, public.vp_email(), 'hub');
  return jsonb_build_object('ordem', public.fab_ordem_obter(p_ordem));
end $$;

-- Conferência final: a única porta para concluir. Quem confere é sempre o login; não existe parâmetro para dizer outro nome.
create or replace function public.fab_ordem_conferir(p_ordem uuid, p_perdida numeric default 0, p_causa text default null, p_acao text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens; m public.pcp_ordens%rowtype; v_por text := public.vp_email(); v_faltam int; v_montou boolean; v_perd numeric := coalesce(p_perdida, 0);
  v_causa text := nullif(left(btrim(coalesce(p_causa, '')), 300), ''); v_acao text := nullif(left(btrim(coalesce(p_acao, '')), 300), ''); v_mae boolean := false;
begin
  perform public._fab_exigir_ver();
  if not public.vp_tem_capacidade('fabricacao', 'conferir_ordem') then raise exception 'fabricacao: seu usuário não pode fazer a conferência final'; end if;
  o := public._fab_travar(p_ordem); perform public._fab_exigir_ver(o.frente);
  if o.conferida_em is not null then raise exception 'fabricacao: esta ordem já foi conferida por %', split_part(o.conferida_por, '@', 1); end if;
  perform public._fab_exigir_aberta(o);
  select count(*) filter (where not t.feita) into v_faltam from public._fab_passos(o) t;
  if v_faltam > 0 then raise exception 'fabricacao: ainda falta terminar % etapa(s)', v_faltam; end if;
  if exists (select 1 from public._fab_problemas(o) q where q.aberto and q.para) then raise exception 'fabricacao: há um problema aberto que parou o trabalho'; end if;
  if v_perd < 0 then raise exception 'fabricacao: a perda não pode ser negativa'; end if;
  if v_perd > 0 and v_causa is null then raise exception 'fabricacao: diga a causa da perda'; end if;
  select exists (select 1 from public._fab_passos(o) t where lower(btrim(t.feita_por)) in (v_por, (select lower(btrim(p.nome)) from public.perfis p where lower(p.email) = v_por limit 1))) into v_montou;
  update public.pcp_ordens set status = 'concluida', data_finalizacao = (now() at time zone 'America/Sao_Paulo')::date, qtd_produzida = quantidade, qtd_perdida = v_perd,
    causa_perda = case when v_perd > 0 then v_causa end, acao_corretiva = case when v_perd > 0 then v_acao end,
    conferida_em = now(), conferida_por = v_por, conferente_montou = v_montou, updated_at = now() where id = o.id;
  perform public._fab_log(o.id, 'Fez a conferência final', jsonb_build_object('perdida', v_perd, 'causa', v_causa, 'montou', v_montou), v_por, 'hub');
  -- A ordem do pedido conclui junto com a última. A trava na mãe serve para duas conferências ao mesmo tempo não deixarem a mãe aberta.
  select * into m from public.pcp_ordens where id = public._fab_mae(o) for update;
  if found then
    if m.frente = 'pedido' and m.status in ('aguardando', 'em_producao') and public._fab_abertas(m) = 0 then
      update public.pcp_ordens set status = 'concluida', data_finalizacao = (now() at time zone 'America/Sao_Paulo')::date, qtd_produzida = quantidade, qtd_perdida = 0, updated_at = now() where id = m.id;
      perform public._fab_log(m.id, 'Pedido concluído: todas as ordens conferidas', jsonb_build_object('ultima', o.numero), v_por, 'hub');
      v_mae := true;
    end if;
  end if;
  return jsonb_build_object('pedido_concluido', v_mae, 'ordem', public.fab_ordem_obter(p_ordem));
end $$;

create or replace function public.fab_ordem_reabrir(p_ordem uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens; m public.pcp_ordens%rowtype; v_por text := public.vp_email(); v_mot text := nullif(left(btrim(coalesce(p_motivo, '')), 300), ''); v_fat boolean; v_n int; v_mae boolean := false;
begin
  perform public._fab_exigir_ver();
  if not public.vp_tem_capacidade('fabricacao', 'conferir_ordem') then raise exception 'fabricacao: seu usuário não pode reabrir ordem'; end if;
  o := public._fab_travar(p_ordem); perform public._fab_exigir_ver(o.frente);
  if o.status <> 'concluida' then raise exception 'fabricacao: só uma ordem concluída pode ser reaberta'; end if;
  if v_mot is null then raise exception 'fabricacao: diga por que está reabrindo'; end if;
  if o.baixa_omie_em is not null then raise exception 'fabricacao: a baixa de estoque desta ordem já foi lançada no Omie. Fale com o Almoxarifado antes de reabrir'; end if;
  select count(*) into v_n from public._fab_passos(o) t where t.feita;
  perform public._fab_log(o.id, 'Reabriu a ordem', jsonb_build_object('motivo', v_mot, 'conferida_por', o.conferida_por, 'conferida_em', o.conferida_em, 'finalizada', o.data_finalizacao,
    'perdida', o.qtd_perdida, 'causa', o.causa_perda, 'acao', o.acao_corretiva), v_por, 'hub');
  select * into m from public.pcp_ordens where id = public._fab_mae(o) for update;   -- antes de mexer na filha: depois da parte B, um gatilho já reabre a mãe
  update public.pcp_ordens set status = case when v_n > 0 then 'em_producao' else 'aguardando' end, data_finalizacao = null, qtd_produzida = null, qtd_perdida = null, causa_perda = null, acao_corretiva = null,
    conferida_em = null, conferida_por = null, conferente_montou = null, updated_at = now() where id = o.id;
  -- O pedido volta a "em produção" para o Fiscal, salvo se a nota já saiu.
  if m.id is not null then
    select coalesce(bool_or(p.faturado), false) into v_fat from public.pcp_pedidos p where p.codigo_pedido = m.pedido_codigo;
    if m.status = 'concluida' and not v_fat then
      update public.pcp_ordens set status = 'em_producao', data_finalizacao = null, qtd_produzida = null, qtd_perdida = null, updated_at = now() where id = m.id;
      perform public._fab_log(m.id, 'Pedido reaberto: uma ordem voltou', jsonb_build_object('ordem', o.numero), v_por, 'hub');
      v_mae := true;
    end if;
  end if;
  return jsonb_build_object('pedido_reaberto', v_mae, 'ordem', public.fab_ordem_obter(p_ordem));
end $$;

create or replace function public.fab_ordem_cancelar(p_ordem uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens; v_mot text := nullif(left(btrim(coalesce(p_motivo, '')), 300), '');
begin
  perform public._fab_exigir_ver();
  if not public.vp_tem_capacidade('pcp', 'editar') then raise exception 'fabricacao: seu usuário não pode cancelar ordem'; end if;
  o := public._fab_travar(p_ordem); perform public._fab_exigir_ver(o.frente);
  if o.status = 'cancelada' then raise exception 'fabricacao: esta ordem já estava cancelada'; end if;
  if o.status = 'concluida' then raise exception 'fabricacao: esta ordem já foi concluída. Reabra antes de cancelar'; end if;
  if v_mot is null then raise exception 'fabricacao: diga o motivo do cancelamento'; end if;
  update public.pcp_ordens set status = 'cancelada', updated_at = now() where id = o.id;
  perform public._fab_log(o.id, 'Cancelou a ordem', jsonb_build_object('motivo', v_mot, 'era', o.status), public.vp_email(), 'hub');
  return jsonb_build_object('ordem', public.fab_ordem_obter(p_ordem));
end $$;

-- Libera o corrimão para a oficina. Uma linha do pedido pode ser várias peças, e o Omie não diz quantas (decisão de 01/01/2027): o PCP diz, com os metros de cada uma.
-- Cada peça é uma ordem. Tudo ou nada, e repetir o envio não duplica. Dá para refazer enquanto nenhuma peça começou. A soma tem que fechar com a linha.
create or replace function public.fab_corrimao_liberar(p_ordem uuid, p_metros numeric[] default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens; x public.pcp_ordens; v_ids uuid[]; v_tot numeric; v_n int; v_i int; v_seq int; v_tit text; v_p numeric[]; v_soma numeric; v_txt text; v_era boolean; v_ok boolean;
begin
  perform public._fab_exigir_ver();
  if not public._fab_pode_liberar() then raise exception 'fabricacao: quem libera o corrimão e diz em quantas peças cortar é o PCP'; end if;
  select * into o from public.pcp_ordens where id = p_ordem;
  if not found or o.frente <> 'corrimao' then raise exception 'fabricacao: ordem de corrimão não encontrada'; end if;
  perform public._fab_exigir_ver(o.frente);
  -- uma liberação por vez no item do pedido; depois trava as peças, e quem for marcar etapa espera
  perform pg_advisory_xact_lock(hashtext('fab_corrimao_liberar'), hashtext(coalesce(o.pedido_codigo::text || '/' || o.item_codigo, o.id::text)));
  select * into o from public.pcp_ordens where id = p_ordem;
  perform 1 from public.pcp_ordens where id = p_ordem or id in (select id from public._fab_pecas(o)) order by id for update;
  o := public._fab_travar(p_ordem);
  if o.status = 'cancelada' then raise exception 'fabricacao: esta ordem foi cancelada'; end if;
  if o.status = 'concluida' then raise exception 'fabricacao: esta ordem já foi concluída'; end if;
  if o.devolvida_motivo is not null then raise exception 'fabricacao: esta ordem está com a Engenharia'; end if;
  if exists (select 1 from public.pcp_pedidos p where p.codigo_pedido = o.pedido_codigo and p.origem = 'pedido_venda' and (p.cancelado or p.etapa in ('00', '10', '80'))) then
    raise exception 'fabricacao: no Omie este pedido não está na etapa de fabricação (Separar Estoque). Acerte lá antes de liberar';
  end if;
  v_era := o.liberada_em is not null; v_tot := public._fab_metros(o);
  select array_agg(y.id order by length(y.numero), y.numero) into v_ids from public._fab_pecas(o) y;
  if v_tot is null then   -- item contado em peças, ou ordem sem pedido: só libera
    if coalesce(cardinality(p_metros), 0) > 1 then raise exception 'fabricacao: o pedido não conta este item em metros'; end if;
    v_p := array[o.quantidade]; v_ids := array[o.id];
  else
    select array_agg(trim_scale(round(q, 3)) order by n) into v_p from unnest(coalesce(nullif(p_metros, '{}'), array[v_tot])) with ordinality u(q, n);
  end if;
  v_n := cardinality(v_p); select sum(q), bool_and(q is not null and q > 0) into v_soma, v_ok from (select unnest(v_p) q) t;
  if v_n > 40 then raise exception 'fabricacao: no máximo 40 peças por linha'; end if;
  if v_ok is not true then raise exception 'fabricacao: toda peça precisa dos seus metros'; end if;
  if v_tot is not null and v_soma <> round(v_tot, 3) then
    raise exception 'fabricacao: as peças somam % m e a linha do pedido tem % m', replace(trim_scale(v_soma)::text, '.', ','), replace(trim_scale(v_tot)::text, '.', ',');
  end if;
  -- repetiu o mesmo envio (internet caiu no meio): nada a fazer
  if v_era and v_p = (select array_agg(round(y.quantidade, 3) order by length(y.numero), y.numero) from public._fab_pecas(o) y) then return jsonb_build_object('ordem', public.fab_ordem_obter(p_ordem)); end if;
  if exists (select 1 from public.pcp_ordens y where y.id = any (v_ids) and public._fab_comecou(y)) then
    if v_era or v_n > 1 then raise exception 'fabricacao: o trabalho já começou numa das peças desta linha. A divisão não muda mais'; end if;
  end if;
  v_tit := regexp_replace(o.titulo, '\s*[—–-]\s*unidade \d+/\d+\s*$', '', 'i');
  for v_i in 1..greatest(v_n, cardinality(v_ids)) loop
    if v_i > v_n then
      update public.pcp_ordens set status = 'cancelada', unidade_seq = null, updated_at = now() where id = v_ids[v_i];
      perform public._fab_log(v_ids[v_i], 'Saiu da divisão em peças', '{}'::jsonb, public.vp_email(), 'hub');
    elsif v_i <= cardinality(v_ids) then
      update public.pcp_ordens set quantidade = v_p[v_i], titulo = coalesce(v_tit, titulo), liberada_em = coalesce(liberada_em, now()), liberada_por = coalesce(liberada_por, public.vp_email()), updated_at = now() where id = v_ids[v_i];
    else
      select coalesce(max(unidade_seq), 0) + 1 into v_seq from public.pcp_ordens where pedido_codigo = o.pedido_codigo and item_codigo = o.item_codigo and status <> 'cancelada';
      insert into public.pcp_ordens (titulo, frente, ordem_mae_id, pedido_codigo, item_codigo, unidade_seq, item_seq, quantidade, cliente, prazo_entrega, previsao_inicio, criado_por)
      values (v_tit, 'corrimao', o.ordem_mae_id, o.pedido_codigo, o.item_codigo, v_seq, o.item_seq, v_p[v_i], o.cliente, o.prazo_entrega, o.previsao_inicio, public.vp_email()) returning * into x;
      update public.pcp_ordens set liberada_em = now(), liberada_por = public.vp_email() where id = x.id;
      perform public._fab_log(x.id, 'Nasceu da divisão da linha do pedido em peças', '{}'::jsonb, public.vp_email(), 'hub');
    end if;
  end loop;
  select string_agg(replace(trim_scale(q)::text, '.', ',') || ' m', ', ' order by n) into v_txt from unnest(v_p) with ordinality u(q, n);
  perform public._fab_log(o.id, case when v_era then 'Mudou a divisão em peças' when v_n > 1 then 'Liberou a linha em ' || v_n || ' peças' else 'Liberou a ordem' end,
    case when v_tot is null then '{}'::jsonb else jsonb_build_object('texto', v_txt) end, public.vp_email(), 'hub');
  return jsonb_build_object('ordem', public.fab_ordem_obter(case when (select status from public.pcp_ordens where id = p_ordem) = 'cancelada' then v_ids[1] else p_ordem end));
end $$;

create or replace function public.fab_sobra_registrar(p_ordem uuid, p_quantidade numeric, p_obs text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens;
begin
  perform public._fab_exigir_ver();
  o := public._fab_travar(p_ordem); perform public._fab_exigir_ver(o.frente);
  if o.frente <> 'corte' then raise exception 'fabricacao: sobra é só das ordens de corte'; end if;
  if o.status = 'cancelada' then raise exception 'fabricacao: esta ordem foi cancelada'; end if;
  if p_quantidade is null or p_quantidade < 0 then raise exception 'fabricacao: informe quanto sobrou'; end if;
  insert into public.fab_sobras (ordem_id, quantidade, obs, por) values (o.id, p_quantidade, nullif(left(btrim(coalesce(p_obs, '')), 300), ''), public.vp_email())
  on conflict (ordem_id) do update set quantidade = excluded.quantidade, obs = excluded.obs, por = excluded.por, em = now();
  perform public._fab_log(o.id, 'Registrou a sobra', jsonb_build_object('quantidade', p_quantidade, 'obs', p_obs), public.vp_email(), 'hub');
  return jsonb_build_object('ordem', public.fab_ordem_obter(p_ordem));
end $$;

-- Link da oficina: devolve o que já existe (os links entregues continuam valendo) ou cria o primeiro.
create or replace function public.fab_link_obter(p_ordem uuid) returns text
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens; v_t text;
begin
  perform public._fab_exigir_ver();
  o := public._fab_travar(p_ordem); perform public._fab_exigir_ver(o.frente);
  if o.frente = 'quadro' then
    select token into v_t from public.fabricacao_quadro_links where ordem_id = o.id order by criado_em limit 1;
    if v_t is null then
      v_t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
      insert into public.fabricacao_quadro_links (ordem_id, token, criado_por) values (o.id, v_t, public.vp_email());
    end if;
    return '/fabricacao-quadro/' || v_t;
  end if;
  select token into v_t from public.fab_links where ordem_id = o.id;
  if v_t is null then
    v_t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.fab_links (ordem_id, destino, token, criado_por) values (o.id, o.frente, v_t, public.vp_email());
  end if;
  return '/fabricacao-oficina/' || v_t;
end $$;

-- ---------- 5. funções da oficina (sem login; a credencial é o token do link) ----------
create or replace function public._fab_do_token(p_token text) returns uuid
language sql stable security definer set search_path = public as $$
  select ordem_id from public.fabricacao_quadro_links where token = p_token and length(coalesce(p_token, '')) >= 16
  union all select ordem_id from public.fab_links where token = p_token and length(coalesce(p_token, '')) >= 16 limit 1 $$;

create or replace function public._fab_oficina_entrada(p_token text, p_por text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if public.api_rate_check('public-oficina-gravar', coalesce(nullif(public._po_ip(null), ''), 'sem-ip'), 200, 1500, 600) <> 'ok' then raise exception 'fabricacao: muitas tentativas. Espere um minuto e tente de novo'; end if;
  v_id := public._fab_do_token(p_token);
  if v_id is null then raise exception 'fabricacao: link inválido'; end if;
  if btrim(coalesce(p_por, '')) = '' then raise exception 'fabricacao: escreva o seu nome antes de marcar'; end if;
  if position('@' in p_por) > 0 then raise exception 'fabricacao: escreva só o seu nome, sem e-mail'; end if;
  return v_id;
end $$;

create or replace function public.public_oficina_obter(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens%rowtype;
begin
  if public.api_rate_check('public-oficina-obter', coalesce(nullif(public._po_ip(null), ''), 'sem-ip'), 600, 3000, 600) <> 'ok' then raise exception 'fabricacao: muitas tentativas. Espere um minuto e tente de novo'; end if;
  select * into o from public.pcp_ordens where id = public._fab_do_token(p_token);
  if not found then return null; end if;
  return public._fab_json(o, 'oficina') || jsonb_build_object('desfaz', coalesce((
    select jsonb_agg(jsonb_build_object('passo', h.detalhe->>'passo', 'por', h.por, 'ate', h.em + interval '10 minutes')) from public.fab_historico h
     where h.ordem_id = o.id and h.origem = 'oficina' and h.acao = 'Terminou a etapa' and h.em > now() - interval '10 minutes'), '[]'::jsonb));
end $$;

-- p_feita = false só desfaz a etapa que a MESMA pessoa marcou na oficina há menos de 10 minutos. O nome não prova quem é: é proteção contra engano, não contra má-fé.
create or replace function public.public_oficina_marcar(p_token text, p_passo uuid, p_feita boolean, p_por text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens; v_ja text; v_por text := left(btrim(coalesce(p_por, '')), 60);
begin
  o := public._fab_travar(public._fab_oficina_entrada(p_token, p_por));
  if p_feita is null then raise exception 'fabricacao: ação desconhecida'; end if;
  if not p_feita and not exists (select 1 from public._fab_passos(o) x where x.id = p_passo and x.feita and x.feita_por = v_por and x.feita_em > now() - interval '10 minutes'
       and exists (select 1 from public.fab_historico h where h.ordem_id = o.id and h.origem = 'oficina' and h.acao = 'Terminou a etapa' and h.detalhe->>'passo' = p_passo::text and h.em >= x.feita_em - interval '1 second')) then
    raise exception 'fabricacao: só dá para desfazer a etapa que você marcou há menos de 10 minutos. Depois disso, peça ao escritório';
  end if;
  v_ja := public._fab_marcar(o, p_passo, p_feita, v_por, 'oficina');
  return jsonb_build_object('ja_por', split_part(v_ja, '@', 1), 'ordem', public.public_oficina_obter(p_token));
end $$;

create or replace function public.public_oficina_problema(p_token text, p_acao text, p_por text, p_codigo text default null, p_texto text default null, p_para boolean default null, p_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.pcp_ordens;
begin
  o := public._fab_travar(public._fab_oficina_entrada(p_token, p_por));
  perform public._fab_problema(o, p_acao, p_codigo, p_texto, p_para, p_id, left(btrim(p_por), 60), 'oficina');
  return jsonb_build_object('ordem', public.public_oficina_obter(p_token));
end $$;

-- ---------- 6. quem não passa pela conferência não grava a conferência ----------
-- SECURITY INVOKER de propósito: dentro das funções acima current_user é o dono; numa gravação direta é anon/authenticated.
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
-- Corrimão nunca nasce liberado, venha de onde vier: falta alguém dizer em quantas peças cortar. Aqui também fica gravada a linha do pedido de onde ele saiu.
create or replace function public.fab_corrimao_nasce() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.liberada_em := null; new.liberada_por := null;
  if new.item_seq is null and new.item_codigo is not null then
    select x.seq into new.item_seq from (select i.seq, row_number() over (order by i.seq) n from public.pcp_pedido_itens i
      where i.codigo_pedido = new.pedido_codigo and upper(i.codigo) = upper(new.item_codigo) and i.quantidade > 0 and upper(btrim(i.unidade)) = 'M') x where x.n = coalesce(new.unidade_seq, 1);
  end if;
  return new;
end $$;
drop trigger if exists trg_fab_corrimao_nasce on public.pcp_ordens;
create trigger trg_fab_corrimao_nasce before insert on public.pcp_ordens for each row when (new.frente = 'corrimao') execute function public.fab_corrimao_nasce();
drop trigger if exists trg_fab_guarda_conferencia on public.pcp_ordens;
create trigger trg_fab_guarda_conferencia before insert or update on public.pcp_ordens for each row execute function public.fab_guarda_conferencia();

-- ---------- 7. permissões das funções (o padrão do projeto libera tudo; aqui fecha e abre só o necessário) ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace
     and (p.proname like '\_fab\_%' or p.proname in ('fab_ordens_listar', 'fab_minhas_permissoes', 'fab_ordem_obter', 'fab_etapa_marcar', 'fab_problema', 'fab_ordem_conferir', 'fab_ordem_reabrir', 'fab_ordem_cancelar', 'fab_corrimao_liberar',
       'fab_sobra_registrar', 'fab_link_obter', 'public_oficina_obter', 'public_oficina_marcar', 'public_oficina_problema')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.n like 'public\_oficina\_%' then execute format('grant execute on function %s to anon, authenticated', f.s);
    elsif f.n like 'fab\_%' then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
