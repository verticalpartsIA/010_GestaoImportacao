-- Rescisão UNILATERAL do Contrato do Instalador (vpsistema#86, 24/12/2026).
-- O instalador desiste, abandona ou não assina o distrato: a VerticalParts rescinde sozinha
-- com Notificação Extrajudicial. Vale na emissão; o envio (por fora) é só registrado.
-- Decisões do Gelson: emite só quem tem 'contrato-instalador.rescindir' (ou administrador);
-- o sistema não cobra multa nem envia nada ao instalador.

create table public.contratos_instalador_rescisoes (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null unique references public.contratos_instalador(id),
  numero_documento text not null,
  motivo_tipo text not null check (motivo_tipo = any (array['desistencia','abandono','atraso','defeito','outro'])),
  motivo text not null,
  clausulas jsonb not null default '[]'::jsonb,
  texto text not null,
  valores jsonb not null default '{}'::jsonb,
  parcelas_removidas jsonb not null default '[]'::jsonb,
  data_eficacia date not null,
  envios jsonb not null default '[]'::jsonb,
  criado_por text not null,
  criado_em timestamptz not null default now()
);

-- Nasce fechada: leitura para quem vê o módulo; gravação só pelas funções abaixo.
alter table public.contratos_instalador_rescisoes enable row level security;
revoke all on public.contratos_instalador_rescisoes from anon, authenticated;
grant select on public.contratos_instalador_rescisoes to authenticated;
create policy cir_select on public.contratos_instalador_rescisoes for select to authenticated
  using (public.vp_usuario_ativo() and public.vp_tem_capacidade('contrato-instalador', 'ver'));

alter table public.contratos_instalador drop constraint contratos_instalador_status_check;
alter table public.contratos_instalador add constraint contratos_instalador_status_check
  check (status = any (array['rascunho','enviado','visualizado','assinado','recusado','expirado','distratado','rescindido']));

-- Rescindido é final: nenhuma outra função (anular, editar, reenviar) tira o contrato desse estado.
create or replace function public.trg_ci_rescindido_final() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.status = 'rescindido' and new.status is distinct from 'rescindido' then
    raise exception 'Contrato rescindido não muda mais de situação.';
  end if;
  return new;
end $$;
create trigger trg_ci_rescindido_final before update of status on public.contratos_instalador
  for each row execute function public.trg_ci_rescindido_final();

create or replace function public.rescindir_contrato_instalador(
  p_contrato_id uuid, p_motivo_tipo text, p_motivo text, p_clausulas jsonb, p_texto text, p_valores jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c contratos_instalador%rowtype; v_now timestamptz := now(); v_id uuid := gen_random_uuid(); v_parc jsonb; v_num text;
begin
  if not public.vp_usuario_ativo() then return jsonb_build_object('ok', false, 'erro', 'sem_sessao'); end if;
  if not public.vp_tem_capacidade('contrato-instalador', 'rescindir') then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if length(trim(coalesce(p_motivo, ''))) < 10 then return jsonb_build_object('ok', false, 'erro', 'motivo_curto'); end if;
  if coalesce(p_motivo_tipo, '') not in ('desistencia','abandono','atraso','defeito','outro') then return jsonb_build_object('ok', false, 'erro', 'motivo_tipo'); end if;
  if jsonb_typeof(p_clausulas) is distinct from 'array' or jsonb_array_length(p_clausulas) = 0 then return jsonb_build_object('ok', false, 'erro', 'sem_clausula'); end if;
  if length(trim(coalesce(p_texto, ''))) < 200 then return jsonb_build_object('ok', false, 'erro', 'texto_curto'); end if;
  select * into c from contratos_instalador where id = p_contrato_id for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  if c.status <> 'assinado' then return jsonb_build_object('ok', false, 'erro', 'nao_assinado'); end if;
  -- distrato já assinado pelo instalador está em andamento: não se atropela
  if exists (select 1 from contratos_instalador_distratos where contrato_id = c.id and status = 'assinado') then
    return jsonb_build_object('ok', false, 'erro', 'distrato_assinado');
  end if;
  v_num := c.numero_documento || '-RESCISAO';

  select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb) into v_parc from contrato_instalador_parcelas p where p.contrato_id = c.id and p.status = 'pendente';

  insert into contratos_instalador_rescisoes (id, contrato_id, numero_documento, motivo_tipo, motivo, clausulas, texto, valores, parcelas_removidas, data_eficacia, criado_por)
  values (v_id, c.id, v_num, p_motivo_tipo, trim(p_motivo), p_clausulas, p_texto, coalesce(p_valores, '{}'::jsonb), v_parc,
          (v_now at time zone 'America/Sao_Paulo')::date, public.vp_email());

  update contratos_instalador set status = 'rescindido', atualizado_em = v_now,
         log = coalesce(log, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', 'rescindido', 'at', v_now,
               'meta', jsonb_build_object('rescisao_id', v_id, 'motivo', trim(p_motivo), 'nome', public.vp_email())))
   where id = c.id;

  delete from contrato_instalador_parcelas where contrato_id = c.id and status = 'pendente';
  update instalador_acordos set status = 'combinado', contrato_id = null, atualizado_em = v_now where contrato_id = c.id and status = 'contratado';
  update eventos_outbox set status = 'falha', ultimo_erro = 'contrato rescindido' where status = 'pendente' and entidade->>'id' = c.id::text;

  -- assinaturas ainda pendentes (do contrato e de um distrato em aberto) deixam de valer
  update documento_signatarios set status = 'expirado', atualizado_em = v_now,
         audit = coalesce(audit, '{}'::jsonb) || jsonb_build_object('cancelada_por_rescisao_em', v_now)
   where ((documento_tipo = 'contrato_instalador' and documento_id = c.id::text)
       or (documento_tipo = 'distrato_instalador' and documento_id in (select id::text from contratos_instalador_distratos where contrato_id = c.id)))
     and status not in ('assinado', 'expirado');
  update contratos_instalador_distratos set status = 'expirado', expires_at = v_now, atualizado_em = v_now,
         log = log || jsonb_build_array(jsonb_build_object('status', 'expirado', 'at', v_now, 'meta', jsonb_build_object('motivo', 'contrato rescindido')))
   where contrato_id = c.id and status in ('rascunho', 'enviado', 'visualizado');

  begin
    insert into alertas (id, level, title, sub, module, resolved, destinatario_email, rota)
    values ('ci-rescisao-' || v_id, 'warning', 'Contrato rescindido — ' || c.numero_documento,
            left('Rescisão unilateral de ' || coalesce(c.contratada_nome, 'instalador') || ' por ' || public.vp_email() || ': ' || trim(p_motivo), 900),
            'Jurídico', false, 'diego@verticalparts.com.br', '/juridico/contrato-instalador');
  exception when others then null; end;
  begin
    insert into vp_logs (modulo, acao, alvo, alvo_id, detalhe)
    values ('Contrato Instalador', 'Rescindiu unilateralmente o contrato', c.numero_documento, c.id::text,
            jsonb_build_object('rescisao_id', v_id, 'motivo_tipo', p_motivo_tipo, 'motivo', trim(p_motivo), 'parcelas_removidas', jsonb_array_length(v_parc)));
  exception when others then null; end;
  return jsonb_build_object('ok', true, 'id', v_id, 'numero_documento', v_num, 'parcelas_removidas', jsonb_array_length(v_parc));
end $$;
revoke execute on function public.rescindir_contrato_instalador(uuid, text, text, jsonb, text, jsonb) from public, anon;
grant execute on function public.rescindir_contrato_instalador(uuid, text, text, jsonb, text, jsonb) to authenticated, service_role;

-- O envio é feito por fora (e-mail/WhatsApp): aqui só se registra quando e por onde.
create or replace function public.registrar_envio_rescisao(p_id uuid, p_data date, p_canal text, p_obs text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r contratos_instalador_rescisoes%rowtype;
begin
  if not public.vp_usuario_ativo() then return jsonb_build_object('ok', false, 'erro', 'sem_sessao'); end if;
  if not public.vp_tem_capacidade('contrato-instalador', 'rescindir') then return jsonb_build_object('ok', false, 'erro', 'sem_permissao'); end if;
  if coalesce(p_canal, '') not in ('email', 'whatsapp', 'correio', 'cartorio', 'maos') then return jsonb_build_object('ok', false, 'erro', 'canal'); end if;
  if p_data is null or p_data > (now() at time zone 'America/Sao_Paulo')::date then return jsonb_build_object('ok', false, 'erro', 'data'); end if;
  update contratos_instalador_rescisoes set envios = envios || jsonb_build_array(jsonb_build_object(
           'data', p_data, 'canal', p_canal, 'obs', nullif(trim(coalesce(p_obs, '')), ''), 'por', public.vp_email(), 'registrado_em', now()))
   where id = p_id returning * into r;
  if not found then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  begin
    insert into vp_logs (modulo, acao, alvo, alvo_id, detalhe)
    values ('Contrato Instalador', 'Registrou o envio da notificação de rescisão', r.numero_documento, r.contrato_id::text,
            jsonb_build_object('data', p_data, 'canal', p_canal));
  exception when others then null; end;
  return jsonb_build_object('ok', true, 'rec', to_jsonb(r));
end $$;
revoke execute on function public.registrar_envio_rescisao(uuid, date, text, text) from public, anon;
grant execute on function public.registrar_envio_rescisao(uuid, date, text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
