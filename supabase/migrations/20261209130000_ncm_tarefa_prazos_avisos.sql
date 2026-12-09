-- Gate de Validação de NCM — parte 3: tarefa na Central de Decisões, prazos (dias 2, 3 e 5) e avisos (T14, T15, T16, T17).
-- Tudo no banco: não depende de ninguém estar com o sistema aberto. Spec: docs/modulos/08_engenharia_produto.md PC-13.
-- Os avisos de WhatsApp (linhas em `alertas`) só são gravados com ncm_config.avisos_whatsapp = 'on' (nasce 'off'):
-- liga-se quando a sessão da VPS confirmar que o gi-avisos já não agrupa os alerta_id `ncm-*`.

-- 1) Configuração mínima do Gate (fechada; só funções e service_role).
create table if not exists public.ncm_config (chave text primary key, valor text not null);
alter table public.ncm_config enable row level security;
revoke all on public.ncm_config from anon, authenticated;
grant all on public.ncm_config to service_role;
insert into public.ncm_config (chave, valor) values ('avisos_whatsapp', 'off') on conflict (chave) do nothing;

-- 2) Auxiliares.
-- O gi-avisos descarta em silêncio o aviso com "teste", "playwright", "claude" ou "excluir" (em qualquer parte).
create or replace function public.ncm_san(p text) returns text language sql immutable as $$
  select regexp_replace(coalesce(p, ''), '(teste|playwright|claude|excluir)', '[…]', 'gi')
$$;

create or replace function public.ncm_validadores() returns text[] language sql immutable as $$
  select array['andreia.oliveira@verticalparts.com.br','beatriz@verticalparts.com.br','bianca@verticalparts.com.br']
$$;
-- Quem recebe os avisos da Importação (decisão do Gelson, 09/12/2026): Andreia e Beatriz.
create or replace function public.ncm_avisados() returns text[] language sql immutable as $$
  select array['andreia.oliveira@verticalparts.com.br','beatriz@verticalparts.com.br']
$$;
create or replace function public.ncm_engenharia() returns text[] language sql immutable as $$
  select array['gelson.simoes@verticalparts.com.br','alexandre@verticalparts.com.br','vinicius.leite@verticalparts.com.br','automacao@verticalparts.com.br']
$$;

-- Aviso por WhatsApp = linha em `alertas` (o gi-avisos entrega). Id começa por `ncm-<tipo>-`.
create or replace function public.ncm_avisar(p_tipo text, p_chave text, p_dest text[], p_titulo text, p_sub text, p_rota text,
                                              p_level text default 'info', p_excluir text default null)
returns int language plpgsql security definer set search_path = public as $$
declare e text; n int := 0;
begin
  if coalesce((select valor from public.ncm_config where chave = 'avisos_whatsapp'), 'off') <> 'on' then return 0; end if;
  foreach e in array coalesce(p_dest, '{}') loop
    if lower(e) = lower(coalesce(p_excluir, '')) then continue; end if;
    insert into public.alertas (id, level, title, sub, module, resolved, destinatario_email, rota)
    values ('ncm-' || p_tipo || '-' || p_chave || '-' || split_part(lower(e), '@', 1), p_level, left(public.ncm_san(p_titulo), 120),
            left(public.ncm_san(p_sub), 330), 'Engenharia', false, lower(e), p_rota)
    on conflict (id) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
exception when others then
  raise warning '[ncm_avisar] %', sqlerrm; return 0;
end $$;

-- Autor da ficha: solicitante da solicitação ligada, senão quem criou a ficha; sem ninguém, a Engenharia.
create or replace function public.ncm_autor(p_ficha uuid) returns text[] language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  select nullif(lower(s.solicitante_email), '') into v from public.solicitacoes_produto s where s.ficha_tecnica_id = p_ficha and s.excluido_em is null limit 1;
  if v is null then
    select lower(u.email) into v from public.fichas_tecnicas f join auth.users u on u.id = f.criado_por where f.id = p_ficha;
  end if;
  return case when v is null then public.ncm_engenharia() else array[v] end;
end $$;

-- 3) Tarefa (decisão da Central) — um registro `decisoes_gerenciais` por pendência. Aprovar/Reprovar só acontece por ncm_decidir.
create or replace function public.ncm_tarefa_fechar(p_ficha uuid, p_status text, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('vp.ncm_decidir', '1', true);
  update public.decisoes_gerenciais
     set status = p_status, decidido_por = lower(coalesce(public.vp_email(), 'sistema')), decidido_em = now(), motivo = left(p_motivo, 500), atualizado_em = now()
   where tipo in ('validacao_ncm', 'revisao_ncm') and referencia_tabela = 'fichas_tecnicas' and referencia_id = p_ficha::text and status = 'pendente';
  perform set_config('vp.ncm_decidir', '', true);
end $$;

create or replace function public.ncm_tarefa_abrir(p_ficha uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare f public.fichas_tecnicas%rowtype; v_id uuid; v_prazo date; v_sol bigint;
begin
  select * into f from public.fichas_tecnicas where id = p_ficha;
  if not found or coalesce(btrim(f.ncm_recomendado), '') = '' then return null; end if;
  select id into v_id from public.decisoes_gerenciais
   where tipo = 'validacao_ncm' and referencia_tabela = 'fichas_tecnicas' and referencia_id = p_ficha::text and status = 'pendente' limit 1;
  if v_id is not null then
    update public.decisoes_gerenciais set contexto = contexto || jsonb_build_object('ncm', f.ncm_recomendado,
      'titulo', coalesce(f.nome_produto, f.codigo_produto, 'Produto') || ' — NCM ' || f.ncm_recomendado), atualizado_em = now() where id = v_id;
    return v_id;
  end if;
  v_prazo := public.somar_dias_uteis(current_date, 2);
  select s.id into v_sol from public.solicitacoes_produto s where s.ficha_tecnica_id = p_ficha and s.excluido_em is null limit 1;
  insert into public.decisoes_gerenciais (tipo, papel_requerido, referencia_tabela, referencia_id, status, aprovadores_esperados, aprovador_esperado_email, contexto, solicitado_por)
  values ('validacao_ncm', 'importacao_ncm', 'fichas_tecnicas', p_ficha::text, 'pendente', public.ncm_validadores(), (public.ncm_validadores())[1],
          jsonb_build_object('titulo', coalesce(f.nome_produto, f.codigo_produto, 'Produto') || ' — NCM ' || f.ncm_recomendado,
                             'ncm', f.ncm_recomendado, 'codigo_produto', f.codigo_produto, 'nome_produto', f.nome_produto, 'prazo_em', v_prazo,
                             'sla_dias_uteis', 2, 'link', '/engenharia/ficha-tecnica/' || p_ficha::text, 'solicitacao_id', v_sol),
          nullif(lower(coalesce(public.vp_email(), '')), ''))
  returning id into v_id;
  insert into public.ncm_historico_eventos (ficha_id, solicitacao_id, tipo_evento, usuario_id, detalhes)
  values (p_ficha, v_sol, 'proposto', auth.uid(), jsonb_build_object('ncm', f.ncm_recomendado, 'tarefa_id', v_id, 'prazo_em', v_prazo));
  perform public.ncm_avisar('proposto', v_id::text, public.ncm_avisados(),
    '🟡 NCM a validar: ' || coalesce(f.nome_produto, f.codigo_produto, 'produto'),
    'NCM ' || f.ncm_recomendado || ' · ' || coalesce(f.codigo_produto, 'sem código') || ' · valide até ' || to_char(v_prazo, 'DD/MM'),
    '/engenharia/ficha-tecnica/' || p_ficha::text, 'info', public.vp_email());
  return v_id;
end $$;

-- 4) Proteção: a tarefa só é concluída por ncm_decidir (ou cancelada). Aprovar/Reprovar direto na Central seria validar sem validar.
create or replace function public.ncm_guarda_tarefa() returns trigger language plpgsql as $$
begin
  if new.tipo in ('validacao_ncm', 'revisao_ncm') and old.status = 'pendente' and new.status in ('aprovada', 'reprovada')
     and coalesce(current_setting('vp.ncm_decidir', true), '') <> '1' then
    raise exception 'Esta tarefa de NCM se conclui na Ficha Técnica (Validar NCM / Solicitar revisão), não pela Central.';
  end if;
  return new;
end $$;
drop trigger if exists trg_ncm_guarda_tarefa on public.decisoes_gerenciais;
create trigger trg_ncm_guarda_tarefa before update on public.decisoes_gerenciais for each row execute function public.ncm_guarda_tarefa();

-- 5) Depois de salvar a ficha: NCM novo ou alterado abre a tarefa; NCM apagado cancela. (Status e "corrigido" já saem do gatilho BEFORE.)
create or replace function public.ncm_apos_ficha() returns trigger language plpgsql security definer set search_path = public as $$
declare v_novo boolean; v_ant text;
begin
  if coalesce(current_setting('vp.ncm_decidir', true), '') = '1' then return null; end if;
  v_ant := case when tg_op = 'UPDATE' then old.ncm_recomendado else null end;
  if new.ncm_recomendado is not distinct from v_ant then return null; end if;
  if coalesce(btrim(new.ncm_recomendado), '') = '' then
    perform public.ncm_tarefa_fechar(new.id, 'cancelada', 'NCM removido da ficha');
    return null;
  end if;
  /* NCM trocado depois de já ter sido decidido (validado/em revisão) = correção. Troca de NCM ainda pendente só atualiza a tarefa aberta. */
  v_novo := tg_op = 'UPDATE' and coalesce(btrim(old.ncm_recomendado), '') <> '' and old.ncm_status <> 'Pendente';
  if v_novo then
    perform public.ncm_tarefa_fechar(new.id, 'cancelada', 'NCM alterado — nova validação aberta');
    perform public.ncm_avisar('corrigido', new.id::text || '-' || to_char(now(), 'YYMMDDHH24MISS'), public.ncm_avisados(),
      '🔁 NCM corrigido: ' || coalesce(new.nome_produto, new.codigo_produto, 'produto'),
      'NCM ' || coalesce(old.ncm_recomendado, '—') || ' → ' || new.ncm_recomendado || ' · valide de novo · ' || coalesce(new.codigo_produto, 'sem código'),
      '/engenharia/ficha-tecnica/' || new.id::text, 'info', public.vp_email());
  end if;
  perform public.ncm_tarefa_abrir(new.id);
  return null;
end $$;
drop trigger if exists trg_ncm_apos_ficha on public.fichas_tecnicas;
create trigger trg_ncm_apos_ficha after insert or update on public.fichas_tecnicas for each row execute function public.ncm_apos_ficha();

-- 6) ncm_decidir: agora também fecha/abre tarefas e avisa. (Substitui a versão da parte 2; mesma assinatura.)
create or replace function public.ncm_decidir(p_ficha_id uuid, p_acao text, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare f public.fichas_tecnicas%rowtype; v_status text; v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
        v_sol bigint; v_uid uuid := auth.uid(); v_autor text[]; v_tarefa uuid; v_nome text;
begin
  if not public.vp_usuario_ativo() then raise exception 'Usuário sem acesso.'; end if;
  if not (public.vp_eh_admin() or public.vp_tem_capacidade('ncm-validacao', 'validar')) then
    raise exception 'Sem permissão para validar NCM.'; end if;
  if p_acao not in ('validar', 'solicitar_revisao') then raise exception 'Ação inválida.'; end if;
  if p_acao = 'solicitar_revisao' and (v_motivo is null or length(v_motivo) < 10) then
    raise exception 'Explique o motivo da revisão (mínimo 10 letras).'; end if;
  select * into f from public.fichas_tecnicas where id = p_ficha_id and coalesce(arquivado, false) = false for update;
  if not found then raise exception 'Ficha não encontrada.'; end if;
  if coalesce(btrim(f.ncm_recomendado), '') = '' then raise exception 'A ficha ainda não tem NCM.'; end if;
  v_status := case p_acao when 'validar' then 'Validado' else 'Revisao_Solicitada' end;
  if f.ncm_status = v_status then raise exception 'O NCM já está neste estado.'; end if;
  select s.id into v_sol from public.solicitacoes_produto s where s.ficha_tecnica_id = p_ficha_id and s.excluido_em is null limit 1;
  v_nome := coalesce(f.nome_produto, f.codigo_produto, 'produto');

  perform set_config('vp.ncm_decidir', '1', true);
  update public.fichas_tecnicas
     set ncm_status = v_status,
         ncm_validado_por = case when p_acao = 'validar' then v_uid else null end,
         ncm_data_validacao = case when p_acao = 'validar' then now() else null end,
         ncm_motivo_revisao = case when p_acao = 'solicitar_revisao' then v_motivo else null end
   where id = p_ficha_id;
  update public.solicitacoes_produto
     set ncm_status = v_status,
         ncm_validado_por = case when p_acao = 'validar' then v_uid else null end,
         ncm_data_validacao = case when p_acao = 'validar' then now() else null end,
         ncm_motivo_revisao = case when p_acao = 'solicitar_revisao' then v_motivo else null end
   where ficha_tecnica_id = p_ficha_id;
  insert into public.ncm_historico_eventos (ficha_id, solicitacao_id, tipo_evento, usuario_id, detalhes)
  values (p_ficha_id, v_sol, case p_acao when 'validar' then 'validado' else 'revisao_solicitada' end, v_uid,
          jsonb_build_object('ncm', f.ncm_recomendado, 'motivo', v_motivo, 'email', lower(public.vp_email())));

  -- Tarefas: validar conclui tudo; revisão devolve a tarefa da Importação e abre uma para o autor (Engenharia).
  if p_acao = 'validar' then
    perform public.ncm_tarefa_fechar(p_ficha_id, 'aprovada', 'NCM validado');
    v_autor := public.ncm_autor(p_ficha_id);
    perform public.ncm_avisar('validado', p_ficha_id::text || '-' || to_char(now(), 'YYMMDDHH24MISS'), v_autor,
      '🟢 NCM validado: ' || v_nome, 'NCM ' || f.ncm_recomendado || ' · ' || coalesce(f.codigo_produto, 'sem código'),
      '/engenharia/ficha-tecnica/' || p_ficha_id::text, 'info', public.vp_email());
  else
    perform public.ncm_tarefa_fechar(p_ficha_id, 'reprovada', 'Revisão solicitada: ' || v_motivo);
    v_autor := public.ncm_autor(p_ficha_id);
    insert into public.decisoes_gerenciais (tipo, papel_requerido, referencia_tabela, referencia_id, status, aprovadores_esperados, aprovador_esperado_email, contexto, solicitado_por)
    values ('revisao_ncm', 'engenharia_ncm', 'fichas_tecnicas', p_ficha_id::text, 'pendente', v_autor, v_autor[1],
            jsonb_build_object('titulo', 'Revisar NCM: ' || coalesce(f.nome_produto, f.codigo_produto, 'Produto'),
                               'ncm', f.ncm_recomendado, 'codigo_produto', f.codigo_produto, 'nome_produto', f.nome_produto, 'motivo', v_motivo,
                               'link', '/engenharia/ficha-tecnica/' || p_ficha_id::text, 'solicitacao_id', v_sol),
            lower(public.vp_email()))
    returning id into v_tarefa;
    perform public.ncm_avisar('revisao', v_tarefa::text, v_autor,
      '🔴 NCM em revisão: ' || v_nome, v_motivo || ' · NCM ' || f.ncm_recomendado || ' · ' || coalesce(f.codigo_produto, 'sem código'),
      '/engenharia/ficha-tecnica/' || p_ficha_id::text, 'warning', public.vp_email());
  end if;
  perform set_config('vp.ncm_decidir', '', true);
  return jsonb_build_object('ficha_id', p_ficha_id, 'ncm_status', v_status);
end $$;
revoke all on function public.ncm_decidir(uuid, text, text) from public, anon;
grant execute on function public.ncm_decidir(uuid, text, text) to authenticated;

-- 7) Prazos: dia 2 = lembrete, dia 3 = atraso, dia 5 = escalonamento (dias úteis depois da abertura). Um nível por vez, uma vez cada.
create or replace function public.ncm_alertar_prazos(simular boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t record; n int; v_tipo text; v_dest text[]; v_enviados int := 0; v_lista jsonb := '[]'::jsonb; v_titulo text;
begin
  if extract(isodow from current_date) >= 6 or exists (select 1 from public.calendario_feriados where data = current_date and ativo and bloqueia_envio) then
    return jsonb_build_object('pulado', 'fim de semana ou feriado');
  end if;
  for t in select d.id, d.referencia_id, d.criado_em, d.contexto from public.decisoes_gerenciais d where d.tipo = 'validacao_ncm' and d.status = 'pendente' loop
    n := public.dias_uteis(t.criado_em::date + 1, current_date);
    v_tipo := case when n >= 5 then 'sla_escalonado' when n >= 3 then 'sla_atraso' when n >= 2 then 'sla_lembrete' else null end;
    continue when v_tipo is null;
    continue when exists (select 1 from public.ncm_historico_eventos e where e.ficha_id = t.referencia_id::uuid and e.tipo_evento = v_tipo and e.data_evento >= t.criado_em);
    v_lista := v_lista || jsonb_build_object('ficha', t.referencia_id, 'nivel', v_tipo, 'dias_uteis', n);
    continue when simular;
    insert into public.ncm_historico_eventos (ficha_id, tipo_evento, detalhes)
    values (t.referencia_id::uuid, v_tipo, jsonb_build_object('tarefa_id', t.id, 'dias_uteis', n));
    v_dest := public.ncm_avisados();
    v_titulo := case v_tipo when 'sla_lembrete' then '⏰ Lembrete: validar NCM' when 'sla_atraso' then '🚨 NCM atrasado: validar' else '🚨 NCM sem validação há ' || n || ' dias úteis' end
                || ': ' || coalesce(t.contexto->>'nome_produto', t.contexto->>'codigo_produto', 'produto');
    v_enviados := v_enviados + public.ncm_avisar(replace(v_tipo, 'sla_', 'sla-'), t.id::text || '-' || to_char(current_date, 'YYMMDD'), v_dest, v_titulo,
      'NCM ' || coalesce(t.contexto->>'ncm', '—') || ' · aberto há ' || n || ' dia(s) útil(eis) · prazo ' || coalesce(to_char((t.contexto->>'prazo_em')::date, 'DD/MM'), '—'),
      coalesce(t.contexto->>'link', '/engenharia/ficha-tecnica'), case when v_tipo = 'sla_lembrete' then 'info' else 'warning' end);
  end loop;
  return jsonb_build_object('niveis', v_lista, 'avisos', v_enviados, 'simulado', simular);
exception when others then
  raise warning '[ncm_alertar_prazos] %', sqlerrm; return jsonb_build_object('erro', sqlerrm);
end $$;

-- Permissões: só o servidor chama o que não é a decisão.
revoke all on function public.ncm_avisar(text, text, text[], text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.ncm_tarefa_abrir(uuid) from public, anon, authenticated;
revoke all on function public.ncm_tarefa_fechar(uuid, text, text) from public, anon, authenticated;
revoke all on function public.ncm_autor(uuid) from public, anon, authenticated;
revoke all on function public.ncm_alertar_prazos(boolean) from public, anon, authenticated;
revoke all on function public.ncm_apos_ficha() from public, anon, authenticated;
revoke all on function public.ncm_guarda_tarefa() from public, anon, authenticated;

do $$ begin perform cron.unschedule(jobid) from cron.job where jobname = 'ncm-alerta-prazos-diario'; end $$;
select cron.schedule('ncm-alerta-prazos-diario', '30 11 * * 1-5', $$ select public.ncm_alertar_prazos(false) $$); -- 08:30 de Brasília

notify pgrst, 'reload schema';
