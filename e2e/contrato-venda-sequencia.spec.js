/* Contrato de Venda: assinatura em sequência (vpsistema#88). Supabase simulado. */
const { test, expect } = require('./fixtures');
const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

function linha(liberada) {
  return { id: 's1', documento_tipo: 'contrato_venda', documento_id: 'CVE-TESTE', papel: 'Testemunha 1', nome: 'TESTE CLAUDE (excluir)', token: 'tok-testemunha-1',
    status: liberada ? 'enviado' : 'pendente', liberada_em: liberada ? '2026-12-26T10:00:00Z' : null, audit: {},
    __contratoPai: { id: 'CVE-TESTE', numero_documento: 'VPCV-TESTE', assinatura_sequencial: true, status: 'aguardando_signatarios', form_state: {}, audit: {}, valor_total_num: 1000 } };
}

async function abrir(page, liberada) {
  await page.route('**/rest/v1/rpc/public_cvs_obter', (r) => {
    const { __contratoPai, ...sig } = linha(liberada);
    return r.fulfill(json({ origem: 'doc', sig, contrato: __contratoPai }));
  });
  await page.route('**/rest/v1/rpc/public_cvs_visualizado', (r) => r.fulfill(json({ ok: true, rec: linha(liberada) })));
  await page.goto('/assinar/tok-testemunha-1');
}

test('antes da vez a testemunha vê o aviso de espera', async ({ page }) => {
  await abrir(page, false);
  await expect(page.getByRole('heading', { name: 'Ainda não é a sua vez' })).toBeVisible({ timeout: 45_000 });
});

test('liberada, a testemunha recebe o contrato para assinar', async ({ page }) => {
  await abrir(page, true);
  await expect(page.locator('.cv-doc-sheet:visible').first()).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('heading', { name: 'Ainda não é a sua vez' })).toHaveCount(0);
});
