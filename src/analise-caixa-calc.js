/* CRM › Análise › Caixa: ponte do lucro da DRE para os títulos lançados e para o movimento dos bancos.
   Regras puras. Agrupamento das categorias fora da DRE vindo da planilha de referência (docs/modulos/02_crm.md, 2.5.12). */
(function (root) {
  const D = typeof module !== 'undefined' && module.exports ? require('./analise-dre-calc.js') : root.AnaliseDreCalc;
  const lista = (s) => s.split(' ');

  const GRUPOS = [
    ['irpjPago', 'IRPJ e CSLL pagos (a DRE usa estimativa)', '2.06.05 2.06.06'],
    ['adiantFornecedor', 'Adiantamento a fornecedores', '2.08.01'],
    ['adiantCliente', 'Adiantamento de clientes', '1.04.01'],
    ['ativo', 'Compra de ativo e consórcios', '2.07.03 2.07.93 2.07.96 2.07.97 2.13.80 2.13.83 2.13.84 2.13.88 2.13.95'],
    ['estoque', 'Compra de mercadoria e matéria-prima (estoque)', '2.01.01 2.01.90 2.01.95 2.01.99'],
    ['devCompra', 'Devoluções de compras', '1.03.01'],
    ['devVenda', 'Devoluções pagas a clientes (a DRE usa a nota)', '2.09.01 2.09.02 2.09.05'],
    ['lucros', 'Distribuição de lucros', '2.12.99 2.17.98'],
    ['emprestimoBanco', 'Empréstimos bancários (principal)', '1.02.99 2.05.03'],
    ['emprestimoSocio', 'Empréstimos de sócios', '1.04.97 2.08.99'],
    ['importacao', 'Importação: numerário (estoque)', '1.03.98 2.08.98'],
    ['impostosPagos', 'Impostos sobre vendas pagos (a DRE usa a nota)', '2.06.01 2.06.02 2.06.03 2.06.04'],
    ['terceiros', 'Material de terceiros e retornos', '1.06.97 2.15.96 2.15.97 2.15.99'],
    ['servicosRecebidos', 'Recebimento de serviços já em nota ou adiantamento', ''],
    ['vendas', 'Recebimento de vendas de produtos (a DRE usa a nota)', '1.01.01 1.01.83 1.01.89 1.01.90 1.01.92 1.01.99'],
    ['transferencias', 'Transferências entre contas e filial', '1.07.99 2.18.99'],
    ['outros', 'Outros títulos sem linha na DRE nem grupo', ''],
  ];
  const GRUPO_DA_CATEGORIA = new Map();
  GRUPOS.forEach(([chave, , cats]) => lista(cats).filter(Boolean).forEach((c) => GRUPO_DA_CATEGORIA.set(c, chave)));

  const DA_DRE = new Set(Object.values(D.CATEGORIAS).flat());
  const num = (v) => Number(v) || 0;
  const centavos = (n) => Math.round(n * 100) / 100;

  /* Em que grupo da ponte o título entra; null = já está dentro do lucro da DRE. */
  function grupoDoTitulo(t) {
    if (D.SERVICOS.includes(t.categoria)) return t.com_nota ? 'servicosRecebidos' : null;
    if (DA_DRE.has(t.categoria)) return null;
    return GRUPO_DA_CATEGORIA.get(t.categoria) || 'outros';
  }

  /* Movimento realizado nas contas que entram no caixa, sem transferência entre contas. */
  function caixaPorMes(lancamentos, contas, ano, hoje) {
    const meses = Array(12).fill(0);
    const prefixo = String(ano) + '-';
    for (const l of lancamentos) {
      if (!l.data.startsWith(prefixo) || l.data > hoje || l.situacao === 'Previsto') continue;
      if (contas[l.conta] === false || /^0\.01(\.|$)/.test(l.categoria || '')) continue;
      meses[Number(l.data.slice(5, 7)) - 1] += num(l.valor);
    }
    return meses.map(centavos);
  }

  function ponte(notas, titulos, ano) {
    const dre = D.calcular(notas, titulos, ano);
    const t = dre.total;
    const grupos = Object.fromEntries(GRUPOS.map(([k]) => [k, 0]));
    const titulosPorMes = Array(12).fill(0);
    const prefixo = String(ano) + '-';
    for (const x of titulos) {
      if (!x.emissao || !x.emissao.startsWith(prefixo)) continue;
      const valor = (x.tipo === 'R' ? 1 : -1) * num(x.valor);
      titulosPorMes[Number(x.emissao.slice(5, 7)) - 1] += valor;
      const g = grupoDoTitulo(x);
      if (g) grupos[g] += valor;
    }
    const linhas = [
      { chave: 'lucro', rotulo: 'Lucro líquido da DRE', valor: t.lucroLiquido },
      { chave: 'notas', rotulo: 'Tira: receita das notas, líquida de devoluções e impostos (não é título)', valor: -(t.receitaProdutos + t.devolucoes + t.icms + t.ipi + t.pisCofins + (t.cbsIbs || 0)) },
      { chave: 'cmv', rotulo: 'Volta: custo das mercadorias e baixas (não passam por título)', valor: -(t.cmv + t.cmvEstimado + t.baixas) },
      { chave: 'estimativas', rotulo: 'Volta: impostos estimados (IRPJ, CSLL e serviços)', valor: -(t.irpjCsll + t.impostosServico) },
      ...GRUPOS.map(([chave, rotulo]) => ({ chave, rotulo, valor: grupos[chave] })),
    ].map((l) => ({ ...l, valor: centavos(l.valor) })).filter((l) => l.valor || l.chave === 'lucro');
    return { linhas, saldoTitulos: centavos(titulosPorMes.reduce((s, v) => s + v, 0)), titulosPorMes: titulosPorMes.map(centavos) };
  }

  /* Até o mês de hoje ou o último com título, para o total bater com as colunas. */
  function mesesAMostrar(titulosPorMes, mesAtual) {
    return titulosPorMes.reduce((ultimo, v, i) => (v && i + 1 > ultimo ? i + 1 : ultimo), mesAtual);
  }

  const api = { mesesAMostrar, ponte, caixaPorMes, grupoDoTitulo, GRUPOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AnaliseCaixaCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
