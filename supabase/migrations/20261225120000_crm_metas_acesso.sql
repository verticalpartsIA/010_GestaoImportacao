-- CRM › Vendas e Metas: quem vê o quê, decidido no banco. (Aplicada em 25/12/2026.)
-- Gestão (lista em crm_gestores) vê tudo e grava; vendedor vê só o que é dele; os demais não veem nada.
-- Os e-mails da gestão são gravados direto no banco (o repositório é público):
--   insert into public.crm_gestores (email) values (lower('...')) on conflict do nothing;
create table if not exists public.crm_gestores (email text primary key check (email = lower(email)));
alter table public.crm_gestores enable row level security;
revoke all on public.crm_gestores from anon, authenticated;
grant all on public.crm_gestores to service_role;

create or replace function public.crm_metas_pode() returns boolean
language sql stable security definer set search_path = public as $$
  select public.vp_usuario_ativo()
     and exists (select 1 from public.crm_gestores g where g.email = lower(public.vp_email()));
$$;

-- Códigos de vendedor do Omie cujo e-mail é o do login.
create or replace function public.crm_meus_vendedores() returns bigint[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(v.codigo), '{}')
    from public.crm_vendedores v
   where public.vp_usuario_ativo() and v.email = lower(public.vp_email());
$$;

create or replace function public.crm_acesso() returns text
language sql stable security definer set search_path = public as $$
  select case when public.crm_metas_pode() then 'gestao'
              when cardinality(public.crm_meus_vendedores()) > 0 then 'vendedor' end;
$$;

revoke all on function public.crm_meus_vendedores() from public, anon;
revoke all on function public.crm_acesso() from public, anon;
grant execute on function public.crm_meus_vendedores() to authenticated;
grant execute on function public.crm_acesso() to authenticated;

create index if not exists crm_vendas_numero_idx on public.crm_vendas (numero_pedido);

drop policy if exists crm_vendas_sel on public.crm_vendas;
create policy crm_vendas_sel on public.crm_vendas for select to authenticated
  using ((select public.crm_metas_pode()) or vendedor_codigo = any ((select public.crm_meus_vendedores())::bigint[]));

-- Itens, clientes e recebimentos: a subconsulta em crm_vendas já vem filtrada pela política acima.
drop policy if exists crm_venda_itens_sel on public.crm_venda_itens;
create policy crm_venda_itens_sel on public.crm_venda_itens for select to authenticated
  using ((select public.crm_metas_pode()) or exists (select 1 from public.crm_vendas v where v.codigo_pedido = crm_venda_itens.codigo_pedido));

drop policy if exists crm_clientes_sel on public.crm_clientes;
create policy crm_clientes_sel on public.crm_clientes for select to authenticated
  using ((select public.crm_metas_pode()) or exists (select 1 from public.crm_vendas v where v.codigo_cliente = crm_clientes.codigo));

drop policy if exists crm_recebimentos_sel on public.crm_recebimentos;
create policy crm_recebimentos_sel on public.crm_recebimentos for select to authenticated
  using ((select public.crm_metas_pode()) or exists (select 1 from public.crm_vendas v where v.numero_pedido = crm_recebimentos.numero_pedido));

drop policy if exists crm_vendedores_sel on public.crm_vendedores;
create policy crm_vendedores_sel on public.crm_vendedores for select to authenticated
  using ((select public.crm_metas_pode()) or codigo = any ((select public.crm_meus_vendedores())::bigint[]));

drop policy if exists crm_metas_sel on public.crm_metas;
create policy crm_metas_sel on public.crm_metas for select to authenticated
  using ((select public.crm_metas_pode()) or (tipo = 'vendedor' and chave = any (((select public.crm_meus_vendedores())::bigint[])::text[])));

-- Catálogo (família do produto) e horário da leitura: quem tem algum acesso.
drop policy if exists crm_produtos_sel on public.crm_produtos;
create policy crm_produtos_sel on public.crm_produtos for select to authenticated
  using ((select public.crm_acesso()) is not null);
drop policy if exists crm_sync_sel on public.crm_sync;
create policy crm_sync_sel on public.crm_sync for select to authenticated
  using ((select public.crm_acesso()) is not null);

notify pgrst, 'reload schema';
