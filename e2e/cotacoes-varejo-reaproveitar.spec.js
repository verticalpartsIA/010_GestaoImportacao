'use strict';
/* Cotações de Varejo › "Reaproveitar cotação": botão no lote, janela com itens marcáveis, e criação do lote novo (rascunho) com os itens
   escolhidos e os mesmos fornecedores. Supabase simulado: nada toca produção. */
const { test, expect } = require('./fixtures');

const LOTE_ID = '33333333-3333-3333-3333-333333333333';
const NOVO_ID = '44444444-4444-4444-4444-444444444444';
const json = (r, body, status) => r.fulfill({ status: status || 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(body) });
const LOTE = { id: LOTE_ID, numero: 'COTV-0027', titulo: 'Lote original', status: 'aprovado', aprovado_em: '2026-12-01T12:00:00Z', created_at: '2026-11-20T12:00:00Z', requisicoes: [] };
const ITENS = [
  { id: 'i1', lote_id: LOTE_ID, codigo: 'VPEL-154', descricao: 'Guia Trefilada', unidade: 'PC', quantidade_pedida: 8, medida: 4, medida_unidade: 'm', ordem: 1, removido_em: null, exige_certificado: false },
  { id: 'i2', lote_id: LOTE_ID, codigo: 'VPEL-382', descricao: 'Microrruptor', unidade: 'UN', quantidade_pedida: 10, ordem: 2, removido_em: null, exige_certificado: false },
];
const CONVITES = [{ id: 'cA', lote_id: LOTE_ID, fornecedor_id: 'fA', fornecedor_nome: 'Fornecedor A', moeda: 'USD', idioma: 'bilingue', status: 'respondido', rodada: 1, email: 'a@a.com', token: 'tokA00000003', removido_em: null }];

test.describe('Cotações de Varejo › reaproveitar cotação', () => {
  test('janela marcável cria lote novo com os itens escolhidos e os mesmos fornecedores', async ({ page }) => {
    const posts = [];
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => [] };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop(); const m = r.request().method();
      if (m === 'POST' && t === 'iv_cotacao_lotes') { posts.push({ t, b: JSON.parse(r.request().postData() || '{}') }); return json(r, { id: NOVO_ID, numero: 'COTV-0028', titulo: 'Nova', status: 'rascunho' }, 201); }
      if (m === 'POST' && (t === 'iv_cotacao_itens' || t === 'iv_cotacao_convites')) { posts.push({ t, b: JSON.parse(r.request().postData() || '[]') }); return r.fulfill({ status: 201, body: '' }); }
      if (tabelas[t] && m === 'GET') return json(r, tabelas[t]());
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    await page.getByRole('button', { name: 'Reaproveitar cotação' }).click({ timeout: 60_000 });
    await expect(page.getByText('Reaproveitar a cotação COTV-0027')).toBeVisible();
    await expect(page.getByLabel('Incluir VPEL-154')).toBeChecked();
    await page.getByLabel('Incluir VPEL-382').uncheck();                 // tira um produto
    await page.getByLabel('Quantidade de VPEL-154').fill('16');          // ajusta a quantidade
    await expect(page.getByLabel(/Convidar os mesmos fornecedores \(1\)/)).toBeChecked();   // vem marcado: copia os fornecedores
    await page.getByRole('button', { name: /Criar nova cotação com 1 produto/ }).click();

    await expect(page.getByText('Nova cotação COTV-0028 criada a partir de COTV-0027.')).toBeVisible({ timeout: 20_000 });
    const itens = posts.find((p) => p.t === 'iv_cotacao_itens').b; const conv = posts.find((p) => p.t === 'iv_cotacao_convites').b;
    expect(itens).toHaveLength(1); expect(itens[0]).toMatchObject({ codigo: 'VPEL-154', quantidade_pedida: 16, medida: 4, medida_unidade: 'm', lote_id: NOVO_ID });
    expect(conv).toHaveLength(1); expect(conv[0]).toMatchObject({ fornecedor_id: 'fA', lote_id: NOVO_ID }); expect(conv[0].token).not.toBe('tokA00000003');
    expect(posts.find((p) => p.t === 'iv_cotacao_lotes').b.observacao).toContain('COTV-0027');
  });
});
