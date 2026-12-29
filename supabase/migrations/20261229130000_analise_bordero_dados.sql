-- CRM › Análise › Borderô: cópia do Omie usada pela tela. docs/modulos/02_crm.md, 2.5.12.
-- NÃO APLICADA: exige "Confirmo" do Gelson (Art. 14).
-- Desfazer: drop table public.analise_contas, public.analise_categorias, public.analise_lancamentos,
--   public.analise_notas, public.analise_vencidos, public.analise_sync;
--   drop function public.analise_email_pode(text), public.analise_gravar_extrato(bigint,date,date,jsonb),
--   public.analise_gravar_vencidos(jsonb);

create table if not exists public.analise_contas (
  codigo bigint primary key,
  descricao text,
  tipo text,
  inativa boolean not null default false,
  entra_caixa boolean not null default true
);

create table if not exists public.analise_categorias (
  codigo text primary key,
  descricao text
);

create table if not exists public.analise_lancamentos (
  id bigint generated always as identity primary key,
  conta bigint not null,
  data date not null,
  natureza text not null,
  valor numeric(16,2) not null,
  categoria text,
  codigo_cliente bigint,
  cliente text,           -- vazio em pessoal e distribuição de lucros
  documento text,         -- número da nota
  parcela text,
  situacao text,
  conciliado_em date,
  origem text
);
create index if not exists analise_lancamentos_data on public.analise_lancamentos (data);
create index if not exists analise_lancamentos_conta on public.analise_lancamentos (conta, data);

create table if not exists public.analise_notas (
  id bigint primary key,
  numero text,
  data date not null,
  tipo_nf text,
  finalidade text,
  cliente text,
  categoria text,
  cfops text[] not null default '{}',
  valor numeric(16,2) not null default 0,
  valor_produtos numeric(16,2) not null default 0,
  cmc numeric(16,2) not null default 0,
  icms numeric(16,2) not null default 0,
  ipi numeric(16,2) not null default 0,
  pis numeric(16,2) not null default 0,
  cofins numeric(16,2) not null default 0,
  cancelada boolean not null default false,
  inutilizada boolean not null default false,
  denegada boolean not null default false
);
create index if not exists analise_notas_data on public.analise_notas (data);

create table if not exists public.analise_vencidos (
  codigo_titulo bigint primary key,
  codigo_cliente bigint,
  cliente text,
  documento text,
  parcela text,
  vencimento date not null,
  valor numeric(16,2) not null
);

create table if not exists public.analise_sync (
  id bigint generated always as identity primary key,
  iniciado_em timestamptz not null default now(),
  terminado_em timestamptz,
  de date,
  ate date,
  ok boolean,
  erro text,
  detalhe jsonb
);

-- Leitura só para quem analise_pode(); ninguém grava pelo aplicativo (só o servidor, com a chave de serviço).
do $$
declare t text;
begin
  foreach t in array array['analise_contas','analise_categorias','analise_lancamentos','analise_notas','analise_vencidos','analise_sync'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_sel', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.analise_pode()))', t || '_sel', t);
  end loop;
end $$;

create or replace function public.analise_email_pode(p_email text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.vp_email_ativo(p_email)
     and exists (select 1 from public.analise_acessos a where a.email = lower(p_email));
$$;

-- Troca o período de uma conta de uma vez só: o Omie recebe lançamento retroativo e apaga lançamento.
create or replace function public.analise_gravar_extrato(p_conta bigint, p_de date, p_ate date, p_linhas jsonb) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  delete from public.analise_lancamentos where conta = p_conta and data between p_de and p_ate;
  insert into public.analise_lancamentos (conta, data, natureza, valor, categoria, codigo_cliente, cliente, documento, parcela, situacao, conciliado_em, origem)
  select p_conta, x.data, x.natureza, x.valor, x.categoria, x.codigo_cliente, x.cliente, x.documento, x.parcela, x.situacao, x.conciliado_em, x.origem
  from jsonb_to_recordset(p_linhas) as x(data date, natureza text, valor numeric, categoria text, codigo_cliente bigint,
       cliente text, documento text, parcela text, situacao text, conciliado_em date, origem text);
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.analise_gravar_vencidos(p_linhas jsonb) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  delete from public.analise_vencidos where true;
  insert into public.analise_vencidos (codigo_titulo, codigo_cliente, cliente, documento, parcela, vencimento, valor)
  select x.codigo_titulo, x.codigo_cliente, x.cliente, x.documento, x.parcela, x.vencimento, x.valor
  from jsonb_to_recordset(p_linhas) as x(codigo_titulo bigint, codigo_cliente bigint, cliente text, documento text, parcela text, vencimento date, valor numeric);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.analise_email_pode(text) from public, anon, authenticated;
revoke all on function public.analise_gravar_extrato(bigint,date,date,jsonb) from public, anon, authenticated;
revoke all on function public.analise_gravar_vencidos(jsonb) from public, anon, authenticated;
grant execute on function public.analise_email_pode(text) to service_role;
grant execute on function public.analise_gravar_extrato(bigint,date,date,jsonb) to service_role;
grant execute on function public.analise_gravar_vencidos(jsonb) to service_role;
