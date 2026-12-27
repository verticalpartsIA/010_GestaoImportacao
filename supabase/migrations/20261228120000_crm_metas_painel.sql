-- CRM › Metas (/crm/crm-automacao) — docs/modulos/02_crm.md, seção 2.7.
-- Revisões das metas (imutáveis), fechamento de mês, indicadores lançados à mão e rampa do vendedor novo.
-- Tudo nasce FECHADO (Art. 26): leitura e escrita só para a gestão (crm_metas_pode()).
-- NÃO APLICAR sem o "Confirmo" do Gelson (Art. 14). A tela funciona sem estas tabelas: mostra "não apurado"
-- e grava as metas como antes (sem motivo nem histórico) até a migration ser aplicada.

-- 1) Revisões (antes, depois, motivo, quem, quando). Só o gatilho grava; ninguém altera nem apaga.
create table if not exists public.crm_metas_revisoes (
  id bigserial primary key,
  ano integer not null,
  mes integer not null check (mes between 1 and 12),
  tipo text not null,
  chave text not null default '',
  antes numeric(14,2),
  depois numeric(14,2),
  motivo text,
  por text not null default lower(coalesce(public.vp_email(), '')),
  em timestamptz not null default now()
);
create index if not exists crm_metas_revisoes_ano_mes on public.crm_metas_revisoes (ano, mes);
alter table public.crm_metas_revisoes enable row level security;
revoke all on public.crm_metas_revisoes from anon, authenticated;
grant select on public.crm_metas_revisoes to authenticated;
grant all on public.crm_metas_revisoes to service_role;
drop policy if exists crm_metas_revisoes_sel on public.crm_metas_revisoes;
create policy crm_metas_revisoes_sel on public.crm_metas_revisoes for select to authenticated
  using ((select public.crm_metas_pode()));

-- 2) Mês fechado: as metas desse mês não mudam mais (nem pela tela nem direto no banco).
create table if not exists public.crm_metas_fechamento (
  ano integer not null,
  mes integer not null check (mes between 1 and 12),
  fechado_em timestamptz not null default now(),
  fechado_por text not null default lower(coalesce(public.vp_email(), '')),
  primary key (ano, mes)
);
alter table public.crm_metas_fechamento enable row level security;
revoke all on public.crm_metas_fechamento from anon, authenticated;
grant select, insert on public.crm_metas_fechamento to authenticated;
grant all on public.crm_metas_fechamento to service_role;
drop policy if exists crm_metas_fechamento_sel on public.crm_metas_fechamento;
create policy crm_metas_fechamento_sel on public.crm_metas_fechamento for select to authenticated
  using ((select public.crm_metas_pode()));
drop policy if exists crm_metas_fechamento_ins on public.crm_metas_fechamento;
create policy crm_metas_fechamento_ins on public.crm_metas_fechamento for insert to authenticated
  with check ((select public.crm_metas_pode()));

-- 3) Indicadores lançados à mão (margem bruta de peças, devoluções reais, inadimplência de terceiros,
--    margem de contribuição, lucro líquido, despesas fixas, refaturamentos, clientes novos).
create table if not exists public.crm_indicadores_mensais (
  ano integer not null,
  mes integer not null check (mes between 1 and 12),
  indicador text not null check (indicador in ('margem_pecas', 'devolucoes', 'inadimplencia', 'margem_contribuicao',
    'lucro_liquido', 'despesas_fixas', 'refaturamentos', 'clientes_novos')),
  alvo numeric(14,2),
  realizado numeric(14,2),
  fonte text,
  data_dado date,
  atualizado_por text default lower(coalesce(public.vp_email(), '')),
  atualizado_em timestamptz not null default now(),
  primary key (ano, mes, indicador)
);
alter table public.crm_indicadores_mensais enable row level security;
revoke all on public.crm_indicadores_mensais from anon, authenticated;
grant select, insert, update on public.crm_indicadores_mensais to authenticated;
grant all on public.crm_indicadores_mensais to service_role;
drop policy if exists crm_indicadores_mensais_sel on public.crm_indicadores_mensais;
create policy crm_indicadores_mensais_sel on public.crm_indicadores_mensais for select to authenticated
  using ((select public.crm_metas_pode()));
drop policy if exists crm_indicadores_mensais_ins on public.crm_indicadores_mensais;
create policy crm_indicadores_mensais_ins on public.crm_indicadores_mensais for insert to authenticated
  with check ((select public.crm_metas_pode()));
drop policy if exists crm_indicadores_mensais_upd on public.crm_indicadores_mensais;
create policy crm_indicadores_mensais_upd on public.crm_indicadores_mensais for update to authenticated
  using ((select public.crm_metas_pode())) with check ((select public.crm_metas_pode()));

-- 4) Rampa do vendedor novo: data de início (digitada) e % da meta cheia por trimestre de casa.
create table if not exists public.crm_metas_rampa (
  vendedor_codigo bigint primary key,
  inicio date,
  pct_t1 numeric(5,2) not null default 30 check (pct_t1 between 0 and 100),
  pct_t2 numeric(5,2) not null default 50 check (pct_t2 between 0 and 100),
  pct_t3 numeric(5,2) not null default 75 check (pct_t3 between 0 and 100),
  pct_t4 numeric(5,2) not null default 100 check (pct_t4 between 0 and 100),
  atualizado_por text default lower(coalesce(public.vp_email(), '')),
  atualizado_em timestamptz not null default now()
);
alter table public.crm_metas_rampa enable row level security;
revoke all on public.crm_metas_rampa from anon, authenticated;
grant select, insert, update on public.crm_metas_rampa to authenticated;
grant all on public.crm_metas_rampa to service_role;
drop policy if exists crm_metas_rampa_sel on public.crm_metas_rampa;
create policy crm_metas_rampa_sel on public.crm_metas_rampa for select to authenticated
  using ((select public.crm_metas_pode()));
drop policy if exists crm_metas_rampa_ins on public.crm_metas_rampa;
create policy crm_metas_rampa_ins on public.crm_metas_rampa for insert to authenticated
  with check ((select public.crm_metas_pode()));
drop policy if exists crm_metas_rampa_upd on public.crm_metas_rampa;
create policy crm_metas_rampa_upd on public.crm_metas_rampa for update to authenticated
  using ((select public.crm_metas_pode())) with check ((select public.crm_metas_pode()));

-- 5) Gatilho em crm_metas: recusa mês fechado e grava a revisão (o motivo vem de crm_metas_salvar).
create or replace function public.crm_metas_guarda() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_antes numeric(14,2);
begin
  if exists (select 1 from public.crm_metas_fechamento f where f.ano = new.ano and f.mes = new.mes) then
    raise exception 'Mês fechado: as metas de %/% não podem mais ser alteradas.', lpad(new.mes::text, 2, '0'), new.ano
      using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' then
    v_antes := old.valor;
    if old.valor is not distinct from new.valor then return new; end if;
  end if;
  insert into public.crm_metas_revisoes (ano, mes, tipo, chave, antes, depois, motivo)
  values (new.ano, new.mes, new.tipo, new.chave, v_antes, new.valor, nullif(current_setting('vp.crm_motivo', true), ''));
  return new;
end $$;
revoke all on function public.crm_metas_guarda() from public, anon, authenticated;
drop trigger if exists trg_crm_metas_guarda on public.crm_metas;
create trigger trg_crm_metas_guarda before insert or update on public.crm_metas
  for each row execute function public.crm_metas_guarda();

-- Indicadores: alvo de mês fechado não muda (o realizado pode chegar depois); toda mudança vira revisão.
create or replace function public.crm_indicadores_guarda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.crm_metas_fechamento f where f.ano = new.ano and f.mes = new.mes)
     and (tg_op = 'INSERT' and new.alvo is not null or tg_op = 'UPDATE' and old.alvo is distinct from new.alvo) then
    raise exception 'Mês fechado: o alvo de %/% não pode mais ser alterado.', lpad(new.mes::text, 2, '0'), new.ano
      using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' or old.alvo is distinct from new.alvo then
    insert into public.crm_metas_revisoes (ano, mes, tipo, chave, antes, depois, motivo)
    values (new.ano, new.mes, 'indicador', new.indicador || ':alvo', case when tg_op = 'UPDATE' then old.alvo end, new.alvo,
            nullif(current_setting('vp.crm_motivo', true), ''));
  end if;
  if tg_op = 'INSERT' or old.realizado is distinct from new.realizado then
    insert into public.crm_metas_revisoes (ano, mes, tipo, chave, antes, depois, motivo)
    values (new.ano, new.mes, 'indicador', new.indicador || ':realizado', case when tg_op = 'UPDATE' then old.realizado end,
            new.realizado, nullif(current_setting('vp.crm_motivo', true), ''));
  end if;
  new.atualizado_em := now();
  new.atualizado_por := lower(coalesce(public.vp_email(), ''));
  return new;
end $$;
revoke all on function public.crm_indicadores_guarda() from public, anon, authenticated;
drop trigger if exists trg_crm_indicadores_guarda on public.crm_indicadores_mensais;
create trigger trg_crm_indicadores_guarda before insert or update on public.crm_indicadores_mensais
  for each row execute function public.crm_indicadores_guarda();

-- 6) Salvar metas com motivo (obrigatório). Roda com a permissão de quem chama: a RLS de crm_metas vale.
create or replace function public.crm_metas_salvar(p_linhas jsonb, p_motivo text) returns integer
language plpgsql security invoker set search_path = public as $$
declare
  l jsonb;
  n integer := 0;
begin
  if not public.crm_metas_pode() then raise exception 'Sem permissão para alterar metas.' using errcode = '42501'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Informe o motivo da alteração (pelo menos 5 letras).'; end if;
  perform set_config('vp.crm_motivo', trim(p_motivo), true);
  for l in select * from jsonb_array_elements(coalesce(p_linhas, '[]'::jsonb)) loop
    insert into public.crm_metas (ano, mes, tipo, chave, valor, atualizado_por, atualizado_em)
    values ((l->>'ano')::int, (l->>'mes')::int, l->>'tipo', coalesce(l->>'chave', ''), (l->>'valor')::numeric,
            lower(coalesce(public.vp_email(), '')), now())
    on conflict (ano, mes, tipo, chave) do update
      set valor = excluded.valor, atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.crm_metas_salvar(jsonb, text) from public, anon;
grant execute on function public.crm_metas_salvar(jsonb, text) to authenticated;

-- Indicador manual com motivo.
create or replace function public.crm_indicador_salvar(p_ano int, p_mes int, p_indicador text, p_alvo numeric,
  p_realizado numeric, p_fonte text, p_data_dado date, p_motivo text) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not public.crm_metas_pode() then raise exception 'Sem permissão para lançar indicadores.' using errcode = '42501'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Informe o motivo do lançamento (pelo menos 5 letras).'; end if;
  if p_realizado is not null and (p_fonte is null or length(trim(p_fonte)) = 0 or p_data_dado is null) then
    raise exception 'Realizado lançado à mão exige a fonte e a data do dado.';
  end if;
  perform set_config('vp.crm_motivo', trim(p_motivo), true);
  insert into public.crm_indicadores_mensais (ano, mes, indicador, alvo, realizado, fonte, data_dado)
  values (p_ano, p_mes, p_indicador, p_alvo, p_realizado, nullif(trim(coalesce(p_fonte, '')), ''), p_data_dado)
  on conflict (ano, mes, indicador) do update
    set alvo = excluded.alvo, realizado = excluded.realizado, fonte = excluded.fonte, data_dado = excluded.data_dado;
end $$;
revoke all on function public.crm_indicador_salvar(int, int, text, numeric, numeric, text, date, text) from public, anon;
grant execute on function public.crm_indicador_salvar(int, int, text, numeric, numeric, text, date, text) to authenticated;
