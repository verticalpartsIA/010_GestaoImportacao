-- Detecção da resposta do fornecedor às perguntas por item (Cotações de Varejo) e aviso a QUEM PERGUNTOU (decisão da Andreia, 21/12/2026).
-- Roda por cron (arquivo seguinte) e só LÊ emails_projeto / iv_cotacao_tratativas / iv_cotacao_respostas; grava só em iv_cotacao_perguntas e alertas.
-- NÃO altera send-email, read-inbox, o vínculo nem a tabela emails_projeto (área blindada do e-mail).
-- Limite aceito: o e-mail do fornecedor é por FORNECEDOR, não por item — uma resposta por e-mail marca como respondidas TODAS as perguntas
-- abertas daquele fornecedor feitas antes dela. O comprador marca "resolvido" o que não foi respondido de fato.
-- Pré-requisito: 20261221100000_iv_cotacao_perguntas.sql.

-- Mesma regra de CotacoesVarejoCalc.precoNaQuantidade: faixa de MAIOR 'min' que cabe na quantidade; abaixo da 1ª faixa vale a 1ª.
create or replace function public.iv_preco_na_quantidade(p_faixas jsonb, p_qtd numeric) returns numeric
language sql immutable as $$
  select coalesce(
    (select (f->>'preco')::numeric from jsonb_array_elements(coalesce(p_faixas, '[]'::jsonb)) f
      where coalesce((f->>'min')::numeric, 1) <= coalesce(p_qtd, 0) order by coalesce((f->>'min')::numeric, 1) desc limit 1),
    (select (f->>'preco')::numeric from jsonb_array_elements(coalesce(p_faixas, '[]'::jsonb)) f order by coalesce((f->>'min')::numeric, 1) asc limit 1))
$$;

create or replace function public.iv_perguntas_conferir_respostas() returns integer
language plpgsql security definer set search_path = public as $$
declare
  p record; v_email_id uuid; v_t_email timestamptz; v_t_msg timestamptz; v_t_resp timestamptz; v_quando timestamptz;
  v_preco numeric; v_qtd numeric; v_faixas jsonb; v_div boolean; n integer := 0; g record;
begin
  create temp table if not exists _perg_resp (criado_por text, convite_id uuid, lote_id uuid, lote_numero text, fornecedor_nome text, codigo text, divergente boolean) on commit drop;
  delete from _perg_resp;

  for p in select * from iv_cotacao_perguntas where respondido_em is null and resolvido_em is null order by enviado_em loop
    v_email_id := null; v_t_email := null; v_t_msg := null; v_t_resp := null; v_preco := null;

    -- (1) e-mail de ENTRADA ligado ao fornecedor (o read-inbox herda o vínculo do e-mail que mandamos), depois da pergunta
    select e.id, coalesce(e.data_mensagem, e.criado_em) into v_email_id, v_t_email
      from emails_projeto e
     where e.direcao = 'entrada' and e.excluido_em is null and e.referencia_tipo = 'cotacao_varejo' and e.referencia_id = p.convite_id::text
       and coalesce(e.data_mensagem, e.criado_em) > p.enviado_em
     order by coalesce(e.data_mensagem, e.criado_em) asc limit 1;

    -- (2) mensagem escrita pelo fornecedor no portal, depois da pergunta
    select min(t.created_at) into v_t_msg from iv_cotacao_tratativas t
     where t.convite_id = p.convite_id and t.origem = 'fornecedor' and t.created_at > p.enviado_em;

    -- preço atual do fornecedor para o item (regra da faixa pela quantidade pedida)
    select r.faixas, r.updated_at into v_faixas, v_t_resp from iv_cotacao_respostas r where r.convite_id = p.convite_id and r.item_id = p.item_id limit 1;
    select i.quantidade_pedida into v_qtd from iv_cotacao_itens i where i.id = p.item_id;
    v_preco := iv_preco_na_quantidade(v_faixas, v_qtd);
    v_div := v_preco is not null and p.preco_na_pergunta is not null and abs(v_preco - p.preco_na_pergunta) > 0.005;

    -- (3) o fornecedor mexeu no preço dele depois da pergunta (só conta se o preço mudou)
    if not (v_t_resp is not null and v_t_resp > p.enviado_em and v_div) then v_t_resp := null; end if;

    v_quando := least(v_t_email, v_t_msg, v_t_resp);
    continue when v_quando is null;

    update iv_cotacao_perguntas set respondido_em = v_quando, resposta_preco = v_preco, divergente = v_div, resposta_email_id = v_email_id where id = p.id;
    insert into _perg_resp values (p.criado_por, p.convite_id, p.lote_id, p.lote_numero, p.fornecedor_nome, p.item_codigo, v_div);
    n := n + 1;
  end loop;

  -- 1 aviso por (quem perguntou × fornecedor) nesta rodada
  for g in select criado_por, convite_id, lote_id, max(lote_numero) lote_numero, max(fornecedor_nome) fornecedor_nome,
                  string_agg(codigo, ', ' order by codigo) codigos, bool_or(divergente) divergente
             from _perg_resp where coalesce(criado_por, '') <> '' group by criado_por, convite_id, lote_id loop
    begin
      insert into alertas (id, level, title, sub, module, resolved, destinatario_email, rota)
      values ('perg-resp-' || g.convite_id || '-' || md5(g.criado_por) || '-' || to_char(now(), 'YYYYMMDDHH24MI'), 'info',
              'Fornecedor respondeu sua pergunta — cotação ' || coalesce(g.lote_numero, ''),
              coalesce(g.fornecedor_nome, 'Fornecedor') || ' respondeu sobre ' || g.codigos || case when g.divergente then ' — preço diferente do cotado' else '' end,
              'Importação', false, g.criado_por, '/gestao-importacao/rfq-importacao/' || g.lote_id || '/' || g.convite_id)
      on conflict (id) do nothing;
    exception when others then raise warning 'perguntas aviso: %', sqlerrm;   -- falha de aviso nunca desfaz a marcação
    end;
  end loop;
  return n;
end $$;

revoke all on function public.iv_perguntas_conferir_respostas() from public, anon, authenticated;
grant execute on function public.iv_perguntas_conferir_respostas() to service_role;
