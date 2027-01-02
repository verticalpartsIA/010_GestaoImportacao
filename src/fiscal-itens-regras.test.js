const test = require('node:test');
const assert = require('node:assert');

// Dados inventados. Regras das Edge Functions sync-fiscal-itens e sync-fiscal-classificacoes.
const itensRegras = () => import('../supabase/functions/sync-fiscal-itens/regras.mjs');
const classRegras = () => import('../supabase/functions/sync-fiscal-classificacoes/regras.mjs');

test('nota emitida do Omie vira um registro por item, com os mesmos campos da Análise', async () => {
  const R = await itensRegras();
  const nota = { compl: { nIdNF: 77, cChaveNFe: '3527 0100 0000' }, ide: { nNF: '5', dEmi: '03/02/2027', tpNF: '1', finNFe: '1' },
    det: [{ prod: { cProd: 'P1', xProd: 'Peca', NCM: '8431.31.00', CFOP: '5102', vTotItem: '100,50', vICMS: 12, vPIS: 0.65, vCOFINS: 3, vCbs: 8.7, vIBS: 0.1, cClassTrib: '000001' } },
          { prod: { cProd: 'P2', CFOP: '5.405', vProd: 10 }, imposto: { IBSCBS: { CST: '000' } } }] };
  const [a, b] = R.itensEmitida(nota);
  assert.deepEqual([a.origem, a.nota_ref, a.item, a.chave, a.data, a.ncm, a.cfop, a.valor, a.cbs, a.ibs, a.cclasstrib],
    ['emitida', '77', 1, '352701000000', '2027-02-03', '84313100', '5.102', 100.5, 8.7, 0.1, '000001']);
  assert.deepEqual([b.item, b.cfop, b.valor, b.cst_ibscbs], [2, '5.405', 10, '000']);
  assert.equal(a.bruto, nota.det[0]);
  assert.deepEqual(R.itensEmitida({ compl: {}, ide: { dEmi: '01/01/2027' }, det: [{ prod: {} }] }), []);
});

test('recebimento de NF-e: grupos por imposto, como vieram na primeira leitura', async () => {
  const R = await itensRegras();
  const r = { cabec: { nIdReceb: 123, cChaveNFe: '1'.repeat(44), cNumeroNFe: '900', dEmissaoNFe: '10/01/2027', cCNPJ_CPF: '00.000.000/0001-00' },
    itensRecebimento: [{
      itensCabec: { nSequencia: 1, cCodigoProduto: 'P1', cNCM: '84313100', cCFOP: '6102', vTotalItem: 200 },
      itensICMS: { cSitTrib: '00', nValor: 24 }, itensICMSST: { nValorST: 3 },
      itensPIS: { cSitTribPIS: '01', nValPIS: 1.3 }, itensCOFINS: { nValCOFINS: 6 },
      itensCBS: { nValCbs: 17.4 }, itensIBS: { nValIbs: 0.2 }, itensCbsIbs: { cCstIbsCbs: '000', cClassTrib: '000001' },
    }] };
  const [i] = R.itensRecebimento(r);
  assert.deepEqual([i.origem, i.nota_ref, i.chave.length, i.data, i.emitente, i.cfop, i.valor, i.icms, i.icms_st, i.pis, i.cofins, i.cbs, i.ibs, i.cst_icms, i.cst_pis, i.cst_ibscbs, i.cclasstrib, i.tipo_nf],
    ['recebida', '123', 44, '2027-01-10', '00000000000100', '6.102', 200, 24, 3, 1.3, 6, 17.4, 0.2, '00', '01', '000', '000001', '0']);
});

test('tabela da Receita: aceita lista direta ou embrulhada e descarta linha sem código', async () => {
  const R = await classRegras();
  const a = R.classificacoes([{ cst: '000', cClassTrib: '000001', descricao: 'Tributação integral', dataInicioVigencia: '2026-01-01' }, { descricao: 'sem código' }]);
  assert.deepEqual(a.map((x) => [x.cst, x.cclasstrib, x.vigencia_inicio]), [['000', '000001', '2026-01-01']]);
  const b = R.classificacoes({ classificacoes: [{ codigo: '200003', pRedIBS: '60', pRedCBS: 60 }] }, '200');
  assert.deepEqual(b.map((x) => [x.cst, x.cclasstrib, x.p_red_ibs, x.p_red_cbs]), [['200', '200003', 60, 60]]);
});

test('tabela da Receita no formato conferido: lista geral sem CST e lista de situações', async () => {
  const R = await classRegras();
  const geral = R.classificacoes([{ codigo: '200003', descricao: 'Exemplo', percentualReducaoCbs: 60.0, percentualReducaoIbsUf: 60.0, tipoAliquota: 'Reduzida' }]);
  assert.deepEqual(geral.map((x) => [x.cst, x.cclasstrib, x.p_red_cbs, x.p_red_ibs]), [['200', '200003', 60, 60]]);
  const sit = R.classificacoes([{ id: 1, codigo: '000', descricao: 'Tributação integral', classificacoesTributarias: [{ codigo: '000001', descricao: 'A' }, { codigo: '000002', descricao: 'B' }] }]);
  assert.deepEqual(sit.map((x) => [x.cst, x.cclasstrib]), [['000', '000001'], ['000', '000002']]);
});
