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

test('aplica várias opções e o botão juntos', async ({ page }) => {
  const c = await abrir(page, '/juridico/contrato-venda-equipamentos/novo', '.ci-stepbar-item');
  await page.locator('.ci-stepbar-item').nth(4).click();
  const campos = await c.pedir('o que você vê?');
  const opcoes = campos.filter((f) => f.label.startsWith('Opção')).slice(0, 2);
  expect(opcoes.length).toBe(2);
  const antes = await page.locator('.cv-check-row.on').count();
  await c.pedir('marque as duas', () => opcoes.map((o) => ({ idx: o.idx, value: true })));
  await expect.poll(() => page.locator('.cv-check-row.on').count()).not.toBe(antes);
});

test('se a pessoa muda de passo antes do Aplicar, o "Avançar" não vira "Gerar e enviar"', async ({ page }) => {
  const c = await abrir(page, '/juridico/contrato-instalador/novo', '.ci-stepbar-item');
  const passos = page.locator('.ci-stepbar-item');
  await passos.nth(4).click();
  const campos = await c.pedir('o que você vê?');
  const avancar = campos.find((f) => f.label.includes('Avançar')).idx;
  await page.route('**/copiloto.vpsistema.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ reply: 'ok', fills: [{ idx: avancar, value: true }] }) }));
  await page.locator('.vpc-input').fill('avance');
  await page.locator('.vpc-send').click();
  await expect(page.locator('.vpc-confirm')).toBeVisible();
  await passos.nth(5).click();
  await page.locator('.vpc-confirm').getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.locator('.vpc-confirm')).toHaveCount(0);
  await expect(passos.nth(5)).toHaveClass(/is-active/);
  await expect(page.locator('.ci-field-err')).toHaveCount(0);
});
