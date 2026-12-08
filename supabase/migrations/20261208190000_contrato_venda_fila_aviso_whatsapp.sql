-- Contrato de Venda: aviso automático por WhatsApp da fila da VerticalParts (issue vpsistema#89, 08/12/2026).
-- Publica 'hub.aviso_fluxo' na Central de Eventos (eventos_outbox); o gi-avisos (VPS, versão 5295a65) lê e manda o WhatsApp.
-- O envio NÃO é daqui. Idempotente: 1 evento por integrante por contrato (chave 'cv-fila-<contrato>-<ordem>').
-- Só vale para contratos criados a partir do corte da migration 20261206194500 (contrato antigo não ganha fila nem aviso).
-- Depende de 20261206194500_contrato_venda_fila_vendedora_servidor.sql. "Confirmo" do Gelson em 08/12/2026.

create or replace function public._cv_fila_aviso(c contratos_venda_equipamentos, s documento_signatarios) returns void
language plpgsql security definer set search_path = public as $$
declare pl jsonb;
begin
  pl := jsonb_strip_nulls(jsonb_build_object(
    'origem_aviso', 'assinatura', 'momento', 'pendente',
    'titulo', 'Assinatura pendente — ' || coalesce(c.numero_documento, ''),
    'tipo_contrato', 'contrato de venda',
    'contrato', c.numero_documento, 'comprador', c.comprador_razao_social,
    'papel', s.papel, 'ordem', s.ordem + 1, 'total', 4,
    'destinatarios', jsonb_build_array(jsonb_build_object('nome', s.nome, 'email', s.email)),
    'link_assinatura', 'https://hub.vpsistema.com/assinar/' || s.token));
  perform evento_enfileirar('hub.aviso_fluxo', 'cv-fila-' || c.id || '-' || s.ordem, 'contrato_venda', c.id, c.numero_documento, pl, jsonb_build_object('nome', 'Sistema'));
exception when others then raise warning '[_cv_fila_aviso] %', sqlerrm;
end $$;

-- ao virar 'enviado' (ou nascer já 'enviado'): garante a fila e publica o aviso de cada integrante que ainda não assinou
create or replace function public.trg_cv_fila_aviso() returns trigger
language plpgsql security definer set search_path = public as $$
declare s documento_signatarios%rowtype; dispara boolean;
begin
  if tg_op = 'INSERT' then dispara := new.status = 'enviado';
  else dispara := new.status = 'enviado' and old.status is distinct from 'enviado'; end if;
  if dispara and new.criado_em >= timestamptz '2026-12-06 19:40:00+00' then
    perform public._cv_fila_vendedora_criar(new.id);
    for s in select * from documento_signatarios
              where documento_tipo = 'contrato_venda' and documento_id = new.id and status <> 'assinado'
                and lower(btrim(papel)) in ('representante legal da vendedora', 'testemunha 1', 'testemunha 2')
    loop perform public._cv_fila_aviso(new, s); end loop;
  end if;
  return new;
end $$;
drop trigger if exists trg_cv_fila_aviso on public.contratos_venda_equipamentos;
create trigger trg_cv_fila_aviso after insert or update of status on public.contratos_venda_equipamentos
  for each row execute function public.trg_cv_fila_aviso();

revoke execute on function public._cv_fila_aviso(contratos_venda_equipamentos, documento_signatarios), public.trg_cv_fila_aviso()
  from public, anon, authenticated;
