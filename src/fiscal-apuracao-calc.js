/* Financeiro & Preços › Fiscal & Reforma › Apuração e prazos: regras puras (sem banco, sem tela).
   docs/modulos/05_financeiro_precos.md, 5.7. Fase 3.

   CBS e IBS destacados nas notas, por mês: débito = vendas (saída normal ou complementar, CFOP de venda)
   menos devoluções de venda (entrada com finalidade 4, CFOP de devolução); crédito = CBS/IBS destacados nas
   notas de entrada emitidas pela própria VerticalParts (importação, por exemplo). Os CFOPs de venda e de
   devolução são os da DRE da CRM › Análise (uma regra em um lugar só, Art. 44: AnaliseDreCalc).
   Limite conhecido: a listagem de notas do Omie só traz as notas emitidas pela empresa, então a compra de
   fornecedor nacional não entra no crédito (o crédito real é maior). 2026 é ano de teste (ADCT, art. 125):
   CBS 0,9% e IBS 0,1% destacados e compensáveis; a cobrança começa em 2027. */
(function (root) {
  const dre = () => (typeof module !== 'undefined' && module.exports ? require('./analise-dre-calc.js') : root.AnaliseDreCalc);
  const num = (v) => Number(v) || 0;
  const cent = (n) => Math.round(n * 100) / 100;
  const COBRADO_DESDE = 2027;

  function apurar(notas) {
    const D = dre();
    const porMes = new Map();
    const mes = (m) => porMes.get(m) || (porMes.set(m, { mes: m, debitoCbs: 0, debitoIbs: 0, creditoCbs: 0, creditoIbs: 0, notasVenda: 0, notasCredito: 0 }), porMes.get(m));
    for (const n of notas || []) {
      if (!n.data || n.cancelada || n.inutilizada || n.denegada) continue;
      const m = mes(n.data.slice(0, 7));
      let contouVenda = false, contouCredito = false;
      for (const i of n.por_cfop || []) {
        const cfop = String(i.cfop || '').replace(/\D/g, '').slice(1);
        const venda = n.tipo_nf === '1' && ['1', '2', null, undefined].includes(n.finalidade) && D.CFOP_VENDA.includes(cfop);
        const devolucao = n.tipo_nf === '0' && n.finalidade === '4' && D.CFOP_DEVOLUCAO.includes(cfop);
        if (venda || devolucao) {
          const s = venda ? 1 : -1;
          m.debitoCbs += s * num(i.cbs); m.debitoIbs += s * num(i.ibs);
          if (venda && (num(i.cbs) || num(i.ibs))) contouVenda = true;
        } else if (n.tipo_nf === '0' && n.finalidade !== '4') {
          m.creditoCbs += num(i.cbs); m.creditoIbs += num(i.ibs);
          if (num(i.cbs) || num(i.ibs)) contouCredito = true;
        }
      }
      if (contouVenda) m.notasVenda++;
      if (contouCredito) m.notasCredito++;
    }
    const meses = [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes)).map((m) => {
      const x = { ...m };
      for (const k of ['debitoCbs', 'debitoIbs', 'creditoCbs', 'creditoIbs']) x[k] = cent(x[k]);
      x.saldoCbs = cent(x.debitoCbs - x.creditoCbs);
      x.saldoIbs = cent(x.debitoIbs - x.creditoIbs);
      x.teste = Number(x.mes.slice(0, 4)) < COBRADO_DESDE;
      return x;
    }).filter((m) => m.debitoCbs || m.debitoIbs || m.creditoCbs || m.creditoIbs);
    const soma = (k) => cent(meses.reduce((s, m) => s + m[k], 0));
    return { meses, total: { debitoCbs: soma('debitoCbs'), debitoIbs: soma('debitoIbs'), creditoCbs: soma('creditoCbs'), creditoIbs: soma('creditoIbs'), saldoCbs: soma('saldoCbs'), saldoIbs: soma('saldoIbs') } };
  }

  const api = { apurar, COBRADO_DESDE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FiscalApuracaoCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
