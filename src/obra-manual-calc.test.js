'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global.window || {};
require('./obra-manual-calc.js');
const C = window.ObraManualCalc;

const FLOW = ['Dossier criado', 'Contrato assinado', 'Instalação'];
const base = () => ({
  clienteId: 'abc', obra: 'Aeroporto', cidade: 'Curitiba', uf: 'PR', status: 'Instalação', tipoEquip: 'elevador',
  numeroCotacao: '', equipamentos: [{ serie: '500.0394', descricao: 'Elevador 600 kg', codigoOmie: '', proposta: '', instaladorId: '' }],
});

test('validar: formulário completo não tem erro', () => {
  assert.deepEqual(C.validar(base(), FLOW), []);
});

test('validar: cliente do cadastro, obra, cidade e UF são obrigatórios', () => {
  const f = base(); f.clienteId = ''; f.obra = ' '; f.cidade = ''; f.uf = 'P';
  const erros = C.validar(f, FLOW).join(' | ');
  assert.match(erros, /cliente/i);
  assert.match(erros, /nome da obra/i);
  assert.match(erros, /cidade/i);
  assert.match(erros, /UF/);
});

test('validar: status fora da sequência, tipo inválido e zero equipamento são recusados', () => {
  const f = base(); f.status = 'Inventado'; f.tipoEquip = 'foguete'; f.equipamentos = [];
  const erros = C.validar(f, FLOW).join(' | ');
  assert.match(erros, /status/i);
  assert.match(erros, /tipo de equipamento/i);
  assert.match(erros, /ao menos um equipamento/i);
});

test('validar: equipamento sem descrição e série repetida no mesmo formulário', () => {
  const f = base();
  f.equipamentos = [
    { serie: '500.0394', descricao: 'A' }, { serie: '500.0394', descricao: '' },
  ];
  const erros = C.validar(f, FLOW).join(' | ');
  assert.match(erros, /Equipamento 2.*descrição/i);
  assert.match(erros, /500\.0394.*repetid/i);
});

test('validar: Nº da cotação só aceita inteiro positivo; vazio é permitido', () => {
  const f = base(); f.numeroCotacao = '12a';
  assert.match(C.validar(f, FLOW).join(' '), /cotação/i);
  f.numeroCotacao = '0';
  assert.match(C.validar(f, FLOW).join(' '), /cotação/i);
  f.numeroCotacao = '955';
  assert.deepEqual(C.validar(f, FLOW), []);
  f.numeroCotacao = '';
  assert.deepEqual(C.validar(f, FLOW), []);
});

test('normalizarSerie: tira espaços e devolve null para vazio (a coluna aceita nulo)', () => {
  assert.equal(C.normalizarSerie(' 500.0394 '), '500.0394');
  assert.equal(C.normalizarSerie('300. 0403'), '300.0403');
  assert.equal(C.normalizarSerie('   '), null);
  assert.equal(C.normalizarSerie(undefined), null);
});

test('observacaoEquipamento: código Omie e proposta só aparecem quando informados', () => {
  const hoje = new Date('2026-12-21T12:00:00');
  const a = C.observacaoEquipamento({ codigoOmie: 'VP-P-600-03-5900', proposta: '24888', observacao: 'no navio' }, hoje);
  assert.match(a, /Código Omie: VP-P-600-03-5900\./);
  assert.match(a, /Proposta 24888\./);
  assert.match(a, /no navio/);
  assert.match(a, /cadastrada manualmente em 21\/12\/2026/);
  const b = C.observacaoEquipamento({}, hoje);
  assert.doesNotMatch(b, /Código Omie/);
  assert.doesNotMatch(b, /Proposta/);
});

test('chaveEndereco: ignora acento, caixa e pontuação', () => {
  assert.equal(
    C.chaveEndereco('Praça Nereu Ramos', '364', 'Criciúma'),
    C.chaveEndereco('PRACA NEREU RAMOS,', ' 364 ', 'CRICIUMA'),
  );
  assert.equal(C.chaveEndereco('', '', ''), '');
});

test('avisosDuplicidade: série existente e mesmo cliente + endereço geram avisos', () => {
  const avisos = C.avisosDuplicidade({
    seriesExistentes: [{ numero_serie: '500.0394', dossier_id: 'DOS-M065' }],
    obrasDoCliente: [{ id: 'DOS-M062', codigo_obra: 'VPNI-OB0019', endereco_logradouro: 'Rodovia Índio Tibiriçá', endereco_numero: '3860', city: 'Guararema' }],
    endereco: { logradouro: 'RODOVIA INDIO TIBIRICA', numero: '3860', cidade: 'Guararema' },
  });
  assert.equal(avisos.length, 2);
  assert.match(avisos[0], /500\.0394.*DOS-M065/);
  assert.match(avisos[1], /VPNI-OB0019/);
});

test('avisosDuplicidade: sem endereço informado não compara endereço', () => {
  const avisos = C.avisosDuplicidade({
    seriesExistentes: [],
    obrasDoCliente: [{ id: 'X', endereco_logradouro: '', endereco_numero: '', city: '' }],
    endereco: { logradouro: '', numero: '', cidade: '' },
  });
  assert.deepEqual(avisos, []);
});

test('avisoCotacao: só existe quando há Nº de cotação', () => {
  assert.equal(C.avisoCotacao(''), null);
  assert.match(C.avisoCotacao('955'), /gatilhos.*avais/i);
});
