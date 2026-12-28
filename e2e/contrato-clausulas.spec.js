/* Alteração de cláusulas por contrato (vpsistema#85/#87). Supabase simulado. */
const { test, expect } = require('./fixtures');

test('o Jurídico altera, inclui e suprime itens e eles saem destacados na pré-visualização', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/juridico/contrato-instalador/novo?dev=admin');
  const botao = page.getByRole('button', { name: '✎ Cláusulas' });
  await botao.click({ timeout: 45_000 });
  const modal = page.getByRole('dialog', { name: 'Cláusulas do contrato' });
  const item = modal.locator('[data-ref="pagamento:3"]');

  await item.getByRole('button', { name: 'Alterar' }).click();
  await item.getByLabel('Novo texto do item').fill('Texto combinado com o montador.');
  const aplicar = item.getByRole('button', { name: 'Aplicar a alteração' });
  await expect(aplicar).toBeDisabled();
  await item.getByLabel(/Motivo/).fill('pedido do montador');
  await aplicar.click();

  await item.getByRole('button', { name: 'Incluir depois' }).click();
  await item.getByLabel('Texto do novo item').fill('Item acrescentado pelo Jurídico.');
  await item.getByLabel(/Motivo/).fill('pedido do jurídico');
  await item.getByRole('button', { name: 'Incluir o item' }).click();

  const outro = modal.locator('[data-ref="pagamento:4"]');
  await outro.getByRole('button', { name: 'Suprimir' }).click();
  await outro.getByLabel(/Motivo/).fill('não se aplica à obra');
  await outro.getByRole('button', { name: 'Suprimir o item' }).click();
  await page.screenshot({ path: process.env.FOTO_CLAUSULAS || 'test-results/clausulas-editor.png' });
  await modal.getByRole('button', { name: 'Fechar' }).click();

  const doc = page.locator('#ci-contract-doc');
  await expect(doc).toContainText('são alterações deste contrato');
  await expect(doc.locator('.ci-doc-item.ci-doc-alterado')).toHaveCount(3);
  await expect(doc).toContainText('Texto combinado com o montador.');
  await expect(doc).toContainText('Item acrescentado pelo Jurídico.');
  await expect(doc).toContainText('Item suprimido por acordo entre as partes.');
  await expect(page.getByText('3 alterações de cláusula')).toBeVisible();
  await expect(doc.locator('.ci-doc-item.ci-doc-alterado').first()).toHaveCSS('color', 'rgb(192, 0, 0)');
  await doc.locator('.ci-doc-item.ci-doc-alterado').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: process.env.FOTO_PREVIEW || 'test-results/clausulas-preview.png' });
  expect(erros).toEqual([]);
});

/* Documento já gravado com alterações: quem assina e o PDF baixado recebem o texto sem destaque. */
function contratoAlterado() {
  global.window = global.window || {};
  require('../src/contrato-instalador-engine.js');
  const Calc = require('../src/contrato-instalador-clausulas-calc.js');
  const s = global.window.CI.defaultState();
  const item = Calc.itensEditaveis(global.window.CI.buildContract(s, 'VPNI-TESTE')).flatMap((c) => c.itens).find((i) => i.ref === 'pagamento:3');
  const doc = global.window.CI.buildContract({ ...s, clausulasAlteradas: [{ id: 'a', ref: item.ref, tipo: 'alterada', texto: 'Texto combinado com o montador.', textoPadrao: item.textoPadrao }] }, 'VPNI-TESTE');
  return { id: '33333333-3333-3333-3333-333333333333', numero_documento: 'VPNI-TESTE', token: 'tok-clausulas', status: 'enviado', titulo: doc.titulo,
    contratada_nome: 'TESTE CLAUDE (excluir)', responsavel_nome: 'TESTE', valor_total: 1000, objeto_resumo: '1× Elevador', log: [], audit: {}, revisoes: [],
    recipient: {}, form_state: s, doc, origem: 'sistema', expires_at: '2099-01-01T00:00:00Z' };
}
const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

test('a página de assinatura mostra o item alterado sem destaque', async ({ page }) => {
  const c = contratoAlterado();
  await page.route('**/rest/v1/rpc/public_ci_obter', (r) => r.fulfill(json(c)));
  await page.route('**/rest/v1/rpc/public_ci_visualizado', (r) => r.fulfill(json(c)));
  await page.goto('/assinar/tok-clausulas');
  const alterado = page.locator('.ci-doc-item:visible').filter({ hasText: 'Texto combinado com o montador.' }).first();
  await expect(alterado).toBeVisible({ timeout: 45_000 });
  await expect(alterado).not.toHaveCSS('color', 'rgb(192, 0, 0)');
  await expect(page.locator('.ci-doc-alterado')).toHaveCount(0);
  await expect(page.getByText('trechos em vermelho')).toHaveCount(0);
});

test('o PDF baixado pelo painel é gerado com o item alterado', async ({ page }) => {
  const c = contratoAlterado();
  await page.route('**/rest/v1/contratos_instalador?**', (r) => r.fulfill(json((r.request().headers().accept || '').includes('vnd.pgrst.object') ? c : [c])));
  await page.goto('/juridico/contrato-instalador/painel?dev=admin');
  const baixar = page.getByRole('button', { name: '⬇', exact: true }).or(page.getByTitle(/Baixar/)).first();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), baixar.click({ timeout: 45_000 })]);
  await download.saveAs(process.env.PDF_CLAUSULAS || 'test-results/clausulas.pdf');
});

test('no Contrato de Venda o Jurídico altera e suprime itens, com destaque só na conferência', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.goto('/juridico/contrato-venda-equipamentos/novo?dev=admin');
  await page.getByRole('button', { name: '✎ Cláusulas' }).click({ timeout: 45_000 });
  const modal = page.getByRole('dialog', { name: 'Cláusulas do contrato' });
  const item = modal.locator('[data-ref="s3:3.2"]');
  await item.getByRole('button', { name: 'Alterar' }).click();
  await item.getByLabel('Novo texto do item').fill('Serviços combinados com o comprador.');
  await item.getByLabel(/Motivo/).fill('pedido do comprador');
  await item.getByRole('button', { name: 'Aplicar a alteração' }).click();
  const outro = modal.locator('[data-ref="s3:3.6"]');
  await outro.getByRole('button', { name: 'Suprimir' }).click();
  await outro.getByLabel(/Motivo/).fill('não se aplica');
  await outro.getByRole('button', { name: 'Suprimir o item' }).click();
  await modal.getByRole('button', { name: 'Fechar' }).click();

  const doc = page.locator('#cv-contract-doc');
  await expect(doc.locator('.cv-doc-p.cv-doc-alterado')).toHaveCount(3);
  await expect(doc).toContainText('3.2 Serviços combinados com o comprador.');
  await expect(doc.locator('.cv-doc-p.cv-doc-alterado').last()).toHaveCSS('color', 'rgb(192, 0, 0)');
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), page.getByRole('button', { name: /Baixar PDF/ }).click()]);
  await download.saveAs(process.env.PDF_VENDA || 'test-results/venda.pdf');
  expect(erros).toEqual([]);
});

test('a página de assinatura do Contrato de Venda exibe o texto gravado com o item alterado', async ({ page }) => {
  global.window = global.window || {};
  require('../src/contrato-venda-engine.js');
  const Calc = require('../src/contrato-venda-clausulas-calc.js');
  const CV = global.window.CV;
  const fs = CV.defaultState();
  const ctx = (f) => ({ form: f, comprador: f.comprador, valor: 10000, sinalPct: 30, parcelas: 5, numero: 'VPCV-TESTE' });
  const item = Calc.itensEditaveis(CV.buildContract(ctx(fs))).flatMap((c) => c.itens).find((i) => i.ref === 's3:3.2');
  const doc = CV.buildContract(ctx({ ...fs, clausulasAlteradas: [{ id: 'a', ref: item.ref, tipo: 'alterada', texto: 'Serviços combinados com o comprador.', textoPadrao: item.textoPadrao }] }));
  doc.titulo = 'TÍTULO GRAVADO NO CONTRATO';
  const c = { id: 'CVE-TESTE', numero_documento: 'VPCV-TESTE', token: 'tok-venda-clausulas', status: 'enviado', form_state: fs, doc, valor_total_num: 10000,
    comprador_razao_social: 'TESTE CLAUDE (excluir)', responsavel_nome: 'TESTE', recipient: {}, log: [], audit: {}, expires_at: '2099-01-01T00:00:00Z' };
  await page.route('**/rest/v1/rpc/public_cv_obter', (r) => r.fulfill(json(c)));
  await page.route('**/rest/v1/rpc/public_cv_visualizado', (r) => r.fulfill(json({ ok: true, rec: c, mudou: false })));
  await page.goto('/assinar/tok-venda-clausulas');
  const alterado = page.locator('.cv-doc-p:visible').filter({ hasText: 'Serviços combinados com o comprador.' }).first();
  await expect(alterado).toBeVisible({ timeout: 45_000 });
  await expect(alterado).not.toHaveCSS('color', 'rgb(192, 0, 0)');
  await expect(page.locator('.cv-doc-alterado')).toHaveCount(0);
  await expect(page.getByText('trechos em vermelho')).toHaveCount(0);
  await expect(page.locator('.cv-doc-title:visible').first()).toHaveText('TÍTULO GRAVADO NO CONTRATO');
});
