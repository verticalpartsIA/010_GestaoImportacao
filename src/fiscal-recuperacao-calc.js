/* Financeiro & Preços › Fiscal & Reforma: regras puras da Recuperação (sem banco, sem tela).
   docs/modulos/05_financeiro_precos.md, 5.7. Datas em "AAAA-MM-DD".

   Tese: STF, Tema 69 (RE 574.706) — o ICMS destacado não entra na base do PIS e da Cofins.
   A VerticalParts é do Lucro Presumido: PIS 0,65% e Cofins 3% cumulativos até dez/2026.
   O que esta conta mede é o PIS/Cofins DESTACADO nas notas (cópia do Omie em analise_notas),
   não o tributo apurado e pago: o valor recuperável de verdade sai da EFD-Contribuições e dos
   pagamentos, conferidos pela Contabilidade. A tela diz isso. */
(function (root) {
  const PIS = 0.0065;
  const COFINS = 0.03;
  const cent = (n) => Math.round(n * 100) / 100;
  const num = (v) => Number(v) || 0;
  /* Folga de comparação: 1% do PIS destacado, no mínimo 5 centavos (arredondamento por item). */
  const perto = (a, b, ref) => Math.abs(a - b) <= Math.max(0.05, 0.01 * ref);
  const valida = (n) => !n.cancelada && !n.inutilizada && !n.denegada;

  /* 'com_icms' (base = valor dos produtos), 'sem_icms' (base = produtos − ICMS) ou null (não dá para dizer:
     sem PIS, sem ICMS ou alíquota que não bate com nenhuma das duas). */
  function baseDoPis(n) {
    const pis = num(n.pis), icms = num(n.icms), v = num(n.valor_produtos);
    if (!(pis > 0) || !(icms > 0) || !(v > 0)) return null;
    const dCom = Math.abs(pis - PIS * v), dSem = Math.abs(pis - PIS * (v - icms));
    const com = perto(pis, PIS * v, pis), sem = perto(pis, PIS * (v - icms), pis);
    /* ICMS pequeno: as duas bases cabem na folga. Vale a mais próxima; empate = não dá para dizer. */
    if (com && sem) return dCom < dSem ? 'com_icms' : dSem < dCom ? 'sem_icms' : null;
    if (com) return 'com_icms';
    if (sem) return 'sem_icms';
    return null;
  }

  /* Quanto do PIS e da Cofins destacados passou do certo (base sem o ICMS). Nunca negativo. */
  function aMais(n) {
    const base = num(n.valor_produtos) - num(n.icms);
    const pis = Math.max(0, num(n.pis) - PIS * base);
    const cofins = Math.max(0, num(n.cofins) - COFINS * base);
    return { pis: cent(pis), cofins: cent(cofins), total: cent(pis + cofins) };
  }

  /* Venda (saída normal ou complementar) conta a favor; devolução de venda (entrada com finalidade 4) desconta,
     porque a receita devolvida sai da base. Outras notas ficam de fora. */
  function papel(n) {
    if (n.tipo_nf === '1' && (n.finalidade === '1' || n.finalidade === '2')) return 'venda';
    if (n.tipo_nf === '0' && n.finalidade === '4') return 'devolucao';
    return null;
  }

  function memoria(n) {
    const v = num(n.valor_produtos), icms = num(n.icms), base = v - icms;
    const pisNota = cent(num(n.pis)), cofinsNota = cent(num(n.cofins)), pisCerto = cent(PIS * base), cofinsCerto = cent(COFINS * base);
    /* Diferença das parcelas já arredondadas, para bater com o que a tela mostra linha a linha. */
    return {
      numero: n.numero, data: n.data, cfops: n.cfops || [], valorProdutos: cent(v), icms: cent(icms),
      pisNota, cofinsNota, baseCerta: cent(base), pisCerto, cofinsCerto,
      aMais: cent(Math.max(0, pisNota + cofinsNota - pisCerto - cofinsCerto)),
    };
  }

  function resumir(notas) {
    const porAno = {}, porMes = {};
    const tot = { notas: 0, devolucoes: 0, pis: 0, cofins: 0, total: 0, icms: 0, semIcms: 0 };
    let exemplo = null, ultimaComIcms = null;
    for (const n of notas || []) {
      if (!valida(n)) continue;
      const p = papel(n);
      if (!p) continue;
      const b = baseDoPis(n);
      if (b === 'sem_icms' && p === 'venda') tot.semIcms++;
      if (b !== 'com_icms') continue;
      const s = p === 'devolucao' ? -1 : 1;
      const m = aMais(n);
      const ano = n.data.slice(0, 4), mes = n.data.slice(0, 7);
      const a = porAno[ano] || (porAno[ano] = { ano, notas: 0, devolucoes: 0, icms: 0, pis: 0, cofins: 0, total: 0 });
      porMes[mes] = cent((porMes[mes] || 0) + s * m.total);
      if (p === 'venda') { a.notas++; tot.notas++; } else { a.devolucoes++; tot.devolucoes++; }
      a.icms = cent(a.icms + s * num(n.icms)); a.pis = cent(a.pis + s * m.pis); a.cofins = cent(a.cofins + s * m.cofins); a.total = cent(a.total + s * m.total);
      tot.icms = cent(tot.icms + s * num(n.icms)); tot.pis = cent(tot.pis + s * m.pis); tot.cofins = cent(tot.cofins + s * m.cofins); tot.total = cent(tot.total + s * m.total);
      if (p === 'venda') {
        if (!ultimaComIcms || n.data > ultimaComIcms) ultimaComIcms = n.data;
        if (!exemplo || n.data > exemplo.data || (n.data === exemplo.data && String(n.numero) > String(exemplo.numero))) exemplo = n;
      }
    }
    const meses = Object.keys(porMes).sort().map((mes) => ({ mes, total: porMes[mes] }));
    return { anos: Object.values(porAno).sort((x, y) => x.ano.localeCompare(y.ano)), meses, totais: tot, exemplo: exemplo ? memoria(exemplo) : null, ultimaComIcms };
  }

  /* Prescrição: 5 anos contados do pagamento (CTN, art. 168). Supõe o pagamento no vencimento, dia 25 do mês
     seguinte à competência; a data real do pagamento vem da Contabilidade. Devolve a competência mais antiga
     ainda dentro do prazo e até quando ela pode ser pedida. */
  function prescricao(hoje) {
    const y = +hoje.slice(0, 4), m = +hoje.slice(5, 7), d = +hoje.slice(8, 10);
    // pagamento mais antigo ainda no prazo: dia 25 de (hoje − 5 anos), ou do mês seguinte se o dia 25 já passou
    let py = y - 5, pm = m;
    if (d > 25) { pm++; if (pm > 12) { pm = 1; py++; } }
    let cy = py, cm = pm - 1; if (cm < 1) { cm = 12; cy--; }
    const dois = (x) => String(x).padStart(2, '0');
    return { competencia: `${cy}-${dois(cm)}`, pagamento: `${py}-${dois(pm)}-25`, prazoAte: `${py + 5}-${dois(pm)}-25` };
  }

  /* NCM de listas típicas de PIS/Cofins monofásico ou de produto que não é peça de elevador: suspeita a conferir
     com a Engenharia e o despachante, nunca correção automática. */
  const NCM_SUSPEITOS = [
    ['2710', 'combustível ou óleo de petróleo'], ['2711', 'gás de petróleo'],
    ['3003', 'medicamento'], ['3004', 'medicamento'],
    ['3303', 'perfumaria'], ['3304', 'cosmético'], ['3305', 'cosmético'], ['3307', 'perfumaria'],
    ['4011', 'pneu'], ['4013', 'câmara de ar'], ['8708', 'peça de veículo'],
    ['2201', 'bebida'], ['2202', 'bebida'], ['2203', 'bebida'],
  ];
  function ncmSuspeito(ncm) {
    const d = String(ncm || '').replace(/\D/g, '');
    if (d.length < 4) return null;
    const achado = NCM_SUSPEITOS.find(([p]) => d.startsWith(p));
    return achado ? achado[1] : null;
  }

  const api = { PIS, COFINS, baseDoPis, aMais, papel, memoria, resumir, prescricao, ncmSuspeito, NCM_SUSPEITOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FiscalRecuperacaoCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
