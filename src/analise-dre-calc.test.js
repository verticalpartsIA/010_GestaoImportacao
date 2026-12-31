const test = require('node:test');
const assert = require('node:assert');
const D = require('./analise-dre-calc.js');

// Dados inventados.
const item = (cfop, total, extra = {}) => ({ cfop, total, cmc: 0, sem_custo: 0, icms: 0, ipi: 0, pis: 0, cofins: 0, ...extra });
const nota = (data, itens, extra = {}) => ({ data, tipo_nf: '1', finalidade: '1', categoria: '1.01.01', por_cfop: itens, ...extra });

test('venda entra na receita com impostos e custo; simples faturamento fica de fora', () => {
  const r = D.calcular([nota('2026-02-10', [item('5.102', 1000, { cmc: 300, icms: 120, ipi: 50, pis: 6, cofins: 30 }), item('5.922', 999)])], [], 2026);
  const fev = r.meses[1];
  assert.deepEqual([fev.receitaProdutos, fev.icms, fev.ipi, fev.pisCofins, fev.cmv], [1000, -120, -50, -36, -300]);
  assert.equal(fev.receitaLiquida, 794);
  assert.equal(fev.lucroBruto, 494);
});

test('devolução reduz a receita e devolve custo e imposto', () => {
  const r = D.calcular([nota('2026-02-10', [item('1.201', 100, { cmc: 40, icms: 12 })], { tipo_nf: '0', finalidade: '4' })], [], 2026);
  const fev = r.meses[1];
  assert.deepEqual([fev.devolucoes, fev.icms, fev.cmv], [-100, 12, 40]);
});

test('item sem custo usa o percentual da própria linha no ano', () => {
  const r = D.calcular([
    nota('2026-01-10', [item('5.102', 1000, { cmc: 400 })]),
    nota('2026-03-10', [item('5.102', 500, { sem_custo: 500 })]),
  ], [], 2026);
  assert.equal(r.meses[2].cmvEstimado, -200);
  assert.equal(r.semCusto, 500);
});

test('títulos vão para a linha da categoria; compra de estoque e lucros ficam fora', () => {
  const t = (categoria, tipo, valor, extra = {}) => ({ emissao: '2026-05-05', categoria, tipo, valor, ...extra });
  const r = D.calcular([], [
    t('2.03.78', 'P', 100), t('2.04.01', 'P', 50), t('2.01.95', 'P', 999), t('2.17.98', 'P', 999),
    t('2.02.99', 'P', 30), t('1.04.02', 'R', 10), t('1.01.84', 'R', 200), t('1.01.84', 'R', 999, { com_nota: true }), t('2.99.99', 'P', 7),
  ], 2026);
  const m = r.meses[4];
  assert.deepEqual([m.pessoal, m.administrativas, m.fretes, m.receitaServicos, m.impostosServico], [-100, -50, -20, 200, -17.3]);
  assert.equal(r.semLinha, 7);
});

test('IRPJ e CSLL do trimestre com adicional', () => {
  const r = D.calcular([nota('2026-01-10', [item('5.102', 1000000)])], [], 2026);
  // IRPJ: base 80.000 → 12.000 + 2.000 de adicional. CSLL: 120.000 × 9% = 10.800.
  assert.equal(r.total.irpjCsll, -24800);
  assert.equal(r.total.lucroLiquido, 975200);
});

test('trimestre só com receita financeira mantém o imposto', () => {
  const r = D.calcular([], [{ emissao: '2026-02-05', categoria: '1.02.01', tipo: 'R', valor: 1000 }], 2026);
  assert.equal(r.total.irpjCsll, -240);
});

test('mês futuro com valor aparece na tabela', () => {
  const r = D.calcular([], [{ emissao: '2026-12-31', categoria: '2.04.01', tipo: 'P', valor: 10 }], 2026);
  assert.equal(D.mesesAMostrar(r.meses, 1), 12);
  assert.equal(D.mesesAMostrar(D.calcular([], [], 2026).meses, 3), 3);
});

test('margem por linha: devolução abate, item sem custo é estimado e serviço entra sem custo', () => {
  const r = D.calcular([
    nota('2026-01-10', [item('5.102', 1000, { cmc: 400 })]),
    nota('2026-01-11', [item('5.102', 500, { sem_custo: 500 })]),
    nota('2026-01-12', [item('1.201', 100, { cmc: 40 })], { tipo_nf: '0', finalidade: '4' }),
  ], [{ emissao: '2026-01-05', categoria: '1.01.84', tipo: 'R', valor: 200 }], 2026);
  const m = D.margemPorLinha(r);
  assert.deepEqual([m[0].receita, m[0].custo], [1400, -560]);
  assert.deepEqual([m[3].receita, m[3].custo], [200, 0]);
  assert.equal(m[4].margem, 1040);
});

test('ponto de equilíbrio e, sem margem positiva, nenhum ponto', () => {
  const base = { pessoal: -300, administrativas: -100, assessorias: 0, marketing: 0, tributos: 0, despesaFinanceira: -50, receitaFinanceira: 0, naoOperacional: 0 };
  const e = D.equilibrio({ ...base, receitaLiquida: 1000, margemContribuicao: 500 });
  assert.deepEqual([e.despesasFixas, e.ponto, e.pontoComFinanceiro], [400, 800, 900]);
  assert.equal(D.equilibrio({ ...base, receitaLiquida: 1000, margemContribuicao: -1 }).ponto, null);
});

test('despesas por categoria e maiores variações', () => {
  const r = D.calcular([], [
    { emissao: '2026-01-05', categoria: '2.04.01', tipo: 'P', valor: 80 },
    { emissao: '2026-01-05', categoria: '2.01.95', tipo: 'P', valor: 999 },
  ], 2026);
  assert.deepEqual(r.despesas, { '2.04.01': { valor: 80, linha: 'administrativas' } });
  assert.deepEqual(D.maioresVariacoes(D.calcular([], [], 2025).total, r.total, 1), [{ chave: 'administrativas', valor: -80 }]);
});

test('serviços não recebem custo estimado', () => {
  const servico = (itens) => nota('2026-01-10', itens, { categoria: '1.01.84' });
  const r = D.calcular([servico([item('5.124', 100, { cmc: 10 })]), servico([item('5.124', 100, { sem_custo: 100 })])], [], 2026);
  assert.equal(r.total.cmvEstimado, 0);
});

test('premissas salvas substituem o padrão e o vazio volta a ele', () => {
  const notas = [nota('2026-01-10', [item('5.102', 1000, { cmc: 400 })]), nota('2026-01-11', [item('5.102', 100, { sem_custo: 100 })])];
  const servico = [{ emissao: '2026-01-05', categoria: '1.01.84', tipo: 'R', valor: 100 }];
  D.usarPremissas({ impostosServico: 0.1, custoPecas: 0.5, csll: null });
  const r = D.calcular(notas, servico, 2026);
  assert.equal(r.premissas.impostosServico, 0.1);
  assert.deepEqual([r.total.impostosServico, r.total.cmvEstimado, r.percentuaisCusto.custoPecas], [-10, -50, 0.4]);
  D.usarPremissas({});
  assert.equal(D.calcular(notas, servico, 2026).total.cmvEstimado, -40);
});

test('CBS e IBS: em 2026 só informam; a partir de 2027 entram na receita líquida, com crédito da importação à parte', () => {
  const venda = (data) => nota(data, [item('5.102', 1000, { pis: 6.5, cofins: 30, cbs: 9, ibs: 1 })]);
  const devol = (data) => nota(data, [item('1.202', 100, { cbs: 0.9, ibs: 0.1 })], { tipo_nf: '0', finalidade: '4' });
  const importacao = (data) => nota(data, [item('3.102', 500, { cbs: 4.5, ibs: 0.5 })], { tipo_nf: '0', finalidade: '1' });
  const r26 = D.calcular([venda('2026-03-10'), devol('2026-03-11'), importacao('2026-03-12')], [], 2026);
  assert.equal(r26.total.cbsIbs, 0);
  assert.equal(r26.total.receitaLiquida, 1000 - 100 - 36.5);
  assert.deepEqual([r26.cbsIbs.cobrado, r26.cbsIbs.debito, r26.cbsIbs.credito, r26.cbsIbs.saldo], [false, 9, 5, 4]);
  assert.deepEqual(r26.cbsIbs.meses[2], { debito: 9, credito: 5, saldo: 4 });
  const r27 = D.calcular([venda('2027-01-10'), devol('2027-01-11'), importacao('2027-01-12')], [], 2027);
  assert.equal(r27.meses[0].cbsIbs, -9);
  assert.equal(r27.total.receitaLiquida, 1000 - 100 - 36.5 - 9);
  assert.equal(r27.cbsIbs.cobrado, true);
});

test('nota sem CBS e IBS (antes de 2026) não quebra o cálculo', () => {
  const r = D.calcular([nota('2025-05-10', [{ cfop: '5.102', total: 100, cmc: 0, sem_custo: 0, icms: 0, ipi: 0, pis: 0, cofins: 0 }])], [], 2025);
  assert.deepEqual([r.total.cbsIbs, r.cbsIbs.debito], [0, 0]);
});
