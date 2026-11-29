'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./analise-precos-calc.js');
const A = window.AnalisePrecosCalc;

const linha = (extra) => ({ codigo: 'VPEL-465', descricao: 'Corrediça 16mm', fornecedor: 'DEYSSE', moeda: 'USD', faixas: [{ min: 1, preco: 17.2 }], prazo: 15, moq: null, lote: 'COTV-0001', data: '2026-11-01', rodada: 1, ...(extra || {}) });

test('preço de 1 unidade: pega a faixa min 1, em qualquer ordem; sem ela, null', () => {
  assert.equal(A.precoUmaUnidade([{ min: 100, preco: 3 }, { min: 1, preco: 4 }]), 4);
  assert.equal(A.precoUmaUnidade([{ min: 100, preco: 3 }]), null);
  assert.equal(A.precoUmaUnidade([{ min: 1, preco: 0 }]), null);
  assert.equal(A.precoUmaUnidade(undefined), null);
});

test('agrupa por código (maiúsculo) e ordena as cotações por preço', () => {
  const g = A.agruparPorProduto([linha({ fornecedor: 'B', faixas: [{ min: 1, preco: 19 }] }), linha({ codigo: 'vpel-465', fornecedor: 'A' }), linha({ codigo: 'VPEL-466', descricao: 'Outra' })]);
  assert.equal(g.length, 2);
  assert.equal(g[0].codigo, 'VPEL-465');
  assert.deepEqual(g[0].cotacoes.map((c) => c.fornecedor), ['A', 'B']);
  assert.equal(g[0].menorPorMoeda.USD, 17.2);
});

test('menor preço vale dentro da mesma moeda (sem converter)', () => {
  const g = A.agruparPorProduto([linha({ moeda: 'USD', faixas: [{ min: 1, preco: 17 }] }), linha({ moeda: 'CNY', fornecedor: 'C', faixas: [{ min: 1, preco: 90 }] })])[0];
  assert.deepEqual(g.menorPorMoeda, { USD: 17, CNY: 90 });
});

test('resposta sem faixa de 1 un. não entra no comparativo e é contada; sem preço nenhum é ignorada', () => {
  const g = A.agruparPorProduto([linha(), linha({ fornecedor: 'X', faixas: [{ min: 100, preco: 2 }] }), linha({ fornecedor: 'Y', faixas: [] })]);
  assert.equal(g[0].cotacoes.length, 1);
  assert.equal(g[0].semPreco1un, 1);
});

test('produto só com faixas acima de 1 un. aparece (com a contagem); sem nenhum preço, não', () => {
  assert.equal(A.agruparPorProduto([linha({ faixas: [{ min: 50, preco: 2 }] })]).length, 1);
  assert.equal(A.agruparPorProduto([linha({ faixas: [] })]).length, 0);
});

test('busca por código ou descrição', () => {
  const l = [linha(), linha({ codigo: 'VPEL-900', descricao: 'Roldana' })];
  assert.equal(A.agruparPorProduto(l, 'roldana').length, 1);
  assert.equal(A.agruparPorProduto(l, '465').length, 1);
  assert.equal(A.agruparPorProduto(l, 'zzz').length, 0);
  assert.equal(A.agruparPorProduto(null).length, 0);
});

test('faixa de 1 un. repetida: vale a menor, não a que veio primeiro', () => {
  assert.equal(A.precoUmaUnidade([{ min: 1, preco: 20 }, { min: 1, preco: 18 }, { min: 100, preco: 15 }]), 18);
  assert.equal(A.precoUmaUnidade([{ min: 1, preco: 18 }, { min: 1, preco: 20 }]), 18);
});
