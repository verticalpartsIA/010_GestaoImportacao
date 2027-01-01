'use strict';
/* Fabricação única (31/12/2026). Banco simulado em memória: imita as funções fab_* e public_oficina_*; nada toca a produção.
   As regras do banco de verdade são testadas à parte, em supabase/tests/fabricacao-unica/rodar.sh. */
const { test, expect } = require('./fixtures');
const { coletarErros } = require('./helpers');

const ID = '20000000-0000-0000-0000-000000000001', TOKEN = 'tokendeteste000000000001';
const textos = ['Furação', 'Calhas', 'Disjuntores', 'Ligação', 'Resistor', 'Teste'];
function novaOrdem(extra) {
  return { id: ID, numero: 'OP-0901-Q1', tipo: 'quadro', codigo: 'QC-10A', titulo: 'Montagem — QC-10A', quantidade: 1, item_codigo: null, descricao: 'Quadro de comando de teste', pedido: '9007', origem: 'pedido_venda', omie_etapa: '20', linhas: [{ quantidade: 2, unidade: 'UN' }], pedido_codigo: 1, unidade: 1, unidades: 2,
    cliente: 'Cliente de teste', prazo: '2099-01-15', status: 'aguardando', liberada_em: '2026-12-01T12:00:00Z', devolvida_motivo: null, conferida_em: null, conferida_por: null, enviados: [], problemas: [], historico: [], itens_pedido: [], irmas_abertas: 0, mae: null, sobra: null, desfaz: [],
    materiais: [{ codigo: 'MP-001', descricao: 'Disjuntor', unidade: 'PC', necessario: 2, estoque: 1 }],
    passos: textos.map((texto, i) => ({ id: 'e' + i, grupo: 'etapa', ordem: i + 1, texto, descricao: null, peso: [17, 17, 17, 17, 16, 16][i], feita: false, em: null, por: null })), ...extra };
}
/* `estado.falhar`: nome da função que fica sem resposta. */
async function simular(page, estado) {
  const pode = { desmarcar: true, conferir: true, cancelar: true, apontar_hh: false, ver_hh: false, enviar: false, liberar: true };
  const o = estado.ordem, agora = () => new Date().toISOString();
  const marcar = (a, por) => { const p = o.passos.find((x) => x.id === a.p_passo); const ja = p.feita && a.p_feita ? p.por : null; if (!ja) { p.feita = a.p_feita; p.por = a.p_feita ? por : null; p.em = a.p_feita ? agora() : null; } o.status = o.passos.some((x) => x.feita) ? 'em_producao' : 'aguardando'; return { ja_por: ja, ordem: o }; };
  const problema = (a, por) => { if (a.p_acao === 'abrir') o.problemas.push({ id: 'p' + o.problemas.length, codigo: a.p_codigo, texto: a.p_texto, para: a.p_para, aberto: true, aberto_em: agora(), aberto_por: por }); else Object.assign(o.problemas.find((x) => x.id === a.p_id), { aberto: false, resolvido_em: agora(), resolvido_por: por }); return { ordem: o }; };
  const F = {
    fab_ordens_listar: (a) => ({ tipos: ['quadro', 'corrimao', 'corte'], feriados: [], pode, ordens: [o].filter((x) => (x.status === 'concluida') === !!a.p_concluidas) }),
    fab_ordem_obter: () => ({ ...o, pode, feriados: [] }),
    fab_etapa_marcar: (a) => { const r = marcar(a, 'teste@exemplo.com.br'); return { ...r, ordem: { ...o, pode } }; },
    fab_problema: (a) => { problema(a, 'teste@exemplo.com.br'); return { ordem: { ...o, pode } }; },
    fab_corrimao_liberar: (a) => { estado.metros = a.p_metros; Object.assign(o, { liberada_em: agora(), quantidade: a.p_metros[0], unidades: a.p_metros.length, soma_da_linha: 84, pecas_da_linha: a.p_metros.length, pecas: a.p_metros.map((quantidade, i) => ({ id: i ? 'irma' + i : o.id, numero: 'OP-' + i, quantidade })) }); return { ordem: { ...o, pode } }; },
    fab_ordem_conferir: () => { Object.assign(o, { status: 'concluida', conferida_em: agora(), conferida_por: 'teste@exemplo.com.br' }); return { pedido_concluido: false, ordem: { ...o, pode } }; },
    public_oficina_obter: (a) => (a.p_token === TOKEN ? o : null),
    public_oficina_marcar: (a) => marcar(a, a.p_por),
    public_oficina_problema: (a) => problema(a, a.p_por),
  };
  await page.route('**/rest/v1/rpc/**', async (route) => {
    const nome = new URL(route.request().url()).pathname.split('/').pop();
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (!F[nome]) return route.fallback();
    if (estado.falhar === nome) return route.abort('failed');
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(F[nome](route.request().postDataJSON() || {})) });
  });
}
async function abrirHub(page, url, grupos = ['Logística Interna']) {
  await page.addInitScript((gruposAlocados) => {
    sessionStorage.setItem('vpprd_sso_ok', '1');
    sessionStorage.setItem('vpprd_user', JSON.stringify({ nome: 'Teste', email: 'teste@exemplo.com.br', iniciais: 'T', id: 't', gruposAlocados }));
  }, grupos);
  await page.goto(url);
  await expect(page.locator('.app .main')).toBeVisible({ timeout: 45_000 });
  await page.evaluate(() => { const b = document.getElementById('vp-boot'); if (b) b.remove(); });
}
const feitas = (page) => page.locator('.fab-et.t-ok');

test('do começo à conferência só com o teclado; a ordem sai das abertas', async ({ page }) => {
  const erros = coletarErros(page), estado = { ordem: novaOrdem() };
  await simular(page, estado);
  await abrirHub(page, '/logistica/fabricacao');
  await page.getByRole('link', { name: 'Começar: Pedido 9007, quadro 1 de 2' }).focus();
  await page.keyboard.press('Enter');
  await page.locator('.fab-agora button').focus();
  for (let i = 1; i <= 6; i++) { await page.keyboard.press('Enter'); await expect(feitas(page)).toHaveCount(i); }
  expect(estado.ordem.status).toBe('em_producao');   // a última etapa não conclui
  await page.getByRole('button', { name: 'Conferi e concluo a ordem' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Concluída por teste')).toBeVisible();
  await page.locator('.fab-volta').click();
  await expect(page.getByText('Nenhuma ordem aberta')).toBeVisible();
  expect(erros).toEqual([]);
});

test('falta que para o trabalho bloqueia as etapas até chegar', async ({ page }) => {
  await simular(page, { ordem: novaOrdem() });
  await abrirHub(page, '/logistica/fabricacao/' + ID);
  await page.getByRole('button', { name: 'Falta peça ou tem problema' }).click();
  await page.getByLabel(/Peça que falta/).fill('MP-001');
  await page.getByRole('button', { name: 'Avisar', exact: true }).click();
  await expect(page.getByText('Responda se dá para continuar.')).toBeVisible();
  await page.getByText('Não, parou').click();
  await page.getByRole('button', { name: 'Avisar', exact: true }).click();
  await expect(page.getByText('Parada: Falta MP-001')).toBeVisible();
  await expect(page.locator('.fab-et button').first()).toBeDisabled();
  await page.getByRole('button', { name: 'Chegou, continuar' }).click();
  await expect(page.locator('.fab-et button').first()).toBeEnabled();
});

test('sem resposta do servidor: nada aparece marcado e dá para tentar de novo', async ({ page }) => {
  const estado = { ordem: novaOrdem(), falhar: 'fab_etapa_marcar' };
  await simular(page, estado);
  await abrirHub(page, '/logistica/fabricacao/' + ID);
  await page.locator('.fab-agora button').click();
  await expect(page.getByRole('alert')).toContainText('Não gravou');
  await expect(feitas(page)).toHaveCount(0);
  estado.falhar = null;
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(feitas(page)).toHaveCount(1);
});

for (const [antigo, tipo] of [['/quadros-de-comando/evolucao-fabricacao', 'quadro'], ['/logistica/evolucao-fabricacao', 'quadro'], ['/logistica/fabricacao-corrimao', 'corrimao'], ['/logistica/fabricacao-corte', 'corte']]) {
  test(`endereço antigo ${antigo} abre a lista no filtro certo`, async ({ page }) => {
    await simular(page, { ordem: novaOrdem() });
    await abrirHub(page, antigo);
    await expect(page).toHaveURL(new RegExp(`/logistica/fabricacao\\?tipo=${tipo}$`));
    await expect(page.locator('.fab-cab h1')).toHaveText('Fabricação');
    if (tipo !== 'quadro') return;
    await page.getByRole('link', { name: /Pedido 9007/ }).first().click();   // abrir a ordem e voltar mantém o filtro
    await expect(page).toHaveURL(new RegExp(ID)); await page.locator('.fab-volta').click();
    await expect(page).toHaveURL(/\/logistica\/fabricacao\?tipo=quadro$/);
  });
}

for (const caminho of ['fabricacao-quadro', 'fabricacao-oficina']) {
  test(`oficina em 390 px por /${caminho}/<token>: pede o nome, marca e não oferece a conferência final`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await simular(page, { ordem: novaOrdem() });
    await page.addInitScript(() => localStorage.removeItem('fo_nome'));
    await page.goto(`/${caminho}/${TOKEN}`);
    await page.getByLabel('Seu nome').fill('Montador');
    await page.getByRole('button', { name: 'Começar' }).click();
    for (let i = 1; i <= 6; i++) { await page.getByRole('button', { name: 'Terminei', exact: true }).click(); await expect(feitas(page)).toHaveCount(i); }
    await expect(page.getByText('Chame quem faz a conferência final')).toBeVisible();
    await expect(page.getByRole('button', { name: /Conferi/ })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('corrimão: o PCP diz em quantas peças cortar, e só libera quando a soma fecha com o pedido', async ({ page }) => {
  const estado = { ordem: novaOrdem({ tipo: 'corrimao', codigo: 'CR-01', item_codigo: 'CR-01', quantidade: 84, unidades: 1, liberada_em: null, linha: 1, linhas: [{ seq: 1, quantidade: 84, unidade: 'M' }], metros_da_linha: 84, divisivel: true, pecas: [{ id: ID, numero: 'OP-0', quantidade: 84 }] }) };
  await simular(page, estado);
  await abrirHub(page, '/logistica/fabricacao/' + ID);
  await expect(page.locator('.fab-et button').first()).toBeDisabled();
  await page.getByRole('button', { name: 'Uma peça a mais' }).click();
  await page.getByRole('button', { name: 'Uma peça a mais' }).click();
  await page.getByLabel('Peça 1, metros').fill('30');
  await expect(page.getByText('Passam 2 m para fechar com o pedido.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Liberar 3 peças' })).toBeDisabled();
  await page.getByLabel('Peça 3, metros').fill('26');
  await page.getByRole('button', { name: 'Liberar 3 peças' }).click();
  await expect(page.getByText('Linha cortada em 3 peças')).toBeVisible();
  expect(estado.metros).toEqual([30, 28, 26]);
  await expect(page.locator('.fab-et button').first()).toBeEnabled();
});

test('folha impressa tem todas as etapas e materiais, sem botões', async ({ page }) => {
  await simular(page, { ordem: novaOrdem() });
  await abrirHub(page, '/logistica/fabricacao/' + ID);
  await expect(page.locator('.fab-et')).toHaveCount(6);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.fab-et:visible')).toHaveCount(6);
  await expect(page.locator('.fab-mat tbody tr:visible')).toHaveCount(1);
  await expect(page.locator('.fab button:visible')).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });
});

test('Emissão de NF: fabricado só aguarda nota quando também está em Faturar no Omie', async ({ page }) => {
  const erros = coletarErros(page);
  const pedido = (n, etapa) => ({ codigo_pedido: n, numero_pedido: String(n), etapa, cliente_nome: 'Cliente de teste', entrada_em: '2026-12-01', faturado: false, cancelado: false, valor_total: 10 });
  const tabelas = { pcp_pedidos: [pedido(9001, '20'), pedido(9002, '50'), pedido(9003, '50')], pcp_expedicoes: [], pcp_pedido_acompanhamento: [],
    pcp_ordens: [[9001, 'concluida'], [9002, 'concluida'], [9003, 'em_producao']].map(([pedido_codigo, status]) => ({ id: 'm' + pedido_codigo, numero: 'OP-' + pedido_codigo, pedido_codigo, status, created_at: '2026-12-01', data_finalizacao: null, prazo_entrega: null })) };
  await page.route(/\/rest\/v1\/pcp_(pedidos|ordens|expedicoes|pedido_acompanhamento)\?/, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(tabelas[new URL(route.request().url()).pathname.split('/').pop()]) }));
  await abrirHub(page, '/adm-financeiro/emissao-nf', ['Adm/Financeiro']);
  const linhas = page.locator('.pcp-grid tbody tr');
  await expect(linhas).toHaveCount(1); await expect(linhas).toContainText('9002');
  await page.getByRole('button', { name: /falta passar para Faturar no Omie/ }).click();
  await expect(linhas).toHaveCount(1); await expect(linhas).toContainText('9001'); await expect(linhas).toContainText('Falta passar para Faturar no Omie');
  await page.getByRole('button', { name: /^Em produção/ }).click();
  await expect(linhas).toHaveCount(1); await expect(linhas).toContainText('9003');
  expect(erros).toEqual([]);
});
