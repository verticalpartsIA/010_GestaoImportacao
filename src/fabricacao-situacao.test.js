'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global.window || {};
require('./fabricacao-quadro-calc.js');
require('./fabricacao-oficina-calc.js');
require('./calendario-uteis.js');
const S = require('./fabricacao-situacao.js');

const PESOS = [17, 17, 17, 17, 16, 16];
const quadro = (feitas, fiacao, extra) => ({
  id: 'x', numero: 'OP-0901-Q1', tipo: 'quadro', status: feitas ? 'em_producao' : 'aguardando', liberada_em: '2026-12-01T10:00:00Z', problemas: [], prazo: '2027-01-15',
  passos: PESOS.map((peso, i) => ({ id: 'e' + i, grupo: 'etapa', ordem: i + 1, texto: 'Etapa ' + (i + 1), peso, feita: i < feitas }))
    .concat([1, 2, 3, 4].map((n) => ({ id: 'f' + n, grupo: 'fiacao', ordem: n, texto: 'Fiação ' + n, peso: 0, feita: n <= (fiacao || 0) }))),
  ...extra,
});
const prob = (para, aberto) => ({ id: 'p', codigo: 'MP-1', texto: null, para, aberto: aberto !== false });

test('situação: cada linha da tabela da especificação', () => {
  assert.equal(S.situacao(quadro(0)), 'pronta');
  assert.equal(S.situacao(quadro(2)), 'fazendo');
  assert.equal(S.situacao(quadro(0, 1)), 'fazendo');
  assert.equal(S.situacao(quadro(6, 0)), 'fazendo', 'montagem completa com fiação aberta ainda não vai para a conferência');
  assert.equal(S.situacao(quadro(6, 4)), 'falta_conferencia');
  assert.equal(S.situacao(quadro(0, 0, { liberada_em: null })), 'a_conferir');
  assert.equal(S.situacao(quadro(0, 0, { devolvida_motivo: 'Item trocado' })), 'engenharia');
  assert.equal(S.situacao(quadro(6, 4, { status: 'concluida', conferida_em: '2026-12-30T10:00:00Z' })), 'concluida');
  assert.equal(S.situacao(quadro(2, 0, { status: 'cancelada' })), 'cancelada');
});

test('parada vence andamento e conferência; falta que não para não muda nada', () => {
  assert.equal(S.situacao(quadro(6, 4, { problemas: [prob(true)] })), 'parada');
  assert.equal(S.situacao(quadro(2, 0, { problemas: [prob(false)] })), 'fazendo');
  assert.equal(S.situacao(quadro(2, 0, { problemas: [prob(true, false)] })), 'fazendo', 'problema resolvido não para');
});

test('ordem antiga concluída sem conferente continua concluída', () => {
  assert.equal(S.situacao(quadro(0, 0, { status: 'concluida', conferida_em: null })), 'concluida');
});

test('corte pronto que veio da Separação ainda pede o envio', () => {
  const c = { ...quadro(6, 4), tipo: 'corte', status: 'concluida', conferida_em: 'x', item_codigo: 'CA', pedido_codigo: 4, enviados: [] };
  assert.equal(S.situacao(c), 'a_enviar');
  assert.equal(S.situacao({ ...c, enviados: [{ destino: 'expedicao' }] }), 'concluida');
  assert.equal(S.situacao({ ...c, item_codigo: null }), 'concluida');
});

test('pendências: o que falta para a conferência final', () => {
  assert.deepEqual(S.pendencias(quadro(6, 4)), []);
  assert.deepEqual(S.pendencias(quadro(5, 2)), ['terminar 1 etapa', 'terminar 2 itens da fiação']);
  assert.deepEqual(S.pendencias(quadro(6, 4, { problemas: [prob(true), prob(false)] })), ['resolver o problema que parou o trabalho']);
});

test('percentual é o mesmo de Pedidos com Quadro: só as etapas pesam, a fiação aparece contada', () => {
  assert.deepEqual(S.progresso(quadro(2, 3), window), { pct: 34, feitas: 2, total: 6, fiacaoFeitas: 3, fiacaoTotal: 4 });
  assert.equal(S.progresso(quadro(6, 0), window).pct, 100);
  assert.equal(S.progresso({ ...quadro(5), tipo: 'corrimao' }, window).pct, 84);
});

test('próximo passo: etapas em ordem, depois fiação', () => {
  assert.equal(S.proximoPasso(quadro(2)).texto, 'Etapa 3');
  assert.equal(S.proximoPasso(quadro(6, 1)).texto, 'Fiação 2');
  assert.equal(S.proximoPasso(quadro(6, 4)), null);
});

test('prazo em dias úteis, com feriado e fim de semana', () => {
  const f = new Set(['2027-01-01']);
  const p = (prazo, hoje, extra) => S.prazo(quadro(0, 0, { prazo, ...extra }), hoje, f, window.CalendarioUteis);
  assert.deepEqual(p('2027-01-05', '2026-12-31'), { data: '2027-01-05', dias: 2, texto: 'faltam 2 dias úteis', tom: 'av' });   // pula 01/01 e o fim de semana
  assert.equal(p('2026-12-31', '2026-12-31').texto, 'é hoje');
  assert.equal(p('2026-12-30', '2026-12-31').texto, 'atrasada 1 dia útil');
  assert.equal(p('2026-12-26', '2026-12-27').texto, 'venceu');
  assert.equal(p('2027-01-02', '2026-12-31').texto, 'sem dia útil até lá');
  assert.equal(p(null, '2026-12-31').texto, 'sem prazo');
  assert.equal(p('2026-12-01', '2026-12-31', { status: 'concluida' }).texto, '', 'concluída não atrasa');
});

test('nome: só o número do Omie; a unidade vem em palavras', () => {
  const o = { tipo: 'quadro', pedido: '9007', origem: 'pedido_venda', unidade: 2, unidades: 2, numero: 'OP-0901-Q2' };
  assert.equal(S.nome(o), '9007'); assert.equal(S.titulo(o), 'Pedido 9007'); assert.equal(S.qual(o), 'Quadro 2 de 2'); assert.equal(S.falado(o), 'Pedido 9007, quadro 2 de 2');
  assert.equal(S.qual({ ...o, unidade: 1, unidades: 1 }), 'Quadro', 'uma só: não diz "1 de 1"');
  const os = { ...o, pedido: '1300', origem: 'ordem_servico' };
  assert.equal(S.nome(os), 'OS 1300'); assert.equal(S.titulo(os), 'OS 1300');
  const sem = { ...o, pedido: null, unidades: null, numero: 'OP-0800-Q1' };
  assert.equal(S.nome(sem), 'Sem número do Omie'); assert.equal(S.falado(sem), 'Sem número do Omie (OP-0800-Q1), quadro');
  assert.equal(S.oQue({ titulo: 'Montagem — QC-10A' }), 'QC-10A');
  assert.equal(S.oQue({ titulo: 'Corrimão preto — unidade 2/2' }), 'Corrimão preto');
});

const L = (...q) => q.map((quantidade, i) => ({ seq: i + 1, quantidade, unidade: 'M' }));
test('medida: metros vêm da linha do pedido, sem somar peças', () => {
  const c = { tipo: 'corrimao', item_codigo: 'CR-01' };
  assert.deepEqual(S.medida({ ...c, quantidade: 24.43, linhas: L(24.43, 24.43), linha: 2, linhas_com_ordem: 2 }), { texto: '24,43 m', aviso: '' });
  assert.equal(S.medida({ ...c, quantidade: 28.7, linhas: L(28.7, 31.34), linha: 1, linhas_com_ordem: 2 }).texto, '28,7 m');
  assert.deepEqual(S.medida({ ...c, quantidade: 26.462, linhas: L(26.462), linha: 1, linhas_com_ordem: 1 }), { texto: '26,462 m', aviso: '' });
  const junta = S.medida({ ...c, quantidade: 48.86, linhas: L(24.43, 24.43), linha: 1, linhas_com_ordem: 1 });
  assert.equal(junta.texto, '2 peças de 24,43 m'); assert.match(junta.aviso, /Não é uma peça só de 48,86 m/);
});
test('medida: linha dividida em peças confere a soma com o Omie, e a linha vizinha cancelada não confunde', () => {
  const c = { tipo: 'corrimao', item_codigo: 'CR-01', linha: 1, linhas_com_ordem: 1 };
  assert.deepEqual(S.medida({ ...c, quantidade: 24, linhas: L(73.29), pecas_da_linha: 3, soma_da_linha: 73.29 }), { texto: '24 m', aviso: '' });
  assert.match(S.medida({ ...c, quantidade: 24, linhas: L(80), pecas_da_linha: 3, soma_da_linha: 73.29 }).aviso, /nasceu com 73,29 m; .* hoje tem 80 m/);
  assert.deepEqual(S.medida({ ...c, quantidade: 24.43, linhas: L(24.43, 24.43), pecas_da_linha: 1, soma_da_linha: 24.43 }), { texto: '24,43 m', aviso: '' });
  assert.deepEqual(S.medida({ ...c, quantidade: 24.43, linhas: L(24.43, 24.43), pecas_da_linha: 2, soma_da_linha: 48.86 }), { texto: '24,43 m', aviso: '' }, 'ordem somada, depois dividida');
});
test('repartir em partes iguais sempre fecha com a linha', () => {
  assert.deepEqual(S.repartir(73.3, 3), [24.433, 24.433, 24.434]); assert.deepEqual(S.repartir(50, 2), [25, 25]); assert.deepEqual(S.repartir(24.43, 1), [24.43]);
  for (const [t, n] of [[73.29, 7], [300, 13], [0.1, 3], [555, 40]]) assert.equal(S.faltaNaLinha(t, S.repartir(t, n)), 0);
  assert.equal(S.faltaNaLinha(73.29, [24.43, 24.43]), 24.43); assert.equal(S.faltaNaLinha(50, [30, 30]), -10);
  assert.equal(S.pareceRolo(84, 3), false); assert.equal(S.pareceRolo(300, 1), true); assert.equal(S.pareceRolo(100, 13), true);
});
test('medida: corte mostra os lances e o total; ordem antiga lê os metros no pedido', () => {
  const k = { tipo: 'corte', item_codigo: null, quantidade: 1 };
  assert.equal(S.medida({ ...k, linhas: L(40, 40, 40, 40, 40) }).texto, '5 lances de 40 m, 200 m no total');
  assert.equal(S.medida({ ...k, linhas: L(50, 50, 42) }).texto, '2 de 50 m e 42 m, 142 m no total');
  assert.equal(S.medida({ ...k, linhas: L(1000) }).texto, '1.000 m');
  assert.match(S.medida({ ...k, linhas: [] }).aviso, /não mostra os metros/);
});
test('medida: o que o pedido não diz vira aviso, nunca um número inventado', () => {
  const c = { tipo: 'corrimao', item_codigo: 'CR-01', quantidade: 1, linha: 1, linhas_com_ordem: 1 };
  assert.deepEqual(S.medida({ ...c, linhas: [{ quantidade: 2, unidade: 'UN' }] }), { texto: '1 unidade', aviso: 'O pedido conta este item em UN, sem dizer o comprimento. Confirme os metros antes de cortar.' });
  assert.match(S.medida({ ...c, quantidade: 20, linhas: [] }).aviso, /não aparece mais/);
  assert.match(S.medida({ ...c, quantidade: 20, linhas: L(22) }).aviso, /nasceu com 20 m; esta linha no pedido do Omie hoje tem 22 m/);
  assert.match(S.medida({ ...c, quantidade: 20, linhas: L(20, 25), linha: 2, linhas_com_ordem: 2 }).aviso, /hoje tem 25 m/);
  assert.equal(S.medida({ tipo: 'quadro', quantidade: 1 }).texto, '1 unidade'); assert.equal(S.medida({ tipo: 'quadro', quantidade: 2 }).texto, '2 unidades');
});
test('aviso do pedido: proposta, fora da fila, nota emitida, sem pedido', () => {
  const o = quadro(0, 0, { pedido: '9007', omie_etapa: '20' });
  assert.equal(S.avisoDoPedido(o), ''); assert.match(S.avisoDoPedido({ ...o, omie_etapa: '00' }), /proposta/); assert.match(S.avisoDoPedido({ ...o, omie_etapa: '80' }), /fora de Separar/);
  assert.match(S.avisoDoPedido({ ...o, faturado: true }), /nota/); assert.match(S.avisoDoPedido({ ...o, omie_cancelado: true }), /cancelado/); assert.match(S.avisoDoPedido({ ...o, pedido: null }), /não tem pedido/);
  assert.equal(S.avisoDoPedido({ ...o, omie_etapa: '00', status: 'cancelada' }), '');
});

test('liberar corrimão espera o pedido chegar na etapa de fabricação do Omie', () => {
  const o = { pedido: '9014', origem: 'pedido_venda' };
  for (const e of ['00', '10', '80']) assert.equal(S.antesDaFabricacao({ ...o, omie_etapa: e }), true);
  for (const e of ['20', '50', null]) assert.equal(S.antesDaFabricacao({ ...o, omie_etapa: e }), false);
  assert.equal(S.antesDaFabricacao({ ...o, omie_etapa: '20', omie_cancelado: true }), true); assert.equal(S.antesDaFabricacao({ ...o, origem: 'ordem_servico', omie_etapa: '10' }), false);
});

test('ordenar: quem precisa de alguém primeiro, depois o prazo; não altera a lista recebida', () => {
  const a = quadro(2, 0, { numero: 'A', prazo: '2027-01-02' }), b = quadro(6, 4, { numero: 'B', prazo: '2027-02-01' }), c = quadro(0, 0, { numero: 'C', prazo: null }), d = quadro(1, 0, { numero: 'D', prazo: '2027-01-10', problemas: [prob(true)] });
  const l = [c, a, b, d];
  assert.deepEqual(S.ordenar(l).map((x) => x.numero), ['D', 'B', 'A', 'C']);
  assert.equal(l[0].numero, 'C');
});

test('busca sem acento por pedido, cliente e código', () => {
  const o = quadro(0, 0, { pedido: '9007', unidade: 1, unidades: 2, cliente: 'Condomínio Azul', codigo: 'QC-10A' });
  assert.ok(S.bate(o, 'condominio 9007')); assert.ok(S.bate(o, 'qc-10a')); assert.ok(S.bate(o, 'op-0901')); assert.ok(S.bate(o, 'pedido 9007')); assert.ok(!S.bate(o, '9007-1'), 'o sufixo não existe no Omie'); assert.ok(!S.bate(o, 'verde')); assert.ok(S.bate(o, '  '));
});

test('corte fora do escopo (cabo de manobra) não entra na lista; quadro e corrimão sempre entram', () => {
  const C = window.FabOficinaCalc;
  assert.equal(S.noEscopo({ tipo: 'corte', codigo: 'VPEL-692', titulo: '' }, C), true);
  assert.equal(S.noEscopo({ tipo: 'corte', codigo: 'VPB-086', titulo: 'Corte' }, C), false);
  assert.equal(S.noEscopo({ tipo: 'quadro' }, C), true);
});

test('texto do problema', () => {
  assert.equal(S.textoDoProblema({ codigo: 'MP-1', texto: 'um disjuntor' }), 'Falta MP-1: um disjuntor');
  assert.equal(S.textoDoProblema({ texto: 'Prensa parada' }), 'Prensa parada');
});

test('depois da última ordem: o Fiscal só vê o pedido que já está em Faturar no Omie', () => {
  const o = { pedido: '9001', omie_etapa: '20' };
  assert.match(S.aoFiscal(o), /falta passar o pedido para Faturar no Omie/); assert.match(S.aoFiscal({ ...o, omie_etapa: null }), /falta passar/);
  assert.match(S.aoFiscal({ ...o, omie_etapa: '50' }), /pronto para o Fiscal/); assert.match(S.aoFiscal({ ...o, faturado: true }), /já foi emitida/);
  assert.equal(S.aoFiscal({ omie_etapa: '20' }), '');
});
