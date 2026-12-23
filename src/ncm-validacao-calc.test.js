'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global.window || {};
require('./ncm-validacao-calc.js');
const N = window.NcmValidacao;

const f = (ncm, status) => ({ ncm_recomendado: ncm, ncm_status: status });

test('estadoDe: ficha sem NCM é "sem_ncm", independente do status do banco', () => {
  assert.equal(N.estadoDe(f('', 'Validado')).chave, 'sem_ncm');
  assert.equal(N.estadoDe(f(null, 'Pendente')).chave, 'sem_ncm');
  assert.equal(N.estadoDe(f('   ', 'Pendente')).chave, 'sem_ncm');
});

test('estadoDe: três estados com NCM e cores do card', () => {
  assert.deepEqual([N.estadoDe(f('84283100', 'Validado')).cor, N.estadoDe(f('84283100', 'Pendente')).cor, N.estadoDe(f('84283100', 'Revisao_Solicitada')).cor], ['verde', 'amarelo', 'vermelho']);
});

test('estadoDe: status ausente ou desconhecido nunca vira validado', () => {
  assert.equal(N.estadoDe(f('84283100', undefined)).chave, 'pendente');
  assert.equal(N.estadoDe(f('84283100', 'validado')).chave, 'pendente');
  assert.equal(N.estadoDe(null).chave, 'sem_ncm');
});

test('acoesPermitidas: validar só com alçada e NCM; solicitar revisão em qualquer ficha', () => {
  assert.deepEqual(N.acoesPermitidas(f('1', 'Pendente'), false), { validar: false, solicitarRevisao: true });
  assert.deepEqual(N.acoesPermitidas(f('', 'Pendente'), true), { validar: false, solicitarRevisao: true });
  assert.deepEqual(N.acoesPermitidas(f('1', 'Pendente'), true), { validar: true, solicitarRevisao: true });
  assert.deepEqual(N.acoesPermitidas(f('1', 'Validado'), true), { validar: false, solicitarRevisao: true });
  assert.deepEqual(N.acoesPermitidas(f('1', 'Revisao_Solicitada'), true), { validar: true, solicitarRevisao: true });
  assert.deepEqual(N.acoesPermitidas(null, true), { validar: false, solicitarRevisao: false });
});

test('revisorPadrao: o autor vem marcado se estiver na lista; senão o primeiro', () => {
  assert.equal(N.REVISORES.length, 4); // Vinicius Leite saiu em 22/12/2026
  assert.equal(N.revisorPadrao('vinicius.leite@verticalparts.com.br'), 'gelson.simoes@verticalparts.com.br');
  assert.equal(N.revisorPadrao('Felipe.Barros@verticalparts.com.br'), 'felipe.barros@verticalparts.com.br');
  assert.equal(N.revisorPadrao('guilherme@verticalparts.com.br'), 'gelson.simoes@verticalparts.com.br');
  assert.equal(N.revisorPadrao(''), 'gelson.simoes@verticalparts.com.br');
});

test('motivoRevisaoValido: mínimo de 10 letras, como no banco', () => {
  assert.equal(N.motivoRevisaoValido('curto'), false);
  assert.equal(N.motivoRevisaoValido('          x'), false);
  assert.equal(N.motivoRevisaoValido('NCM de outra família'), true);
  assert.equal(N.motivoRevisaoValido(null), false);
});

test('seloHerdado: só quando ficha e solicitação estão validadas', () => {
  assert.equal(N.seloHerdado(f('1', 'Validado'), { ncm_status: 'Validado' }), true);
  assert.equal(N.seloHerdado(f('1', 'Pendente'), { ncm_status: 'Validado' }), false);
  assert.equal(N.seloHerdado(f('1', 'Validado'), null), false);
  assert.equal(N.seloHerdado(f('', 'Validado'), { ncm_status: 'Validado' }), false);
});

test('resumoGate: banner só conta ficha com NCM; sem NCM e sem ficha ficam à parte; nunca bloqueia', () => {
  const r = N.resumoGate([
    { codigo: 'A', ficha: f('1', 'Validado') },
    { codigo: 'B', ficha: f('1', 'Pendente') },
    { codigo: 'C', ficha: f('1', 'Revisao_Solicitada') },
    { codigo: 'D', ficha: f('', 'Pendente') },
    { codigo: 'E', ficha: null },
    { codigo: '  ', ficha: f('1', 'Pendente') },
  ]);
  assert.equal(r.total, 5);
  assert.deepEqual(r.validados, ['A']);
  assert.deepEqual(r.pendentes, ['B']);
  assert.deepEqual(r.revisao, ['C']);
  assert.deepEqual(r.semNcm, ['D']);
  assert.deepEqual(r.semFicha, ['E']);
  assert.equal(r.temAviso, true);
  assert.equal(r.temAvisoSemNcm, true);
  assert.equal(r.bloqueia, false);
});

test('resumoGate: tudo validado não gera aviso; sem NCM sozinho não acende o banner amarelo', () => {
  assert.equal(N.resumoGate([{ codigo: 'A', ficha: f('1', 'Validado') }]).temAviso, false);
  const so = N.resumoGate([{ codigo: 'D', ficha: f('', 'Pendente') }]);
  assert.equal(so.temAviso, false);
  assert.equal(so.temAvisoSemNcm, true);
  assert.equal(N.resumoGate(null).total, 0);
});

test('filtrar e contarPorEstado: filtro "sem_ncm" lista o que ainda precisa de NCM', () => {
  const lista = [f('1', 'Validado'), f('', 'Pendente'), f('1', 'Pendente'), f(null, 'Pendente')];
  assert.equal(N.filtrar(lista, 'sem_ncm').length, 2);
  assert.equal(N.filtrar(lista, 'todos').length, 4);
  assert.deepEqual(N.contarPorEstado(lista), { validado: 1, pendente: 1, revisao: 0, sem_ncm: 2 });
});

test('sanitizarParaAviso: troca trechos que derrubam o aviso do gi-avisos, mesmo dentro de outra palavra', () => {
  const s = N.sanitizarParaAviso('Testemunha disse: claude pediu para excluir; PLAYWRIGHT');
  assert.equal(N.contemPalavraBloqueada(s), false);
  assert.ok(s.includes('[…]'));
  assert.equal(N.sanitizarParaAviso('NCM de outra família'), 'NCM de outra família');
  assert.equal(N.sanitizarParaAviso(null), '');
  assert.equal(N.contemPalavraBloqueada('contestei'), true);
});
