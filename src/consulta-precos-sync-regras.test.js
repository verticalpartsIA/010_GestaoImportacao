/* Regras da leitura do Omie da Consulta de Preços (supabase/functions/sync-consulta-precos/regras.mjs). Dados inventados. */
const test = require('node:test');
const assert = require('node:assert');
const regras = import('../supabase/functions/sync-consulta-precos/regras.mjs');

const nota = (extra = {}, prod = {}) => ({
  compl: { nIdNF: 10, nIdPedido: 20 },
  ide: { tpNF: '1', finNFe: '1', tpAmb: '1', cDeneg: 'N', dCan: '', dInut: '', dEmi: '17/06/2026', nNF: '00000123', ...extra },
  nfDestInt: { nCodCli: 5, cRazao: 'Cliente &amp; Filhos' }, titulos: [{ nCodVendedor: 0 }, { nCodVendedor: 7 }],
  det: [{ nfProdInt: { nCodProd: 9 }, prod: { CFOP: '6.101', cProd: 'XX-1', xProd: 'Peça X', uCom: 'UN', qCom: 2, vProd: 200, vDesc: 20, vIPI: 9, nCMCUnitario: 33, ...prod } }],
});

test('CFOP: venda, simples faturamento, entrega e o que fica fora', async () => {
  const { papelDoCfop } = await regras;
  for (const c of ['5.101', '6.102', '6107', '6.108', '5.405', '7.101']) assert.equal(papelDoCfop(c), 'venda', c);
  for (const c of ['5.922', '6.922']) assert.equal(papelDoCfop(c), 'faturamento', c);
  for (const c of ['5.116', '6.117']) assert.equal(papelDoCfop(c), 'entrega', c);
  for (const c of ['5.949', '6.916', '5.902', '5.124', '5.556', '1.101', '', null]) assert.equal(papelDoCfop(c), null, String(c));
});
test('item da nota: preço sem IPI e com desconto, IPI separado e vendedor da parcela', async () => {
  const { itens } = await regras;
  const [i] = itens(nota());
  assert.deepEqual(i, { nf_id: 10, seq: 1, numero: '00000123', emissao: '2026-06-17', cfop: '6.101', papel: 'venda', codigo_pedido: 20, codigo_cliente: 5,
    cliente: 'Cliente & Filhos', vendedor_codigo: 7, codigo_produto: 9, codigo: 'XX-1', descricao: 'Peça X', unidade: 'UN', quantidade: 2, valor_produto: 180, ipi: 9 });
});
test('o custo médio que vem na nota nunca é guardado', async () => {
  const { itens } = await regras;
  assert.ok(!JSON.stringify(itens(nota())).includes('33'));
});
test('nota cancelada, inutilizada, denegada, complementar, de devolução, de entrada ou de teste não vale', async () => {
  const { itens } = await regras;
  for (const e of [{ dCan: '18/06/2026' }, { dInut: '18/06/2026' }, { cDeneg: 'S' }, { finNFe: '2' }, { finNFe: '4' }, { tpNF: '0' }, { tpAmb: '2' }]) assert.deepEqual(itens(nota(e)), [], JSON.stringify(e));
});
test('remessa e item sem valor ficam fora', async () => {
  const { itens } = await regras;
  assert.deepEqual(itens(nota({}, { CFOP: '5.949' })), []);
  assert.deepEqual(itens(nota({}, { vProd: 0, vDesc: 0 })), []);
});
test('produto do cadastro', async () => {
  const { produto } = await regras;
  assert.deepEqual(produto({ codigo_produto: 1, codigo: 'A &amp; B', descricao: ' X ', valor_unitario: 12.5 }), { codigo_produto: 1, codigo: 'A & B', descricao: 'X', preco: 12.5 });
});
