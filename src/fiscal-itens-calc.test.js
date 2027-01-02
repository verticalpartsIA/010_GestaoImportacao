const test = require('node:test');
const assert = require('node:assert');
const C = require('./fiscal-itens-calc.js');

// Dados inventados (chave, CNPJ, códigos e valores não são de nota real).
const CHAVE = '35270100000000000100550010000000011000000010';
const xml = `<?xml version="1.0"?><nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe${CHAVE}" versao="4.00">
<ide><nNF>1</nNF><dhEmi>2027-01-05T10:00:00-03:00</dhEmi><tpNF>1</tpNF><finNFe>1</finNFe></ide>
<emit><CNPJ>00.000.000/0001-00</CNPJ><xNome>Fornecedor Exemplo &amp; Cia</xNome></emit>
<det nItem="1"><prod><cProd>PECA-1</cProd><xProd>Peca de teste</xProd><NCM>84313100</NCM><CFOP>6102</CFOP><vProd>1000.00</vProd></prod>
<imposto><ICMS><ICMS00><orig>0</orig><CST>00</CST><vICMS>120.00</vICMS></ICMS00></ICMS>
<PIS><PISAliq><CST>01</CST><vPIS>6.50</vPIS></PISAliq></PIS><COFINS><COFINSAliq><CST>01</CST><vCOFINS>30.00</vCOFINS></COFINSAliq></COFINS>
<IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib><gIBSCBS><vBC>880.00</vBC><gIBSUF><vIBSUF>0.44</vIBSUF></gIBSUF><vIBS>0.88</vIBS><gCBS><pCBS>8.70</pCBS><vCBS>76.56</vCBS></gCBS></gIBSCBS></IBSCBS></imposto></det>
<det nItem="2"><prod><cProd>PECA-2</cProd><xProd>Outra</xProd><NCM>87082999</NCM><CFOP>6102</CFOP><vProd>50.00</vProd></prod>
<imposto><ICMS><ICMS10><CST>10</CST><vICMS>6.00</vICMS><vICMSST>4.00</vICMSST></ICMS10></ICMS></imposto></det>
</infNFe></NFe><protNFe><infProt><chNFe>${CHAVE}</chNFe></infProt></protNFe></nfeProc>`;

test('lê a NF-e com o grupo IBSCBS, o ICMS-ST e sem confundir vIBS com vIBSUF', () => {
  const n = C.lerXml(xml);
  assert.equal(n.chave, CHAVE);
  assert.equal(n.data, '2027-01-05');
  assert.equal(n.emitente, '00000000000100');
  assert.equal(n.emitenteNome, 'Fornecedor Exemplo & Cia');
  assert.equal(n.itens.length, 2);
  const [a, b] = n.itens;
  assert.deepEqual([a.codigo, a.ncm, a.cfop, a.valor, a.icms, a.pis, a.cofins, a.cbs, a.ibs, a.cst_icms, a.cst_pis, a.cst_ibscbs, a.cclasstrib],
    ['PECA-1', '84313100', '6.102', 1000, 120, 6.5, 30, 76.56, 0.88, '00', '01', '000', '000001']);
  assert.deepEqual([b.item, b.icms, b.icms_st, b.cst_ibscbs, b.cclasstrib], [2, 6, 4, null, null]);
});

test('XML inválido dá erro legível', () => {
  assert.throws(() => C.lerXml('<html></html>'), /não parece uma NF-e/);
  assert.throws(() => C.lerXml('<infNFe Id="NFe123"><ide></ide></infNFe>'), /chave/);
});

test('alertas: 2027 sem CBS/IBS, sem cClassTrib, fora da tabela, NCM a conferir e CFOP trocado', () => {
  const tab = C.tabelaDe([{ cst: '000', cclasstrib: '000001' }]);
  const susp = (ncm) => (ncm.startsWith('8708') ? 'autopeça' : null);
  const ctx = { classificacoes: tab, ncmSuspeito: susp };
  const base = { data: '2027-02-01', tipo_nf: '1', cfop: '5.102', ncm: '84313100', cst_ibscbs: '000', cclasstrib: '000001', cbs: 8, ibs: 1 };
  assert.deepEqual(C.alertas(base, ctx), []);
  assert.deepEqual(C.alertas({ ...base, cst_ibscbs: null, cclasstrib: null, cbs: 0, ibs: 0 }, ctx), ['sem_ibscbs', 'sem_cclasstrib']);
  assert.deepEqual(C.alertas({ ...base, cclasstrib: '999999' }, ctx), ['cclasstrib_fora']);
  assert.deepEqual(C.alertas({ ...base, ncm: '87082999', cfop: '1.102' }, ctx), ['ncm_suspeito', 'cfop_incoerente']);
  // 2026 é ano de teste: nota sem o grupo não acusa; tabela não lida não acusa "fora da tabela".
  assert.deepEqual(C.alertas({ ...base, data: '2026-06-01', cst_ibscbs: null, cclasstrib: null, cbs: 0, ibs: 0 }, {}), []);
  assert.deepEqual(C.alertas({ ...base, cclasstrib: '999999' }, {}), []);
  assert.deepEqual(C.alertas({ ...base, cancelada: true, ncm: null }, ctx), []);
  // A listagem de notas emitidas do Omie não traz cClassTrib: não acusa "sem cClassTrib" nelas.
  assert.deepEqual(C.alertas({ ...base, origem: 'emitida', cst_ibscbs: null, cclasstrib: null }, ctx), []);
});

test('por peça: NCM do cadastro contra o das notas, vendas, compras e crédito', () => {
  const itens = [
    { origem: 'emitida', nota_ref: '1', item: 1, codigo: 'A', descricao: 'Peca A', ncm: '84313100', tipo_nf: '1', finalidade: '1', valor: 100, data: '2027-01-02', cst_ibscbs: '000', cclasstrib: '000001', cbs: 8.8, ibs: 0.1 },
    { origem: 'recebida', nota_ref: '9', item: 1, codigo: 'A', ncm: '84313900', tipo_nf: '0', valor: 60, cbs: 5, ibs: 1, data: '2027-01-03', cst_ibscbs: '000', cclasstrib: '000001' },
    { origem: 'xml', nota_ref: 'x', item: 1, codigo: 'A', ncm: '84313100', tipo_nf: '1', valor: 40, cbs: 3, ibs: 0.5, data: '2027-01-04', cst_ibscbs: '000', cclasstrib: '000001' },
    { origem: 'emitida', nota_ref: '2', item: 1, codigo: 'A', tipo_nf: '1', finalidade: '1', valor: 999, data: '2027-01-05', cancelada: true },
  ];
  const [p] = C.porProduto(itens, [{ codigo: 'A', descricao: 'Peca A cadastro', ncm: '8431.31.00' }], {});
  assert.equal(p.descricao, 'Peca A cadastro');
  assert.deepEqual(p.ncmsNotas, ['84313100', '84313900']);
  assert.equal(p.divergente, true);
  assert.deepEqual([p.vendas, p.compras, p.credito, p.ultima], [100, 100, 9.5, '2027-01-04']);
});

test('por nota: soma os itens e conta os alertas', () => {
  const itens = [
    { origem: 'emitida', nota_ref: '1', item: 1, numero: '10', data: '2027-01-02', tipo_nf: '1', cfop: '5.102', ncm: '1', valor: 10.005, cbs: 0, ibs: 0 },
    { origem: 'emitida', nota_ref: '1', item: 2, numero: '10', data: '2027-01-02', tipo_nf: '1', cfop: '5.102', ncm: '1', valor: 20, cbs: 0, ibs: 0 },
  ];
  const [n] = C.porNota(itens, {});
  assert.equal(n.itens, 2);
  assert.equal(n.valor, 30.01);
  assert.deepEqual(n.alertas, { sem_ibscbs: 2 }); // emitida: sem cClassTrib não acusa
});
