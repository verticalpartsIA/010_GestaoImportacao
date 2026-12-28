'use strict';
/* Regras da função sync-clientes-omie: lidas do próprio index.ts (bloco BEGIN/END REGRAS), sem cópia. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const fonte = fs.readFileSync(path.join(__dirname, '../supabase/functions/sync-clientes-omie/index.ts'), 'utf8');
const bloco = fonte.split('// BEGIN REGRAS')[1].split('// END REGRAS')[0];
const { montarCliente, decidir, docValido } = new Function(bloco + '\nreturn { montarCliente, decidir, docValido };')();

const omie = (cod, doc, extra) => ({ codigo_cliente_omie: cod, cnpj_cpf: doc, razao_social: 'A &amp; B &apos;X&apos;', inativo: 'N', tags: [], cidade: 'OLINDA (PE)', estado: 'PE', telefone1_ddd: '81', telefone1_numero: '3543-0473', ...extra });

test('monta o cliente sem entidades HTML, sem a UF na cidade e com o documento só em dígitos', () => {
  const { cliente } = montarCliente(omie(1, '35.625.680/0001-13'));
  assert.deepEqual([cliente.razao_social, cliente.cidade, cliente.cnpj, cliente.cpf, cliente.telefone], ["A & B 'X'", 'OLINDA', '35625680000113', null, '(81) 3543-0473']);
});

test('fica de fora: inativo, fornecedor, funcionário e documento inválido', () => {
  assert.equal(montarCliente(omie(1, '35625680000113', { inativo: 'S' })).motivo, 'inativo');
  assert.equal(montarCliente(omie(1, '35625680000113', { tags: [{ tag: 'Fornecedor' }] })).motivo, 'fornecedor ou funcionário');
  assert.equal(montarCliente(omie(1, '35625680000113', { tags: [{ tag: 'Funcionário' }] })).motivo, 'fornecedor ou funcionário');
  assert.equal(montarCliente(omie(1, '35625680000100')).motivo, 'sem CNPJ/CPF válido');
  assert.equal(montarCliente(omie(1, '')).motivo, 'sem CNPJ/CPF válido');
  assert.equal(docValido('11111111111'), false);
});

test('não repete código nem CNPJ; CNPJ sem código só recebe o código', () => {
  const cadastro = [
    { id: 'a', tipo_pessoa: 'PJ', cnpj: '35625680000113', codigo_cliente_omie: null },
    { id: 'b', tipo_pessoa: 'PJ', cnpj: '08024416000151', codigo_cliente_omie: 5 },
  ];
  const r = decidir([omie(1, '35625680000113'), omie(2, '08024416000151'), omie(5, '67764026000187'), omie(7, '67764026000187'), omie(8, '67764026000187')], cadastro);
  assert.deepEqual(r.ligar, [{ id: 'a', codigo_cliente_omie: 1 }]);
  assert.deepEqual(r.criar.map((c) => c.codigo_cliente_omie), [7]);
  assert.deepEqual(r.pulados, { 'CNPJ já cadastrado com outro código': 1, 'já cadastrado': 1, 'CNPJ repetido no Omie': 1 });
});
