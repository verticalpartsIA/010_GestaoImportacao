'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./cotacoes-varejo-calc.js');
const C = window.CotacoesVarejoCalc;

const faixas = [{ min: 500, preco: 3.8 }, { min: 1, preco: 4.1 }, { min: 100, preco: 3.95 }];

test('preço por faixa: vale a faixa de maior mínimo que cabe na quantidade', () => {
  assert.equal(C.precoNaQuantidade(faixas, 75).preco, 4.1);
  assert.equal(C.precoNaQuantidade(faixas, 100).preco, 3.95);
  assert.equal(C.precoNaQuantidade(faixas, 499).preco, 3.95);
  assert.equal(C.precoNaQuantidade(faixas, 500).preco, 3.8);
  assert.equal(C.precoNaQuantidade(faixas, 5000).preco, 3.8);
});

test('quantidade abaixo do mínimo da 1ª faixa usa a 1ª faixa e avisa', () => {
  const p = C.precoNaQuantidade([{ min: 100, preco: 2 }], 40);
  assert.deepEqual(p, { preco: 2, min: 100, abaixoMin: true });
  assert.equal(C.precoNaQuantidade([{ min: 100, preco: 2 }], 100).abaixoMin, false);
});

test('sem preço válido = não cotou', () => {
  assert.equal(C.precoNaQuantidade([], 10), null);
  assert.equal(C.precoNaQuantidade([{ min: 1, preco: 0 }], 10), null);
  assert.equal(C.precoNaQuantidade(undefined, 10), null);
});

test('melhor convite depende da quantidade (comprar mais pode inverter o vencedor)', () => {
  const resp = { A: { faixas: [{ min: 1, preco: 4.0 }] }, B: { faixas: [{ min: 1, preco: 4.5 }, { min: 200, preco: 3.6 }] }, C: undefined };
  assert.equal(C.melhorConvite(resp, 75), 'A');
  assert.equal(C.melhorConvite(resp, 200), 'B');
  assert.equal(C.melhorConvite({ X: undefined }, 10), null);
});

test('conversão: USD exige câmbio, BRL passa, outra moeda não converte', () => {
  assert.equal(C.paraReais(10, 'USD', 5.5), 55);
  assert.equal(C.paraReais(10, 'USD', 0), null);
  assert.equal(C.paraReais(10, 'BRL'), 10);
  assert.equal(C.paraReais(10, 'EUR', 6), null);
});

test('divisão da compra entre fornecedores e total do lote', () => {
  const itens = [{ id: 'i1', codigo: 'VPEL-031', descricao: 'Polia', quantidade_pedida: 75 }];
  const decisoes = [{ item_id: 'i1', convite_id: 'A', quantidade: 50 }, { item_id: 'i1', convite_id: 'B', quantidade: 100 }];
  const respostas = { 'A|i1': { faixas: [{ min: 1, preco: 4 }] }, 'B|i1': { faixas: [{ min: 1, preco: 4.5 }, { min: 100, preco: 3.6 }] } };
  const convites = [{ id: 'A', moeda: 'USD' }, { id: 'B', moeda: 'USD' }];
  const r = C.consolidarPorFornecedor(itens, decisoes, respostas, convites, 5);
  assert.equal(r.porConvite.A.totalOriginal, 200);
  assert.equal(r.porConvite.B.totalOriginal, 360);
  assert.equal(r.totalBRL, (200 + 360) * 5);
  assert.equal(C.resumoItem(itens[0], decisoes).comprada, 150);
  assert.equal(C.resumoItem(itens[0], decisoes).diferenca, 75);
});

test('sem câmbio o total em R$ fica indefinido (nunca inventa)', () => {
  const itens = [{ id: 'i1', codigo: 'X', quantidade_pedida: 1 }];
  const r = C.consolidarPorFornecedor(itens, [{ item_id: 'i1', convite_id: 'A', quantidade: 2 }],
    { 'A|i1': { faixas: [{ min: 1, preco: 3 }] } }, [{ id: 'A', moeda: 'USD' }], 0);
  assert.equal(r.totalBRL, null);
  assert.equal(r.porConvite.A.totalOriginal, 6);
});

test('faixas fora de ordem: preço que sobe com a quantidade é avisado (3,70 -> 37 = salto)', () => {
  assert.equal(C.faixasForaDeOrdem([{ min: 1, preco: 4.1 }, { min: 100, preco: 3.8 }]), null);
  assert.equal(C.faixasForaDeOrdem([{ min: 1, preco: 4 }, { min: 10, preco: 4 }]), null);
  assert.equal(C.faixasForaDeOrdem([{ min: 1, preco: 3.7 }]), null);
  const sobe = C.faixasForaDeOrdem([{ min: 1, preco: 4 }, { min: 10, preco: 5 }]);
  assert.equal(sobe.tipo, 'sobe');
  const salto = C.faixasForaDeOrdem([{ min: 12, preco: 37 }, { min: 1, preco: 3.7 }, { min: 10, preco: 37 }]);
  assert.equal(salto.tipo, 'salto');
  assert.equal(salto.para.min, 10);
});

test('cesta: separa itens novos, repetidos no lote e repetidos na própria seleção', () => {
  const r = C.itensParaAdicionar(
    [{ codigo: 'vper-1', quantidade: 5 }, { codigo: 'VPER-2', quantidade: 0 }, { codigo: ' VPER-1 ', quantidade: 9 }, { codigo: 'VPER-3', quantidade: 2 }, { codigo: '', quantidade: 1 }],
    [{ codigo: 'vper-3' }]
  );
  assert.deepEqual(r.novos.map((i) => i.codigo), ['VPER-1', 'VPER-2']);
  assert.equal(r.novos[0].quantidade, 5, 'a 1ª ocorrência vale, a repetida não sobrescreve');
  assert.deepEqual(r.ignorados, ['VPER-3']);
});

test('cesta: só lote em rascunho aceita produto', () => {
  assert.equal(C.loteAceitaItens({ status: 'rascunho' }), true);
  assert.equal(C.loteAceitaItens({ status: 'em_cotacao' }), false);
  assert.equal(C.loteAceitaItens({ status: 'aprovado' }), false);
  assert.equal(C.loteAceitaItens(null), false);
});

test('total da linha: sem decisão mostra prévia = menor preço × qtd. pedida', () => {
  const resp = { g: { faixas: [{ min: 1, preco: 2.1 }] }, n: { faixas: [{ min: 1, preco: 3.05 }] }, s: null };
  const t = C.totalDaLinha({ quantidade_pedida: 40 }, [], resp, { g: 'USD', n: 'USD', s: 'USD' });
  assert.equal(t.tipo, 'previa');
  assert.equal(t.convite_id, 'g');
  assert.equal(t.subtotal, 84);
  assert.deepEqual(t.porMoeda, { USD: 84 });
});

test('total da linha: com decisão soma as partes, cada uma no preço da faixa da sua quantidade', () => {
  const resp = { g: { faixas: [{ min: 1, preco: 2 }, { min: 30, preco: 1.5 }] }, n: { faixas: [{ min: 1, preco: 3 }] } };
  const t = C.totalDaLinha({ quantidade_pedida: 40 }, [{ convite_id: 'g', quantidade: 30 }, { convite_id: 'n', quantidade: 10 }], resp, { g: 'USD', n: 'USD' });
  assert.equal(t.tipo, 'decidido');
  assert.equal(t.porMoeda.USD, 30 * 1.5 + 10 * 3);
  assert.equal(t.linhas.length, 2);
});

test('total da linha: decisão sem preço entra zerada e marcada; sem preço nenhum → null', () => {
  const t = C.totalDaLinha({ quantidade_pedida: 5 }, [{ convite_id: 'x', quantidade: 5 }], { x: null }, { x: 'USD' });
  assert.equal(t.linhas[0].semPreco, true);
  assert.equal(t.porMoeda.USD, 0);
  assert.equal(C.totalDaLinha({ quantidade_pedida: 5 }, [], { x: null }, {}), null);
  assert.equal(C.totalDaLinha({ quantidade_pedida: 0 }, [], { x: { faixas: [{ min: 1, preco: 2 }] } }, {}), null);
});

test('menor preço com moedas misturadas compara em R$ pelo câmbio; sem câmbio não aponta vencedor', () => {
  const resp = { u: { faixas: [{ min: 1, preco: 2 }] }, b: { faixas: [{ min: 1, preco: 9 }] } };
  const moedas = { u: 'USD', b: 'BRL' };
  assert.equal(C.melhorConvite(resp, 10), 'u', 'sem moedas = comportamento antigo (número cru)');
  assert.equal(C.melhorConvite(resp, 10, { moedas, cambio: 5 }), 'b', 'US$ 2 = R$ 10 > R$ 9');
  assert.equal(C.melhorConvite(resp, 10, { moedas, cambio: 4 }), 'u', 'US$ 2 = R$ 8 < R$ 9');
  assert.equal(C.melhorConvite(resp, 10, { moedas, cambio: 0 }), null);
  assert.equal(C.melhorConvite({ u: resp.u, r: { faixas: [{ min: 1, preco: 1 }] } }, 10, { moedas: { u: 'USD', r: 'RMB' }, cambio: 5 }), null, 'RMB não converte');
  assert.equal(C.melhorConvite({ u: resp.u, x: { faixas: [{ min: 1, preco: 1 }] } }, 10, { moedas: { u: 'USD', x: 'USD' } }), 'x', 'mesma moeda compara direto, sem câmbio');
});

test('ordenar total: uma moeda = valor; misturadas = R$; sem câmbio = null', () => {
  assert.equal(C.valorOrdenavel({ porMoeda: { USD: 84 } }, 0), 84);
  assert.equal(C.valorOrdenavel({ porMoeda: { USD: 10, BRL: 5 } }, 5), 55);
  assert.equal(C.valorOrdenavel({ porMoeda: { USD: 10, RMB: 5 } }, 5), null);
  assert.equal(C.valorOrdenavel(null, 5), null);
});

test('rótulo da moeda: RMB/CNY = ¥', () => {
  assert.equal(C.simboloMoeda('RMB'), '¥');
  assert.equal(C.simboloMoeda('cny'), '¥');
  assert.equal(C.simboloMoeda('BRL'), 'R$');
  assert.equal(C.simboloMoeda('EUR'), '€');
  assert.equal(C.simboloMoeda('USD'), 'US$');
});

test('data da PTAX: pega o dia do próprio boletim do Banco Central (não o dia de hoje)', () => {
  assert.equal(C.dataDaPtax('2026-11-27 13:04:25.123'), '2026-11-27');
  assert.equal(C.dataDaPtax('2026-11-27T13:04:25'), '2026-11-27');
  assert.equal(C.dataDaPtax(null), null);
  assert.equal(C.dataDaPtax('lixo'), null);
});

test('lotes em andamento: conta rascunho e em cotação; aprovado e cancelado ficam de fora', () => {
  const r = C.lotesEmAndamento([{ status: 'rascunho' }, { status: 'em_cotacao' }, { status: 'em_cotacao' }, { status: 'aprovado' }, { status: 'cancelado' }, null]);
  assert.deepEqual(r, { total: 3, rascunho: 1, emCotacao: 2 });
  assert.deepEqual(C.lotesEmAndamento(undefined), { total: 0, rascunho: 0, emCotacao: 0 });
});
