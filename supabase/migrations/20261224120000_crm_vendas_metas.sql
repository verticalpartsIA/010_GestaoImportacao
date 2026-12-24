-- CRM › Vendas e Metas. Cache das vendas lidas do Omie (sync-vendas-omie) e metas digitadas pela gestão.
-- Tudo nasce FECHADO: só Gestor/Administrador ou quem tem a alçada crm-metas.ver.

create or replace function public.crm_metas_pode() returns boolean language sql stable security definer set search_path = public as
$$ select public.vp_usuario_ativo() and (public.vp_nivel_ge('Gestor') or public.vp_tem_capacidade('crm-metas', 'ver')) $$;
revoke execute on function public.crm_metas_pode() from public, anon;
grant execute on function public.crm_metas_pode() to authenticated, service_role;

create table if not exists public.crm_vendas (
  codigo_pedido bigint primary key,
  numero_pedido text not null,
  etapa text,
  cancelado boolean not null default false,
  devolvido boolean not null default false,
  pendente boolean not null default false,  -- marcado pela gestão: pagamento ou crédito pendente
  data_venda date not null,
  data_origem text,
  codigo_cliente bigint,
  vendedor_codigo bigint,
  valor_total numeric(14,2) not null default 0,
  atualizado_em timestamptz not null default now()
);
create index if not exists crm_vendas_data_idx on public.crm_vendas (data_venda);

create table if not exists public.crm_venda_itens (
  codigo_pedido bigint not null references public.crm_vendas (codigo_pedido) on delete cascade,
  seq integer not null,
  codigo_produto bigint,
  codigo text,
  descricao text,
  quantidade numeric(14,3) not null default 0,
  valor_total numeric(14,2) not null default 0,
  primary key (codigo_pedido, seq)
);

create table if not exists public.crm_clientes (codigo bigint primary key, nome text, uf text);
create table if not exists public.crm_produtos (codigo_produto bigint primary key, familia text);
create table if not exists public.crm_vendedores (codigo bigint primary key, nome text, email text);
create table if not exists public.crm_sync (id integer primary key check (id = 1), atualizado_em timestamptz);

create table if not exists public.crm_metas (
  ano integer not null,
  mes integer not null check (mes between 1 and 12),
  tipo text not null check (tipo in ('total', 'vendedor', 'familia')),
  chave text not null default '',
  valor numeric(14,2) not null default 0 check (valor >= 0),
  atualizado_por text default public.vp_email(),
  atualizado_em timestamptz not null default now(),
  primary key (ano, mes, tipo, chave)
);

do $$
declare t text;
begin
  foreach t in array array['crm_vendas','crm_venda_itens','crm_clientes','crm_produtos','crm_vendedores','crm_sync','crm_metas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists %I on public.%I', t || '_sel', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.crm_metas_pode()))', t || '_sel', t);
  end loop;
end $$;

grant update (pendente) on public.crm_vendas to authenticated;
drop policy if exists crm_vendas_upd on public.crm_vendas;
create policy crm_vendas_upd on public.crm_vendas for update to authenticated
  using ((select public.crm_metas_pode())) with check ((select public.crm_metas_pode()));

grant insert, update on public.crm_metas to authenticated;
drop policy if exists crm_metas_ins on public.crm_metas;
create policy crm_metas_ins on public.crm_metas for insert to authenticated with check ((select public.crm_metas_pode()));
drop policy if exists crm_metas_upd on public.crm_metas;
create policy crm_metas_upd on public.crm_metas for update to authenticated
  using ((select public.crm_metas_pode())) with check ((select public.crm_metas_pode()));

notify pgrst, 'reload schema';
