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

test('ajuste pós-aprovação: P.I. só é mexida se ainda for rascunho automático com número provisório', () => {
  assert.equal(C.piRascunhoEditavel({ numero_pi: 'RASCUNHO-COTV-0027-1', producao: { rascunho_auto: true } }), true);
  assert.equal(C.piRascunhoEditavel({ numero_pi: 'SCVP260101', producao: { rascunho_auto: true } }), false);
  assert.equal(C.piRascunhoEditavel({ numero_pi: 'RASCUNHO-X', producao: { rascunho_auto: false } }), false);
  assert.equal(C.piRascunhoEditavel(null), false);
});

test('ajuste pós-aprovação: plano separa novo, alterado, removido, igual e bloqueado', () => {
  const pi = (n, itens, extra) => ({ numero_pi: n, producao: { rascunho_auto: true }, itens, ...extra });
  const reqs = [
    { convite_id: 'A', pi_id: 'p1', pi_numero: 'RASCUNHO-1' }, { convite_id: 'B', pi_id: 'p2', pi_numero: 'RASCUNHO-2' },
    { convite_id: 'C', pi_id: 'p3', pi_numero: 'RASCUNHO-3' }, { convite_id: 'D', pi_id: 'p4', pi_numero: 'SCVP1' }, { convite_id: 'E', pi_id: 'p5', cancelado: true },
  ];
  const pis = {
    p1: pi('RASCUNHO-1', [{ codigo_produto: 'X1', quantidade: 10, valor_unitario: 2 }]),
    p2: pi('RASCUNHO-2', [{ codigo_produto: 'X2', quantidade: 5, valor_unitario: 3 }]),
    p3: pi('RASCUNHO-3', [{ codigo_produto: 'X3', quantidade: 1, valor_unitario: 1 }]),
    p4: pi('SCVP1', [{ codigo_produto: 'X4', quantidade: 1, valor_unitario: 1 }]),
  };
  const por = {
    A: { itens: [{ codigo: 'x1', quantidade: 10, preco: 2 }] },          // igual
    B: { itens: [{ codigo: 'X2', quantidade: 8, preco: 3 }] },           // quantidade mudou
    D: { itens: [{ codigo: 'X4', quantidade: 9, preco: 1 }] },           // P.I. confirmada → bloqueia
    F: { itens: [{ codigo: 'X9', quantidade: 1, preco: 1 }] },           // fornecedor novo
  };                                                                      // C saiu (removido)
  const r = C.planoAjuste(reqs, pis, por);
  assert.deepEqual(r.iguais, ['A']); assert.deepEqual(r.alterados, ['B']); assert.deepEqual(r.removidos, ['C']);
  assert.deepEqual(r.novos, ['F']); assert.equal(r.bloqueados.length, 1); assert.equal(r.bloqueados[0].convite_id, 'D');
});

test('ajuste pós-aprovação: "Comprado" só é achado se houver exatamente uma linha candidata', () => {
  const ap = '2026-11-20T12:00:00Z';
  const L = (id, q, em, extra) => ({ id, codigo: 'ABC', quantidade: q, criado_em: em, recebido: false, origem: 'manual', ...extra });
  assert.equal(C.acharCompradoDoLote([L(1, 10, '2026-11-20T12:01:00Z')], 'abc', 10, ap).id, 1);
  assert.equal(C.acharCompradoDoLote([L(1, 10, '2026-11-20T12:01:00Z'), L(2, 10, '2026-11-20T12:02:00Z')], 'ABC', 10, ap), null);
  assert.equal(C.acharCompradoDoLote([L(1, 10, '2026-11-01T12:00:00Z')], 'ABC', 10, ap), null);
  assert.equal(C.acharCompradoDoLote([L(1, 11, '2026-11-20T12:01:00Z')], 'ABC', 10, ap), null);
});

test('linhas do pedido: uma por fornecedor/item com preço da faixa e total', () => {
  const itens = [{ id: 'i1', codigo: 'B1', descricao: 'Bolt', unidade: 'pcs', exige_certificado: true }, { id: 'i2', codigo: 'A1', descricao: 'Axle' }];
  const convs = [{ id: 'c1', fornecedor_nome: 'Zeta', moeda: 'usd' }];
  const resp = { 'c1|i1': { faixas: [{ min: 1, preco: 2 }, { min: 100, preco: 1.5 }], tem_certificado: true }, 'c1|i2': { faixas: [{ min: 1, preco: 4 }] } };
  const L = C.linhasDoPedido(itens, [{ item_id: 'i1', convite_id: 'c1', quantidade: 100 }, { item_id: 'i2', convite_id: 'c1', quantidade: 3 }, { item_id: 'i2', convite_id: 'c1', quantidade: 0 }], resp, convs);
  assert.equal(L.length, 2); assert.equal(L[0].codigo, 'A1'); assert.equal(L[1].preco, 1.5); assert.equal(L[1].total, 150);
  assert.equal(L[1].tem_certificado, true); assert.equal(L[1].moeda, 'USD');
});

test('linhas do pedido: a medida por peça acompanha a quantidade de peças (8 peças de 4 m); sem medida fica vazia', () => {
  const itens = [{ id: 'i1', codigo: 'R1', descricao: 'Rail profile', unidade: 'pcs', medida: 4, medida_unidade: 'm' }, { id: 'i2', codigo: 'B1', descricao: 'Bolt', medida: null }];
  const convs = [{ id: 'c1', fornecedor_nome: 'Zeta', moeda: 'USD' }];
  const resp = { 'c1|i1': { faixas: [{ min: 1, preco: 10 }] }, 'c1|i2': { faixas: [{ min: 1, preco: 1 }] } };
  const L = C.linhasDoPedido(itens, [{ item_id: 'i1', convite_id: 'c1', quantidade: 8 }, { item_id: 'i2', convite_id: 'c1', quantidade: 5 }], resp, convs);
  const r = L.find((x) => x.codigo === 'R1'); const b = L.find((x) => x.codigo === 'B1');
  assert.equal(r.quantidade, 8); assert.equal(r.medida, 4); assert.equal(r.medida_unidade, 'm'); assert.equal(r.total, 80);   // preço POR PEÇA × 8 peças
  assert.equal(b.medida, null); assert.equal(b.medida_unidade, '');
});

test('total medido: 8 peças × 4 m = 32 m; sem medida ou sem quantidade fica vazio', () => {
  assert.equal(C.totalMedido(8, 4, 'm'), '32 m');
  assert.equal(C.totalMedido(3, 1.5, 'kg'), '4,5 kg');
  assert.equal(C.totalMedido(8, null, 'm'), ''); assert.equal(C.totalMedido(0, 4, 'm'), ''); assert.equal(C.totalMedido(10, 0, 'm'), '');
});

test('planilha do portal: só item que EXIGE certificado com has_certificate=yes pede confirmação (nunca marca direto)', () => {
  const itens = [{ id: 'a', codigo: 'AAA', exige_certificado: true }, { id: 'b', codigo: 'BBB', exige_certificado: false }, { id: 'c', codigo: 'CCC', exige_certificado: true }, { id: 'd', codigo: 'DDD', exige_certificado: true }];
  const rows = [['ref', 'description', 'has_certificate'], ['aaa', 'x', 'YES'], ['BBB', 'x', 'yes'], ['CCC', 'x', 'no'], ['DDD', 'x', ''], ['ZZZ', 'x', 'yes'], ['AAA', 'repetido', 'yes']];
  assert.deepEqual(C.itensParaConfirmarCertificado(rows, itens), ['a']);
  assert.deepEqual(C.itensParaConfirmarCertificado([['ref', 'unit_price'], ['AAA', '1']], itens), []);   // planilha antiga, sem a coluna
  assert.deepEqual(C.itensParaConfirmarCertificado([], itens), []);
});

test('reaproveitar cotação: copia o que descreve o produto, tira os desmarcados, ajusta quantidade e NUNCA leva preço/resposta', () => {
  const itens = [
    { id: 'a', codigo: 'R1', descricao: 'Rail', unidade: 'PC', quantidade_pedida: 8, medida: 4, medida_unidade: 'm', obs_vp: 'zinc', foto_url: 'https://x/a.jpg', fotos_manuais: ['https://x/m.jpg'], exige_certificado: true, ordem: 2, preco: 99, faixas: [{ min: 1, preco: 3 }] },
    { id: 'b', codigo: 'B1', descricao: 'Bolt', unidade: 'UN', quantidade_pedida: 10, ordem: 1 },
    { id: 'c', codigo: 'C1', descricao: 'Removido', quantidade_pedida: 1, ordem: 0, removido_em: '2026-12-01' },
    { id: 'd', codigo: 'D1', descricao: 'Desmarcado', quantidade_pedida: 5, ordem: 3 },
  ];
  const L = C.itensParaReaproveitar(itens, { a: { incluir: true, quantidade: '16' }, d: { incluir: false } });
  assert.deepEqual(L.map((x) => x.codigo), ['B1', 'R1']);                    // removido e desmarcado ficam de fora; ordem original
  assert.equal(L[0].quantidade_pedida, 10);                                  // sem escolha = quantidade original
  assert.equal(L[1].quantidade_pedida, 16); assert.equal(L[1].medida, 4); assert.equal(L[1].medida_unidade, 'm');
  assert.equal(L[1].exige_certificado, true); assert.equal(L[1].obs_vp, 'zinc'); assert.deepEqual(L[1].fotos_manuais, ['https://x/m.jpg']);
  assert.equal(L[1].ordem, 1); assert.equal('preco' in L[1], false); assert.equal('faixas' in L[1], false);
  assert.equal(C.itensParaReaproveitar(itens, { a: { incluir: true, quantidade: '' } }).find((x) => x.codigo === 'R1').quantidade_pedida, 8);
});

/* ---- Perguntas por item aos fornecedores (spec 7.10) ---- */
const DIA = 86400000;
const hoje = new Date('2026-12-21T12:00:00Z').getTime();
const ha = (d) => new Date(hoje - d * DIA).toISOString();

test('prazo da pergunta: verde abaixo de 3 dias, amarelo de 3 a 7, vermelho acima de 7', () => {
  assert.equal(C.slaPergunta(ha(2), hoje).cor, 'verde');
  assert.equal(C.slaPergunta(ha(3), hoje).cor, 'amarelo');
  assert.equal(C.slaPergunta(ha(7), hoje).cor, 'amarelo');
  assert.equal(C.slaPergunta(ha(8), hoje).cor, 'vermelho');
  assert.equal(C.slaPergunta(ha(8), hoje).dias, 8);
});

test('prazo da pergunta: data inválida não quebra e conta como verde', () => {
  assert.deepEqual(C.slaPergunta('lixo', hoje), { dias: 0, cor: 'verde' });
});

test('selo da pergunta: aguardando, respondido, divergente e resolvido', () => {
  assert.equal(C.estadoSeloPergunta({ enviado_em: ha(1) }), 'aguardando');
  assert.equal(C.estadoSeloPergunta({ respondido_em: ha(0) }), 'respondido');
  assert.equal(C.estadoSeloPergunta({ respondido_em: ha(0), divergente: true }), 'divergente');
  assert.equal(C.estadoSeloPergunta({ respondido_em: ha(0), divergente: true, resolvido_em: ha(0) }), 'resolvido');
  assert.equal(C.estadoSeloPergunta(null), null);
});

test('divergência: preço diferente do atual marca, diferença de meio centavo não', () => {
  assert.equal(C.perguntaDivergente(4.5, 4.45), true);
  assert.equal(C.perguntaDivergente(4.45, 4.45), false);
  assert.equal(C.perguntaDivergente(4.451, 4.45), false);
  assert.equal(C.perguntaDivergente(null, 4.45), false);
});

test('célula sem preço não pode receber pergunta', () => {
  assert.equal(C.celulaPodePerguntar(null), false);
  assert.equal(C.celulaPodePerguntar({ faixas: [] }), false);
  assert.equal(C.celulaPodePerguntar({ faixas: [{ min: 1, preco: 0 }] }), false);
  assert.equal(C.celulaPodePerguntar({ faixas: [{ min: 1, preco: 4.45 }] }), true);
});

test('pendências: conta abertas, respondidas, aguardando e a mais antiga sem resposta', () => {
  const r = C.resumoPendencias([
    { id: 'a', enviado_em: ha(1) },
    { id: 'b', enviado_em: ha(9) },
    { id: 'c', enviado_em: ha(4), respondido_em: ha(2) },
    { id: 'd', enviado_em: ha(20), resolvido_em: ha(1) },
  ], hoje);
  assert.equal(r.enviadas, 3);
  assert.equal(r.respondidas, 1);
  assert.equal(r.aguardando, 2);
  assert.equal(r.vermelhas, 1);
  assert.deepEqual(r.maisAntiga, { id: 'b', dias: 9, cor: 'vermelho' });
  assert.equal(C.resumoPendencias([], hoje).maisAntiga, null);
});

test('envio seletivo: uma mensagem por fornecedor e quem ficou de fora de cada item', () => {
  const convites = [{ id: 'g' }, { id: 's' }, { id: 'n' }];
  const r = C.agruparPerguntasPorConvite([
    { item_id: 'i521', convite_id: 'g' }, { item_id: 'i521', convite_id: 's' },
    { item_id: 'i501', convite_id: 'g' }, { item_id: 'i501', convite_id: 'g' },
  ], convites);
  assert.equal(r.grupos.length, 2);
  assert.deepEqual(r.grupos.find((g) => g.convite_id === 'g').item_ids, ['i521', 'i501']);
  assert.deepEqual(r.grupos.find((g) => g.convite_id === 's').item_ids, ['i521']);
  assert.deepEqual(r.foraPorItem.i521, ['n']);
  assert.deepEqual(r.foraPorItem.i501, ['s', 'n']);
});

test('envio seletivo: sem seleção não há grupo', () => {
  assert.deepEqual(C.agruparPerguntasPorConvite([], [{ id: 'g' }]).grupos, []);
});

/* ---- Seleção de células para perguntar ---- */
const cvs = [{ id: 'g' }, { id: 's' }, { id: 'n' }];
const respPreco = { faixas: [{ min: 1, preco: 4.45 }] };
const respDeTeste = (c, i) => ((c === 'n' && i === 'i664') || (c === 'g' && i === 'i664') ? null : respPreco);

test('seleção: item marca só quem deu preço', () => {
  assert.deepEqual(C.chavesDoItem({ id: 'i521' }, cvs, respDeTeste), ['i521|g', 'i521|s', 'i521|n']);
  assert.deepEqual(C.chavesDoItem({ id: 'i664' }, cvs, respDeTeste), ['i664|s']);
});

test('seleção: coluna do fornecedor pula item sem preço dele', () => {
  assert.deepEqual(C.chavesDoConvite({ id: 'g' }, [{ id: 'i521' }, { id: 'i664' }], respDeTeste), ['i521|g']);
});

test('seleção: marcar todos alterna e o estado vira parcial com um só marcado', () => {
  const ch = ['a|g', 'a|s'];
  let m = C.alternarChaves(new Set(), ch);
  assert.equal(C.estadoMarcaTodos(ch, m), 'todos');
  m = C.alternarChaves(m, ch);
  assert.equal(C.estadoMarcaTodos(ch, m), 'nenhum');
  assert.equal(C.estadoMarcaTodos(ch, new Set(['a|g'])), 'parcial');
  assert.equal(C.estadoMarcaTodos([], new Set()), 'nenhum');
});

test('seleção: alternar não altera o conjunto original e não marca lista vazia', () => {
  const orig = new Set(['x|y']);
  const novo = C.alternarChaves(orig, ['a|g']);
  assert.equal(orig.size, 1);
  assert.equal(novo.size, 2);
  assert.equal(C.alternarChaves(orig, []).size, 1);
});

test('seleção: resumo da barra conta pares e agrupa por item', () => {
  const r = C.resumoSelecao(new Set(['i521|g', 'i521|s', 'i501|n']), [{ id: 'i501', codigo: 'VPEL-501' }, { id: 'i521', codigo: 'VPEL-521' }]);
  assert.equal(r.total, 3);
  assert.deepEqual(r.porItem, [{ item_id: 'i501', codigo: 'VPEL-501', n: 1 }, { item_id: 'i521', codigo: 'VPEL-521', n: 2 }]);
});

test('seleção: chaves viram a entrada do agrupamento por fornecedor', () => {
  const sel = C.selecaoDeChaves(new Set(['i521|g', 'i501|g']));
  assert.deepEqual(sel, [{ item_id: 'i521', convite_id: 'g' }, { item_id: 'i501', convite_id: 'g' }]);
  assert.equal(C.agruparPerguntasPorConvite(sel, cvs).grupos.length, 1);
});

/* ---- Mensagem de pergunta ---- */
test('pergunta: item sem texto (ou com menos de 3 letras) bloqueia o envio', () => {
  assert.deepEqual(C.itensSemTexto(['a', 'b', 'c'], { a: 'cor cinza vale p/ 40 un?', b: '  ', c: 'ok' }), ['b', 'c']);
  assert.deepEqual(C.itensSemTexto([], {}), []);
});

test('pergunta: a mensagem sai em inglês, com uma linha por item e o texto do comprador', () => {
  const itens = [{ id: 'a', codigo: 'VPEL-521' }, { id: 'b', codigo: 'VPEL-501' }];
  const m = C.montarMensagemPerguntas({ lote: { numero: 'COTV-0027' }, itens, textos: { a: ' Is grey 4.50 valid for 40 pcs? ', b: 'Lead time?' }, descricaoEn: (it) => (it.id === 'a' ? 'Limit switch' : '') });
  assert.match(m.mensagem, /^We have questions about quotation COTV-0027\./);
  assert.match(m.mensagem, /VPEL-521 — Limit switch:\nIs grey 4\.50 valid for 40 pcs\?/);
  assert.match(m.mensagem, /VPEL-501:\nLead time\?/);
  assert.deepEqual(m.tabela.colunas, ['Code', 'Description', 'Question']);
  assert.deepEqual(m.tabela.linhas[1], ['VPEL-501', '—', 'Lead time?']);
});

test('pergunta: com um item só a introdução fica no singular', () => {
  const m = C.montarMensagemPerguntas({ lote: { numero: 'X' }, itens: [{ id: 'a', codigo: 'A' }], textos: { a: 'abc' }, descricaoEn: () => '' });
  assert.match(m.tabela.intro, /^We have a question about quotation X\./);
});

/* ---- Selo da célula e lista de pendências ---- */
const pq = (extra) => ({ item_id: 'i521', convite_id: 'g', enviado_em: ha(1), ...extra });

test('selo: sem pergunta aberta não há selo (resolvida some)', () => {
  assert.equal(C.seloDaCelula([], hoje), null);
  assert.equal(C.perguntasPorCelula([pq({ resolvido_em: ha(0) })]).size, 0);
});

test('selo: divergente vence respondido, que vence aguardando', () => {
  assert.equal(C.seloDaCelula([pq()], hoje).estado, 'aguardando');
  assert.equal(C.seloDaCelula([pq(), pq({ respondido_em: ha(0) })], hoje).estado, 'respondido');
  assert.equal(C.seloDaCelula([pq({ respondido_em: ha(0) }), pq({ respondido_em: ha(0), divergente: true })], hoje).estado, 'divergente');
});

test('selo: conta as perguntas abertas e os dias da mais antiga sem resposta', () => {
  const s = C.seloDaCelula([pq({ enviado_em: ha(2) }), pq({ enviado_em: ha(9) }), pq({ enviado_em: ha(30), respondido_em: ha(1) })], hoje);
  assert.equal(s.n, 3);
  assert.equal(s.diasAguardando, 9);
});

test('selo: perguntas agrupadas por item e fornecedor', () => {
  const m = C.perguntasPorCelula([pq(), pq({ convite_id: 's' }), pq()]);
  assert.equal(m.get('i521|g').length, 2);
  assert.equal(m.get('i521|s').length, 1);
});

test('pendências: abertas da mais antiga para a mais nova, com prazo e estado', () => {
  const l = C.listaPendencias([
    { id: 'n', enviado_em: ha(1) }, { id: 'v', enviado_em: ha(9) }, { id: 'r', enviado_em: ha(4), respondido_em: ha(2), divergente: true }, { id: 'x', enviado_em: ha(40), resolvido_em: ha(1) },
  ], hoje);
  assert.deepEqual(l.map((x) => x.pergunta.id), ['v', 'r', 'n']);
  assert.deepEqual(l.map((x) => x.estado), ['aguardando', 'divergente', 'aguardando']);
  assert.equal(l[0].sla.cor, 'vermelho');
});

test('pendências: o resumo também conta as respostas divergentes', () => {
  const r = C.resumoPendencias([{ id: 'a', enviado_em: ha(2), respondido_em: ha(1), divergente: true }, { id: 'b', enviado_em: ha(1) }], hoje);
  assert.equal(r.divergentes, 1);
  assert.equal(r.aguardando, 1);
});

test('pendência: o botão principal muda conforme o estado e o prazo', () => {
  assert.equal(C.acaoPrincipalPergunta('aguardando', 'verde'), 'Perguntar de novo');
  assert.equal(C.acaoPrincipalPergunta('aguardando', 'vermelho'), 'Reenviar');
  assert.equal(C.acaoPrincipalPergunta('respondido', 'verde'), 'Responder de volta');
  assert.equal(C.acaoPrincipalPergunta('divergente', 'vermelho'), 'Responder de volta');
});

/* ---- Barra lateral do item: ordem dos cartões ---- */
test('barra lateral: ordena por preço e, em empate técnico (< 2%), pelo menor prazo', () => {
  const r = C.ordenarCotacoesDoItem([
    { convite_id: 'a', moeda: 'USD', preco: 10, prazo: 30 },
    { convite_id: 'b', moeda: 'USD', preco: 10.1, prazo: 10 },
    { convite_id: 'c', moeda: 'USD', preco: 12, prazo: 5 },
  ], 5.5);
  assert.deepEqual(r.ordem.map((l) => l.convite_id), ['b', 'a', 'c']);
  assert.equal(r.empate, true);
  assert.equal(r.melhorPreco.convite_id, 'a');                      // o menor preço continua sendo o 'a'
  assert.equal(r.melhorPrazo.convite_id, 'c');
  assert.deepEqual(r.ordem.map((l) => l.empate), [true, true, false]);
});

test('barra lateral: sem empate a ordem é só por preço', () => {
  const r = C.ordenarCotacoesDoItem([{ convite_id: 'a', moeda: 'USD', preco: 12, prazo: 5 }, { convite_id: 'b', moeda: 'USD', preco: 10, prazo: 40 }], 5.5);
  assert.deepEqual(r.ordem.map((l) => l.convite_id), ['b', 'a']);
  assert.equal(r.empate, false);
});

test('barra lateral: moedas diferentes comparam em reais; sem câmbio a moeda estrangeira vai ao fim', () => {
  const l = [{ convite_id: 'u', moeda: 'USD', preco: 2, prazo: 10 }, { convite_id: 'r', moeda: 'BRL', preco: 9.5, prazo: 10 }];
  assert.deepEqual(C.ordenarCotacoesDoItem(l, 5).ordem.map((x) => x.convite_id), ['r', 'u']);   // US$ 2 × 5 = R$ 10 > R$ 9,5
  assert.deepEqual(C.ordenarCotacoesDoItem(l, 0).ordem.map((x) => x.convite_id), ['r', 'u']);   // sem câmbio: BRL primeiro, USD sem valor no fim
});

test('barra lateral: lista vazia não quebra', () => {
  const r = C.ordenarCotacoesDoItem([], 5);
  assert.deepEqual(r, { ordem: [], melhorPreco: null, melhorPrazo: null, empate: false });
});
