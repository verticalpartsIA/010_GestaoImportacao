-- Perguntas por item aos fornecedores (mapa comparativo das Cotações de Varejo). Spec: docs/modulos/07_suprimentos_importacao.md 7.10.
-- Uma linha = uma pergunta sobre UM item a UM fornecedor (convite). Quem pergunta (criado_por) é quem recebe o aviso da resposta.
-- SEM chave estrangeira de propósito (como iv_cotacao_tratativas): se o fornecedor ou o item saírem do lote, o histórico fica.
-- Histórico imutável: sem DELETE; o texto e o autor não mudam depois de gravados (trava abaixo). Nasce FECHADA (Art. 26).
create table if not exists public.iv_cotacao_perguntas (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null,
  item_id uuid not null,
  convite_id uuid not null,
  lote_numero text,
  item_codigo text,
  fornecedor_nome text,
  texto text not null check (length(btrim(texto)) >= 3),
  anexos jsonb not null default '[]'::jsonb,
  criado_por text not null,
  enviado_em timestamptz not null default now(),
  respondido_em timestamptz,
  preco_na_pergunta numeric,   -- preço do fornecedor para o item quando a pergunta saiu (base para marcar 'divergente')
  resposta_preco numeric,
  resposta_email_id uuid,      -- e-mail do Inbox que respondeu (sem FK: o Inbox é área blindada)
  divergente boolean not null default false,
  resolvido_em timestamptz,
  resolvido_por text
);

create index if not exists iv_cotacao_perguntas_convite_idx on public.iv_cotacao_perguntas (convite_id, enviado_em);
create index if not exists iv_cotacao_perguntas_item_idx on public.iv_cotacao_perguntas (lote_id, item_id);
create index if not exists iv_cotacao_perguntas_abertas_idx on public.iv_cotacao_perguntas (lote_id) where resolvido_em is null;

alter table public.iv_cotacao_perguntas enable row level security;

drop policy if exists vp_int_sel on public.iv_cotacao_perguntas;
drop policy if exists vp_int_ins on public.iv_cotacao_perguntas;
drop policy if exists vp_int_upd on public.iv_cotacao_perguntas;
create policy vp_int_sel on public.iv_cotacao_perguntas for select to authenticated using ((select vp_usuario_ativo()));
create policy vp_int_ins on public.iv_cotacao_perguntas for insert to authenticated with check ((select vp_usuario_ativo()));
create policy vp_int_upd on public.iv_cotacao_perguntas for update to authenticated using ((select vp_usuario_ativo())) with check ((select vp_usuario_ativo()));

-- Só os campos de andamento podem mudar; o resto é histórico.
create or replace function public.iv_cotacao_perguntas_guarda() returns trigger
language plpgsql as $$
begin
  if new.id is distinct from old.id or new.lote_id is distinct from old.lote_id or new.item_id is distinct from old.item_id
     or new.convite_id is distinct from old.convite_id or new.texto is distinct from old.texto
     or new.criado_por is distinct from old.criado_por or new.enviado_em is distinct from old.enviado_em
     or new.anexos is distinct from old.anexos or new.preco_na_pergunta is distinct from old.preco_na_pergunta then
    raise exception 'iv_cotacao_perguntas: texto, autor e itens da pergunta não podem ser alterados';
  end if;
  return new;
end $$;

drop trigger if exists trg_iv_cotacao_perguntas_guarda on public.iv_cotacao_perguntas;
create trigger trg_iv_cotacao_perguntas_guarda before update on public.iv_cotacao_perguntas
  for each row execute function public.iv_cotacao_perguntas_guarda();

-- O Supabase concede tudo por padrão a tabela nova e 'grant' só soma: tira tudo de anon E de authenticated antes de dar o mínimo (sem DELETE/TRUNCATE).
revoke all on public.iv_cotacao_perguntas from anon, authenticated;
grant select, insert, update on public.iv_cotacao_perguntas to authenticated;
grant all on public.iv_cotacao_perguntas to service_role;
