-- CRM › Fase 6A (issue #1554): fundação de dados de "Propostas & Conversão" — propostas emitidas (Omie etapa 00
-- + Hub), tratativas/perdas e configuração de SLA. Tudo nasce FECHADO (Art. 26): sem política nenhuma para
-- anon; só authenticated com a trava de baixo, e service_role (sync-vendas-omie) para escrita de
-- crm_propostas_omie. NÃO mexe em crm_vendas/crm_venda_itens/crm_metas (zero regressão em Vendas e Metas).

-- 1) Espelho só leitura das propostas comerciais do Omie (etapa "00") e seu histórico de conversão.
create table if not exists public.crm_propostas_omie (
  codigo_pedido bigint primary key,
  numero_pedido text not null,
  etapa text,
  cancelado boolean not null default false,
  data_emissao date not null,
  data_alteracao date,
  codigo_cliente bigint,
  vendedor_codigo bigint,
  valor_total numeric(14,2) not null default 0,
  convertida boolean not null default false,
  data_conversao date,
  atualizado_em timestamptz not null default now()
);
create index if not exists crm_propostas_omie_data_idx on public.crm_propostas_omie (data_emissao);
create index if not exists crm_propostas_omie_numero_idx on public.crm_propostas_omie (numero_pedido);
create index if not exists crm_propostas_omie_vendedor_idx on public.crm_propostas_omie (vendedor_codigo);

-- 2) Tratamento unificado no Hub (cobre Omie e Hub; nunca escreve no Omie).
create table if not exists public.crm_propostas_tratativas (
  origem text not null check (origem in ('omie', 'hub')),
  chave_proposta text not null,
  status_tratativa text not null default 'aberta'
    check (status_tratativa in ('aberta', 'em_negociacao', 'aguardando_cliente', 'sem_resposta', 'perdida', 'ganha')),
  motivo_perda text
    check (motivo_perda is null or motivo_perda in ('preco', 'prazo', 'concorrencia', 'sem_retorno', 'cancelado_cliente', 'especificacao', 'outro')),
  observacao text,
  proximo_contato date,
  ultimo_contato_em timestamptz,
  tratado_por text,
  encerrada_em timestamptz,
  encerrada_por text,
  atualizado_em timestamptz not null default now(),
  primary key (origem, chave_proposta)
);

-- 3) Log imutável de cada tratamento (Art. 27: sem update/delete).
create table if not exists public.crm_propostas_historico (
  id uuid primary key default gen_random_uuid(),
  origem text not null,
  chave_proposta text not null,
  acao text not null,
  status_anterior text,
  status_novo text,
  motivo_perda text,
  observacao text,
  proximo_contato date,
  autor_email text not null default lower(public.vp_email()),
  criado_em timestamptz not null default now()
);
create index if not exists crm_propostas_historico_chave_idx
  on public.crm_propostas_historico (origem, chave_proposta, criado_em desc);

-- 4) Configuração de SLA, editável só pela gestão.
create table if not exists public.crm_sla_config (
  id integer primary key check (id = 1),
  sla_followup_dias_uteis integer not null default 3 check (sla_followup_dias_uteis between 1 and 60),
  sla_emissao_dias_uteis integer not null default 2 check (sla_emissao_dias_uteis between 1 and 60),
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
insert into public.crm_sla_config (id) values (1) on conflict (id) do nothing;

-- 5) crm_ids_faltantes() passa a incluir também os clientes citados por crm_propostas_omie — mesma RPC da
--    Fase 3 (issue #1543), só o bloco de clientes ganha um segundo UNION ALL; o bloco de produtos não muda.
create or replace function public.crm_ids_faltantes()
returns jsonb
language sql security definer
set search_path = public
as $$
  select jsonb_build_object(
    'clientes', coalesce((
      select jsonb_agg(codigo_cliente order by data_venda desc) from (
        select distinct on (codigo_cliente) codigo_cliente, data_venda from (
          select v.codigo_cliente, v.data_venda
          from public.crm_vendas v
          where v.codigo_cliente is not null
            and not exists (select 1 from public.crm_clientes c where c.codigo = v.codigo_cliente)
          union all
          select o.codigo_cliente, o.data_emissao as data_venda
          from public.crm_propostas_omie o
          where o.codigo_cliente is not null
            and not exists (select 1 from public.crm_clientes c where c.codigo = o.codigo_cliente)
        ) x
        order by codigo_cliente, data_venda desc
      ) y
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

-- 6) RLS. anon sem acesso nenhum em nenhuma das 4 tabelas.
alter table public.crm_propostas_omie enable row level security;
alter table public.crm_propostas_tratativas enable row level security;
alter table public.crm_propostas_historico enable row level security;
alter table public.crm_sla_config enable row level security;

revoke all on public.crm_propostas_omie from anon, authenticated;
revoke all on public.crm_propostas_tratativas from anon, authenticated;
revoke all on public.crm_propostas_historico from anon, authenticated;
revoke all on public.crm_sla_config from anon, authenticated;

grant all on public.crm_propostas_omie to service_role;
grant all on public.crm_propostas_tratativas to service_role;
grant all on public.crm_propostas_historico to service_role;
grant all on public.crm_sla_config to service_role;

-- crm_propostas_omie: SELECT para gestão ou para o vendedor dono (código Omie do e-mail logado). Escrita só
-- pela Edge Function (service_role), que já fala com o banco como tal — nenhum grant a authenticated.
grant select on public.crm_propostas_omie to authenticated;
drop policy if exists crm_propostas_omie_sel on public.crm_propostas_omie;
create policy crm_propostas_omie_sel on public.crm_propostas_omie for select to authenticated
  using ((select public.crm_metas_pode()) or vendedor_codigo = any ((select public.crm_meus_vendedores())::bigint[]));

-- crm_propostas_tratativas: SELECT/INSERT/UPDATE para gestão ou para o dono da proposta (Omie: vendedor do
-- numero_pedido; Hub: vendedor_id = vp_meu_perfil_id() em propostas.id). Nunca DELETE.
grant select, insert, update on public.crm_propostas_tratativas to authenticated;
drop policy if exists crm_propostas_tratativas_sel on public.crm_propostas_tratativas;
create policy crm_propostas_tratativas_sel on public.crm_propostas_tratativas for select to authenticated
  using (
    (select public.crm_metas_pode())
    or (origem = 'omie' and exists (
          select 1 from public.crm_propostas_omie o
          where o.numero_pedido = crm_propostas_tratativas.chave_proposta
            and o.vendedor_codigo = any ((select public.crm_meus_vendedores())::bigint[])))
    or (origem = 'hub' and exists (
          select 1 from public.propostas p
          where p.id::text = crm_propostas_tratativas.chave_proposta
            and p.vendedor_id = (select public.vp_meu_perfil_id())))
  );
drop policy if exists crm_propostas_tratativas_ins on public.crm_propostas_tratativas;
create policy crm_propostas_tratativas_ins on public.crm_propostas_tratativas for insert to authenticated
  with check (
    (select public.crm_metas_pode())
    or (origem = 'omie' and exists (
          select 1 from public.crm_propostas_omie o
          where o.numero_pedido = chave_proposta
            and o.vendedor_codigo = any ((select public.crm_meus_vendedores())::bigint[])))
    or (origem = 'hub' and exists (
          select 1 from public.propostas p
          where p.id::text = chave_proposta
            and p.vendedor_id = (select public.vp_meu_perfil_id())))
  );
drop policy if exists crm_propostas_tratativas_upd on public.crm_propostas_tratativas;
create policy crm_propostas_tratativas_upd on public.crm_propostas_tratativas for update to authenticated
  using (
    (select public.crm_metas_pode())
    or (origem = 'omie' and exists (
          select 1 from public.crm_propostas_omie o
          where o.numero_pedido = crm_propostas_tratativas.chave_proposta
            and o.vendedor_codigo = any ((select public.crm_meus_vendedores())::bigint[])))
    or (origem = 'hub' and exists (
          select 1 from public.propostas p
          where p.id::text = crm_propostas_tratativas.chave_proposta
            and p.vendedor_id = (select public.vp_meu_perfil_id())))
  )
  with check (
    (select public.crm_metas_pode())
    or (origem = 'omie' and exists (
          select 1 from public.crm_propostas_omie o
          where o.numero_pedido = chave_proposta
            and o.vendedor_codigo = any ((select public.crm_meus_vendedores())::bigint[])))
    or (origem = 'hub' and exists (
          select 1 from public.propostas p
          where p.id::text = chave_proposta
            and p.vendedor_id = (select public.vp_meu_perfil_id())))
  );

-- crm_propostas_historico: SELECT/INSERT com a mesma regra de pertencimento; NUNCA update/delete (imutável).
grant select, insert on public.crm_propostas_historico to authenticated;
drop policy if exists crm_propostas_historico_sel on public.crm_propostas_historico;
create policy crm_propostas_historico_sel on public.crm_propostas_historico for select to authenticated
  using (
    (select public.crm_metas_pode())
    or (origem = 'omie' and exists (
          select 1 from public.crm_propostas_omie o
          where o.numero_pedido = crm_propostas_historico.chave_proposta
            and o.vendedor_codigo = any ((select public.crm_meus_vendedores())::bigint[])))
    or (origem = 'hub' and exists (
          select 1 from public.propostas p
          where p.id::text = crm_propostas_historico.chave_proposta
            and p.vendedor_id = (select public.vp_meu_perfil_id())))
  );
drop policy if exists crm_propostas_historico_ins on public.crm_propostas_historico;
create policy crm_propostas_historico_ins on public.crm_propostas_historico for insert to authenticated
  with check (
    (select public.crm_metas_pode())
    or (origem = 'omie' and exists (
          select 1 from public.crm_propostas_omie o
          where o.numero_pedido = chave_proposta
            and o.vendedor_codigo = any ((select public.crm_meus_vendedores())::bigint[])))
    or (origem = 'hub' and exists (
          select 1 from public.propostas p
          where p.id::text = chave_proposta
            and p.vendedor_id = (select public.vp_meu_perfil_id())))
  );

-- crm_sla_config: SELECT para quem tem algum acesso ao CRM (gestão ou vendedor); UPDATE só gestão.
grant select, update on public.crm_sla_config to authenticated;
drop policy if exists crm_sla_config_sel on public.crm_sla_config;
create policy crm_sla_config_sel on public.crm_sla_config for select to authenticated
  using ((select public.crm_acesso()) is not null);
drop policy if exists crm_sla_config_upd on public.crm_sla_config;
create policy crm_sla_config_upd on public.crm_sla_config for update to authenticated
  using ((select public.crm_metas_pode())) with check ((select public.crm_metas_pode()));

notify pgrst, 'reload schema';
