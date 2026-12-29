-- CRM › Análise › DRE: valores por CFOP em cada nota e títulos por emissão. docs/modulos/02_crm.md, 2.5.12.
-- NÃO APLICADA: exige "Confirmo" do Gelson (Art. 14).
-- Desfazer: drop table public.analise_titulos; alter table public.analise_notas drop column por_cfop;
alter table public.analise_notas add column if not exists por_cfop jsonb not null default '[]';

create table if not exists public.analise_titulos (
  codigo bigint not null,
  tipo text not null check (tipo in ('P','R')),
  categoria text not null,
  emissao date not null,
  valor numeric(16,2) not null,
  com_nota boolean not null default false,
  execucao bigint not null,      -- leitura que trouxe a linha; o que não volta é apagado
  primary key (codigo, tipo, categoria)
);
create index if not exists analise_titulos_emissao on public.analise_titulos (emissao);
alter table public.analise_titulos enable row level security;
revoke all on table public.analise_titulos from anon, authenticated;
grant select on table public.analise_titulos to authenticated;
drop policy if exists analise_titulos_sel on public.analise_titulos;
create policy analise_titulos_sel on public.analise_titulos for select to authenticated using ((select public.analise_pode()));
