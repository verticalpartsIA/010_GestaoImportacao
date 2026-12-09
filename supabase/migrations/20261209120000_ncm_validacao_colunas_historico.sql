-- Gate de Validação de NCM — parte 1: colunas de status, histórico imutável e carga histórica.
-- Spec: docs/modulos/08_engenharia_produto.md PC-13 (T04 e T05). Aditiva; nada existente muda de significado.

-- 1) Status do NCM. A Ficha é a dona do NCM (ncm_recomendado); a Solicitação só espelha o status da ficha ligada.
alter table public.fichas_tecnicas
  add column if not exists ncm_status text not null default 'Pendente'
    check (ncm_status in ('Pendente','Validado','Revisao_Solicitada')),
  add column if not exists ncm_validado_por uuid references auth.users(id),
  add column if not exists ncm_data_validacao timestamptz,
  add column if not exists ncm_motivo_revisao text;

alter table public.solicitacoes_produto
  add column if not exists ncm_status text not null default 'Pendente'
    check (ncm_status in ('Pendente','Validado','Revisao_Solicitada')),
  add column if not exists ncm_validado_por uuid references auth.users(id),
  add column if not exists ncm_data_validacao timestamptz,
  add column if not exists ncm_motivo_revisao text;

-- 2) Histórico imutável (Arts. 26 e 27). Sem FK para a ficha: a exclusão física de ficha não pode apagar nem travar o histórico.
create table if not exists public.ncm_historico_eventos (
  id uuid primary key default gen_random_uuid(),
  ficha_id uuid,
  solicitacao_id bigint references public.solicitacoes_produto(id),
  tipo_evento text not null check (tipo_evento in
    ('proposto','validado','revisao_solicitada','corrigido','sla_lembrete','sla_atraso','sla_escalonado','carga_historica')),
  usuario_id uuid,
  detalhes jsonb not null default '{}'::jsonb,
  data_evento timestamptz not null default now(),
  check (ficha_id is not null or solicitacao_id is not null)
);
create index if not exists ncm_historico_ficha_idx on public.ncm_historico_eventos (ficha_id, data_evento);
create index if not exists ncm_historico_sol_idx on public.ncm_historico_eventos (solicitacao_id, data_evento);

alter table public.ncm_historico_eventos enable row level security;
revoke all on public.ncm_historico_eventos from anon, authenticated;
grant select on public.ncm_historico_eventos to authenticated;
grant all on public.ncm_historico_eventos to service_role;
drop policy if exists nhe_sel on public.ncm_historico_eventos;
create policy nhe_sel on public.ncm_historico_eventos for select to authenticated
  using ((select public.vp_usuario_ativo()));

-- 3) Carga histórica (decisão do Gelson, 09/12/2026): ficha já publicada no Omie nasce Validada, sem validador.
--    Roda antes dos gatilhos de proteção (criados na parte 2).
insert into public.ncm_historico_eventos (ficha_id, tipo_evento, detalhes)
select f.id, 'carga_historica',
       jsonb_build_object('origem','publicada no Omie antes do Gate de NCM','omie_publicado_em',f.omie_publicado_em,'ncm',f.ncm_recomendado)
  from public.fichas_tecnicas f
 where f.omie_publicado_em is not null and f.ncm_status = 'Pendente';

update public.fichas_tecnicas
   set ncm_status = 'Validado', ncm_data_validacao = omie_publicado_em
 where omie_publicado_em is not null and ncm_status = 'Pendente';

update public.solicitacoes_produto s
   set ncm_status = 'Validado', ncm_data_validacao = f.ncm_data_validacao
  from public.fichas_tecnicas f
 where f.id = s.ficha_tecnica_id and f.ncm_status = 'Validado' and s.ncm_status = 'Pendente';

notify pgrst, 'reload schema';
