-- Cotações de Varejo: o fornecedor SINALIZA "tenho o certificado" (pedido da compradora, COTV-0027, 02/12/2026).
-- Vários fornecedores só enviam o certificado depois da aprovação e do pagamento inicial. Em vez do anexo obrigatório, o item que
-- exige certificado aceita a resposta quando o fornecedor sinaliza que possui o certificado (o portal mostra o compromisso em inglês
-- e o servidor grava o aceite com data/hora). O anexo continua possível e, se existir, também vale (respostas antigas).
-- Aditiva. As duas RPCs públicas são recriadas a partir de 20261111180000; o resto é idêntico.

alter table public.iv_cotacao_respostas add column if not exists tem_certificado boolean not null default false;
alter table public.iv_cotacao_respostas add column if not exists compromisso_certificado_em timestamptz;
-- Respostas que já tinham o arquivo anexado contam como "tem certificado" (sem data de aceite: não houve pop-up).
update public.iv_cotacao_respostas set tem_certificado = true where certificado_url is not null and tem_certificado = false;

create or replace function public.public_ivc_obter(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c iv_cotacao_convites%rowtype; l iv_cotacao_lotes%rowtype;
begin
  if coalesce(length(p_token), 0) < 8 then return null; end if;
  select * into c from iv_cotacao_convites where token = p_token;
  if not found or c.status = 'rascunho' then return null; end if;
  select * into l from iv_cotacao_lotes where id = c.lote_id;
  if not found or l.status = 'rascunho' then return null; end if;
  return jsonb_build_object(
    'convite', jsonb_build_object('id', c.id, 'fornecedor_nome', c.fornecedor_nome, 'idioma', c.idioma, 'moeda', c.moeda,
                                  'status', c.status, 'rodada', c.rodada, 'respondido_em', c.respondido_em),
    'lote', jsonb_build_object('numero', l.numero, 'status', l.status, 'encerrado', l.status <> 'em_cotacao'),
    'itens', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'codigo', i.codigo, 'descricao', i.descricao, 'unidade', i.unidade,
                         'quantidade', i.quantidade_pedida, 'obs_vp', i.obs_vp, 'foto_url', i.foto_url, 'foto_url2', i.foto_url2,
                         'fotos_manuais', i.fotos_manuais, 'exige_certificado', i.exige_certificado) order by i.ordem, i.codigo)
                         from iv_cotacao_itens i where i.lote_id = l.id and i.removido_em is null), '[]'::jsonb),
    'respostas', coalesce((select jsonb_agg(jsonb_build_object('item_id', r.item_id, 'faixas', r.faixas, 'lead_time_dias', r.lead_time_dias,
                         'moq', r.moq, 'obs', r.obs, 'foto_fornecedor', r.foto_fornecedor, 'fotos_fornecedor', r.fotos_fornecedor,
                         'certificado_url', r.certificado_url, 'certificado_nome', r.certificado_nome,
                         'tem_certificado', r.tem_certificado, 'rodada', r.rodada))
                         from iv_cotacao_respostas r
                         join iv_cotacao_itens ri on ri.id = r.item_id and ri.removido_em is null
                        where r.convite_id = c.id), '[]'::jsonb));
end $$;

create or replace function public.public_ivc_responder(p_token text, p_respostas jsonb, p_moeda text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c iv_cotacao_convites%rowtype; l iv_cotacao_lotes%rowtype; it jsonb; fx jsonb; fotos jsonb; item iv_cotacao_itens%rowtype;
        ex iv_cotacao_respostas%rowtype; n int := 0; lt int; mq numeric; cu text; cn text; tc boolean;
begin
  if coalesce(length(p_token), 0) < 8 then return jsonb_build_object('ok', false, 'erro', 'link_invalido'); end if;
  select * into c from iv_cotacao_convites where token = p_token for update;
  if not found or c.status = 'rascunho' then return jsonb_build_object('ok', false, 'erro', 'link_invalido'); end if;
  select * into l from iv_cotacao_lotes where id = c.lote_id;
  if not found or l.status <> 'em_cotacao' then return jsonb_build_object('ok', false, 'erro', 'cotacao_encerrada'); end if;
  if jsonb_typeof(p_respostas) <> 'array' then return jsonb_build_object('ok', false, 'erro', 'formato'); end if;
  for it in select value from jsonb_array_elements(p_respostas) limit 1000 loop
    if jsonb_typeof(it) <> 'object' then continue; end if;
    select * into item from iv_cotacao_itens where id::text = (it->>'item_id') and lote_id = c.lote_id and removido_em is null;
    if not found then continue; end if;
    select coalesce(jsonb_agg(jsonb_build_object('min', m, 'preco', p) order by m), '[]'::jsonb) into fx
      from (select greatest(1, coalesce((x->>'min')::numeric, 1)) as m, (x->>'preco')::numeric as p
              from jsonb_array_elements(case when jsonb_typeof(it->'faixas') = 'array' then it->'faixas' else '[]'::jsonb end) x
             where (x->>'preco') ~ '^[0-9]+(\.[0-9]+)?$' and (x->>'preco')::numeric > 0 limit 6) q;
    select coalesce(jsonb_agg(v), '[]'::jsonb) into fotos
      from (select e.value #>> '{}' as v
              from jsonb_array_elements(case when jsonb_typeof(it->'fotos_fornecedor') = 'array' then it->'fotos_fornecedor' else '[]'::jsonb end) e
             where jsonb_typeof(e.value) = 'string' limit 5) q
     where v like 'https://%' and length(v) <= 500;
    lt := case when (it->>'lead_time_dias') ~ '^[0-9]{1,4}$' then (it->>'lead_time_dias')::int else null end;
    mq := case when (it->>'moq') ~ '^[0-9]+(\.[0-9]+)?$' then (it->>'moq')::numeric else null end;
    cu := case when (it->>'certificado_url') like 'https://%' and length(it->>'certificado_url') <= 500 then it->>'certificado_url' else null end;
    cn := nullif(left(coalesce(it->>'certificado_nome', ''), 200), '');
    tc := case when jsonb_typeof(it->'tem_certificado') = 'boolean' then (it->>'tem_certificado')::boolean else null end;
    select * into ex from iv_cotacao_respostas where convite_id = c.id and item_id = item.id;
    -- Item que exige certificado e recebeu preço: precisa de "tenho o certificado" sinalizado OU do arquivo anexado; senão a resposta
    -- inteira é recusada (nada é gravado).
    if item.exige_certificado and jsonb_array_length(fx) > 0
       and not coalesce(case when tc is not null then tc else coalesce(ex.tem_certificado, false) end, false)
       and coalesce(case when it ? 'certificado_url' then cu else coalesce(cu, ex.certificado_url) end, '') = '' then
      raise exception 'certificado_obrigatorio:%', item.codigo;
    end if;
    if jsonb_array_length(fx) = 0 and lt is null and mq is null and coalesce(it->>'obs','') = '' and jsonb_array_length(fotos) = 0 and cu is null and tc is null then continue; end if;
    if found then
      update iv_cotacao_respostas set
        historico = case when c.rodada > ex.rodada and jsonb_array_length(ex.faixas) > 0
                         then ex.historico || jsonb_build_array(jsonb_build_object('rodada', ex.rodada, 'faixas', ex.faixas,
                              'lead_time_dias', ex.lead_time_dias, 'moq', ex.moq, 'em', ex.updated_at))
                         else ex.historico end,
        faixas = fx, lead_time_dias = lt, moq = case when it ? 'moq' then mq else ex.moq end, obs = left(it->>'obs', 2000),
        foto_fornecedor = left(coalesce(it->>'foto_fornecedor', ex.foto_fornecedor), 500),
        fotos_fornecedor = case when it ? 'fotos_fornecedor' then fotos else ex.fotos_fornecedor end,
        certificado_url = case when it ? 'certificado_url' then cu else ex.certificado_url end,
        certificado_nome = case when it ? 'certificado_url' then cn else ex.certificado_nome end,
        tem_certificado = case when tc is not null then tc else ex.tem_certificado end,
        compromisso_certificado_em = case when tc is true and not ex.tem_certificado then now() when tc is false then null else ex.compromisso_certificado_em end,
        rodada = c.rodada, updated_at = now()
       where id = ex.id;
    else
      insert into iv_cotacao_respostas (convite_id, item_id, faixas, lead_time_dias, moq, obs, foto_fornecedor, fotos_fornecedor, certificado_url, certificado_nome, tem_certificado, compromisso_certificado_em, rodada)
      values (c.id, item.id, fx, lt, mq, left(it->>'obs', 2000), left(it->>'foto_fornecedor', 500), fotos, cu, cn, coalesce(tc, false), case when tc is true then now() else null end, c.rodada);
    end if;
    n := n + 1;
  end loop;
  update iv_cotacao_convites set status = 'respondido', respondido_em = now(), updated_at = now(),
         moeda = case when upper(coalesce(p_moeda, '')) in ('USD','EUR','BRL','RMB','CNY') then upper(p_moeda) else moeda end
   where id = c.id;
  return jsonb_build_object('ok', true, 'itens', n);
end $$;

revoke execute on function public.public_ivc_obter(text), public.public_ivc_responder(text, jsonb, text) from public;
grant execute on function public.public_ivc_obter(text), public.public_ivc_responder(text, jsonb, text) to anon, authenticated;
