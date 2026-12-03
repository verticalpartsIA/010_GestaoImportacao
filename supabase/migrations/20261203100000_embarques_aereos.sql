-- Embarques Aéreo (módulo 7, tela 7.12) — tabela PRÓPRIA, independente de embarques_importacao.
-- Decisão do Gelson (03/12/2026): não tocar no marítimo. Nenhuma tabela/coluna existente é alterada.
-- Nasce FECHADA (Art. 26): sem política para anon; mesma alçada do módulo 'embarques-importacao'
-- (ver / criar / editar / excluir). Exclusão é soft (Art. 27): excluido_em/excluido_por, sem DELETE.
-- NÃO APLICAR sem o "Confirmo" do Gelson sobre este texto (Art. 14).

create table if not exists public.embarques_aereos (
  id                    uuid primary key default gen_random_uuid(),
  nome                  text not null,
  regime                text not null check (regime in ('formal', 'courier')),
  status_etapa          text not null default 'Pagamento'
                        check (status_etapa in ('Pagamento','Produção','Embarque','Desembaraço','Entrega','Concluído')),
  numero_cotacao        integer,                                   -- só equipamento (PC-3); varejo fica nulo
  pi_ids                uuid[] not null default '{}',              -- P.I. vinculadas (pi_importacao.id); a P.I. não é alterada

  -- Frete (a cotação vencedora preenche os 4 campos únicos ao salvar, como no marítimo)
  cotacoes_frete        jsonb not null default '[]'::jsonb,        -- [{id, fornecedor_id, transportadora, valor, moeda, prazo_dias, data_cotacao, observacao, anexos[], vencedor}]
  transportadora        text,
  transportadora_id     uuid references public.fornecedores(id) on delete restrict,
  valor_frete           numeric(14,2),
  moeda_frete           text default 'USD' check (moeda_frete in ('USD','BRL','EUR')),
  transit_time_dias     integer check (transit_time_dias is null or transit_time_dias >= 0),

  -- Embarque (AWB = identificador e rastreio, equivalente ao BL)
  awb                   text,
  companhia_aerea       text,
  numero_voo            text,
  aeroporto_origem      text check (aeroporto_origem  is null or aeroporto_origem  ~ '^[A-Z]{3}$'),
  aeroporto_destino     text check (aeroporto_destino is null or aeroporto_destino ~ '^[A-Z]{3}$'),
  data_carregamento     date,
  etd_original          date,
  etd_atual             date,
  eta_original          date,
  eta_atual             date,
  historico_etd         jsonb not null default '[]'::jsonb,        -- mesmo formato de RolagensCalc
  historico_eta         jsonb not null default '[]'::jsonb,
  presenca_carga        date,                                      -- chegada REAL (regra do Gelson, 7.5.8)
  peso_bruto_kg         numeric(12,3) check (peso_bruto_kg is null or peso_bruto_kg >= 0),
  volume_m3             numeric(12,4) check (volume_m3     is null or volume_m3     >= 0),
  volumes               integer       check (volumes       is null or volumes       >= 0),

  -- Aduaneiro
  ref_despachante       text,
  duimp                 text,
  data_registro_duimp   date,
  canal_parametrizacao  text check (canal_parametrizacao is null or canal_parametrizacao in ('Verde','Amarelo','Vermelho','Cinza')),
  custos_estimativa_rs  numeric(14,2),
  tributos_ii_rs        numeric(14,2),                             -- courier: valor INFORMADO (o sistema não calcula alíquota na v1)
  tributos_icms_rs      numeric(14,2),
  status_conferencia    text,
  data_conferencia      date,
  motivo_exigencia      text,

  -- Faturamento
  empresa_desembaraco_id uuid references public.fornecedores(id) on delete restrict,
  valor_faturamento_rs  numeric(14,2),
  valor_numerario_rs    numeric(14,2),
  notas_fiscais         jsonb not null default '[]'::jsonb,
  obs_financeiras       text,

  -- Entrega
  data_limite_entrega   date,
  local_entrega         text,
  data_entrega          date,
  observacoes           text,

  arquivado             boolean not null default false,
  excluido_em           timestamptz,
  excluido_por          text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            text default (select public.vp_email())
);

create index if not exists embarques_aereos_pi_ids_idx on public.embarques_aereos using gin (pi_ids);
create index if not exists embarques_aereos_cotacao_idx on public.embarques_aereos (numero_cotacao) where numero_cotacao is not null;
create index if not exists embarques_aereos_ativos_idx on public.embarques_aereos (created_at desc) where excluido_em is null;

alter table public.embarques_aereos enable row level security;
revoke all on public.embarques_aereos from anon, authenticated;
grant select, insert, update on public.embarques_aereos to authenticated;   -- sem DELETE (soft-delete)
grant all on public.embarques_aereos to service_role;

drop policy if exists embarques_aereos_sel on public.embarques_aereos;
create policy embarques_aereos_sel on public.embarques_aereos for select to authenticated
  using ((select public.vp_usuario_ativo()) and (select public.vp_tem_capacidade('embarques-importacao', 'ver')));

drop policy if exists embarques_aereos_ins on public.embarques_aereos;
create policy embarques_aereos_ins on public.embarques_aereos for insert to authenticated
  with check ((select public.vp_usuario_ativo()) and (select public.vp_tem_capacidade('embarques-importacao', 'criar')));

drop policy if exists embarques_aereos_upd on public.embarques_aereos;
create policy embarques_aereos_upd on public.embarques_aereos for update to authenticated
  using ((select public.vp_usuario_ativo()) and (select public.vp_tem_capacidade('embarques-importacao', 'editar')))
  with check ((select public.vp_usuario_ativo()) and (select public.vp_tem_capacidade('embarques-importacao', 'editar')));

-- Guarda: marcar como excluído exige a alçada 'excluir'; id e created_at nunca mudam.
create or replace function public.embarques_aereos_guarda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.id := old.id;
  new.created_at := old.created_at;
  new.updated_at := now();
  if new.excluido_em is distinct from old.excluido_em
     and not (select public.vp_tem_capacidade('embarques-importacao', 'excluir')) then
    raise exception 'Sem alçada para excluir embarque aéreo' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.embarques_aereos_guarda() from public, anon, authenticated;

drop trigger if exists trg_embarques_aereos_guarda on public.embarques_aereos;
create trigger trg_embarques_aereos_guarda before update on public.embarques_aereos
  for each row execute function public.embarques_aereos_guarda();

comment on table public.embarques_aereos is 'Embarques de importação AÉREA (formal ou courier). Tabela própria: o marítimo (embarques_importacao) não é tocado. Doc: docs/modulos/07_suprimentos_importacao.md 7.12.';
