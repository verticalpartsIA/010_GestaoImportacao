const test = require('node:test');
const assert = require('node:assert');
const C = require('./analise-bordero-calc.js');

// Dados inventados.
const contas = { 1: true, 2: false };
const l = (data, natureza, valor, extra = {}) => ({ data, natureza, valor, categoria: natureza === 'R' ? '1.01.01' : '2.04.01', conta: 1, situacao: 'Conciliado', ...extra });
const n = (data, valor, extra = {}) => ({ data, valor, tipo_nf: '1', finalidade: '1', cfops: ['5.102'], ...extra });

test('a semana começa na segunda e o mês no dia 1', () => {
  const p = C.periodos('2026-12-24');
  assert.equal(p.semana.de, '2026-12-21');
  assert.equal(p.mes.de, '2026-12-01');
  assert.equal(p.ano.de, '2026-01-01');
});

test('próximo dia útil e dia útil anterior pulam o fim de semana', () => {
  assert.equal(C.proximoDiaUtil('2026-12-25'), '2026-12-28');
  assert.equal(C.diaUtilAnterior('2026-12-28'), '2026-12-25');
});

test('caixa ignora previsto, transferência e conta que não entra no caixa', () => {
  const lanc = [
    l('2026-03-02', 'R', 100),
    l('2026-03-02', 'P', -40),
    l('2026-03-02', 'R', 999, { situacao: 'Previsto' }),
    l('2026-03-02', 'R', 999, { categoria: '0.01.01' }),
    l('2026-03-02', 'R', 999, { conta: 2 }),
  ];
  const t = C.totais(lanc, [], contas, C.periodos('2026-03-02').dia);
  assert.deepEqual([t.recebido, t.pago, t.saldo], [100, 40, 60]);
});

test('Emitido tira entrega futura, brinde, cancelada, inutilizada e devolução', () => {
  const notas = [
    n('2026-03-02', 500),
    n('2026-03-02', 100, { cfops: ['6.116'] }),
    n('2026-03-02', 100, { cfops: ['5.117'] }),
    n('2026-03-02', 100, { cfops: ['5.910'] }),
    n('2026-03-02', 100, { cancelada: true }),
    n('2026-03-02', 100, { inutilizada: true }),
    n('2026-03-02', 100, { finalidade: '4' }),
    n('2026-03-02', 100, { tipo_nf: '0' }),
    n('2026-03-02', 70, { cfops: ['6.922'] }),
    n('2026-03-02', 100, { cfops: ['5.949'] }),
  ];
  const t = C.totais([], notas, contas, C.periodos('2026-03-02').dia);
  assert.deepEqual([t.emitido, t.qtdNotas], [570, 2]);
});

test('grupos separam numerário de importação, pessoal e fretes', () => {
  assert.equal(C.grupoSaida('2.08.98'), 'Importação');
  assert.equal(C.grupoSaida('2.03.87'), 'Pessoal');
  assert.equal(C.grupoSaida('2.02.99'), 'Fretes de venda e comissões');
  assert.equal(C.grupoSaida('2.02.02'), 'Feiras, marketing e comercial');
  assert.equal(C.grupoEntrada('1.04.01'), 'Adiantamentos de clientes');
});

test('pessoal e distribuição de lucros são sigilosos', () => {
  assert.equal(C.sigiloso('2.03.78'), true);
  assert.equal(C.sigiloso('2.17.98'), true);
  assert.equal(C.sigiloso('2.04.01'), false);
});

test('porGrupo soma semana, mês e ano', () => {
  const lanc = [l('2026-01-10', 'P', -10), l('2026-03-01', 'P', -20), l('2026-03-02', 'P', -5)];
  assert.deepEqual(C.porGrupo(lanc, contas, '2026-03-02', 'P'), [{ grupo: 'Administrativo', semana: 5, mes: 25, ano: 35 }]);
});

test('previsto separa a pagar e a receber da data', () => {
  const lanc = [
    l('2026-03-03', 'P', -30, { situacao: 'Previsto', origem: 'Conta a Pagar' }),
    l('2026-03-03', 'R', 80, { situacao: 'Previsto', origem: 'Conta a Receber' }),
    l('2026-03-03', 'R', 999, { situacao: 'Previsto', origem: 'Previsão de Proposta Comercial' }),
    l('2026-03-03', 'R', 999),
  ];
  const p = C.previsto(lanc, contas, '2026-03-03');
  assert.deepEqual([p.pagar, p.receber, p.qtdPagar, p.qtdReceber], [30, 80, 1, 1]);
});

test('o gráfico do mês corrente vai só até o dia escolhido', () => {
  const m = C.meses([l('2026-02-10', 'R', 10), l('2026-02-20', 'R', 90)], [], contas, '2026-02-15');
  assert.deepEqual(m.map((x) => x.recebido), [0, 10]);
});

test('vencidos agrupa por cliente e ignora o que vence na data ou depois', () => {
  const v = C.vencidos([
    { cliente: 'A', valor: 10, vencimento: '2025-05-01' },
    { cliente: 'A', valor: 5, vencimento: '2026-02-01' },
    { cliente: 'B', valor: 100, vencimento: '2026-03-02' },
  ], '2026-03-02');
  assert.deepEqual([v.total, v.qtd, v.noAno, v.clientes[0].desde], [15, 2, 5, '2025-05-01']);
});

test('compras contam só nota de entrada que é compra', () => {
  const n = (cfop, extra = {}) => ({ tipo_nf: '0', finalidade: '1', cfops: [cfop], valor: 10, data: '2026-03-02', numero: cfop, ...extra });
  const r = C.compras([n('1.102'), n('3.101'), n('2.202'), n('1.949'), n('1.102', { cancelada: true }), n('1.102', { tipo_nf: '1' })], { de: '2026-03-01', ate: '2026-03-31' });
  assert.deepEqual([r.qtd, r.total], [2, 20]);
});

test('adiantamentos separam clientes, fornecedores e importação sem contar o espelho', () => {
  const l = (categoria, natureza, valor, conta, origem) => ({ data: '2026-03-02', categoria, natureza, valor, conta, origem, situacao: 'Conciliado' });
  const r = C.adiantamentos([
    l('1.04.01', 'R', 100, 1, 'Conta Recebida'), l('2.08.01', 'P', -100, 2, 'Adiantamento de Venda'),
    l('1.04.01', 'R', 30, 2, 'Adiantamento de Compra'), l('2.08.98', 'P', -50, 1, 'Conta Paga'),
  ], { 1: true, 2: false }, { de: '2026-03-01', ate: '2026-03-31' });
  assert.deepEqual(r, { clientes: 100, fornecedores: 30, importacao: 50 });
});

test('pagamentos agrupam por quem recebeu, agregam pessoal e juntam o resto', () => {
  const l = (cliente, categoria, valor) => ({ data: '2026-03-02', natureza: 'P', cliente, categoria, valor, conta: 1, situacao: 'Conciliado' });
  const r = C.pagamentos([l('A', '2.04.01', -30), l('A', '2.04.01', -5), l(null, '2.03.01', -20), l(null, '2.03.02', -1), l('B', '2.04.01', -2)], { 1: true }, { de: '2026-03-01', ate: '2026-03-31' }, 2);
  assert.deepEqual(r.linhas.map((x) => [x.quem, x.qtd, x.valor]), [['A', 2, 35], ['Pessoal (agregado)', 2, 21], ['Demais pagamentos', 1, 2]]);
  assert.deepEqual([r.qtd, r.total], [5, 58]);
});

test('semana que atravessa o Ano Novo mantém dezembro na semana e fora do ano', () => {
  const l = (data, valor) => ({ data, natureza: 'R', valor, conta: 1, categoria: '1.01.01', situacao: 'Conciliado' });
  const r = C.porGrupo([l('2025-12-30', 10), l('2026-01-02', 5)], { 1: true }, '2026-01-02', 'R');
  assert.deepEqual([r[0].semana, r[0].mes, r[0].ano], [15, 5, 5]);
});
