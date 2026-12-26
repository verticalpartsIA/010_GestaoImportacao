/* O Copiloto nas telas do Jurídico: o que ele recebe como campo e o que nunca pode clicar. Supabase e Copiloto simulados. */
const { test, expect } = require('./fixtures');

async function abrir(page, caminho, pronto) {
  const pedidos = [];
  let resposta = () => [];
  await page.route('**/copiloto.vpsistema.com/**', (r) => {
    pedidos.push(r.request().postDataJSON());
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ reply: 'ok', fills: resposta(pedidos.at(-1).page.fields) }) });
  });
  await page.goto(caminho + '?dev=admin');
  await expect(page.locator(pronto).first()).toBeVisible({ timeout: 45_000 });
  await page.evaluate(() => { window.VpAuth.getAccessToken = async () => 'teste'; });
  if (await page.locator('.vpc-bubble').count()) await page.locator('.vpc-bubble').click();
  await expect(page.locator('.vpc-input')).toBeVisible();
  return {
    pedidos,
    async pedir(texto, fills) {
      resposta = fills || (() => []);
      const antes = pedidos.length;
      await page.locator('.vpc-input').fill(texto);
      await page.locator('.vpc-send').click();
      await expect.poll(() => pedidos.length).toBeGreaterThan(antes);
      if (fills) await page.locator('.vpc-confirm').getByRole('button', { name: 'Aplicar' }).click();
      return pedidos.at(-1).page.fields;
    },
  };
}

const PROIBIDO = /Gerar e enviar|Salvar|Excluir|Remover|Anular|Rescindir|Dar aval|Reprovar|Confirmar|Pedir aval|WhatsApp|Copiar link/;

test('Contrato Instalador: vê os campos, escolhe opções e avança; não envia', async ({ page }) => {
  const c = await abrir(page, '/juridico/contrato-instalador/novo', '.ci-stepbar-item');
  const campos = await c.pedir('o que você vê?');
  const rotulos = campos.map((f) => f.label);
  console.log('INSTALADOR', JSON.stringify(rotulos));
  expect(rotulos.join(' | ')).toContain('Botão "Avançar →"');
  expect(rotulos.join(' | ')).not.toMatch(PROIBIDO);
  const idx = (l) => campos.find((f) => f.label.includes(l)).idx;
  await c.pedir('vá para o passo 2', () => [{ idx: idx('passo "2'), value: true }]);
  await expect(page.locator('.ci-stepbar-item').nth(1)).toHaveClass(/is-active/);
  const passo2 = (await c.pedir('e agora?')).map((f) => f.label);
  expect(passo2.join(' | ')).toContain('CNPJ');
  expect(passo2.join(' | ')).not.toMatch(PROIBIDO);
  console.log('INSTALADOR-2', JSON.stringify(passo2));
});

test('Contrato de Venda: vê os campos e o contrato; não envia', async ({ page }) => {
  const c = await abrir(page, '/juridico/contrato-venda-equipamentos/novo', '.ci-stepbar-item');
  const rotulos = (await c.pedir('o que você vê?')).map((f) => f.label);
  console.log('VENDA', JSON.stringify(rotulos));
  expect(rotulos.join(' | ')).toContain('Razão social');
  expect(rotulos.join(' | ')).not.toMatch(PROIBIDO);
});

for (const [nome, caminho, pronto] of [['Contratos & Minutas', '/juridico/juridico', '.grid-4'], ['Aval Jurídico', '/juridico/aval-juridico', 'main.main']]) {
  test(`${nome}: nenhum botão de decisão`, async ({ page }) => {
    const c = await abrir(page, caminho, pronto);
    const rotulos = (await c.pedir('o que você vê?')).map((f) => f.label);
    console.log(caminho, JSON.stringify(rotulos));
    expect(rotulos.join(' | ')).not.toMatch(PROIBIDO);
  });
}
