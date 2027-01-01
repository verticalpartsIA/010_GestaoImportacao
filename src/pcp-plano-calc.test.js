'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('./pcp-plano-calc.js');

const dados = { filhos: { 'QC-1': ['x'], 'CR-1': ['emenda'] }, prods: { 'QC-1': { descricao: 'Quadro', unidade: 'UN', familia: 'QUADRO DE COMANDOS' }, 'CR-1': { descricao: 'Corrimão', unidade: 'M', familia: 'CORRIMÃOS' }, 'CR-KIT': { descricao: 'Kit de emenda', unidade: 'KIT', familia: 'CORRIMÃOS' }, 'CA-1': { descricao: 'Cabo de aço', unidade: 'M', familia: 'CABOS' } } };
const item = (seq, codigo, quantidade, extra) => ({ seq, codigo, quantidade, item_pcp: true, descricao: 'item ' + codigo, unidade: 'M', ...extra });
const so = (...i) => P.plano(i, dados, 'pedido_venda').frentes[0];

test('corrimão em metros: uma peça por linha do pedido, sem somar', () => {
  assert.deepEqual(P.pecasDoCorrimao(so(item(1, 'CR-1', 24.43), item(2, 'CR-1', 24.43))), [24.43, 24.43]);
  assert.deepEqual(P.pecasDoCorrimao(so(item(2, 'CR-1', 31.34), item(1, 'CR-1', 28.7))), [28.7, 31.34], 'na ordem do pedido');
  assert.deepEqual(P.pecasDoCorrimao(so(item(1, 'CR-1', 26.462))), [26.462]);
  assert.deepEqual(P.pecasDoCorrimao(so(item(1, 'CR-1', 0), item(2, 'CR-1', 20))), [20], 'linha zerada não vira ordem');
});
test('corrimão em peças: uma ordem por peça, como antes', () => {
  assert.deepEqual(P.pecasDoCorrimao(so(item(1, 'CR-KIT', 2, { unidade: 'KIT' }))), [1, 1]);
});
test('corte: uma ordem por item, com o total e os lances', () => {
  const f = so(item(1, 'CA-1', 40), item(2, 'CA-1', 40), item(3, 'CA-1', 42));
  assert.equal(f.tipo, 'corte'); assert.equal(f.qtd, 122); assert.deepEqual(P.lancesDoCorte(f), [40, 40, 42]);
});
test('quadro, itens fora do PCP e contagem de ordens', () => {
  const p = P.plano([item(1, 'QC-1', 2), item(2, 'CR-1', 20), item(3, 'CR-1', 20), item(4, 'BOT', 1, { item_pcp: false })], dados, 'pedido_venda');
  assert.deepEqual(p.frentes.map((f) => f.tipo), ['quadro', 'corrimao'], 'a família decide o corrimão, mesmo com estrutura');
  assert.equal(p.outros.length, 1); assert.equal(p.frentes[0].qtd, 2); assert.equal(P.totalDeOrdens(p), 3);
});
test('ordem de serviço: um quadro físico por unidade', () => {
  const p = P.plano([item(1, 'SVC', 3, { unidade: 'UN' })], dados, 'ordem_servico');
  assert.deepEqual(p.frentes.map((f) => `${f.indice}/${f.total}`), ['1/3', '2/3', '3/3']); assert.ok(p.frentes.every((f) => f.servico && f.qtd === 1));
});
