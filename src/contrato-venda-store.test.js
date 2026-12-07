'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./contrato-venda-engine.js');
require('./contrato-venda-store.js');

test('proximoNumeroLivre — 2º contrato da mesma cotação vira VPCV-0955-2', () => {
  const { proximoNumeroLivre } = window.CVStore;
  assert.equal(proximoNumeroLivre('VPCV-0955', []), 'VPCV-0955');
  assert.equal(proximoNumeroLivre('VPCV-0955', ['VPCV-0955']), 'VPCV-0955-2');
  assert.equal(proximoNumeroLivre('VPCV-0955', ['VPCV-0955', 'VPCV-0955-2']), 'VPCV-0955-3');
  assert.equal(proximoNumeroLivre('VPCV-0955', ['VPCV-09551']), 'VPCV-0955');
});

test('hashAssinaturaContrato — cobre documento, dados, nome e instante (mesmo padrão do Contrato do Instalador)', async () => {
  const { hashAssinaturaContrato } = window.CVStore;
  const base = { doc: { titulo: 'A' }, form_state: { valor: '1' } };
  const h = await hashAssinaturaContrato(base, 'Fulano', '2026-12-07T10:00:00.000Z');
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(h, await hashAssinaturaContrato(base, 'Fulano', '2026-12-07T10:00:00.000Z'));
  assert.notEqual(h, await hashAssinaturaContrato({ ...base, doc: { titulo: 'B' } }, 'Fulano', '2026-12-07T10:00:00.000Z'));
  assert.notEqual(h, await hashAssinaturaContrato({ ...base, form_state: { valor: '2' } }, 'Fulano', '2026-12-07T10:00:00.000Z'));
  assert.notEqual(h, await hashAssinaturaContrato(base, 'Outro', '2026-12-07T10:00:00.000Z'));
  assert.notEqual(h, await hashAssinaturaContrato(base, 'Fulano', '2026-12-07T10:00:01.000Z'));
});
