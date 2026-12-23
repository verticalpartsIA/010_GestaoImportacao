-- Importar contrato de venda assinado fora do sistema — fase 1 (spec do Cleiton, 22/12/2026).
-- APLICADA em produção em 23/12/2026 com o "Confirmo" do Gelson (registro 20261223205832 contrato_venda_importado).
--
-- O que garante:
--   * os dados da importação (RG, CPF, endereço) ficam em tabela fechada; o PDF, em bucket privado sem alteração;
--   * só a função contrato_importar cria um contrato com origem 'importado' (nem o navegador logado consegue);
--   * contrato importado não cria fila de assinaturas, link, e-mail nem WhatsApp;
--   * todo importado tem Nº de cotação (sem ele a compra não seria travada);
--   * o Aval Engenharia do desenho assinado fora é um clique, com alçada própria.

alter table public.contratos_venda_equipamentos add column if not exists origem text;

create table if not exists public.contratos_venda_importados (
  id uuid primary key default gen_random_uuid(),
  contrato_id text not null unique,
  proposta_id uuid not null,
  numero_cotacao integer not null,
  proposta_criada boolean not null default false,
  proposta_status_anterior text,
  cliente_nome text not null,
  numero_original text not null,
  data_assinatura date not null,
  meio text not null check (meio in ('d4sign', 'outra', 'fisica')),
  dados jsonb not null default '{}'::jsonb,
  divergencias jsonb not null default '[]'::jsonb,
  observacao_juridico text,
  valor_total numeric not null check (valor_total > 0),
  parcelas jsonb not null,
  sinal_pago boolean not null default false,
  equipamento_comprado boolean not null default false,
  arquivos jsonb not null,
  contrato_sha256 text not null,
  desenho_modo text not null check (desenho_modo in ('mesmo_pdf', 'separado', 'cadastrado', 'sem_desenho')),
  desenho_ids jsonb not null default '[]'::jsonb,
  desenho_paginas text,
  eng_aval_em timestamptz,
  eng_aval_por text,
  eng_divergencia text,
  eng_divergencia_em timestamptz,
  eng_divergencia_por text,
  importado_em timestamptz not null default now(),
  importado_por text not null,
  cancelado_em timestamptz,
  cancelado_por text,
  cancelado_motivo text
);
create unique index if not exists contratos_venda_importados_sha_uniq
  on public.contratos_venda_importados (contrato_sha256) where cancelado_em is null;
create index if not exists contratos_venda_importados_cotacao_idx
  on public.contratos_venda_importados (numero_cotacao) where cancelado_em is null;

/* Quem vê os dados e os PDFs: quem importa, o Jurídico, os avais e a Engenharia que dá o aval. */
create or replace function public.vp_ve_contrato_importado()
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select public.vp_usuario_ativo() and (
       public.vp_tem_capacidade('juridico', 'ver') or public.vp_tem_capacidade('juridico', 'importar_contrato')
    or public.vp_tem_capacidade('aval-juridico', 'ver') or public.vp_tem_capacidade('aval-financeiro', 'ver')
    or public.vp_tem_capacidade('eng-projeto-elevadores', 'aval_externo'))
$function$;
revoke all on function public.vp_ve_contrato_importado() from public, anon;
grant execute on function public.vp_ve_contrato_importado() to authenticated;

alter table public.contratos_venda_importados enable row level security;
revoke all on public.contratos_venda_importados from anon, authenticated;
grant select on public.contratos_venda_importados to authenticated;
drop policy if exists cvi_leitura on public.contratos_venda_importados;
create policy cvi_leitura on public.contratos_venda_importados for select to authenticated
  using (public.vp_ve_contrato_importado());

/* Resumo sem dado pessoal, para o gate da compra e os selos (qualquer usuário ativo). */
create or replace function public.contrato_importado_resumo(p_cotacao integer default null)
 returns table (id uuid, contrato_id text, proposta_id uuid, numero_cotacao integer, cliente_nome text,
                numero_original text, data_assinatura date, desenho_modo text, desenho_ids jsonb, desenho_paginas text,
                eng_aval_em timestamptz, eng_aval_por text, eng_divergencia text, equipamento_comprado boolean, importado_em timestamptz)
 language sql stable security definer set search_path to 'public'
as $function$
  select i.id, i.contrato_id, i.proposta_id, i.numero_cotacao, i.cliente_nome, i.numero_original, i.data_assinatura,
         i.desenho_modo, i.desenho_ids, i.desenho_paginas, i.eng_aval_em, i.eng_aval_por, i.eng_divergencia,
         i.equipamento_comprado, i.importado_em
    from public.contratos_venda_importados i
   where public.vp_usuario_ativo() and i.cancelado_em is null
     and (p_cotacao is null or i.numero_cotacao = p_cotacao)
$function$;
revoke all on function public.contrato_importado_resumo(integer) from public, anon;
grant execute on function public.contrato_importado_resumo(integer) to authenticated;

/* O navegador não cria, altera nem apaga contrato importado: só as funções daqui. */
create or replace function public.trg_cv_importado_guarda()
 returns trigger language plpgsql set search_path to 'public'
as $function$
begin
  if current_user in ('authenticated', 'anon') then
    if (tg_op = 'INSERT' and new.origem is not null)
       or (tg_op = 'UPDATE' and (old.origem is not null or new.origem is distinct from old.origem))
       or (tg_op = 'DELETE' and old.origem is not null) then
      raise exception 'Contrato importado só muda pela importação (cancelar a importação).' using errcode = '42501';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $function$;
drop trigger if exists trg_cv_importado_guarda on public.contratos_venda_equipamentos;
create trigger trg_cv_importado_guarda before insert or update or delete on public.contratos_venda_equipamentos
  for each row execute function public.trg_cv_importado_guarda();

/* Contrato importado já está assinado: não cria fila da VerticalParts nem avisa. */
drop trigger if exists trg_cv_fila_vendedora on public.contratos_venda_equipamentos;
create trigger trg_cv_fila_vendedora after insert or update of status on public.contratos_venda_equipamentos
  for each row when (new.origem is null) execute function public.trg_cv_fila_vendedora();
drop trigger if exists trg_cv_fila_aviso on public.contratos_venda_equipamentos;
create trigger trg_cv_fila_aviso after insert or update of status on public.contratos_venda_equipamentos
  for each row when (new.origem is null) execute function public.trg_cv_fila_aviso();

create or replace function public.contrato_importar(p jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_email text := public.vp_email();
  v_prop public.propostas;
  v_prop_id uuid := nullif(p->>'proposta_id', '')::uuid;
  v_criada boolean := false;
  v_status_ant text;
  v_cot integer;
  v_contrato text := 'CVE-IMP-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  v_num text;
  v_base text;
  v_n int := 1;
  v_total numeric := (p->>'valor_total')::numeric;
  v_soma numeric;
  v_data date := (p->>'data_assinatura')::date;
  v_nome text := btrim(coalesce(p->'dados'->'comprador'->>'nome', ''));
  v_doc text := regexp_replace(coalesce(p->'dados'->'comprador'->>'documento', ''), '\D', '', 'g');
  v_sha text;
  v_arq jsonb;
  v_modo text := p->>'desenho_modo';
  v_ids jsonb := coalesce(p->'desenho_ids', '[]'::jsonb);
  v_import uuid;
  v_numero integer;
begin
  if not (public.vp_usuario_ativo() and public.vp_tem_capacidade('juridico', 'importar_contrato')) then
    raise exception 'Sem alçada para importar contrato assinado.' using errcode = '42501';
  end if;

  if v_nome = '' or length(v_doc) not in (11, 14) then raise exception 'Comprador sem nome ou CNPJ/CPF.'; end if;
  if btrim(coalesce(p->>'numero_original', '')) = '' then raise exception 'Informe o número original do contrato.'; end if;
  if v_data is null or v_data > (now() at time zone 'America/Sao_Paulo')::date then raise exception 'Data de assinatura inválida.'; end if;
  if v_total is null or v_total <= 0 then raise exception 'Valor total inválido.'; end if;
  if jsonb_typeof(p->'parcelas') is distinct from 'array' or jsonb_array_length(p->'parcelas') = 0 then raise exception 'Informe as parcelas.'; end if;
  select coalesce(sum((x->>'valor')::numeric), 0) into v_soma from jsonb_array_elements(p->'parcelas') x;
  if round(v_soma, 2) <> round(v_total, 2) and length(btrim(coalesce(p->'dados'->>'justificativa_parcelas', ''))) < 10 then
    raise exception 'A soma das parcelas difere do valor total: justifique.';
  end if;

  select a into v_arq from jsonb_array_elements(p->'arquivos') a where a->>'papel' = 'contrato' limit 1;
  v_sha := lower(v_arq->>'sha256');
  if v_arq is null or v_sha !~ '^[0-9a-f]{64}$' then raise exception 'Anexe o PDF do contrato assinado.'; end if;
  if exists (select 1 from jsonb_array_elements(p->'arquivos') a
              where not exists (select 1 from storage.objects o where o.bucket_id = 'contratos-importados' and o.name = a->>'path')) then
    raise exception 'Arquivo não encontrado no armazenamento. Anexe de novo.';
  end if;
  if exists (select 1 from contratos_venda_importados where contrato_sha256 = v_sha and cancelado_em is null) then
    raise exception 'Este mesmo arquivo já foi importado.';
  end if;

  if v_modo = 'cadastrado' and (jsonb_array_length(v_ids) = 0 or exists (
       select 1 from jsonb_array_elements_text(v_ids) d
        where not exists (select 1 from projetos_elevador_desenhos x where x.id::text = d and x.excluido_em is null))) then
    raise exception 'Desenho selecionado não existe.';
  end if;
  if v_modo = 'separado' and not exists (select 1 from jsonb_array_elements(p->'arquivos') a where a->>'papel' = 'desenho') then
    raise exception 'Anexe o PDF do desenho.';
  end if;

  /* Proposta: vincula pelo ID interno; sem proposta, cria o registro legado. */
  if v_prop_id is not null then
    select * into v_prop from propostas where id = v_prop_id for update;
    if v_prop.id is null then raise exception 'Proposta não encontrada.'; end if;
    if v_prop.status in ('cancelada', 'recusada') then raise exception 'Proposta cancelada ou recusada não pode receber contrato.'; end if;
    if exists (select 1 from contratos_venda_equipamentos c where c.proposta_id = v_prop_id
                and c.status not in ('recusado', 'expirado', 'em_preenchimento')) then
      raise exception 'Esta proposta já tem contrato.';
    end if;
    v_status_ant := v_prop.status;
    v_cot := v_prop.numero_cotacao;
  end if;

  if v_cot is null then
    v_cot := nextval('public.formulario_elevador_numero_cotacao_seq');
  end if;

  if v_prop_id is null then
    lock table propostas in share row exclusive mode;
    select coalesce(max(numero), 0) + 1 into v_numero from propostas;
    v_criada := true;
    v_prop_id := gen_random_uuid();
    insert into propostas (id, numero, numero_documento, titulo, status, vigencia, valor_total, numero_cotacao, aprovada_em, data_json)
    values (v_prop_id, v_numero, 'LEGADO-' || v_numero, v_nome, 'aprovada', 'vigente', v_total, v_cot, v_data::timestamptz,
            jsonb_build_object('origem', 'contrato_importado', 'cliente',
              jsonb_build_object('nome', v_nome, 'cnpj', case when length(v_doc) = 14 then v_doc end, 'cpf', case when length(v_doc) = 11 then v_doc end)));
  else
    update propostas set numero_cotacao = v_cot, status = 'aprovada', aprovada_em = coalesce(aprovada_em, v_data::timestamptz),
                         atualizado_em = now()
     where id = v_prop_id;
  end if;
  select * into v_prop from propostas where id = v_prop_id;

  v_base := 'VPCV-' || lpad(v_cot::text, 4, '0');
  v_num := v_base;
  while exists (select 1 from contratos_venda_equipamentos where numero_documento = v_num) loop
    v_n := v_n + 1; v_num := v_base || '-' || v_n;
  end loop;

  insert into contratos_venda_equipamentos (id, numero_documento, origem, status, proposta_id, client, titulo, value, valor_total_num,
        issued_date, signed_at, comprador_razao_social, comprador_cnpj, responsavel_nome, responsavel_cpf, objeto_resumo,
        tipo_contrato, form_state, log)
  values (v_contrato, v_num, 'importado', 'assinado', v_prop_id, v_nome, v_nome, round(v_total), v_total,
        v_data, v_data::timestamptz, v_nome, v_doc, p->'dados'->'representante'->>'nome', p->'dados'->'representante'->>'cpf',
        left(p->'dados'->'equipamentos'->0->>'descricao', 300), 'cliente',
        jsonb_build_object('d0_assinatura', v_data, 'comprador', jsonb_build_object('tipoPessoa', p->'dados'->'comprador'->>'tipoPessoa')),
        jsonb_build_array(jsonb_build_object('em', now(), 'acao', 'Contrato assinado fora do sistema importado', 'por', v_email)));

  /* Avais (a proposta legada já os abre pelo gatilho; proposta antiga pode ter avais sem o Nº). */
  insert into avais_financeiros (numero_cotacao, proposta_id, numero_documento, cliente_nome, valor_total, status)
  values (v_cot, v_prop_id, v_prop.numero_documento, v_nome, v_total, 'pendente_consulta')
  on conflict (proposta_id) where proposta_id is not null do nothing;
  insert into avais_juridicos (proposta_id, numero_cotacao, numero_documento, cliente_nome, status)
  values (v_prop_id, v_cot, v_prop.numero_documento, v_nome, 'pendente')
  on conflict (proposta_id) where proposta_id is not null do nothing;
  update avais_financeiros set numero_cotacao = v_cot, contrato_venda_id = v_contrato, atualizado_em = now() where proposta_id = v_prop_id;
  update avais_juridicos set numero_cotacao = v_cot, contrato_venda_id = v_contrato, atualizado_em = now() where proposta_id = v_prop_id;
  -- reimportação depois de um cancelamento: a reprovação gravada pelo cancelamento não vale para o novo contrato
  update avais_juridicos set status = 'pendente', aval = null
   where proposta_id = v_prop_id and status = 'reprovado' and aval->>'observacoes' like 'Importação cancelada:%';

  insert into contratos_venda_importados (contrato_id, proposta_id, numero_cotacao, proposta_criada, proposta_status_anterior,
        cliente_nome, numero_original, data_assinatura, meio, dados, divergencias, observacao_juridico, valor_total, parcelas,
        sinal_pago, equipamento_comprado, arquivos, contrato_sha256, desenho_modo, desenho_ids, desenho_paginas, importado_por)
  values (v_contrato, v_prop_id, v_cot, v_criada, v_status_ant, v_nome, btrim(p->>'numero_original'), v_data, p->>'meio',
        coalesce(p->'dados', '{}'::jsonb), coalesce(p->'divergencias', '[]'::jsonb), nullif(btrim(coalesce(p->>'observacao_juridico', '')), ''),
        v_total, p->'parcelas', coalesce((p->>'sinal_pago')::boolean, false), coalesce((p->>'equipamento_comprado')::boolean, false),
        p->'arquivos', v_sha, v_modo, case when v_modo = 'cadastrado' then v_ids else '[]'::jsonb end,
        nullif(btrim(coalesce(p->>'desenho_paginas', '')), ''), v_email)
  returning id into v_import;

  insert into alertas (id, level, title, sub, module, resolved)
  values ('cv-importado-' || v_import::text, 'info', 'Cotação Nº ' || v_cot || ' — contrato assinado importado',
          v_nome || ' · Falta o Aval Jurídico' ||
          case when v_modo = 'sem_desenho' then ' e o Projeto de Instalação.' else ' e o Aval da Engenharia (em "Projeto de Elevadores").' end,
          'Engenharia', false)
  on conflict (id) do nothing;

  return jsonb_build_object('id', v_import, 'contrato_id', v_contrato, 'numero_documento', v_num, 'numero_cotacao', v_cot, 'proposta_id', v_prop_id);
end $function$;

create or replace function public.contrato_importado_dar_aval(p_id uuid)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare i public.contratos_venda_importados;
begin
  if not (public.vp_usuario_ativo() and public.vp_tem_capacidade('eng-projeto-elevadores', 'aval_externo')) then
    raise exception 'Sem alçada para dar o aval da Engenharia.' using errcode = '42501';
  end if;
  select * into i from contratos_venda_importados where id = p_id for update;
  if i.id is null or i.cancelado_em is not null then raise exception 'Importação não encontrada.'; end if;
  if i.desenho_modo = 'sem_desenho' then raise exception 'Contrato sem desenho assinado: o cliente assina o projeto pelo sistema.'; end if;
  if i.eng_aval_em is not null then return; end if;
  update contratos_venda_importados
     set eng_aval_em = now(), eng_aval_por = public.vp_email(), eng_divergencia = null, eng_divergencia_em = null, eng_divergencia_por = null
   where id = p_id;
  perform public.fn_avais_notificar_ok(i.proposta_id);
end $function$;

create or replace function public.contrato_importado_divergencia(p_id uuid, p_motivo text)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare i public.contratos_venda_importados;
begin
  if not (public.vp_usuario_ativo() and public.vp_tem_capacidade('eng-projeto-elevadores', 'aval_externo')) then
    raise exception 'Sem alçada para apontar divergência.' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_motivo, ''))) < 10 then raise exception 'Explique a divergência (10 letras ou mais).'; end if;
  select * into i from contratos_venda_importados where id = p_id for update;
  if i.id is null or i.cancelado_em is not null then raise exception 'Importação não encontrada.'; end if;
  update contratos_venda_importados
     set eng_divergencia = btrim(p_motivo), eng_divergencia_em = now(), eng_divergencia_por = public.vp_email(), eng_aval_em = null, eng_aval_por = null
   where id = p_id;
  insert into alertas (id, level, title, sub, module, resolved)
  values ('cv-importado-diverg-' || p_id::text || '-' || extract(epoch from now())::bigint, 'warning',
          'Cotação Nº ' || i.numero_cotacao || ' — Engenharia apontou divergência no contrato importado',
          i.cliente_nome || ' · ' || btrim(p_motivo), 'Jurídico', false);
end $function$;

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
  update alertas set resolved = true where id in ('cv-importado-' || p_id::text, 'avais-ok-' || i.proposta_id::text, 'compra-liberada-' || i.proposta_id::text);
end $function$;

revoke all on function public.contrato_importar(jsonb) from public, anon;
revoke all on function public.contrato_importado_dar_aval(uuid) from public, anon;
revoke all on function public.contrato_importado_divergencia(uuid, text) from public, anon;
revoke all on function public.contrato_importado_cancelar(uuid, text) from public, anon;
grant execute on function public.contrato_importar(jsonb) to authenticated;
grant execute on function public.contrato_importado_dar_aval(uuid) to authenticated;
grant execute on function public.contrato_importado_divergencia(uuid, text) to authenticated;
grant execute on function public.contrato_importado_cancelar(uuid, text) to authenticated;

/* Aviso "Avais OK" (20261011110000): o desenho assinado fora, com aval da Engenharia, conta como assinado. */
create or replace function public.fn_avais_notificar_ok(p_proposta_id uuid)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare af record; aj record; v_margem numeric; v_ref text; v_cli text; v_falta text[] := '{}';
        v_proj_total int := 0; v_proj_ass int := 0; v_precisa_ceo boolean; v_ceo_ok boolean;
        v_ext_total int := 0; v_ext_ass int := 0; v_ja_comprou boolean := false;
begin
  if p_proposta_id is null then return; end if;
  select * into af from avais_financeiros where proposta_id = p_proposta_id;
  select * into aj from avais_juridicos where proposta_id = p_proposta_id;
  if af.id is null or aj.id is null then return; end if;
  if not coalesce(af.aval_pagamento_confirmado, false) or aj.status <> 'aprovado' then return; end if;

  if af.numero_cotacao is not null then
    select coalesce((pz.resultado_v2->'precificacao'->>'margemEfetivaPct')::numeric, (pz.resultado->>'margemFinalPct')::numeric)
      into v_margem from precificacoes_elevador pz where pz.numero_cotacao = af.numero_cotacao
     order by (pz.status = 'finalizado') desc, pz.updated_at desc limit 1;
    select count(*), count(*) filter (where exists (
             select 1 from documento_signatarios s
              where s.documento_tipo = 'projeto_instalacao' and s.documento_id = d.id::text and s.status = 'assinado')
           or exists (select 1 from contratos_venda_importados i
              where i.numero_cotacao = af.numero_cotacao and i.cancelado_em is null and i.eng_aval_em is not null
                and i.desenho_ids ? d.id::text))
      into v_proj_total, v_proj_ass
      from projetos_elevador_desenhos d
     where d.numero_cotacao = af.numero_cotacao and d.tipo_documento = 'projeto_instalacao' and d.excluido_em is null;
    select count(*) filter (where desenho_modo in ('mesmo_pdf', 'separado')),
           count(*) filter (where desenho_modo in ('mesmo_pdf', 'separado') and eng_aval_em is not null),
           coalesce(bool_or(equipamento_comprado), false)
      into v_ext_total, v_ext_ass, v_ja_comprou
      from contratos_venda_importados where numero_cotacao = af.numero_cotacao and cancelado_em is null;
    v_proj_total := v_proj_total + v_ext_total;
    v_proj_ass := v_proj_ass + v_ext_ass;
  end if;
  if v_ja_comprou then return; end if;   -- equipamento já comprado fora: não há compra a liberar

  v_precisa_ceo := v_margem is null or v_margem < 0.15;
  v_ceo_ok := af.aprovacao_ceo_em is not null or exists (
    select 1 from decisoes_gerenciais g
     where g.tipo = 'compra_equipamento_ceo' and g.numero_cotacao = af.numero_cotacao and g.status = 'aprovada');

  if v_proj_total = 0 then v_falta := v_falta || 'o Projeto de Instalação (ainda não salvo em "Projeto de Elevadores")'::text;
  elsif v_proj_ass < v_proj_total then v_falta := v_falta || ('a assinatura do Projeto de Instalação pelo cliente (' || v_proj_ass || ' de ' || v_proj_total || ')')::text;
  end if;
  if v_precisa_ceo and not v_ceo_ok then
    v_falta := v_falta || ('a aprovação do CEO (margem ' || coalesce(round(v_margem * 100, 1)::text || '%', 'desconhecida') || ')')::text;
  end if;

  v_ref := coalesce('Cotação Nº ' || af.numero_cotacao::text, 'Proposta ' || af.numero_documento, 'Proposta');
  v_cli := coalesce(af.cliente_nome, '—');

  insert into alertas (id, level, title, sub, module, resolved)
  values ('avais-ok-' || p_proposta_id::text, 'info', v_ref || ' — Avais Financeiro e Jurídico OK',
          v_cli || ' · Aval de Pagamento e Aval Jurídico aprovados.' ||
          case when cardinality(v_falta) = 0 then ' A compra na China está liberada.'
               else ' Para liberar a compra ainda falta: ' || array_to_string(v_falta, '; ') || '.' end,
          'Financeiro', false)
  on conflict (id) do nothing;

  if cardinality(v_falta) = 0 then
    insert into alertas (id, level, title, sub, module, resolved)
    values ('compra-liberada-' || p_proposta_id::text, 'info', v_ref || ' — Compra ao fornecedor liberada',
            v_cli || ' · Aval de Pagamento, Aval Jurídico e Projeto de Instalação assinado' ||
            case when v_precisa_ceo then ', mais a aprovação do CEO' else '' end || '. Já dá para "Decidir comprar".',
            'Financeiro', false)
    on conflict (id) do nothing;
    update alertas set resolved = true where id = 'avais-ok-' || p_proposta_id::text and not resolved;
  end if;
end; $function$;
revoke all on function public.fn_avais_notificar_ok(uuid) from public, anon, authenticated;

/* Bucket privado: entra PDF, ninguém troca; só apaga o envio que não virou importação. */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contratos-importados', 'contratos-importados', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;
drop policy if exists cvi_arquivo_ler on storage.objects;
create policy cvi_arquivo_ler on storage.objects for select to authenticated
  using (bucket_id = 'contratos-importados' and public.vp_ve_contrato_importado());
drop policy if exists cvi_arquivo_subir on storage.objects;
create policy cvi_arquivo_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'contratos-importados' and public.vp_tem_capacidade('juridico', 'importar_contrato'));
drop policy if exists cvi_arquivo_apagar_orfao on storage.objects;
create policy cvi_arquivo_apagar_orfao on storage.objects for delete to authenticated
  using (bucket_id = 'contratos-importados' and public.vp_tem_capacidade('juridico', 'importar_contrato')
         and not exists (select 1 from public.contratos_venda_importados i, jsonb_array_elements(i.arquivos) a
                          where a->>'path' = storage.objects.name));
