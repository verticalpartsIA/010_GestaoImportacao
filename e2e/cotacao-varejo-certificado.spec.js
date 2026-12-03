'use strict';
/* Portal do fornecedor (Cotações de Varejo): item que exige certificado ganha a caixa "I have the certificate".
   Marcar abre o pop-up de compromisso (em inglês); só "I agree" confirma; o envio leva tem_certificado.
   Supabase simulado: as RPCs do portal são respondidas aqui (nada toca produção). */
const { test, expect } = require('./fixtures');

const DADOS = {
  convite: { id: 'c1', fornecedor_nome: 'Fornecedor Teste', moeda: 'USD', status: 'enviado', rodada: 1, respondido_em: null },
  lote: { numero: 'COTV-TESTE', status: 'em_cotacao', encerrado: false },
  itens: [{ id: 'i1', codigo: 'ABC-1', descricao: 'Bolt', unidade: 'pcs', quantidade: 10, obs_vp: null, foto_url: null, foto_url2: null, fotos_manuais: [], exige_certificado: true }],
  respostas: [],
};

test.describe('Portal do fornecedor › certificado', () => {
  test('marcar "tenho o certificado" abre o pop-up e o envio leva o aceite', async ({ page }) => {
    let enviado = null;
    await page.route('**/rest/v1/rpc/public_ivc_obter', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DADOS) }));
    await page.route('**/rest/v1/rpc/public_ivc_responder', (r) => { enviado = JSON.parse(r.request().postData() || '{}'); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, itens: 1 }) }); });
    await page.route('**/rest/v1/rpc/public_ivc_visualizado', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
    await page.route('**/rest/v1/rpc/public_ivc_tratativas_listar', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/cotacao-varejo/e2e-token-certificado');

    await expect(page.getByText('Certificate required', { exact: true })).toBeVisible({ timeout: 60_000 });
    await page.locator('input[placeholder="USD"]').first().fill('2.5');

    // sem sinalizar: o envio é recusado na tela
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /Send quotation/i }).click();
    await expect(page.getByText(/Certificate: please tick/)).toBeVisible();
    expect(enviado).toBeNull();

    // marcar abre o pop-up com o texto de compromisso; cancelar desmarca
    const caixa = page.getByLabel('I have the certificate');
    await caixa.click();
    await expect(page.getByText('By confirming that you possess the required certificate, you agree to provide it to VerticalParts.', { exact: false })).toBeVisible();
    await expect(page.getByText('Failure to provide the certificate may result in the cancellation of your purchase, even if your quote has already been approved.')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(caixa).not.toBeChecked();

    // aceitar confirma
    await caixa.click();
    await page.getByRole('button', { name: 'I agree' }).click();
    await expect(caixa).toBeChecked();

    await page.getByRole('button', { name: /Send quotation/i }).click();
    await expect(page.getByText('Thank you! Your quotation was received.')).toBeVisible();
    expect(enviado.p_respostas[0].tem_certificado).toBe(true);
    expect(enviado.p_respostas[0].certificado_url).toBeNull();
  });

  test('planilha com has_certificate=yes abre o pop-up de compromisso; Cancel não marca e I agree marca', async ({ page }) => {
    await page.route('**/rest/v1/rpc/public_ivc_obter', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DADOS) }));
    await page.route('**/rest/v1/rpc/public_ivc_visualizado', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
    await page.route('**/rest/v1/rpc/public_ivc_tratativas_listar', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/cotacao-varejo/e2e-token-planilha');
    await expect(page.getByText('Certificate required', { exact: true })).toBeVisible({ timeout: 60_000 });
    const csv = 'ref,description,qty_needed,unit,certificate_required,has_certificate,unit_price,lead_time_days,remarks\r\nABC-1,Bolt,10,pcs,yes,yes,2.5,30,\r\n';
    const enviar = () => page.locator('input[type=file]').first().setInputFiles({ name: 'q.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    const caixa = page.getByLabel('I have the certificate');

    await enviar();
    await expect(page.getByText('Certificate commitment')).toBeVisible();
    await expect(page.getByText('Items: ABC-1')).toHaveCount(0);   // 1 item só: sem a lista
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(caixa).not.toBeChecked();

    await enviar();
    await page.getByRole('button', { name: 'I agree' }).click();
    await expect(caixa).toBeChecked();
  });

  /* Achado do Codex (PR #1489): certificado declarado por e-mail NÃO vem marcado no portal; o aceite formal só vale pelo pop-up. */
  async function abrirComResposta(page, resposta) {
    const dados = { ...DADOS, respostas: [{ item_id: 'i1', faixas: [{ min: 1, preco: 2 }], lead_time_dias: 30, ...resposta }] };
    const enviado = { corpo: null };
    await page.route('**/rest/v1/rpc/public_ivc_obter', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados) }));
    await page.route('**/rest/v1/rpc/public_ivc_responder', (r) => { enviado.corpo = JSON.parse(r.request().postData() || '{}'); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, itens: 1 }) }); });
    await page.route('**/rest/v1/rpc/public_ivc_visualizado', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
    await page.route('**/rest/v1/rpc/public_ivc_tratativas_listar', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/cotacao-varejo/e2e-token-aceite-' + Math.random().toString(16).slice(2, 8));
    await expect(page.getByText('Certificate required', { exact: true })).toBeVisible({ timeout: 60_000 });
    return enviado;
  }

  test('declarado por e-mail: caixa desmarcada com aviso; reenviar sem confirmar não altera o certificado', async ({ page }) => {
    const enviado = await abrirComResposta(page, { tem_certificado: true, compromisso_certificado_em: null });
    await expect(page.getByLabel('I have the certificate')).not.toBeChecked();
    await expect(page.getByText('Declared by e-mail')).toBeVisible();
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /Send quotation/i }).click();
    await expect(page.getByText('Thank you! Your quotation was received.')).toBeVisible();
    expect('tem_certificado' in enviado.corpo.p_respostas[0]).toBe(false);   // campo omitido: o servidor mantém o declarado
  });

  test('declarado por e-mail: marcar e aceitar o pop-up envia tem_certificado=true (o servidor carimba o aceite)', async ({ page }) => {
    const enviado = await abrirComResposta(page, { tem_certificado: true, compromisso_certificado_em: null });
    await page.getByLabel('I have the certificate').click();
    await page.getByRole('button', { name: 'I agree' }).click();
    await expect(page.getByLabel('I have the certificate')).toBeChecked();
    await expect(page.getByText('Declared by e-mail')).toHaveCount(0);
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /Send quotation/i }).click();
    await expect(page.getByText('Thank you! Your quotation was received.')).toBeVisible();
    expect(enviado.corpo.p_respostas[0].tem_certificado).toBe(true);
  });

  /* Achado do Codex (PR #1490): rascunho local antigo (tem:false) não pode apagar o "declarado" que o servidor já tem. */
  test('rascunho local antigo não apaga o declarado por e-mail', async ({ page }) => {
    await page.addInitScript(() => {
      const form = { i1: { f: [{ min: '1', preco: '2' }], lt: '45', tem: false, declarado: false, cert: null, obs: '', foto: '', fotos: [] } };
      Object.keys(localStorage).filter((k) => k.startsWith('ivc-rascunho:')).forEach((k) => localStorage.removeItem(k));
      window.__rascunho = JSON.stringify({ v: 2, rodada: 1, respondido_em: null, moeda: 'USD', form });
    });
    // o token é gerado dentro de abrirComResposta; o rascunho é gravado por qualquer token via interceptação do getItem
    await page.addInitScript(() => {
      const get = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k) { return String(k).startsWith('ivc-rascunho:') ? window.__rascunho : get.call(this, k); };
    });
    const enviado = await abrirComResposta(page, { tem_certificado: true, compromisso_certificado_em: null });
    await expect(page.getByLabel('I have the certificate')).not.toBeChecked();
    await expect(page.getByText('Declared by e-mail')).toBeVisible();
    await expect(page.locator('input[placeholder="USD"]').first()).toHaveValue('2');   // o resto do rascunho continua valendo
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: /Send quotation/i }).click();
    await expect(page.getByText('Thank you! Your quotation was received.')).toBeVisible();
    expect('tem_certificado' in enviado.corpo.p_respostas[0]).toBe(false);
  });

  test('item com medida por peça: o portal mostra "8 pcs × 4 m each" e a planilha leva as colunas piece_size', async ({ page }) => {
    const dados = { ...DADOS, itens: [{ ...DADOS.itens[0], exige_certificado: false, quantidade: 8, medida: 4, medida_unidade: 'm', unidade: 'PC' }] };
    await page.route('**/rest/v1/rpc/public_ivc_obter', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados) }));
    await page.route('**/rest/v1/rpc/public_ivc_visualizado', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
    await page.route('**/rest/v1/rpc/public_ivc_tratativas_listar', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/cotacao-varejo/e2e-token-medida');
    await expect(page.getByText('× 4 m each')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('= 32 m in total')).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download spreadsheet \(CSV\)/ }).first().click()]);
    const txt = require('fs').readFileSync(await dl.path(), 'utf8');
    expect(txt).toContain('piece_size,piece_size_unit');
    expect(txt).toMatch(/ABC-1,Bolt,8,pcs,4,m,/);
  });

  test('aceite já gravado no portal: caixa vem marcada e sem aviso', async ({ page }) => {
    await abrirComResposta(page, { tem_certificado: true, compromisso_certificado_em: '2026-12-02T12:00:00Z' });
    await expect(page.getByLabel('I have the certificate')).toBeChecked();
    await expect(page.getByText('Declared by e-mail')).toHaveCount(0);
  });
});
