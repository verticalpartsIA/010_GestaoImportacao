/* Importar contrato assinado (fase 1): percorre os 4 passos e confere o que seria enviado ao banco.
   Supabase simulado — nada toca produção. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect } = require('./fixtures');

test('importa um contrato assinado e envia os dados conferidos', async ({ page }) => {
  const pdf = path.join(os.tmpdir(), 'contrato-teste.pdf');
  fs.writeFileSync(pdf, '%PDF-1.4\n%teste\n');
  let enviado = null;
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  await page.route('**/storage/v1/object/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"x"}' }));
  await page.route('**/rest/v1/rpc/contrato_importar', (r) => {
    enviado = r.request().postDataJSON().p;
    return r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ id: 'i1', contrato_id: 'CVE-IMP-1', numero_documento: 'VPCV-1090', numero_cotacao: 1090 }) });
  });

  await page.goto('/juridico/juridico/importar?dev=admin');
  const modal = page.locator('.modal');
  await expect(modal).toContainText('Importar contrato assinado', { timeout: 45_000 });
  const campo = (rotulo) => modal.locator('label', { hasText: new RegExp('^' + rotulo, 'i') }).locator('input, select').first();

  await modal.locator('input[type=file]').first().setInputFiles(pdf);
  await campo('Desenho / Projeto').selectOption('mesmo_pdf');
  await campo('Páginas do desenho').fill('3-4');
  await modal.getByRole('button', { name: 'Avançar' }).click();

  await campo('Nº original').fill('TESTE-12/2026');
  await campo('Data da assinatura').fill('2026-12-01');
  await campo('Como foi assinado').selectOption('d4sign');
  await campo('Razão social').fill('TESTE CLAUDE (excluir)');
  await campo('CNPJ').fill('11.222.333/0001-81');
  await campo('Endereço do comprador').fill('Rua A, 1');
  await campo('Representante').fill('Fulano');
  await modal.getByPlaceholder(/cláusula de objeto/).fill('Elevador de passageiros 630 kg');
  await campo('Endereço completo de entrega').fill('Rua B, 2');
  await campo('Valor total').fill('1.000,00');
  await modal.getByPlaceholder('Vencimento ou evento').fill('assinatura');
  await modal.getByPlaceholder('Valor', { exact: true }).fill('1.000,00');
  await modal.getByRole('button', { name: 'Avançar' }).click();

  await expect(modal).toContainText('Não existe proposta no sistema');
  await modal.getByRole('button', { name: 'Avançar' }).click();

  const confirmar = modal.getByRole('button', { name: 'Confirmar importação' });
  await expect(confirmar).toBeDisabled();
  await campo('O sinal já foi pago').selectOption('nao');
  await campo('O equipamento já foi comprado').selectOption('nao');
  await confirmar.click();

  await expect.poll(() => enviado && enviado.numero_original).toBe('TESTE-12/2026');
  expect(enviado.valor_total).toBe(1000);
  expect(enviado.proposta_id).toBeNull();
  expect(enviado.arquivos.map((a) => a.papel)).toEqual(['contrato']);
  expect(enviado.arquivos[0].sha256).toMatch(/^[0-9a-f]{64}$/);
  await expect(modal).toBeHidden();
  expect(erros).toEqual([]);
});

test('Copiloto preenche e clica só no que a tela permite', async ({ page }) => {
  let pedido = null;
  let resposta = () => [];
  await page.route('**/copiloto.vpsistema.com/**', (r) => {
    pedido = r.request().postDataJSON();
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ reply: 'ok', fills: resposta(pedido.page.fields) }) });
  });
  await page.goto('/juridico/juridico/importar?dev=admin');
  const modal = page.locator('.modal');
  await expect(modal).toContainText('Copiloto nesta tela', { timeout: 45_000 });
  await page.evaluate(() => { window.VpAuth.getAccessToken = async () => 'teste'; });
  await page.locator('.vpc-bubble').click();
  const pedir = async (texto) => {
    await page.locator('.vpc-input').fill(texto);
    await page.locator('.vpc-send').click();
    await page.locator('.vpc-confirm').getByRole('button', { name: 'Aplicar' }).click();
  };
  const idx = (campos, trecho) => campos.find((c) => c.label.includes(trecho)).idx;

  resposta = (c) => [{ idx: idx(c, 'Desenho / Projeto'), value: 'mesmo_pdf' }, { idx: idx(c, 'Botão "Avançar"'), value: true }];
  await pedir('preencha e avance');
  const rotulos = () => pedido.page.fields.map((c) => c.label);
  expect(rotulos().filter((l) => l.startsWith('ARQUIVO')).length).toBe(2);
  expect(rotulos().join()).not.toMatch(/Confirmar importação|Cancelar/);
  await expect(modal).toContainText(/Nº original do contrato/i);

  resposta = (c) => [{ idx: idx(c, 'Parcela 1: valor'), value: '10,00' }, { idx: idx(c, 'Botão "+ Parcela"'), value: true }];
  await pedir('mais uma parcela');
  await expect(modal.getByPlaceholder('Valor', { exact: true })).toHaveCount(2);
  await expect(modal.getByPlaceholder('Valor', { exact: true }).first()).toHaveValue('10,00');
});
