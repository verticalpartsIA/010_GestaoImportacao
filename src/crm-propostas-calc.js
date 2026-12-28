/* CRM › Propostas & Conversão — cálculos puros (window.CrmPropostasCalc), Fase 6A (issue #1554).
   Datas em "AAAA-MM-DD". Mesmo estilo de crm-metas-calc.js (cada arquivo guarda os próprios helpers de data,
   sem depender um do outro — nenhum deles expõe `d`/`mais`/`util` na API pública).
   NÃO mexe em nada de Vendas e Metas: lê o que `CrmMetasStore.carregar()` já traz (crm_vendas, se precisar),
   mas o motor daqui é outro arquivo, outro namespace. */
(function (root) {
  const d = (iso) => new Date(iso + 'T12:00:00Z');
  const isoDe = (dt) => dt.toISOString().slice(0, 10);
  const mais = (s, n) => isoDe(new Date(d(s).getTime() + n * 86400000));
  const util = (s) => { const w = d(s).getUTCDay(); return w !== 0 && w !== 6; };
  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  /* "AAAA-MM-DDThh:mm:ss..." (ou já "AAAA-MM-DD") → só a data. null/vazio → null. */
  const soData = (ts) => (ts ? String(ts).slice(0, 10) : null);

  /* Dias úteis (seg–sex, sem feriados) DECORRIDOS entre duas datas "AAAA-MM-DD" — não inclui o dia inicial,
     inclui o final ("quanto tempo já passou desde X", não um período fechado como `diasUteisPeriodo` de
     crm-metas-calc.js). Mesma data → 0. Ordem invertida (fim antes do início) devolve o valor negativo. */
  function diasUteisEntre(iniIso, fimIso) {
    if (!iniIso || !fimIso || fimIso === iniIso) return 0;
    const invertido = fimIso < iniIso;
    const [a, b] = invertido ? [fimIso, iniIso] : [iniIso, fimIso];
    let n = 0;
    for (let x = mais(a, 1); x <= b; x = mais(x, 1)) if (util(x)) n++;
    return invertido ? -n : n;
  }

  const STATUS_TRATATIVA = {
    aberta: 'Aberta',
    em_negociacao: 'Em negociação',
    aguardando_cliente: 'Aguardando cliente',
    sem_resposta: 'Sem resposta',
    perdida: 'Perdida',
    ganha: 'Ganha',
  };
  const MOTIVOS_PERDA = {
    preco: 'Preço',
    prazo: 'Prazo',
    concorrencia: 'Concorrência',
    sem_retorno: 'Sem retorno',
    cancelado_cliente: 'Cancelado pelo cliente',
    especificacao: 'Especificação',
    outro: 'Outro',
  };

  /* Uma proposta comercial do Omie (etapa "00") pode ter mais de um registro (codigo_pedido) com o mesmo
     numero_pedido — mesma mecânica de entrega parcial de crm_vendas (Vendas e Metas). Aqui ainda não há caso
     real conhecido, mas o cálculo já trata: emissão = a mais antiga do grupo; valor = soma; cancelada só se
     TODOS os registros estiverem cancelados; convertida se QUALQUER um estiver. */
  function agruparPropostasOmie(linhas) {
    const m = new Map();
    (linhas || []).forEach((o) => {
      const atual = m.get(o.numero_pedido);
      if (!atual) { m.set(o.numero_pedido, { ...o }); return; }
      atual.valor_total = round2((Number(atual.valor_total) || 0) + (Number(o.valor_total) || 0));
      if (o.data_emissao < atual.data_emissao) atual.data_emissao = o.data_emissao;
      atual.cancelado = atual.cancelado && o.cancelado;
      atual.convertida = atual.convertida || o.convertida;
      if (o.data_conversao && (!atual.data_conversao || o.data_conversao > atual.data_conversao)) atual.data_conversao = o.data_conversao;
      if (atual.vendedor_codigo == null) atual.vendedor_codigo = o.vendedor_codigo;
      if (atual.codigo_cliente == null) atual.codigo_cliente = o.codigo_cliente;
    });
    return [...m.values()];
  }

  /* convertida > perdida > cancelada > aberta — "ganha"/"perdida" na tratativa valem antes do estado nativo,
     pois é a gestão confirmando na mão (ex.: antes do próximo sync do Omie, ou quando o Hub não tem um
     evento próprio de "virou venda"). */
  function statusFunilOmie(o, tratativa) {
    if (tratativa && tratativa.status_tratativa === 'ganha') return 'convertida';
    if (o.convertida) return 'convertida';
    if (tratativa && tratativa.status_tratativa === 'perdida') return 'perdida';
    if (o.cancelado) return 'cancelada';
    return 'aberta';
  }
  const HUB_STATUS_CANCELADA = ['cancelada', 'recusada', 'expirada'];
  function statusFunilHub(p, tratativa) {
    if (tratativa && tratativa.status_tratativa === 'ganha') return 'convertida';
    if (p.status === 'aprovada') return 'convertida';
    if (tratativa && tratativa.status_tratativa === 'perdida') return 'perdida';
    if (HUB_STATUS_CANCELADA.includes(p.status)) return 'cancelada';
    return 'aberta';
  }

  /* 0..meta → no_prazo; meta×80% (arredondado p/ cima) até meta → atencao; acima da meta → estourado. */
  function statusPorDiasUteis(diasUteis, metaDiasUteis) {
    const meta = Number(metaDiasUteis) || 0;
    if (diasUteis > meta) return 'estourado';
    if (diasUteis >= Math.ceil(meta * 0.8)) return 'atencao';
    return 'no_prazo';
  }

  /* SLA de follow-up: com próximo contato agendado, o agendamento manda (vencido = estourado, senão no
     prazo); sem agendamento, conta dias úteis desde o último contato (ou a emissão, sem contato nenhum). */
  function calcSlaFollowup(dataEmissao, tratativa, config, hoje) {
    if (tratativa && tratativa.proximo_contato) {
      return { status: tratativa.proximo_contato >= hoje ? 'no_prazo' : 'estourado', diasUteis: diasUteisEntre(dataEmissao, hoje) };
    }
    const desde = (tratativa && tratativa.ultimo_contato_em && soData(tratativa.ultimo_contato_em)) || dataEmissao;
    const diasUteis = diasUteisEntre(desde, hoje);
    return { status: statusPorDiasUteis(diasUteis, config.sla_followup_dias_uteis), diasUteis };
  }

  /* SLA de emissão (só Hub): dias úteis entre a origem comercial (Lead/Formulário) e `enviada_em`. Sem data
     de origem OU sem emissão ainda, null — "sem dado", nunca zero. */
  function calcSlaEmissao(dataOrigem, enviadaEm, config) {
    const emissao = soData(enviadaEm);
    if (!dataOrigem || !emissao) return null;
    const diasUteis = diasUteisEntre(dataOrigem, emissao);
    return { status: statusPorDiasUteis(diasUteis, config.sla_emissao_dias_uteis), diasUteis };
  }

  /* Data de origem comercial de uma proposta do Hub: o Formulário que tem o mesmo Nº de cotação (chave
     universal do sistema); se esse Formulário vier de um Lead, usa a data do Lead quando ela for ANTERIOR à
     do Formulário (nunca posterior — senão inventaria um atraso negativo). Sem numero_cotacao ou sem
     Formulário correspondente, null. */
  function dataOrigemHub(p, formulariosPorCotacao, leadsPorId) {
    if (p.numero_cotacao == null) return null;
    const f = formulariosPorCotacao.get(Number(p.numero_cotacao));
    if (!f) return null;
    let origem = soData(f.created_at);
    if (!origem) return null;
    if (f.lead_id) {
      const lead = leadsPorId.get(f.lead_id);
      const dataLead = lead && (lead.date || soData(lead.created_at));
      if (dataLead && dataLead < origem) origem = dataLead;
    }
    return origem;
  }

  /* Nome do cliente de uma proposta do Hub (issue #1559, achado real da auditoria: só 161 de 313 propostas
     têm `cliente_id` preenchido — `titulo` sozinho é ruim de fonte, já saiu com nome duplicado
     "X · X" ou descrevendo a obra, não o cliente). Ordem: `data_json.cliente.nome` (sempre presente nas
     propostas reais do editor, inclusive quando `cliente_id` é nulo — ex. proposta 955/AKAI) →
     `clientes.razao_social` via `cliente_id` → `titulo` como último recurso. */
  function clienteNomeHub(p, clientesHubMap) {
    const doJson = p.cliente && String(p.cliente.nome || '').trim();
    if (doJson) return doJson;
    const c = p.cliente_id && clientesHubMap.get(p.cliente_id);
    if (c && c.razao_social) return c.razao_social;
    return p.titulo || null;
  }

  /* Registro de teste identificável no Hub (issue #1559, achado real da auditoria: 3 propostas legadas
     da carga inicial — "teste", "Teste Gelson Simões", "Cliente - Elevador_Teste (editado via teste)" —
     com status "enviada", sem nenhum selo de teste no banco). Checagem por texto (não por prefixo de
     numero_documento: "LEGADO-" é formato antigo LEGÍTIMO — docs/modulos/04_comercial_pre_venda.md tema
     15 — não é indício de teste). */
  function pareceTeste(titulo) {
    return semAcento(titulo).includes('teste');
  }

  /* Chave única de vendedor entre Omie (crm_vendedores, código numérico) e Hub (perfis, uuid): o e-mail em
     minúsculas quando existe dos dois lados (é a mesma pessoa em dois sistemas diferentes); sem e-mail, uma
     chave sintética (nunca mistura gente por coincidência de nome). */
  function vendedorInfoOmie(codigo, vendedoresOmie) {
    if (codigo == null) return { chave: null, nome: null };
    const v = (vendedoresOmie || []).find((x) => Number(x.codigo) === Number(codigo));
    const email = v && v.email ? String(v.email).toLowerCase() : null;
    return { chave: email || ('omie:' + codigo), nome: (v && v.nome) || null };
  }
  function vendedorInfoHub(vendedorId, perfisHub) {
    if (!vendedorId) return { chave: null, nome: null };
    const v = (perfisHub || []).find((x) => x.id === vendedorId);
    const email = v && v.email ? String(v.email).toLowerCase() : null;
    return { chave: email || ('hub:' + vendedorId), nome: (v && v.nome) || null };
  }

  const CONFIG_PADRAO = { sla_followup_dias_uteis: 3, sla_emissao_dias_uteis: 2 };

  /* Unifica propostas do Omie (etapa "00") e do Hub numa lista única e normalizada, com SLA e status do
     funil já calculados. Nenhum parâmetro é obrigatório (lista vazia é um valor de entrada válido).
     `vendedores`: { omie: [crm_vendedores], hub: [perfis (id,nome,email)] }.
     `formularios`: linhas de formularios_elevador (id,numero_cotacao,created_at,lead_id).
     `leads`: linhas de leads (id,date,created_at). */
  function normalizarPropostas({ omie, hub, tratativas, clientes, clientesHub, vendedores, formularios, leads, config, hoje } = {}) {
    const cfg = config || CONFIG_PADRAO;
    const tratativaMap = new Map((tratativas || []).map((t) => [t.origem + '|' + t.chave_proposta, t]));
    const clientesMap = new Map((clientes || []).map((c) => [Number(c.codigo), c]));
    const clientesHubMap = new Map((clientesHub || []).map((c) => [c.id, c]));
    const vendedoresOmie = (vendedores && vendedores.omie) || [];
    const perfisHub = (vendedores && vendedores.hub) || [];
    const formulariosPorCotacao = new Map((formularios || []).filter((f) => f.numero_cotacao != null).map((f) => [Number(f.numero_cotacao), f]));
    const leadsPorId = new Map((leads || []).map((l) => [l.id, l]));

    const propostasOmie = agruparPropostasOmie(omie).map((o) => {
      const tratativa = tratativaMap.get('omie|' + o.numero_pedido);
      const statusFunil = statusFunilOmie(o, tratativa);
      const vinfo = vendedorInfoOmie(o.vendedor_codigo, vendedoresOmie);
      return {
        origem: 'omie', chaveProposta: o.numero_pedido, numeroDocumento: o.numero_pedido,
        clienteNome: (clientesMap.get(Number(o.codigo_cliente)) || {}).nome || null,
        vendedorChave: vinfo.chave, vendedorNome: vinfo.nome,
        dataEmissao: o.data_emissao, valorTotal: Number(o.valor_total) || 0,
        statusFunil, motivoPerda: (tratativa && tratativa.motivo_perda) || null,
        /* Estágio dentro do funil aberto (Fase 6B — "Estágios em Aberto" do painel analítico): sem
           tratativa ainda, 'aberta'; senão o estágio que a gestão/vendedor escolheu (em_negociacao/
           aguardando_cliente/sem_resposta). Só faz sentido olhar isto quando statusFunil === 'aberta'. */
        estagio: (tratativa && tratativa.status_tratativa) || 'aberta',
        slaFollowup: statusFunil === 'aberta' ? calcSlaFollowup(o.data_emissao, tratativa, cfg, hoje) : null,
        slaEmissao: null, // Omie não tem data de origem comercial própria no Hub
      };
    });

    const propostasHub = (hub || [])
      .filter((p) => p.status !== 'rascunho' && !pareceTeste(p.titulo))
      .map((p) => {
      const chave = String(p.id);
      const tratativa = tratativaMap.get('hub|' + chave);
      const statusFunil = statusFunilHub(p, tratativa);
      const vinfo = vendedorInfoHub(p.vendedor_id, perfisHub);
      const dataEmissao = soData(p.enviada_em) || soData(p.criado_em);
      const dataOrigem = dataOrigemHub(p, formulariosPorCotacao, leadsPorId);
      return {
        origem: 'hub', chaveProposta: chave, numeroDocumento: p.numero_documento || null,
        clienteNome: clienteNomeHub(p, clientesHubMap),
        vendedorChave: vinfo.chave, vendedorNome: vinfo.nome,
        dataEmissao, valorTotal: Number(p.valor_total) || 0,
        statusFunil, motivoPerda: (tratativa && tratativa.motivo_perda) || null,
        estagio: (tratativa && tratativa.status_tratativa) || 'aberta',
        slaFollowup: statusFunil === 'aberta' ? calcSlaFollowup(dataEmissao, tratativa, cfg, hoje) : null,
        slaEmissao: calcSlaEmissao(dataOrigem, p.enviada_em, cfg),
      };
    });

    return [...propostasOmie, ...propostasHub];
  }

  /* Valor REAL vendido por numero_pedido (issue #1559, achado 27/12/2026, confirmado ao vivo no Omie e no
     banco: produtos/pedido ConsultarPedido dos pedidos 31305/31277 mostrou os itens com quantidade 0, e
     crm_propostas_omie.valor_total soma só itens com quantidade > 0 — então o campo reflete o SALDO AINDA
     NÃO ENVIADO de uma proposta com entrega parcial, não o que foi vendido de verdade. O valor real está em
     crm_vendas, 1 linha por entrega (codigo_pedido), somadas por numero_pedido (a mesma proposta pode ter
     2+ entregas parciais, cada uma com seu próprio valor). Devolução soma à parte — nunca abate do bruto
     aqui, quem lê decide o que mostrar (ver resumoConversao). */
  function valorVendidoPorNumero(vendas) {
    const m = new Map();
    (vendas || []).forEach((v) => {
      if (v.cancelado) return;
      const n = String(v.numero_pedido);
      const r = m.get(n) || { bruto: 0, devolvido: 0 };
      const valor = Number(v.valor_total) || 0;
      r.bruto = round2(r.bruto + valor);
      if (v.devolvido) r.devolvido = round2(r.devolvido + valor);
      m.set(n, r);
    });
    return m;
  }

  /* Valor de exibição de UMA proposta convertida — usado por resumoConversao (agregados) e pelo
     "Exportar CSV" (linha a linha), pra nunca ter 2 contas divergentes do mesmo valor (Art. 44). Omie
     convertida com venda real conhecida usa o valor de crm_vendas (bruto + devolvido); senão (Hub, ou Omie
     sem venda casada ainda — ver 2.3.10 "achado 5a") cai no valorTotal da proposta, nunca inventa um valor
     maior. `vendasPorNumero`: Map de valorVendidoPorNumero. */
  function valorRealConvertido(p, vendasPorNumero) {
    const real = p.origem === 'omie' ? (vendasPorNumero || new Map()).get(String(p.numeroDocumento)) : null;
    return real ? { bruto: real.bruto, devolvido: real.devolvido } : { bruto: p.valorTotal || 0, devolvido: 0 };
  }

  /* Totais, taxa de conversão (2 fórmulas), SLA médio, motivos de perda agregados e ranking por vendedor
     (chave unificada, ver vendedorInfoOmie/vendedorInfoHub). `vendasPorNumero` (Map de valorVendidoPorNumero,
     opcional): quando uma proposta Omie convertida tem entrada lá, o valor vendido de verdade substitui
     `p.valorTotal` (que seria só o saldo não enviado) — ver nota acima. Proposta do Hub não tem equivalente
     (não passa pelo Omie), continua usando `p.valorTotal` normalmente. */
  function resumoConversao(propostas, opts) {
    const vendasPorNumero = (opts && opts.vendasPorNumero) || new Map();
    const lista = propostas || [];
    let abertas = 0, convertidas = 0, perdidas = 0, canceladas = 0;
    let valorAberto = 0, valorConvertido = 0, valorConvertidoDevolvido = 0;
    let slaFollowupSoma = 0, slaFollowupN = 0, slaEmissaoSoma = 0, slaEmissaoN = 0, slaEstourado = 0;
    const motivosPerda = {};
    const estagiosAbertos = {};
    const porVendedor = new Map();
    lista.forEach((p) => {
      if (p.statusFunil === 'aberta') abertas++;
      else if (p.statusFunil === 'convertida') convertidas++;
      else if (p.statusFunil === 'perdida') perdidas++;
      else if (p.statusFunil === 'cancelada') canceladas++;
      if (p.statusFunil === 'aberta') {
        valorAberto = round2(valorAberto + (p.valorTotal || 0));
        const e = p.estagio || 'aberta';
        estagiosAbertos[e] = (estagiosAbertos[e] || 0) + 1;
      } else if (p.statusFunil === 'convertida') {
        const vr = valorRealConvertido(p, vendasPorNumero);
        valorConvertido = round2(valorConvertido + vr.bruto);
        valorConvertidoDevolvido = round2(valorConvertidoDevolvido + vr.devolvido);
      }
      if (p.slaFollowup) {
        slaFollowupSoma += p.slaFollowup.diasUteis; slaFollowupN++;
        if (p.slaFollowup.status === 'estourado') slaEstourado++;
      }
      if (p.slaEmissao) { slaEmissaoSoma += p.slaEmissao.diasUteis; slaEmissaoN++; }
      if (p.statusFunil === 'perdida' && p.motivoPerda) motivosPerda[p.motivoPerda] = (motivosPerda[p.motivoPerda] || 0) + 1;

      const chave = p.vendedorChave || 'sem_vendedor';
      const r = porVendedor.get(chave) || { chave, nome: p.vendedorNome || 'Sem vendedor', emitidas: 0, convertidas: 0, perdidas: 0, abertas: 0, slaEstourado: 0, valorAberto: 0, valorConvertido: 0, valorConvertidoDevolvido: 0 };
      r.emitidas++;
      if (p.statusFunil === 'convertida') {
        r.convertidas++;
        const vr = valorRealConvertido(p, vendasPorNumero);
        r.valorConvertido = round2(r.valorConvertido + vr.bruto);
        r.valorConvertidoDevolvido = round2(r.valorConvertidoDevolvido + vr.devolvido);
      }
      else if (p.statusFunil === 'perdida') r.perdidas++;
      else if (p.statusFunil === 'aberta') {
        r.abertas++;
        r.valorAberto = round2(r.valorAberto + (p.valorTotal || 0));
        if (p.slaFollowup && p.slaFollowup.status === 'estourado') r.slaEstourado++;
      }
      porVendedor.set(chave, r);
    });
    const emitidas = lista.length;
    const ranking = [...porVendedor.values()]
      .map((r) => ({ ...r, taxaConversao: (r.convertidas + r.perdidas) ? r.convertidas / (r.convertidas + r.perdidas) : 0 }))
      .sort((a, b) => b.emitidas - a.emitidas);
    return {
      emitidas, abertas, convertidas, perdidas, canceladas,
      taxaConversaoEmitidas: emitidas ? convertidas / emitidas : 0,
      taxaConversaoDecididas: (convertidas + perdidas) ? convertidas / (convertidas + perdidas) : 0,
      valorAberto,
      valorConvertido,
      valorConvertidoDevolvido,
      valorConvertidoLiquido: round2(valorConvertido - valorConvertidoDevolvido),
      slaFollowupMedioDiasUteis: slaFollowupN ? round2(slaFollowupSoma / slaFollowupN) : null,
      slaEmissaoMedioDiasUteis: slaEmissaoN ? round2(slaEmissaoSoma / slaEmissaoN) : null,
      slaEstourado,
      motivosPerda,
      estagiosAbertos,
      ranking,
    };
  }

  /* Fila de tratamento: só propostas abertas, SLA estourado primeiro, depois atenção, depois no prazo;
     dentro do mesmo balde, a mais antiga primeiro. */
  const PESO_SLA = { estourado: 0, atencao: 1, no_prazo: 2 };
  function filaTratamento(propostas) {
    return (propostas || [])
      .filter((p) => p.statusFunil === 'aberta')
      .slice()
      .sort((a, b) => {
        const pa = PESO_SLA[a.slaFollowup && a.slaFollowup.status] ?? 3;
        const pb = PESO_SLA[b.slaFollowup && b.slaFollowup.status] ?? 3;
        if (pa !== pb) return pa - pb;
        const da = a.dataEmissao || '', db = b.dataEmissao || '';
        return da < db ? -1 : da > db ? 1 : 0;
      });
  }

  /* Texto sem acento/caixa, para busca "numero/cliente/vendedor" tolerante (mesmo padrão de
     `limpa()` em crm-metas-calc.js, repetido aqui: arquivos de calc não dependem um do outro). */
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* Foto do vendedor — mesma regra de /crm/crm-metas (`fotoDe` em crm-metas.jsx): `colaboradores` é
     colaboradores_vpsistema (nome/email/avatar_url), carregado por crm-propostas-store.js junto com o
     resto. `vendedorChave` já É o e-mail em minúsculas quando existe dos dois lados (Omie/Hub, ver
     vendedorInfoOmie/Hub acima) — casa direto por isso; só cai pro nome quando a chave é sintética
     ("omie:10"/"hub:uuid", vendedor sem e-mail cadastrado em nenhum dos dois sistemas). Sem
     correspondência, null — a tela mostra as iniciais, nunca quebra. */
  function fotoDoVendedor(vendedorChave, vendedorNome, colaboradores) {
    const lista = colaboradores || [];
    const email = vendedorChave && vendedorChave.includes('@') ? vendedorChave : null;
    const col = (email && lista.find((c) => String(c.email || '').toLowerCase() === email))
      || lista.find((c) => String(c.nome || '').toLowerCase() === String(vendedorNome || '').toLowerCase());
    return (col && col.avatar_url) || null;
  }

  /* Filtro único da Fila de Ação & Lista de Propostas (Fase 6B/6B.2 — issue #1559): período [de, ate]
     (estrito, por `dataEmissao` — achado real da auditoria: `crm-propostas-store.js` busca também
     propostas "abertas" fora do período, pra não esconder follow-up pendente de quem já saiu do
     calendário, mas isso inflava Hero/KPIs/Ranking com ~300 propostas legadas de meses passados só por
     ainda estarem "enviada". Daqui pra frente NENHUMA métrica mistura proposta fora do período
     escolhido — só alargando o calendário De/Até mesmo), origem (tudo/omie/hub), vendedor (cross-filter
     do Ranking), busca por texto e a pílula de status. A pílula "tratamento" usa a MESMA ordenação de
     `filaTratamento` (SLA estourado mais antigo primeiro); as demais só filtram por `statusFunil` e
     ordenam pela emissão mais recente primeiro. */
  function filtrarPropostas(propostas, { de, ate, origem, vendedorChave, busca, pill } = {}) {
    let lista = propostas || [];
    if (de) lista = lista.filter((p) => p.dataEmissao && p.dataEmissao >= de);
    if (ate) lista = lista.filter((p) => p.dataEmissao && p.dataEmissao <= ate);
    if (origem && origem !== 'tudo') lista = lista.filter((p) => p.origem === origem);
    if (vendedorChave) lista = lista.filter((p) => p.vendedorChave === vendedorChave);
    if (busca) {
      const q = semAcento(busca);
      lista = lista.filter((p) => [p.numeroDocumento, p.clienteNome, p.vendedorNome].some((v) => semAcento(v).includes(q)));
    }
    if (pill === 'tratamento') return filaTratamento(lista);
    if (pill === 'abertas') lista = lista.filter((p) => p.statusFunil === 'aberta');
    else if (pill === 'convertidas') lista = lista.filter((p) => p.statusFunil === 'convertida');
    else if (pill === 'perdidas') lista = lista.filter((p) => p.statusFunil === 'perdida');
    // 'todas' (ou vazio): sem filtro de status, inclusive canceladas.
    return lista.slice().sort((a, b) => (b.dataEmissao || '').localeCompare(a.dataEmissao || ''));
  }

  const api = {
    diasUteisEntre, STATUS_TRATATIVA, MOTIVOS_PERDA,
    agruparPropostasOmie, statusFunilOmie, normalizarPropostas, resumoConversao, filaTratamento, filtrarPropostas, fotoDoVendedor,
    clienteNomeHub, pareceTeste, valorVendidoPorNumero, valorRealConvertido,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CrmPropostasCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
