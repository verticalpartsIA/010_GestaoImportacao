const test = require('node:test');
const assert = require('node:assert');
const T = require('./fiscal-transicao-calc.js');

test('cronograma do ICMS segue o ADCT (arts. 128 e 129)', () => {
  assert.deepEqual(T.CRONOGRAMA.map((a) => [a.ano, a.fatorIcms]), [[2026, 1], [2027, 1], [2028, 1], [2029, 0.9], [2030, 0.8], [2031, 0.7], [2032, 0.6], [2033, 0]]);
});

test('simulação de uma venda de R$ 1.000 com ICMS 12%, CBS 10% e IBS cheio estimado de 20%', () => {
  const s = T.simular({ valor: 1000, icms: 0.12, cbs: 0.10, ibsCheio: 0.20 });
  const a = (ano) => s.find((x) => x.ano === ano);
  // 2026: ICMS 120; PIS/Cofins 3,65% de 880 = 32,12; CBS/IBS de teste compensados
  assert.equal(a(2026).total, 152.12);
  // 2027: ICMS 120; CBS 10% de 880 = 88; IBS 0,1% de 880 = 0,88
  assert.equal(a(2027).total, 208.88);
  // 2030: ICMS 9,6% = 96; base 904; CBS 90,40; IBS 20% × 0,2 = 4% de 904 = 36,16
  assert.equal(a(2030).icmsRs, 96);
  assert.equal(a(2030).ibsRs, 36.16);
  assert.equal(a(2030).ibsEstimado, true);
  // 2033: sem ICMS; CBS 100 + IBS 200
  assert.equal(a(2033).total, 300);
});

test('sem estimativa do IBS cheio, 2029 em diante fica sem total', () => {
  const s = T.simular({ valor: 1000, icms: 0.12, cbs: 0.10, ibsCheio: null });
  assert.equal(s.find((x) => x.ano === 2028).total !== null, true);
  assert.equal(s.find((x) => x.ano === 2029).total, null);
});
