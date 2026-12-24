-- Importar contrato assinado — o cancelamento não deixa pendências (achados do piloto de 23/12/2026).
-- APLICADA em produção em 24/12/2026 (UTC) com o "Confirmo" do Gelson (registro 20261224030913).
--   * encerra as etapas abertas em Prazos & Pendências;
--   * resolve os avisos, reprova o Aval Financeiro e tira a vigência da proposta legada.

create or replace function public.contrato_importado_cancelar(p_id uuid, p_motivo text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare i public.contratos_venda_importados; v_comprou boolean;
begin
  if not (public.vp_usuario_ativo() and public.vp_tem_capacidade('juridico', 'importar_contrato')) then
    raise exception 'Sem alçada para cancelar a importação.' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_motivo, ''))) < 10 then raise exception 'Informe o motivo (10 letras ou mais).'; end if;
  select * into i from contratos_venda_importados where id = p_id for update;
  if i.id is null or i.cancelado_em is not null then raise exception 'Importação não encontrada.'; end if;
  v_comprou := i.equipamento_comprado or exists (select 1 from pi_importacao p where p.numero_cotacao = i.numero_cotacao);
  if v_comprou and not public.vp_eh_admin() then
    raise exception 'Já há compra para esta cotação: só o administrador cancela.' using errcode = '42501';
  end if;

  update contratos_venda_importados set cancelado_em = now(), cancelado_por = public.vp_email(), cancelado_motivo = btrim(p_motivo) where id = p_id;
  -- signed_at volta a nulo: senão a regra de vigência das propostas ainda o trataria como contrato assinado
  -- (a data de assinatura continua guardada em contratos_venda_importados)
  update contratos_venda_equipamentos set status = 'expirado', signed_at = null, atualizado_em = now(),
         log = coalesce(log, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('em', now(), 'acao', 'Importação cancelada', 'por', public.vp_email(), 'motivo', btrim(p_motivo)))
   where id = i.contrato_id;
  if i.proposta_criada then
    update propostas set status = 'cancelada', vigencia = 'historica', atualizado_em = now() where id = i.proposta_id;
  else
    update propostas set status = i.proposta_status_anterior, atualizado_em = now() where id = i.proposta_id;
  end if;
  update avais_juridicos set status = 'reprovado', contrato_venda_id = null,
         aval = jsonb_build_object('decisao', 'reprovado', 'observacoes', 'Importação cancelada: ' || btrim(p_motivo), 'aprovado_por', public.vp_email(), 'aprovado_em', now()),
         atualizado_em = now()
   where proposta_id = i.proposta_id;
  update avais_financeiros
     set contrato_venda_id = null, atualizado_em = now(),
         valor_total = coalesce((i.dados->'aval_anterior'->>'valor_total')::numeric, valor_total),
         cliente_nome = coalesce(i.dados->'aval_anterior'->>'cliente_nome', cliente_nome)
   where proposta_id = i.proposta_id;
  update alertas set resolved = true where id in ('cv-importado-' || p_id::text, 'avais-ok-' || i.proposta_id::text, 'compra-liberada-' || i.proposta_id::text);
  update alertas set resolved = true where id like 'cv-importado-diverg-' || p_id::text || '-%';

  /* Pendências: com a proposta criada pela importação, a cotação é só dela; senão, só o que nasceu deste contrato. */
  update gatilhos set status = 'encerrado', concluido_em = now(), motivo_fechamento = 'Importação cancelada: ' || btrim(p_motivo)
   where numero_cotacao = i.numero_cotacao and concluido_em is null
     and (i.proposta_criada or alvo_id = i.contrato_id);

  if i.proposta_criada then
    update alertas set resolved = true where id = 'avais-abertos-' || i.proposta_id::text;
    update avais_financeiros set status = 'reprovado', atualizado_em = now() where proposta_id = i.proposta_id;
    -- o gatilho de vigência roda na troca de status e volta a marcar 'vigente'; este update não troca status
    update propostas set vigencia = 'historica' where id = i.proposta_id;
  end if;
end $function$;
