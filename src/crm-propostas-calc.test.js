const test = require('node:test');
const assert = require('node:assert');
const C = require('./crm-propostas-calc.js');

test('diasUteisEntre: dias úteis decorridos, sem contar o dia inicial', () => {
  assert.strictEqual(C.diasUteisEntre('2026-12-24', '2026-12-24'), 0);
  // 24/12/2026 é quinta; 25 (sex) e 28 (seg) são úteis, 26-27 (sáb/dom) não contam
  assert.strictEqual(C.diasUteisEntre('2026-12-24', '2026-12-25'), 1);
  assert.strictEqual(C.diasUteisEntre('2026-12-24', '2026-12-28'), 2);
  // ordem invertida devolve negativo, mesma magnitude
  assert.strictEqual(C.diasUteisEntre('2026-12-28', '2026-12-24'), -2);
});

test('agruparPropostasOmie: proposta única passa direto; parcial (mesmo numero_pedido) soma valor e usa a emissão mais antiga', () => {
  const unica = C.agruparPropostasOmie([
    { numero_pedido: '1', data_emissao: '2026-12-10', valor_total: 100, cancelado: false, convertida: false },
  ]);
  assert.strictEqual(unica.length, 1);
  assert.strictEqual(unica[0].valor_total, 100);

  const grupo = C.agruparPropostasOmie([
    { numero_pedido: '2', data_emissao: '2026-12-15', valor_total: 100, cancelado: false, convertida: false, vendedor_codigo: null, codigo_cliente: 9 },
    { numero_pedido: '2', data_emissao: '2026-12-10', valor_total: 50, cancelado: true, convertida: true, data_conversao: '2026-12-20', vendedor_codigo: 7, codigo_cliente: null },
  ]);
  assert.strictEqual(grupo.length, 1);
  const g = grupo[0];
  assert.strictEqual(g.valor_total, 150);
  assert.strictEqual(g.data_emissao, '2026-12-10'); // a mais antiga do grupo
  assert.strictEqual(g.cancelado, false); // só cancelada se TODAS estiverem
  assert.strictEqual(g.convertida, true); // convertida se QUALQUER uma estiver
  assert.strictEqual(g.data_conversao, '2026-12-20');
  assert.strictEqual(g.vendedor_codigo, 7); // completa o que faltava
  assert.strictEqual(g.codigo_cliente, 9); // mantém o que já tinha
});

test('statusFunil (Omie e Hub): convertida > perdida > cancelada > aberta, e "ganha"/"perdida" da tratativa vencem o estado nativo', () => {
  const hoje = '2026-12-24';
  const base = { omie: [{ codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: false }] };

  // aberta (sem tratativa)
  let out = C.normalizarPropostas({ ...base, hoje });
  assert.strictEqual(out[0].statusFunil, 'aberta');

  // convertida (flag nativo)
  out = C.normalizarPropostas({ omie: [{ ...base.omie[0], convertida: true }], hoje });
  assert.strictEqual(out[0].statusFunil, 'convertida');

  // cancelada (flag nativo), sem tratativa
  out = C.normalizarPropostas({ omie: [{ ...base.omie[0], cancelado: true }], hoje });
  assert.strictEqual(out[0].statusFunil, 'cancelada');

  // tratativa "ganha" vence até uma proposta cancelada no Omie
  out = C.normalizarPropostas({
    omie: [{ ...base.omie[0], cancelado: true }],
    tratativas: [{ origem: 'omie', chave_proposta: 'O1', status_tratativa: 'ganha' }],
    hoje,
  });
  assert.strictEqual(out[0].statusFunil, 'convertida');

  // tratativa "perdida" vence o estado "aberta" nativo
  out = C.normalizarPropostas({
    omie: [base.omie[0]],
    tratativas: [{ origem: 'omie', chave_proposta: 'O1', status_tratativa: 'perdida', motivo_perda: 'preco' }],
    hoje,
  });
  assert.strictEqual(out[0].statusFunil, 'perdida');
  assert.strictEqual(out[0].motivoPerda, 'preco');

  // Hub: rascunho nunca entra na lista
  out = C.normalizarPropostas({ hub: [{ id: 'p1', status: 'rascunho', criado_em: '2026-12-01T10:00:00Z' }], hoje });
  assert.strictEqual(out.length, 0);

  // Hub: aprovada = convertida; cancelada/recusada/expirada = cancelada
  out = C.normalizarPropostas({ hub: [{ id: 'p1', status: 'aprovada', criado_em: '2026-12-01T10:00:00Z' }], hoje });
  assert.strictEqual(out[0].statusFunil, 'convertida');
  for (const status of ['cancelada', 'recusada', 'expirada']) {
    out = C.normalizarPropostas({ hub: [{ id: 'p1', status, criado_em: '2026-12-01T10:00:00Z' }], hoje });
    assert.strictEqual(out[0].statusFunil, 'cancelada', status);
  }
  // Hub: enviada/visualizada/revisao_solicitada = aberta
  for (const status of ['enviada', 'visualizada', 'revisao_solicitada']) {
    out = C.normalizarPropostas({ hub: [{ id: 'p1', status, criado_em: '2026-12-01T10:00:00Z' }], hoje });
    assert.strictEqual(out[0].statusFunil, 'aberta', status);
  }
});

test('SLA de follow-up: próximo contato agendado manda; sem agendamento, conta dias úteis desde o último contato (ou a emissão)', () => {
  const hoje = '2026-12-24'; // quinta
  const omie = (extra) => ({ codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: false, ...extra });

  // próximo contato no futuro → no_prazo
  let out = C.normalizarPropostas({
    omie: [omie()], tratativas: [{ origem: 'omie', chave_proposta: 'O1', status_tratativa: 'em_negociacao', proximo_contato: '2026-12-30' }], hoje,
  });
  assert.strictEqual(out[0].slaFollowup.status, 'no_prazo');

  // próximo contato vencido → estourado
  out = C.normalizarPropostas({
    omie: [omie()], tratativas: [{ origem: 'omie', chave_proposta: 'O1', status_tratativa: 'em_negociacao', proximo_contato: '2026-12-20' }], hoje,
  });
  assert.strictEqual(out[0].slaFollowup.status, 'estourado');

  // sem agendamento, meta padrão 3 dias úteis: 0/1/2 dias → no_prazo; 3 → atencao; 4+ → estourado
  const cfg = { sla_followup_dias_uteis: 3, sla_emissao_dias_uteis: 2 };
  out = C.normalizarPropostas({ omie: [omie({ data_emissao: '2026-12-24' })], config: cfg, hoje: '2026-12-24' });
  assert.strictEqual(out[0].slaFollowup.diasUteis, 0);
  assert.strictEqual(out[0].slaFollowup.status, 'no_prazo');
  out = C.normalizarPropostas({ omie: [omie({ data_emissao: '2026-12-21' })], config: cfg, hoje: '2026-12-24' }); // 3 dias úteis (22,23,24)
  assert.strictEqual(out[0].slaFollowup.diasUteis, 3);
  assert.strictEqual(out[0].slaFollowup.status, 'atencao');
  out = C.normalizarPropostas({ omie: [omie({ data_emissao: '2026-12-18' })], config: cfg, hoje: '2026-12-24' }); // 4 dias úteis
  assert.strictEqual(out[0].slaFollowup.diasUteis, 4);
  assert.strictEqual(out[0].slaFollowup.status, 'estourado');

  // com último contato registrado, conta a partir dele, não da emissão
  out = C.normalizarPropostas({
    omie: [omie({ data_emissao: '2026-11-01' })],
    tratativas: [{ origem: 'omie', chave_proposta: 'O1', status_tratativa: 'em_negociacao', ultimo_contato_em: '2026-12-23T12:00:00Z' }],
    config: cfg, hoje: '2026-12-24',
  });
  assert.strictEqual(out[0].slaFollowup.diasUteis, 1);
  assert.strictEqual(out[0].slaFollowup.status, 'no_prazo');

  // proposta convertida/perdida/cancelada não tem fila de follow-up
  out = C.normalizarPropostas({ omie: [omie({ convertida: true })], hoje });
  assert.strictEqual(out[0].slaFollowup, null);
});

test('SLA de emissão (só Hub): dias úteis da origem comercial até enviada_em; sem numero_cotacao/formulário/lead, fica null — nunca zero', () => {
  const cfg = { sla_followup_dias_uteis: 3, sla_emissao_dias_uteis: 2 };
  const hub = (extra) => ({ id: 'p1', status: 'enviada', criado_em: '2026-12-01T10:00:00Z', enviada_em: '2026-12-10T10:00:00Z', ...extra });

  // sem numero_cotacao: sem dado
  let out = C.normalizarPropostas({ hub: [hub()], config: cfg, hoje: '2026-12-24' });
  assert.strictEqual(out[0].slaEmissao, null);

  // com numero_cotacao, sem formulário correspondente: sem dado
  out = C.normalizarPropostas({ hub: [hub({ numero_cotacao: 955 })], config: cfg, hoje: '2026-12-24' });
  assert.strictEqual(out[0].slaEmissao, null);

  // com formulário (created_at 05/12, sexta), emitida 10/12 (quinta seguinte): 3 dias úteis (08,09,10 — seg,ter,qua é 07,08,09... conferir)
  const formularios = [{ id: 'f1', numero_cotacao: 955, created_at: '2026-12-07T09:00:00Z', lead_id: null }];
  out = C.normalizarPropostas({ hub: [hub({ numero_cotacao: 955 })], formularios, config: cfg, hoje: '2026-12-24' });
  assert.strictEqual(out[0].slaEmissao.diasUteis, C.diasUteisEntre('2026-12-07', '2026-12-10'));
  assert.strictEqual(out[0].slaEmissao.status, 'estourado'); // 3 > meta 2

  // lead ANTERIOR ao formulário: usa a data do lead (atraso maior)
  const leads = [{ id: 'l1', date: '2026-12-01' }];
  const formulariosComLead = [{ id: 'f1', numero_cotacao: 955, created_at: '2026-12-07T09:00:00Z', lead_id: 'l1' }];
  out = C.normalizarPropostas({ hub: [hub({ numero_cotacao: 955 })], formularios: formulariosComLead, leads, config: cfg, hoje: '2026-12-24' });
  assert.strictEqual(out[0].slaEmissao.diasUteis, C.diasUteisEntre('2026-12-01', '2026-12-10'));

  // lead POSTERIOR ao formulário: ignorado (nunca inventa atraso negativo), vale a data do formulário
  const leadsDepois = [{ id: 'l2', date: '2026-12-09' }];
  const formulariosComLeadDepois = [{ id: 'f2', numero_cotacao: 955, created_at: '2026-12-07T09:00:00Z', lead_id: 'l2' }];
  out = C.normalizarPropostas({ hub: [hub({ numero_cotacao: 955 })], formularios: formulariosComLeadDepois, leads: leadsDepois, config: cfg, hoje: '2026-12-24' });
  assert.strictEqual(out[0].slaEmissao.diasUteis, C.diasUteisEntre('2026-12-07', '2026-12-10'));
});

test('vendedorChave unifica Omie (crm_vendedores) e Hub (perfis) por e-mail; sem e-mail, chave sintética própria de cada origem', () => {
  const hoje = '2026-12-24';
  const vendedores = {
    omie: [{ codigo: 7, nome: 'Fulano', email: 'Fulano@VerticalParts.com.br' }, { codigo: 8, nome: 'Sem Email' }],
    hub: [{ id: 'uuid-1', nome: 'Fulano Hub', email: 'fulano@verticalparts.com.br' }, { id: 'uuid-2', nome: 'Sem Email Hub' }],
  };
  const out = C.normalizarPropostas({
    omie: [
      { codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: false, vendedor_codigo: 7 },
      { codigo_pedido: 2, numero_pedido: 'O2', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: false, vendedor_codigo: 8 },
    ],
    hub: [
      { id: 'h1', status: 'enviada', criado_em: '2026-12-01T10:00:00Z', vendedor_id: 'uuid-1' },
      { id: 'h2', status: 'enviada', criado_em: '2026-12-01T10:00:00Z', vendedor_id: 'uuid-2' },
    ],
    vendedores, hoje,
  });
  const porChave = Object.fromEntries(out.map((p) => [p.chaveProposta, p]));
  // mesma pessoa, mesmo e-mail em minúsculas, nos dois sistemas com IDs diferentes
  assert.strictEqual(porChave.O1.vendedorChave, 'fulano@verticalparts.com.br');
  assert.strictEqual(porChave.h1.vendedorChave, 'fulano@verticalparts.com.br');
  // sem e-mail: chave sintética própria de cada origem, nunca mistura
  assert.strictEqual(porChave.O2.vendedorChave, 'omie:8');
  assert.strictEqual(porChave.h2.vendedorChave, 'hub:uuid-2');
});

test('resumoConversao: totais, as duas taxas de conversão, valor em aberto, SLA estourado e ranking por vendedor somando os dois sistemas', () => {
  const hoje = '2026-12-24';
  const vendedores = { omie: [{ codigo: 7, nome: 'Fulano', email: 'fulano@vp.com' }], hub: [{ id: 'u1', nome: 'Fulano', email: 'fulano@vp.com' }] };
  const propostas = C.normalizarPropostas({
    omie: [
      { codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-11-01', valor_total: 100, cancelado: false, convertida: true, vendedor_codigo: 7 },
      { codigo_pedido: 2, numero_pedido: 'O2', data_emissao: '2026-12-18', valor_total: 50, cancelado: false, convertida: false, vendedor_codigo: 7 }, // aberta, SLA estourado
    ],
    hub: [
      { id: 'h1', status: 'enviada', criado_em: '2026-12-01T10:00:00Z', valor_total: 200, vendedor_id: 'u1' }, // aberta
    ],
    tratativas: [{ origem: 'omie', chave_proposta: 'O2', status_tratativa: 'sem_resposta' }],
    vendedores, hoje,
  });
  const r = C.resumoConversao(propostas);
  assert.strictEqual(r.emitidas, 3);
  assert.strictEqual(r.convertidas, 1);
  assert.strictEqual(r.abertas, 2);
  assert.strictEqual(r.perdidas, 0);
  assert.strictEqual(r.taxaConversaoEmitidas, 1 / 3);
  assert.strictEqual(r.taxaConversaoDecididas, 1); // 1 convertida / (1 convertida + 0 perdidas)
  assert.strictEqual(r.valorAberto, 250); // 50 + 200, só as abertas
  assert.strictEqual(r.valorConvertido, 100); // só a O1, que converteu
  assert.ok(r.slaEstourado >= 1); // O2 está aberta desde 18/12, estoura a meta padrão de 3 dias úteis
  assert.strictEqual(r.ranking.length, 1); // Fulano some num único vendedor nos dois sistemas
  const fulano = r.ranking[0];
  assert.strictEqual(fulano.chave, 'fulano@vp.com');
  assert.strictEqual(fulano.emitidas, 3);
  assert.strictEqual(fulano.convertidas, 1);
  assert.strictEqual(fulano.abertas, 2);
  assert.strictEqual(fulano.valorConvertido, 100);
});

test('resumoConversao: valorConvertido é 0 sem nenhuma proposta convertida, e soma corretamente 2+ convertidas', () => {
  const hoje = '2026-12-24';
  const semConvertida = C.normalizarPropostas({
    omie: [{ codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-01', valor_total: 999, cancelado: false, convertida: false, vendedor_codigo: null }],
    hub: [], tratativas: [], vendedores: { omie: [], hub: [] }, hoje,
  });
  assert.strictEqual(C.resumoConversao(semConvertida).valorConvertido, 0);

  const duasConvertidas = C.normalizarPropostas({
    omie: [
      { codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-01', valor_total: 1000.50, cancelado: false, convertida: true, vendedor_codigo: null },
      { codigo_pedido: 2, numero_pedido: 'O2', data_emissao: '2026-12-02', valor_total: 2500.25, cancelado: false, convertida: true, vendedor_codigo: null },
    ],
    hub: [], tratativas: [], vendedores: { omie: [], hub: [] }, hoje,
  });
  assert.strictEqual(C.resumoConversao(duasConvertidas).valorConvertido, 3500.75);
});

test('resumoConversao: estágios em aberto (sem tratativa ainda vale "aberta"; só conta quem está aberto)', () => {
  const propostas = C.normalizarPropostas({
    omie: [
      { codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: false }, // sem tratativa
      { codigo_pedido: 2, numero_pedido: 'O2', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: false },
      { codigo_pedido: 3, numero_pedido: 'O3', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: true }, // convertida: não conta
    ],
    tratativas: [{ origem: 'omie', chave_proposta: 'O2', status_tratativa: 'aguardando_cliente' }],
    hoje: '2026-12-24',
  });
  const r = C.resumoConversao(propostas);
  assert.deepStrictEqual(r.estagiosAbertos, { aberta: 1, aguardando_cliente: 1 });
});

test('resumoConversao: motivos de perda agregados só das propostas perdidas', () => {
  const propostas = C.normalizarPropostas({
    omie: [
      { codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: false },
      { codigo_pedido: 2, numero_pedido: 'O2', data_emissao: '2026-12-01', valor_total: 10, cancelado: false, convertida: false },
    ],
    tratativas: [
      { origem: 'omie', chave_proposta: 'O1', status_tratativa: 'perdida', motivo_perda: 'preco' },
      { origem: 'omie', chave_proposta: 'O2', status_tratativa: 'perdida', motivo_perda: 'preco' },
    ],
    hoje: '2026-12-24',
  });
  const r = C.resumoConversao(propostas);
  assert.deepStrictEqual(r.motivosPerda, { preco: 2 });
});

test('filtrarPropostas: origem, vendedor, busca sem acento/caixa e as 4 pílulas de status', () => {
  const hoje = '2026-12-24';
  const cfg = { sla_followup_dias_uteis: 3, sla_emissao_dias_uteis: 2 };
  const vendedores = { omie: [{ codigo: 7, nome: 'João Pereira', email: 'joao@vp.com' }] };
  const propostas = C.normalizarPropostas({
    omie: [
      { codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-01', valor_total: 100, cancelado: false, convertida: true, vendedor_codigo: 7 },
      { codigo_pedido: 2, numero_pedido: 'O2', data_emissao: '2026-12-20', valor_total: 50, cancelado: false, convertida: false, vendedor_codigo: 7 }, // aberta, estourada
      { codigo_pedido: 3, numero_pedido: 'O3', data_emissao: '2026-12-02', valor_total: 30, cancelado: false, convertida: false }, // perdida
    ],
    hub: [
      { id: 'h1', numero_documento: 'VP-1', status: 'enviada', criado_em: '2026-12-10T10:00:00Z', titulo: 'Condomínio São José', valor_total: 10 },
    ],
    tratativas: [{ origem: 'omie', chave_proposta: 'O3', status_tratativa: 'perdida', motivo_perda: 'preco' }],
    vendedores, config: cfg, hoje,
  });

  assert.deepStrictEqual(C.filtrarPropostas(propostas, { origem: 'hub' }).map((p) => p.chaveProposta), ['h1']);
  assert.deepStrictEqual(C.filtrarPropostas(propostas, { vendedorChave: 'joao@vp.com' }).map((p) => p.chaveProposta).sort(), ['O1', 'O2']);
  // "Sao Jose" (sem acento, minúsculo) acha "São José"
  assert.deepStrictEqual(C.filtrarPropostas(propostas, { busca: 'sao jose' }).map((p) => p.chaveProposta), ['h1']);
  assert.deepStrictEqual(C.filtrarPropostas(propostas, { pill: 'convertidas' }).map((p) => p.chaveProposta), ['O1']);
  assert.deepStrictEqual(C.filtrarPropostas(propostas, { pill: 'perdidas' }).map((p) => p.chaveProposta), ['O3']);
  assert.deepStrictEqual(C.filtrarPropostas(propostas, { pill: 'abertas' }).map((p) => p.chaveProposta).sort(), ['O2', 'h1']);
  // 'tratamento' reusa a ordenação de filaTratamento (ambas estouradas; a mais antiga primeiro)
  assert.deepStrictEqual(C.filtrarPropostas(propostas, { pill: 'tratamento' }).map((p) => p.chaveProposta), ['h1', 'O2']);
  // 'todas' (ou sem pill) ordena pela emissão mais recente primeiro, incluindo convertida/perdida
  assert.deepStrictEqual(C.filtrarPropostas(propostas, { pill: 'todas' }).map((p) => p.chaveProposta), ['O2', 'h1', 'O3', 'O1']);
});

test('filaTratamento: só abertas, SLA estourado primeiro, depois atenção, depois no prazo; empate = mais antiga primeiro', () => {
  const cfg = { sla_followup_dias_uteis: 3, sla_emissao_dias_uteis: 2 };
  const omie = (numero, data_emissao, extra) => ({ codigo_pedido: Number(numero.slice(1)), numero_pedido: numero, data_emissao, valor_total: 10, cancelado: false, convertida: false, ...extra });
  const propostas = C.normalizarPropostas({
    omie: [
      omie('O1', '2026-12-23'), // 1 dia útil → no_prazo
      omie('O2', '2026-12-01'), // bem estourado
      omie('O3', '2026-12-18'), // também estourado, mas mais recente que O2
      { ...omie('O4', '2026-12-01'), convertida: true }, // convertida: não entra na fila
    ],
    config: cfg, hoje: '2026-12-24',
  });
  const fila = C.filaTratamento(propostas);
  assert.deepStrictEqual(fila.map((p) => p.chaveProposta), ['O2', 'O3', 'O1']);
});

test('fotoDoVendedor: casa por e-mail (vendedorChave), cai pro nome quando a chave é sintética, senão null', () => {
  const colaboradores = [
    { nome: 'Regiane Rocha', email: 'regiane@verticalparts.com.br', avatar_url: 'https://x/regiane.png' },
    { nome: 'Vagner Gianini', email: null, avatar_url: 'https://x/vagner.png' },
  ];
  // vendedorChave já é o e-mail (caso normal — Omie/Hub unificados por e-mail, ver normalizarPropostas)
  assert.equal(C.fotoDoVendedor('regiane@verticalparts.com.br', 'Regiane Rocha', colaboradores), 'https://x/regiane.png');
  // chave sintética (vendedor sem e-mail em nenhum dos dois sistemas) cai pro nome
  assert.equal(C.fotoDoVendedor('omie:10', 'Vagner Gianini', colaboradores), 'https://x/vagner.png');
  // sem correspondência nenhuma: null, nunca quebra (a tela mostra as iniciais)
  assert.equal(C.fotoDoVendedor('omie:99', 'Fulano de Tal', colaboradores), null);
  assert.equal(C.fotoDoVendedor(null, null, colaboradores), null);
  assert.equal(C.fotoDoVendedor('regiane@verticalparts.com.br', 'Regiane Rocha', null), null);
});

test('filtrarPropostas: [de, ate] filtra por dataEmissao de verdade (issue #1559) — proposta fora do período some de QUALQUER métrica/pílula', () => {
  const propostas = C.normalizarPropostas({
    omie: [
      { codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-10', valor_total: 100, cancelado: false, convertida: false },
    ],
    hub: [
      // legado real (achado da auditoria): status 'enviada', sem enviada_em — dataEmissao cai no criado_em
      { id: 'legado1', numero_documento: 'LEGADO-397', status: 'enviada', criado_em: '2026-08-07T14:17:35Z', titulo: 'Gerusa', valor_total: 50 },
    ],
    hoje: '2026-12-24',
  });
  // período "mês atual" (dezembro): só a do Omie (10/12) entra, a legada de agosto fica de fora
  const noPeriodo = C.filtrarPropostas(propostas, { de: '2026-12-01', ate: '2026-12-24' });
  assert.deepStrictEqual(noPeriodo.map((p) => p.chaveProposta), ['O1']);
  // alargar o calendário (decisão explícita, não silenciosa) volta a trazer a legada
  const periodoLargo = C.filtrarPropostas(propostas, { de: '2026-01-01', ate: '2026-12-24' });
  assert.deepStrictEqual(periodoLargo.map((p) => p.chaveProposta).sort(), ['O1', 'legado1']);
  // o período também filtra a pílula de tratamento (fila de follow-up), não só "todas"
  const tratamentoNoPeriodo = C.filtrarPropostas(propostas, { de: '2026-12-01', ate: '2026-12-24', pill: 'tratamento' });
  assert.deepStrictEqual(tratamentoNoPeriodo.map((p) => p.chaveProposta), ['O1']);
});

test('filtrarPropostas: cross-filter período + origem (sem vendedor) para o Ranking, e + vendedor para Hero/KPIs — mesmo padrão de /crm/crm-metas', () => {
  const vendedores = { omie: [{ codigo: 7, nome: 'João', email: 'joao@vp.com' }], hub: [{ id: 'u1', nome: 'Maria', email: 'maria@vp.com' }] };
  const propostas = C.normalizarPropostas({
    omie: [{ codigo_pedido: 1, numero_pedido: 'O1', data_emissao: '2026-12-10', valor_total: 100, cancelado: false, convertida: false, vendedor_codigo: 7 }],
    hub: [{ id: 'h1', status: 'enviada', criado_em: '2026-12-11T10:00:00Z', valor_total: 50, vendedor_id: 'u1' }],
    vendedores, hoje: '2026-12-24',
  });
  const baseOrigem = C.filtrarPropostas(propostas, { de: '2026-12-01', ate: '2026-12-24', origem: 'omie' });
  // Ranking (sem vendedor): só a origem já filtra pra Omie, mas os DOIS vendedores que emitiram Omie continuariam clicáveis
  assert.deepStrictEqual(baseOrigem.map((p) => p.chaveProposta), ['O1']);
  const base = C.filtrarPropostas(baseOrigem, { vendedorChave: 'joao@vp.com' });
  assert.deepStrictEqual(base.map((p) => p.chaveProposta), ['O1']);
  // vendedor de outra origem não aparece quando a origem já filtrou pra 'omie'
  const baseVendedorErrado = C.filtrarPropostas(baseOrigem, { vendedorChave: 'maria@vp.com' });
  assert.deepStrictEqual(baseVendedorErrado, []);
});

test('normalizarPropostas: descarta proposta de teste identificável do Hub (achado real da auditoria, issue #1559) — nunca entra em nenhuma lista/filtro', () => {
  const out = C.normalizarPropostas({
    hub: [
      { id: 't1', status: 'enviada', criado_em: '2026-08-18T16:01:00Z', titulo: 'teste' },
      { id: 't2', status: 'enviada', criado_em: '2026-08-18T10:50:00Z', titulo: 'Teste Gelson Simões' },
      { id: 't3', status: 'enviada', criado_em: '2026-08-13T12:33:00Z', titulo: 'Cliente - Elevador_Teste (editado via teste)' },
      { id: 'h1', status: 'enviada', criado_em: '2026-08-18T16:01:00Z', titulo: 'LCS Engenharia - Elevador' },
    ],
    hoje: '2026-12-24',
  });
  assert.deepStrictEqual(out.map((p) => p.chaveProposta), ['h1']);
});

test('pareceTeste: só pega o marcador "teste" (sem acento/caixa) — não confunde "LEGADO-" (formato antigo legítimo) com teste', () => {
  assert.strictEqual(C.pareceTeste('teste'), true);
  assert.strictEqual(C.pareceTeste('Teste Gelson Simões'), true);
  assert.strictEqual(C.pareceTeste('Cliente - Elevador_Teste (editado via teste)'), true);
  assert.strictEqual(C.pareceTeste('TESTE'), true);
  assert.strictEqual(C.pareceTeste('LCS Engenharia - Elevador'), false);
  assert.strictEqual(C.pareceTeste(null), false);
  assert.strictEqual(C.pareceTeste(undefined), false);
});

test('clienteNomeHub: data_json.cliente.nome vence; sem ele, clientes.razao_social por cliente_id; sem os dois, titulo', () => {
  const clientesHubMap = new Map([['cli-1', { id: 'cli-1', razao_social: 'CONSTRUTORA RIBEIRO CARAM LTDA' }]]);
  // caso real: proposta 955/AKAI, sem cliente_id, com data_json.cliente.nome
  assert.strictEqual(C.clienteNomeHub({ cliente: { nome: 'AKAI KB MAGAZINE E COSMETICOS LTDA' }, cliente_id: null, titulo: 'AKAI · AKAI' }, clientesHubMap), 'AKAI KB MAGAZINE E COSMETICOS LTDA');
  // sem data_json.cliente, mas com cliente_id: cai pro cadastro
  assert.strictEqual(C.clienteNomeHub({ cliente: null, cliente_id: 'cli-1', titulo: 'algo' }, clientesHubMap), 'CONSTRUTORA RIBEIRO CARAM LTDA');
  // sem os dois: último recurso é titulo
  assert.strictEqual(C.clienteNomeHub({ cliente: null, cliente_id: null, titulo: 'Zig Empreendimentos Ltda - Elevador' }, clientesHubMap), 'Zig Empreendimentos Ltda - Elevador');
  // data_json.cliente presente mas com nome vazio: cai pro cadastro, não usa string vazia
  assert.strictEqual(C.clienteNomeHub({ cliente: { nome: '' }, cliente_id: 'cli-1', titulo: 'algo' }, clientesHubMap), 'CONSTRUTORA RIBEIRO CARAM LTDA');
  // nada preenchido: null
  assert.strictEqual(C.clienteNomeHub({ cliente: null, cliente_id: null, titulo: null }, clientesHubMap), null);
});

test('normalizarPropostas: clienteNome do Hub usa clienteNomeHub (data_json.cliente.nome em vez do titulo cru)', () => {
  const out = C.normalizarPropostas({
    hub: [{ id: 'h1', status: 'enviada', criado_em: '2026-12-01T10:00:00Z', titulo: 'AKAI · AKAI', cliente: { nome: 'AKAI KB MAGAZINE E COSMETICOS LTDA' } }],
    hoje: '2026-12-24',
  });
  assert.strictEqual(out[0].clienteNome, 'AKAI KB MAGAZINE E COSMETICOS LTDA');
});

test('valorVendidoPorNumero: soma bruto por numero_pedido ignorando canceladas, e devolvido à parte (issue #1559, caso real 31305/31277)', () => {
  // mesmos valores conferidos ao vivo no Omie/banco em 27/12/2026: 31305 = 2 parciais (R$ 8.086,96 + R$ 5.162,50)
  const vendas = [
    { numero_pedido: '31305', valor_total: 8086.96, cancelado: false, devolvido: false },
    { numero_pedido: '31305', valor_total: 5162.50, cancelado: false, devolvido: false },
    { numero_pedido: '31277', valor_total: 4477.80, cancelado: false, devolvido: false },
    { numero_pedido: '31277', valor_total: 758.89, cancelado: false, devolvido: false },
    { numero_pedido: '99999', valor_total: 999.99, cancelado: true, devolvido: false }, // cancelada: fora
  ];
  const m = C.valorVendidoPorNumero(vendas);
  assert.strictEqual(m.get('31305').bruto, 13249.46);
  assert.strictEqual(m.get('31305').devolvido, 0);
  assert.strictEqual(m.get('31277').bruto, 5236.69);
  assert.strictEqual(m.has('99999'), false);
});

test('valorVendidoPorNumero: valor devolvido soma à parte do bruto (nunca abate sozinho)', () => {
  const vendas = [
    { numero_pedido: '1', valor_total: 1000, cancelado: false, devolvido: false },
    { numero_pedido: '1', valor_total: 300, cancelado: false, devolvido: true },
  ];
  const m = C.valorVendidoPorNumero(vendas);
  assert.strictEqual(m.get('1').bruto, 1300); // devolvida continua somada ao bruto
  assert.strictEqual(m.get('1').devolvido, 300);
});

test('valorRealConvertido: Omie com venda casada usa o valor real; Omie sem venda e Hub caem no valorTotal da proposta', () => {
  const vendasPorNumero = new Map([['31305', { bruto: 13249.46, devolvido: 0 }]]);
  assert.deepStrictEqual(C.valorRealConvertido({ origem: 'omie', numeroDocumento: '31305', valorTotal: 0 }, vendasPorNumero), { bruto: 13249.46, devolvido: 0 });
  // Omie convertida mas ainda sem venda casada no mapa: nunca inventa, cai no valorTotal (0 = honesto)
  assert.deepStrictEqual(C.valorRealConvertido({ origem: 'omie', numeroDocumento: '99999', valorTotal: 0 }, vendasPorNumero), { bruto: 0, devolvido: 0 });
  // Hub não tem crm_vendas: sempre valorTotal, mesmo tendo uma entrada "por acaso" com o mesmo numeroDocumento
  assert.deepStrictEqual(C.valorRealConvertido({ origem: 'hub', numeroDocumento: '31305', valorTotal: 5000 }, vendasPorNumero), { bruto: 5000, devolvido: 0 });
});

test('resumoConversao: reproduz o caso real da issue #1559 — proposta Omie convertida com valorTotal=0 (saldo) mostra o valor REAL vendido via vendasPorNumero', () => {
  const propostas = C.normalizarPropostas({
    omie: [
      // igual ao pedido 31305 de verdade: itens com quantidade 0 na proposta original (valor_total soma 0)
      { codigo_pedido: 1, numero_pedido: '31305', data_emissao: '2026-12-04', valor_total: 0, cancelado: false, convertida: true, vendedor_codigo: 7 },
    ],
    vendedores: { omie: [{ codigo: 7, nome: 'Guilherme', email: 'guilherme@vp.com' }], hub: [] },
    hoje: '2026-12-27',
  });
  const vendasPorNumero = C.valorVendidoPorNumero([
    { numero_pedido: '31305', valor_total: 8086.96, cancelado: false, devolvido: false },
    { numero_pedido: '31305', valor_total: 5162.50, cancelado: false, devolvido: false },
  ]);
  // Sem a correção (sem opts), valorConvertido seria 0 — o bug real reportado pelo Gelson.
  assert.strictEqual(C.resumoConversao(propostas).valorConvertido, 0);
  const r = C.resumoConversao(propostas, { vendasPorNumero });
  assert.strictEqual(r.valorConvertido, 13249.46);
  assert.strictEqual(r.valorConvertidoDevolvido, 0);
  assert.strictEqual(r.valorConvertidoLiquido, 13249.46);
  assert.strictEqual(r.ranking[0].valorConvertido, 13249.46); // o mesmo valor real também no ranking por vendedor
});

test('resumoConversao: valorConvertidoLiquido abate o devolvido do bruto', () => {
  const propostas = C.normalizarPropostas({
    omie: [{ codigo_pedido: 1, numero_pedido: '100', data_emissao: '2026-12-01', valor_total: 0, cancelado: false, convertida: true, vendedor_codigo: null }],
    hoje: '2026-12-27',
  });
  const vendasPorNumero = C.valorVendidoPorNumero([
    { numero_pedido: '100', valor_total: 1000, cancelado: false, devolvido: false },
    { numero_pedido: '100', valor_total: 300, cancelado: false, devolvido: true },
  ]);
  const r = C.resumoConversao(propostas, { vendasPorNumero });
  assert.strictEqual(r.valorConvertido, 1300);
  assert.strictEqual(r.valorConvertidoDevolvido, 300);
  assert.strictEqual(r.valorConvertidoLiquido, 1000);
});

test('statusFunilOmie é pública: a proposta marcada como perdida sai das propostas abertas de Vendas e Metas', () => {
  const o = { codigo_pedido: 1, numero_pedido: '100', cancelado: false, convertida: false };
  assert.strictEqual(C.statusFunilOmie(o), 'aberta');
  assert.strictEqual(C.statusFunilOmie(o, { status_tratativa: 'perdida' }), 'perdida');
});
