/* Rescisão unilateral do Contrato do Instalador (vpsistema#86). Supabase simulado — nada toca produção. */
const { test, expect } = require('./fixtures');

const ID = '11111111-1111-1111-1111-111111111111';
const contrato = {
  id: ID, numero_documento: 'VPNI-TESTE', contratada_nome: 'TESTE CLAUDE (excluir)', status: 'assinado', token: 'tok-teste-123',
  valor_total: 10000, objeto_resumo: 'Montagem de teste', log: [], audit: {}, revisoes: [], form_state: {},
  criado_em: '2026-12-01T12:00:00Z',
  doc: {
    contratante: { razaoSocial: 'VERTICAL PARTS', cnpj: '00.000.000/0001-00' },
    contratada: { razao: 'TESTE CLAUDE (excluir)', cnpj: '11.222.333/0001-81' },
    clauses: [
      { id: 'rescisao', titulo: 'DA RESCISÃO', items: [
        { n: '7.1', text: 'Constituem motivos para a resolução:', list: ['o abandono injustificado da obra;'] },
      ] },
      { id: 'penalidades', titulo: 'DAS PENALIDADES', items: [{ n: '9.1', text: 'multa compensatória equivalente a 20% (vinte por cento) do valor global do contrato' }] },
    ],
  },
};

async function simular(page, linha, rescisao) {
  await page.route('**/rest/v1/rpc/vp_pode_valores', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'true' }));
  await page.route('**/rest/v1/contratos_instalador?**', (r) => {
    const um = (r.request().headers().accept || '').includes('vnd.pgrst.object');
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(um ? linha : [linha]) });
  });
  await page.route('**/rest/v1/contratos_instalador_rescisoes?**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rescisao ? [rescisao] : []) }));
}

async function abrirPainel(page) {
  await page.goto('/juridico/contrato-instalador/painel?dev=admin');
  await page.getByRole('cell', { name: /TESTE CLAUDE/ }).first().click({ timeout: 45_000 });
}

test('emite a rescisão unilateral com motivo, cláusulas e minuta', async ({ page }) => {
  let enviado = null;
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await simular(page, contrato);
  await page.route('**/rest/v1/rpc/rescindir_contrato_instalador', (r) => {
    enviado = r.request().postDataJSON();
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'r1' }) });
  });
  await abrirPainel(page);
  await page.getByRole('button', { name: 'Gerar Rescisão Unilateral' }).click();
  const modal = page.locator('.ci-modal');
  const confirmar = modal.getByRole('button', { name: 'Rescindir o contrato' });
  await expect(confirmar).toBeDisabled();
  await modal.locator('select').selectOption('abandono');
  await modal.locator('textarea').first().fill('Instalador não compareceu à obra desde o dia 10.');
  const minuta = modal.locator('textarea').nth(1);
  await expect(minuta).toHaveValue(/NOTIFICAÇÃO EXTRAJUDICIAL/);
  await expect(minuta).toHaveValue(/R\$ 2\.000,00/);
  await expect(confirmar).toBeDisabled();
  await modal.getByRole('checkbox', { name: /Conferi o texto/ }).check();
  await confirmar.click();
  await expect.poll(() => enviado && enviado.p_motivo_tipo).toBe('abandono');
  expect(enviado.p_contrato_id).toBe(ID);
  expect(enviado.p_clausulas.map((c) => c.ref)).toEqual(['7.1, "a"', '9.1']);
  expect(enviado.p_valores.multa).toBe(2000);
  await expect(modal).toBeHidden();
  expect(erros).toEqual([]);
});

test('a minuta da rescisão sai com o padrão publicado pelo Jurídico', async ({ page }) => {
  await simular(page, contrato);
  await page.route('**/rest/v1/contrato_padrao_versoes**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
    { id: 1, documento: 'rescisao', alteracoes: [{ id: 'a', tipo: 'clausula', clausula: 'providencias', titulo: 'DO FORO', itens: ['Foro do padrão publicado.'] }] },
  ]) }));
  await abrirPainel(page);
  await page.getByRole('button', { name: 'Gerar Rescisão Unilateral' }).click();
  const modal = page.locator('.ci-modal');
  await modal.locator('select').selectOption('abandono');
  await expect(modal.locator('textarea').nth(1)).toHaveValue(/5-A\. DO FORO\nForo do padrão publicado\./);
});

test('contrato rescindido baixa a notificação e registra o envio', async ({ page }) => {
  let envio = null;
  const linha = { ...contrato, status: 'rescindido' };
  const rescisao = { id: 'r1', contrato_id: ID, numero_documento: 'VPNI-TESTE-RESCISAO', motivo: 'Abandono', texto: 'NOTIFICAÇÃO de teste',
    data_eficacia: '2026-12-24', criado_por: 'dev@localhost', parcelas_removidas: [], envios: [] };
  await simular(page, linha, rescisao);
  await page.route('**/rest/v1/rpc/registrar_envio_rescisao', (r) => {
    envio = r.request().postDataJSON();
    return r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ ok: true, rec: { ...rescisao, envios: [{ data: envio.p_data, canal: envio.p_canal, por: 'dev@localhost' }] } }) });
  });
  await abrirPainel(page);
  await expect(page.getByText('Notificação ainda não enviada.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gerar Rescisão Unilateral' })).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar notificação/ }).click();
  expect((await download).suggestedFilename()).toBe('Notificacao-rescisao-VPNI-TESTE-RESCISAO.pdf');
  await page.getByLabel('Canal do envio').selectOption('whatsapp');
  await page.getByRole('button', { name: 'Registrar envio' }).click();
  await expect.poll(() => envio && envio.p_canal).toBe('whatsapp');
  await expect(page.getByText(/24\/12\/2026|WhatsApp · dev@localhost/).first()).toBeVisible();
  await expect(page.getByText('Notificação ainda não enviada.')).toBeHidden();
});

test('sem acesso aos valores de pagamento não deixa emitir', async ({ page }) => {
  await simular(page, contrato);
  await page.route('**/rest/v1/rpc/vp_pode_valores', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'false' }));
  await abrirPainel(page);
  await page.getByRole('button', { name: 'Gerar Rescisão Unilateral' }).click();
  await expect(page.locator('.ci-modal')).toContainText('não tem acesso aos valores');
  await expect(page.locator('.ci-modal').getByRole('button', { name: 'Rescindir o contrato' })).toBeDisabled();
});
