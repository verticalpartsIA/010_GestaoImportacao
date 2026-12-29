const test = require('node:test');
const assert = require('node:assert');
const M = require('./analise-metas-calc.js');

// Dados inventados. Vendedores 1 (veterano), 2 (novo); cliente 9 é do grupo.
const v = (vendedor_codigo, data_venda, valor_total, extra = {}) => ({ vendedor_codigo, data_venda, valor_total, etapa: '70', codigo_cliente: 1, ...extra });
const vendedores = new Map([[1, 'Vendedor Um'], [2, 'Vendedor Dois']]);
const clientes = new Map([[1, 'Cliente Inventado'], [9, 'ESCAMAX - Filial Teste']]);
const vendas = [
  v(1, '2025-01-10', 100), v(1, '2026-01-10', 600), v(1, '2026-12-10', 600),
  v(2, '2026-10-05', 300), v(1, '2026-11-01', 999, { cancelado: true }), v(1, '2026-11-02', 500, { codigo_cliente: 9 }),
  v(null, '2026-11-03', 100),
];

test('ranking soma só venda válida e mostra a venda ao grupo', () => {
  const r = M.ranking(vendas, 2026, vendedores, clientes);
  assert.equal(r.total, 2100);
  assert.deepEqual(r.linhas.map((l) => [l.nome, l.total, l.grupo]), [['Vendedor Um', 1700, 500], ['Vendedor Dois', 300, 0], ['Sem vendedor', 100, 0]]);
});

test('sazonalidade sugerida fica entre o histórico e o mês igual, e soma 100%', () => {
  const s = M.sazonalidade(vendas, [2025, 2026]);
  assert.ok(Math.abs(s.sugerido.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.ok(s.sugerido[0] > 1 / 12);
});

test('simulação: grupo e sem vendedor ficam fora; novo entra pela rampa', () => {
  const r = M.simular({ vendas, propostas: [], vendedores, clientes, base: 2026, premissas: { ...M.PADRAO, benchmark: 100 } });
  assert.equal(r.realizado, 1500);
  assert.equal(r.meta, 1650);
  const [um, dois] = [1, 2].map((c) => r.linhas.find((l) => l.codigo === c));
  assert.equal(um.historico, 1320); // 1.200 nos 12 meses ativos, mais 10%
  // Vendedor 2: 3 meses de casa no fim do ano; meses 4 a 6 a 50%, 7 a 9 a 75%, 10 em diante a 100%.
  assert.equal(dois.historico, 100 * (3 * 0.5 + 3 * 0.75 + 6));
  assert.equal(um.igual, 825);
});

test('veterano que passou meses sem vender não tem a média inflada', () => {
  const r = M.simular({ vendas: [v(1, '2025-01-10', 100), v(1, '2026-12-10', 100)], propostas: [], vendedores, clientes, base: 2026, premissas: { ...M.PADRAO, benchmark: 0 } });
  assert.equal(r.linhas[0].historico, 110);
  assert.equal(r.linhas[0].mista, r.meta);
});

test('proposta encerrada no HUB ou convertida não conta como aberta', () => {
  const PC = require('./crm-propostas-calc.js');
  const linha = (codigo_pedido, extra = {}) => ({ codigo_pedido, numero_pedido: String(codigo_pedido), data_emissao: '2026-05-01', vendedor_codigo: 1, codigo_cliente: 1, valor_total: 10, cancelado: false, convertida: false, ...extra });
  const abertas = M.propostasAbertas([linha(1), linha(2), linha(3, { convertida: true })], [{ chave_proposta: '2', status_tratativa: 'perdida' }], PC);
  assert.deepEqual(abertas.map((o) => String(o.numero_pedido)), ['1']);
});
