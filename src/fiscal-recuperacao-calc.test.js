const test = require('node:test');
const assert = require('node:assert');
const C = require('./fiscal-recuperacao-calc.js');

// Dados inventados, no formato de analise_notas.
const venda = (data, v, icms, comIcms, extra = {}) => {
  const base = comIcms ? v : v - icms;
  return { numero: '000' + data.replace(/-/g, ''), data, tipo_nf: '1', finalidade: '1', cfops: ['6.101'], valor_produtos: v, icms,
    pis: Math.round(base * 0.0065 * 100) / 100, cofins: Math.round(base * 0.03 * 100) / 100, ...extra };
};

test('reconhece PIS calculado com e sem o ICMS na base', () => {
  assert.equal(C.baseDoPis(venda('2026-07-01', 10000, 1200, true)), 'com_icms');
  assert.equal(C.baseDoPis(venda('2026-09-01', 10000, 1200, false)), 'sem_icms');
  assert.equal(C.baseDoPis({ valor_produtos: 100, icms: 0, pis: 0.65 }), null);
  assert.equal(C.baseDoPis({ valor_produtos: 100, icms: 12, pis: 2 }), null);
});

test('ICMS pequeno: as duas bases cabem na folga e vale a mais próxima', () => {
  assert.equal(C.baseDoPis({ valor_produtos: 100, icms: 4, pis: 0.62 }), 'sem_icms');
  assert.equal(C.baseDoPis({ valor_produtos: 100, icms: 4, pis: 0.65 }), 'com_icms');
  assert.equal(C.baseDoPis({ valor_produtos: 100, icms: 4, pis: 0.637 }), null);
});

test('memória de cálculo de uma nota com ICMS na base', () => {
  const m = C.memoria({ numero: '00000001', data: '2026-07-01', cfops: ['6.101'], valor_produtos: 10000, icms: 1200, pis: 65, cofins: 300 });
  assert.equal(m.baseCerta, 8800);
  assert.equal(m.pisCerto, 57.2);
  assert.equal(m.cofinsCerto, 264);
  assert.equal(m.aMais, 43.8);
});

test('resumo soma vendas, desconta devolução e ignora cancelada e nota já sem ICMS', () => {
  const notas = [
    venda('2025-03-10', 10000, 1200, true),
    venda('2025-03-11', 10000, 1200, true, { cancelada: true }),
    venda('2026-02-01', 5000, 600, true),
    venda('2026-09-01', 5000, 600, false),
    venda('2026-02-05', 1000, 120, true, { tipo_nf: '0', finalidade: '4' }),
    venda('2026-02-06', 1000, 120, true, { tipo_nf: '0', finalidade: '1' }),
  ];
  const r = C.resumir(notas);
  assert.equal(r.totais.notas, 2);
  assert.equal(r.totais.devolucoes, 1);
  assert.equal(r.totais.semIcms, 1);
  // 3,65% × (1200 + 600 − 120) = 61,32
  assert.equal(r.totais.total, 61.32);
  assert.deepEqual(r.anos.map((a) => a.ano), ['2025', '2026']);
  assert.equal(r.anos[0].total, 43.8);
  assert.equal(r.ultimaComIcms, '2026-02-01');
  assert.equal(r.exemplo.data, '2026-02-01');
  assert.deepEqual(r.meses.map((m) => m.mes), ['2025-03', '2026-02']);
});

test('prescrição: em 01/01/2027 a competência mais antiga no prazo é dez/2021, até 25/01/2027', () => {
  assert.deepEqual(C.prescricao('2027-01-01'), { competencia: '2021-12', pagamento: '2022-01-25', prazoAte: '2027-01-25' });
  assert.deepEqual(C.prescricao('2027-01-26'), { competencia: '2022-01', pagamento: '2022-02-25', prazoAte: '2027-02-25' });
  assert.deepEqual(C.prescricao('2027-12-30'), { competencia: '2022-12', pagamento: '2023-01-25', prazoAte: '2028-01-25' });
});

test('NCM suspeito aponta veículo e combustível e deixa peça de elevador em paz', () => {
  assert.equal(C.ncmSuspeito('8708.29.93'), 'peça de veículo');
  assert.equal(C.ncmSuspeito('2710.12.59'), 'combustível ou óleo de petróleo');
  assert.equal(C.ncmSuspeito('8431.31.90'), null);
  assert.equal(C.ncmSuspeito(''), null);
});
