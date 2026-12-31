'use strict';
/* Comercial | Pré-venda › Consulta de Preços (4.7). Supabase simulado com dados inventados; o banco real nunca é tocado. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

const linha = (o) => ({ cliente_codigo: 1, cliente: 'Cliente Alfa', do_cliente: false, codigo: 'EX-1', descricao: 'Roldana de exemplo', tipo: null, unidade: 'PC',
  quantidade: 4, preco: 100, ipi: 10, data: new Date().toISOString().slice(0, 10), nf: '123', vendedor: 'Vendedor 1', pedido_em: null, ...o });

async function preparar(page, st) {
  await page.addInitScript(() => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Pessoa Teste', email: 'pessoa.teste@exemplo.com', iniciais: 'PT', id: 't' }));
  });
  await page.route('**/*.supabase.co/rest/v1/rpc/consulta_precos_*', async (route) => {
    const nome = new URL(route.request().url()).pathname.split('/rpc/')[1];
    const corpo = JSON.parse(route.request().postData() || '{}');
    st.chamadas.push([nome, corpo]);
    const json = (s, b) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
    if (nome === 'consulta_precos_acesso') return json(200, st.acesso);
    if (nome === 'consulta_precos_clientes') return json(200, [{ codigo: 7, nome: 'Cliente Escolhido', uf: 'SP' }]);
    if (nome === 'consulta_precos_custos') return st.acesso === 'restrito' ? json(200, [{ codigo: 'EX-1', fornecedor: 'Fornecedor Exemplo', custo: 12.5, data: '2026-05-01' }]) : json(403, { message: 'Custo e fornecedor são restritos.' });
    return json(200, st.resposta);
  });
}
const abrir = async (page, url) => { await page.goto(url); await page.locator('.cp, [data-testid="cp-sem-acesso"]').first().waitFor({ timeout: 90_000 }); };

test('vendedor busca, escolhe o cliente e vê "Nunca comprou" na primeira linha, sem custo nem fornecedor', async ({ page }) => {
  const erros = coletarErros(page);
  const st = { acesso: 'vendedor', chamadas: [], resposta: { situacao: 'ok', total: 3, atualizado_em: '2026-12-31T06:35:00Z', linhas: [
    linha({ preco: 200 }), linha({ cliente_codigo: 2, cliente: 'Cliente Beta', preco: 150, data: '2020-01-01' }), linha({ cliente_codigo: 3, cliente: 'Cliente Gama', preco: null, ipi: null, data: null, nf: null, pedido_em: '2026-12-01' })] } };
  await preparar(page, st);
  await abrir(page, '/comercial/consulta-precos');
  await expect(page.locator('.sidebar')).toContainText('Consulta de Preços');
  await page.getByLabel('Produto: nome ou código').fill('roldana');
  const linhas = page.getByTestId('cp-tabela').locator('tbody tr');
  await expect(linhas).toHaveCount(3);
  await expect(linhas.nth(1)).toContainText('Preço defasado. Procure outra fonte.');
  await expect(linhas.nth(2)).toContainText('Vendido, nota ainda não emitida');
  await expect(page).toHaveURL(/\?q=roldana/);
  await page.getByLabel('Cliente (opcional)').fill('escolh');
  await page.getByRole('button', { name: /Cliente Escolhido/ }).click();
  await expect(linhas).toHaveCount(4);
  await expect(linhas.first()).toContainText('Cliente Escolhido');
  await expect(linhas.first()).toContainText('Nunca comprou');
  await expect(page.getByTestId('cp-restrito')).toHaveCount(0);
  expect(st.chamadas.some(([n]) => n === 'consulta_precos_custos')).toBe(false);
  expect(erros).toEqual([]);
});

test('lista restrita vê fornecedor e custo da última compra', async ({ page }) => {
  await preparar(page, { acesso: 'restrito', chamadas: [], resposta: { situacao: 'ok', total: 1, linhas: [linha({})] } });
  await abrir(page, '/comercial/consulta-precos?q=roldana');
  await expect(page.getByTestId('cp-restrito')).toContainText('Fornecedor Exemplo');
  await expect(page.getByTestId('cp-restrito')).toContainText('R$ 12,50');
});

test('produto que não existe e produto sem venda têm respostas diferentes', async ({ page }) => {
  const st = { acesso: 'vendedor', chamadas: [], resposta: { situacao: 'nao_existe', total: 0, linhas: [], cadastro: [] } };
  await preparar(page, st);
  await abrir(page, '/comercial/consulta-precos?q=foguete');
  await expect(page.locator('.cp-aviso')).toContainText('Não temos este produto.');
  st.resposta = { situacao: 'nunca_vendido', total: 0, linhas: [], cadastro: [{ codigo: 'P-1', descricao: 'Placa', preco: 900 }] };
  await page.getByLabel('Produto: nome ou código').fill('placa');
  await expect(page.locator('.cp-aviso')).toContainText('R$ 900,00');
  await expect(page.locator('.cp-aviso')).not.toContainText('Não temos este produto.');
});

test('sem acesso: a tela não abre e o item não aparece no menu', async ({ page }) => {
  await preparar(page, { acesso: null, chamadas: [], resposta: {} });
  await abrir(page, '/comercial/consulta-precos');
  await expect(page.getByTestId('cp-sem-acesso')).toBeVisible();
  await expect(page.locator('.sidebar')).not.toContainText('Consulta de Preços');
});
