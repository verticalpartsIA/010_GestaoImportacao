const test = require('node:test');
const assert = require('node:assert');
const C = require('./crm-leads-trilha-calc.js');

const HOJE = '2026-12-28';
const lead = (x) => ({ id: 'LD-1', status: 'Em qualificação', date: '2026-10-01', cliente_id: null, value: null, ...x });
const vazio = () => ({ formularios: [], cotacoes: [], precificacoes: [], propostas: [], contratos: [] });
const form = (x) => ({ id: 'F1', lead_id: 'LD-1', cliente_id: null, numero_cotacao: 990, created_at: '2026-10-02T10:00:00Z', ...x });
const proposta = (x) => ({ id: 'P1', numero_cotacao: 990, status: 'rascunho', valor_total: 100, criado_em: '2026-10-10T10:00:00Z', ...x });
const um = (l, d, todos) => C.montar([l], d, HOJE, todos)[0];

test('lead sem nada pede contato e conta os dias parado', () => {
  const t = um(lead(), vazio());
  assert.equal(t.grupo, 'contato');
  assert.equal(t.feitos, 1);
  assert.equal(t.diasParado, 88);
  assert.equal(t.valor, null);
});

test('fornecedor respondeu sem precificação finalizada: falta precificar', () => {
  const d = vazio();
  d.formularios = [form()];
  d.cotacoes = [{ formulario_elevador_id: 'F1', status: 'respondido', responded_at: '2026-10-05' }];
  d.precificacoes = [{ id: 'PZ1', numero_cotacao: 990, status: 'rascunho' }];
  const t = um(lead(), d);
  assert.equal(t.grupo, 'preco');
  assert.equal(t.precificacaoId, 'PZ1');
});

test('proposta em rascunho: falta enviar, e o valor vem dela', () => {
  const d = vazio();
  d.formularios = [form()];
  d.propostas = [proposta()];
  const t = um(lead({ value: 7 }), d);
  assert.equal(t.grupo, 'enviar');
  assert.equal(t.feitos, 5);
  assert.equal(t.valor, 100);
});

test('proposta enviada espera resposta; aprovada espera contrato', () => {
  const d = vazio();
  d.formularios = [form()];
  d.propostas = [proposta({ status: 'enviada' })];
  assert.equal(um(lead(), d).grupo, 'resposta');
  d.propostas = [proposta({ status: 'aprovada', signed_at: '2026-10-11' })];
  assert.equal(um(lead(), d).grupo, 'contrato');
});

test('contrato assinado fecha o lead mesmo com o status antigo, e aponta a divergência', () => {
  const d = vazio();
  d.formularios = [form()];
  d.propostas = [proposta({ status: 'aprovada' })];
  d.contratos = [{ proposta_id: 'P1', status: 'assinado', valor_total_num: 120 }];
  const t = um(lead(), d);
  assert.equal(t.grupo, 'fechado');
  assert.equal(t.valor, 120);
  assert.equal(t.divergeStatus, true);
  assert.equal(t.diasParado, null);
});

test('só proposta cancelada: revisar', () => {
  const d = vazio();
  d.formularios = [form()];
  d.propostas = [proposta({ status: 'cancelada' })];
  assert.equal(um(lead(), d).grupo, 'revisar');
});

test('entre duas versões vale a mais adiantada; empate, a mais nova', () => {
  const d = vazio();
  d.formularios = [form()];
  d.propostas = [proposta(), proposta({ id: 'P2', valor_total: 200, criado_em: '2026-10-20' })];
  assert.equal(um(lead(), d).valor, 200);
  assert.equal(um(lead(), d).versoes, 2);
  d.propostas[0].status = 'enviada';
  assert.equal(um(lead(), d).valor, 100);
});

test('formulário sem lead entra pelo cliente; com dois leads no cliente, não escolhe', () => {
  const d = vazio();
  d.formularios = [form({ lead_id: null, cliente_id: 'C1' })];
  const a = lead({ cliente_id: 'C1' });
  assert.equal(um(a, d).viaCliente, true);
  const t = um(a, d, [a, lead({ id: 'LD-2', cliente_id: 'C1' })]);
  assert.equal(t.ambiguo, true);
  assert.equal(t.grupo, 'contato');
});

test('a fila segue a ordem dos grupos', () => {
  const d = vazio();
  d.formularios = [form({ lead_id: 'LD-2' })];
  d.propostas = [proposta()];
  const fila = C.montar([lead(), lead({ id: 'LD-2' })], d, HOJE);
  assert.deepEqual(fila.map((t) => t.grupo), ['enviar', 'contato']);
});

test('acha o vendedor pelo e-mail ou pelo nome inteiro, nunca pela metade', () => {
  const lista = [{ nome: 'Rafael Nunes', email: 'rafael.nunes@x.com' }, { nome: 'Paulo T', email: 'paulo@x.com' }];
  assert.equal(C.acharVendedor(lista, { owner: 'PAulo T ' }).email, 'paulo@x.com');
  assert.equal(C.acharVendedor(lista, { owner: 'outro', owner_email: 'rafael.nunes@x.com' }).nome, 'Rafael Nunes');
  assert.equal(C.acharVendedor(lista, { owner: 'Rafael' }), null);
  assert.equal(C.acharVendedor(lista, { owner: '' }), null);
});

test('valor do lead: gestão sempre; vendedor só no próprio', () => {
  const l = { owner_email: 'ana@x.com' };
  assert.equal(C.podeVerValor('gestao', {}, 'z@x.com'), true);
  assert.equal(C.podeVerValor('vendedor', l, 'Ana@x.com'), true);
  assert.equal(C.podeVerValor('vendedor', l, 'bia@x.com'), false);
  assert.equal(C.podeVerValor(null, {}, ''), false);
});
