-- 09/12/2026 (pedido do Gelson): "Solicitar revisão" do NCM vale para TODAS as fichas (com ou sem NCM, validadas ou
-- já publicadas no Omie) e para qualquer usuário com acesso à Ficha Técnica. Quem pede escolhe, numa lista, quem recebe
-- a revisão (o autor da ficha vem marcado). A revisão abre a tarefa `revisao_ncm` para o escolhido e o avisa.
-- A validação continua só com a alçada ncm-validacao.validar (ncm_decidir não muda).

-- Quem pode receber uma revisão (decisão do Gelson): Gelson, Vinicius Leite, Alexandre, Bryan (automacao@) e Felipe.
create or replace function public.ncm_revisores() returns text[] language sql immutable as $$
  select array['gelson.simoes@verticalparts.com.br','vinicius.leite@verticalparts.com.br','alexandre@verticalparts.com.br',
               'automacao@verticalparts.com.br','felipe.barros@verticalparts.com.br']
$$;
revoke all on function public.ncm_revisores() from public, anon;
grant execute on function public.ncm_revisores() to authenticated;

create or replace function public.ncm_solicitar_revisao(p_ficha_id uuid, p_destinatario text, p_motivo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare f public.fichas_tecnicas%rowtype; v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
        v_dest text := lower(btrim(coalesce(p_destinatario, ''))); v_sol bigint; v_uid uuid := auth.uid();
        v_tarefa uuid; v_nome text; v_ncm text;
begin
  if not public.vp_usuario_ativo() then raise exception 'Usuário sem acesso.'; end if;
  if not (public.vp_eh_admin() or public.vp_tem_capacidade('ficha-tecnica', 'ver') or public.vp_tem_capacidade('ncm-validacao', 'validar')) then
    raise exception 'Sem acesso à Ficha Técnica.'; end if;
  if v_motivo is null or length(v_motivo) < 10 then
    raise exception 'Explique o motivo da revisão (mínimo 10 letras).'; end if;
  if v_dest = '' then v_dest := (public.ncm_autor(p_ficha_id))[1]; end if;
  if not (v_dest = any (public.ncm_revisores())) then
    raise exception 'Escolha, na lista, quem vai receber a revisão.'; end if;
  select * into f from public.fichas_tecnicas where id = p_ficha_id and coalesce(arquivado, false) = false for update;
  if not found then raise exception 'Ficha não encontrada.'; end if;
  select s.id into v_sol from public.solicitacoes_produto s where s.ficha_tecnica_id = p_ficha_id and s.excluido_em is null limit 1;
  v_nome := coalesce(f.nome_produto, f.codigo_produto, 'produto');
  v_ncm := coalesce(nullif(btrim(f.ncm_recomendado), ''), 'sem NCM');

  perform set_config('vp.ncm_decidir', '1', true);
  update public.fichas_tecnicas
     set ncm_status = 'Revisao_Solicitada', ncm_validado_por = null, ncm_data_validacao = null, ncm_motivo_revisao = v_motivo
   where id = p_ficha_id;
  update public.solicitacoes_produto
     set ncm_status = 'Revisao_Solicitada', ncm_validado_por = null, ncm_data_validacao = null, ncm_motivo_revisao = v_motivo
   where ficha_tecnica_id = p_ficha_id;
  insert into public.ncm_historico_eventos (ficha_id, solicitacao_id, tipo_evento, usuario_id, detalhes)
  values (p_ficha_id, v_sol, 'revisao_solicitada', v_uid,
          jsonb_build_object('ncm', f.ncm_recomendado, 'motivo', v_motivo, 'email', lower(public.vp_email()), 'destinatario', v_dest));

  -- A validação pendente (e uma revisão anterior ainda aberta) é devolvida; abre-se uma tarefa só, para quem foi escolhido.
  perform public.ncm_tarefa_fechar(p_ficha_id, 'reprovada', 'Revisão solicitada: ' || v_motivo);
  insert into public.decisoes_gerenciais (tipo, papel_requerido, referencia_tabela, referencia_id, status, aprovadores_esperados, aprovador_esperado_email, contexto, solicitado_por)
  values ('revisao_ncm', 'engenharia_ncm', 'fichas_tecnicas', p_ficha_id::text, 'pendente', array[v_dest], v_dest,
          jsonb_build_object('titulo', 'Revisar NCM: ' || coalesce(f.nome_produto, f.codigo_produto, 'Produto'),
                             'ncm', f.ncm_recomendado, 'codigo_produto', f.codigo_produto, 'nome_produto', f.nome_produto, 'motivo', v_motivo,
                             'link', '/engenharia/ficha-tecnica/' || p_ficha_id::text, 'solicitacao_id', v_sol, 'destinatario', v_dest),
          lower(public.vp_email()))
  returning id into v_tarefa;
  perform public.ncm_avisar('revisao', v_tarefa::text, array[v_dest],
    '🔴 NCM em revisão: ' || v_nome, v_motivo || ' · NCM ' || v_ncm || ' · ' || coalesce(f.codigo_produto, 'sem código'),
    '/engenharia/ficha-tecnica/' || p_ficha_id::text, 'warning', public.vp_email());
  perform set_config('vp.ncm_decidir', '', true);
  return jsonb_build_object('ficha_id', p_ficha_id, 'ncm_status', 'Revisao_Solicitada', 'destinatario', v_dest);
end $$;
revoke all on function public.ncm_solicitar_revisao(uuid, text, text) from public, anon;
grant execute on function public.ncm_solicitar_revisao(uuid, text, text) to authenticated;

-- Ficha que estava em revisão por falta de NCM e ganhou o NCM: a revisão pendente se encerra e abre-se a validação.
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
  elsif tg_op = 'UPDATE' and coalesce(btrim(old.ncm_recomendado), '') = '' then
    perform public.ncm_tarefa_fechar(new.id, 'cancelada', 'NCM preenchido — nova validação aberta');
  end if;
  perform public.ncm_tarefa_abrir(new.id);
  return null;
end $$;
