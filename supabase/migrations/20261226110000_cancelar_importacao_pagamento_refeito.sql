-- Cancelar importação do contrato externo: parcela importada como paga, reaberta e paga de novo pelo sistema,
-- é pagamento posterior e não pode ser apagada. Só fica isenta a que continua com a marca da importação.
create or replace function public.cancelar_importacao_instalador(p_id uuid, p_motivo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c contratos_instalador%rowtype; e contratos_instalador_externos%rowtype; v_now timestamptz := now();
begin
  if not public.vp_usuario_ativo() then return jsonb_build_object('ok', false, 'erro', 'sem_sessao'); end if;
  if not public.vp_tem_capacidade('contrato-instalador', 'importar') then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if length(trim(coalesce(p_motivo, ''))) < 10 then return jsonb_build_object('ok', false, 'erro', 'motivo_curto'); end if;
  select * into c from contratos_instalador where id = p_id for update;
  if not found or c.origem <> 'externo' then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  if c.status <> 'assinado' then return jsonb_build_object('ok', false, 'erro', 'encerrado'); end if;
  select * into e from contratos_instalador_externos where contrato_id = p_id;
  -- pagamento feito DEPOIS da importação (pelo sistema) não se apaga
  if exists (select 1 from contrato_instalador_parcelas q where q.contrato_id = p_id and q.status <> 'pendente'
              and not coalesce(q.status = 'paga' and q.pago_por like 'informado na importação (%'
              and exists (select 1 from jsonb_array_elements(e.parcelas) i where i->>'id' = q.id and i->>'paga_em' is not null), false)) then
    return jsonb_build_object('ok', false, 'erro', 'parcela_paga');
  end if;
  if exists (select 1 from instalador_recibos where contrato_id = p_id and status <> 'cancelado') then
    return jsonb_build_object('ok', false, 'erro', 'recibo_ativo');
  end if;
  update contratos_instalador set status = 'expirado', atualizado_em = v_now,
    audit = coalesce(audit, '{}'::jsonb) || jsonb_build_object('cancelamento_importacao', jsonb_build_object('em', v_now, 'por', public.vp_email(), 'motivo', trim(p_motivo))),
    log = coalesce(log, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', 'expirado', 'at', v_now,
      'meta', jsonb_build_object('importacao_cancelada', true, 'nome', public.vp_email(), 'motivo', trim(p_motivo))))
   where id = p_id;
  delete from contrato_instalador_parcelas where contrato_id = p_id;
  update instalador_acordos set status = 'combinado', contrato_id = null, atualizado_em = v_now where contrato_id = p_id and status = 'contratado';
  update contratos_instalador_externos set cancelado_em = v_now, cancelado_por = public.vp_email(), cancelado_motivo = trim(p_motivo) where contrato_id = p_id;
  begin
    insert into vp_logs (modulo, acao, alvo, alvo_id, detalhe)
    values ('Contrato Instalador', 'Cancelou a importação do contrato externo', c.numero_documento, c.id::text, jsonb_build_object('motivo', trim(p_motivo)));
  exception when others then null; end;
  return jsonb_build_object('ok', true);
end $$;
