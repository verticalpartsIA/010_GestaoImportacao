-- Embarques Aéreo (7.12) — dois achados da revisão do PR #1495 (Codex, 03/12/2026), ambos conferidos:
--  1) a tabela guarda valores em R$ e NÃO estava na guarda de valores (vp_valores_regra / vp_valores_guarda),
--     ao contrário de embarques_importacao. Passa a seguir a MESMA regra e a MESMA etiqueta do marítimo
--     ('embarques-importacao.valores_embarque'), então quem pode gravar valores lá pode aqui.
--  2) pi_ids (uuid[]) não tem integridade: PIStore.excluir apaga a P.I. fisicamente e deixaria um id solto.
--     Troca por tabela de ligação com chave estrangeira ON DELETE RESTRICT: a P.I. vinculada não pode ser
--     apagada, e pi_importacao NÃO é alterada.
-- A tabela embarques_aereos está VAZIA (conferido em 03/12/2026), então a troca não perde dado.
-- NÃO APLICAR sem o "Confirmo" do Gelson sobre este texto (Art. 14).

-- 2) tabela de ligação
create table if not exists public.embarques_aereos_pi (
  embarque_id uuid not null references public.embarques_aereos(id) on delete cascade,
  pi_id       uuid not null references public.pi_importacao(id)   on delete restrict,
  created_at  timestamptz not null default now(),
  created_by  text default public.vp_email(),
  primary key (embarque_id, pi_id)
);
create index if not exists embarques_aereos_pi_pi_idx on public.embarques_aereos_pi (pi_id);

alter table public.embarques_aereos_pi enable row level security;
revoke all on public.embarques_aereos_pi from anon, authenticated;
grant select, insert, delete on public.embarques_aereos_pi to authenticated;   -- desvincular = apagar a ligação
grant all on public.embarques_aereos_pi to service_role;

drop policy if exists embarques_aereos_pi_sel on public.embarques_aereos_pi;
create policy embarques_aereos_pi_sel on public.embarques_aereos_pi for select to authenticated
  using ((select public.vp_usuario_ativo()));
drop policy if exists embarques_aereos_pi_ins on public.embarques_aereos_pi;
create policy embarques_aereos_pi_ins on public.embarques_aereos_pi for insert to authenticated
  with check ((select public.vp_usuario_ativo()));
drop policy if exists embarques_aereos_pi_del on public.embarques_aereos_pi;
create policy embarques_aereos_pi_del on public.embarques_aereos_pi for delete to authenticated
  using ((select public.vp_usuario_ativo()));

drop index if exists public.embarques_aereos_pi_ids_idx;
alter table public.embarques_aereos drop column if exists pi_ids;

comment on table public.embarques_aereos_pi is 'P.I. vinculadas a cada embarque aéreo. FK RESTRICT: P.I. vinculada não pode ser apagada. Doc: 07_suprimentos_importacao.md 7.12.';

-- 1) guarda de valores, igual ao marítimo
insert into public.vp_valores_regra (tabela, modo, etiquetas)
  values ('embarques_aereos', 'mista', array['embarques-importacao.valores_embarque'])
  on conflict (tabela) do update set modo = excluded.modo, etiquetas = excluded.etiquetas;

create or replace trigger vp_valores_guarda before insert or update or delete on public.embarques_aereos
  for each row execute function public.vp_valores_guarda();
