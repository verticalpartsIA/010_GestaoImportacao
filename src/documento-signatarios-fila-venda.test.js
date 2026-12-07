'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./documento-signatarios-store.js');

const S = () => window.DocumentoSignatariosStore;

test('FILA_VENDEDORA — Diego (representante legal), Juliana e Regiane (testemunhas), sem Maurício', () => {
  const fila = S().FILA_VENDEDORA;
  assert.equal(fila.length, 3);
  assert.deepEqual(fila.map((f) => f.ordem), [1, 2, 3]);
  assert.deepEqual(fila.map((f) => f.papel), ['Representante Legal da Vendedora', 'Testemunha 1', 'Testemunha 2']);
  assert.deepEqual(fila.map((f) => f.email), ['diego@verticalparts.com.br', 'juliana@verticalparts.com.br', 'regiane.rocha@verticalparts.com.br']);
  assert.ok(!fila.some((f) => /mauricio/i.test(f.email)));
});

test('faltantesFilaVenda — contrato sem fila recebe as 3 linhas', () => {
  assert.equal(S().faltantesFilaVenda([]).length, 3);
  assert.equal(S().faltantesFilaVenda(null).length, 3);
});

test('faltantesFilaVenda — não duplica quem já existe (reenvio do contrato)', () => {
  const existentes = [
    { papel: 'Representante Legal da Vendedora', email: 'diego@verticalparts.com.br' },
    { papel: 'Testemunha 1', email: 'juliana@verticalparts.com.br' },
  ];
  const falta = S().faltantesFilaVenda(existentes);
  assert.equal(falta.length, 1);
  assert.equal(falta[0].papel, 'Testemunha 2');
});

test('faltantesFilaVenda — signatário adicional do comprador não conta como fila da vendedora', () => {
  const existentes = [{ papel: 'Signatário adicional', email: 'socio@cliente.com.br' }];
  assert.equal(S().faltantesFilaVenda(existentes).length, 3);
});

test('faltantesFilaVenda — compara papel sem diferença de caixa/espaço', () => {
  const existentes = [{ papel: '  testemunha 1 ', email: 'x@y.com' }];
  assert.equal(S().faltantesFilaVenda(existentes).some((f) => f.papel === 'Testemunha 1'), false);
});

test('faltantesFilaVenda — contrato antigo com "Representante legal da Vendedora" (caixa diferente) não duplica', () => {
  const existentes = [{ papel: 'Representante legal da Vendedora', email: 'x@y.com' }];
  assert.equal(S().faltantesFilaVenda(existentes).some((f) => f.ordem === 1), false);
});

test('telefoneVendedora — acha pelo e-mail ou pelo 1º nome nos contatos da minuta; sem achar, vazio', () => {
  window.CV = { CONTATOS_VP: [
    { nome: 'Diego Yutaka Maeno', email: 'diego@verticalparts.com.br', tel: '(11) 90000-0001' },
    { nome: 'Juliana Anderson', email: 'financeiro@verticalparts.com.br', tel: '(11) 90000-0002' },
  ] };
  const [diego, juliana, regiane] = S().FILA_VENDEDORA;
  assert.equal(S().telefoneVendedora(diego), '(11) 90000-0001');
  assert.equal(S().telefoneVendedora(juliana), '(11) 90000-0002');
  assert.equal(S().telefoneVendedora(regiane), '');
});
