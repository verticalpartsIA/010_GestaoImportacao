'use strict';
/* Cotações de Varejo › mapa do comprador: checkbox produto × fornecedor e barra "Seleção ativa" (spec 7.10, 21/12/2026).
   Supabase simulado: nada toca produção. A janela de pergunta é da próxima etapa. */
const { test, expect } = require('./fixtures');

const LOTE_ID = '33333333-3333-3333-3333-333333333333';
const json = (r, body) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-0/*' }, body: JSON.stringify(body) });
const LOTE = { id: LOTE_ID, numero: 'COTV-PERG', titulo: 'Lote de teste', status: 'em_cotacao', created_at: '2026-12-10T12:00:00Z', requisicoes: [] };
const item = (id, codigo, ordem) => ({ id, lote_id: LOTE_ID, codigo, descricao: 'Item ' + codigo, unidade: 'UN', quantidade_pedida: 10, medida: null, medida_unidade: null, ordem, removido_em: null, exige_certificado: false });
const ITENS = [item('i521', 'VPEL-521', 1), item('i664', 'VPEL-664', 2)];
const convite = (id, nome) => ({ id, lote_id: LOTE_ID, fornecedor_id: 'f' + id, fornecedor_nome: nome, moeda: 'USD', status: 'enviado', rodada: 1, email: id + '@x.com', token: 'tok' + id + '0000000', removido_em: null });
const CONVITES = [convite('cG', 'GUANGZHOU'), convite('cS', 'SHANGHAI')];
// SHANGHAI não cotou o VPEL-664
const RESPOSTAS = [
  { convite_id: 'cG', item_id: 'i521', faixas: [{ min: 1, preco: 4.45 }], lead_time_dias: 15, rodada: 1 },
  { convite_id: 'cG', item_id: 'i664', faixas: [{ min: 1, preco: 76 }], lead_time_dias: 12, rodada: 1 },
  { convite_id: 'cS', item_id: 'i521', faixas: [{ min: 1, preco: 11 }], lead_time_dias: 20, rodada: 1 },
];

test.describe('Cotações de Varejo › seleção para perguntar', () => {
  test('marca por célula, por item e por fornecedor; célula sem preço fica desabilitada; barra resume e limpa', async ({ page }) => {
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => RESPOSTAS };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop();
      if (tabelas[t] && r.request().method() === 'GET') return json(r, tabelas[t]());
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    const barra = page.getByRole('region', { name: 'Seleção para perguntar aos fornecedores' });
    const celula = (forn, cod) => page.getByLabel('Perguntar a ' + forn + ' sobre ' + cod);
    await expect(celula('GUANGZHOU', 'VPEL-521')).toBeVisible({ timeout: 60_000 });
    await expect(barra).toHaveCount(0);

    // sem preço: desabilitada
    await expect(celula('SHANGHAI', 'VPEL-664')).toBeDisabled();

    // uma célula
    await celula('GUANGZHOU', 'VPEL-521').check();
    await expect(barra).toContainText('VPEL-521 → 1 fornecedor');

    // "todos deste item"
    await page.getByLabel('Perguntar a todos sobre VPEL-521').check();
    await expect(barra).toContainText('VPEL-521 → 2 fornecedores');
    // "todos" do item sem preço de um deles marca só quem cotou
    await page.getByLabel('Perguntar a todos sobre VPEL-664').check();
    await expect(barra).toContainText('VPEL-664 → 1 fornecedor');
    await expect(celula('SHANGHAI', 'VPEL-664')).not.toBeChecked();

    // coluna do fornecedor: desmarca tudo dele (todas já marcadas)
    await page.getByLabel('Perguntar a GUANGZHOU em todos os itens').uncheck();
    await expect(celula('GUANGZHOU', 'VPEL-521')).not.toBeChecked();
    await expect(barra).toContainText('VPEL-521 → 1 fornecedor');

    // limpar
    await barra.getByRole('button', { name: 'Limpar seleção' }).click();
    await expect(barra).toHaveCount(0);
  });
  test('janela de pergunta: lista quem recebe e quem ficou de fora, exige texto e envia 1 mensagem por fornecedor', async ({ page }) => {
    const enviados = { tratativas: [], perguntas: [], emails: [] };
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => RESPOSTAS, iv_cotacao_perguntas: () => [] };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop(); const m = r.request().method();
      if (m === 'GET' && tabelas[t]) return json(r, tabelas[t]());
      if (m === 'POST' && t === 'iv_cotacao_tratativas') { const b = r.request().postDataJSON(); enviados.tratativas.push(b); return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: 't' + enviados.tratativas.length, ...b }) }); }
      if (m === 'POST' && t === 'iv_cotacao_perguntas') { enviados.perguntas.push(...r.request().postDataJSON()); return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' }); }
      return r.fallback();
    });
    await page.route('**/functions/v1/send-email', (r) => { enviados.emails.push(r.request().postDataJSON()); return json(r, { ok: true }); });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    await expect(page.getByLabel('Perguntar a GUANGZHOU sobre VPEL-521')).toBeVisible({ timeout: 60_000 });
    await page.getByLabel('Perguntar a GUANGZHOU sobre VPEL-521').check();
    await page.getByLabel('Perguntar a GUANGZHOU sobre VPEL-664').check();
    await page.getByRole('button', { name: /Perguntar aos selecionados \(2\)/ }).click();

    const janela = page.locator('.modal');
    await expect(janela).toContainText('2 itens');
    await expect(janela).toContainText('Para: ☑ GUANGZHOU');
    await expect(janela).toContainText('Não selecionados neste item: SHANGHAI');
    const enviar = janela.getByRole('button', { name: /Enviar 2 perguntas/ });
    await expect(enviar).toBeDisabled();

    await janela.getByLabel('Pergunta sobre VPEL-521').fill('Is grey at US$ 4.50 valid for 40 pcs?');
    await expect(enviar).toBeDisabled();                      // falta o 2º item
    await janela.getByText('VPEL-664').first().click();
    await janela.getByLabel('Pergunta sobre VPEL-664').fill('What is the lead time?');
    await expect(enviar).toBeEnabled();
    await enviar.click();

    await expect(page.locator('.modal')).toContainText('Enviada e registrada.');
    expect(enviados.tratativas).toHaveLength(1);                         // 1 mensagem para o GUANGZHOU, com os 2 itens
    expect(enviados.tratativas[0].convite_id).toBe('cG');
    expect(enviados.tratativas[0].mensagem).toContain('VPEL-521');
    expect(enviados.tratativas[0].mensagem).toContain('VPEL-664');
    expect(enviados.perguntas.map((p) => p.item_codigo).sort()).toEqual(['VPEL-521', 'VPEL-664']);
    expect(enviados.perguntas.every((p) => p.convite_id === 'cG')).toBe(true);
    expect(enviados.perguntas.find((p) => p.item_codigo === 'VPEL-521').preco_na_pergunta).toBe(4.45);   // guarda o preço do momento, base do 'divergente'
    expect(enviados.perguntas.find((p) => p.item_codigo === 'VPEL-664').preco_na_pergunta).toBe(76);
    await page.locator('.modal').getByRole('button', { name: 'Fechar' }).click();
    await expect(page.getByRole('region', { name: 'Seleção para perguntar aos fornecedores' })).toHaveCount(0);   // enviou: seleção limpa
  });
  test('sem a tabela de perguntas no banco, nada é enviado e o erro aparece', async ({ page }) => {
    let postsTratativa = 0; let emails = 0;
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => RESPOSTAS };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop(); const m = r.request().method();
      if (m === 'GET' && tabelas[t]) return json(r, tabelas[t]());
      if (m === 'GET' && t === 'iv_cotacao_perguntas') return r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: 'relation does not exist' }) });
      if (m === 'POST' && t === 'iv_cotacao_tratativas') postsTratativa += 1;
      return r.fallback();
    });
    await page.route('**/functions/v1/send-email', (r) => { emails += 1; return json(r, { ok: true }); });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');
    await page.getByLabel('Perguntar a GUANGZHOU sobre VPEL-521').check({ timeout: 60_000 });
    await page.getByRole('button', { name: /Perguntar aos selecionados \(1\)/ }).click();
    await page.locator('.modal').getByLabel('Pergunta sobre VPEL-521').fill('Is it original?');
    await page.locator('.modal').getByRole('button', { name: /Enviar para 1/ }).click();
    await expect(page.locator('.modal')).toContainText('Nada foi enviado');
    expect(postsTratativa).toBe(0);
    expect(emails).toBe(0);
  });
  test('selo 💬 na célula e barra de pendências com prazo', async ({ page }) => {
    const ha = (d) => new Date(Date.now() - d * 86400000).toISOString();
    const base = { lote_id: LOTE_ID, lote_numero: 'COTV-PERG', texto: 'Is it original?', criado_por: 'a@x.com', divergente: false, respondido_em: null, resolvido_em: null };
    const PERGUNTAS = [
      { ...base, id: 'p1', item_id: 'i521', convite_id: 'cG', item_codigo: 'VPEL-521', fornecedor_nome: 'GUANGZHOU', enviado_em: ha(8) },                                   // aguardando, vermelho
      { ...base, id: 'p2', item_id: 'i521', convite_id: 'cS', item_codigo: 'VPEL-521', fornecedor_nome: 'SHANGHAI', enviado_em: ha(3), respondido_em: ha(1) },               // respondido
      { ...base, id: 'p3', item_id: 'i664', convite_id: 'cG', item_codigo: 'VPEL-664', fornecedor_nome: 'GUANGZHOU', enviado_em: ha(5), respondido_em: ha(2), divergente: true }, // divergente
      { ...base, id: 'p4', item_id: 'i664', convite_id: 'cG', item_codigo: 'VPEL-664', fornecedor_nome: 'GUANGZHOU', enviado_em: ha(20), resolvido_em: ha(10) },             // resolvida: some
    ];
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => RESPOSTAS, iv_cotacao_perguntas: () => PERGUNTAS };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop();
      if (tabelas[t] && r.request().method() === 'GET') return json(r, tabelas[t]());
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    const barra = page.locator('.cvm-pend');
    await expect(barra).toContainText('3 perguntas enviadas', { timeout: 60_000 });
    await expect(barra).toContainText('2 respondidas');
    await expect(barra).toContainText('1 com preço divergente');
    await expect(barra).toContainText('1 aguardando há 8 dias ⚠️');

    await expect(page.getByRole('img', { name: 'Pergunta aguardando resposta: GUANGZHOU sobre VPEL-521' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Pergunta o fornecedor respondeu: SHANGHAI sobre VPEL-521' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Pergunta resposta com preço diferente da cotação: GUANGZHOU sobre VPEL-664' })).toBeVisible();

    await barra.getByRole('button', { name: 'Ver pendências' }).click();
    const linhas = barra.locator('tbody tr');
    await expect(linhas).toHaveCount(3);                                  // a resolvida não entra
    await expect(linhas.first()).toContainText('aguardando há 8 dias — cotação provavelmente vencida');
  });
  test('ações da pendência: responder de volta só àquele fornecedor, ver e-mail no Inbox e marcar resolvido', async ({ page }) => {
    const ha = (d) => new Date(Date.now() - d * 86400000).toISOString();
    const base = { lote_id: LOTE_ID, lote_numero: 'COTV-PERG', criado_por: 'a@x.com', divergente: false, respondido_em: null, resolvido_em: null, texto: 'Is it original?' };
    const PERGUNTAS = [
      { ...base, id: 'p1', item_id: 'i521', convite_id: 'cS', item_codigo: 'VPEL-521', fornecedor_nome: 'SHANGHAI', enviado_em: ha(4), respondido_em: ha(1), divergente: true, preco_na_pergunta: 11, resposta_preco: 12, resposta_email_id: 'em-123' },
    ];
    const patches = [];
    const tabelas = { iv_cotacao_lotes: () => [LOTE], iv_cotacao_itens: () => ITENS, iv_cotacao_convites: () => CONVITES, iv_cotacao_decisoes: () => [], iv_cotacao_respostas: () => RESPOSTAS, iv_cotacao_perguntas: () => PERGUNTAS };
    await page.route('**/rest/v1/*', (r) => {
      const t = new URL(r.request().url()).pathname.split('/').pop(); const m = r.request().method();
      if (m === 'GET' && tabelas[t]) return json(r, tabelas[t]());
      if (m === 'PATCH' && t === 'iv_cotacao_perguntas') { patches.push(r.request().postDataJSON()); return json(r, [{ id: 'p1' }]); }
      return r.fallback();
    });
    await page.route('**/olinda.bcb.gov.br/**', (r) => json(r, { value: [{ cotacaoCompra: 5.5, dataHoraCotacao: '2026-12-01 13:00:00.000' }] }));
    await page.goto('/gestao-importacao/rfq-importacao/' + LOTE_ID + '/comparar?dev=admin');

    const barra = page.locator('.cvm-pend');
    await expect(barra).toContainText('1 pergunta enviada', { timeout: 60_000 });
    await barra.getByRole('button', { name: 'Ver pendências' }).click();
    await expect(barra).toContainText('US$ 11,00 → US$ 12,00');            // divergente mostra o preço de antes e o de agora
    await expect(barra.getByRole('button', { name: 'Ver e-mail no Inbox' })).toBeVisible();

    // responder de volta: janela só com aquele fornecedor e aquele item
    await barra.getByRole('button', { name: 'Responder de volta' }).click();
    const janela = page.locator('.modal');
    await expect(janela).toContainText('Perguntar fornecedores — VPEL-521');
    await expect(janela).toContainText('Para: ☑ SHANGHAI');
    await expect(janela).toContainText('Não selecionados neste item: GUANGZHOU');   // o outro fornecedor fica de fora
    await expect(janela).not.toContainText('☑ GUANGZHOU');
    await janela.getByRole('button', { name: 'Cancelar' }).click();

    // marcar resolvido grava só o andamento
    await barra.getByRole('button', { name: 'Marcar resolvido' }).click();
    await expect.poll(() => patches.length).toBe(1);
    expect(patches[0].resolvido_em).toBeTruthy();
    expect(patches[0].texto).toBeUndefined();
  });
});
