/* Contrato padrão editável pelo Jurídico. Supabase simulado. */
const { test, expect } = require('./fixtures');

async function simularVersoes(page) {
  const versoes = [];
  await page.route('**/rest/v1/contrato_padrao_versoes**', (r) => {
    const req = r.request();
    if (req.method() === 'POST') {
      const linha = { ...[].concat(req.postDataJSON())[0], id: versoes.length + 1, publicado_por: 'dev@localhost', publicado_em: '2026-12-29T12:00:00Z' };
      versoes.unshift(linha);
      return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(linha) });
    }
    const doc = (new URL(req.url()).searchParams.get('documento') || '').replace('eq.', '');
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(versoes.filter((v) => v.documento === doc)) });
  });
  page.on('dialog', (d) => d.accept());
  return versoes;
}

test('o padrão publicado aparece no contrato novo do instalador, sem destaque', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  const versoes = await simularVersoes(page);
  await page.goto('/juridico/contrato-instalador/padrao?dev=admin');
  const tela = page.getByLabel('Contrato padrão');
  const item = tela.locator('[data-ref="pagamento:3"]');
  await item.getByRole('button', { name: 'Alterar' }).click({ timeout: 45_000 });
  await item.getByLabel('Novo texto do item').fill('Texto do novo contrato padrão.');
  await item.getByLabel(/Motivo/).fill('pedido do jurídico');
  await item.getByRole('button', { name: 'Aplicar a alteração' }).click();

  const clausula = tela.locator('[data-clausula="foro"]');
  await clausula.getByRole('button', { name: 'Nova cláusula depois' }).click();
  await clausula.getByLabel('Título da nova cláusula').fill('DA CONFIDENCIALIDADE');
  await clausula.getByLabel(/Itens/).fill('As partes guardam sigilo.');
  await clausula.getByLabel(/Motivo/).fill('pedido do jurídico');
  await clausula.getByRole('button', { name: 'Criar a cláusula' }).click();
  await page.screenshot({ path: process.env.FOTO_PADRAO || 'test-results/padrao.png' });
  await tela.getByRole('button', { name: 'Publicar contrato padrão' }).click();
  await expect(tela.getByText('Publicações anteriores (1)')).toBeVisible();
  expect(versoes[0].alteracoes).toHaveLength(2);
  expect(versoes[0].versao_base).toBe(0);

  await page.getByRole('button', { name: '+ Novo contrato' }).click();
  const doc = page.locator('#ci-contract-doc');
  await expect(doc).toContainText('Texto do novo contrato padrão.', { timeout: 45_000 });
  await expect(doc).toContainText('DA CONFIDENCIALIDADE');
  await expect(doc.locator('.ci-doc-alterado')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('no Contrato de Venda o padrão renomeia cláusula e vale no contrato novo', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await simularVersoes(page);
  await page.goto('/juridico/contrato-venda-equipamentos/padrao?dev=admin');
  const tela = page.getByLabel('Contrato padrão');
  const clausula = tela.locator('[data-clausula="s6"]');
  await clausula.getByRole('button', { name: 'Renomear cláusula' }).click({ timeout: 45_000 });
  await clausula.getByLabel('Novo título').fill('GARANTIA CONTRATUAL');
  await clausula.getByLabel(/Motivo/).fill('pedido do jurídico');
  await clausula.getByRole('button', { name: 'Renomear', exact: true }).click();
  const item = tela.locator('[data-ref="s3:3.2"]');
  await item.getByRole('button', { name: 'Alterar' }).click();
  await item.getByLabel('Novo texto do item').fill('Serviços do contrato padrão.');
  await item.getByLabel(/Motivo/).fill('pedido do jurídico');
  await item.getByRole('button', { name: 'Aplicar a alteração' }).click();
  await tela.getByRole('button', { name: 'Publicar contrato padrão' }).click();
  await expect(tela.getByText('Publicações anteriores (1)')).toBeVisible();

  await page.getByRole('button', { name: '+ Novo contrato' }).click();
  const doc = page.locator('#cv-contract-doc');
  await expect(doc).toContainText('3.2 Serviços do contrato padrão.', { timeout: 45_000 });
  await expect(doc).toContainText('GARANTIA CONTRATUAL');
  await expect(doc.locator('.cv-doc-alterado')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('distrato e rescisão têm padrão próprio, publicado em separado', async ({ page }) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  const versoes = await simularVersoes(page);
  await page.goto('/juridico/contrato-instalador/padrao?dev=admin');
  const tela = page.getByLabel('Contrato padrão');

  await page.getByRole('tab', { name: 'Distrato' }).click({ timeout: 45_000 });
  const foro = tela.locator('[data-ref="disposicoes_distrato:3"]');
  await foro.getByRole('button', { name: 'Alterar' }).click();
  await foro.getByLabel('Novo texto do item').fill('Foro combinado no distrato padrão.');
  await foro.getByLabel(/Motivo/).fill('pedido do jurídico');
  await foro.getByRole('button', { name: 'Aplicar a alteração' }).click();
  await tela.getByRole('button', { name: 'Publicar contrato padrão' }).click();
  await expect(tela.getByText('Publicações anteriores (1)')).toBeVisible();

  await page.getByRole('tab', { name: 'Notificação de rescisão' }).click();
  await expect(tela.getByText('com eficácia a partir de {data}')).toBeVisible();
  const prov = tela.locator('[data-clausula="providencias"] [data-ref]').first();
  await prov.getByRole('button', { name: 'Alterar' }).click();
  await prov.getByLabel('Novo texto do item').fill('Providências do padrão novo.');
  await prov.getByLabel(/Motivo/).fill('pedido do jurídico');
  await prov.getByRole('button', { name: 'Aplicar a alteração' }).click();
  await page.screenshot({ path: process.env.FOTO_RESCISAO || 'test-results/padrao-rescisao.png' });
  await tela.getByRole('button', { name: 'Publicar contrato padrão' }).click();
  await expect(tela.getByText('Publicações anteriores (1)')).toBeVisible();

  expect(versoes.map((v) => v.documento)).toEqual(['rescisao', 'distrato']);
  expect(erros).toEqual([]);
});
