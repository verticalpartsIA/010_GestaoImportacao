-- Gate de Validação de NCM — parte 2: função ncm_decidir, gatilhos de proteção e alçada (T06).
-- fichas_tecnicas e solicitacoes_produto estão abertas à chave pública (#571): sem os gatilhos, qualquer chamada
-- poderia gravar "Validado" direto. Os gatilhos garantem que só ncm_decidir muda o status.

-- 1) Gatilho da Ficha: INSERT nasce Pendente; UPDATE só muda status via ncm_decidir; NCM alterado volta a Pendente.
create or replace function public.ncm_guarda_ficha() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_dec boolean := coalesce(current_setting('vp.ncm_decidir', true), '') = '1';
begin
  if tg_op = 'INSERT' then
    if not v_dec then
      new.ncm_status := 'Pendente'; new.ncm_validado_por := null; new.ncm_data_validacao := null; new.ncm_motivo_revisao := null;
    end if;
    return new;
  end if;
  if v_dec then return new; end if;
  if new.ncm_recomendado is distinct from old.ncm_recomendado then
    new.ncm_status := 'Pendente'; new.ncm_validado_por := null; new.ncm_data_validacao := null; new.ncm_motivo_revisao := null;
    if old.ncm_status <> 'Pendente' and coalesce(btrim(old.ncm_recomendado), '') <> '' then
      insert into public.ncm_historico_eventos (ficha_id, solicitacao_id, tipo_evento, usuario_id, detalhes)
      values (old.id, (select s.id from public.solicitacoes_produto s where s.ficha_tecnica_id = old.id and s.excluido_em is null limit 1),
              'corrigido', auth.uid(),
              jsonb_build_object('ncm_anterior', old.ncm_recomendado, 'ncm_novo', new.ncm_recomendado, 'status_anterior', old.ncm_status));
      update public.solicitacoes_produto
         set ncm_status = 'Pendente', ncm_validado_por = null, ncm_data_validacao = null, ncm_motivo_revisao = null
       where ficha_tecnica_id = old.id and ncm_status <> 'Pendente';
    end if;
  else
    new.ncm_status := old.ncm_status; new.ncm_validado_por := old.ncm_validado_por;
    new.ncm_data_validacao := old.ncm_data_validacao; new.ncm_motivo_revisao := old.ncm_motivo_revisao;
  end if;
  return new;
end $$;

drop trigger if exists trg_ncm_guarda_ficha on public.fichas_tecnicas;
create trigger trg_ncm_guarda_ficha before insert or update on public.fichas_tecnicas
  for each row execute function public.ncm_guarda_ficha();

-- 2) Gatilho da Solicitação: o status do NCM só muda por ncm_decidir / pelo gatilho da Ficha (ambos setam a marca).
create or replace function public.ncm_guarda_solicitacao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('vp.ncm_decidir', true), '') = '1' or pg_trigger_depth() > 1 then return new; end if;
  if tg_op = 'INSERT' then
    new.ncm_status := 'Pendente'; new.ncm_validado_por := null; new.ncm_data_validacao := null; new.ncm_motivo_revisao := null;
  else
    new.ncm_status := old.ncm_status; new.ncm_validado_por := old.ncm_validado_por;
    new.ncm_data_validacao := old.ncm_data_validacao; new.ncm_motivo_revisao := old.ncm_motivo_revisao;
  end if;
  return new;
end $$;

drop trigger if exists trg_ncm_guarda_solicitacao on public.solicitacoes_produto;
create trigger trg_ncm_guarda_solicitacao before insert or update on public.solicitacoes_produto
  for each row execute function public.ncm_guarda_solicitacao();

-- 3) Decisão: valida ou pede revisão. Confere a alçada NO SERVIDOR; grava status e evento na mesma transação.
create or replace function public.ncm_decidir(p_ficha_id uuid, p_acao text, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare f public.fichas_tecnicas%rowtype; v_status text; v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
        v_sol bigint; v_uid uuid := auth.uid();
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
  perform set_config('vp.ncm_decidir', '', true);
  return jsonb_build_object('ficha_id', p_ficha_id, 'ncm_status', v_status);
end $$;

revoke all on function public.ncm_decidir(uuid, text, text) from public, anon;
grant execute on function public.ncm_decidir(uuid, text, text) to authenticated;
revoke all on function public.ncm_guarda_ficha() from public, anon, authenticated;
revoke all on function public.ncm_guarda_solicitacao() from public, anon, authenticated;

-- 4) Alçada nova `ncm-validacao.validar` para a Importação (Administrador passa sempre).
insert into public.alcadas_capacidade (perfil_id, modulo, capacidade, concedido_por)
select p.id, 'ncm-validacao', 'validar', 'sistema (09/12/2026 — Gate de NCM: Importação, decisão do Gelson)'
  from public.perfis p
 where p.ativo and lower(p.email) in ('andreia.oliveira@verticalparts.com.br', 'beatriz@verticalparts.com.br', 'bianca@verticalparts.com.br')
on conflict (perfil_id, modulo, capacidade) do nothing;

notify pgrst, 'reload schema';
