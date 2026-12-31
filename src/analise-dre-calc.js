/* CRM › Análise › DRE: regras puras. Competência: receita pela emissão da nota de venda/entrega (o simples
   faturamento 922 fica de fora), despesas pela emissão do título. Valores com sinal: receita +, custo −.
   Regras e categorias vêm da DRE de referência (docs/modulos/02_crm.md, 2.5.12). */
(function (root) {
  const lista = (s) => s.split(' ');
  const faixa = (pre, de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => pre + String(de + i).padStart(2, '0'));

  const CFOP_VENDA = lista('101 102 103 105 106 107 108 109 110 116 117 118 119 120 122 123 124 125 401 402 403 404 405');
  const CFOP_DEVOLUCAO = lista('201 202 203 204 410 411');
  const CFOP_BAIXA = lista('910 911 927');
  const SERVICOS = lista('1.01.02 1.01.82 1.01.84 1.01.85 1.01.86 1.01.87 1.01.88');
  /* Reforma tributária (LC 214/2025): 2026 é ano de teste (CBS 0,9% e IBS 0,1% destacados, sem recolhimento);
     a partir de 2027 a CBS é cobrada e PIS e COFINS acabam. Antes disso, CBS e IBS só aparecem como informação. */
  const CBS_IBS_COBRADO_DESDE = 2027;

  const PREMISSAS = { irpjMercadoria: 0.08, csllMercadoria: 0.12, presuncaoServico: 0.32, irpj: 0.15, adicionalIrpj: 0.10, limiteTrimestre: 60000, csll: 0.09, impostosServico: 0.0865 };

  /* linha da DRE → categorias do Omie (contas a pagar e a receber). */
  const CATEGORIAS = {
    difal: ['2.06.93'],
    custoServicos: lista('2.01.89 2.01.97 2.04.95'),
    outrosCustos: lista('2.01.02 2.01.03 2.01.94 2.01.96'),
    comissoes: lista('2.02.01 2.02.90 2.02.91 2.02.92 2.02.93'),
    fretes: lista('1.04.02 2.02.89 2.02.99'),
    multas: lista('2.02.98 2.11.89'),
    pessoal: ['2.03.02', ...faixa('2.03.', 42, 94)],
    administrativas: [...lista('1.03.04 1.04.98 2.01.93 2.04.01 2.04.03 2.04.04 2.04.05 2.04.06 2.04.07 2.04.09 2.04.10 2.04.12 2.04.69'),
      ...faixa('2.04.', 70, 80), ...lista('2.04.86 2.04.87 2.04.88 2.04.90 2.04.94 2.04.96 2.04.97 2.04.98 2.04.99 2.06.94 2.06.98 2.06.99 2.13.96 2.16.97')],
    assessorias: lista('2.10.94 2.10.96 2.10.97 2.10.98 2.10.99'),
    marketing: lista('2.02.02 2.02.94 2.04.84 2.11.91 2.11.95 2.11.97'),
    tributos: lista('2.06.92 2.06.95 2.06.97'),
    despesaFinanceira: lista('2.05.01 2.05.02 2.05.04 2.05.94 2.05.96 2.05.97 2.05.98 2.05.99'),
    receitaFinanceira: lista('1.02.01 1.02.95 1.04.91'),
    naoOperacional: lista('1.02.94 1.02.96 1.04.95 1.04.99 2.04.68'),
  };
  /* Fora do resultado de propósito (estoque, impostos pagos, empréstimo, lucros, transferências, adiantamentos…). */
  const FORA = new Set([...lista('2.01.01 2.01.90 2.01.95 2.01.99 1.02.99 2.05.03 2.06.01 2.06.02 2.06.03 2.06.04 2.06.05 2.06.06 2.07.03 2.07.93 2.07.96 2.07.97 2.13.80 2.13.83 2.13.84 2.13.88 2.13.95 2.08.01 1.03.98 2.08.98 1.04.97 2.08.99 2.09.01 2.09.02 2.09.05 2.12.99 2.17.98 1.06.97 2.15.96 2.15.97 2.15.99 1.07.99 2.18.99 1.01.01 1.01.83 1.01.89 1.01.90 1.01.92 1.01.99 1.03.01 1.04.01'), ...SERVICOS]);
  const LINHA_DA_CATEGORIA = new Map();
  Object.entries(CATEGORIAS).forEach(([linha, cats]) => cats.forEach((c) => LINHA_DA_CATEGORIA.set(c, linha)));

  const linhaNegocio = (cat) => (cat === '1.01.90' ? 'Elevadores' : cat === '1.01.92' ? 'Escadas e esteiras' : /^1\.01\.8[4-9]$/.test(cat || '') ? 'Serviços e industrialização' : 'Peças');

  /* Ordem de exibição. `total` = linha calculada. */
  const LINHAS = [
    ['receitaProdutos', 'Receita bruta de produtos'], ['receitaServicos', 'Receita de serviços e locação'], ['receitaBruta', 'Receita bruta', true],
    ['devolucoes', '(−) Devoluções de vendas'], ['icms', '(−) ICMS'], ['ipi', '(−) IPI'], ['pisCofins', '(−) PIS e COFINS'], ['difal', '(−) ICMS ST e DIFAL'], ['cbsIbs', '(−) CBS e IBS'], ['impostosServico', '(−) Impostos sobre serviços (estimado)'], ['receitaLiquida', 'Receita líquida', true],
    ['cmv', '(−) Custo das mercadorias vendidas'], ['cmvEstimado', '(−) Custo estimado de itens sem custo'], ['custoServicos', '(−) Custo dos serviços'], ['outrosCustos', '(−) Outros custos'], ['baixas', '(−) Baixas de estoque'], ['lucroBruto', 'Lucro bruto', true],
    ['comissoes', '(−) Comissões'], ['fretes', '(−) Fretes de venda e devolução'], ['multas', '(−) Bonificações e multas'], ['margemContribuicao', 'Margem de contribuição', true],
    ['pessoal', '(−) Pessoal'], ['administrativas', '(−) Administrativas e ocupação'], ['assessorias', '(−) Assessorias'], ['marketing', '(−) Marketing, feiras e comercial'], ['tributos', '(−) Outros tributos'], ['ebitda', 'EBITDA', true],
    ['despesaFinanceira', '(−) Despesas financeiras'], ['receitaFinanceira', '(+) Receitas financeiras'], ['naoOperacional', '(+/−) Não operacionais'], ['resultadoAntesIr', 'Resultado antes do IR', true],
    ['irpjCsll', '(−) IRPJ e CSLL (estimado)'], ['lucroLiquido', 'Lucro líquido', true],
  ].map(([chave, rotulo, total]) => ({ chave, rotulo, total: !!total }));
  const SOMAS = {
    receitaBruta: ['receitaProdutos', 'receitaServicos'],
    receitaLiquida: ['receitaBruta', 'devolucoes', 'icms', 'ipi', 'pisCofins', 'difal', 'cbsIbs', 'impostosServico'],
    lucroBruto: ['receitaLiquida', 'cmv', 'cmvEstimado', 'custoServicos', 'outrosCustos', 'baixas'],
    margemContribuicao: ['lucroBruto', 'comissoes', 'fretes', 'multas'],
    ebitda: ['margemContribuicao', 'pessoal', 'administrativas', 'assessorias', 'marketing', 'tributos'],
    resultadoAntesIr: ['ebitda', 'despesaFinanceira', 'receitaFinanceira', 'naoOperacional'],
    lucroLiquido: ['resultadoAntesIr', 'irpjCsll'],
  };

  const LINHAS_NEGOCIO = ['Peças', 'Elevadores', 'Escadas e esteiras', 'Serviços e industrialização'];
  const LINHAS_DE_GASTO = new Set(['difal', 'custoServicos', 'outrosCustos', 'comissoes', 'fretes', 'multas', 'pessoal', 'administrativas', 'assessorias', 'marketing', 'tributos', 'despesaFinanceira']);

  const num = (v) => Number(v) || 0;
  const centavos = (n) => Math.round(n * 100) / 100;

  /* Premissas salvas na aba Premissas; o que não foi salvo usa o padrão do código. */
  let salvas = {};
  const CHAVE_CUSTO = { 'Peças': 'custoPecas', 'Elevadores': 'custoElevadores', 'Escadas e esteiras': 'custoEscadas' };
  function usarPremissas(valores) {
    salvas = {};
    for (const [chave, v] of Object.entries(valores || {})) if (v !== null && v !== '' && Number.isFinite(Number(v))) salvas[chave] = Number(v);
  }

  function calcular(notas, titulos, ano) {
    const p = { ...PREMISSAS, ...salvas };
    const prefixo = String(ano) + '-';
    const meses = Array.from({ length: 12 }, () => Object.fromEntries(LINHAS.map((l) => [l.chave, 0])));
    const mesDe = (d) => (d && d.startsWith(prefixo) ? meses[Number(d.slice(5, 7)) - 1] : null);
    const semCusto = []; // { mes, linha, valor }
    const comCusto = {}; // linha → { valor, cmc }
    let vendidoSemCusto = 0;
    const porLinha = Object.fromEntries(LINHAS_NEGOCIO.map((l) => [l, { receita: 0, custo: 0 }]));
    const despesas = {}; // categoria → { valor positivo = gasto, linha }
    let semLinha = 0;
    /* CBS e IBS por mês: débito das vendas (menos devoluções) e crédito destacado nas notas de entrada próprias
       (importação, por exemplo). Compra de fornecedor nacional não passa por aqui: o crédito dela não é lido. */
    const cobrado = Number(ano) >= CBS_IBS_COBRADO_DESDE;
    const cbsIbsMes = Array.from({ length: 12 }, () => ({ debito: 0, credito: 0 }));

    for (const n of notas) {
      const m = mesDe(n.data);
      if (!m || n.cancelada || n.inutilizada || n.denegada) continue;
      const linha = linhaNegocio(n.categoria);
      for (const i of n.por_cfop || []) {
        const cfop = String(i.cfop || '').replace(/\D/g, '').slice(1);
        const venda = n.tipo_nf === '1' && ['1', '2', null, undefined].includes(n.finalidade) && CFOP_VENDA.includes(cfop);
        const devolucao = n.tipo_nf === '0' && n.finalidade === '4' && CFOP_DEVOLUCAO.includes(cfop);
        if (venda || devolucao) {
          const s = venda ? 1 : -1;
          if (venda) m.receitaProdutos += num(i.total); else m.devolucoes -= num(i.total);
          m.icms -= s * num(i.icms); m.ipi -= s * num(i.ipi); m.pisCofins -= s * (num(i.pis) + num(i.cofins));
          m.cmv -= s * num(i.cmc);
          const cbsIbs = num(i.cbs) + num(i.ibs);
          if (cobrado) m.cbsIbs -= s * cbsIbs;
          cbsIbsMes[meses.indexOf(m)].debito += s * cbsIbs;
          porLinha[linha].receita += s * num(i.total); porLinha[linha].custo -= s * num(i.cmc);
          if (venda) {
            const x = comCusto[linha] || (comCusto[linha] = { valor: 0, cmc: 0 });
            x.valor += num(i.total) - num(i.sem_custo); x.cmc += num(i.cmc);
            if (num(i.sem_custo)) { semCusto.push({ m, linha, valor: num(i.sem_custo) }); vendidoSemCusto += num(i.sem_custo); }
          }
        } else if (n.tipo_nf === '1' && CFOP_BAIXA.includes(cfop)) {
          m.baixas -= num(i.cmc);
        } else if (n.tipo_nf === '0') {
          cbsIbsMes[meses.indexOf(m)].credito += num(i.cbs) + num(i.ibs);
        }
      }
    }
    /* Item vendido sem custo no Omie: usa o percentual de custo da própria linha no ano. */
    for (const x of semCusto) {
      // Serviços não recebe estimativa (critério da DRE de referência: só Peças, Elevadores e Escadas).
      const base = x.linha === 'Serviços e industrialização' ? null : comCusto[x.linha];
      const fixo = salvas[CHAVE_CUSTO[x.linha]];
      const pct = fixo !== undefined ? fixo : base && base.valor > 0 ? base.cmc / base.valor : null;
      if (pct !== null) {
        const estimado = x.valor * pct;
        x.m.cmvEstimado -= estimado; porLinha[x.linha].custo -= estimado;
      }
    }

    for (const t of titulos) {
      const m = mesDe(t.emissao);
      if (!m) continue;
      const valor = (t.tipo === 'R' ? 1 : -1) * num(t.valor);
      if (t.tipo === 'R' && SERVICOS.includes(t.categoria)) {
        if (!t.com_nota) { m.receitaServicos += valor; porLinha['Serviços e industrialização'].receita += valor; }
        continue;
      }
      const linha = LINHA_DA_CATEGORIA.get(t.categoria);
      if (linha) {
        m[linha] += valor;
        if (LINHAS_DE_GASTO.has(linha)) (despesas[t.categoria] || (despesas[t.categoria] = { valor: 0, linha })).valor -= valor;
      }
      else if (!FORA.has(t.categoria) && !/^0\./.test(t.categoria || '')) semLinha += num(t.valor);
    }
    meses.forEach((m) => { m.impostosServico = -m.receitaServicos * p.impostosServico; });

    const somar = (m, chaves) => chaves.forEach((k) => { m[k] = SOMAS[k].reduce((s, c) => s + m[c], 0); });
    meses.forEach((m) => somar(m, ['receitaBruta', 'receitaLiquida', 'lucroBruto', 'margemContribuicao', 'ebitda', 'resultadoAntesIr']));

    /* IRPJ e CSLL pelo Lucro Presumido, por trimestre, rateado pela receita do mês. */
    for (let t = 0; t < 4; t += 1) {
      const tri = meses.slice(t * 3, t * 3 + 3);
      const soma = (f) => tri.reduce((s, m) => s + f(m), 0);
      const mercadoria = Math.max(0, soma((m) => m.receitaProdutos + m.devolucoes + m.ipi));
      const servico = soma((m) => m.receitaServicos);
      const outras = soma((m) => m.receitaFinanceira + Math.max(0, m.naoOperacional));
      const baseIrpj = mercadoria * p.irpjMercadoria + servico * p.presuncaoServico + outras;
      const baseCsll = mercadoria * p.csllMercadoria + servico * p.presuncaoServico + outras;
      const imposto = baseIrpj * p.irpj + Math.max(0, baseIrpj - p.limiteTrimestre) * p.adicionalIrpj + baseCsll * p.csll;
      /* Trimestre sem venda nem serviço: rateia pela receita financeira e não operacional. */
      const peso = soma((m) => m.receitaBruta) > 0 ? (m) => m.receitaBruta : (m) => m.receitaFinanceira + Math.max(0, m.naoOperacional);
      const somaPeso = soma(peso);
      tri.forEach((m) => { m.irpjCsll = somaPeso > 0 ? -imposto * (peso(m) / somaPeso) : 0; });
    }
    meses.forEach((m) => somar(m, ['lucroLiquido']));

    const total = Object.fromEntries(LINHAS.map((l) => [l.chave, centavos(meses.reduce((s, m) => s + m[l.chave], 0))]));
    meses.forEach((m) => Object.keys(m).forEach((k) => { m[k] = centavos(m[k]); }));
    /* Percentual de custo observado em cada linha (itens com custo), o que vale quando nada é salvo. */
    const percentuaisCusto = Object.fromEntries(Object.entries(CHAVE_CUSTO).map(([linha, chave]) => [chave, comCusto[linha] && comCusto[linha].valor > 0 ? comCusto[linha].cmc / comCusto[linha].valor : null]));
    const cbsIbs = {
      cobrado,
      meses: cbsIbsMes.map((x) => ({ debito: centavos(x.debito), credito: centavos(x.credito), saldo: centavos(x.debito - x.credito) })),
      debito: centavos(cbsIbsMes.reduce((s, x) => s + x.debito, 0)),
      credito: centavos(cbsIbsMes.reduce((s, x) => s + x.credito, 0)),
    };
    cbsIbs.saldo = centavos(cbsIbs.debito - cbsIbs.credito);
    return { ano: Number(ano), premissas: p, cbsIbs, percentuaisCusto, meses, total, porLinha, despesas, semCusto: centavos(vendidoSemCusto), semLinha: centavos(semLinha) };
  }

  /* Meses a mostrar: até o mês de hoje ou o último com valor, para o total bater com as colunas. */
  function mesesAMostrar(meses, mesAtual) {
    let ultimo = mesAtual;
    meses.forEach((m, i) => { if (i + 1 > ultimo && LINHAS.some((l) => m[l.chave])) ultimo = i + 1; });
    return ultimo;
  }

  function margemPorLinha(dre) {
    const linhas = LINHAS_NEGOCIO.map((linha) => {
      const { receita, custo } = dre.porLinha[linha];
      return { linha, receita: centavos(receita), custo: centavos(custo), margem: centavos(receita + custo) };
    });
    const soma = (k) => centavos(linhas.reduce((s, l) => s + l[k], 0));
    return [...linhas, { linha: 'Total', receita: soma('receita'), custo: soma('custo'), margem: soma('margem') }];
  }

  /* Ponto de equilíbrio sem margem de contribuição positiva não existe: volta null. */
  function equilibrio(t) {
    const despesasFixas = -(t.pessoal + t.administrativas + t.assessorias + t.marketing + t.tributos);
    const taxa = t.receitaLiquida > 0 ? t.margemContribuicao / t.receitaLiquida : 0;
    const outros = t.despesaFinanceira + t.receitaFinanceira + t.naoOperacional;
    return {
      receitaLiquida: t.receitaLiquida, margemContribuicao: t.margemContribuicao, despesasFixas: centavos(despesasFixas),
      ponto: taxa > 0 ? centavos(despesasFixas / taxa) : null,
      pontoComFinanceiro: taxa > 0 ? centavos((despesasFixas - outros) / taxa) : null,
    };
  }

  function maioresVariacoes(antes, depois, quantas) {
    return LINHAS.filter((l) => !l.total)
      .map((l) => ({ chave: l.chave, valor: centavos(depois[l.chave] - antes[l.chave]) }))
      .filter((v) => v.valor)
      .sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor))
      .slice(0, quantas);
  }

  const api = { CBS_IBS_COBRADO_DESDE, usarPremissas, SERVICOS, calcular, mesesAMostrar, margemPorLinha, equilibrio, maioresVariacoes, LINHAS, CATEGORIAS, PREMISSAS, linhaNegocio, CFOP_VENDA, CFOP_DEVOLUCAO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AnaliseDreCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
