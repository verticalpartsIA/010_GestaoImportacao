'use strict';
/* Aba Histórico do Dossiê (módulo 9, 9.1): status + acontecimentos das conversas, com ocultar. Banco simulado. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

test('Histórico do dossiê mostra status e conversa, com botão Ocultar', async ({ page }) => {
  test.setTimeout(90000);
  const erros = coletarErros(page);
  const json = (corpo) => (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) });
  const dossie = { id: 'DOS-TESTE', codigo_obra: 'VPNI-OB9999', client_name: 'Cliente de teste', building_name: 'Obra de teste',
    status_master: 'Contrato assinado', equip_type: 'elevador', created_at: '2026-12-28T12:00:00Z' };
  await page.route(/\/rest\/v1\/dossier_obra\?/, (route) => {
    const um = (route.request().headers().accept || '').includes('vnd.pgrst.object');
    return json(um ? dossie : [dossie])(route);
  });
  await page.route(/\/rest\/v1\/dossier_history/, json([{ id: 'HIS-1', status_to: 'Contrato assinado', actor: 'teste', created_at: '2026-12-28T12:00:00Z' }]));
  await page.route(/\/rest\/v1\/obra_historico_conversa/, json([{ id: 1, data: '2026-12-21', categoria: 'material', texto: 'Material de teste chegou na obra.', quem: 'Fulano' }]));

  await page.goto('/engenharia/dossier-obra/DOS-TESTE/historico?dev=admin');
  await expect(page.getByText('Material de teste chegou na obra.')).toBeVisible({ timeout: 60000 });
  await expect(page.getByText('Contrato assinado').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ocultar' })).toBeVisible();
  if (process.env.FOTO) await expect(page.getByText('BEM-VINDO AO PORTAL', { exact: false })).toBeHidden({ timeout: 30000 });
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO, fullPage: true });
  expect(erros).toEqual([]);
});
