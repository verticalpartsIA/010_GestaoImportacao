-- CRM › Análise (financeira): acesso só de quem está em analise_acessos. docs/modulos/02_crm.md, 2.5.12.
-- APLICADA em 29/12/2026 (UTC) com o "Confirmo" do Gelson (Art. 14).
-- Desfazer: drop function public.analise_pode(); drop table public.analise_acessos;

create table if not exists public.analise_acessos (
  email text primary key check (email = lower(email)),
  criado_em timestamptz not null default now()
);
-- Fechada: sem política nem privilégio para a chave pública ou usuário logado. Só o servidor lê e grava.
alter table public.analise_acessos enable row level security;
revoke all on table public.analise_acessos from anon, authenticated;

-- Toda tabela de dados da Análise usa esta função na política de leitura. Perfil Administrador NÃO passa sozinho.
create or replace function public.analise_pode() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.vp_usuario_ativo()
     and exists (select 1 from public.analise_acessos a where a.email = lower(public.vp_email()));
$$;
revoke all on function public.analise_pode() from public, anon;
grant execute on function public.analise_pode() to authenticated, service_role;

insert into public.analise_acessos (email) values
  ('gelson.simoes@verticalparts.com.br'),
  ('diego@verticalparts.com.br')
on conflict (email) do nothing;
