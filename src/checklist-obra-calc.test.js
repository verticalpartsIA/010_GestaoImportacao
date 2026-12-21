'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global.window || {};
require('./acompanhamento-obra-store.js');
require('./checklist-obra-calc.js');
const R = window.AcompanhamentoObraStore.resumoProgresso;
const C = window.ChecklistObraCalc;

/* linha de status com o item embutido; dossie = null é a lista antiga (global) */
const linha = (id, peso, { flegado = false, aplica, dossie = 'DOS-1' } = {}) => ({
  item_id: id, flegado, flegado_em: flegado ? '2026-12-0' + (id % 9 + 1) + 'T12:00:00Z' : null, aplica,
  acompanhamento_obra_itens: { id, ordem: id, peso, texto: 't' + id, dossier_id: dossie },
});

test('lista antiga: pesos somando 100 dão o mesmo percentual de antes', () => {
  const rows = [linha(1, 60, { flegado: true, dossie: null }), linha(2, 40, { dossie: null })];
  assert.equal(R(rows).pct, 60);
});

test('lista antiga com linhas faltando não chega a 100', () => {
  const rows = [linha(1, 60, { flegado: true, dossie: null })]; // única linha semeada, e marcada
  assert.equal(R(rows).pct, 60);
});

test('lista da obra: peso é relativo (não precisa somar 100)', () => {
  const rows = [linha(1, 1, { flegado: true }), linha(2, 1), linha(3, 1), linha(4, 1)];
  assert.equal(R(rows).pct, 25);
});

test('"não se aplica" sai da conta e o resto é redistribuído', () => {
  const rows = [linha(1, 1, { flegado: true }), linha(2, 1), linha(3, 1, { aplica: false }), linha(4, 1, { aplica: false })];
  const r = R(rows);
  assert.equal(r.pct, 50);
  assert.equal(r.marcos[0].completo, true);
});

test('100% quando todas as que se aplicam estão feitas', () => {
  const rows = [linha(1, 3, { flegado: true }), linha(2, 5, { aplica: false }), linha(3, 1, { flegado: true })];
  assert.equal(R(rows).pct, 100);
});

test('lista antiga com "não se aplica" também redistribui', () => {
  const rows = [linha(1, 60, { flegado: true, dossie: null }), linha(2, 20, { dossie: null }), linha(3, 20, { aplica: false, dossie: null })];
  assert.equal(R(rows).pct, 75);
});

test('nada aplicável = 0%, e sem linhas = sem checklist', () => {
  assert.equal(R([linha(1, 1, { aplica: false })]).pct, 0);
  assert.equal(R([]).criado, false);
});

test('percentualDepois simula marcar "não se aplica" sem alterar as linhas', () => {
  const rows = [linha(1, 1, { flegado: true }), linha(2, 1), linha(3, 1)];
  assert.equal(C.percentualDepois(rows, 3, false, R), 50);
  assert.equal(rows[2].aplica, undefined);
});

test('agruparPorEquipamento: um bloco por elevador, na ordem da obra, com o nome de cada um', () => {
  const de = (id, eq) => { const l = linha(id, 1); l.acompanhamento_obra_itens.equipamento_id = eq; return l; };
  const equipamentos = [{ id: 'E2', descricao: 'Panorâmico', numero_serie: '500.1' }, { id: 'E1', descricao: '' }, { id: 'E3', descricao: 'Sem lista' }];
  const grupos = C.agruparPorEquipamento([de(1, 'E1'), de(2, 'E2'), de(3, 'E2')], equipamentos);
  assert.deepEqual(grupos.map((g) => [g.id, g.rotulo, g.linhas.length]), [['E2', 'E2 · Panorâmico · Nº de série 500.1', 2], ['E1', 'E1 · Elevador 2', 1]]);
  assert.deepEqual(C.semChecklist([de(1, 'E1'), de(2, 'E2')], equipamentos).map((e) => e.id), ['E3']);
  assert.deepEqual(C.semChecklist([linha(1, 1)], equipamentos), []); // lista única da obra: ninguém está "sem checklist"
  assert.equal(C.agruparPorEquipamento([linha(1, 1)], equipamentos).length, 1);
});

test('percentualDepois em todos os elevadores muda a mesma tarefa, menos a já feita', () => {
  const de = (id, texto, extra) => { const l = linha(id, 1, extra); l.acompanhamento_obra_itens.texto = texto; return l; };
  const rows = [de(1, 'A', { flegado: true }), de(2, 'B'), de(3, 'A'), de(4, 'B')];
  assert.equal(C.percentualDepois(rows, 2, false, R, true), 50);
  assert.equal(C.percentualDepois(rows, 2, false, R, false), 33);
});

test('validarModelo exige nome, tarefa com texto e peso maior que zero', () => {
  assert.deepEqual(C.validarModelo({ nome: 'Troca de quadro', itens: [{ texto: 'Remoção', peso: '1' }] }), []);
  const erros = C.validarModelo({ nome: ' ', itens: [{ texto: '', peso: 0 }] }).join(' | ');
  assert.match(erros, /nome do modelo/);
  assert.match(erros, /Tarefa 1: escreva/);
  assert.match(erros, /Tarefa 1: o peso/);
  assert.match(C.validarModelo({ nome: 'x', itens: [] }).join(' '), /ao menos 1 tarefa/);
});

test('mover troca a tarefa de posição sem sair da lista', () => {
  assert.deepEqual(C.mover(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(C.mover(['a', 'b'], 0, -1), ['a', 'b']);
});
