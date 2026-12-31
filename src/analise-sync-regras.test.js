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
  const n = R.nota({ compl: { nIdNF: 1 }, ide: { dEmi: '02/03/2026', tpNF: '1', dCan: '03/03/2026' }, det: [{ prod: { CFOP: '5.102', nCMCUnitario: 2, qCom: 2, nCMCTotal: 999, vTotItem: 12 } }, { prod: { CFOP: '5.102', nCMCUnitario: 0, qCom: 1, vTotItem: 8 } }], total: { ICMSTot: { vNF: 20 } } });
  assert.deepEqual([n.cfops, n.cmc, n.valor, n.cancelada], [['5.102'], 4, 20, true]);
  assert.deepEqual([n.por_cfop[0].total, n.por_cfop[0].sem_custo], [20, 8]);
});

test('nota guarda CBS e IBS por CFOP (campos da reforma tributária)', async () => {
  const R = await carregar();
  const n = R.nota({ compl: { nIdNF: 2 }, ide: { dEmi: '10/03/2026', tpNF: '1' }, det: [{ prod: { CFOP: '6.102', vTotItem: 1000, vCbs: 9, vIBS: 1 } }, { prod: { CFOP: '6.102', vTotItem: 500, vCbs: 4.5, vIBS: 0.5 } }, { prod: { CFOP: '6.108', vTotItem: 10 } }], total: { ICMSTot: { vNF: 1510 } } });
  assert.deepEqual([n.por_cfop[0].cbs, n.por_cfop[0].ibs, n.por_cfop[1].cbs, n.por_cfop[1].ibs], [13.5, 1.5, 0, 0]);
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

test('título vira uma linha por categoria, sem nome, e o cancelado some', async () => {
  const R = await carregar();
  const t = { codigo_lancamento_omie: 5, data_emissao: '02/03/2026', valor_documento: 100, nome: 'Fulano', categorias: [{ codigo_categoria: '2.04.01', valor: 60 }, { codigo_categoria: '2.10.99', valor: 40 }] };
  assert.deepEqual(R.titulo(t, 'P').map((x) => [x.categoria, x.valor, x.emissao]), [['2.04.01', 60, '2026-03-02'], ['2.10.99', 40, '2026-03-02']]);
  assert.equal(JSON.stringify(R.titulo(t, 'P')).includes('Fulano'), false);
  assert.deepEqual(R.titulo({ ...t, status_titulo: 'CANCELADO' }, 'P'), []);
});
