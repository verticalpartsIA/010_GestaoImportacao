/* Trava do nº de série entre instaladores: o aviso no Passo 3. Supabase simulado. */
const { test, expect } = require('./fixtures');

test('passo 3 avisa quando o nº de série já está com outro instalador', async ({ page }) => {
  let pedido = null;
  await page.route('**/rest/v1/rpc/ci_conflitos_serie', (r) => {
    pedido = r.request().postDataJSON();
    return r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify([{ chave: '500.0339', instalador: 'OUTRO INSTALADOR', numero_documento: 'VPNI-DOS-M014' }]) });
  });
  await page.goto('/juridico/contrato-instalador/novo?dev=admin');
  const passo = page.getByText('Objeto', { exact: true }).first();
  await passo.click({ timeout: 45_000 });
  const campo = page.getByPlaceholder("Nº do projeto ou nº de série (Enter para adicionar)");
  await campo.fill('500.0339');
  await campo.press('Enter');
  await expect(page.getByRole('alert')).toContainText('já está com OUTRO INSTALADOR no contrato VPNI-DOS-M014');
  expect(pedido.p_form.equipamentosManuais).toContain('500.0339');
});
