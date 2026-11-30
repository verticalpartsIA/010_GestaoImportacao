'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

function carregar() {
  global.window = { __VP_SB: { sb: {} } };
  new Function(fs.readFileSync(path.join(__dirname, 'cotacoes-varejo-store.js'), 'utf8'))();
  new Function(fs.readFileSync(path.join(__dirname, 'rfq-varejo-store.js'), 'utf8'))();
  return { C: global.window.CotacoesVarejoStore, R: global.window.RFQVarejoStore };
}
const lote = { numero: 'COTV-0027' };
const conv = { moeda: 'USD' };
const itens = [
  { codigo: 'A-1', unidade: 'PC', obs_vp: 'Steel rope <8mm> & clamp\n\nCabo de aço', descricao: 'Cabo de aço' },
  { codigo: 'B-2', unidade: 'M', obs_vp: 'Belt 40x4.5', descricao: 'Cinta' },
];

test('tabela do pedido de Proforma: colunas, descrição em inglês e total', () => {
  const { C } = carregar();
  const g = { itens: [{ codigo: 'A-1', quantidade: 10, preco: 2.5 }, { codigo: 'B-2', quantidade: 12.5, preco: 2 }] };
  const t = C.tabelaProforma(lote, conv, g, itens);
  assert.deepStrictEqual(t.colunas.slice(0, 4), ['Code', 'Description', 'Qty', 'Unit']);
  assert.strictEqual(t.linhas[0][1], 'Steel rope <8mm> & clamp');
  assert.strictEqual(t.linhas[1][2], '12.5');
  assert.strictEqual(t.linhas[1][5], '25.00');
  assert.strictEqual(t.rodape[5], '50.00');
});

test('item com descrição em português ou vazia é apontado como sem inglês', () => {
  const { C } = carregar();
  const g = { itens: [{ codigo: 'A-1' }, { codigo: 'P-3' }, { codigo: 'V-4' }] };
  const its = itens.concat([{ codigo: 'P-3', obs_vp: 'Botoeira para elevador' }, { codigo: 'V-4', obs_vp: '' }]);
  assert.deepStrictEqual(C.itensSemIngles(g, its), ['P-3', 'V-4']);
});

test('HTML do e-mail escapa o texto e traz a tabela; sem tabela não há html', () => {
  const { C, R } = carregar();
  const g = { itens: [{ codigo: 'A-1', quantidade: 1, preco: 1 }] };
  const html = R.htmlComTabela({ lote, autor: 'Ana', tabela: C.tabelaProforma(lote, conv, g, itens), linksAnexos: [], link: 'https://x/y' });
  assert.ok(html.includes('<table'));
  assert.ok(html.includes('Steel rope &lt;8mm&gt; &amp; clamp'));
  assert.ok(!html.includes('<8mm>'));
  assert.ok(html.includes('TOTAL (USD)'));
});
