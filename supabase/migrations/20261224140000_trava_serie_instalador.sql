-- Trava do nº de série entre instaladores (pedido do Jurídico, 16/10; decisões do Gelson em 24/12/2026).
-- Um elevador só fica com UM instalador por tipo de serviço (instalação × remoção). Prende desde o envio
-- (enviado, visualizado, assinado); rascunho só avisa. Libera quando o contrato se encerra (distrato,
-- rescisão, anulação, recusa, expiração). Sem exceção por cima.

-- Como o elevador aparece num contrato: nº de série, ativo da Proposta marcado ou, se o Dossiê não tem
-- nº de série, o próprio código do Dossiê.
create or replace function public.ci_chaves_equipamento(f jsonb)
returns text[] language sql immutable set search_path = public as $$
  with man as (
    select upper(regexp_replace(v, '\s+', '', 'g')) k
      from jsonb_array_elements_text(case when jsonb_typeof(f->'equipamentosManuais') = 'array' then f->'equipamentosManuais' else '[]'::jsonb end) v
  ), det as (
    select upper(regexp_replace(coalesce(d->>'serie', ''), '\s+', '', 'g')) serie, upper(trim(coalesce(d->>'dossier', ''))) dossie
      from jsonb_array_elements(case when jsonb_typeof(f->'equipamentosDetalhe') = 'array' then f->'equipamentosDetalhe' else '[]'::jsonb end) d
  ), atv as (
    select upper(regexp_replace(coalesce(nullif(a->>'identificador', ''), a->>'codigo', ''), '\s+', '', 'g')) k
      from jsonb_array_elements(case when jsonb_typeof(f->'ativosSnapshot') = 'array' then f->'ativosSnapshot' else '[]'::jsonb end) a
     where case when jsonb_typeof(f->'ativosIndices') = 'array' then f->'ativosIndices' else '[]'::jsonb end @> jsonb_build_array(a->'indice')
  ), todas as (
    -- códigos de Dossiê digitados não são nº de série: só entram quando não há série nenhuma
    select k from man where k not like 'DOS-%'
    union select serie from det where serie <> ''
    union select dossie from det where serie = ''
    union select k from atv
    union select k from man where k like 'DOS-%'
       and not exists (select 1 from det) and not exists (select 1 from man where k not like 'DOS-%')
  )
  select coalesce(array_agg(distinct k order by k), '{}'::text[]) from todas where coalesce(k, '') <> '';
$$;

create or replace function public.ci_grupo_servico(p_modalidade text)
returns text language sql immutable set search_path = public as $$
  select case when coalesce(p_modalidade, '') like 'remocao%' then 'remocao' else 'instalacao' end $$;

create or replace function public.ci_quem_instala(p_cnpj text, p_nome text)
returns text language sql immutable set search_path = public as $$
  select coalesce(nullif(regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g'), ''), upper(trim(coalesce(p_nome, '')))) $$;

-- Contratos presos a OUTRO instalador que repetem alguma chave.
create or replace function public._ci_conflitos(p_form jsonb, p_cnpj text, p_nome text, p_exceto uuid)
returns table (chave text, contrato_id uuid, numero_documento text, instalador text, status text)
language sql stable security definer set search_path = public as $$
  with eu as (select public.ci_chaves_equipamento(p_form) chaves)
  select k.chave, c.id, c.numero_documento, c.contratada_nome, c.status
    from eu
    join contratos_instalador c on c.status in ('enviado', 'visualizado', 'assinado')
     and c.id is distinct from p_exceto
     and public.ci_grupo_servico(c.form_state->>'modalidade') = public.ci_grupo_servico(p_form->>'modalidade')
     and public.ci_quem_instala(c.contratada_cnpj, c.contratada_nome) is distinct from public.ci_quem_instala(p_cnpj, p_nome)
    cross join lateral (select unnest(public.ci_chaves_equipamento(c.form_state)) chave) k
   where k.chave = any (eu.chaves)
   order by k.chave, c.numero_documento;
$$;
revoke execute on function public._ci_conflitos(jsonb, text, text, uuid) from public, anon, authenticated;

-- Para a tela avisar antes de enviar.
create or replace function public.ci_conflitos_serie(p_form jsonb, p_cnpj text, p_nome text, p_exceto uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.vp_usuario_ativo() or not public.vp_tem_capacidade('contrato-instalador', 'ver') then
    return '[]'::jsonb;
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from public._ci_conflitos(p_form, p_cnpj, p_nome, p_exceto) x);
end $$;
revoke execute on function public.ci_conflitos_serie(jsonb, text, text, uuid) from public, anon;
grant execute on function public.ci_conflitos_serie(jsonb, text, text, uuid) to authenticated, service_role;

-- A trava em si: vale para qualquer caminho que leve o contrato a enviado/visualizado/assinado.
create or replace function public.trg_ci_trava_serie() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text; x record;
begin
  if new.status not in ('enviado', 'visualizado', 'assinado') then return new; end if;
  if tg_op = 'UPDATE' and old.status in ('enviado', 'visualizado', 'assinado') then return new; end if;
  -- dois envios ao mesmo tempo do mesmo elevador: o segundo espera o primeiro terminar
  foreach k in array public.ci_chaves_equipamento(new.form_state) loop
    perform pg_advisory_xact_lock(hashtext('ci-serie:' || k));
  end loop;
  select * into x from public._ci_conflitos(new.form_state, new.contratada_cnpj, new.contratada_nome, new.id) limit 1;
  if found then
    -- quem assina pelo link público não recebe nome de outro instalador
    if not public.vp_usuario_ativo() then
      raise exception 'Este contrato não pode seguir para assinatura agora. Fale com a Vertical Parts.';
    end if;
    raise exception 'Nº de série % já está com % no contrato %. Encerre aquele contrato (distrato, rescisão ou anulação) antes.',
      x.chave, coalesce(x.instalador, 'outro instalador'), x.numero_documento;
  end if;
  return new;
end $$;
revoke execute on function public.trg_ci_trava_serie() from public, anon, authenticated;
drop trigger if exists trg_ci_trava_serie on public.contratos_instalador;
create trigger trg_ci_trava_serie before insert or update of status on public.contratos_instalador
  for each row execute function public.trg_ci_trava_serie();

-- Aval aprovado depois que o elevador foi para outro: o envio automático é barrado pela trava, e quem
-- pediu precisa saber. Roda depois de trg_aval_resultado (ordem alfabética dos gatilhos).
create or replace function public.trg_aval_resultado_serie() returns trigger
language plpgsql security definer set search_path = public as $$
declare c contratos_instalador%rowtype; x record;
begin
  if new.tipo <> 'contratacao_mao_obra_ceo' or old.status is distinct from 'pendente' or new.status <> 'aprovada' then return new; end if;
  begin
    for c in select ci.* from contratos_instalador ci
              where ci.status = 'rascunho'
                and ci.id::text = coalesce(new.contexto->>'contratoInstaladorId', case when new.referencia_tabela = 'contratos_instalador' then new.referencia_id end) loop
      select * into x from public._ci_conflitos(c.form_state, c.contratada_cnpj, c.contratada_nome, c.id) limit 1;
      if found then
        insert into alertas (id, level, title, sub, module, resolved, destinatario_email, rota)
        values ('ci-serie-' || c.id || '-' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint, 'warning',
                'Contrato não enviado — nº de série já ocupado',
                left('O aval foi aprovado, mas ' || c.numero_documento || ' não saiu: o nº de série ' || x.chave || ' está com '
                     || coalesce(x.instalador, 'outro instalador') || ' no contrato ' || x.numero_documento || '.', 900),
                'Jurídico', false, lower(nullif(trim(new.solicitado_por), '')), '/juridico/contrato-instalador');
      end if;
    end loop;
  exception when others then null; end;
  return new;
end $$;
revoke execute on function public.trg_aval_resultado_serie() from public, anon, authenticated;
drop trigger if exists trg_aval_resultado_serie on public.decisoes_gerenciais;
create trigger trg_aval_resultado_serie after update of status on public.decisoes_gerenciais
  for each row execute function public.trg_aval_resultado_serie();

-- ci_pedir_envio: igual à versão em produção, mais a conferência do nº de série ANTES de pedir o aval.
create or replace function public.ci_pedir_envio(p_id uuid, p_nome text, p_contato text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c contratos_instalador%rowtype; d decisoes_gerenciais%rowtype; x record; digitos text := regexp_replace(coalesce(p_contato, ''), '\D', '', 'g');
begin
  if not vp_usuario_ativo() then return jsonb_build_object('ok', false, 'erro', 'sem_sessao'); end if;
  if length(digitos) < 10 then return jsonb_build_object('ok', false, 'erro', 'contato_invalido'); end if;
  select * into c from contratos_instalador where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'erro', 'nao_encontrado'); end if;
  if c.status <> 'rascunho' then return jsonb_build_object('ok', false, 'erro', 'status_' || c.status); end if;
  select * into x from public._ci_conflitos(c.form_state, c.contratada_cnpj, c.contratada_nome, c.id) limit 1;
  if found then
    return jsonb_build_object('ok', false, 'erro', 'serie_ocupada', 'chave', x.chave, 'instalador', x.instalador, 'contrato', x.numero_documento);
  end if;
  update contratos_instalador set channel = 'whatsapp', recipient = jsonb_build_object('name', coalesce(nullif(trim(p_nome), ''), c.responsavel_nome), 'contact', p_contato), atualizado_em = now()
   where id = p_id returning * into c;
  if public._ci_aval_aprovado(c) then
    select * into d from decisoes_gerenciais x2
     where x2.tipo = 'contratacao_mao_obra_ceo' and x2.status = 'aprovada'
       and (coalesce(x2.contexto->>'contratoInstaladorId', case when x2.referencia_tabela = 'contratos_instalador' then x2.referencia_id end) = c.id::text
            or (x2.numero_cotacao is not null and x2.numero_cotacao::text = nullif(c.form_state->>'numeroCotacao', ''))) order by x2.decidido_em desc nulls last limit 1;
    perform public._ci_disparar(d, c.id);
    select * into c from contratos_instalador where id = p_id;
    if c.status = 'rascunho' then return jsonb_build_object('ok', false, 'erro', 'nao_enviou'); end if;
    return jsonb_build_object('ok', true, 'estado', 'enviado');
  end if;
  return jsonb_build_object('ok', true, 'estado', 'aguardando_aval');
end $$;
revoke execute on function public.ci_pedir_envio(uuid, text, text) from public, anon;
grant execute on function public.ci_pedir_envio(uuid, text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
