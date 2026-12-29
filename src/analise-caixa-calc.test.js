const test = require('node:test');
const assert = require('node:assert');
const C = require('./analise-caixa-calc.js');

// Dados inventados.
const nota = { data: '2026-02-02', tipo_nf: '1', finalidade: '1', categoria: '1.01.01', por_cfop: [{ cfop: '5.102', total: 1000, cmc: 400, sem_custo: 0, icms: 100 }] };
const t = (categoria, tipo, valor, extra = {}) => ({ emissao: '2026-02-03', categoria, tipo, valor, ...extra });

test('a ponte sai do lucro e chega ao saldo dos títulos', () => {
  const titulos = [t('1.01.01', 'R', 900), t('2.04.01', 'P', 50), t('2.01.95', 'P', 300), t('2.06.01', 'P', 100), t('2.99.99', 'P', 7), t('1.01.84', 'R', 20, { com_nota: true })];
  const p = C.ponte([nota], titulos, 2026);
  assert.equal(p.saldoTitulos, 463);
  assert.equal(Math.round(p.linhas.reduce((s, l) => s + l.valor, 0) * 100) / 100, 463);
  const por = Object.fromEntries(p.linhas.map((l) => [l.chave, l.valor]));
  assert.deepEqual([por.vendas, por.estoque, por.impostosPagos, por.outros, por.servicosRecebidos], [900, -300, -100, -7, 20]);
});

test('o caixa ignora previsto, futuro, transferência e conta fora do caixa', () => {
  const l = (data, valor, extra = {}) => ({ data, valor, conta: 1, categoria: '1.01.01', situacao: 'Conciliado', ...extra });
  const meses = C.caixaPorMes([
    l('2026-01-05', 100), l('2026-01-06', -30), l('2026-01-07', 999, { situacao: 'Previsto' }), l('2026-01-08', 999, { categoria: '0.01.02' }),
    l('2026-01-09', 999, { conta: 2 }), l('2026-03-01', 999),
  ], { 1: true, 2: false }, 2026, '2026-02-28');
  assert.deepEqual(meses.slice(0, 3), [70, 0, 0]);
});

test('título de mês futuro aparece na tabela', () => {
  const p = C.ponte([], [{ emissao: '2026-12-31', categoria: '2.04.01', tipo: 'P', valor: 5 }], 2026);
  assert.equal(C.mesesAMostrar(p.titulosPorMes, 3), 12);
  assert.equal(C.mesesAMostrar(Array(12).fill(0), 3), 3);
});
