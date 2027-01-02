'use strict';
/* Regra da tela Compras: pendentes e a caminho (7.1.8). Dados inventados. */
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./calendario-uteis.js');
require('./acompanhamento-compras-calc.js');
const C = window.AcompanhamentoComprasCalc;

const HOJE = '2030-03-15';   // sexta-feira
const item = (codigo, quantidade) => ({ codigo, descricao: 'Peça ' + codigo, quantidade: String(quantidade), unidade: 'un' });
const pi = (o) => ({ id: o.numero, criada: '2030-01-02', abertura: '2030-01-02', pagamento: '2030-01-10', prontidao: null, forn: 1, teste: false, lote: null, itens: [item('A-1', 10)], embarque: null, ...o });
const navio = (o) => ({ id: 'e1', tipo: 'maritimo', numero: '90', etapa: 'Embarque', eta_informada: null, eta_rastreio: null, rastreio_em: null, chegou_em: null, entrega: null, ...o });
const nota = (o) => ({ numero: '500', data: '2030-03-10', codigo: 'A-1', qtd: 10, forn: 1, ...o });
const montar = (d) => C.montar({ hoje: HOJE, pis: [], lotes: [], solicitacoes: [], notas: [], feriados: [], ...d });

test('o que falta comprar: solicitação, lote em rascunho, lote em cotação, lote aprovado sem P.I. e P.I. em rascunho, cada um com o seu passo', () => {
  const m = montar({
    solicitacoes: [{ id: 's', numero: 'SOL-1', criada: '2030-03-15', itens: [item('A-1', 1)] }],
    lotes: [
      { id: 'l1', numero: 'COTV-1', status: 'rascunho', criado: '2030-03-14', itens: [item('A-1', 1)] },
      { id: 'l2', numero: 'COTV-2', status: 'em_cotacao', criado: '2030-03-01', enviado: '2030-03-12', itens: [] },
      { id: 'l3', numero: 'COTV-3', status: 'aprovado', criado: '2030-02-01', aprovado: '2030-03-13', itens: [] },
    ],
    pis: [pi({ numero: 'RASCUNHO-COTV-4-1', criada: '2030-03-11', abertura: null, pagamento: null })],
  });
  const por = Object.fromEntries(m.pendentes.map((l) => [l.titulo, l]));
  assert.deepEqual([por['SOL-1'].passo, por['SOL-1'].prazo], ['Entrar num lote de cotação', '2030-03-19']);
  assert.deepEqual([por['COTV-1'].passo, por['COTV-1'].prazo], ['Enviar aos fornecedores', '2030-03-19']);
  assert.deepEqual([por['COTV-2'].passo, por['COTV-2'].desde, por['COTV-2'].prazo], ['Aprovar a cotação', '2030-03-12', '2030-03-26']);
  assert.deepEqual([por['COTV-3'].passo, por['COTV-3'].prazo], ['Criar a P.I.', '2030-03-22']);
  assert.deepEqual([por['RASCUNHO-COTV-4-1'].passo, por['RASCUNHO-COTV-4-1'].prazo], ['Confirmar a P.I.', '2030-03-20']);
  assert.equal(m.aReceber.length, 0);
});

test('feriado que conta no SLA empurra o prazo do que falta comprar', () => {
  const lotes = [{ id: 'l', numero: 'COTV-1', status: 'rascunho', criado: '2030-03-14', itens: [] }];
  assert.equal(montar({ lotes }).pendentes[0].prazo, '2030-03-19');
  assert.equal(montar({ lotes, feriados: ['2030-03-18'] }).pendentes[0].prazo, '2030-03-20');
});

test('P.I. com número real mas sem data, pagamento nem embarque ainda falta comprar; com pagamento passa a comprada', () => {
  const sem = pi({ numero: 'PI-7', abertura: null, pagamento: null });
  assert.equal(montar({ pis: [sem] }).pendentes[0].passo, 'Informar data e pagamento da P.I.');
  assert.equal(montar({ pis: [{ ...sem, pagamento: '2030-03-01' }] }).aReceber.length, 1);
});

test('prazo corre do 1º pagamento (120 dias no mar, 30 no ar); sem pagamento vale a abertura e a linha avisa', () => {
  const m = montar({ pis: [pi({ numero: 'MAR' }), pi({ numero: 'AR', itens: [item('B-1', 1)], embarque: navio({ tipo: 'aereo', eta_informada: '2030-03-20' }) }), pi({ numero: 'SEMPG', pagamento: null, itens: [item('C-1', 1)] })] });
  const por = Object.fromEntries(m.aReceber.map((l) => [l.titulo, l]));
  assert.equal(por.MAR.prazo, '2030-05-10');
  assert.equal(por.AR.prazo, '2030-02-09');
  assert.deepEqual([por.SEMPG.prazo, por.SEMPG.semPagamento, por.MAR.semPagamento], ['2030-05-02', true, false]);
});

test('previsão usa a melhor data que existe, nesta ordem: chegada real, rastreio, digitada, prontidão, pagamento', () => {
  const p = (e, o) => C.previsaoDe(pi({ numero: 'X', embarque: e && navio(e), ...o }));
  assert.deepEqual(p({ eta_informada: '2030-04-01', eta_rastreio: '2030-04-10' }), { data: '2030-04-19', origem: 'rastreio' });
  assert.deepEqual(p({ eta_informada: '2030-04-01' }), { data: '2030-04-10', origem: 'informada' });
  assert.deepEqual(p({ eta_rastreio: '2030-03-01', chegou_em: '2030-03-04' }), { data: '2030-03-10', origem: 'chegou' });
  assert.deepEqual(p(null, { prontidao: '2030-02-01' }), { data: '2030-04-27', origem: 'estimada' });
  assert.deepEqual(p(null), { data: '2030-04-18', origem: 'estimada' });
});

test('aéreo sem data não é estimado: fica "sem data"', () => {
  const m = montar({ pis: [pi({ numero: 'AR', pagamento: '2030-03-10', embarque: navio({ tipo: 'aereo' }) })] });
  assert.equal(m.aReceber[0].previsao, null);
  assert.equal(m.aReceber[0].situacao.chave, 'sem_data');
});

test('situação da compra: no prazo, no limite, deve atrasar, atrasada, e previsão vencida sem nota vale como hoje', () => {
  const s = (prazo, prev) => C.situacaoDaCompra(prazo, prev, HOJE);
  assert.deepEqual(s('2030-04-30', '2030-04-10'), { chave: 'no_prazo', dias: 20 });
  assert.deepEqual(s('2030-04-17', '2030-04-10'), { chave: 'no_limite', dias: 7 });
  assert.deepEqual(s('2030-04-10', '2030-04-11'), { chave: 'vai_atrasar', dias: 1 });
  assert.deepEqual(s('2030-03-14', '2030-04-11'), { chave: 'atrasada', dias: 1 });
  assert.deepEqual(s('2030-03-18', '2030-03-01'), { chave: 'no_limite', dias: 3 });
});

test('nota com todos os itens tira a compra da lista, mesmo com o embarque aberto; parte dos itens não tira', () => {
  const p = pi({ numero: 'PI-1', itens: [item('A-1', 10), item('A-2', 5)], embarque: navio({ eta_rastreio: '2030-03-08' }) });
  const parte = montar({ pis: [p], notas: [nota({})] });
  assert.equal(parte.aReceber[0].recebidos, 1);
  const tudo = montar({ pis: [p], notas: [nota({}), nota({ codigo: 'A-2', qtd: 5 })] });
  assert.equal(tudo.aReceber.length, 0);
  assert.deepEqual([tudo.recebidas[0].recebidaEm, tudo.recebidas[0].levou, tudo.recebidas[0].embarqueAberto], ['2030-03-10', 59, true]);
});

test('a mesma nota não serve a duas compras: atende a mais antiga e a nova continua a caminho', () => {
  const m = montar({ pis: [pi({ numero: 'NOVA', pagamento: '2030-03-01' }), pi({ numero: 'VELHA', pagamento: '2029-12-01' })], notas: [nota({})] });
  assert.deepEqual(m.recebidas.map((l) => l.titulo), ['VELHA']);
  assert.deepEqual(m.aReceber.map((l) => l.titulo), ['NOVA']);
});

test('nota impossível não conta: veio antes de o navio poder chegar', () => {
  const m = montar({ pis: [pi({ numero: 'PI-1', pagamento: '2030-02-01', embarque: navio({}) })], notas: [nota({})] });
  assert.equal(m.aReceber.length, 1);
  assert.equal(m.aReceber[0].recebidos, 0);
});

test('embarque concluído ou entregue encerra a compra mesmo sem nota', () => {
  assert.equal(montar({ pis: [pi({ numero: 'P', embarque: navio({ etapa: 'Concluído' }) })] }).recebidas.length, 1);
  assert.equal(montar({ pis: [pi({ numero: 'P', embarque: navio({ entrega: '2030-03-01' }) })] }).recebidas[0].recebidaEm, '2030-03-01');
});

test('nota do mesmo fornecedor, perto da chegada e com outro código, manda a compra para conferir', () => {
  const p = pi({ numero: 'KIT', embarque: navio({ eta_rastreio: '2030-03-05' }) });
  const m = montar({ pis: [p], notas: [nota({ codigo: 'COMPONENTE', numero: '777' })] });
  assert.equal(m.aReceber.length, 0);
  assert.equal(m.conferir[0].nota.numero, '777');
  assert.equal(montar({ pis: [p], notas: [nota({ codigo: 'COMPONENTE', forn: 2 })] }).conferir.length, 0);          // outro fornecedor
  assert.equal(montar({ pis: [p], notas: [nota({ codigo: 'COMPONENTE', data: '2030-02-01' })] }).conferir.length, 0); // longe da chegada
});

test('onde está: sem embarque, sem navio, sem rastreio, no mar, no porto e aéreo', () => {
  const onde = (e) => montar({ pis: [pi({ numero: 'P', embarque: e && navio(e) })] }).aReceber[0].onde;
  assert.equal(onde(null), 'Sem embarque');
  assert.equal(onde({}), 'Embarque 90º, sem navio');
  assert.equal(onde({ eta_informada: '2030-04-01' }), 'Embarque 90º, sem rastreio');
  assert.equal(onde({ eta_rastreio: '2030-04-01' }), 'No mar, 90º');
  assert.equal(onde({ eta_rastreio: '2030-03-10', chegou_em: '2030-03-10' }), 'No porto, 90º');
  assert.equal(onde({ tipo: 'aereo' }), 'Aéreo, 90º');
});

test('registro de teste fica fora das listas e é contado à parte', () => {
  const m = montar({ pis: [pi({ numero: 'T', teste: true })], lotes: [{ id: 'l', numero: 'COTV-9', status: 'rascunho', criado: '2030-03-01', itens: [], teste: true }] });
  assert.deepEqual([m.pendentes.length, m.aReceber.length, m.testes], [0, 0, 2]);
});

test('o mais urgente vem primeiro e o risco conta atrasadas e as que devem atrasar', () => {
  const m = montar({
    lotes: [{ id: 'a', numero: 'COTV-A', status: 'rascunho', criado: '2030-03-15', itens: [] }, { id: 'b', numero: 'COTV-B', status: 'rascunho', criado: '2030-03-01', itens: [] }],
    pis: [pi({ numero: 'OK' }), pi({ numero: 'RISCO', itens: [item('Z', 1)], embarque: navio({ eta_rastreio: '2030-06-01' }) })],
  });
  assert.deepEqual(m.pendentes.map((l) => l.titulo), ['COTV-B', 'COTV-A']);
  assert.deepEqual(m.aReceber.map((l) => l.titulo), ['RISCO', 'OK']);
  assert.equal(m.emRisco, 2);
});

test('busca acha por número, embarque, código e descrição sem acento', () => {
  const l = montar({ pis: [pi({ numero: 'PI-55', embarque: navio({ eta_rastreio: '2030-04-01' }) })] }).aReceber[0];
  ['pi-55', '90', 'a-1', 'peca', ''].forEach((b) => assert.equal(C.combina(l, b), true, b));
  assert.equal(C.combina(l, 'foguete'), false);
});

test('planilha: uma linha por compra e nenhuma célula vira fórmula', () => {
  const t = C.csv(montar({ pis: [pi({ numero: '=2+2' })] }));
  assert.match(t, /"Comprado, a receber";"'=2\+2";"1"/);
  assert.equal(t.split('\r\n').length, 2);
});
