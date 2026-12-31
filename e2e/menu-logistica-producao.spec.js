'use strict';
/* Menu "Logística e Produção" (31/12/2026, etapa 1 da limpeza do menu). Supabase simulado: nada toca o banco de produção. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

const MENU = ['Pedidos com Quadro', 'Separação', 'Separação PV QC', 'Separação FAB QC', 'PCP', 'Fabricação QC', 'Fabricação Corrimão', 'Fabricação Corte', 'Expedição', 'Etiquetas', 'Almoxarifado', 'Produtos e Estrutura', 'Relatórios'];

async function abrir(page, url, gruposAlocados) {
  await page.addInitScript((g) => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Teste Menu', email: 'menu.teste@exemplo.com.br', iniciais: 'TM', id: 't', gruposAlocados: g }));
  }, gruposAlocados);
  await page.goto(url);
  await expect(page.locator('.app .main')).toBeVisible({ timeout: 45_000 });
}
const grupo = (page) => page.locator('.sidebar__group', { hasText: 'Logística e Produção' });

test('Logística Interna vê um grupo só, com 13 itens', async ({ page }) => {
  await abrir(page, '/logistica/separacao', ['Logística Interna']);
  await expect(grupo(page).locator('.nav-item__label')).toHaveText(MENU);
  for (const antigo of ['Logística Interna', 'Fabricação', 'Quadros de Comando']) await expect(page.locator('.sidebar__group-label__text > span').getByText(antigo, { exact: true })).toHaveCount(0);
});

test('só Quadros de Comando não ganha tela de estoque nem de fabricação', async ({ page }) => {
  await abrir(page, '/quadros-de-comando/quadros-pedidos', ['Quadros de Comando']);
  await expect(grupo(page).locator('.nav-item__label')).toHaveText(['Pedidos com Quadro', 'Separação PV QC', 'Separação FAB QC', 'Fabricação QC', 'Calculadora de Cabos']);
  await grupo(page).getByText('Calculadora de Cabos').click();
  await expect(page).toHaveURL(/quadros-calculadora-cabos/);
  await expect(page.locator('.pe-abas')).toHaveCount(0);
});

test('Produtos e Estrutura: abas, filtro que leva a busca e Voltar', async ({ page }) => {
  const erros = coletarErros(page);
  await abrir(page, '/logistica/separacao', ['Logística Interna']);
  await grupo(page).getByText('Produtos e Estrutura').click();
  await expect(page.locator('.pe-abas .tab')).toHaveCount(4);
  await page.getByPlaceholder('Buscar código ou descrição…').fill('cabo');
  await page.getByRole('button', { name: 'Matérias-primas' }).click();
  await expect(page).toHaveURL(/cadastro-materias-primas/);
  await expect(page.getByPlaceholder('Buscar código ou descrição…')).toHaveValue('cabo');
  await page.locator('.pe-abas .tab', { hasText: 'Simulação' }).click();
  await expect(page).toHaveURL(/simulacao-producao/);
  await page.goBack();
  await expect(page).toHaveURL(/cadastro-materias-primas/);
  await expect(grupo(page).locator('.nav-item.is-active .nav-item__label')).toHaveText(['Produtos e Estrutura']);
  expect(erros).toEqual([]);
});

test('links antigos abrem na aba certa e Carga Máquina abre pela busca', async ({ page }) => {
  await abrir(page, '/logistica/montagem-produto/lista-de-fios', ['Logística Interna']);
  await expect(page.getByRole('heading', { name: /Lista de fios/ })).toBeVisible();
  await expect(page.locator('.pe-abas .is-active')).toHaveText('Estrutura e custo');
  await page.keyboard.press('Control+k');
  const caixa = page.getByRole('dialog', { name: 'Ir para uma tela' });
  await expect(caixa).toBeVisible();
  await page.keyboard.type('carga');
  await expect(caixa.getByRole('option', { name: /Carga Máquina/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/logistica\/carga-maquina/);
});

test('no celular a barra de abas rola dentro dela, sem alargar a página', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page, '/logistica/simulacao-producao', ['Logística Interna']);
  const abas = page.locator('.pe-abas');
  await expect(abas).toBeVisible();
  const caixa = await abas.boundingBox();
  const area = await page.locator('.app .main').boundingBox();
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(area.x + area.width + 1);
  await abas.locator('.tab', { hasText: 'Calculadora de cabos' }).click();
  await expect(page).toHaveURL(/quadros-calculadora-cabos/);
});

/* Clica nos 13 itens e nas 4 abas, um por um: cada tela tem que abrir, acender no menu e não dar erro de JavaScript. */
for (const [nome, tamanho] of [['computador', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]]) {
  test(`${nome}: clicar em cada item do menu e em cada aba abre a tela sem erro`, async ({ page }) => {
    test.setTimeout(180_000);
    const erros = coletarErros(page);
    await page.setViewportSize(tamanho);
    await abrir(page, '/logistica/separacao', ['Logística Interna']);
    const quebrou = page.getByText('Erro ao carregar o VP Gestão');
    const itens = grupo(page).locator('.nav-item');
    await expect(itens).toHaveCount(MENU.length);
    for (let i = 0; i < MENU.length; i++) {
      await itens.nth(i).click();
      await expect(itens.nth(i), MENU[i]).toHaveClass(/is-active/);
      await page.waitForLoadState('networkidle').catch(() => {});
      await expect(quebrou, MENU[i]).toHaveCount(0);
      expect(erros, `${MENU[i]}: ${erros.join(' | ')}`).toEqual([]);
    }
    await itens.nth(MENU.indexOf('Produtos e Estrutura')).click();
    for (const aba of ['Estrutura e custo', 'Simulação', 'Calculadora de cabos', 'Itens']) {
      await page.locator('.pe-abas .tab', { hasText: aba }).click();
      await expect(page.locator('.pe-abas .is-active')).toHaveText(aba);
      await page.waitForLoadState('networkidle').catch(() => {});
      await expect(quebrou, aba).toHaveCount(0);
      expect(erros, `${aba}: ${erros.join(' | ')}`).toEqual([]);
    }
  });
}
