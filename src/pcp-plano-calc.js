/* ============================================================
   pcp-plano-calc.js — o que nasce de um pedido do Omie no PCP (puro: não fala com o banco nem com a tela).
   Corrimão vendido em metros: cada LINHA do pedido nasce como uma ordem com os seus metros. Somar as linhas do mesmo código
   fazia de duas peças de 24,43 m uma só de 48,86 m (corrigido em 01/01/2027). Se a linha for
   mais de uma peça, o PCP divide ao liberar, na tela Fabricação. Corte continua numa ordem por item, com os lances na lista.
   A mesma regra, no banco: public.separacao_enviar_fabricacao.
   window.PcpPlano
   ============================================================ */
(function () {
  'use strict';
  const num = (v) => Number(v) || 0;
  const maiusc = (v) => String(v || '').trim().toUpperCase();
  const POR_PECA = ['UN', 'PC', 'PR', 'PAR', 'KIT'];
  const porLinha = (un) => !POR_PECA.includes(maiusc(un));

  function plano(itens, dados, origem) {
    const pcp = itens.filter((i) => i.item_pcp), outros = itens.filter((i) => !i.item_pcp);
    const prod = (c) => dados.prods[c] || {};
    if (origem === 'ordem_servico') {
      const frentes = [];
      pcp.forEach((i) => {
        const total = Math.max(1, Math.round(num(i.quantidade) || 1));
        for (let n = 1; n <= total; n++) frentes.push({ codigo: i.codigo, qtd: 1, tipo: 'quadro', servico: true, indice: n, total, descricao: prod(i.codigo).descricao || i.descricao || i.codigo, unidade: prod(i.codigo).unidade || i.unidade || null });
      });
      return { frentes, outros };
    }
    const por = new Map();
    [...pcp].sort((a, b) => num(a.seq) - num(b.seq)).forEach((i) => { if (!por.has(i.codigo)) por.set(i.codigo, []); por.get(i.codigo).push(i); });
    const frentes = [...por.entries()].map(([codigo, l]) => {
      const p = prod(codigo), montagem = ((dados.filhos || {})[codigo] || []).length > 0;
      // Corrimão tem estrutura (kit de emenda) mas NÃO é quadro: a família manda (decisão de 22/10/2026).
      const corrimao = /CORRIM/i.test(String(p.familia || ''));
      const vivas = l.filter((i) => num(i.quantidade) > 0);
      return { codigo, qtd: l.reduce((a, i) => a + num(i.quantidade), 0), linhas: vivas.map((i) => num(i.quantidade)), tipo: corrimao ? 'corrimao' : montagem ? 'quadro' : 'corte',
        descricao: p.descricao || (l[0] && l[0].descricao) || codigo, unidade: p.unidade || (l[0] && l[0].unidade) || null };
    });
    return { frentes, outros };
  }

  /* Quantidade de cada ordem de corrimão: em metros, uma por linha do pedido; em peças, uma por peça. */
  function pecasDoCorrimao(f) {
    if (porLinha(f.unidade)) return f.linhas && f.linhas.length ? [...f.linhas] : [num(f.qtd) || 1];
    return Array(Math.max(1, Math.ceil(num(f.qtd) || 1))).fill(1);
  }
  /* Lances do corte, na ordem do pedido. Uma linha só continua um lance só. */
  const lancesDoCorte = (f) => (f.linhas && f.linhas.length ? [...f.linhas] : [num(f.qtd)]);
  /* Quantas ordens de fabricação o plano cria. */
  const totalDeOrdens = (p) => p.frentes.reduce((a, f) => a + (f.tipo === 'corrimao' ? pecasDoCorrimao(f).length : 1), 0);

  const api = { plano, pecasDoCorrimao, lancesDoCorte, totalDeOrdens };
  if (typeof window !== 'undefined') window.PcpPlano = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
