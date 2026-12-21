'use strict';
/* Checklist de obra personalizável (módulo 9). Banco simulado: confere a tela de modelos, a aba Acompanhamento de Obra
   ("Não se aplica" com o percentual antes/depois) e o link público, que esconde o que não se aplica. Nada é gravado. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

/* Dois elevadores numa obra, como no aeroporto de Curitiba. */
const doisElevadores = [{ id: 'E1', descricao: 'Elevador do saguão', numero_serie: null }, { id: 'E2', descricao: 'Elevador panorâmico', numero_serie: null }];
const porElevador = ['E1', 'E2'].flatMap((eq, i) => ['Remoção do quadro antigo', 'Troca do cabo de manobra'].map((texto, j) => {
  const id = `${eq}-${j}`;
  return { id: 's' + id, item_id: id, flegado: j === 0, flegado_em: j === 0 ? '2026-12-20T12:00:00Z' : null, aplica: true, fotos: [], acompanhamento_obra_itens: { id, texto, ordem: j + 1, peso: 1, dossier_id: 'DOS-T', equipamento_id: eq } };
}));

const item = (n, texto) => ({ id: 'i' + n, texto, ordem: n, peso: 1, dossier_id: 'DOS-T' });
const linha = (n, texto, extra) => ({ id: 's' + n, dossier_id: 'DOS-T', item_id: 'i' + n, flegado: false, aplica: true, fotos: [], acompanhamento_obra_itens: item(n, texto), ...extra });
const STATUS = [
  linha(1, 'Remoção do quadro antigo', { flegado: true, flegado_em: '2026-12-20T12:00:00Z' }),
  linha(2, 'Troca da fiação da máquina'),
  linha(3, 'Troca do cabo de manobra'),
  linha(4, 'Troca das folhas de porta', { aplica: false, na_motivo: 'porta nova' }),
];
const MODELOS = [{ id: 'm1', nome: 'Troca de quadro de comando', ativo: true, acompanhamento_obra_modelo_itens: [{ ordem: 1, texto: 'Remoção do quadro antigo', peso: 1 }, { ordem: 2, texto: 'Troca do cabo de manobra', peso: 1 }] }];
const DOSSIE = { id: 'DOS-T', client_name: 'Cliente Teste', building_name: 'Obra Teste', equip_type: 'elevador', status_master: 'Instalação' };

async function simular(page, { status = STATUS, equipamentos = [] } = {}) {
  await page.route(/\.supabase\.co\/rest\/v1\//, async (route) => {
    const req = route.request();
    const tabela = new URL(req.url()).pathname.replace('/rest/v1/', '');
    const json = (b) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (tabela === 'rpc/public_diario_obter') return json({ link: { dossier_id: 'DOS-T' }, dossier: DOSSIE, status, lancamentos: [], equipamentos });
    if (req.method() !== 'GET') return route.fallback();
    const um = (req.headers().accept || '').includes('vnd.pgrst.object');
    const dados = {
      dossier_obra: [DOSSIE], acompanhamento_obra_status: status, acompanhamento_obra_modelos: MODELOS, equipamentos_obra: equipamentos,
      acompanhamento_obra_links: [{ dossier_id: 'DOS-T', token: 'tokendeteste123' }],
    }[tabela];
    if (!dados) return route.fallback();
    return json(um ? dados[0] : dados);
  });
}

test('Modelos de Checklist: lista, edição pela URL e validação', async ({ page }) => {
  test.setTimeout(90000);
  const erros = coletarErros(page);
  await simular(page);
  await page.goto('/engenharia/checklists-obra?dev=admin');
  await expect(page.getByText('Troca de quadro de comando')).toBeVisible({ timeout: 60000 });
  await page.getByRole('button', { name: 'Editar' }).click();
  await expect(page).toHaveURL(/checklists-obra\/m1/);
  await expect(page.getByRole('textbox', { name: 'Tarefa 1', exact: true })).toHaveValue('Remoção do quadro antigo');
  await page.getByRole('textbox', { name: 'Tarefa 1', exact: true }).fill('');
  await page.getByRole('button', { name: 'Salvar modelo' }).click();
  await expect(page.getByRole('alert')).toContainText('Tarefa 1: escreva');
  expect(erros).toEqual([]);
});

test('Dossiê: "Não se aplica" mostra o percentual antes e depois e exige motivo', async ({ page }) => {
  test.setTimeout(90000);
  const erros = coletarErros(page);
  await simular(page);
  await page.goto('/engenharia/dossier-obra/DOS-T/acompanhamento-obra?dev=admin');
  await expect(page.getByText('Checklist (1/3)')).toBeVisible({ timeout: 60000 });
  await expect(page.getByText(/Não se aplica — porta nova/)).toBeVisible();
  await page.getByRole('button', { name: 'Não se aplica', exact: true }).first().click();
  await expect(page.getByText('Progresso da obra:')).toContainText('33% → 50%');
  await expect(page.getByRole('alert')).toContainText('parcela de metade');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'informe o motivo' })).toBeVisible();
  expect(erros).toEqual([]);
});

test('Dossiê sem checklist: o operador marca as tarefas uma única vez', async ({ page }) => {
  test.setTimeout(90000);
  const erros = coletarErros(page);
  await simular(page, { status: [], equipamentos: doisElevadores });
  await page.goto('/engenharia/dossier-obra/DOS-T/acompanhamento-obra?dev=admin');
  await page.getByLabel('Modelo de checklist').selectOption('m1', { timeout: 60000 });
  const confirmar = page.getByRole('button', { name: /Confirmar checklist da obra/ });
  await expect(confirmar).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Troca do cabo de manobra' }).check();
  await expect(confirmar).toHaveText(/1 de 2/);
  await expect(page.getByText('vale para os 2 elevadores')).toBeVisible();
  expect(erros).toEqual([]);
});

test('Dois elevadores: um bloco por elevador no Dossiê e escolha no link do montador', async ({ page }) => {
  test.setTimeout(90000);
  const erros = coletarErros(page);
  await simular(page, { status: porElevador, equipamentos: doisElevadores });
  await page.goto('/engenharia/dossier-obra/DOS-T/acompanhamento-obra?dev=admin');
  const bloco = page.getByRole('button', { name: /Elevador panorâmico/ });
  await expect(bloco).toBeVisible({ timeout: 60000 });
  await expect(bloco).toContainText('E2 · Elevador panorâmico');
  await bloco.click();
  await expect(page.getByRole('button', { name: 'Não se aplica', exact: true })).toHaveCount(1);

  await page.goto('/diario-obra/tokendeteste123');
  await expect(page.getByText('Em qual elevador você trabalhou?')).toBeVisible({ timeout: 60000 });
  // Tela de escolha: conta a obra inteira e não diz que está sem tarefas
  await expect(page.getByText('2/4 atividades feitas')).toBeVisible();
  await expect(page.getByText(/ainda não foram cadastradas/)).toHaveCount(0);

  // Marcado num elevador não vai junto ao trocar para o outro, e continua guardado
  await page.getByRole('button', { name: /Elevador do saguão/ }).click();
  await page.getByRole('checkbox').nth(1).check();
  await expect(page.getByRole('button', { name: 'Enviar (1)' })).toBeVisible();
  await page.getByText('← Trocar de elevador').click();
  await page.getByRole('button', { name: /Elevador panorâmico/ }).click();
  await expect(page).toHaveURL(/e=E2/);
  await expect(page.getByRole('button', { name: 'Enviar (0)' })).toBeDisabled();
  await expect(page.getByText('1/2 atividades feitas')).toBeVisible();
  await expect(page.getByText(/E2 · Elevador panorâmico · 50%/)).toBeVisible();
  await expect(page.getByText('Cliente: Cliente Teste')).toBeVisible();
  await expect(page.getByText('Troca do cabo de manobra')).toHaveCount(1);
  await page.reload();
  await expect(page.getByText('← Trocar de elevador')).toBeVisible({ timeout: 60000 });
  expect(erros).toEqual([]);
});

test('Link do montador não mostra o que não se aplica', async ({ page }) => {
  test.setTimeout(90000);
  const erros = coletarErros(page);
  await simular(page);
  await page.goto('/diario-obra/tokendeteste123');
  await expect(page.getByText('1/3 atividades feitas')).toBeVisible({ timeout: 60000 });
  await expect(page.getByText('Troca do cabo de manobra')).toBeVisible();
  await expect(page.getByText('Troca das folhas de porta')).toHaveCount(0);
  expect(erros).toEqual([]);
});
