'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./cotacoes-varejo-calc.js');
require('./cotacoes-varejo-mapa-calc.js');
const M = window.CVMapaCalc;

const resp = (faixas, extra) => ({ faixas, lead_time_dias: 15, rodada: 1, ...(extra || {}) });

test('resumo da célula: sem faixa válida = sem preço', () => {
  assert.equal(M.resumoCelula(null, 10).temPreco, false);
  assert.equal(M.resumoCelula(resp([]), 10).temPreco, false);
  assert.equal(M.resumoCelula(resp([{ min: 1, preco: 0 }]), 10).temPreco, false);
});

test('resumo da célula: usa a faixa da quantidade e traz prazo, obs, fotos e certificado', () => {
  const r = M.resumoCelula(resp([{ min: 1, preco: 4 }, { min: 100, preco: 3 }], { obs: 'Identical', fotos_fornecedor: ['a', 'b'], certificado_url: 'x' }), 150);
  assert.equal(r.preco, 3);
  assert.equal(r.prazo, 15);
  assert.equal(r.obs, 'Identical');
  assert.equal(r.nFotos, 2);
  assert.equal(r.certificado, true);
  assert.equal(r.aviso, false);
});

test('resumo da célula: aviso quando abaixo do mínimo ou preço sobe com a quantidade', () => {
  assert.equal(M.resumoCelula(resp([{ min: 100, preco: 2 }]), 40).aviso, true);
  assert.equal(M.resumoCelula(resp([{ min: 1, preco: 3 }, { min: 100, preco: 4 }]), 150).aviso, true);
});

test('filtros: sem decisão, só com preço, com obs e com aviso', () => {
  const com = resp([{ min: 1, preco: 5 }], { obs: 'ok' });
  const sem = resp([]);
  assert.equal(M.itemPassa('todos', { comprada: 0, qtdRef: 1, resps: [] }), true);
  assert.equal(M.itemPassa('semdec', { comprada: 0, qtdRef: 1, resps: [com] }), true);
  assert.equal(M.itemPassa('semdec', { comprada: 5, qtdRef: 5, resps: [com] }), false);
  assert.equal(M.itemPassa('preco', { comprada: 0, qtdRef: 1, resps: [sem, null] }), false);
  assert.equal(M.itemPassa('preco', { comprada: 0, qtdRef: 1, resps: [sem, com] }), true);
  assert.equal(M.itemPassa('obs', { comprada: 0, qtdRef: 1, resps: [com] }), true);
  assert.equal(M.itemPassa('obs', { comprada: 0, qtdRef: 1, resps: [resp([{ min: 1, preco: 5 }])] }), false);
  assert.equal(M.itemPassa('aviso', { comprada: 0, qtdRef: 1, resps: [com] }), false);
  assert.equal(M.itemPassa('aviso', { comprada: 0, qtdRef: 40, resps: [resp([{ min: 100, preco: 2 }])] }), true);
});

test('fornecedores recolhíveis: só quem não deu preço em nenhum item, e só depois que alguém respondeu', () => {
  const convites = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const itens = [{ id: 1 }, { id: 2 }];
  const mapa = { 'a|1': resp([{ min: 1, preco: 3 }]), 'b|2': resp([]) };
  const respDe = (c, i) => mapa[c + '|' + i] || null;
  assert.deepEqual(M.convitesSemPreco(convites, itens, respDe), ['b', 'c']);
  assert.deepEqual(M.convitesSemPreco(convites, itens, () => null), []);   // ninguém respondeu: nada some
});

test('fornecedor com quantidade decidida nunca é recolhido, mesmo sem preço', () => {
  const convites = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const itens = [{ id: 1 }];
  const respDe = (c) => (c === 'a' ? resp([{ min: 1, preco: 3 }]) : null);
  assert.deepEqual(M.convitesSemPreco(convites, itens, respDe, new Set(['b'])), ['c']);
  assert.deepEqual(M.convitesSemPreco(convites, itens, respDe, new Set(['b', 'c'])), []);
});

test('planoMenorPreco: quantidade pedida no vencedor, zera os demais, pula item sem preço, sem qtd pedida e (opcional) já decidido', () => {
  const M = window.CVMapaCalc;
  const convites = [{ id: 'A' }, { id: 'B' }, { id: 'C' }];
  const itens = [{ id: 1, quantidade_pedida: 10 }, { id: 2, quantidade_pedida: 5 }, { id: 3, quantidade_pedida: 0 }, { id: 4, quantidade_pedida: 7 }];
  const melhor = { 1: 'B', 2: null, 3: 'A', 4: 'C' };
  const decidido = { 4: 7 };
  const base = { convites, melhorDe: (it) => melhor[it.id], qtdCompradaDe: (it) => decidido[it.id] || 0 };
  const todos = M.planoMenorPreco(itens, { ...base, soSemDecisao: false });
  assert.deepEqual(todos.map((p) => p.itemId), [1, 4]);
  assert.deepEqual(todos[0], { itemId: 1, conviteId: 'B', qtd: 10, zerar: ['A', 'C'] });
  const semDec = M.planoMenorPreco(itens, { ...base, soSemDecisao: true });
  assert.deepEqual(semDec.map((p) => p.itemId), [1]);
  assert.deepEqual(M.planoMenorPreco(null, base), []);
});

test('resumo da célula: "tem certificado" sinalizado pelo fornecedor aparece mesmo sem arquivo anexado', () => {
  const r = M.resumoCelula(resp([{ min: 1, preco: 4 }], { tem_certificado: true }), 10);
  assert.equal(r.temCertificado, true);
  assert.equal(r.certificado, false);
  assert.equal(M.resumoCelula(resp([{ min: 1, preco: 4 }], {}), 10).temCertificado, false);
});

test('resumo da célula: compromissoEm só existe quando o aceite do portal foi gravado', () => {
  assert.equal(M.resumoCelula(resp([{ min: 1, preco: 4 }], { tem_certificado: true, compromisso_certificado_em: '2026-12-02T12:00:00Z' }), 10).compromissoEm, '2026-12-02T12:00:00Z');
  assert.equal(M.resumoCelula(resp([{ min: 1, preco: 4 }], { tem_certificado: true }), 10).compromissoEm, null);
});

test('filtro "Empate técnico": só itens com preços quase iguais entre fornecedores', () => {
  const r = (preco, prazo, moeda) => ({ faixas: [{ min: 1, preco }], lead_time_dias: prazo, rodada: 1, _moeda: moeda || 'USD' });
  const ctx = (resps) => ({ comprada: 0, qtdRef: 10, resps, cambio: 5.5 });
  assert.equal(M.itemPassa('empate', ctx([r(4.45, 15), r(4.5, 10), r(11, 20)])), true);      // 1,1% de diferença
  assert.equal(M.itemPassa('empate', ctx([r(4.45, 15), r(5, 10)])), false);                  // 12%
  assert.equal(M.itemPassa('empate', ctx([r(4.45, 15)])), false);                            // um fornecedor só
  assert.equal(M.itemPassa('empate', ctx([r(4.45, 15), null, { faixas: [] }])), false);      // quem não cotou não conta
  assert.equal(M.itemPassa('empate', ctx([r(10, 5, 'USD'), r(55.5, 5, 'BRL')])), true);      // US$ 10 × 5,5 = R$ 55 ≈ R$ 55,5 (0,9%)
  const misto = [r(10, 5, 'USD'), r(55.5, 5, 'BRL')];
  assert.equal(M.itemPassa('empate', { ...ctx(misto), cambio: 0 }), false);                  // sem câmbio não compara moedas diferentes
});

test('filtro "Empate técnico" está na lista de filtros do mapa, com dica', () => {
  const f = M.FILTROS.find((x) => x.id === 'empate');
  assert.equal(f.rotulo, 'Empate técnico');
  assert.match(f.dica, /abaixo de 2%/);
});
