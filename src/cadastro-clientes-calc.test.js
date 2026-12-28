'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('./cadastro-clientes-calc');

const cli = (id, extra) => ({ id, razao_social: id, codigo_cliente_omie: null, ...extra });
const venda = (cod, valor, data, extra) => ({ codigo_cliente: cod, valor_total: valor, data_venda: data, ...extra });

test('soma as vendas do cliente pelo código do Omie, sem canceladas nem devolvidas', () => {
  const r = C.montar([cli('a', { codigo_cliente_omie: 10 })], {
    vendas: [venda(10, 100, '2025-03-01'), venda(10, 50, '2026-04-02'), venda(10, 999, '2026-05-01', { cancelado: true }), venda(10, 7, '2026-06-01', { devolvido: true })],
  }, '2026-12-28');
  assert.deepEqual([r.linhas[0].total, r.linhas[0].pedidos, r.linhas[0].ultima], [150, 2, '2026-04-02']);
  assert.deepEqual([r.resumo.totalCadastro, r.resumo.anoTotal, r.resumo.compradores], [150, 50, 1]);
});

test('quem comprou e não está no cadastro aparece em "fora", do maior para o menor', () => {
  const r = C.montar([cli('a', { codigo_cliente_omie: 10 })], {
    vendas: [venda(20, 5, '2026-01-01'), venda(30, 9, '2026-01-01'), venda(10, 1, '2026-01-01')],
    compradores: [{ codigo: 30, nome: 'Metrô', uf: 'SP' }],
  }, '2026-12-28');
  assert.deepEqual(r.fora.map((f) => f.nome), ['Metrô', 'Cliente Omie 20']);
  assert.equal(r.resumo.totalFora, 14);
});

test('negócio aberto conta só lead não excluído, não convertido e não perdido', () => {
  const r = C.montar([cli('a')], {
    leads: [{ cliente_id: 'a', status: 'Em qualificação' }, { cliente_id: 'a', status: 'Convertido' }, { cliente_id: 'a', status: 'Perdido' }, { cliente_id: 'a', status: 'Novo', excluido_em: 'x' }],
    formularios: [{ cliente_id: 'a', numero_cotacao: 955 }, { cliente_id: 'a', numero_cotacao: 955 }],
    dossies: [{ cliente_id: 'a' }],
  }, '2026-12-28');
  assert.deepEqual([r.linhas[0].leads, r.linhas[0].cotacoes, r.linhas[0].obras], [1, [955], 1]);
});

test('filtros e ordem: negócio aberto primeiro, depois quem mais comprou', () => {
  const r = C.montar([
    cli('pequeno', { codigo_cliente_omie: 1, telefone: '11' }), cli('grande', { codigo_cliente_omie: 2, cnpj: '1' }), cli('aberto', {}),
  ], { vendas: [venda(1, 10, '2026-01-01'), venda(2, 90, '2026-01-01')], leads: [{ cliente_id: 'aberto', status: 'Novo' }] }, '2026-12-28');
  assert.deepEqual(C.ordenar(r.linhas, 'negocio').map((l) => l.cliente.id), ['aberto', 'grande', 'pequeno']);
  assert.deepEqual(C.filtrar(r.linhas, 'compraram').map((l) => l.cliente.id), ['pequeno', 'grande']);
  assert.deepEqual(C.filtrar(r.linhas, 'sem-contato').map((l) => l.cliente.id), ['grande', 'aberto']);
  assert.deepEqual(C.filtrar(r.linhas, 'sem-documento').map((l) => l.cliente.id), ['pequeno', 'aberto']);
});

test('só é cliente quem tem código do Omie, lead convertido ou proposta aprovada', () => {
  const lista = [cli('omie', { codigo_cliente_omie: 1 }), cli('convertido'), cli('aprovada'), cli('so-lead'), cli('solto')];
  const r = C.soClientes(lista, {
    leads: [{ cliente_id: 'convertido', status: 'Convertido' }, { cliente_id: 'so-lead', status: 'Em qualificação' }],
    formularios: [{ cliente_id: 'aprovada', numero_cotacao: 9 }, { cliente_id: 'so-lead', numero_cotacao: 8 }],
    propostas: [{ numero_cotacao: 9, status: 'aprovada' }, { numero_cotacao: 8, status: 'rascunho' }],
  });
  assert.deepEqual(r.map((c) => c.id), ['omie', 'convertido', 'aprovada']);
});
