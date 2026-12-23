-- Importar contrato assinado — correções da revisão do PR #1522 (sobre 20261223150000, já aplicada).
-- APLICADA em produção em 23/12/2026 com o "Confirmo" do Gelson (registro 20261223221845 contrato_importado_correcoes).
--   * desenho cadastrado de outra cotação é recusado; o sem Nº passa a ser da cotação do contrato;
--   * o Aval Financeiro passa a mostrar o valor e o comprador do contrato assinado (cancelar devolve os anteriores).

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
  v_af record;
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

  /* Desenho já cadastrado: precisa ser desta cotação. Sem Nº, passa a ser dela (senão o aval não aparece). */
  if v_modo = 'cadastrado' then
    if exists (select 1 from projetos_elevador_desenhos x, jsonb_array_elements_text(v_ids) d
                where x.id::text = d and x.numero_cotacao is not null and x.numero_cotacao <> v_cot) then
      raise exception 'O desenho selecionado é de outra cotação. Escolha o desenho desta cotação ou anexe o PDF assinado.';
    end if;
    update projetos_elevador_desenhos x set numero_cotacao = v_cot
     where x.numero_cotacao is null and x.id::text in (select jsonb_array_elements_text(v_ids));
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
  /* Vale o contrato assinado: o Financeiro analisa o valor e o comprador dele (o anterior fica para o cancelamento). */
  select valor_total, cliente_nome into v_af from avais_financeiros where proposta_id = v_prop_id;
  update avais_financeiros set numero_cotacao = v_cot, contrato_venda_id = v_contrato, valor_total = v_total, cliente_nome = v_nome,
                               atualizado_em = now() where proposta_id = v_prop_id;
  update avais_juridicos set numero_cotacao = v_cot, contrato_venda_id = v_contrato, atualizado_em = now() where proposta_id = v_prop_id;
  -- reimportação depois de um cancelamento: a reprovação gravada pelo cancelamento não vale para o novo contrato
  update avais_juridicos set status = 'pendente', aval = null
   where proposta_id = v_prop_id and status = 'reprovado' and aval->>'observacoes' like 'Importação cancelada:%';

  insert into contratos_venda_importados (contrato_id, proposta_id, numero_cotacao, proposta_criada, proposta_status_anterior,
        cliente_nome, numero_original, data_assinatura, meio, dados, divergencias, observacao_juridico, valor_total, parcelas,
        sinal_pago, equipamento_comprado, arquivos, contrato_sha256, desenho_modo, desenho_ids, desenho_paginas, importado_por)
  values (v_contrato, v_prop_id, v_cot, v_criada, v_status_ant, v_nome, btrim(p->>'numero_original'), v_data, p->>'meio',
        coalesce(p->'dados', '{}'::jsonb) || jsonb_build_object('aval_anterior', jsonb_build_object('valor_total', v_af.valor_total, 'cliente_nome', v_af.cliente_nome)),
        coalesce(p->'divergencias', '[]'::jsonb), nullif(btrim(coalesce(p->>'observacao_juridico', '')), ''),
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
end $function$;
