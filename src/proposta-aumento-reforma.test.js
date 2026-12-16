'use strict';
/* 16/12/2026 — VPPR-1077-A: a Precificação passou a calcular CBS/IBS com o ICMS sobre o total da nota (PR #1514) e a Proposta
   (preço igual) ficou com as alíquotas e as parcelas do cálculo antigo. A sincronização agora também age quando SÓ a CBS/IBS muda. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function carregar() {
  global.window = {};
  for (const f of ['proposta-opcoes.js', 'proposta-aumento-calc.js', 'proposta-aumento-store.js']) {
    new Function('window', fs.readFileSync(path.join(__dirname, f), 'utf8'))(global.window);
  }
  return global.window;
}

const REFORMA_ANTIGA = { cbsPct: 0.104, ibsPct: 0.001, cbsSobrePreco: 0.09984, ibsSobrePreco: 0.00096 };
const REFORMA_NOVA = { cbsPct: 0.104, ibsPct: 0.001, cbsSobrePreco: 0.11103, ibsSobrePreco: 0.001068 };
const itens = [
  { id: 'VPEL-EL1077-1', valorUnit: '205188,01', quantidade: '1', valorOriginal: '205188,01', equipamento: 'VPEL-EL1077-1' },
  { id: 'VPEL-EL1077-2', valorUnit: '205188,01', quantidade: '1', valorOriginal: '205188,01', equipamento: 'VPEL-EL1077-2' },
];
const dados = (reforma) => ({ cliente: { nome: 'Cli' }, elevador: { valores: { itens, formaTipo: 'parcelado', qtdParcelas: 5, parcelas: [], ...(reforma ? { reforma } : {}) } } });
const somaParcelas = (parcelas) => Math.round(parcelas.reduce((s, p) => s + Number(String(p.valor).replace(/\./g, '').replace(',', '.')), 0) * 100) / 100;

test('aplicarNovosValores — preço igual e CBS/IBS novas: atualiza reforma e refaz as parcelas sobre o total da nota (soReforma)', () => {
  const w = carregar();
  const r = w.PropostaAumento.aplicarNovosValores(dados(REFORMA_ANTIGA), { itens, reforma: REFORMA_NOVA }, { por: 'teste' });
  assert.equal(r.mudou, true);
  assert.equal(r.soReforma, true);
  assert.deepEqual(r.valores.reforma, REFORMA_NOVA);
  assert.equal(r.total, 410376.02);
  const esperado = w.PropostaOpcoes.totalNotaDe(410376.02, REFORMA_NOVA);
  assert.equal(somaParcelas(r.valores.parcelas), Math.round(esperado * 100) / 100);
});

test('aplicarNovosValores — preço igual e mesma CBS/IBS (ou sem CBS/IBS nos dois): nada muda', () => {
  const w = carregar();
  assert.equal(w.PropostaAumento.aplicarNovosValores(dados(REFORMA_NOVA), { itens, reforma: { ...REFORMA_NOVA } }, {}).mudou, false);
  assert.equal(w.PropostaAumento.aplicarNovosValores(dados(null), { itens }, {}).mudou, false);
});

test('aplicarNovosValores — proposta de 1 equipamento (valorUnit): também acompanha só a CBS/IBS', () => {
  const w = carregar();
  const d = { elevador: { valores: { quantidade: '1', valorUnit: '100000,00', formaTipo: 'parcelado', qtdParcelas: 5, parcelas: [], reforma: REFORMA_ANTIGA } } };
  const r = w.PropostaAumento.aplicarNovosValores(d, { quantidade: '1', valorUnit: '100000,00', reforma: REFORMA_NOVA }, {});
  assert.equal(r.mudou, true); assert.equal(r.soReforma, true);
  assert.deepEqual(r.valores.reforma, REFORMA_NOVA);
});

test('aplicarNovosValores — preço novo continua sendo reprecificação (soReforma false)', () => {
  const w = carregar();
  const novos = itens.map((it) => ({ ...it, valorUnit: '210000,00' }));
  const r = w.PropostaAumento.aplicarNovosValores(dados(REFORMA_ANTIGA), { itens: novos, reforma: REFORMA_NOVA }, {});
  assert.equal(r.mudou, true); assert.equal(r.soReforma, false);
});

function fakeSb(rows) {
  const escritas = [];
  const consulta = (lista) => {
    let r = lista;
    const q = { eq(col, val) { r = r.filter((x) => x[col] === val); return q; }, in() { return q; }, limit() { return q; },
      maybeSingle: async () => ({ data: r[0] || null, error: null }), then(ok, er) { return Promise.resolve({ data: r, error: null }).then(ok, er); } };
    return q;
  };
  return { escritas, from(t) {
    if (t === 'propostas') return { select() { return consulta(rows); },
      update(patch) { return { eq: async (_c, id) => { escritas.push({ id, patch }); Object.assign(rows.find((x) => x.id === id), patch); return { error: null }; } }; } };
    if (t === 'alertas') return { insert: async () => ({ error: null }) };
    return { select: () => consulta([]) };
  } };
}

function montar(status) {
  const w = carregar();
  const rows = [{ id: 'P1', status, proposal_type: 'elevador', vendedor_id: null, numero_cotacao: 1077, numero_documento: 'VPPR-1077-A', valor_total: 410376.02, precificacao_id: 'PZ1', data_json: dados(REFORMA_ANTIGA) }];
  const sb = fakeSb(rows); w.__VP_SB = { sb };
  w.PropostaHeranca = { prefillPorNumeroCotacao: async () => ({ encontrado: true, prefill: { elevador: { valores: { itens, reforma: REFORMA_NOVA } } } }) };
  return { w, sb, rows };
}

test('sincronizarPreco — rascunho: recebe a CBS/IBS nova e as parcelas; valor_total (preço) não muda', async () => {
  const { w, sb, rows } = montar('rascunho');
  const r = await w.PropostaAumentoStore.sincronizarPreco(1077, 'P1');
  assert.equal(r.atualizadas.length, 1);
  assert.equal(sb.escritas.length, 1);
  assert.equal(rows[0].valor_total, 410376.02);
  assert.deepEqual(rows[0].data_json.elevador.valores.reforma, REFORMA_NOVA);
  assert.equal(somaParcelas(rows[0].data_json.elevador.valores.parcelas), Math.round(w.PropostaOpcoes.totalNotaDe(410376.02, REFORMA_NOVA) * 100) / 100);
});

test('sincronizarPreco — proposta que o cliente já viu: não é alterada e não ganha selo de preço defasado', async () => {
  for (const status of ['enviada', 'visualizada', 'aprovada']) {
    const { w, sb, rows } = montar(status);
    const r = await w.PropostaAumentoStore.sincronizarPreco(1077, 'P1');
    assert.equal(r.atualizadas.length, 0, status);
    assert.equal(r.marcadas.length, 0, status);
    assert.equal(sb.escritas.length, 0, status);
    assert.deepEqual(rows[0].data_json.elevador.valores.reforma, REFORMA_ANTIGA, status);
  }
});

test('sincronizarPreco — proposta vista com selo de preço defasado antigo: o preço voltou a bater e só a CBS/IBS mudou, então o selo some e a CBS/IBS da proposta fica como estava', async () => {
  const { w, sb, rows } = montar('enviada');
  rows[0].data_json = { ...rows[0].data_json, precoDefasado: { total: 500000, anterior: 410376.02, em: '2026-12-10T00:00:00Z' } };
  const r = await w.PropostaAumentoStore.sincronizarPreco(1077, 'P1');
  assert.equal(r.atualizadas.length, 0);
  assert.equal(r.marcadas.length, 0);
  assert.equal(sb.escritas.length, 1, 'só a limpeza do selo');
  assert.equal(rows[0].data_json.precoDefasado, null);
  assert.deepEqual(rows[0].data_json.elevador.valores.reforma, REFORMA_ANTIGA);
});

