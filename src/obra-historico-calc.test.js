const test = require('node:test');
const assert = require('node:assert');
const { montarLinha, dataBR, diaDe } = require('./obra-historico-calc.js');

const status = [{ id: 'HIS-1', created_at: '2026-12-28T01:00:00Z' }];
const conversa = [
  { id: 1, data: '2026-12-21' },
  { id: 2, data: '2026-12-28' },
  { id: 3, data: '2026-12-29', oculto_em: '2026-12-30T00:00:00Z' },
];

test('junta status e conversa do mais recente para o mais antigo, sem os ocultos', () => {
  assert.deepStrictEqual(montarLinha(status, conversa).map((i) => i.chave), ['c-2', 's-HIS-1', 'c-1']);
});

test('mostra os ocultos quando pedido', () => {
  assert.strictEqual(montarLinha(status, conversa, true)[0].chave, 'c-3');
});

test('datas seguem o dia de Brasília', () => {
  assert.strictEqual(diaDe('2026-12-28T01:00:00Z'), '2026-12-27');
  assert.strictEqual(dataBR('2026-12-28'), '28/12/2026');
});
