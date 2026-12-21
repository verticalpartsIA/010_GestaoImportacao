'use strict';
/* Nova obra (cadastro manual) — módulo 9, 9.1.10. Supabase é simulado (leitura vazia, escrita 403): o teste confere que o botão
   aparece com a alçada (?dev=admin faz o dev local ser Administrador), que a janela abre pela URL (?nova=1) e sobrevive ao F5, e que gravar
   sem preencher mostra os erros de validação em vez de gravar. Não grava nada em banco. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

test('Nova obra (manual): botão, janela pela URL e validação sem gravar', async ({ page }) => {
  test.setTimeout(90000);
  const erros = coletarErros(page);
  await page.goto('/engenharia/status-obras?dev=admin');
  const botao = page.getByRole('button', { name: /Nova obra \(manual\)/ });
  await expect(botao).toBeVisible({ timeout: 60000 });
  await botao.click();
  await expect(page).toHaveURL(/nova=1/);
  await expect(page.getByText('Nova obra (cadastro manual)')).toBeVisible();

  // F5: a janela volta aberta (estado na URL, Art. 22)
  await page.reload();
  await expect(page.getByText('Nova obra (cadastro manual)')).toBeVisible({ timeout: 60000 });

  // Gravar sem preencher: mostra os erros e não fecha a janela
  await page.getByRole('button', { name: 'Gravar obra' }).click();
  await expect(page.getByText(/Escolha o cliente na busca do cadastro/)).toBeVisible();
  await expect(page.getByText(/Informe o nome da obra/)).toBeVisible();
  await expect(page.getByText(/Equipamento 1: informe a descrição/)).toBeVisible();
  await expect(page.getByText('Nova obra (cadastro manual)')).toBeVisible();

  // Cancelar fecha e limpa a URL
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page).not.toHaveURL(/nova=1/);
  expect(erros).toEqual([]);
});
