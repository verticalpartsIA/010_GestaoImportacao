'use strict';
/* Gate de Validação de NCM (PC-13): card na Solicitação e banner do Soft Gate.
   Supabase simulado (e2e/helpers.js): o banco de produção nunca é tocado. A função ncm_decidir é respondida pelo teste. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

const FICHA = '11111111-2222-3333-4444-555555555555';
const SOL = {
  id: 77, numero_solicitacao: 'SOL-20261209-00077', status: 'convertido_em_ficha', tipo_equipamento: 'elevador', categoria_sku: 'VPEL',
  cliente_nome: 'Cliente Teste', solicitante_nome: 'Guilherme Garcia', solicitante_email: 'guilherme@verticalparts.com.br',
  descricao_inicial: 'Placa de monitoramento', ficha_tecnica_id: FICHA, anexos: [], data_criacao: '2026-12-01T13:00:00Z',
  pendente_com: null, ncm_status: 'Pendente',
};

async function preparar(page, { nivel, ficha, porCodigo, erroPorCodigo }) {
  const estado = { ficha: Object.assign({}, ficha), rpc: [] };
  await page.addInitScript(() => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Bianca Mayumi', email: 'bianca@verticalparts.com.br', iniciais: 'BM', id: 't' }));
  });
  await page.route('**/*.supabase.co/rest/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const caminho = url.pathname.replace('/rest/v1/', '');
    const m = req.method();
    const objeto = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    const responder = (linhas) => (objeto ? (linhas.length ? json(200, linhas[0]) : json(406, { code: 'PGRST116' })) : json(200, linhas));
    if (caminho === 'solicitacoes_produto' && m === 'GET') return responder([SOL]);
    if (caminho === 'perfis' && m === 'GET') return responder([{ nivel: nivel || 'Colaborador' }]);
    if (caminho === 'fichas_tecnicas' && m === 'GET') {
      if (url.searchParams.has('codigo_produto')) return erroPorCodigo ? json(500, { message: 'falhou' }) : responder(porCodigo || []);
      return responder([estado.ficha]);
    }
    if (caminho === 'ncm_historico_eventos' && m === 'GET') return responder([]);
    if (caminho === 'rpc/ncm_solicitar_revisao' && m === 'POST') {
      const corpo = JSON.parse(req.postData());
      estado.rpc.push(corpo);
      estado.ficha.ncm_status = 'Revisao_Solicitada';
      estado.ficha.ncm_motivo_revisao = corpo.p_motivo || null;
      return json(200, { ficha_id: FICHA, ncm_status: 'Revisao_Solicitada', destinatario: corpo.p_destinatario });
    }
    if (caminho === 'rpc/ncm_decidir' && m === 'POST') {
      const corpo = JSON.parse(req.postData());
      estado.rpc.push(corpo);
      estado.ficha.ncm_status = corpo.p_acao === 'validar' ? 'Validado' : 'Revisao_Solicitada';
      estado.ficha.ncm_motivo_revisao = corpo.p_motivo || null;
      return json(200, { ficha_id: FICHA, ncm_status: estado.ficha.ncm_status });
    }
    return route.fallback();
  });
  return estado;
}

const FICHA_PENDENTE = { id: FICHA, codigo_produto: 'VPEL-900', ncm_recomendado: '84283100', ncm_status: 'Pendente' };

test('card: Importação valida o NCM pendente e o estado vira verde', async ({ page }) => {
  const erros = coletarErros(page);
  const dialogos = []; /* nenhuma janela alert/confirm: validar não pode gravar nada além de ncm_decidir */
  page.on('dialog', async (d) => { dialogos.push(d.message()); await d.dismiss(); });
  const estado = await preparar(page, { nivel: 'Administrador', ficha: FICHA_PENDENTE });
  await page.goto('/engenharia/solicitacoes-produto/77');
  const card = page.getByTestId('ncm-card');
  await expect(card).toHaveAttribute('data-estado', 'pendente', { timeout: 60_000 });
  await card.getByRole('button', { name: 'Validar NCM' }).click();
  await expect(card).toHaveAttribute('data-estado', 'validado');
  expect(estado.rpc).toEqual([{ p_ficha_id: FICHA, p_acao: 'validar', p_motivo: null }]);
  expect(dialogos).toEqual([]);
  expect(erros).toEqual([]);
});

test('card: solicitar revisão exige motivo de 10 letras e vira vermelho', async ({ page }) => {
  const estado = await preparar(page, { nivel: 'Administrador', ficha: FICHA_PENDENTE });
  await page.goto('/engenharia/solicitacoes-produto/77');
  const card = page.getByTestId('ncm-card');
  await expect(card).toHaveAttribute('data-estado', 'pendente', { timeout: 60_000 });
  await card.getByRole('button', { name: 'Solicitar revisão' }).click();
  const enviar = page.getByRole('button', { name: 'Solicitar revisão' }).last();
  await expect(enviar).toBeDisabled();
  await page.getByLabel('Quem recebe a revisão').selectOption('felipe.barros@verticalparts.com.br');
  await page.locator('textarea').fill('NCM de outra família de produto');
  await expect(enviar).toBeEnabled();
  await enviar.click();
  await expect(card).toHaveAttribute('data-estado', 'revisao');
  await expect(card).toContainText('NCM de outra família de produto');
  /* o autor da Solicitação (guilherme@) não está na lista: vem marcado o primeiro; quem pede pode trocar */
  expect(estado.rpc[0]).toMatchObject({ p_destinatario: 'felipe.barros@verticalparts.com.br', p_motivo: 'NCM de outra família de produto' });
});

test('card: quem não tem a alçada não valida, mas pode solicitar revisão', async ({ page }) => {
  await preparar(page, { nivel: 'Colaborador', ficha: FICHA_PENDENTE });
  await page.goto('/engenharia/solicitacoes-produto/77');
  const card = page.getByTestId('ncm-card');
  await expect(card).toHaveAttribute('data-estado', 'pendente', { timeout: 60_000 });
  await expect(card.getByRole('button', { name: 'Validar NCM' })).toHaveCount(0);
  /* qualquer usuário com acesso à Ficha pode solicitar a revisão; só validar exige a alçada */
  await expect(card.getByRole('button', { name: 'Solicitar revisão' })).toHaveCount(1);
});

test('card: ficha sem NCM aparece como "Sem NCM — precisam ser tratados" e sem botão de validar', async ({ page }) => {
  await preparar(page, { nivel: 'Administrador', ficha: { id: FICHA, ncm_recomendado: null, ncm_status: 'Pendente' } });
  await page.goto('/engenharia/solicitacoes-produto/77');
  const card = page.getByTestId('ncm-card');
  await expect(card).toHaveAttribute('data-estado', 'sem_ncm', { timeout: 60_000 });
  await expect(card).toContainText('Sem NCM');
  await expect(card.getByRole('button', { name: 'Validar NCM' })).toHaveCount(0);
});

async function montarBanner(page, codigos) {
  await page.evaluate((cods) => {
    const el = document.createElement('div'); el.id = 'banner-teste'; document.body.appendChild(el);
    ReactDOM.createRoot(el).render(React.createElement(window.NcmWarningBanner, { codigos: cods }));
  }, codigos);
}

test('banner (Soft Gate): conta só ficha com NCM não validado; sem NCM e sem ficha ficam à parte', async ({ page }) => {
  await preparar(page, {
    nivel: 'Colaborador', ficha: FICHA_PENDENTE,
    porCodigo: [
      { id: 'a', codigo_produto: 'A-OK', ncm_recomendado: '1', ncm_status: 'Validado' },
      { id: 'b', codigo_produto: 'B-PEND', ncm_recomendado: '1', ncm_status: 'Pendente' },
      { id: 'c', codigo_produto: 'C-SEMNCM', ncm_recomendado: '', ncm_status: 'Pendente' },
    ],
  });
  await page.goto('/engenharia/solicitacoes-produto/77');
  await expect(page.getByTestId('ncm-card')).toBeVisible({ timeout: 60_000 });
  await montarBanner(page, ['A-OK', 'B-PEND', 'C-SEMNCM', 'D-SEMFICHA']);
  const banner = page.getByTestId('ncm-banner');
  await expect(banner).toContainText('NCM pendente de validação');
  await expect(banner).toContainText('B-PEND');
  await expect(banner).not.toContainText('A-OK');
  await expect(banner).toContainText('Sem NCM — precisam ser tratados');
  await expect(banner).toContainText('C-SEMNCM');
  await expect(banner).toContainText('Sem Ficha Técnica cadastrada');
  await expect(banner).toContainText('não impede salvar');
});

test('banner (Soft Gate): leitura que falha avisa que não foi possível conferir (nunca "validado")', async ({ page }) => {
  await preparar(page, { nivel: 'Colaborador', ficha: FICHA_PENDENTE, erroPorCodigo: true });
  await page.goto('/engenharia/solicitacoes-produto/77');
  await expect(page.getByTestId('ncm-card')).toBeVisible({ timeout: 60_000 });
  await montarBanner(page, ['A-OK']);
  await expect(page.getByTestId('ncm-banner')).toContainText('Não foi possível conferir');
});

test('lista de fichas: o filtro "Sem NCM" mostra só as fichas que ainda precisam de NCM', async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(() => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Bianca Mayumi', email: 'bianca@verticalparts.com.br', iniciais: 'BM', id: 't' }));
  });
  const base = { arquivado: false, categoria_produto: 'Peças', criado_em: '2026-12-01T10:00:00Z', atualizado_em: '2026-12-01T10:00:00Z', identificacao: {}, cats: [] };
  const fichas = [
    Object.assign({ id: 'f1', numero_documento: 'VPFT1', nome_produto: 'Produto SEM-NCM-UM', codigo_produto: 'VPEL-1', ncm_recomendado: '', ncm_status: 'Pendente' }, base),
    Object.assign({ id: 'f2', numero_documento: 'VPFT2', nome_produto: 'Produto COM-NCM-PENDENTE', codigo_produto: 'VPEL-2', ncm_recomendado: '84283100', ncm_status: 'Pendente' }, base),
    Object.assign({ id: 'f3', numero_documento: 'VPFT3', nome_produto: 'Produto VALIDADO', codigo_produto: 'VPEL-3', ncm_recomendado: '84283100', ncm_status: 'Validado' }, base),
  ];
  await page.route('**/*.supabase.co/rest/v1/fichas_tecnicas*', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fichas) });
  });
  await page.goto('/engenharia/ficha-tecnica');
  const filtro = page.getByLabel('Filtrar por situação do NCM');
  await expect(filtro).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Produto SEM-NCM-UM')).toBeVisible();
  await expect(filtro.locator('option', { hasText: 'Sem NCM (1)' })).toHaveCount(1);
  await filtro.selectOption('sem_ncm');
  await expect(page.getByText('Produto SEM-NCM-UM')).toBeVisible();
  await expect(page.getByText('Produto COM-NCM-PENDENTE')).toHaveCount(0);
  await expect(page.getByText('Produto VALIDADO')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('Central de Decisões: tarefa de NCM tem "Ver documento" (abre a Ficha) e não tem Aprovar/Reprovar; outros tipos seguem iguais', async ({ page }) => {
  const erros = coletarErros(page);
  const EU = 'andreia.oliveira@verticalparts.com.br';
  const agora = new Date().toISOString();
  const pendentes = [
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', tipo: 'validacao_ncm', papel_requerido: 'importacao_ncm', status: 'pendente', referencia_tabela: 'fichas_tecnicas', referencia_id: FICHA,
      aprovadores_esperados: [EU], contexto: { titulo: 'Cabo NCM-TAREFA — NCM 84283100', nome_produto: 'Cabo NCM-TAREFA', ncm: '84283100', prazo_em: '2026-12-11' }, criado_em: agora },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', tipo: 'montador_entra_obra_rh', papel_requerido: 'importacao_ncm', status: 'pendente', numero_cotacao: 9101,
      aprovadores_esperados: [EU], contexto: { cliente: 'Cliente Outro Tipo' }, criado_em: agora },
  ];
  await page.addInitScript((email) => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Andreia Oliveira', email, iniciais: 'AO', id: 't' }));
  }, EU);
  await page.route('**/*.supabase.co/rest/v1/**', async (route) => {
    const req = route.request(); const url = new URL(req.url());
    const tabela = url.pathname.replace('/rest/v1/', '');
    if (req.method() !== 'GET') return route.fallback();
    const objeto = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (tabela === 'perfis') { const p = { id: 'p1', nivel: 'Comum', nome: 'Andreia Oliveira', email: EU }; return objeto ? json(200, p) : json(200, [p]); }
    if (tabela === 'decisoes_gerenciais') { const st = url.searchParams.get('status') || ''; if (st.includes('pendente')) return json(200, pendentes); return json(200, []); }
    return route.fallback();
  });
  await page.goto('/geral/decisoes');
  await expect(page.getByText('Cabo NCM-TAREFA')).toBeVisible({ timeout: 60_000 });
  const cartaoNcm = page.locator('#decisao-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1');
  await expect(cartaoNcm.getByRole('button', { name: 'Ver documento' })).toBeVisible();
  await expect(cartaoNcm.getByRole('button', { name: 'Aprovar' })).toHaveCount(0);
  await expect(cartaoNcm.getByRole('button', { name: 'Reprovar' })).toHaveCount(0);
  const cartaoOutro = page.locator('#decisao-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2');
  await expect(cartaoOutro.getByRole('button', { name: 'Aprovar' })).toBeVisible();
  await cartaoNcm.getByRole('button', { name: 'Ver documento' }).click();
  await expect(page).toHaveURL(new RegExp('/ficha-tecnica/' + FICHA));
  expect(erros).toEqual([]);
});

test('Dashboard: os cartões de NCM chegam nos perfis Engenharia e Importação (dados reais do Supabase simulado)', async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(() => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Bianca Mayumi', email: 'bianca@verticalparts.com.br', iniciais: 'BM', id: 't' }));
  });
  const agora = new Date().toISOString();
  const fichas = [
    { id: 'a', ncm_recomendado: '84283100', ncm_status: 'Pendente', ncm_data_validacao: null },
    { id: 'b', ncm_recomendado: '', ncm_status: 'Pendente', ncm_data_validacao: null },
    { id: 'c', ncm_recomendado: '84283100', ncm_status: 'Revisao_Solicitada', ncm_data_validacao: null },
    { id: 'd', ncm_recomendado: '84283100', ncm_status: 'Validado', ncm_data_validacao: agora },
  ];
  await page.route('**/*.supabase.co/rest/v1/**', async (route) => {
    const req = route.request(); const tabela = new URL(req.url()).pathname.replace('/rest/v1/', '');
    if (req.method() !== 'GET') return route.fallback();
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (tabela === 'fichas_tecnicas' && (new URL(req.url()).searchParams.get('select') || '').includes('ncm_status')) return json(fichas);
    if (tabela === 'ncm_historico_eventos') return json([
      { ficha_id: 'd', tipo_evento: 'proposto', data_evento: agora }, { ficha_id: 'd', tipo_evento: 'validado', data_evento: agora }]);
    return route.fallback();
  });
  await page.goto('/geral/dashboard');
  await expect(page.locator('#root')).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => window.__VP_SB && window.__VP_SB.loadDashboardData, null, { timeout: 60_000 });
  for (const perfil of ['engenharia', 'importacao']) {
    const kpis = await page.evaluate(async (p) => (await window.__VP_SB.loadDashboardData(p, '30 dias')).kpis[p].map((k) => [k.label, k.value, k.sub]), perfil);
    const por = Object.fromEntries(kpis.map(([l, v, s]) => [l, { v, s }]));
    expect(por['NCM pendentes de validação'].v).toBe('1');
    expect(por['NCM pendentes de validação'].s).toContain('1 sem NCM para tratar');
    expect(por['NCM validados hoje'].v).toBe('1');
    expect(por['NCM: tempo médio de validação'].v).toBe('0,0');
    if (perfil === 'engenharia') expect(por['NCM em revisão'].v).toBe('1');
  }
  expect(erros).toEqual([]);
});
