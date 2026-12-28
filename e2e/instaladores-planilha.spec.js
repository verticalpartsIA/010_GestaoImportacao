'use strict';
/* Empresas Instaladoras › Planilha. Supabase simulado COM dados; o banco real nunca é tocado. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

async function preparar(page, st) {
  await page.addInitScript(() => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Pessoa de teste', email: 'dev@localhost', iniciais: 'PT', id: 't' }));
  });
  await page.route('**/*.supabase.co/rest/v1/**', async (route) => {
    const req = route.request(); const url = new URL(req.url());
    const tabela = url.pathname.replace('/rest/v1/', ''); const m = req.method();
    const json = (s, b) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
    if (tabela === 'parceiros_colaboradores' && m !== 'GET') { st.gravado = JSON.parse(req.postData()); return json(201, []); }
    if (tabela === 'parceiros_colaboradores') {
      if (url.search.includes('whatsapp')) return st.temContato ? json(200, []) : json(400, { code: '42703', message: 'column does not exist' });
      return json(200, [
        { id: 'COLAB-1', empresa_id: 'MNT-1', nome_completo: 'Dona Exemplo', cpf: '000.000.001-00', tipo_vinculo: 'Proprietário', status: 'Ativo' },
        { id: 'COLAB-2', empresa_id: 'MNT-1', nome_completo: 'Pessoa Ajudante', tipo_vinculo: 'CLT', status: 'Ativo' },
      ]);
    }
    if (tabela === 'parceiros_instaladores') return json(200, [{ id: 'MNT-1', nome: 'Alfa Teste' }, { id: 'MNT-2', nome: 'Gama Teste', cnpj: '00.000.000/0001-00' }]);
    if (tabela === 'omie_pagamentos_cache') return json(200, [{ empresa_id: 'MNT-1', valor_pago: st.pago || 1500 }, { empresa_id: 'MNT-2', valor_pago: 200 }]);
    return route.fallback();
  });
}

test.describe('Empresas Instaladoras › Planilha', () => {
  test('o botão abre a planilha, mantém o link no F5 e salva a pessoa na própria empresa', async ({ page }) => {
    const erros = coletarErros(page);
    const st = { temContato: false };
    await preparar(page, st);
    await page.goto('/cadastros/cadastro-instaladores');
    await page.getByRole('button', { name: 'Planilha' }).click({ timeout: 90_000 });
    await expect(page).toHaveURL(/cadastro-instaladores\/planilha$/);
    const tabela = page.locator('table.ip');
    await expect(tabela.locator('tbody tr')).toHaveCount(3);
    await expect(tabela.locator('tfoot')).toContainText('1.700,00');
    await expect(tabela).toContainText('sem proprietário cadastrado');
    await page.reload();
    await expect(tabela.locator('tbody tr')).toHaveCount(3, { timeout: 60_000 });
    await page.getByRole('button', { name: 'Dona Exemplo' }).click();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect.poll(() => st.gravado?.empresa_id).toBe('MNT-1');
    expect('email' in st.gravado).toBe(false);
    expect(erros).toEqual([]);
  });

  test('depois de atualizar o Omie, a planilha aberta mostra o valor novo', async ({ page }) => {
    const st = { temContato: true };
    await preparar(page, st);
    await page.goto('/cadastros/cadastro-instaladores/planilha');
    const rodape = page.locator('table.ip tfoot');
    await expect(rodape).toContainText('1.700,00', { timeout: 90_000 });
    st.pago = 2500;
    await page.getByRole('button', { name: /Atualizar pagamentos/ }).click();
    await expect(rodape).toContainText('2.700,00');
  });

  test('com os campos no banco, o formulário grava Função, e-mail e WhatsApp', async ({ page }) => {
    const st = { temContato: true };
    await preparar(page, st);
    await page.goto('/cadastros/cadastro-instaladores/planilha');
    await page.getByRole('button', { name: 'Pessoa Ajudante' }).click({ timeout: 90_000 });
    const janela = page.locator('select').filter({ has: page.locator('option[value="Ajudante"]') }).last();
    await janela.selectOption('Ajudante');
    await page.locator('input[type="email"]').fill('pessoa@exemplo.com');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect.poll(() => st.gravado?.funcao).toBe('Ajudante');
    expect(st.gravado.email).toBe('pessoa@exemplo.com');
    expect(st.gravado.whatsapp).toBeNull();
  });
});
