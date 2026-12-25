-- Contrato do Instalador assinado FORA do sistema (vpsistema#93; decisões do Gelson em 25/12/2026).
-- Entra como 'assinado', com parcelas informadas; não abre ART, não cria fila de assinatura nem link.
-- Encerra por "cancelar a importação" (erro) ou pela rescisão unilateral.

alter table public.contratos_instalador add column if not exists origem text not null default 'sistema';
alter table public.contratos_instalador drop constraint if exists contratos_instalador_origem_check;
alter table public.contratos_instalador add constraint contratos_instalador_origem_check check (origem in ('sistema', 'externo'));

create table public.contratos_instalador_externos (
  contrato_id uuid primary key references public.contratos_instalador(id),
  arquivo jsonb not null,
  observacoes text,
  parcelas jsonb not null,
  importado_por text not null,
  importado_em timestamptz not null default now(),
  cancelado_em timestamptz,
  cancelado_por text,
  cancelado_motivo text
);
alter table public.contratos_instalador_externos enable row level security;
revoke all on public.contratos_instalador_externos from anon, authenticated;
grant select on public.contratos_instalador_externos to authenticated;
create policy cie_select on public.contratos_instalador_externos for select to authenticated
  using (public.vp_usuario_ativo() and public.vp_tem_capacidade('contrato-instalador', 'ver'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contratos-instalador-externos', 'contratos-instalador-externos', false, 15728640, array['application/pdf'])
on conflict (id) do nothing;
create policy cie_arquivo_ler on storage.objects for select to authenticated
  using (bucket_id = 'contratos-instalador-externos' and public.vp_usuario_ativo() and public.vp_tem_capacidade('contrato-instalador', 'ver'));
create policy cie_arquivo_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'contratos-instalador-externos' and public.vp_usuario_ativo() and public.vp_tem_capacidade('contrato-instalador', 'importar'));
-- só apaga o PDF que não virou contrato (importação recusada)
create policy cie_arquivo_apagar_orfao on storage.objects for delete to authenticated
  using (bucket_id = 'contratos-instalador-externos' and public.vp_tem_capacidade('contrato-instalador', 'importar')
         and not exists (select 1 from public.contratos_instalador_externos e where e.arquivo->>'path' = storage.objects.name));

-- Contrato externo não volta a rascunho nem a envio (edição, reenvio, reabertura).
create or replace function public.trg_ci_externo_sem_envio() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.origem = 'externo' and (new.status in ('rascunho', 'enviado', 'visualizado') or new.origem <> 'externo') then
    raise exception 'Contrato assinado fora do sistema não é editado nem enviado por aqui.';
  end if;
  return new;
end $$;
create trigger trg_ci_externo_sem_envio before update on public.contratos_instalador
  for each row execute function public.trg_ci_externo_sem_envio();

create or replace function public.importar_contrato_instalador(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_email text := public.vp_email(); v_now timestamptz := now(); v_id uuid := gen_random_uuid();
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_num text := upper(regexp_replace(coalesce(p->>'numero', ''), '\s+', '', 'g'));
  v_mod text := p->>'modalidade'; v_total numeric; v_data date; v_soma numeric := 0; v_n int := 0;
  v_dos text[]; par parceiros_instaladores%rowtype; x jsonb; v_det jsonb; v_form jsonb; v_path text := p->'arquivo'->>'path';
  v_parc jsonb := '[]'::jsonb; v_pid text; v_valor numeric; v_paga date;
begin
  if not public.vp_usuario_ativo() then return jsonb_build_object('ok', false, 'erro', 'sem_sessao'); end if;
  if not public.vp_tem_capacidade('contrato-instalador', 'importar') then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if v_num !~ '^VPNI-[A-Z0-9._-]{2,40}$' then return jsonb_build_object('ok', false, 'erro', 'numero'); end if;
  if exists (select 1 from contratos_instalador where numero_documento = v_num) then return jsonb_build_object('ok', false, 'erro', 'numero_repetido'); end if;
  if v_mod is null or v_mod not in ('instalacao', 'remocao', 'remocao_adequacao') then return jsonb_build_object('ok', false, 'erro', 'modalidade'); end if;
  if length(trim(coalesce(p->>'objeto', ''))) < 5 then return jsonb_build_object('ok', false, 'erro', 'objeto'); end if;
  v_total := round((p->>'valor_total')::numeric, 2);
  if v_total is null or v_total <= 0 then return jsonb_build_object('ok', false, 'erro', 'valor'); end if;
  v_data := (p->>'data_assinatura')::date;
  if v_data is null or v_data > v_hoje then return jsonb_build_object('ok', false, 'erro', 'data'); end if;
  select * into par from parceiros_instaladores where id = p->>'parceiro_id';
  if not found then return jsonb_build_object('ok', false, 'erro', 'instalador'); end if;
  select array(select jsonb_array_elements_text(coalesce(p->'dossier_ids', '[]'::jsonb))) into v_dos;
  if coalesce(array_length(v_dos, 1), 0) = 0 or (select count(*) from dossier_obra where id = any (v_dos)) <> array_length(v_dos, 1) then
    return jsonb_build_object('ok', false, 'erro', 'dossie');
  end if;
  if coalesce(v_path, '') = '' or not exists (select 1 from storage.objects o where o.bucket_id = 'contratos-instalador-externos' and o.name = v_path) then
    return jsonb_build_object('ok', false, 'erro', 'arquivo');
  end if;
  if jsonb_typeof(p->'parcelas') is distinct from 'array' or jsonb_array_length(p->'parcelas') = 0 then return jsonb_build_object('ok', false, 'erro', 'parcelas'); end if;
  for x in select * from jsonb_array_elements(p->'parcelas') loop
    v_valor := round((x->>'valor')::numeric, 2);
    v_paga := nullif(x->>'paga_em', '')::date;
    if v_valor is null or v_valor <= 0 or (v_paga is not null and v_paga > v_hoje) then return jsonb_build_object('ok', false, 'erro', 'parcelas'); end if;
    v_soma := v_soma + v_valor;
  end loop;
  if v_soma <> v_total then return jsonb_build_object('ok', false, 'erro', 'soma'); end if;

  -- equipamentos do(s) Dossiê(s), com o nº de série (é o que a trava entre instaladores lê)
  select coalesce(jsonb_agg(jsonb_build_object('dossier', d.id, 'serie', coalesce(trim(e.numero_serie), ''),
           'descricao', coalesce(nullif(trim(e.descricao), ''), d.building_name), 'tipo', coalesce(e.tipo, d.equip_type))), '[]'::jsonb)
    into v_det from dossier_obra d left join equipamentos_obra e on e.dossier_id = d.id where d.id = any (v_dos);

  v_form := jsonb_build_object('origem', 'externo', 'modalidade', v_mod, 'dossierIds', to_jsonb(v_dos), 'equipamentosManuais', to_jsonb(v_dos),
    'equipamentosDetalhe', v_det, 'c_razao', par.nome, 'c_cnpj', coalesce(par.cnpj, ''));

  insert into contratos_instalador (id, numero_documento, token, titulo, contratada_nome, contratada_cnpj, valor_total, objeto_resumo,
    status, origem, recipient, form_state, doc, log, audit, signed_at, assinaturas_completas_em, dossier_ids, ativos_indices, criado_em, atualizado_em)
  values (v_id, v_num, replace(gen_random_uuid()::text, '-', ''), 'Contrato assinado fora do sistema', par.nome, par.cnpj, v_total, trim(p->>'objeto'),
    'assinado', 'externo', '{}'::jsonb, v_form, coalesce(p->'doc', '{}'::jsonb),
    jsonb_build_array(jsonb_build_object('status', 'assinado', 'at', (v_data + time '12:00') at time zone 'America/Sao_Paulo',
      'meta', jsonb_build_object('externo', true, 'nome', v_email))),
    jsonb_build_object('externo', jsonb_build_object('importado_por', v_email, 'importado_em', v_now, 'sha256', p->'arquivo'->>'sha256')),
    (v_data + time '12:00') at time zone 'America/Sao_Paulo', (v_data + time '12:00') at time zone 'America/Sao_Paulo', v_dos, '[]'::jsonb, v_now, v_now);

  for x in select * from jsonb_array_elements(p->'parcelas') loop
    v_n := v_n + 1;
    v_paga := nullif(x->>'paga_em', '')::date;
    v_pid := 'CIP-EXT-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    insert into contrato_instalador_parcelas (id, contrato_id, numero, descricao, valor, gatilho_evento, liberada, liberada_em, status, pago_em, pago_por)
    values (v_pid, v_id, v_n, coalesce(nullif(trim(x->>'descricao'), ''), 'Parcela ' || v_n), round((x->>'valor')::numeric, 2), null, true, v_now,
      case when v_paga is null then 'pendente' else 'paga' end,
      case when v_paga is null then null else (v_paga + time '12:00') at time zone 'America/Sao_Paulo' end,
      case when v_paga is null then null else 'informado na importação (' || v_email || ')' end);
    v_parc := v_parc || jsonb_build_array(jsonb_build_object('id', v_pid, 'valor', round((x->>'valor')::numeric, 2), 'paga_em', v_paga));
  end loop;

  insert into contratos_instalador_externos (contrato_id, arquivo, observacoes, parcelas, importado_por)
  values (v_id, p->'arquivo', nullif(trim(coalesce(p->>'observacoes', '')), ''), v_parc, v_email);
  update instalador_acordos set status = 'contratado', contrato_id = v_id, atualizado_em = v_now
   where dossier_id = any (v_dos) and status = 'combinado' and parceiro_instalador_id = par.id;
  begin
    insert into vp_logs (modulo, acao, alvo, alvo_id, detalhe)
    values ('Contrato Instalador', 'Subiu contrato assinado fora do sistema', v_num, v_id::text, jsonb_build_object('data_assinatura', v_data, 'parcelas', v_n));
  exception when others then null; end;
  return jsonb_build_object('ok', true, 'id', v_id, 'numero_documento', v_num);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'erro', 'numero_repetido');
end $$;
revoke execute on function public.importar_contrato_instalador(jsonb) from public, anon;
grant execute on function public.importar_contrato_instalador(jsonb) to authenticated, service_role;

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
              and not exists (select 1 from jsonb_array_elements(e.parcelas) i where i->>'id' = q.id and i->>'paga_em' is not null)) then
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
revoke execute on function public.cancelar_importacao_instalador(uuid, text) from public, anon;
grant execute on function public.cancelar_importacao_instalador(uuid, text) to authenticated, service_role;

notify pgrst, 'reload schema';
