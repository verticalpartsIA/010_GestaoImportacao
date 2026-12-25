-- Contrato de Venda: assinaturas em SEQUÊNCIA (vpsistema#88; decisões do Gelson em 25/12/2026).
-- Ordem: Comprador (representante + sócios/jurídico/"deve assinar", juntos) -> Diego (CEO) -> Juliana (Test. 1) -> Regiane (Test. 2).
-- Só vale para contratos criados depois desta migration (assinatura_sequencial); os anteriores seguem a regra de antes.
-- O contrato continua virando 'assinado' só com 100% (_cv_pendentes/_cv_finalizar não mudam).

alter table public.contratos_venda_equipamentos add column if not exists assinatura_sequencial boolean not null default false;
alter table public.contratos_venda_equipamentos alter column assinatura_sequencial set default true;

create or replace function public._cv_papel_vendedora(p_papel text) returns boolean language sql immutable as $$
  select lower(btrim(coalesce(p_papel, ''))) in ('representante legal da vendedora', 'testemunha 1', 'testemunha 2')
$$;

-- o lado do comprador assinou por inteiro?
create or replace function public._cv_comprador_completo(c contratos_venda_equipamentos) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(c.audit->>'signedAt', '') <> ''
     and not exists (select 1 from contrato_venda_signatarios where contrato_venda_id = c.id and status <> 'assinado')
     and not exists (select 1 from documento_signatarios where documento_tipo = 'contrato_venda' and documento_id = c.id
                       and not public._cv_papel_vendedora(papel) and status <> 'assinado')
$$;

-- libera a próxima linha da VerticalParts e avisa (devolve true se liberou alguém)
create or replace function public._cv_liberar_proximo(p_contrato text) returns boolean
language plpgsql security definer set search_path = public as $$
declare c contratos_venda_equipamentos%rowtype; s documento_signatarios%rowtype;
begin
  select * into c from contratos_venda_equipamentos where id = p_contrato for update;
  if not found or not c.assinatura_sequencial or c.status not in ('rascunho', 'enviado', 'visualizado', 'aguardando_signatarios') then return false; end if;
  if not public._cv_comprador_completo(c) then return false; end if;
  select * into s from documento_signatarios
   where documento_tipo = 'contrato_venda' and documento_id = p_contrato and public._cv_papel_vendedora(papel) and status <> 'assinado'
   order by ordem limit 1;
  if not found or s.liberada_em is not null or s.status in ('recusado', 'expirado') then return false; end if;
  update documento_signatarios set liberada_em = now(), status = 'enviado', sent_at = now(), atualizado_em = now() where id = s.id returning * into s;
  perform public._cv_fila_aviso(c, s);
  return true;
end $$;

-- gatilhos que andam a fila (falha nunca impede a assinatura; "reenviar aviso" tenta de novo)
create or replace function public.trg_cv_seq_contrato() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.assinatura_sequencial then
    begin perform public._cv_liberar_proximo(new.id); exception when others then raise warning '[trg_cv_seq_contrato] %', sqlerrm; end;
  end if;
  return new;
end $$;
drop trigger if exists trg_cv_seq_contrato on public.contratos_venda_equipamentos;
create trigger trg_cv_seq_contrato after update of audit, status on public.contratos_venda_equipamentos
  for each row when (new.audit->>'signedAt' is not null) execute function public.trg_cv_seq_contrato();

create or replace function public.trg_cv_seq_signatario() returns trigger language plpgsql security definer set search_path = public as $$
declare v_contrato text;
begin
  if tg_table_name = 'documento_signatarios' then
    if old.documento_tipo <> 'contrato_venda' then return null; end if;
    v_contrato := old.documento_id;
  else
    v_contrato := old.contrato_venda_id;
  end if;
  begin perform public._cv_liberar_proximo(v_contrato); exception when others then raise warning '[trg_cv_seq_signatario] %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists trg_cv_seq_docsig on public.documento_signatarios;
create trigger trg_cv_seq_docsig after update of status on public.documento_signatarios
  for each row when (new.status = 'assinado' and old.status is distinct from 'assinado') execute function public.trg_cv_seq_signatario();
drop trigger if exists trg_cv_seq_docsig_del on public.documento_signatarios;
create trigger trg_cv_seq_docsig_del after delete on public.documento_signatarios for each row execute function public.trg_cv_seq_signatario();
drop trigger if exists trg_cv_seq_socios on public.contrato_venda_signatarios;
create trigger trg_cv_seq_socios after update of status on public.contrato_venda_signatarios
  for each row when (new.status = 'assinado' and old.status is distinct from 'assinado') execute function public.trg_cv_seq_signatario();
drop trigger if exists trg_cv_seq_socios_del on public.contrato_venda_signatarios;
create trigger trg_cv_seq_socios_del after delete on public.contrato_venda_signatarios for each row execute function public.trg_cv_seq_signatario();

-- ninguém da VerticalParts assina antes da vez (vale para a função pública e para escrita direta)
create or replace function public.trg_cv_seq_fora_da_vez() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.liberada_em is null and public._cv_papel_vendedora(new.papel)
     and exists (select 1 from contratos_venda_equipamentos where id = new.documento_id and assinatura_sequencial) then
    raise exception 'Ainda não é a sua vez de assinar este contrato.';
  end if;
  return new;
end $$;
drop trigger if exists trg_cv_seq_fora_da_vez on public.documento_signatarios;
create trigger trg_cv_seq_fora_da_vez before update of status on public.documento_signatarios
  for each row when (new.documento_tipo = 'contrato_venda' and new.status = 'assinado' and old.status is distinct from 'assinado')
  execute function public.trg_cv_seq_fora_da_vez();

-- no envio: contrato em sequência não avisa os três de uma vez (cada um é avisado quando chega a vez)
create or replace function public.trg_cv_fila_aviso() returns trigger
language plpgsql security definer set search_path = public as $$
declare s documento_signatarios%rowtype; dispara boolean;
begin
  if tg_op = 'INSERT' then dispara := new.status = 'enviado';
  else dispara := new.status = 'enviado' and old.status is distinct from 'enviado'; end if;
  if dispara and new.criado_em >= timestamptz '2026-12-06 19:40:00+00' then
    perform public._cv_fila_vendedora_criar(new.id);
    if new.assinatura_sequencial then return new; end if;
    for s in select * from documento_signatarios
              where documento_tipo = 'contrato_venda' and documento_id = new.id and status <> 'assinado'
                and lower(btrim(papel)) in ('representante legal da vendedora', 'testemunha 1', 'testemunha 2')
    loop perform public._cv_fila_aviso(new, s); end loop;
  end if;
  return new;
end $$;

-- painel: reenvia o aviso de quem está na vez (chave nova, senão a idempotência descartaria)
create or replace function public.cv_reenviar_aviso_vez(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c contratos_venda_equipamentos%rowtype; s documento_signatarios%rowtype;
begin
  if not public.vp_usuario_ativo() then return jsonb_build_object('ok', false, 'erro', 'sem_sessao'); end if;
  if not public.vp_tem_capacidade('contrato-venda-equipamentos', 'editar') then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  select * into c from contratos_venda_equipamentos where id = p_id;
  if not found then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  if public._cv_liberar_proximo(p_id) then return jsonb_build_object('ok', true); end if;
  select * into s from documento_signatarios where documento_tipo = 'contrato_venda' and documento_id = p_id
     and public._cv_papel_vendedora(papel) and liberada_em is not null and status in ('enviado', 'visualizado') order by ordem limit 1;
  if not found then return jsonb_build_object('ok', false, 'erro', 'ninguem_na_vez'); end if;
  perform evento_enfileirar('hub.aviso_fluxo', 'cv-fila-' || c.id || '-' || s.ordem || '-r' || floor(extract(epoch from clock_timestamp()))::bigint,
    'contrato_venda', c.id, c.numero_documento,
    jsonb_strip_nulls(jsonb_build_object('origem_aviso', 'assinatura', 'momento', 'pendente',
      'titulo', 'Assinatura pendente — ' || coalesce(c.numero_documento, ''), 'tipo_contrato', 'contrato de venda',
      'contrato', c.numero_documento, 'comprador', c.comprador_razao_social, 'papel', s.papel, 'ordem', s.ordem + 1, 'total', 4,
      'destinatarios', jsonb_build_array(jsonb_build_object('nome', s.nome, 'email', s.email)),
      'link_assinatura', 'https://hub.vpsistema.com/assinar/' || s.token)),
    jsonb_build_object('nome', 'Sistema'));
  return jsonb_build_object('ok', true, 'para', s.nome);
end $$;

revoke execute on function public._cv_papel_vendedora(text), public._cv_comprador_completo(contratos_venda_equipamentos),
  public._cv_liberar_proximo(text), public.trg_cv_seq_contrato(), public.trg_cv_seq_signatario(), public.trg_cv_seq_fora_da_vez(),
  public.trg_cv_fila_aviso() from public, anon, authenticated;
revoke execute on function public.cv_reenviar_aviso_vez(text) from public, anon;
grant execute on function public.cv_reenviar_aviso_vez(text) to authenticated, service_role;

notify pgrst, 'reload schema';
