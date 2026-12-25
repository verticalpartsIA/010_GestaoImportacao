/* Contrato do Instalador assinado fora do sistema (vpsistema#93). Supabase e Storage simulados. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect } = require('./fixtures');

const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

async function lista(page, contratos) {
  await page.route('**/rest/v1/contratos_instalador?**', (r) => {
    const um = (r.request().headers().accept || '').includes('vnd.pgrst.object');
    return r.fulfill(json(um ? contratos[0] : contratos));
  });
  await page.route('**/rest/v1/parceiros_instaladores?**', (r) => r.fulfill(json([{ id: 'P1', nome: 'TESTE CLAUDE (excluir)', cnpj: '11.222.333/0001-81' }])));
  await page.route('**/rest/v1/dossier_obra?**', (r) => r.fulfill(json([{ id: 'DOS-M999', client_name: 'Cliente', building_name: 'Prédio', equip_type: 'Elevador' }])));
}

test('sobe um contrato externo com parcela já paga e envia os dados conferidos', async ({ page }) => {
  const pdf = path.join(os.tmpdir(), 'externo-teste.pdf');
  fs.writeFileSync(pdf, '%PDF-1.4\n%teste\n');
  let enviado = null;
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await lista(page, []);
  await page.route('**/storage/v1/object/**', (r) => r.fulfill(json({ Key: 'x' })));
  await page.route('**/rest/v1/rpc/importar_contrato_instalador', (r) => { enviado = r.request().postDataJSON().p; return r.fulfill(json({ ok: true, id: 'i1' })); });

  await page.goto('/juridico/contrato-instalador/painel?dev=admin');
  await page.getByRole('button', { name: /Subir Contrato Externo/ }).click({ timeout: 45_000 });
  const modal = page.locator('.ci-modal');
  const salvar = modal.getByRole('button', { name: 'Salvar como assinado' });
  await modal.getByLabel('Empresa instaladora').selectOption('P1');
  await modal.getByLabel('Dossiê').selectOption('DOS-M999');
  await expect(modal.getByLabel('Número do contrato')).toHaveValue('VPNI-DOS-M999');
  await expect(modal.getByLabel('Objeto')).toHaveValue(/1× Elevador · Instalação/);
  await modal.getByLabel('Valor do contrato').fill('1.000,00');
  await modal.getByLabel('Data da assinatura').fill('2026-12-01');
  await modal.getByLabel('Parcela 1: valor').fill('1.000,00');
  await modal.getByLabel('Já paga').check();
  await modal.getByLabel('Parcela 1: data do pagamento').fill('2026-12-02');
  await expect(salvar).toBeDisabled();
  await modal.getByLabel('PDF assinado').setInputFiles(pdf);
  await salvar.click();
  await expect.poll(() => enviado && enviado.numero).toBe('VPNI-DOS-M999');
  expect(enviado.valor_total).toBe(1000);
  expect(enviado.parcelas).toEqual([{ descricao: '', valor: 1000, paga_em: '2026-12-02' }]);
  expect(enviado.arquivo.sha256).toMatch(/^[0-9a-f]{64}$/);
  expect(enviado.doc.clauses).toEqual([]);
  await expect(modal).toBeHidden();
  expect(erros).toEqual([]);
});

test('contrato externo aparece com selo, sem link de assinatura, e rescinde com cláusula digitada', async ({ page }) => {
  let enviado = null;
  const contrato = { id: '22222222-2222-2222-2222-222222222222', numero_documento: 'VPNI-DOS-M999', contratada_nome: 'TESTE CLAUDE (excluir)', status: 'assinado',
    origem: 'externo', token: 'tok-externo-123', valor_total: 1000, objeto_resumo: '1× Elevador', log: [], audit: {}, revisoes: [], form_state: {},
    doc: { contratante: { razaoSocial: 'VERTICAL PARTS' }, contratada: { razao: 'TESTE CLAUDE (excluir)' }, clauses: [] } };
  await lista(page, [contrato]);
  await page.route('**/rest/v1/contratos_instalador_externos?**', (r) => r.fulfill(json([{ arquivo: { nome: 'c.pdf', sha256: 'abc', path: 'a/c.pdf' }, importado_por: 'dev@localhost', importado_em: '2026-12-25T10:00:00Z' }])));
  await page.route('**/rest/v1/rpc/vp_pode_valores', (r) => r.fulfill(json(true)));
  await page.route('**/rest/v1/rpc/rescindir_contrato_instalador', (r) => { enviado = r.request().postDataJSON(); return r.fulfill(json({ ok: true })); });

  await page.goto('/juridico/contrato-instalador/painel?dev=admin');
  const linha = page.locator('tr', { hasText: 'VPNI-DOS-M999' });
  await expect(linha).toContainText('Externo', { timeout: 45_000 });
  await expect(linha.getByTitle('Abrir assinatura')).toHaveCount(0);
  await linha.getByRole('cell').first().click();
  await expect(page.getByText('Contrato assinado fora do sistema')).toBeVisible();
  await expect(page.getByRole('button', { name: /Anular assinatura|Gerar Distrato|Editar documento/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Gerar Rescisão Unilateral' }).click();
  const modal = page.locator('.ci-modal');
  await modal.locator('select').selectOption('abandono');
  await modal.locator('textarea').first().fill('Instalador não compareceu à obra.');
  await modal.getByLabel('Número da cláusula').fill('9.1');
  await modal.getByLabel('Texto da cláusula').fill('Abandono da obra é motivo de rescisão, com multa compensatória equivalente a 10% do valor.');
  await expect(modal.locator('textarea').last()).toHaveValue(/Item 9\.1: Abandono/);
  await expect(modal.locator('textarea').last()).toHaveValue(/Multa compensatória de 10% do valor do contrato: R\$ 100,00/);
  await modal.getByRole('checkbox', { name: /Conferi o texto/ }).check();
  await modal.getByRole('button', { name: 'Rescindir o contrato' }).click();
  await expect.poll(() => enviado && enviado.p_clausulas).toEqual([{ ref: '9.1', texto: 'Abandono da obra é motivo de rescisão, com multa compensatória equivalente a 10% do valor.' }]);
  expect(enviado.p_valores.multa).toBe(100);
});
