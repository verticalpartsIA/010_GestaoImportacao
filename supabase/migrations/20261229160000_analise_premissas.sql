-- CRM › Análise › Premissas: alíquotas e percentuais editáveis. docs/modulos/02_crm.md, 2.5.12.
-- Aplicada em 31/12/2026 com "Confirmo" do Gelson (Art. 14).
-- Desfazer: drop table public.analise_premissas;
create table if not exists public.analise_premissas (
  chave text primary key,
  valor numeric check (valor is null or valor >= 0),   -- nulo = usar o padrão do código
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
alter table public.analise_premissas enable row level security;
revoke all on table public.analise_premissas from anon, authenticated;
grant select, insert, update on table public.analise_premissas to authenticated;
drop policy if exists analise_premissas_sel on public.analise_premissas;
create policy analise_premissas_sel on public.analise_premissas for select to authenticated using ((select public.analise_pode()));
drop policy if exists analise_premissas_ins on public.analise_premissas;
create policy analise_premissas_ins on public.analise_premissas for insert to authenticated with check ((select public.analise_pode()));
drop policy if exists analise_premissas_upd on public.analise_premissas;
create policy analise_premissas_upd on public.analise_premissas for update to authenticated using ((select public.analise_pode())) with check ((select public.analise_pode()));
