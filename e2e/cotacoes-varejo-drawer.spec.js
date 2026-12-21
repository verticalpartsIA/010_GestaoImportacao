'use strict';
/* Cotações de Varejo › mapa do comprador: BARRA LATERAL DO ITEM (U1, 22/12/2026).
   Fornecedores do mais barato ao mais caro (empate técnico < 2% desempata pelo menor prazo), observação em destaque, quantidade por fornecedor
   (mesmos controles do mapa) e fechamento por ESC / clique fora. Supabase simulado: nada toca produção. */
const { test, expect } = require('./fixtures');

const LOTE_ID = '44444444-4444-4444-4444-444444444444';
const json = (r, body) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(body) });
const LOTE = { id: LOTE_ID, numero: 'COTV-DRW', titulo: 'Lote de teste', status: 'em_cotacao', created_at: '2026-12-10T12:00:00Z', requisicoes: [] };
const item = (id, codigo, ordem) => ({ id, lote_id: LOTE_ID, codigo, descricao: 'Item ' + codigo, unidade: 'UN', quantidade_pedida: 10, medida: null, medida_unidade: null, ordem, removido_em: null, exige_certificado: false });
const ITENS = [item('i521', 'VPEL-521', 1), item('i664', 'VPEL-664', 2)];
const convite = (id, nome) => ({ id, lote_id: LOTE_ID, fornecedor_id: 'f' + id, fornecedor_nome: nome, moeda: 'USD', status: 'enviado', rodada: 1, email: id + '@x.com', token: 'tok' + id + '0000000', removido_em: null });
const CONVITES = [convite('cG', 'GUANGZHOU'), convite('cS', 'SHANGHAI'), convite('cN', 'NINGBO')];
const RESPOSTAS = [
  { convite_id: 'cG', item_id: 'i521', faixas: [{ min: 1, preco: 4.45 }], lead_time_dias: 15, rodada: 1 },
  { convite_id: 'cS', item_id: 'i521', faixas: [{ min: 1, preco: 4.5 }], lead_time_dias: 10, rodada: 1, obs: 'Not original, same fit' },   // empate técnico com GUANGZHOU (1,1%), prazo menor
  { convite_id: 'cN', item_id: 'i521', faixas: [{ min: 1, preco: 11 }], lead_time_dias: 20, rodada: 1 },
  { convite_id: 'cG', item_id: 'i664', faixas: [{ min: 1, preco: 76 }], lead_time_dias: 12, rodada: 1 },   // só GUANGZHOU cotou o VPEL-664
];

test.describe('Cotações de Varejo › barra lateral do item', () => {
  test('ordem dos fornecedores, empate técnico, observação, quantidade por fornecedor e fechamento', async ({ page }) => {
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => RESPOSTAS };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop();
      if (tabelas[t] && r.request().method() === 'GET') return json(r, tabelas[t]());
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    await page.getByRole('button', { name: 'Abrir painel de VPEL-521' }).click({ timeout: 60_000 });
    const painel = page.getByRole('dialog', { name: 'Painel do item VPEL-521' });
    await expect(painel).toBeVisible();
    await expect(painel).toContainText('Menor preço: GUANGZHOU');
    await expect(painel).toContainText('Menor prazo: SHANGHAI — 10 dias');
    await expect(painel).toContainText('Empate técnico');
    await expect(painel).toContainText('3 de 3 fornecedor(es) com preço');

    // empate: SHANGHAI (prazo menor) vem antes de GUANGZHOU; NINGBO (mais caro) por último
    const cards = painel.locator('.cvm-dw__card');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('SHANGHAI');
    await expect(cards.nth(1)).toContainText('GUANGZHOU');
    await expect(cards.nth(1)).toContainText('menor preço');
    await expect(cards.nth(2)).toContainText('NINGBO');
    await expect(cards.nth(0)).toContainText('Obs. do fornecedor: Not original, same fit');

    // quantidade por fornecedor: usa os mesmos controles do mapa (nada é gravado sem "Salvar decisões")
    await painel.getByLabel('Quantidade de VPEL-521 com GUANGZHOU').fill('4');
    await painel.getByLabel('Quantidade de VPEL-521 com NINGBO').fill('6');
    await expect(painel.locator('.cvm-dw__card--dec')).toHaveCount(2);
    // escolher só um: pergunta antes de trocar a decisão existente
    await painel.getByRole('button', { name: 'Escolher só este' }).nth(0).click();            // SHANGHAI
    await page.getByRole('button', { name: 'Trocar para SHANGHAI' }).click();
    await expect(painel.getByLabel('Quantidade de VPEL-521 com SHANGHAI')).toHaveValue('10');
    await expect(painel.getByLabel('Quantidade de VPEL-521 com GUANGZHOU')).toHaveValue('');
    await expect(painel.getByLabel('Quantidade de VPEL-521 com NINGBO')).toHaveValue('');

    // ESC fecha
    await page.keyboard.press('Escape');
    await expect(painel).toHaveCount(0);

    // item que só um fornecedor cotou: lista quem ficou sem preço; clique fora fecha
    await page.getByRole('button', { name: 'Abrir painel de VPEL-664' }).click();
    const p2 = page.getByRole('dialog', { name: 'Painel do item VPEL-664' });
    await expect(p2).toContainText('Sem preço neste item: SHANGHAI · NINGBO');
    await expect(p2).toContainText('1 de 3 fornecedor(es) com preço');
    await page.mouse.click(40, 300);                                   // sobre o fundo escurecido
    await expect(p2).toHaveCount(0);
  });
  test('filtro "Empate técnico" deixa só os itens com preços quase iguais', async ({ page }) => {
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => RESPOSTAS };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop();
      if (tabelas[t] && r.request().method() === 'GET') return json(r, tabelas[t]());
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    await expect(page.getByRole('button', { name: 'Abrir painel de VPEL-664' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('2 produto(s)')).toBeVisible();
    await page.getByRole('button', { name: 'Empate técnico' }).click();
    await expect(page.getByText('1 de 2 produto(s)')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Abrir painel de VPEL-521' })).toBeVisible();   // GUANGZHOU 4,45 × SHANGHAI 4,50
    await expect(page.getByRole('button', { name: 'Abrir painel de VPEL-664' })).toHaveCount(0);  // só um fornecedor cotou
    await page.getByRole('button', { name: 'Todos', exact: true }).click();
    await expect(page.getByText('2 produto(s)')).toBeVisible();
  });
});
