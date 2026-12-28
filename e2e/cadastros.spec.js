'use strict';
/* Cadastros Mestres (Clientes e Fornecedores). Supabase simulado COM dados; o banco real nunca é tocado. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

const LEGADO = {
  id: 'c-legado', codigo: 'VPCLI-0100', razao_social: 'Cliente Legado', nome_fantasia: null, tipo_pessoa: 'PJ', cnpj: null, cpf: null,
  inscricao_estadual: null, contribuinte_icms: true, documento_pendente: false, email: null, telefone: '11999990000', contato: 'Ana',
  endereco: 'Rua Velha 10', cidade: 'Guarulhos', estado: 'SP',
  endereco_logradouro: null, endereco_complemento: null, endereco_bairro: null, endereco_cep: null, endereco_cidade: null, endereco_estado: null,
  ativo: true, criado_em: '2026-08-19T11:33:00Z', codigo_cliente_omie: 77,
};

async function preparar(page, st) {
  await page.addInitScript((email) => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Pessoa de teste', email, iniciais: 'PT', id: 't' }));
  }, st.email || 'gelson.simoes@verticalparts.com.br');
  await page.route('**/*.supabase.co/rest/v1/**', async (route) => {
    const req = route.request(); const url = new URL(req.url());
    const tabela = url.pathname.replace('/rest/v1/', ''); const m = req.method();
    const json = (s, b) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
    st.chamadas.push({ m, tabela, url: req.url(), body: req.postData() });
    if (tabela === 'clientes') {
      /* Conferência de documento único (cpf=eq./cnpj=eq.): o simulador não tem duplicatas. */
      if (m === 'GET' && /[?&](cpf|cnpj)=eq\./.test(url.search)) return json(200, []);
      if (m === 'GET') return json(200, st.clientes);
      if (m === 'PATCH') { st.patch = JSON.parse(req.postData()); return json(200, { ...LEGADO, ...st.patch }); }
    }
    if (tabela === 'leads' && m === 'GET') return json(200, st.leads);
    if (tabela === 'fornecedores' && m === 'GET') return json(200, []);
    if (tabela === 'rpc/crm_acesso') return json(200, st.acesso || null);
    if (tabela === 'crm_vendas' && m === 'GET') return json(200, st.vendas || []);
    if (tabela === 'crm_clientes' && m === 'GET') return json(200, st.compradores || []);
    return route.fallback();
  });
}

/* No CI a 1ª tela de cada worker compila os .jsx (até ~45 s): espera a lista aparecer com folga antes das conferências. */
async function abrir(page, url) {
  await page.goto(url);
  await page.getByPlaceholder(/Buscar por código/).waitFor({ timeout: 90_000 });
}

test.describe('Cadastros › Clientes', () => {
  test('lista abre sem erro de JS e mostra o cliente, com a cidade mesmo quando só há a coluna antiga', async ({ page }) => {
    const erros = coletarErros(page);
    const st = { clientes: [LEGADO], leads: [], chamadas: [] };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes');
    await expect(page.getByText('Cliente Legado')).toBeVisible();
    await expect(page.locator('article').first()).toContainText('Guarulhos/SP');
    expect(erros).toEqual([]);
  });

  test('editar cliente que só tem cidade/UF/endereço nas colunas antigas preserva esses dados ao salvar', async ({ page }) => {
    const st = { clientes: [LEGADO], leads: [], chamadas: [], patch: null };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes/' + LEGADO.id);
    await expect(page.getByText('Editar cliente VPCLI-0100')).toBeVisible();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect.poll(() => st.patch).not.toBeNull();
    expect(st.patch.cidade).toBe('Guarulhos');
    expect(st.patch.estado).toBe('SP');
    expect(st.patch.endereco).toContain('Rua Velha 10');
  });

  test('PJ guarda também o CPF do responsável (opcional) e CPF inválido é recusado antes de gravar', async ({ page }) => {
    const st = { clientes: [{ ...LEGADO, cnpj: '11222333000181' }], leads: [], chamadas: [], patch: null };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes/' + LEGADO.id);
    await expect(page.getByText('Editar cliente VPCLI-0100')).toBeVisible();
    const campo = page.locator('label', { hasText: 'CPF do responsável (opcional)' }).locator('..').locator('input');
    await campo.fill('111.111.111-11');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await page.waitForTimeout(800);
    expect(st.patch).toBeNull();
    await campo.fill('227.295.968-79');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect.poll(() => st.patch).not.toBeNull();
    expect(st.patch.cnpj).toBe('11222333000181');
    expect(st.patch.cpf).toBe('22729596879');
    expect(st.patch.tipo_pessoa).toBe('PJ');
  });

  test('histórico consulta só leads não excluídos (filtra excluido_em)', async ({ page }) => {
    const st = { clientes: [LEGADO], leads: [{ id: 'LD-1', building: 'Lead apagado', origin: 'Site', owner: 'X', status: 'Sem retorno', date: '2026-01-02', excluido_em: '2026-02-01' }], chamadas: [] };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes/' + LEGADO.id + '/historico');
    await expect(page.getByText('Score de relacionamento')).toBeVisible();
    const q = st.chamadas.find((c) => c.tabela === 'leads');
    expect(q.url).toContain('excluido_em=is.null');
  });

  test('link de cliente inexistente mostra "não encontrado" e não abre formulário', async ({ page }) => {
    const st = { clientes: [LEGADO], leads: [], chamadas: [] };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes/nao-existe');
    await expect(page.getByText('Cliente não encontrado.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Novo cliente' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cadastrar cliente' })).toHaveCount(0);
  });

  test('busca por CNPJ com pontuação acha o cliente', async ({ page }) => {
    const st = { clientes: [{ ...LEGADO, cnpj: '11222333000181' }], leads: [], chamadas: [] };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes');
    await page.getByPlaceholder(/Buscar por código/).fill('11.222.333/0001-81');
    await expect(page.getByText('1 cliente(s) encontrado(s)')).toBeVisible();
  });
});

test.describe('Cadastros › Clientes: valores e filtros', () => {
  const comVendas = () => ({
    acesso: 'gestao', leads: [], chamadas: [],
    clientes: [{ ...LEGADO, codigo_cliente_omie: 10 }],
    vendas: [{ codigo_cliente: 10, valor_total: 1500, data_venda: '2026-05-10' }, { codigo_cliente: 20, valor_total: 900, data_venda: '2026-05-11' }],
    compradores: [{ codigo: 20, nome: 'Comprador Sem Cadastro', uf: 'SP' }],
  });

  test('gestão vê o total comprado, e cada filtro tem seu endereço', async ({ page }) => {
    const erros = coletarErros(page);
    await preparar(page, comVendas());
    await abrir(page, '/cadastros/cadastro-clientes');
    await expect(page.getByText('em vendas de 1 clientes do cadastro')).toBeVisible();
    await page.getByRole('button', { name: /Fora do cadastro/ }).click();
    await expect(page).toHaveURL(/cadastro-clientes\/fora$/);
    await expect(page.getByText('Comprador Sem Cadastro')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Comprador Sem Cadastro')).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: /Já compraram/ }).click();
    await page.getByRole('button', { name: 'Abrir cliente' }).click();
    await expect(page).toHaveURL(/cadastro-clientes\/c-legado$/);
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page).toHaveURL(/cadastro-clientes\/compraram$/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Abrir cliente' })).toBeVisible({ timeout: 60_000 });
    expect(erros).toEqual([]);
  });

  test('quem não é Gelson nem Diego vê os valores borrados, e o valor nem é pedido ao banco', async ({ page }) => {
    const st = { ...comVendas(), email: 'outra.pessoa@exemplo.com' };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes');
    await expect(page.locator('.clf-manchete .vp-borrado')).toBeVisible();
    await expect(page.locator('article .vp-borrado')).toBeVisible();
    await expect(page.getByText('1.500')).toHaveCount(0);
    const lidas = st.chamadas.filter((c) => c.tabela === 'crm_vendas');
    expect(lidas.length).toBeGreaterThan(0);
    expect(lidas.filter((c) => c.url.includes('valor_total'))).toEqual([]);
  });

  test('cadastro sem Omie e sem negócio fechado não aparece, e /novo não abre formulário', async ({ page }) => {
    const st = { ...comVendas(), clientes: [{ ...LEGADO, codigo_cliente_omie: 10 }, { ...LEGADO, id: 'p', razao_social: 'Só Interessado', codigo_cliente_omie: null }] };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes/novo');
    await expect(page.getByText('1 cliente(s) encontrado(s)')).toBeVisible();
    await expect(page.getByText('Só Interessado')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cadastrar cliente' })).toHaveCount(0);
  });

  test('quem não é do CRM não vê valores nem lê as vendas', async ({ page }) => {
    const st = { ...comVendas(), acesso: null };
    await preparar(page, st);
    await abrir(page, '/cadastros/cadastro-clientes');
    await expect(page.getByText('Cadastro central de clientes.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Já compraram/ })).toHaveCount(0);
    expect(st.chamadas.filter((c) => c.tabela === 'crm_vendas')).toEqual([]);
  });
});

test.describe('Cadastros › Fornecedores', () => {
  test('lista abre sem erro de JS', async ({ page }) => {
    const erros = coletarErros(page);
    await preparar(page, { clientes: [], leads: [], chamadas: [] });
    await abrir(page, '/cadastros/cadastro-fornecedores');
    await expect(page.getByText('Nenhum fornecedor encontrado.')).toBeVisible();
    expect(erros).toEqual([]);
  });
});
