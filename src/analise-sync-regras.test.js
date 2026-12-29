const test = require('node:test');
const assert = require('node:assert');
const C = require('./analise-bordero-calc.js');

// Dados inventados.
const carregar = () => import('../supabase/functions/sync-analise-omie/regras.mjs');

test('a função e a tela concordam sobre o que é sigiloso', async () => {
  const R = await carregar();
  for (const cat of ['2.03.78', '2.12.99', '2.17.98', '2.04.01', '1.01.01', '2.02.01']) assert.equal(R.sigiloso(cat), C.sigiloso(cat), cat);
});

test('extrato descarta as linhas de saldo e apaga o nome em pessoal', async () => {
  const R = await carregar();
  const linhas = R.lancamentos({ listaMovimentos: [
    { cDesCliente: 'SALDO', dDataLancamento: '02/03/2026' },
    { cNatureza: 'P', dDataLancamento: '02/03/2026', nValorDocumento: -10, cCodCategoria: '2.03.78', cDesCliente: 'Fulano', nCodCliente: 7, cDocumentoFiscal: '1' },
    { cNatureza: 'R', dDataLancamento: '02/03/2026', nValorDocumento: 10, cCodCategoria: '1.01.01', cDesCliente: 'A &amp; B', nCodCliente: 8 },
  ] });
  assert.equal(linhas.length, 2);
  assert.deepEqual([linhas[0].cliente, linhas[0].codigo_cliente, linhas[0].documento], [null, null, null]);
  assert.deepEqual([linhas[1].cliente, linhas[1].data], ['A & B', '2026-03-02']);
});

test('nota junta CFOPs e marca cancelada', async () => {
  const R = await carregar();
  const n = R.nota({ compl: { nIdNF: 1 }, ide: { dEmi: '02/03/2026', tpNF: '1', dCan: '03/03/2026' }, det: [{ prod: { CFOP: '5.102', nCMCTotal: 4 } }, { prod: { CFOP: '5.102', nCMCTotal: 6 } }], total: { ICMSTot: { vNF: 20 } } });
  assert.deepEqual([n.cfops, n.cmc, n.valor, n.cancelada], [['5.102'], 10, 20, true]);
});

test('o período é cortado por trimestre', async () => {
  const R = await carregar();
  assert.deepEqual(R.trimestres('2026-02-15', '2026-04-10'), [{ de: '2026-02-15', ate: '2026-03-31' }, { de: '2026-04-01', ate: '2026-04-10' }]);
});

test('conta de adiantamento e devolução não entra no caixa', async () => {
  const R = await carregar();
  assert.equal(R.entraCaixa({ tipo: 'AD', descricao: 'Adiantamento de Cliente' }), false);
  assert.equal(R.entraCaixa({ tipo: 'CX', descricao: 'Devoluções de Clientes' }), false);
  assert.equal(R.entraCaixa({ tipo: 'CR', descricao: 'Cartão' }), true);
});
