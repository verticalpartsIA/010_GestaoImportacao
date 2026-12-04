'use strict';
/* Cotações de Varejo › lote JÁ APROVADO: "Ajustar pedido aprovado" libera quantidade/fornecedor por item, mostra o que vai mudar
   (P.I. rascunho atualizada / nova / excluída) antes de aplicar, e há download Excel/PDF do pedido. Supabase simulado: dados da tela
   respondidos aqui e a PTAX do Banco Central também; nada toca produção e nada é aplicado (só a conferência). */
const { test, expect } = require('./fixtures');

const LOTE_ID = '11111111-1111-1111-1111-111111111111';
const json = (r, body, extra) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(body), ...(extra || {}) });
const LOTE = { id: LOTE_ID, numero: 'COTV-TESTE', titulo: 'Lote de teste', status: 'aprovado', aprovado_em: '2026-12-01T12:00:00Z', created_at: '2026-11-20T12:00:00Z',
  requisicoes: [{ convite_id: 'cA', fornecedor: 'Fornecedor A', pi_id: 'pi1', pi_numero: 'RASCUNHO-COTV-TESTE-1', itens: 1, proforma: 'enviada' }] };
const ITENS = [{ id: 'i1', lote_id: LOTE_ID, codigo: 'ABC-1', descricao: 'Bolt', unidade: 'pcs', quantidade_pedida: 10, ordem: 1, removido_em: null, exige_certificado: false }];
const CONVITES = [
  { id: 'cA', lote_id: LOTE_ID, fornecedor_id: 'fA', fornecedor_nome: 'Fornecedor A', moeda: 'USD', status: 'respondido', rodada: 1, email: 'a@a.com', token: 'tokA00000001', removido_em: null },
  { id: 'cB', lote_id: LOTE_ID, fornecedor_id: 'fB', fornecedor_nome: 'Fornecedor B', moeda: 'USD', status: 'respondido', rodada: 1, email: 'b@b.com', token: 'tokB00000001', removido_em: null },
];
const DECISOES = [{ lote_id: LOTE_ID, item_id: 'i1', convite_id: 'cA', quantidade: 10 }];
const RESPOSTAS = [
  { convite_id: 'cA', item_id: 'i1', faixas: [{ min: 1, preco: 2 }], lead_time_dias: 30, rodada: 1 },
  { convite_id: 'cB', item_id: 'i1', faixas: [{ min: 1, preco: 1.8 }], lead_time_dias: 25, rodada: 1 },
];
const PI = [{ id: 'pi1', numero_pi: 'RASCUNHO-COTV-TESTE-1', producao: { rascunho_auto: true }, itens: [{ codigo_produto: 'ABC-1', quantidade: 10, valor_unitario: 2 }], embarque_id: null }];

test.describe('Cotações de Varejo › ajustar pedido aprovado', () => {
  test('botão de ajuste, troca de fornecedor e conferência do que vai mudar', async ({ page }) => {
    let decisoes = DECISOES.slice();   // estado simulado das decisões: "salvar" na tela troca esta lista (nada vai a lugar nenhum)
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => decisoes, iv_cotacao_respostas: () => RESPOSTAS, pi_importacao: () => PI };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop(); const m = r.request().method();
      if (t === 'iv_cotacao_decisoes' && m === 'DELETE') { decisoes = []; return r.fulfill({ status: 204, body: '' }); }
      if (t === 'iv_cotacao_decisoes' && m === 'POST') { decisoes = decisoes.concat(JSON.parse(r.request().postData() || '[]')); return r.fulfill({ status: 201, body: '' }); }
      if (tabelas[t] && m === 'GET') return json(r, tabelas[t]());
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    await expect(page.getByText('Lote aprovado em')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Baixar Excel' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeVisible();

    // download do pedido para conferência (Excel e PDF)
    const [dx] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar Excel' }).click()]);
    expect(dx.suggestedFilename()).toBe('COTV-TESTE_pedido_conferencia.xlsx');
    const [dp] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar PDF' }).click()]);
    expect(dp.suggestedFilename()).toBe('COTV-TESTE_pedido_conferencia.pdf');
    const fs = require('fs'); const pdf = fs.readFileSync(await dp.path()); expect(pdf.slice(0, 5).toString()).toBe('%PDF-');
    const xl = fs.readFileSync(await dx.path()); expect(xl.slice(0, 2).toString()).toBe('PK');

    // antes de ajustar, as células de quantidade não existem
    await expect(page.locator('input.cvm-q')).toHaveCount(0);
    await page.getByRole('button', { name: 'Ajustar pedido aprovado' }).click();
    await expect(page.locator('input.cvm-q').first()).toBeVisible();

    // troca o fornecedor do item: zera o A e compra 10 do B
    const q = page.locator('input.cvm-q');
    await q.nth(0).fill('0');
    await q.nth(1).fill('10');
    await page.getByRole('button', { name: 'Revisar e aplicar ajustes' }).click();

    await expect(page.getByText('Ajustar o pedido já aprovado')).toBeVisible();
    await expect(page.locator('div', { hasText: /^Fornecedores NOVOS.*Fornecedor B$/ }).first()).toBeVisible();
    await expect(page.locator('div', { hasText: /^Fornecedores que SAÍRAM.*Fornecedor A$/ }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aplicar ajustes', exact: true })).toBeEnabled();
  });
});
