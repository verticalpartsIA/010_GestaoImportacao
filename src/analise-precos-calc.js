/* ============================================================
   analise-precos-calc.js — regras puras da ANÁLISE DE PREÇOS (Suprimentos & Importação › Análise de Preços).
   Testadas em analise-precos-calc.test.js. window.AnalisePrecosCalc. Só leitura/apresentação.

   Fonte: respostas dos lotes de cotação (iv_cotacao_respostas). Decisão do Gelson (29/11/2026): agrupar por CÓDIGO do produto e
   comparar só o preço da faixa de 1 UNIDADE; "menor preço" vale dentro da MESMA moeda (nada é convertido).
   ============================================================ */
(function () {
  'use strict';

  function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }

  /* Preço da faixa de 1 unidade (min = 1; se vier repetida, a menor) ou null. `faixas` = [{ min, preco }] vindas do banco, em qualquer ordem. */
  function precoUmaUnidade(faixas) {
    const l = Array.isArray(faixas) ? faixas : [];
    const precos = l.filter((x) => x && Math.max(1, num(x.min) || 1) === 1 && num(x.preco) > 0).map((x) => num(x.preco));
    return precos.length ? Math.min(...precos) : null;   // faixa de 1 un. repetida (erro de digitação): vale a menor, não a que veio primeiro
  }

  function temAlgumPreco(faixas) {
    return (Array.isArray(faixas) ? faixas : []).some((x) => x && num(x.preco) > 0);
  }

  /* `linhas` = [{ codigo, descricao, fornecedor, moeda, faixas, prazo, moq, lote, data, rodada }] (uma por resposta de fornecedor).
     Devolve grupos por código, em ordem alfabética: { codigo, descricao, cotacoes[], semPreco1un, menorPorMoeda{moeda:preco} }.
     Resposta sem faixa de 1 un. NÃO entra em `cotacoes`; se tinha algum preço (só faixas acima de 1), conta em `semPreco1un`.
     Resposta sem nenhum preço é ignorada. `busca` filtra por código ou descrição. */
  function agruparPorProduto(linhas, busca) {
    const termo = String(busca || '').trim().toLowerCase();
    const grupos = {};
    (Array.isArray(linhas) ? linhas : []).forEach((l) => {
      const codigo = String(l && l.codigo || '').trim().toUpperCase();
      if (!codigo) return;
      const g = grupos[codigo] || (grupos[codigo] = { codigo, descricao: '', cotacoes: [], semPreco1un: 0, menorPorMoeda: {} });
      if (!g.descricao && l.descricao) g.descricao = String(l.descricao);
      const p = precoUmaUnidade(l.faixas);
      if (p == null) { if (temAlgumPreco(l.faixas)) g.semPreco1un++; return; }
      const moeda = String(l.moeda || 'USD').toUpperCase();
      g.cotacoes.push({ fornecedor: l.fornecedor || '—', moeda, preco: p, prazo: l.prazo == null ? null : num(l.prazo), moq: l.moq == null ? null : num(l.moq), lote: l.lote || '', data: l.data || null, rodada: num(l.rodada) || 1 });
      if (g.menorPorMoeda[moeda] == null || p < g.menorPorMoeda[moeda]) g.menorPorMoeda[moeda] = p;
    });
    return Object.values(grupos)
      .filter((g) => g.cotacoes.length > 0 || g.semPreco1un > 0)
      .filter((g) => !termo || (g.codigo + ' ' + g.descricao).toLowerCase().includes(termo))
      .map((g) => ({ ...g, cotacoes: g.cotacoes.slice().sort((a, b) => (a.moeda === b.moeda ? a.preco - b.preco : a.moeda.localeCompare(b.moeda))) }))
      .sort((a, b) => a.codigo.localeCompare(b.codigo));
  }

  window.AnalisePrecosCalc = { precoUmaUnidade, agruparPorProduto };
})();
