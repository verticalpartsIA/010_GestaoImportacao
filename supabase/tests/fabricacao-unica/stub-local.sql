-- Banco mínimo para testar a Fabricação única num Postgres LOCAL. Nunca rode isto em produção. Colunas e regras copiadas do banco em 31/12/2026; dados inventados.
create role anon; create role authenticated; create role service_role bypassrls;
create extension if not exists pgcrypto;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
create table perfis (id uuid primary key default gen_random_uuid(), email text, nome text, nivel text default 'Colaborador', ativo boolean default true);
create table alcadas_capacidade (id uuid primary key default gen_random_uuid(), perfil_id uuid not null references perfis(id), modulo text not null, capacidade text not null, unique (perfil_id, modulo, capacidade));
create table colaboradores_vpsistema (id uuid primary key default gen_random_uuid(), nome text, email text, departamento text, is_active boolean default true);
create table colaborador_alocacoes (id uuid primary key default gen_random_uuid(), colaborador_id uuid not null references colaboradores_vpsistema(id), grupo_modulo text not null);
create function vp_email() returns text language sql stable as $$ select lower(coalesce(auth.jwt()->>'email', '')) $$;
create function vp_usuario_ativo() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from perfis where lower(email) = vp_email() and ativo) $$;
create function vp_eh_admin() returns boolean language sql stable security definer set search_path = public as $$ select coalesce((select nivel = 'Administrador' from perfis where lower(email) = vp_email() and ativo limit 1), false) $$;
create function vp_tem_capacidade(p_modulo text, p_cap text) returns boolean language sql stable security definer set search_path = public as $$
  select vp_eh_admin() or exists (select 1 from alcadas_capacidade a join perfis p on p.id = a.perfil_id where lower(p.email) = vp_email() and p.ativo and a.modulo = p_modulo and a.capacidade = p_cap) $$;
revoke execute on function vp_usuario_ativo(), vp_eh_admin(), vp_tem_capacidade(text, text), vp_email() from public, anon; grant execute on function vp_usuario_ativo(), vp_eh_admin(), vp_tem_capacidade(text, text), vp_email() to authenticated;
create table api_rate_log (bucket text, ip text, criado_em timestamptz default now());
create function api_rate_check(p_bucket text, p_ip text, p_max_ip int, p_max_global int, p_janela_s int default 600) returns text language plpgsql security definer set search_path = public as $$
begin if (select count(*) from api_rate_log where bucket = p_bucket and ip = p_ip) >= p_max_ip then return 'ip'; end if; insert into api_rate_log (bucket, ip) values (p_bucket, p_ip); return 'ok'; end $$;
create function _po_ip(p text) returns text language sql stable as $$ select coalesce(nullif(current_setting('request.ip', true), ''), p) $$;
create table vp_logs (id uuid primary key default gen_random_uuid(), ator_nome text not null default 'Sistema', ator_setor text, modulo text not null, acao text not null, alvo text, alvo_id text, detalhe jsonb, criado_em timestamptz not null default now());
create table calendario_feriados (data date, descricao text, abrangencia text, conta_no_sla boolean default true, ativo boolean default true);
create table pcp_pedidos (codigo_pedido bigint primary key, numero_pedido text not null, etapa text, cliente_nome text, vendedor_nome text, data_pedido date, data_previsao date, faturado boolean not null default false, data_faturamento date, cancelado boolean not null default false, so_separacao boolean not null default false, origem text not null default 'pedido_venda');
create table pcp_pedido_itens (codigo_pedido bigint, seq int, codigo text, descricao text, unidade text, quantidade numeric, item_pcp boolean, obs_item text);
create table pcp_produtos (codigo text primary key, descricao text not null, unidade text, familia text);
create table importacao_varejo_produtos (codigo text primary key, descricao text);
create table importacao_varejo_estoque (codigo text primary key, fisico numeric not null default 0);
create table pcp_estoque (id uuid primary key default gen_random_uuid(), codigo text not null, local_estoque text not null, quantidade numeric not null default 0);
create table pcp_quadro_variante (variante text primary key, codigo_produto text);
create table quadros_comando_maquina (id uuid primary key default gen_random_uuid(), quadro_comando_id uuid, potencia_kw numeric, tensao_v numeric);
create sequence pcp_ordem_seq;
create table pcp_ordens (id uuid primary key default gen_random_uuid(), numero text not null unique default ('OP-' || lpad(nextval('pcp_ordem_seq')::text, 4, '0')), produto text, quantidade numeric not null check (quantidade > 0), cliente text, numero_cotacao int, previsao_inicio date, prazo_entrega date, data_abertura date not null default current_date, data_finalizacao date,
  status text not null default 'aguardando' check (status in ('aguardando', 'em_producao', 'concluida', 'cancelada')), qtd_produzida numeric, qtd_perdida numeric, causa_perda text, observacao text, omie_op_id text, criado_por text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), acao_corretiva text, titulo text,
  ordem_mae_id uuid references pcp_ordens(id), frente text, quadro_comando_id uuid, pedido_codigo bigint, baixa_omie_em timestamptz, baixa_omie_por text, baixa_omie_resumo jsonb, item_codigo text, unidade_seq int, numero_pedido_omie text, itens_pedido jsonb not null default '[]');
create unique index uq_pcp_ordens_item_unidade on pcp_ordens (pedido_codigo, item_codigo, unidade_seq) where item_codigo is not null and status <> 'cancelada';
create table pcp_ordem_materiais (id uuid primary key default gen_random_uuid(), ordem_id uuid not null references pcp_ordens(id) on delete cascade, codigo text not null, quantidade_unit numeric not null default 1, necessario numeric not null, separado numeric not null default 0, descricao text, unidade text);
create table pcp_hh_apontamentos (id uuid primary key default gen_random_uuid(), ordem_id uuid not null, colaborador_email text not null, colaborador_nome text, departamento text, horas numeric not null, observacao text, created_at timestamptz not null default now());
create table separacao_destinos (id uuid primary key default gen_random_uuid(), codigo_pedido bigint not null, codigo text not null, destino text not null, ordem_id uuid references pcp_ordens(id), por text, em timestamptz not null default now());
create table qc_separacao_itens (codigo_pedido bigint, codigo text, peguei_por text, peguei_em timestamptz default now());
create function _qc_cod_arquivados() returns bigint[] language sql stable as $$ select '{}'::bigint[] $$;
-- Permissões que as telas do hub usam.
do $$ declare t text; begin foreach t in array array['pcp_ordens', 'pcp_ordem_materiais', 'pcp_pedidos', 'pcp_pedido_itens', 'pcp_produtos', 'pcp_quadro_variante', 'pcp_hh_apontamentos'] loop execute format('grant all on %I to anon, authenticated', t); end loop; end $$;
