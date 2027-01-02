'use strict';
/* Gestão Importação › Compras: pendentes e a caminho (7.1). Supabase simulado com dados inventados; o banco real nunca é tocado. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

const itens = (n) => Array.from({ length: n }, (_, i) => ({ codigo: 'EX-' + (i + 1), descricao: 'Peça de exemplo ' + (i + 1), quantidade: '10', unidade: 'un' }));
const pi = (o) => ({ id: o.numero, status: 'Em andamento', criada: '2030-01-02', abertura: '2030-01-02', pagamento: '2030-01-10', prontidao: null, forn: 1, teste: false, lote: null, itens: itens(2), embarque: null, ...o });
const DADOS = {
  hoje: '2030-03-15', feriados: [], solicitacoes: [], contadores: { ims: 1, embarques: 2 }, notas_em: '2030-03-15T10:00:00Z',
  lotes: [{ id: 'l1', numero: 'COTV-9001', status: 'rascunho', criado: '2030-03-01', enviado: null, aprovado: null, teste: false, itens: itens(3) }],
  pis: [
    pi({ numero: 'PI-NO-PRAZO', embarque: { id: 'e1', tipo: 'maritimo', numero: '90', etapa: 'Embarque', eta_informada: null, eta_rastreio: '2030-04-01', rastreio_em: '2030-03-14', chegou_em: null, entrega: null } }),
    pi({ numero: 'PI-RISCO', itens: [{ codigo: 'EX-9', descricao: 'Motor de exemplo', quantidade: '1', unidade: 'un' }], embarque: { id: 'e2', tipo: 'maritimo', numero: '91', etapa: 'Embarque', eta_informada: '2030-06-01', eta_rastreio: null, rastreio_em: null, chegou_em: null, entrega: null } }),
  ],
  notas: [],
};

async function preparar(page, resposta) {
  await page.addInitScript(() => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Pessoa Teste', email: 'pessoa.teste@exemplo.com', iniciais: 'PT', id: 't' }));
  });
  await page.route('**/*.supabase.co/rest/v1/rpc/compras_acompanhamento', (route) => route.fulfill({ status: resposta.status, contentType: 'application/json', body: JSON.stringify(resposta.corpo) }));
}
const abrir = async (page, url = '/gestao-importacao/gi-painel') => { await page.goto(url); await page.locator('[data-testid="ac-pronta"], [data-testid="ac-erro"]').first().waitFor({ timeout: 90_000 }); };

test('mostra o que falta comprar e o que está a caminho, o mais urgente primeiro, e abre os itens', async ({ page }) => {
  const erros = coletarErros(page);
  await preparar(page, { status: 200, corpo: DADOS });
  await abrir(page);
  await expect(page.locator('.sidebar')).toContainText('Pendentes e a caminho');
  await expect(page.getByTestId('ac-pendentes').getByTestId('ac-linha')).toContainText(['COTV-9001']);
  await expect(page.getByTestId('ac-pendentes')).toContainText('Enviar aos fornecedores');
  const receber = page.getByTestId('ac-receber').getByTestId('ac-linha');
  await expect(receber).toHaveCount(2);
  await expect(receber.nth(0)).toContainText('PI-RISCO');
  await expect(receber.nth(0)).toContainText(/Deve atrasar 31 dias/i);
  await expect(receber.nth(1)).toContainText('10/04/2030');
  await expect(receber.nth(1)).toContainText('pelo rastreio');
  await receber.nth(1).getByRole('button', { name: /PI-NO-PRAZO/ }).click();
  await expect(page.locator('.ac-itens')).toContainText('Peça de exemplo 1');
  expect(erros).toEqual([]);
});

test('filtro e busca ficam no endereço da página', async ({ page }) => {
  await preparar(page, { status: 200, corpo: DADOS });
  await abrir(page);
  await page.getByRole('button', { name: 'Atrasadas ou em risco', exact: true }).click();
  await expect(page).toHaveURL(/ver=risco/);
  await expect(page.getByTestId('ac-receber').getByTestId('ac-linha')).toHaveCount(1);
  await page.getByLabel('Buscar compra').fill('motor');
  await expect(page).toHaveURL(/q=motor/);
  await expect(page.getByTestId('ac-pendentes')).toHaveCount(0);
});

test('sem acesso e falha de leitura têm avisos diferentes, e falha nunca vira zero', async ({ page }) => {
  const r = { status: 403, corpo: { code: '42501', message: 'Sem acesso ao acompanhamento de compras.' } };
  await preparar(page, r);
  await abrir(page);
  await expect(page.getByTestId('ac-erro')).toContainText('Você ainda não tem acesso a esta tela');
  r.status = 500; r.corpo = { code: 'XX000', message: 'banco fora do ar' };
  await abrir(page);
  await expect(page.getByTestId('ac-erro')).toContainText('Não consegui ler as compras');
  r.status = 200; r.corpo = DADOS;
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByTestId('ac-pronta')).toBeVisible();
});

test('no celular a página não rola para o lado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await preparar(page, { status: 200, corpo: DADOS });
  await abrir(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
