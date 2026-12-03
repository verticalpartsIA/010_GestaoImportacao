'use strict';
/* Cotações de Varejo › mapa do comprador: a quantidade tem unidade de CONTAGEM (un, pç…) e a medida por peça só mostra a unidade
   da medida quando há medida (retorno da compradora, 03/12/2026). Supabase simulado: nada toca produção. */
const { test, expect } = require('./fixtures');

const LOTE_ID = '22222222-2222-2222-2222-222222222222';
const json = (r, body) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(body) });
const LOTE = { id: LOTE_ID, numero: 'COTV-MED', titulo: 'Lote de teste', status: 'em_cotacao', created_at: '2026-11-20T12:00:00Z', requisicoes: [] };
const ITENS = [
  { id: 'i1', lote_id: LOTE_ID, codigo: 'VPEL-154', descricao: 'Guia Trefilada', unidade: 'PC', quantidade_pedida: 8, medida: 4, medida_unidade: 'm', ordem: 1, removido_em: null, exige_certificado: false },
  { id: 'i2', lote_id: LOTE_ID, codigo: 'VPEL-382', descricao: 'Microrruptor com Pino Longo', unidade: 'UN', quantidade_pedida: 10, medida: null, medida_unidade: null, ordem: 2, removido_em: null, exige_certificado: false },
];
const CONVITES = [{ id: 'cA', lote_id: LOTE_ID, fornecedor_id: 'fA', fornecedor_nome: 'Fornecedor A', moeda: 'USD', status: 'enviado', rodada: 1, email: 'a@a.com', token: 'tokA00000002', removido_em: null }];

test.describe('Cotações de Varejo › medida e unidade no mapa', () => {
  test('unidade da quantidade editável; medida só com seletor quando preenchida; total medido', async ({ page }) => {
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => [] };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop();
      if (tabelas[t] && r.request().method() === 'GET') return json(r, tabelas[t]());
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    const guia = page.getByLabel('Unidade da quantidade de VPEL-154'); const micro = page.getByLabel('Unidade da quantidade de VPEL-382');
    await expect(guia).toBeVisible({ timeout: 60_000 });
    await expect(guia).toHaveValue('PC'); await expect(micro).toHaveValue('UN');
    // item sem medida: campo de medida vazio e SEM seletor de unidade da medida
    await expect(page.getByLabel('Medida de cada peça de VPEL-382')).toBeVisible();
    await expect(page.getByLabel('Unidade da medida de VPEL-382')).toHaveCount(0);
    // item com medida: seletor da medida (só medidas) e total
    await expect(page.getByLabel('Unidade da medida de VPEL-154')).toHaveValue('m');
    await expect(page.getByLabel('Unidade da medida de VPEL-154').locator('option')).toHaveText(['m', 'cm', 'mm', 'pol', 'kg', 'g', 'L', 'mL']);
    await expect(page.getByText('= 32 m no total')).toBeVisible();
  });
});
