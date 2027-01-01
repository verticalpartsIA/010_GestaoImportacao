'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('./menu-acesso-calc.js');

/* Menu ANTES (até 31/12/2026) dos três grupos que viraram "Logística e Produção", e quem via cada um. */
const ANTES = {
  'Logística Interna': ['almoxarifado', 'expedicao', 'separacao', 'etiquetas'],
  'Fabricação': ['pcp', 'carga-maquina', 'cadastro-materias-primas', 'cadastro-produtos', 'montagem-produto', 'fabricacao-corrimao', 'fabricacao-corte', 'simulacao-producao', 'relatorios-pcp'],
  'Quadros de Comando': ['quadros-pedidos', 'quadros-separacao', 'quadros-separacao-fab', 'evolucao-fabricacao', 'quadros-calculadora-cabos', 'quadros-formularios-respondidos'],
};
const ALIAS = { 'Logística Interna': ['Logística Interna'], 'Fabricação': ['Fabricação', 'Logística Interna'], 'Quadros de Comando': ['Quadros de Comando', 'Fabricação', 'Logística Interna'] };
const COMERCIAL = 'Comercial | Pré-venda';
function telasAntes(alocados) {
  const out = new Set();
  for (const [g, ids] of Object.entries(ANTES)) if (!alocados.length || ALIAS[g].some((a) => alocados.includes(a))) ids.forEach((i) => out.add(i));
  if (alocados.includes(COMERCIAL)) out.add('quadros-formularios-respondidos');
  return out;
}

/* Lê o grupo novo direto do shell.jsx, para o teste acompanhar o menu de verdade. */
const shell = fs.readFileSync(path.join(__dirname, 'shell.jsx'), 'utf8');
function itensDoGrupo(label) {
  const ini = shell.indexOf(`{ label: "${label}", items: [`);
  assert.ok(ini > 0, `grupo ${label} no menu`);
  const bloco = shell.slice(ini, shell.indexOf('\n  ]},', ini));
  return [...bloco.matchAll(/^\s+\{ id: "([a-z0-9-]+)", label: "([^"]+)", icon: "(\w+)"(?:, origem: "([^"]+)")?(, abas:)?/gm)]
    .map((m) => ({ id: m[1], label: m[2], icon: m[3], origem: m[4], abas: m[5] ? M.ABAS_PRODUTOS_ESTRUTURA : undefined }));
}
const GRUPO = itensDoGrupo('Logística e Produção');
/* Tudo o que a pessoa alcança agora: menu + abas + busca. */
function telasDepois(alocados) {
  const doMenu = GRUPO.filter((i) => M.itemLiberado(i, alocados));
  const ids = M.itensDaBusca(doMenu, alocados).map((i) => i.id);
  if (!alocados.length || alocados.includes(COMERCIAL)) ids.push('quadros-formularios-respondidos');
  M.soNaBusca(alocados, ids).forEach((i) => ids.push(i.id));
  assert.equal(new Set(ids).size, ids.length, 'sem tela repetida na busca');
  return new Set(ids);
}
const ordenar = (s) => [...s].sort();

test('o menu novo tem 11 itens, todos com origem ou abas', () => {
  assert.equal(GRUPO.length, 11);
  GRUPO.forEach((i) => assert.ok(i.origem || i.abas, i.id));
  assert.equal(GRUPO.some((i) => i.id === 'carga-maquina'), false);
  assert.ok(itensDoGrupo(COMERCIAL).some((i) => i.id === 'quadros-formularios-respondidos'));
});

test('ninguém ganha nem perde tela, em nenhuma combinação de alocação', () => {
  const G = ['Logística Interna', 'Fabricação', 'Quadros de Comando', COMERCIAL, 'CRM', '__acesso_restrito__'];
  for (let n = 0; n < 2 ** G.length; n++) {
    const alocados = G.filter((_, i) => n & (1 << i));
    const antes = telasAntes(alocados), depois = telasDepois(alocados), quem = alocados.join(' + ') || '(sem alocação)';
    /* A tela única aparece exatamente para quem via alguma das três; os nomes antigos continuam na busca. */
    assert.equal(depois.has('fabricacao'), ['evolucao-fabricacao', 'fabricacao-corrimao', 'fabricacao-corte'].some((t) => antes.has(t)), quem);
    depois.delete('fabricacao');
    assert.deepEqual(ordenar(depois), ordenar(antes), quem);
  }
});

test('só com "Quadros de Comando", o item vira a Calculadora de Cabos e abre nela', () => {
  const item = GRUPO.find((i) => i.abas);
  const ap = M.apresentar(item, ['Quadros de Comando']);
  assert.equal(ap.label, 'Calculadora de Cabos');
  assert.equal(ap.destino, 'quadros-calculadora-cabos');
  assert.deepEqual(M.abasDaTela('quadros-calculadora-cabos', ['Quadros de Comando']).map((a) => a.rota), ['quadros-calculadora-cabos']);
});

test('com Logística Interna, o item abre em Itens e mostra as quatro abas', () => {
  const item = GRUPO.find((i) => i.abas);
  const ap = M.apresentar(item, ['Logística Interna']);
  assert.equal(ap.label, 'Produtos e Estrutura');
  assert.equal(ap.destino, 'cadastro-produtos');
  assert.equal(M.abasDaTela('montagem-produto', ['Logística Interna']).length, 4);
});

test('link direto para tela que a pessoa não vê no menu mostra só a aba aberta', () => {
  assert.deepEqual(M.abasDaTela('cadastro-produtos', ['CRM']).map((a) => a.rota), ['cadastro-produtos']);
});

test('as cinco rotas antigas acendem o mesmo item do menu', () => {
  const item = GRUPO.find((i) => i.abas);
  ['cadastro-produtos', 'cadastro-materias-primas', 'montagem-produto', 'simulacao-producao', 'quadros-calculadora-cabos'].forEach((r) => assert.equal(M.itemAtivo(item, r), true, r));
  assert.equal(M.itemAtivo(item, 'carga-maquina'), false);
});
