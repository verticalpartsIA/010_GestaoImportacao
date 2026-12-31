'use strict';
/* CRM (Leads, Kanban, Detalhe, Canais, Conversão com a aba Lead → Cliente, Análise, Metas e Vendas).

   Diferente da fumaça, aqui o Supabase é simulado COM dados: a tabela `leads`
   devolve uma lista montada pelo teste (paginada por Range/offset), e PATCH,
   dossier_obra e vp_logs respondem como o teste mandar. O banco de produção
   nunca é tocado. Cada teste instala seu próprio `state` com page.route
   (sobrepõe o isolamento padrão do contexto; o que não é do CRM cai nele
   por route.fallback()). */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

const STATUS = ['Em qualificação', 'Aguardando cotação', 'Proposta enviada', 'Negociação', 'Sem retorno'];

function montarLeads(n) {
  const l = [];
  for (let i = 1; i <= n; i++) {
    l.push({
      id: 'LD-T' + String(i).padStart(5, '0'), building: 'Prédio Teste ' + i, contact: 'Contato ' + i,
      role: 'Síndico', phone: '11 9' + String(10000000 + i), email: 'c' + i + '@exemplo.com',
      origin: i % 2 ? 'Site' : 'Indicação', status: STATUS[i % STATUS.length],
      owner: i % 3 ? 'Vagner' : 'Regiane', value: 1000 * i, priority: 'alta',
      date: '2026-10-' + String((i % 28) + 1).padStart(2, '0'),
      cliente_id: null, excluido_em: null, next_action: 'Ligar',
    });
  }
  return l;
}

function novoEstado(n = 40) {
  return {
    leads: montarLeads(n), leadsErro: false, patch: 'ok', dossies: [], dossieErro: false,
    logs: [], chamadas: [], paginasLidas: [],
  };
}

/* Instala login de Administrador e o Supabase simulado só para esta aba. */
async function preparar(page, state) {
  await page.addInitScript(() => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({
      nome: 'Gelson Simoes', email: 'gelson.simoes@verticalparts.com.br', iniciais: 'GS', id: 't',
    }));
  });
  await page.route('**/*.supabase.co/rest/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const tabela = url.pathname.replace('/rest/v1/', '');
    const m = req.method();
    const json = (status, body, headers) => route.fulfill({
      status, contentType: 'application/json', headers: headers || {}, body: JSON.stringify(body),
    });
    state.chamadas.push(m + ' ' + tabela);

    if (tabela === 'leads') {
      if (m === 'GET') {
        if (state.leadsErro) return json(500, { message: 'falha simulada do banco' });
        let off = Number(url.searchParams.get('offset') || 0);
        let lim = url.searchParams.get('limit');
        const rg = req.headers()['range'];
        if (rg && /^\d+-\d+$/.test(rg)) { const [a, b] = rg.split('-').map(Number); off = a; lim = b - a + 1; }
        const idq = url.searchParams.get('id') || '';
        const base = idq.startsWith('eq.') ? state.leads.filter((x) => x.id === idq.slice(3)) : state.leads;
        const fatia = base.slice(off, lim != null ? off + Number(lim) : undefined);
        state.paginasLidas.push([off, fatia.length]);
        return json(200, fatia, { 'content-range': '*/' + state.leads.length });
      }
      if (m === 'PATCH') {
        if (state.patch === 'erro') return json(500, { message: 'falha simulada no update' });
        if (state.patch === 'zero') return json(200, []);
        const body = JSON.parse(req.postData() || '{}');
        const id = (url.searchParams.get('id') || '').replace('eq.', '');
        const l = state.leads.find((x) => x.id === id);
        if (l) Object.assign(l, body);
        return json(200, l ? [l] : []);
      }
    }
    if (tabela === 'rpc/analise_pode') return json(200, state.analise === true);
    if (tabela === 'rpc/crm_acesso') return json(200, state.acesso || null);
    if (tabela === 'rpc/crm_leads_vendedores') return json(200, state.vendedores || []);
    if (state.crm && m === 'GET' && state.crm[tabela]) return json(200, state.crm[tabela], { 'content-range': '*/' + state.crm[tabela].length });
    if (tabela === 'dossier_obra' && m === 'GET') {
      if (state.dossieErro) return json(500, { message: 'falha simulada dossie' });
      return json(200, state.dossies);
    }
    if (tabela === 'vp_logs') {
      if (m === 'POST') { state.logs.push(JSON.parse(req.postData() || '{}')); return json(201, []); }
      if (m === 'GET') return json(200, state.logs.map((x, i) => ({ ...x, id: i + 1, criado_em: new Date().toISOString() })));
    }
    return route.fallback();
  });
}

/* wa.me é bloqueado na rede do teste: intercepta window.open e lê a URL. */
async function capturarOpen(page) {
  await page.evaluate(() => { window.__abertos = []; window.open = (u) => { window.__abertos.push(String(u)); return null; }; });
}
const urlAberta = (page) => page.evaluate(() => (window.__abertos || [])[0] || '');

test.describe('CRM', () => {
  test('Leads: cada visão tem seu endereço, e filtro e busca voltam à página 1', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado();
    await preparar(page, st);
    await page.goto('/crm/leads/lista');
    await page.waitForSelector('.clf-lista tbody tr', { timeout: 60_000 });

    await page.locator('button[aria-label="Próxima página"]').click();
    await expect(page.locator('text=/Pág\\. 2 \\//')).toBeVisible();
    await page.locator('input[placeholder^="Buscar prédio"]').fill('Prédio Teste');
    await expect(page.locator('text=/Pág\\. 1 \\//')).toBeVisible();

    await page.locator('button[aria-label="Ver como quadro Kanban"]').click();
    await expect(page).toHaveURL(/\/crm\/leads\/kanban$/);
    await expect(page.locator('.clf-coluna')).toHaveCount(2); // Fazer contato e Sem retorno
    await expect(page.locator('.clf-ficha')).toHaveCount(40);
    await page.locator('button[aria-label="Ver como fila de trabalho"]').click();
    await expect(page).toHaveURL(/\/crm\/leads$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/crm\/leads\/kanban$/);
    await expect(page.locator('.clf-ficha').first()).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    for (const [rota, item] of [['lista', '.clf-lista tbody tr'], ['kanban', '.clf-ficha']]) {
      await page.goto('/crm/leads/' + rota);
      await page.waitForSelector(item, { timeout: 60_000 });
      const sobra = await page.locator('.clf').evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(sobra, rota).toBeLessThanOrEqual(0);
    }
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Leads: a fila abre por padrão, filtra pelo próximo passo e não mostra valor a vendedor', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(2);
    st.acesso = 'vendedor';
    st.leads[1].cliente_id = null;
    st.crm = {
      formularios_elevador: [{ id: 'F1', lead_id: st.leads[1].id, cliente_id: null, numero_cotacao: 990, created_at: '2026-10-02' }],
      propostas: [{ id: 'P1', numero_cotacao: 990, status: 'rascunho', valor_total: 987654, criado_em: '2026-10-10' }],
    };
    await preparar(page, st);
    await page.addInitScript(() => sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Vendedor', email: 'vendedor@exemplo.com', iniciais: 'VE', id: 't' })));
    await page.goto('/crm/leads');
    await page.waitForSelector('.clf-cartao', { timeout: 60_000 });
    await expect(page.locator('.clf-cartao')).toHaveCount(2);
    await expect(page.locator('.clf-cartao .vp-borrado')).toHaveCount(2);
    await expect(page.locator('.clf')).not.toContainText('987.654');
    await page.locator('.clf-filtros button', { hasText: 'Enviar proposta' }).click();
    await expect(page.locator('.clf-cartao')).toHaveCount(1);

    // Abre já na largura de celular: o menu lateral só se recolhe na carga.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.waitForSelector('.clf-cartao', { timeout: 60_000 });
    const sobra = await page.locator('.clf').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(sobra).toBeLessThanOrEqual(0);
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Leads: "Registrar envio" grava canal e data, e a gravação recusada aparece na janela', async ({ page }) => {
    const st = novoEstado(1);
    st.acesso = 'gestao';
    st.crm = {
      formularios_elevador: [{ id: 'F1', lead_id: st.leads[0].id, cliente_id: null, numero_cotacao: 990, created_at: '2026-10-02' }],
      propostas: [{ id: 'P1', numero: 454, numero_cotacao: 990, status: 'rascunho', valor_total: 1000, criado_em: '2026-10-10' }],
    };
    await preparar(page, st);
    await page.goto('/crm/leads');
    await page.waitForSelector('.clf-cartao', { timeout: 60_000 });
    const gravados = [];
    await page.exposeFunction('anotar', (x) => gravados.push(x));
    await page.evaluate(() => {
      window.__falha = true;
      window.CrmLeadsEnvio.registrar = async (p) => { if (window.__falha) throw new Error('Aguardando aprovação'); await window.anotar(p); };
    });
    await page.locator('button:has-text("Registrar envio")').click();
    const janela = page.locator('.clf-form');
    await janela.locator('select').last().selectOption('externo_whatsapp');
    await page.locator('.modal__foot button:has-text("Registrar envio")').click();
    await expect(janela).toContainText('Aguardando aprovação');
    await page.evaluate(() => { window.__falha = false; });
    await page.locator('.modal__foot button:has-text("Registrar envio")').click();
    await expect(janela).toHaveCount(0);
    expect(gravados[0]).toMatchObject({ propostaId: 'P1', canal: 'externo_whatsapp' });
  });

  test('Leads: o responsável é escolhido na lista e grava o e-mail', async ({ page }) => {
    const st = novoEstado(1);
    st.leads[0].owner = 'Nome Antigo';
    st.vendedores = [{ nome: 'Ana Vendas', email: 'ana@exemplo.com' }];
    await preparar(page, st);
    await page.goto('/crm/lead-detail/' + st.leads[0].id);
    await page.waitForSelector('text=' + st.leads[0].building, { timeout: 60_000 });
    await page.locator('button:has-text("Editar Lead")').first().click();
    const campo = page.locator('select[aria-label="Responsável (Comercial)"]');
    await expect(page.locator('text=que não está na lista')).toBeVisible();
    await page.locator('select.input').filter({ hasText: 'contribuinte' }).selectOption('true');
    await page.locator('button:has-text("Salvar")').first().click();
    await expect(page.locator('text=/Escolha o responsável na lista/')).toBeVisible();
    await campo.selectOption('ana@exemplo.com');
    await page.locator('button:has-text("Salvar")').first().click();
    await expect.poll(() => st.leads[0].owner_email, { timeout: 8000 }).toBe('ana@exemplo.com');
    expect(st.leads[0].owner).toBe('Ana Vendas');
  });

  test('Leads: só Gelson e Diego veem valores', async ({ page }) => {
    const st = novoEstado(1);
    st.leads[0].value = 98765;
    await preparar(page, st);
    await page.addInitScript(() => sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Outra', email: 'outra@exemplo.com', iniciais: 'OU', id: 't' })));
    await page.goto('/crm/leads');
    await expect(page.locator('article .vp-borrado')).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText('98.765')).toHaveCount(0);
    await page.goto('/crm/lead-detail/' + st.leads[0].id);
    await page.waitForSelector('text=' + st.leads[0].building, { timeout: 60_000 });
    await expect(page.locator('.vp-borrado').first()).toBeVisible();
    await expect(page.getByText('98.765')).toHaveCount(0);
  });

  test('Detalhe: URL direta, WhatsApp (55 só no BR) e dossiê sem duplicar', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado();
    st.leads[0].phone = '+44 7911 123456'; // 12 dígitos, estrangeiro: sem 55
    st.dossies = [{ id: 'DOS-A' }, { id: 'DOS-B' }];
    await preparar(page, st);
    await page.goto('/crm/lead-detail/' + st.leads[0].id);
    await page.waitForSelector('text=' + st.leads[0].building, { timeout: 60_000 });
    await expect(page.locator('button:has-text("Abrir Dossier")')).toBeVisible({ timeout: 15_000 });
    await capturarOpen(page);
    await page.locator('button:has-text("WhatsApp")').first().click();
    expect(await urlAberta(page)).toMatch(/wa\.me\/447911123456\?text=/);
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Detalhe: consulta de dossiê falhou → avisa e não cria; WhatsApp BR ganha 55', async ({ page }) => {
    const st = novoEstado();
    st.dossieErro = true;
    await preparar(page, st);
    await page.goto('/crm/lead-detail/' + st.leads[1].id);
    await page.waitForSelector('text=' + st.leads[1].building, { timeout: 60_000 });
    await page.waitForTimeout(1200);
    await page.locator('button:has-text("Qualificar")').first().click();
    await expect(page.locator('text=/Não foi possível verificar se este lead já tem Dossier/').first()).toBeVisible();
    expect(st.chamadas.some((c) => c === 'POST dossier_obra')).toBe(false);
    await capturarOpen(page);
    await page.locator('button:has-text("WhatsApp")').first().click();
    expect(await urlAberta(page)).toMatch(/wa\.me\/5511910000002\?text=/);
  });

  test('Edição: loga "Lead editado" sem telefone/e-mail e atualiza o histórico', async ({ page }) => {
    const st = novoEstado();
    await preparar(page, st);
    await page.goto('/crm/lead-detail/' + st.leads[2].id);
    await page.waitForSelector('text=' + st.leads[2].building, { timeout: 60_000 });
    await page.waitForTimeout(1000);
    await page.locator('button:has-text("Editar Lead")').first().click();
    await page.waitForSelector('text=/Editar Lead|Salvar/i');
    // Contribuinte de ICMS é obrigatório: escolhe "Sim" no select que tem Sim/Não.
    const selects = page.locator('select.input');
    for (let i = 0; i < await selects.count(); i++) {
      const opts = await selects.nth(i).locator('option').allInnerTexts();
      if (opts.some((o) => /^Sim/.test(o)) && opts.some((o) => /^N[ãa]o/.test(o))) {
        await selects.nth(i).selectOption({ index: opts.findIndex((o) => /^Sim/.test(o)) });
        break;
      }
    }
    await page.locator('button:has-text("Salvar")').first().click();
    await expect.poll(() => st.logs.some((x) => x.acao === 'Lead editado'), { timeout: 8000 }).toBe(true);
    const log = st.logs.find((x) => x.acao === 'Lead editado');
    const txt = JSON.stringify(log.detalhe).replace(/"email":"[^"]*verticalparts[^"]*"/, '');
    expect(txt).not.toMatch(/9\d{7}|@exemplo/);
    await expect(page.locator('text=/Lead editado/').first()).toBeVisible();
  });

  test('Análise: quem não tem acesso vê o aviso e o item some do menu', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    await preparar(page, st);
    await page.goto('/crm/crm-analise');
    await page.waitForSelector('[data-testid="analise-restrito"]', { timeout: 60_000 });
    await expect(page.locator('.sidebar').getByText('Análise', { exact: true })).toHaveCount(0);
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Análise: com acesso, abre no Borderô e cada aba tem endereço', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.analise = true;
    await preparar(page, st);
    await page.goto('/crm/crm-analise');
    await page.waitForSelector('button.tab:has-text("Borderô")', { timeout: 60_000 });
    await page.locator('button.tab:has-text("DRE")').click();
    await expect(page).toHaveURL(/\/crm\/crm-analise\/dre$/);
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Borderô: soma o dia com o banco simulado e diz quando o Omie não foi lido', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.analise = true;
    st.crm = { analise_sync: [], analise_lancamentos: [], analise_notas: [], analise_contas: [], analise_vencidos: [] };
    await preparar(page, st);
    await page.goto('/crm/crm-analise/bordero/2026-03-02');
    await page.waitForSelector('text=O Omie ainda não foi lido por inteiro', { timeout: 60_000 });

    // Dados inventados.
    st.crm = {
      analise_sync: [{ ok: true, de: '2025-01-01', terminado_em: '2026-03-03T03:00:00Z' }],
      analise_contas: [{ codigo: 1, descricao: 'Banco Teste', entra_caixa: true }],
      analise_lancamentos: [{ id: 1, conta: 1, data: '2026-03-02', natureza: 'R', valor: 1234.56, categoria: '1.01.01', cliente: 'Cliente Teste', situacao: 'Conciliado', origem: 'Conta Recebida' }],
      analise_notas: [{ id: 9, numero: '123', data: '2026-03-02', tipo_nf: '0', finalidade: '1', cliente: 'Fornecedor Teste', cfops: ['1.102'], valor: 500, cancelada: false }], analise_vencidos: [],
    };
    await page.reload();
    await page.waitForSelector('text=Borderô de 02/03/2026', { timeout: 60_000 });
    await expect(page.locator('body')).toContainText('1.234,56');
    await expect(page.locator('body')).toContainText('Cliente Teste');
    await page.getByRole('button', { name: /Compras da semana/ }).click();
    await expect(page.locator('body')).toContainText('Fornecedor Teste');
    await expect(page.locator('svg[aria-label="Emitido, recebido e pago por mês"] rect.av-b')).toHaveCount(9);
    // Com o mouse sobre um mês, a caixinha mostra os três valores.
    await page.locator('svg[aria-label="Emitido, recebido e pago por mês"] rect.av-alvo').first().hover();
    await expect(page.locator('.av-dica')).toContainText('Recebido');
    if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO, fullPage: true });
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('DRE: calcula o ano com o banco simulado', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.analise = true;
    // Dados inventados.
    st.crm = {
      analise_sync: [{ ok: true, detalhe: { dre: true }, terminado_em: '2026-03-03T03:00:00Z' }],
      analise_notas: [{ id: 1, data: '2026-02-02', tipo_nf: '1', finalidade: '1', categoria: '1.01.01', por_cfop: [{ cfop: '5.102', total: 12345, cmc: 0, sem_custo: 0 }] }],
      analise_titulos: [{ codigo: 1, tipo: 'P', categoria: '2.04.01', emissao: '2026-02-03', valor: 345 }],
    };
    await preparar(page, st);
    await page.goto('/crm/crm-analise/dre/2026');
    await page.waitForSelector('text=DRE 2026', { timeout: 60_000 });
    await expect(page.locator('svg[aria-label^="Cascata da receita bruta"] rect.av-b')).toHaveCount(12);
    await page.locator('svg[aria-label^="Cascata da receita bruta"] rect.av-alvo').first().hover();
    await expect(page.locator('.av-dica')).toContainText('Resultado');
    await page.getByRole('button', { name: 'Ver a DRE mês a mês' }).click();
    await expect(page.locator('body')).toContainText('12.345');
    await expect(page.locator('body')).toContainText('Lucro líquido');
    // Tela clara e escura: o botão troca o tema e a escolha fica guardada.
    await page.getByRole('button', { name: 'Mudar para tela clara' }).click();
    await expect(page.locator('.av.av--claro')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('.av.av--claro')).toHaveCount(1);
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Margem e equilíbrio: calcula com o banco simulado', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.analise = true;
    // Dados inventados.
    st.crm = {
      analise_sync: [{ ok: true, detalhe: { dre: true }, terminado_em: '2026-03-03T03:00:00Z' }],
      analise_notas: [{ id: 1, data: '2026-02-02', tipo_nf: '1', finalidade: '1', categoria: '1.01.01', por_cfop: [{ cfop: '5.102', total: 12345, cmc: 2345, sem_custo: 0 }] }],
      analise_titulos: [{ codigo: 1, tipo: 'P', categoria: '2.04.01', emissao: '2026-02-03', valor: 500 }],
      analise_categorias: [{ codigo: '2.04.01', descricao: 'Categoria inventada' }],
    };
    await preparar(page, st);
    await page.goto('/crm/crm-analise/margem/2026');
    await page.waitForSelector('text=Margem bruta por linha de negócio', { timeout: 60_000 });
    await expect(page.locator('body')).toContainText('10.000');
    await expect(page.locator('body')).toContainText('Categoria inventada');
    await page.locator('svg[aria-label^="Margem bruta por linha de negócio em"] rect.av-alvo').first().hover();
    await expect(page.locator('.av-dica')).toContainText('Receita');
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Caixa: monta a ponte com o banco simulado', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.analise = true;
    // Dados inventados.
    st.crm = {
      analise_sync: [{ ok: true, detalhe: { dre: true }, terminado_em: '2026-03-03T03:00:00Z' }],
      analise_titulos: [{ codigo: 1, tipo: 'P', categoria: '2.01.95', emissao: '2026-02-03', valor: 500 }],
      analise_contas: [{ codigo: 9, entra_caixa: true }],
      analise_lancamentos: [{ conta: 9, data: '2026-02-04', valor: 7654, categoria: '1.01.01', situacao: 'Conciliado' }],
    };
    await preparar(page, st);
    await page.goto('/crm/crm-analise/caixa/2026');
    await page.waitForSelector('text=Do lucro ao dinheiro', { timeout: 60_000 });
    await expect(page.locator('body')).toContainText('Compra de mercadoria');
    await expect(page.locator('body')).toContainText('7.654');
    // Janeiro não tem lançamento (barra de altura zero); fevereiro tem o título e o extrato.
    await expect(page.locator('svg[aria-label^="Saldo dos títulos e variação dos bancos"]')).toBeVisible();
    await page.locator('svg[aria-label^="Saldo dos títulos e variação dos bancos"] rect.av-alvo').nth(1).hover();
    await expect(page.locator('.av-dica')).toContainText('7.654');
    await page.mouse.move(0, 0);
    await page.locator('svg[aria-label^="Passos da ponte"] rect.av-alvo').last().hover();
    await expect(page.locator('.av-dica')).toContainText('Variação dos bancos');
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Auditoria: aponta embarque e entrega com o banco simulado', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.analise = true;
    // Dados inventados.
    st.crm = {
      analise_sync: [{ ok: true, detalhe: { dre: true }, terminado_em: '2026-03-03T03:00:00Z' }],
      embarques_importacao: [{ nome_embarque: 'EMBARQUE INVENTADO', status_etapa: 'Produção' }],
      dossier_obra: [{ id: 'DOS-TESTE', client_name: 'Obra Inventada', status_master: 'Instalação', equipamento_entregue: false }],
    };
    await preparar(page, st);
    await page.goto('/crm/crm-analise/auditoria');
    await page.waitForSelector('text=Embarques com datas que não batem', { timeout: 60_000 });
    await expect(page.locator('body')).toContainText('EMBARQUE INVENTADO');
    await expect(page.locator('body')).toContainText('Obra Inventada (DOS-TESTE)');
    await expect(page.locator('.av-alerta')).toHaveCount(5);
    await expect(page.locator('.av-alerta.av-alerta--aviso')).toHaveCount(2);
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Metas 2027: ranking e simulação com o banco simulado', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.analise = true;
    // Dados inventados.
    st.crm = {
      crm_vendas: [{ codigo_pedido: 1, etapa: '70', data_venda: '2026-11-05', vendedor_codigo: 11, codigo_cliente: 1, valor_total: 12345 }],
      crm_vendedores: [{ codigo: 11, nome: 'Vendedor Inventado' }],
      crm_clientes: [{ codigo: 1, nome: 'Cliente Inventado' }],
    };
    await preparar(page, st);
    await page.goto('/crm/crm-analise/metas');
    await page.waitForSelector('text=Simulação da meta de 2027', { timeout: 60_000 });
    await expect(page.locator('body')).toContainText('Vendedor Inventado');
    await expect(page.locator('body')).toContainText('12.345');
    await expect(page.locator('.av-rank__l')).toHaveCount(1);
    await expect(page.locator('.av-calor').first()).toBeVisible();
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Premissas: mostra o padrão e a ligação das categorias', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.analise = true;
    // Dados inventados.
    st.crm = {
      analise_sync: [{ ok: true, detalhe: { dre: true }, terminado_em: '2026-03-03T03:00:00Z' }],
      analise_categorias: [{ codigo: '2.04.01', descricao: 'Categoria inventada' }],
      analise_premissas: [{ chave: 'irpj', valor: 0.17 }],
    };
    await preparar(page, st);
    await page.goto('/crm/crm-analise/premissas');
    await page.waitForSelector('text=Alíquotas e percentuais', { timeout: 60_000 });
    await expect(page.locator('input[aria-label="IRPJ"]')).toHaveValue('17');
    await expect(page.locator('input[aria-label="IRPJ, controle deslizante"]')).toHaveValue('17');
    // Tela escura: a caixa da tabela é de vidro (transparente), não branca, e o texto é claro.
    await expect(page.locator('.av .table-wrap').first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(page.locator('.av table.t tbody td').first()).toHaveCSS('color', 'rgb(244, 244, 242)');
    // Tela clara: o texto fica escuro.
    await page.getByRole('button', { name: 'Mudar para tela clara' }).click();
    await expect(page.locator('.av table.t tbody td').first()).toHaveCSS('color', 'rgb(21, 23, 26)');
    await expect(page.locator('body')).toContainText('Categoria inventada');
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Automação: leitura paginada, vincular sem recarregar', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1005);
    st.leads[1].status = 'Convertido';
    await preparar(page, st);
    await page.goto('/crm/crm-conversao/lead-cliente');
    await page.waitForSelector('text=Regra ativa', { timeout: 60_000 });
    await expect(page.locator('text=Sem vínculo')).toHaveCount(1);
    await page.evaluate(() => {
      window.__marca = 'mesma-pagina';
      window.CadastrosClientesStore = { criarOuVincularDeLead: async () => 'CLI-1' };
    });
    await page.locator('button:has-text("Vincular agora")').click();
    await expect(page.locator('text=Sem vínculo')).toHaveCount(0);
    await expect(page.locator('text=Vinculado').first()).toBeVisible();
    expect(await page.evaluate(() => window.__marca)).toBe('mesma-pagina');
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Canais: WhatsApp usa o helper único', async ({ page }) => {
    const st = novoEstado();
    await preparar(page, st);
    await page.goto('/crm/crm-canais');
    await page.waitForSelector('text=Como funciona', { timeout: 60_000 });
    await page.waitForSelector('button:has-text("WhatsApp")');
    await capturarOpen(page);
    await page.locator('button:has-text("WhatsApp")').first().click();
    expect(await urlAberta(page)).toMatch(/wa\.me\/55\d{10,11}\?text=/);
  });

  for (const [rota, nome] of [['crm-canais', 'Canais'], ['crm-conversao', 'Conversão'], ['crm-conversao/lead-cliente', 'Lead → Cliente']]) {
    test(`${nome}: falha de leitura mostra cartão de erro e "Tentar de novo" recupera`, async ({ page }) => {
      const erros = coletarErros(page);
      const st = novoEstado();
      st.leadsErro = true;
      await preparar(page, st);
      await page.goto('/crm/' + rota);
      await page.waitForSelector('text=Não foi possível carregar os leads', { timeout: 60_000 });
      await expect(page.locator('text=/Nenhum lead/')).toHaveCount(0);
      st.leadsErro = false;
      await page.locator('button:has-text("Tentar de novo")').click();
      await expect(page.locator('text=Não foi possível carregar os leads')).toHaveCount(0);
      expect(erros, erros.join('\n')).toEqual([]);
    });
  }

  /* Metas (/crm/crm-automacao): só a gestão. Números do teste são inventados e ficam só no Supabase simulado. */
  test('Metas: vendedor vê o aviso de acesso restrito e o item some do menu', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.acesso = 'vendedor';
    await preparar(page, st);
    await page.goto('/crm/crm-automacao');
    await page.waitForSelector('[data-testid="mp-restrito"]', { timeout: 60_000 });
    await expect(page.locator('.sidebar').getByText('Metas', { exact: true })).toHaveCount(0);
    expect(erros, erros.join('\n')).toEqual([]);
  });

  test('Metas: gestão abre Executivo, Vendedores e Cadastro; Vendas mostra a contribuição', async ({ page }) => {
    const erros = coletarErros(page);
    const st = novoEstado(1);
    st.acesso = 'gestao';
    const ano = new Date().getFullYear();
    const mes = new Date().getMonth() + 1;
    const dia = ano + '-' + String(mes).padStart(2, '0') + '-01';
    st.crm = {
      crm_vendas: [{ codigo_pedido: 1, numero_pedido: 'T1', etapa: '50', cancelado: false, devolvido: false, pendente: false, data_venda: dia, codigo_cliente: 9, vendedor_codigo: 7, valor_total: 100, pagamento: 'permuta', permuta_valor: 100 },
      { codigo_pedido: 2, numero_pedido: 'T2', etapa: '50', cancelado: false, devolvido: false, pendente: false, data_venda: dia, codigo_cliente: 10, vendedor_codigo: 7, valor_total: 40 }],
      /* O simulador não filtra: só a empresa do grupo tem cadastro aqui; o cliente 9 fica sem nome. */
      crm_clientes: [{ codigo: 10, nome: 'ESCAMAX TESTE' }],
      crm_propostas_omie: [
        { codigo_pedido: 11, numero_pedido: 'P1', data_emissao: dia, vendedor_codigo: 7, codigo_cliente: 9, valor_total: 50, cancelado: false, convertida: false },
        { codigo_pedido: 12, numero_pedido: 'P2', data_emissao: (ano - 2) + '-01-05', vendedor_codigo: 7, codigo_cliente: 9, valor_total: 999, cancelado: false, convertida: false },
      ],
      crm_metas: [{ ano, mes, tipo: 'total', chave: '', valor: 200 }, { ano, mes, tipo: 'vendedor', chave: '7', valor: 150 },
        { ano, mes, tipo: 'desafio', chave: '', valor: 240 }, { ano, mes, tipo: 'desafio', chave: '7', valor: 180 }],
      crm_vendedores: [{ codigo: 7, nome: 'Vendedor Teste', email: 'v@exemplo.com' }],
    };
    await preparar(page, st);
    await page.goto('/crm/crm-automacao');
    await page.waitForSelector('text=Ritmo do mês', { timeout: 60_000 });
    await expect(page.locator('.mp-card').first()).toContainText('Vendas');
    await expect(page.locator('.mp-card').first()).toContainText('em permuta');
    await page.locator('.seg button:has-text("Vendedores")').click();
    await expect(page).toHaveURL(/crm-automacao\/vendedores/);
    await expect(page.locator('[data-testid="mp-vendedores"]')).toContainText('Vendedor Teste');
    await expect(page.locator('[data-testid="mp-vendedores"]')).toContainText('do desafio');
    await page.locator('.seg button:has-text("Cadastro")').click();
    await expect(page.locator('[data-testid="mp-cadastro"]')).toBeVisible();
    await expect(page.locator('button:has-text("Gravar")').first()).toBeDisabled();
    /* A divisão da meta usa o vendido no ano anterior: aparece ao abrir o ano seguinte. */
    await page.goto('/crm/crm-automacao/cadastro?ano=' + (ano + 1));
    await expect(page.locator('[data-testid="mp-dividir"]')).toContainText('Preencher a grade', { timeout: 60_000 });
    await expect(page.locator('[data-testid="mp-dividir"]')).toContainText('Vendedor Teste');
    await page.goto('/crm/crm-metas');
    await page.waitForSelector('[data-testid="cm-forecast"]', { timeout: 60_000 });
    await expect(page.locator('[data-testid="cm-forecast"]')).toContainText('Vendedor Teste');
    await expect(page.locator('[data-testid="cm-permuta"]')).toContainText('em permuta');
    /* Quadro preto: meta e vendedores no lugar do produto que mais vendeu; o grupo é venda, mas fora da meta. */
    await expect(page.locator('[data-testid="cm-heroi-meta"]')).toContainText('50% de');
    await expect(page.locator('[data-testid="cm-heroi-meta"]')).toContainText('Vendedor Teste');
    /* O desafio aparece ao lado da meta, com o próprio nome; o % principal continua sendo o da meta. */
    await expect(page.locator('[data-testid="cm-heroi-desafio"]')).toContainText('desafio: 42% de');
    await expect(page.locator('[data-testid="cm-forecast"] table')).toContainText('do desafio');
    await expect(page.locator('[data-testid="cm-forecast-grupo"]')).toContainText('fora da meta');
    /* Propostas antigas ficam fora da cobertura até a pessoa trocar o prazo, que fica no endereço. */
    await expect(page.locator('[data-testid="cm-propostas-abertas"]')).toContainText('mais antigas');
    await page.locator('[data-testid="cm-propostas-abertas"] select').selectOption({ label: 'qualquer data' });
    await expect(page).toHaveURL(/propostas=/);
    await expect(page.locator('[data-testid="cm-propostas-abertas"]')).not.toContainText('mais antigas');
    await expect(page.locator('.badge', { hasText: /^Permuta$/ })).toHaveCount(1);
    /* O botão "Metas" saiu do cabeçalho de Vendas; o item "Metas" do menu lateral continua (gestão). */
    await expect(page.locator('main.main button:has-text("Metas")')).toHaveCount(0);
    await expect(page.locator('.sidebar').getByText('Metas', { exact: true })).toHaveCount(1);
    expect(erros, erros.join('\n')).toEqual([]);
  });
});
