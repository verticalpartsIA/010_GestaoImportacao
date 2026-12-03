-- Cotações de Varejo: MEDIDA por peça, além da quantidade de peças (pedido da compradora, 02/12/2026).
-- Ex.: trilho de 4 m, preciso de 8 peças de 4 m: quantidade_pedida = 8 (peças) e medida = 4, medida_unidade = 'm'. Os dois campos são opcionais
-- (itens existentes ficam sem medida). O comprador preenche na tela do lote; o fornecedor vê as duas coisas e cota POR PEÇA. Aditiva.
-- public_ivc_obter é recriada a partir de 20261202110000 devolvendo também medida e medida_unidade; o resto é idêntico.
-- Rollback: alter table public.iv_cotacao_itens drop column medida, drop column medida_unidade; e recriar public_ivc_obter de 20261202110000.

alter table public.iv_cotacao_itens add column if not exists medida numeric check (medida is null or medida > 0);
alter table public.iv_cotacao_itens add column if not exists medida_unidade text check (medida_unidade is null or length(medida_unidade) <= 12);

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
                         'fotos_manuais', i.fotos_manuais, 'exige_certificado', i.exige_certificado,
                         'medida', i.medida, 'medida_unidade', i.medida_unidade) order by i.ordem, i.codigo)
                         from iv_cotacao_itens i where i.lote_id = l.id and i.removido_em is null), '[]'::jsonb),
    'respostas', coalesce((select jsonb_agg(jsonb_build_object('item_id', r.item_id, 'faixas', r.faixas, 'lead_time_dias', r.lead_time_dias,
                         'moq', r.moq, 'obs', r.obs, 'foto_fornecedor', r.foto_fornecedor, 'fotos_fornecedor', r.fotos_fornecedor,
                         'certificado_url', r.certificado_url, 'certificado_nome', r.certificado_nome,
                         'tem_certificado', r.tem_certificado, 'compromisso_certificado_em', r.compromisso_certificado_em, 'rodada', r.rodada))
                         from iv_cotacao_respostas r
                         join iv_cotacao_itens ri on ri.id = r.item_id and ri.removido_em is null
                        where r.convite_id = c.id), '[]'::jsonb));
end $$;

revoke execute on function public.public_ivc_obter(text) from public;
grant execute on function public.public_ivc_obter(text) to anon, authenticated;
