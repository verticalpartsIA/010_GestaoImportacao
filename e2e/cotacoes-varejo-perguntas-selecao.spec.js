'use strict';
/* Cotações de Varejo › mapa do comprador: checkbox produto × fornecedor e barra "Seleção ativa" (spec 7.10, 21/12/2026).
   Supabase simulado: nada toca produção. A janela de pergunta é da próxima etapa. */
const { test, expect } = require('./fixtures');

const LOTE_ID = '33333333-3333-3333-3333-333333333333';
const json = (r, body) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(body) });
const LOTE = { id: LOTE_ID, numero: 'COTV-PERG', titulo: 'Lote de teste', status: 'em_cotacao', created_at: '2026-12-10T12:00:00Z', requisicoes: [] };
const item = (id, codigo, ordem) => ({ id, lote_id: LOTE_ID, codigo, descricao: 'Item ' + codigo, unidade: 'UN', quantidade_pedida: 10, medida: null, medida_unidade: null, ordem, removido_em: null, exige_certificado: false });
const ITENS = [item('i521', 'VPEL-521', 1), item('i664', 'VPEL-664', 2)];
const convite = (id, nome) => ({ id, lote_id: LOTE_ID, fornecedor_id: 'f' + id, fornecedor_nome: nome, moeda: 'USD', status: 'enviado', rodada: 1, email: id + '@x.com', token: 'tok' + id + '0000000', removido_em: null });
const CONVITES = [convite('cG', 'GUANGZHOU'), convite('cS', 'SHANGHAI')];
// SHANGHAI não cotou o VPEL-664
const RESPOSTAS = [
  { convite_id: 'cG', item_id: 'i521', faixas: [{ min: 1, preco: 4.45 }], lead_time_dias: 15, rodada: 1 },
  { convite_id: 'cG', item_id: 'i664', faixas: [{ min: 1, preco: 76 }], lead_time_dias: 12, rodada: 1 },
  { convite_id: 'cS', item_id: 'i521', faixas: [{ min: 1, preco: 11 }], lead_time_dias: 20, rodada: 1 },
];

test.describe('Cotações de Varejo › seleção para perguntar', () => {
  test('marca por célula, por item e por fornecedor; célula sem preço fica desabilitada; barra resume e limpa', async ({ page }) => {
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => RESPOSTAS };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop();
      if (tabelas[t] && r.request().method() === 'GET') return json(r, tabelas[t]());
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    const barra = page.getByRole('region', { name: 'Seleção para perguntar aos fornecedores' });
    const celula = (forn, cod) => page.getByLabel('Perguntar a ' + forn + ' sobre ' + cod);
    await expect(celula('GUANGZHOU', 'VPEL-521')).toBeVisible({ timeout: 60_000 });
    await expect(barra).toHaveCount(0);

    // sem preço: desabilitada
    await expect(celula('SHANGHAI', 'VPEL-664')).toBeDisabled();

    // uma célula
    await celula('GUANGZHOU', 'VPEL-521').check();
    await expect(barra).toContainText('VPEL-521 → 1 fornecedor');

    // "todos deste item"
    await page.getByLabel('Perguntar a todos sobre VPEL-521').check();
    await expect(barra).toContainText('VPEL-521 → 2 fornecedores');
    // "todos" do item sem preço de um deles marca só quem cotou
    await page.getByLabel('Perguntar a todos sobre VPEL-664').check();
    await expect(barra).toContainText('VPEL-664 → 1 fornecedor');
    await expect(celula('SHANGHAI', 'VPEL-664')).not.toBeChecked();

    // coluna do fornecedor: desmarca tudo dele (todas já marcadas)
    await page.getByLabel('Perguntar a GUANGZHOU em todos os itens').uncheck();
    await expect(celula('GUANGZHOU', 'VPEL-521')).not.toBeChecked();
    await expect(barra).toContainText('VPEL-521 → 1 fornecedor');

    // limpar
    await barra.getByRole('button', { name: 'Limpar seleção' }).click();
    await expect(barra).toHaveCount(0);
  });
});
