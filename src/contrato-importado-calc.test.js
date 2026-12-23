'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./enderecos-api.js');
require('./contrato-importado-calc.js');
const C = window.ContratoImportadoCalc;

const pdf = { name: 'contrato.pdf', type: 'application/pdf', size: 1000 };
function formOk(extra) {
  return Object.assign({
    arquivoContrato: pdf, numeroOriginal: '12/2026', dataAssinatura: '2026-12-01', meio: 'd4sign',
    comprador: { tipoPessoa: 'PJ', nome: 'Empresa Exemplo Ltda', documento: '11.222.333/0001-81', endereco: 'Rua A, 1' },
    representante: { nome: 'Fulano' },
    equipamentos: [{ tipo: 'elevador', quantidade: '2', descricao: 'Elevador de passageiros' }],
    obraEndereco: 'Rua B, 2', valorTotal: '100.000,00',
    parcelas: [{ quando: 'assinatura', valor: '30.000,00' }, { quando: '2027-03-01', valor: '70000' }],
    desenhoModo: 'sem_desenho', situacao: { sinalPago: 'nao', equipamentoComprado: 'nao' },
  }, extra || {});
}
const validar = (f) => C.validar(f, { hoje: '2026-12-23' });

test('formulário completo não tem erro', () => {
  assert.deepEqual(validar(formOk()), { erros: [], avisos: [] });
});

test('valor em formato brasileiro e americano', () => {
  assert.equal(C.paraNumero('1.234,56'), 1234.56);
  assert.equal(C.paraNumero('1234.56'), 1234.56);
  assert.equal(C.paraNumero('1.234'), 1234);
  assert.equal(C.paraNumero(''), null);
});

test('parcelas que não fecham exigem justificativa e viram aviso', () => {
  const parcelas = [{ quando: 'assinatura', valor: '30000' }];
  assert.match(validar(formOk({ parcelas })).erros[0], /difere do valor total/);
  const r = validar(formOk({ parcelas, justificativaParcelas: 'saldo negociado à parte' }));
  assert.equal(r.erros.length, 0);
  assert.equal(r.avisos.length, 1);
});

test('CNPJ inválido e data no futuro são recusados', () => {
  const f = formOk({ dataAssinatura: '2027-01-02' });
  f.comprador.documento = '11.111.111/1111-11';
  assert.equal(validar(f).erros.length, 2);
});

test('cada modo de desenho pede o seu dado', () => {
  assert.equal(validar(formOk({ desenhoModo: 'mesmo_pdf' })).erros.length, 1);
  assert.equal(validar(formOk({ desenhoModo: 'separado' })).erros.length, 1);
  assert.equal(validar(formOk({ desenhoModo: 'cadastrado', desenhoIds: [] })).erros.length, 1);
  assert.equal(validar(formOk({ desenhoModo: 'cadastrado', desenhoIds: ['x'] })).erros.length, 0);
});

test('divergência com a proposta é registrada sem travar', () => {
  const d = C.divergencias(formOk(), { valor_total: 90000, data_json: { cliente: { nome: 'Empresa Exemplo Ltda', cnpj: '11222333000181' } } });
  assert.deepEqual(d, [{ campo: 'Valor total', proposta: 90000, contrato: 100000 }]);
});

test('sugere primeiro a proposta com o mesmo CNPJ', () => {
  const porValor = { id: 'a', valor_total: 100000, data_json: { cliente: { nome: 'Outra' } } };
  const porDoc = { id: 'b', valor_total: 1, data_json: { cliente: { nome: 'Outra', cnpj: '11.222.333/0001-81' } } };
  const nada = { id: 'c', valor_total: 2, data_json: {} };
  assert.deepEqual(C.sugerirPropostas(formOk(), [porValor, nada, porDoc]).map((p) => p.id), ['b', 'a']);
});

require('./aval-engenharia-store.js');
const resumir = window.AvalEngenhariaStore.resumir;
const imp = (extra) => Object.assign({ id: 'i1', numero_cotacao: 1090, desenho_modo: 'mesmo_pdf', desenho_ids: [] }, extra);

test('desenho assinado fora só vale com o aval da Engenharia', () => {
  assert.equal(resumir([], [], [imp()])['1090'].estado, 'aguardando_aval');
  assert.equal(resumir([], [], [imp({ eng_aval_em: '2026-12-23' })])['1090'].estado, 'ok');
  assert.equal(resumir([], [], [imp({ eng_divergencia: 'cota errada' })])['1090'].estado, 'divergencia');
});

test('projeto mais novo, fora do contrato importado, ainda pede a assinatura do cliente', () => {
  const novo = { id: 'd2', numero_cotacao: 1090, referencia: 'Rev. 1' };
  const r = resumir([novo], [], [imp({ eng_aval_em: '2026-12-23' })])['1090'];
  assert.equal(r.estado, 'aguardando');
});

test('contrato sem desenho assinado segue a regra normal', () => {
  assert.equal(resumir([], [], [imp({ desenho_modo: 'sem_desenho' })])['1090'], undefined);
});
