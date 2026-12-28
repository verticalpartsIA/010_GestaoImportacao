const test = require('node:test');
const assert = require('node:assert');
const E = require('./crm-leads-envio.js');

const base = { canal: 'externo_whatsapp', data: '2026-12-20', criadoEm: '2026-10-19T10:00:00Z', hoje: '2026-12-28' };

test('recusa sem canal, data futura e data anterior à proposta', () => {
  assert.equal(E.validar(base), null);
  assert.match(E.validar({ ...base, canal: '' }), /por onde/);
  assert.match(E.validar({ ...base, data: '2026-12-29' }), /futuro/);
  assert.match(E.validar({ ...base, data: '2026-10-01' }), /anterior/);
});

function preparar({ status = 'rascunho', gate = { ok: true } } = {}) {
  const rec = { id: 'P1', status, numero_cotacao: 990, criado_em: base.criadoEm, data_json: {}, recipient: {} };
  const chamadas = [];
  globalThis.PropostaStore = {
    getById: async () => ({ ...rec }),
    markSent: async (id, canal, dest, opts) => { chamadas.push([id, canal, opts.quando]); rec.status = 'enviada'; },
  };
  globalThis.DecisoesStore = { podeEnviarProposta: async () => gate };
  return chamadas;
}
const pedido = { propostaId: 'P1', canal: base.canal, data: base.data, hoje: base.hoje };

test('registra com o canal e a data informados', async () => {
  const chamadas = preparar();
  await E.registrar(pedido);
  assert.deepEqual(chamadas, [['P1', 'externo_whatsapp', '2026-12-20T15:00:00.000Z']]);
});

test('sem aprovação do Gestor Comercial não grava nada', async () => {
  const chamadas = preparar({ gate: { ok: false, motivo: 'Aguardando aprovação' } });
  await assert.rejects(E.registrar(pedido), /Aguardando aprovação/);
  assert.equal(chamadas.length, 0);
});

test('proposta que não é rascunho não muda', async () => {
  const chamadas = preparar({ status: 'aprovada' });
  await assert.rejects(E.registrar(pedido), /rascunho/);
  assert.equal(chamadas.length, 0);
});
