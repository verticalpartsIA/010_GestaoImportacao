'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./pedidos-omie-calc.js');
const P = window.PedidosOmieCalc;

const pcp = (extra) => ({ numero_pedido: '2080', codigo: 'VPEL-1', quantidade: 10, qtde_recebida: 0, situacao: 'pendente', fornecedor_cod: 111, data_pedido: '2026-03-10', data_previsao: '2026-04-10', valor_total: 100, ...(extra || {}) });
const var_ = (extra) => ({ pedido: '1306', codigo: 'VPB-9', qtde: 5, qtde_recebida: 0, fornecedor_codigo_omie: 222, data_pedido: '2026-05-01', data_previsao: null, ...(extra || {}) });
const forn = [{ fornecedor_codigo_omie: 222, fornecedor_nome: 'SHANGHAI X', fornecedor_exterior: true }, { fornecedor_codigo_omie: 111, fornecedor_nome: 'ACE LTDA', fornecedor_exterior: false }];

test('une as duas cópias sem repetir pedido e ordena do mais recente', () => {
  const r = P.unirPedidos([pcp(), pcp({ numero_pedido: '2097', data_pedido: '2026-08-01' })], [var_(), var_({ pedido: '2080', codigo: 'VPEL-1' })], forn);
  assert.equal(r.length, 3);
  assert.deepEqual(r.map((x) => x.numero), ['2097', '1306', '2080']);
});

test('pedido nas duas cópias: vale o do PCP (valor e situação) e une os itens por código', () => {
  const r = P.unirPedidos([pcp({ qtde_recebida: 10, situacao: 'recebido' })], [var_({ pedido: '2080', codigo: 'VPEL-1' }), var_({ pedido: '2080', codigo: 'VPB-9' })], forn).find((x) => x.numero === '2080');
  assert.deepEqual(r.origens, ['PCP', 'Varejo']);
  assert.equal(r.itens.length, 2);
  assert.equal(r.valorTotal, 100);
});

test('situação dos itens: recebido, parcial e pendente', () => {
  const s = (q, rec, sit) => ({ qtde: q, recebida: rec, situacao: sit });
  assert.equal(P.situacaoDoPedido([s(10, 10), s(5, 5)]), 'recebido');
  assert.equal(P.situacaoDoPedido([s(10, 10), s(5, 0)]), 'parcial');
  assert.equal(P.situacaoDoPedido([s(10, 4)]), 'parcial');
  assert.equal(P.situacaoDoPedido([s(10, 0), s(5, 0)]), 'pendente');
  assert.equal(P.situacaoDoPedido([s(10, null, 'recebido')]), 'recebido');
  assert.equal(P.situacaoDoPedido([]), 'pendente');
});

test('setor: fornecedor do exterior = Importação; senão Nacional; sem informação fica "não classificado"', () => {
  const r = P.unirPedidos([pcp({ fornecedor_cod: 999 })], [var_()], forn);
  const ext = r.find((x) => x.numero === '1306'); const sem = r.find((x) => x.numero === '2080');
  assert.equal(ext.setor, 'Importação'); assert.equal(ext.classificado, true); assert.equal(ext.fornecedorNome, 'SHANGHAI X');
  assert.equal(sem.setor, 'Nacional'); assert.equal(sem.classificado, false); assert.equal(sem.fornecedorNome, null); assert.equal(sem.fornecedorCod, '999');
  const nac = P.unirPedidos([pcp()], [], forn)[0];
  assert.equal(nac.setor, 'Nacional'); assert.equal(nac.classificado, true);
});

test('valor só existe quando a cópia do PCP o tem; entradas vazias não quebram', () => {
  assert.equal(P.unirPedidos([], [var_()], forn)[0].valorTotal, null);
  assert.equal(P.unirPedidos([pcp(), pcp({ codigo: 'VPEL-2', valor_total: 50 })], [], forn)[0].valorTotal, 150);
  assert.deepEqual(P.unirPedidos(null, undefined, null), []);
});

test('fornecedor marcado exterior em qualquer linha do cadastro vale como exterior', () => {
  const r = P.unirPedidos([], [var_()], [{ fornecedor_codigo_omie: 222, fornecedor_nome: 'X', fornecedor_exterior: false }, { fornecedor_codigo_omie: 222, fornecedor_nome: 'X', fornecedor_exterior: true }]);
  assert.equal(r[0].setor, 'Importação');
});
