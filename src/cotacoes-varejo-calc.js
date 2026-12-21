/* ============================================================
   cotacoes-varejo-calc.js — regras puras das Cotações de Varejo (testadas em cotacoes-varejo-calc.test.js).
   Suprimentos & Importação › Cotações de Varejo. window.CotacoesVarejoCalc

   Preço por faixa de quantidade: cada resposta traz `faixas` = [{ min, preco }]. Para uma quantidade Q vale a faixa de
   MAIOR `min` que ainda seja ≤ Q. Se Q é menor que o `min` da 1ª faixa o preço da 1ª faixa vale, mas fica marcado
   `abaixoMin` (o fornecedor só vende a partir de `min`) — a tela avisa, não bloqueia.
   ============================================================ */
(function () {
  'use strict';

  function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }

  function faixasOrdenadas(faixas) {
    return (Array.isArray(faixas) ? faixas : [])
      .map((f) => ({ min: Math.max(1, num(f && f.min) || 1), preco: num(f && f.preco) }))
      .filter((f) => f.preco > 0)
      .sort((a, b) => a.min - b.min);
  }

  /* Preço que SOBE quando a quantidade aumenta (provável erro de digitação, ex.: 3,70 → 37). → null ou { tipo: 'sobe'|'salto', de, para }.
     'salto' = o preço mais que quintuplicou. Só avisa; nunca bloqueia. */
  function faixasForaDeOrdem(faixas) {
    const l = faixasOrdenadas(faixas);
    for (let k = 1; k < l.length; k++) {
      if (l[k].min > l[k - 1].min && l[k].preco > l[k - 1].preco) return { tipo: l[k].preco >= l[k - 1].preco * 5 ? 'salto' : 'sobe', de: l[k - 1], para: l[k] };
    }
    return null;
  }

  /* → { preco, min, abaixoMin } ou null (fornecedor não cotou este item) */
  function precoNaQuantidade(faixas, qtd) {
    const fx = faixasOrdenadas(faixas);
    if (!fx.length) return null;
    const q = num(qtd);
    let achada = null;
    fx.forEach((f) => { if (f.min <= q) achada = f; });
    if (achada) return { preco: achada.preco, min: achada.min, abaixoMin: false };
    return { preco: fx[0].preco, min: fx[0].min, abaixoMin: true };
  }

  /* Menor preço entre os fornecedores para a quantidade Q. respostas = { conviteId: resposta|undefined } → conviteId|null
     opts = { moedas: { conviteId: 'USD'|… }, cambio } (opcional). Moedas diferentes não se comparam pelo número cru:
     se todas as cotações estão na mesma moeda, compara direto; se misturam, compara em R$ (paraReais com o câmbio do lote);
     se alguma não dá para converter (sem câmbio, ou RMB/EUR), não aponta vencedor (null). Sem opts = comportamento antigo. */
  function melhorConvite(respostas, qtd, opts) {
    const moedas = (opts && opts.moedas) || null;
    const cands = [];
    Object.keys(respostas || {}).forEach((cid) => {
      const p = precoNaQuantidade(respostas[cid] && respostas[cid].faixas, qtd);
      if (p) cands.push({ cid, preco: p.preco, moeda: String((moedas && moedas[cid]) || 'USD').toUpperCase() });
    });
    if (!cands.length) return null;
    const misturadas = !!moedas && new Set(cands.map((c) => c.moeda)).size > 1;
    let melhor = null; let melhorValor = Infinity;
    for (const c of cands) {
      const v = misturadas ? paraReais(c.preco, c.moeda, opts && opts.cambio) : c.preco;
      if (v == null) return null;
      if (v < melhorValor) { melhorValor = v; melhor = c.cid; }
    }
    return melhor;
  }

  /* Valor na moeda do convite → R$. USD precisa de câmbio; BRL passa direto; outra moeda → null (não converte no escuro). */
  function paraReais(valor, moeda, cambioUsdBrl) {
    const m = String(moeda || 'USD').toUpperCase();
    if (m === 'BRL') return num(valor);
    if (m === 'USD') { const c = num(cambioUsdBrl); return c > 0 ? num(valor) * c : null; }
    return null;
  }

  /* Decisões de um item → quantidade total comprada e quanto falta/sobra em relação ao pedido. */
  function resumoItem(item, decisoesDoItem) {
    const comprada = (decisoesDoItem || []).reduce((a, d) => a + num(d.quantidade), 0);
    return { comprada, pedida: num(item && item.quantidade_pedida), diferenca: comprada - num(item && item.quantidade_pedida) };
  }

  /* itens, decisoes [{item_id, convite_id, quantidade}], respostas { 'convite|item': resposta }, convites [{id, moeda}], cambio
     → { porConvite: { id: { totalOriginal, totalBRL|null, itens:[{item_id,codigo,descricao,quantidade,preco,abaixoMin}] } }, totalBRL|null } */
  function consolidarPorFornecedor(itens, decisoes, respostas, convites, cambio) {
    const itemPorId = {}; (itens || []).forEach((i) => { itemPorId[i.id] = i; });
    const moedaPorConvite = {}; (convites || []).forEach((c) => { moedaPorConvite[c.id] = c.moeda; });
    const porConvite = {};
    let totalBRL = 0; let totalValido = true;
    (decisoes || []).forEach((d) => {
      const it = itemPorId[d.item_id]; if (!it || !(num(d.quantidade) > 0)) return;
      const r = respostas && respostas[d.convite_id + '|' + d.item_id];
      const p = precoNaQuantidade(r && r.faixas, d.quantidade);
      const preco = p ? p.preco : 0;
      const g = porConvite[d.convite_id] || (porConvite[d.convite_id] = { totalOriginal: 0, totalBRL: 0, itens: [] });
      g.totalOriginal += preco * num(d.quantidade);
      const brl = paraReais(preco * num(d.quantidade), moedaPorConvite[d.convite_id], cambio);
      if (brl == null) { g.totalBRL = null; totalValido = false; } else if (g.totalBRL != null) { g.totalBRL += brl; }
      g.itens.push({ item_id: it.id, codigo: it.codigo, descricao: it.descricao, quantidade: num(d.quantidade), preco, abaixoMin: !!(p && p.abaixoMin), semPreco: !p });
      if (brl != null) totalBRL += brl;
    });
    return { porConvite, totalBRL: totalValido ? totalBRL : null };
  }

  /* Total da linha do mapa (preço unitário × quantidade).
     Com decisão: soma de cada parte comprada (preço da faixa da quantidade daquela parte), por moeda.
     Sem decisão: prévia = menor preço (para a qtd. pedida) × qtd. pedida. Sem preço nenhum → null.
     respostasDoItem = { conviteId: resposta|null }; moedaPorConvite = { conviteId: 'USD'|'BRL'|… } */
  function totalDaLinha(item, decisoesDoItem, respostasDoItem, moedaPorConvite, cambio) {
    const decs = (decisoesDoItem || []).filter((d) => num(d && d.quantidade) > 0);
    const moedaDe = (cid) => String((moedaPorConvite && moedaPorConvite[cid]) || 'USD').toUpperCase();
    if (decs.length) {
      const porMoeda = {}; const linhas = [];
      decs.forEach((d) => {
        const r = respostasDoItem && respostasDoItem[d.convite_id];
        const p = precoNaQuantidade(r && r.faixas, d.quantidade);
        const preco = p ? p.preco : 0; const qtd = num(d.quantidade); const subtotal = preco * qtd; const moeda = moedaDe(d.convite_id);
        porMoeda[moeda] = (porMoeda[moeda] || 0) + subtotal;
        linhas.push({ convite_id: d.convite_id, qtd, preco, subtotal, moeda, semPreco: !p });
      });
      return { tipo: 'decidido', porMoeda, linhas };
    }
    const qtd = num(item && item.quantidade_pedida);
    if (!(qtd > 0)) return null;
    const cid = melhorConvite(respostasDoItem, qtd, { moedas: moedaPorConvite, cambio });
    if (!cid) return null;
    const p = precoNaQuantidade(respostasDoItem[cid].faixas, qtd);
    const moeda = moedaDe(cid);
    return { tipo: 'previa', convite_id: cid, qtd, preco: p.preco, subtotal: p.preco * qtd, moeda, porMoeda: { [moeda]: p.preco * qtd } };
  }

  /* Valor do total da linha para ORDENAR: uma moeda só = o próprio valor; moedas misturadas = soma em R$ pelo câmbio;
     sem como converter → null (vai ao fim). */
  function valorOrdenavel(total, cambio) {
    if (!total || !total.porMoeda) return null;
    const ms = Object.keys(total.porMoeda).filter((m) => total.porMoeda[m] > 0);
    if (!ms.length) return null;
    if (ms.length === 1) return total.porMoeda[ms[0]];
    let soma = 0;
    for (const m of ms) { const v = paraReais(total.porMoeda[m], m, cambio); if (v == null) return null; soma += v; }
    return soma;
  }

  /* Data (AAAA-MM-DD) da PTAX a partir do dataHoraCotacao do Banco Central ("2026-11-27 13:04:25.123"). Sem data válida → null. */
  function dataDaPtax(timestamp) {
    const m = String(timestamp || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[1] + '-' + m[2] + '-' + m[3] : null;
  }

  /* Rótulo da moeda para exibir valores (RMB/CNY = ¥; o resto que não é BRL/EUR = US$). */
  function simboloMoeda(moeda) {
    const m = String(moeda || 'USD').toUpperCase();
    if (m === 'BRL') return 'R$';
    if (m === 'EUR') return '€';
    if (m === 'RMB' || m === 'CNY') return '¥';
    return 'US$';
  }

  /* Cesta (lote aberto): só lote em rascunho aceita produto; depois do 1º envio ao fornecedor ele fecha. */
  function loteAceitaItens(lote) { return !!lote && lote.status === 'rascunho'; }

  /* Separa o que entra no lote do que é ignorado (já está no lote ou repetido na própria seleção). Código em MAIÚSCULAS.
     A 1ª ocorrência vale; a quantidade que já estava no lote nunca é sobrescrita. */
  function itensParaAdicionar(selecionados, itensDoLote) {
    const ja = new Set((itensDoLote || []).map((i) => String(i.codigo || '').trim().toUpperCase()));
    const vistos = new Set(); const novos = []; const ignorados = [];
    (selecionados || []).forEach((i) => {
      const cod = String((i && i.codigo) || '').trim().toUpperCase();
      if (!cod || vistos.has(cod)) return;
      vistos.add(cod);
      if (ja.has(cod)) ignorados.push(cod); else novos.push({ ...i, codigo: cod });
    });
    return { novos, ignorados };
  }

  /* Lotes de cotação ainda em andamento (rascunho ou em cotação) — é o que o Painel da Gestão Importação conta como "RFQ abertas". */
  function lotesEmAndamento(lotes) {
    const l = Array.isArray(lotes) ? lotes : [];
    const rascunho = l.filter((x) => x && x.status === 'rascunho').length;
    const emCotacao = l.filter((x) => x && x.status === 'em_cotacao').length;
    return { total: rascunho + emCotacao, rascunho, emCotacao };
  }


  /* ---------- Ajuste do pedido DEPOIS de aprovado (quantidade / troca de fornecedor) ---------- */
  const cod = (x) => String(x || '').trim().toUpperCase();
  /* A P.I. rascunho nascida do lote só pode ser mexida pelo sistema enquanto continua rascunho automático e com o número provisório. */
  function piRascunhoEditavel(pi) {
    return !!(pi && pi.producao && pi.producao.rascunho_auto && String(pi.numero_pi || '').startsWith('RASCUNHO-'));
  }
  /* itensPI = pi_importacao.itens ([{codigo_produto, quantidade, valor_unitario}]); itensNovos = consolidarPorFornecedor().porConvite[x].itens ([{codigo, quantidade, preco}]). */
  function mesmosItens(itensPI, itensNovos) {
    const a = {}; (itensPI || []).forEach((i) => { a[cod(i.codigo_produto)] = { q: num(i.quantidade), p: num(i.valor_unitario) }; });
    const b = {}; (itensNovos || []).forEach((i) => { b[cod(i.codigo)] = { q: num(i.quantidade), p: num(i.preco) }; });
    const ka = Object.keys(a); const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => b[k] && Math.abs(a[k].q - b[k].q) < 1e-9 && Math.abs(a[k].p - b[k].p) < 1e-6);
  }
  /* requisicoes = lote.requisicoes; pisPorId = { piId: pi_importacao|null }; porConvite = consolidarPorFornecedor().porConvite.
     → { novos:[convite_id], alterados:[...], removidos:[...], iguais:[...], bloqueados:[{convite_id, motivo}] } */
  function planoAjuste(requisicoes, pisPorId, porConvite) {
    const plano = { novos: [], alterados: [], removidos: [], iguais: [], bloqueados: [] };
    const ativos = (requisicoes || []).filter((r) => r && r.pi_id && !r.cancelado);
    const jaTem = new Set(ativos.map((r) => r.convite_id));
    ativos.forEach((r) => {
      const g = porConvite && porConvite[r.convite_id]; const pi = pisPorId && pisPorId[r.pi_id];
      if (g && pi && mesmosItens(pi.itens, g.itens)) { plano.iguais.push(r.convite_id); return; }
      if (!pi) { plano.bloqueados.push({ convite_id: r.convite_id, motivo: 'A P.I. ' + (r.pi_numero || '') + ' não foi encontrada (foi excluída?).' }); return; }
      if (!piRascunhoEditavel(pi)) { plano.bloqueados.push({ convite_id: r.convite_id, motivo: 'A P.I. ' + (pi.numero_pi || r.pi_numero || '') + ' já foi confirmada (número real). Ajuste os itens direto na P.I.' }); return; }
      if (g) plano.alterados.push(r.convite_id); else plano.removidos.push(r.convite_id);
    });
    Object.keys(porConvite || {}).forEach((cid) => { if (!jaTem.has(cid)) plano.novos.push(cid); });
    return plano;
  }
  /* Acha, entre as linhas abertas de "Comprado", a que nasceu da aprovação (mesmo código e quantidade, origem manual, criada perto da aprovação).
     Só devolve a linha se houver exatamente UMA candidata; senão null (o ajuste manual fica com a pessoa). */
  function acharCompradoDoLote(linhas, codigo, quantidade, aprovadoEm, janelaHoras) {
    const t0 = aprovadoEm ? new Date(aprovadoEm).getTime() : NaN; const jan = (janelaHoras || 6) * 3600000;
    const c = (linhas || []).filter((l) => !l.recebido && l.origem !== 'requisicao' && cod(l.codigo) === cod(codigo) && Math.abs(num(l.quantidade) - num(quantidade)) < 1e-9
      && (isNaN(t0) || Math.abs(new Date(l.criado_em).getTime() - t0) <= jan));
    return c.length === 1 ? c[0] : null;
  }
  /* Linhas para conferir/baixar o pedido: [{fornecedor, moeda, codigo, descricao, unidade, quantidade, preco, total, certificado}] ordenadas por fornecedor e código. */
  function linhasDoPedido(itens, decisoes, respostasMap, convites) {
    const itemPorId = {}; (itens || []).forEach((i) => { itemPorId[i.id] = i; });
    const convPorId = {}; (convites || []).forEach((c) => { convPorId[c.id] = c; });
    const out = [];
    (decisoes || []).forEach((d) => {
      const it = itemPorId[d.item_id]; const cv = convPorId[d.convite_id]; const q = num(d.quantidade); if (!it || !cv || !(q > 0)) return;
      const r = respostasMap && respostasMap[d.convite_id + '|' + d.item_id];
      const p = precoNaQuantidade(r && r.faixas, q); const preco = p ? p.preco : 0;
      out.push({ fornecedor: cv.fornecedor_nome || '', moeda: String(cv.moeda || 'USD').toUpperCase(), codigo: it.codigo, descricao: it.descricao || '', unidade: it.unidade || '', medida: num(it.medida) > 0 ? num(it.medida) : null, medida_unidade: num(it.medida) > 0 ? (it.medida_unidade || 'm') : '', quantidade: q, preco, total: preco * q,
        prazo: r && r.lead_time_dias != null ? r.lead_time_dias : null, exige_certificado: !!it.exige_certificado, tem_certificado: !!(r && (r.tem_certificado || r.certificado_url)), semPreco: !p });
    });
    out.sort((a, b) => a.fornecedor.localeCompare(b.fornecedor) || String(a.codigo).localeCompare(String(b.codigo)));
    return out;
  }


  /* Planilha do portal (CSV/Excel já lida em linhas; 1ª linha = cabeçalho): ids dos itens que EXIGEM certificado e vêm com
     has_certificate = yes. Nunca marca direto: o portal abre o pop-up de compromisso para a pessoa confirmar. Item que não exige é ignorado. */
  function itensParaConfirmarCertificado(rows, itens) {
    const cab = ((rows && rows[0]) || []).map((h) => String(h).trim().toLowerCase());
    const cRef = cab.indexOf('ref'); const cCert = cab.indexOf('has_certificate');
    if (cRef < 0 || cCert < 0) return [];
    const out = [];
    (rows || []).slice(1).forEach((r) => {
      const it = (itens || []).find((i) => String(i.codigo).toUpperCase() === String(r[cRef] == null ? '' : r[cRef]).trim().toUpperCase());
      if (!it || !it.exige_certificado) return;
      if (/^(yes|y|sim|true|1)$/i.test(String(r[cCert] == null ? '' : r[cCert]).trim()) && !out.includes(it.id)) out.push(it.id);
    });
    return out;
  }

  /* Total medido de um item com medida por peça: 8 peças × 4 m = "32 m". Sem medida ou sem quantidade → ''. */
  function totalMedido(qtd, medida, unidade) {
    const q = num(qtd); const m = num(medida); if (!(q > 0) || !(m > 0)) return '';
    const t = Math.round(q * m * 1000) / 1000;
    return t.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + ' ' + (unidade || 'm');
  }
  /* Reaproveitar cotação: monta as linhas dos itens da cópia. itensOrigem = itens (não removidos) do lote original; escolhas = { [itemId]: { incluir, quantidade } }.
     Copia o que descreve o produto (código, descrição, unidade, medida por peça, exige certificado, descrição em inglês, fotos) e usa a quantidade escolhida
     (≥ 0; 0 = "a definir"). Preço, resposta e decisão do lote original NUNCA vão. Itens sem escolha entram com a quantidade original. */
  function itensParaReaproveitar(itensOrigem, escolhas) {
    const out = []; const esc = escolhas || {};
    (itensOrigem || []).filter((i) => !i.removido_em).sort((a, b) => num(a.ordem) - num(b.ordem)).forEach((i) => {
      const e = esc[i.id]; if (e && e.incluir === false) return;
      const q = e && e.quantidade != null && e.quantidade !== '' ? num(e.quantidade) : num(i.quantidade_pedida);
      out.push({ codigo: i.codigo, descricao: i.descricao || null, unidade: i.unidade || null, quantidade_pedida: q >= 0 ? q : 0,
        medida: i.medida != null ? i.medida : null, medida_unidade: i.medida_unidade || null, obs_vp: i.obs_vp || null,
        foto_url: i.foto_url || null, foto_url2: i.foto_url2 || null, fotos_manuais: Array.isArray(i.fotos_manuais) ? i.fotos_manuais : [],
        exige_certificado: !!i.exige_certificado, ordem: out.length });
    });
    return out;
  }

  /* ---- Perguntas por item aos fornecedores (spec 7.10, 21/12/2026) ---- */
  // Prazo sem resposta: verde < 3 dias, amarelo de 3 a 7, vermelho acima de 7. Valores da spec da Andreia, ainda NÃO confirmados por ela.
  const SLA_PERGUNTA_DIAS = { amarelo: 3, vermelho: 7 };
  const DIA_MS = 86400000;

  function slaPergunta(enviadoEm, agora, limites) {
    const lim = limites || SLA_PERGUNTA_DIAS;
    const t0 = new Date(enviadoEm).getTime();
    const t1 = new Date(agora || Date.now()).getTime();
    if (!Number.isFinite(t0) || !Number.isFinite(t1)) return { dias: 0, cor: 'verde' };
    const dias = Math.max(0, Math.floor((t1 - t0) / DIA_MS));
    return { dias, cor: dias > lim.vermelho ? 'vermelho' : dias >= lim.amarelo ? 'amarelo' : 'verde' };
  }
  // Resposta com preço diferente do que está na cotação (tolerância de 1 centavo).
  function perguntaDivergente(precoRespondido, precoAtual) {
    if (precoRespondido == null || precoRespondido === '' || precoAtual == null || precoAtual === '') return false;
    return Math.abs(num(precoRespondido) - num(precoAtual)) > 0.005;
  }
  // aguardando (cinza) → respondido (verde) | divergente (vermelho) → resolvido (some da célula)
  function estadoSeloPergunta(p) {
    if (!p) return null;
    if (p.resolvido_em) return 'resolvido';
    if (!p.respondido_em) return 'aguardando';
    return p.divergente ? 'divergente' : 'respondido';
  }
  // Pendências abertas: quantas aguardam, quantas já têm resposta para decidir e a mais antiga sem resposta.
  function resumoPendencias(perguntas, agora) {
    const abertas = (perguntas || []).filter((p) => !p.resolvido_em);
    const aguardando = abertas.filter((p) => !p.respondido_em).map((p) => ({ p, sla: slaPergunta(p.enviado_em, agora) }));
    const maisAntiga = aguardando.reduce((m, x) => (!m || x.sla.dias > m.sla.dias ? x : m), null);
    return {
      enviadas: abertas.length,
      respondidas: abertas.length - aguardando.length,
      aguardando: aguardando.length,
      divergentes: abertas.filter((p) => p.respondido_em && p.divergente).length,
      vermelhas: aguardando.filter((x) => x.sla.cor === 'vermelho').length,
      maisAntiga: maisAntiga ? { id: maisAntiga.p.id, dias: maisAntiga.sla.dias, cor: maisAntiga.sla.cor } : null,
    };
  }
  // A célula só aceita pergunta se o fornecedor já cotou o item (tem preço).
  function celulaPodePerguntar(resposta) {
    if (!resposta) return false;
    const faixas = Array.isArray(resposta.faixas) ? resposta.faixas : [];
    return faixas.some((f) => num(f && f.preco) > 0);
  }
  // selecao = [{ item_id, convite_id }]; devolve 1 grupo por fornecedor (uma mensagem cada) e, por item, quem ficou de fora.
  function agruparPerguntasPorConvite(selecao, convitesDoLote) {
    const porConvite = new Map();
    const porItem = new Map();
    (selecao || []).forEach((s) => {
      if (!s || !s.item_id || !s.convite_id) return;
      if (!porConvite.has(s.convite_id)) porConvite.set(s.convite_id, []);
      const lista = porConvite.get(s.convite_id);
      if (lista.indexOf(s.item_id) < 0) lista.push(s.item_id);
      if (!porItem.has(s.item_id)) porItem.set(s.item_id, new Set());
      porItem.get(s.item_id).add(s.convite_id);
    });
    const todos = (convitesDoLote || []).map((c) => c.id);
    const foraPorItem = {};
    porItem.forEach((dest, itemId) => { foraPorItem[itemId] = todos.filter((id) => !dest.has(id)); });
    return { grupos: Array.from(porConvite, ([convite_id, item_ids]) => ({ convite_id, item_ids })), foraPorItem };
  }


  /* ---- Mensagem de pergunta ao fornecedor (portal e e-mail são só em inglês, decisão de 11/11/2026) ---- */
  const TEXTO_MIN_PERGUNTA = 3;
  // ids dos itens marcados que ainda não têm texto de pergunta.
  function itensSemTexto(itemIds, textos) {
    return (itemIds || []).filter((id) => String((textos || {})[id] || '').trim().length < TEXTO_MIN_PERGUNTA);
  }
  // itens = os itens da pergunta (objetos do lote); descricaoEn(it) = descrição em inglês do item ('' se não houver).
  function montarMensagemPerguntas({ lote, itens, textos, descricaoEn }) {
    const lista = itens || [];
    const intro = 'We have ' + (lista.length === 1 ? 'a question' : 'questions') + ' about quotation ' + (lote && lote.numero) + '. Please reply to this e-mail with your answer (and the updated unit price or lead time, if they change).';
    const linhas = lista.map((it) => [it.codigo, (descricaoEn && descricaoEn(it)) || '—', String((textos || {})[it.id] || '').trim()]);
    const mensagem = intro + '\n\n' + linhas.map((l) => l[0] + (l[1] !== '—' ? ' — ' + l[1] : '') + ':\n' + l[2]).join('\n\n');
    return { mensagem, tabela: { intro, colunas: ['Code', 'Description', 'Question'], linhas } };
  }


  /* ---- Selo 💬 da célula e lista de pendências (fase B3) ---- */
  // Perguntas ainda abertas (não resolvidas) agrupadas por 'item|convite'.
  function perguntasPorCelula(perguntas) {
    const m = new Map();
    (perguntas || []).filter((p) => !p.resolvido_em).forEach((p) => {
      const k = chaveSel(p.item_id, p.convite_id);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(p);
    });
    return m;
  }
  // Selo de uma célula: o mais urgente entre as perguntas abertas dela (divergente > respondido > aguardando). null = sem selo.
  function seloDaCelula(abertas, agora) {
    if (!abertas || !abertas.length) return null;
    const estados = abertas.map(estadoSeloPergunta);
    const estado = estados.includes('divergente') ? 'divergente' : estados.includes('respondido') ? 'respondido' : 'aguardando';
    const aguardando = abertas.filter((p) => !p.respondido_em);
    const maisAntiga = aguardando.reduce((m, p) => { const d = slaPergunta(p.enviado_em, agora).dias; return !m || d > m.dias ? { dias: d } : m; }, null);
    return { estado, n: abertas.length, diasAguardando: maisAntiga ? maisAntiga.dias : null };
  }
  // Lista da barra de pendências: perguntas abertas, da mais antiga para a mais nova, com prazo e estado.
  function listaPendencias(perguntas, agora) {
    return (perguntas || []).filter((p) => !p.resolvido_em)
      .sort((a, b) => new Date(a.enviado_em).getTime() - new Date(b.enviado_em).getTime())
      .map((p) => ({ pergunta: p, estado: estadoSeloPergunta(p), sla: slaPergunta(p.enviado_em, agora) }));
  }

  // Rótulo do botão principal de uma pendência: aguardando há muito (vermelho) = reenviar; aguardando = perguntar de novo; com resposta = responder de volta.
  function acaoPrincipalPergunta(estado, corSla) {
    if (estado === 'aguardando') return corSla === 'vermelho' ? 'Reenviar' : 'Perguntar de novo';
    return 'Responder de volta';
  }


  /* ---- Barra lateral do item (U1, 22/12/2026) ---- */
  // Diferença de preço (em %) abaixo da qual dois fornecedores contam como EMPATE TÉCNICO e o menor prazo desempata.
  // Valor sugerido na conversa da Andreia: NÃO confirmado. Só muda a ordem dos cartões e um aviso; nunca decide compra.
  const TOLERANCIA_EMPATE_PCT = 2;
  // linhas = [{ convite_id, moeda, preco, prazo }] (só quem deu preço). Devolve:
  //  ordem: do mais barato ao mais caro, com o grupo de empate com o melhor preço reordenado pelo menor prazo (cada linha ganha valor e empate);
  //  melhorPreco / melhorPrazo: a linha vencedora de cada critério. Moedas diferentes comparam em R$ pelo câmbio; sem câmbio a linha vai ao fim.
  function ordenarCotacoesDoItem(linhas, cambio, tolerancia) {
    const tol = (tolerancia == null ? TOLERANCIA_EMPATE_PCT : tolerancia) / 100;
    const lista = (linhas || []).map((l) => ({ ...l }));
    const moedas = new Set(lista.map((l) => String(l.moeda || 'USD').toUpperCase()));
    lista.forEach((l) => { l.valor = moedas.size <= 1 ? num(l.preco) : paraReais(l.preco, l.moeda, cambio); l.empate = false; });
    const comValor = lista.filter((l) => l.valor != null && l.valor > 0).sort((a, b) => a.valor - b.valor);
    const semValor = lista.filter((l) => !(l.valor != null && l.valor > 0));
    let ordem = comValor.concat(semValor);
    if (comValor.length) {
      const melhor = comValor[0].valor;
      const grupo = comValor.filter((l) => l.valor <= melhor * (1 + tol));
      if (grupo.length > 1) {
        grupo.forEach((l) => { l.empate = true; });
        grupo.sort((a, b) => (a.prazo ? num(a.prazo) : 1e9) - (b.prazo ? num(b.prazo) : 1e9) || a.valor - b.valor);
        ordem = grupo.concat(comValor.filter((l) => !grupo.includes(l)), semValor);
      }
    }
    const melhorPreco = comValor.length ? comValor[0] : null;
    const comPrazo = lista.filter((l) => l.prazo && num(l.prazo) > 0).sort((a, b) => num(a.prazo) - num(b.prazo));
    return { ordem, melhorPreco, melhorPrazo: comPrazo[0] || null, empate: ordem.filter((l) => l.empate).length > 1 };
  }

  /* ---- Seleção de células para perguntar (checkbox produto × fornecedor). Chave = item_id + '|' + convite_id (mesma do mapa) ---- */
  const chaveSel = (itemId, conviteId) => itemId + '|' + conviteId;
  // Chaves de um item: só os fornecedores que já deram preço (a célula sem preço fica desabilitada).
  function chavesDoItem(item, convites, respDe) {
    return (convites || []).filter((cv) => celulaPodePerguntar(respDe(cv.id, item.id))).map((cv) => chaveSel(item.id, cv.id));
  }
  // Chaves de um fornecedor em todos os itens dados (a "coluna" do mapa).
  function chavesDoConvite(convite, itens, respDe) {
    return (itens || []).filter((it) => celulaPodePerguntar(respDe(convite.id, it.id))).map((it) => chaveSel(it.id, convite.id));
  }
  // 'nenhum' | 'parcial' | 'todos' — para o checkbox de "marcar todos" (parcial = traço no meio).
  function estadoMarcaTodos(chaves, marcadas) {
    if (!chaves.length) return 'nenhum';
    const n = chaves.filter((k) => marcadas.has(k)).length;
    return n === 0 ? 'nenhum' : n === chaves.length ? 'todos' : 'parcial';
  }
  // Liga/desliga um conjunto de chaves: se todas já estão marcadas desmarca, senão marca todas. Devolve um Set novo.
  function alternarChaves(marcadas, chaves) {
    const novo = new Set(marcadas);
    const todas = chaves.length > 0 && chaves.every((k) => novo.has(k));
    chaves.forEach((k) => { if (todas) novo.delete(k); else novo.add(k); });
    return novo;
  }
  // Texto da barra: [{ item_id, codigo, n }] por item, e o total de pares item × fornecedor.
  function resumoSelecao(marcadas, itens) {
    const cont = new Map();
    marcadas.forEach((k) => { const [itemId] = String(k).split('|'); cont.set(itemId, (cont.get(itemId) || 0) + 1); });
    const porItem = (itens || []).filter((it) => cont.has(it.id)).map((it) => ({ item_id: it.id, codigo: it.codigo, n: cont.get(it.id) }));
    return { porItem, total: marcadas.size };
  }
  // Chaves → [{ item_id, convite_id }] (entrada de agruparPerguntasPorConvite).
  function selecaoDeChaves(marcadas) {
    return Array.from(marcadas, (k) => { const [item_id, convite_id] = String(k).split('|'); return { item_id, convite_id }; });
  }
  window.CotacoesVarejoCalc = { TOLERANCIA_EMPATE_PCT, ordenarCotacoesDoItem, acaoPrincipalPergunta, perguntasPorCelula, seloDaCelula, listaPendencias, SLA_PERGUNTA_DIAS, TEXTO_MIN_PERGUNTA, itensSemTexto, montarMensagemPerguntas, chaveSel, chavesDoItem, chavesDoConvite, estadoMarcaTodos, alternarChaves, resumoSelecao, selecaoDeChaves, slaPergunta, perguntaDivergente, estadoSeloPergunta, resumoPendencias, celulaPodePerguntar, agruparPerguntasPorConvite, itensParaReaproveitar, totalMedido, lotesEmAndamento, loteAceitaItens, itensParaAdicionar, faixasOrdenadas,faixasForaDeOrdem, precoNaQuantidade, melhorConvite, totalDaLinha, valorOrdenavel, simboloMoeda, dataDaPtax, paraReais, resumoItem, consolidarPorFornecedor, piRascunhoEditavel, mesmosItens, planoAjuste, acharCompradoDoLote, linhasDoPedido, itensParaConfirmarCertificado };
}());
