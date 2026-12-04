'use strict';
/* Embarques Aéreo (7.12): regimes Formal e Courier, abas por regime, cotações simples (sem limite de quatro,
   uma só contratada) e a URL da aba. Supabase simulado (e2e/helpers.js): sem leitura/escrita real. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

const aba = (page, nome) => page.locator('.tabs .tab', { hasText: nome });

test.describe('Embarques Aéreo', () => {
  test('Courier: fluxo curto, sem Aduaneiro/Faturamento, cotações sem limite e uma só contratada', async ({ page }) => {
    const erros = coletarErros(page);
    await page.goto('/gestao-importacao/embarques-aereo');
    await expect(page.getByRole('heading', { name: 'Embarques Aéreo' })).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: /Novo — Courier/i }).click();

    // abas do courier: sem Aduaneiro e sem Faturamento
    for (const n of ['Identificação', 'Pagamentos', 'Frete aéreo', 'Embarque', 'Entrega']) await expect(aba(page, n)).toHaveCount(1);
    await expect(aba(page, 'Aduaneiro')).toHaveCount(0);
    await expect(aba(page, 'Faturamento')).toHaveCount(0);

    // etapas do courier
    const etapa = page.locator('label', { hasText: /^Etapa$/ }).locator('..').locator('select');
    await expect(etapa).toHaveValue('Cotação');
    await expect(etapa.locator('option')).toHaveText(['Cotação', 'Contratado', 'Em trânsito', 'Entregue']);

    // aba Frete aéreo na URL; cinco cotações (não há limite de quatro)
    await aba(page, 'Frete aéreo').click();
    await expect(page).toHaveURL(/\/embarques-aereo\/frete$/);
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: /Nova cotação/i }).click();
    await expect(page.getByText('Cotação 5', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Nova cotação/i })).toBeEnabled();

    // uma só contratada: marcar a 2ª tira a marca da 1ª; clicar de novo desmarca
    const marcar = page.getByRole('button', { name: /Marcar como contratada/i });
    await marcar.nth(0).click();
    await expect(page.getByText('✔ Contratada')).toHaveCount(1);
    await page.getByRole('button', { name: /Marcar como contratada/i }).nth(0).click(); // agora a 2ª vira a contratada
    await expect(page.getByText('✔ Contratada')).toHaveCount(1);
    await page.getByRole('button', { name: /Contratada \(desmarcar\)/i }).click();
    await expect(page.getByText('✔ Contratada')).toHaveCount(0);

    // courier: campo do valor pago à transportadora; sem anexo antes de salvar
    await expect(page.getByText(/Valor pago à transportadora/)).toBeVisible();
    await expect(page.getByText('Salve o embarque para anexar arquivos.').first()).toBeVisible();

    // aba Embarque do courier: tem AWB e não tem companhia aérea nem voo
    await aba(page, 'Embarque').click();
    await expect(page).toHaveURL(/\/embarques-aereo\/embarque$/);
    await expect(page.getByText('AWB (Air Waybill)')).toBeVisible();
    await expect(page.getByText('Companhia aérea')).toHaveCount(0);
    await expect(page.getByText('Nº do voo')).toHaveCount(0);

    // voltar à Identificação limpa o sufixo da URL
    await aba(page, 'Identificação').click();
    await expect(page).toHaveURL(/\/embarques-aereo$/);
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Formal: sete abas, IATA normaliza e salvar sem nome mostra o erro (nada é gravado)', async ({ page }) => {
    const erros = coletarErros(page);
    await page.goto('/gestao-importacao/embarques-aereo');
    await page.getByRole('button', { name: /Novo — Formal/i }).click({ timeout: 60_000 });

    for (const n of ['Identificação', 'Pagamentos', 'Frete aéreo', 'Embarque', 'Aduaneiro', 'Faturamento', 'Entrega']) await expect(aba(page, n)).toHaveCount(1);

    await aba(page, 'Embarque').click();
    await expect(page.getByText('Companhia aérea')).toBeVisible();
    const origem = page.locator('label', { hasText: 'Aeroporto de origem (IATA)' }).locator('..').locator('input');
    await origem.fill('gru12');
    await expect(origem).toHaveValue('GRU');
    await expect(page.getByText(/contêiner|free time/i)).toHaveCount(0);

    await aba(page, 'Aduaneiro').click();
    await expect(page.getByText('DUIMP', { exact: true })).toBeVisible();

    // sem nome: a validação barra e mostra o motivo
    await page.getByRole('button', { name: /Criar embarque/i }).click();
    await expect(page.getByText('Informe o nome do embarque.')).toBeVisible();

    await aba(page, 'Identificação').click();
    expect(erros, erros.join('\n')).toEqual([]);
  });
});
