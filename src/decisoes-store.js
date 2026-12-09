/* ============================================================
   decisoes-store.js
   Central de Decisões — decisão gerencial genérica (Fase 1).

   Não cria um papel novo pra cada tipo de decisão: uma linha em
   `decisoes_gerenciais` descreve "isto precisa ser decidido por alguém",
   com dependência opcional em outra decisão (ex.: aprovação do CEO só
   libera depois da aprovação do Gestor Comercial).

   Identidade continua vindo do vpsistema (Supabase ubdkoqxfwcraftesgmbw) —
   RLS de lá bloqueia leitura direta do client-side deste app pra qualquer
   colaborador (só admin/self), então usamos um espelho somente-leitura
   (`colaboradores_vpsistema`), ressincronizado manualmente via MCP — o
   organograma muda pouco, não precisa ser em tempo real.

   window.DecisoesStore
   ============================================================ */
(function () {
  'use strict';

  function sb() { return (window.__VP_SB || {}).sb; }
  function meuEmail() { return ((window.__VP_USER || {}).email || '').trim().toLowerCase(); }

  /* Papéis fixos hoje (Fase 1) — evolui pra leitura 100% do espelho quando
     fizer sentido, mas os 5 primeiros são autoridades únicas e conhecidas;
     só o Gestor Comercial tem mais de um titular possível. */
  const EMAILS_FIXOS = {
    ceo: ['diego@verticalparts.com.br'],
    /* Papel legado (20/10/2026): o aval de contratação de montador foi do Diego só até 22/10/2026. Hoje é da Juliana (papel
       'aval_instalador' abaixo; regra em docs/modulos/01_geral.md 1.3.8). Mantido só para decisões antigas com esse papel. */
    ceo_diego: ['diego@verticalparts.com.br'],
    /* 22/10/2026: o aval do envio do contrato do montador é da Juliana — ela recebe a pergunta no WhatsApp e responde SIM/NÃO
       (ou decide pela Central). Papel separado de 'ceo' para extrasPorAlcada('ceo') não entrar aqui. */
    aval_instalador: ['juliana@verticalparts.com.br'],
    owner: ['gelson.simoes@verticalparts.com.br'],
    gestor_comercial: ['regiane.rocha@verticalparts.com.br', 'guilherme@verticalparts.com.br'],
    rh: ['karla.silva@verticalparts.com.br'],                    // 16/10/2026: Karla é a líder de RH (Gelson)
    engenharia_lider: ['mauricio.araujo@verticalparts.com.br'],  // 16/10/2026: Maurício assume (Arilene inativa)
    supervisor_obra: ['mauricio.araujo@verticalparts.com.br'],   // 16/10/2026: Supervisor de Obra (Gelson)
    logistica_lider: ['danilo@verticalparts.com.br'],
  };

  /* Nome de exibição por papel — mesmas chaves de EMAILS_FIXOS. Fonte única
     pra quem precisa mostrar "quem decide" sem expor a lista de e-mails
     (linha-do-tempo-store.js, hoje; antes tinha seu próprio mapa
     PAPEL_TIPO_DECISAO por tipo, que reinventava isso por fora). */
  const PAPEL_LABEL = {
    ceo: 'CEO',
    ceo_diego: 'CEO',
    aval_instalador: 'Aval de contratação',
    owner: 'Dono do Sistema',
    gestor_comercial: 'Gestor Comercial',
    rh: 'RH',
    supervisor_obra: 'Supervisor de Obra',
    engenharia_lider: 'Engenharia',
    logistica_lider: 'Logística',
    importacao_ncm: 'Importação (NCM)',
    engenharia_ncm: 'Engenharia (autor da ficha)',
  };

  /* Rótulo completo por tipo de decisão — cresce a cada gate novo (Fase 1,
     2, 3...). Fonte única: antes decisoes.jsx tinha sua própria cópia
     (DEC_TIPO_LABEL) que precisava ser lembrada toda vez que um tipo novo
     nascia aqui. */
  const TIPO_LABEL = {
    envio_proposta_gestor: 'Envio de proposta — aprovação do Gestor Comercial',
    envio_proposta_ceo: 'Envio de proposta — aprovação do CEO',
    contratacao_mao_obra_ceo: 'Contratação de mão de obra — aval da Juliana',
    montador_entra_obra_rh: 'Montador entra na obra — aprovação do Supervisor de Obra',
    compra_equipamento_ceo: 'Compra do equipamento — aprovação do CEO',
    compra_varejo_logistica: 'Compra de varejo — aprovação da Logística',
    desconto_proposta: 'Desconto em proposta',
    pagamento_instalador_parcela: 'Pagamento a instalador — aprovação do Gestor Comercial',
    inbox_decisao: 'Decisão pedida a partir de um e-mail',
    /* Gate de NCM (PC-13): criadas e concluídas no banco (ncm_decidir); não se aprova nem reprova pela Central. */
    validacao_ncm: 'Validação de NCM — Importação',
    revisao_ncm: 'Revisão de NCM — Engenharia',
  };

  /* Além dos e-mails fixos, qualquer papel pode ganhar aprovadores extras
     concedidos via admin (alcadas_capacidade, modulo='decisoes', capacidade=
     <papel>) — mesmo padrão genérico/delegável já usado em "Alçadas de
     Propostas" (financeiro.jsx), sem precisar hardcodar e-mail novo no
     código. Ex.: dar poder de CEO ao Gelson só pra teste, revogável, sem
     deploy. Só afeta decisões CRIADAS depois da concessão — o snapshot em
     aprovadores_esperados já gravado numa decisão pendente não muda sozinho. */
  /* #1215 C.5: devolve null quando a leitura falha (antes ignorava o erro e devolvia [] — quem tinha a alçada concedida
     sumia da lista de aprovadores). */
  async function extrasPorAlcada(papel) {
    const c = sb(); if (!c) return [];
    const { data: concedidas, error: e1 } = await c.from('alcadas_capacidade').select('perfil_id')
      .eq('modulo', 'decisoes').eq('capacidade', papel);
    if (e1) { console.warn('[DecisoesStore] alçadas de decisão indisponíveis', e1); return null; }
    if (!concedidas || !concedidas.length) return [];
    const { data: perfis, error: e2 } = await c.from('perfis').select('email').in('id', concedidas.map((r) => r.perfil_id));
    if (e2) { console.warn('[DecisoesStore] perfis das alçadas indisponíveis', e2); return null; }
    return (perfis || []).map((p) => (p.email || '').trim().toLowerCase()).filter(Boolean);
  }

  /* { lista, falhou } — `falhou` = não deu para ler os aprovadores por alçada (a lista tem só os fixos). */
  async function resolverAprovadoresDetalhado(papel) {
    const fixos = EMAILS_FIXOS[papel] || [];
    const extras = await extrasPorAlcada(papel);
    return { lista: [...new Set([...fixos, ...(extras || [])])], falhou: extras === null };
  }

  async function resolverAprovadores(papel) {
    return (await resolverAprovadoresDetalhado(papel)).lista;
  }

  function souAprovador(decisao) {
    const email = meuEmail();
    if (!email) return false;
    return (decisao.aprovadores_esperados || []).some((e) => (e || '').toLowerCase() === email);
  }

  /* `aprovadores_esperados` é um retrato do momento da criação — se o responsável do papel muda, decisões já abertas
     ficam apontando para quem não decide mais. Ao LER, recalcula pelo papel atual (fixos + alçadas); sem papel
     resolvível, mantém o retrato gravado. Decisões já decididas/canceladas não mudam (histórico). */
  async function atualizarAprovadores(lista) {
    const cache = {};
    const out = [];
    for (const d of lista || []) {
      if (!['pendente', 'bloqueada_por_dependencia'].includes(d.status) || !d.papel_requerido) { out.push(d); continue; }
      if (!(d.papel_requerido in cache)) cache[d.papel_requerido] = await resolverAprovadoresDetalhado(d.papel_requerido);
      const { lista: atuais, falhou } = cache[d.papel_requerido];
      // Leitura das alçadas falhou: mantém o retrato gravado (não tira ninguém da decisão por erro de leitura).
      out.push(atuais.length && !falhou ? { ...d, aprovadores_esperados: atuais } : d);
    }
    return out;
  }

  /* ---------- Criação ---------- */
  async function criarDecisao({ tipo, papelRequerido, numeroCotacao, dossierId, referenciaTabela, referenciaId, dependeDe, contexto, aprovadoresFixos }) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    // aprovadoresFixos (opcional): quando quem pede escolhe as pessoas na hora (ex.: "Pedir decisão" no Inbox). Os outros gates seguem pelo papel.
    const aprovadores = (aprovadoresFixos && aprovadoresFixos.length) ? [...new Set(aprovadoresFixos.map((e) => String(e).trim().toLowerCase()).filter(Boolean))] : await resolverAprovadores(papelRequerido);
    const status = (dependeDe && dependeDe.length) ? 'bloqueada_por_dependencia' : 'pendente';
    const row = {
      tipo, papel_requerido: papelRequerido,
      numero_cotacao: numeroCotacao ?? null, dossier_id: dossierId ?? null,
      referencia_tabela: referenciaTabela ?? null, referencia_id: referenciaId ?? null,
      depende_de: dependeDe || [], status,
      aprovadores_esperados: aprovadores,
      // Nunca lido pelo app (souAprovador só olha o array acima) — mantido
      // porque existe idx_decisoes_aprovador em produção, sinal de que
      // serve pra consulta SQL direta fora do app. Ver migração
      // 20260817200000_decisoes_gerenciais_schema_doc.sql.
      aprovador_esperado_email: aprovadores[0] || null,
      contexto: contexto || {},
      // `origem_cliente`: decisão disparada pela assinatura do CLIENTE (processada por um usuário interno via fila) — sem
      // solicitante, como era quando rodava na página pública (o resultado avisa o grupo, não quem processou a fila).
      solicitado_por: (contexto && contexto.origem_cliente) ? null : (meuEmail() || null),
    };
    const { data, error } = await c.from('decisoes_gerenciais').insert(row).select().single();
    if (error) throw error;
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Central de Decisões', acao: `Abriu decisão pendente — ${TIPO_LABEL[tipo] || tipo}`,
      alvo: numeroCotacao != null ? `Cotação Nº ${numeroCotacao}` : (data.id), alvo_id: data.id,
      detalhe: { tipo, papel_requerido: papelRequerido, aprovadores },
    });
    return data;
  }

  /* Idempotente por (tipo, numero_cotacao) — chamada de novo não duplica. */
  /* #1215 C.4: `.eq(coluna, null)` não casa com nulo (o certo é `.is`), e `.maybeSingle()` dava erro com 2+ linhas e
     criava mais uma — agora pega a primeira existente. */
  async function criarDecisaoSeNaoExiste(args) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    let q = c.from('decisoes_gerenciais').select('id').eq('tipo', args.tipo);
    q = args.numeroCotacao == null ? q.is('numero_cotacao', null) : q.eq('numero_cotacao', args.numeroCotacao);
    const { data: existentes, error } = await q.order('criado_em', { ascending: true }).limit(1);
    if (error) console.warn('[DecisoesStore] não foi possível conferir decisão existente', error);
    if (existentes && existentes[0]) return existentes[0];
    return criarDecisao(args);
  }

  let _ultimoToastPermissaoEm = 0;
  function tratarErroLeitura(onde, error) {
    console.warn('[DecisoesStore] ' + onde + ' falhou', error);
    const semPermissao = error && (error.code === '42501' || error.status === 401 || error.status === 403 || /permission denied|row-level security/i.test(error.message || ''));
    if (semPermissao) {
      const agora = Date.now();
      if (agora - _ultimoToastPermissaoEm >= 5 * 60 * 1000) {
        _ultimoToastPermissaoEm = agora;
        if (window.toast) window.toast('Sem sessão ou permissão para carregar decisões. Recarregue o sistema pelo vpsistema.', 'error');
      }
    }
    return [];
  }

  /* ---------- Consulta ---------- */
  async function listarPendentesParaMim() {
    const c = sb(); if (!c) return [];
    const email = meuEmail();
    if (!email) return [];
    const { data, error } = await c.from('decisoes_gerenciais')
      .select('*').in('status', ['pendente']).order('criado_em', { ascending: false });
    if (error) return tratarErroLeitura('listarPendentesParaMim', error);
    return (await atualizarAprovadores(data || [])).filter(souAprovador);
  }

  /* Histórico (aprovadas, reprovadas e canceladas). `todas` = visão de Administrador; senão só o que eu decidi,
     era aprovador ou solicitei. */
  /* #1215 C.1: o filtro "o que é meu" agora vai ao banco ANTES do limite — antes buscava as 200 mais recentes do sistema
     inteiro e só depois filtrava no navegador, então o histórico de quem decide pouco sumia com o volume. */
  async function listarDecididas({ todas = false, limite = 200 } = {}) {
    const c = sb(); if (!c) return [];
    const email = meuEmail();
    if (!todas && !email) return [];
    let q = c.from('decisoes_gerenciais').select('*').in('status', ['aprovada', 'reprovada', 'cancelada']);
    if (!todas) {
      const e = String(email).replace(/"/g, '');
      q = q.or(`decidido_por.eq."${e}",solicitado_por.eq."${e}",aprovadores_esperados.cs.{"${e}"}`);
    }
    const { data, error } = await q.order('decidido_em', { ascending: false, nullsFirst: false }).limit(limite);
    if (error) return tratarErroLeitura('listarDecididas', error);
    if (todas) return data || [];
    return (data || []).filter((d) => souAprovador(d) || (d.decidido_por || '').toLowerCase() === email || (d.solicitado_por || '').toLowerCase() === email);
  }

  /* Visão de Administrador — "ver tudo que está em aberto no sistema", sem
     filtrar por aprovador (pedido do usuário, criador do site: precisa
     entender/instruir qualquer decisão, mesmo sem poder de aprovar). Não
     concede poder de decidir — aprovar()/reprovar() continuam exigindo
     souAprovador(decisao); isso é só leitura ampliada, gate de nivel
     'Administrador' é decidido por quem chama (decisoes.jsx). */
  async function listarTodasEmAberto() {
    const c = sb(); if (!c) return [];
    const { data, error } = await c.from('decisoes_gerenciais')
      .select('*').in('status', ['pendente', 'bloqueada_por_dependencia']).order('criado_em', { ascending: false });
    if (error) return tratarErroLeitura('listarTodasEmAberto', error);
    return atualizarAprovadores(data || []);
  }

  async function listarPorCotacao(numeroCotacao) {
    const c = sb(); if (!c || numeroCotacao == null) return [];
    const { data } = await c.from('decisoes_gerenciais').select('*').eq('numero_cotacao', numeroCotacao).order('criado_em');
    return data || [];
  }

  async function listarPorDossier(dossierId) {
    const c = sb(); if (!c || !dossierId) return [];
    const { data } = await c.from('decisoes_gerenciais').select('*').eq('dossier_id', dossierId).order('criado_em');
    return data || [];
  }

  /* Status (sem side-effect) do gate de RH pra um montador numa obra —
     mesmo filtro que podeMontadorEntrarObra usa pra criar/checar o gate,
     exposto aqui pra quem só precisa ler (ex.: checklist de instalação)
     sem duplicar o where. */
  async function statusMontadorObra(dossierId, parceiroId) {
    const c = sb(); if (!c || !dossierId || !parceiroId) return null;
    const { data } = await c.from('decisoes_gerenciais').select('*')
      .eq('dossier_id', dossierId).eq('tipo', 'montador_entra_obra_rh').eq('referencia_id', parceiroId).maybeSingle();
    return data || null;
  }

  /* ---------- Notificação de resultado ---------- */
  /* `alertas` não tem coluna de destinatário — todo alerta é visível pra
     todo mundo na Central de Notificações (decisão consciente, candidato 2
     da revisão de arquitetura de hoje: mudar isso reabriria o módulo de
     Notificações fechado na mesma sessão). Isso ainda fecha o duto que
     faltava: antes, aprovar/reprovar não deixava rastro nenhum fora de
     `decisoes_gerenciais` — quem pediu tinha que clicar de novo e torcer. */
  async function notificarResultado(c, decisao, statusFinal) {
    const ctx = decisao.contexto || {};
    const alvo = ctx.cliente || ctx.titulo || ctx.item || ctx.obra
      || (decisao.numero_cotacao != null ? `Cotação Nº ${decisao.numero_cotacao}` : null);
    const verbo = statusFinal === 'aprovada' ? 'aprovada' : 'reprovada';
    const row = {
      id: 'dec_' + decisao.id + '_' + Date.now(),
      level: statusFinal === 'aprovada' ? 'info' : 'warning',
      title: `${TIPO_LABEL[decisao.tipo] || decisao.tipo} — ${verbo}`,
      sub: [alvo, decisao.motivo].filter(Boolean).join(' · ') || null,
      module: 'Central de Decisões',
      resolved: false,
      /* Quem pediu é avisado; sem solicitante conhecido (decisões antigas), segue global como antes. */
      destinatario_email: decisao.solicitado_por ? String(decisao.solicitado_por).toLowerCase() : null,
    };
    const { error } = await c.from('alertas').insert(row);
    if (error) console.warn('[DecisoesStore] notificarResultado falhou', error);
  }

  /* ---------- Decisão ---------- */
  async function desbloquearDependentes(c, decisaoId) {
    const { data: dependentes } = await c.from('decisoes_gerenciais')
      .select('id, depende_de').eq('status', 'bloqueada_por_dependencia').contains('depende_de', [decisaoId]);
    if (!dependentes || !dependentes.length) return;
    /* 1 consulta para todos os pais (antes: 1 por dependente) e 1 atualização para todos os liberados. */
    const idsPais = [...new Set(dependentes.flatMap((d) => d.depende_de || []))];
    const { data: pais } = idsPais.length ? await c.from('decisoes_gerenciais').select('id, status').in('id', idsPais) : { data: [] };
    const statusPai = new Map((pais || []).map((p) => [p.id, p.status]));
    const liberar = dependentes.filter((dep) => {
      /* mesmo comportamento de antes: só libera se TODOS os pais encontrados estão aprovados (lista de pais vazia libera) */
      const encontrados = (dep.depende_de || []).filter((id) => statusPai.has(id));
      return encontrados.every((id) => statusPai.get(id) === 'aprovada');
    }).map((dep) => dep.id);
    if (liberar.length) {
      await c.from('decisoes_gerenciais').update({ status: 'pendente', atualizado_em: new Date().toISOString() }).in('id', liberar);
    }
  }

  async function aprovar(id, motivo) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { data: bruta, error: e1 } = await c.from('decisoes_gerenciais').select('*').eq('id', id).single();
    if (e1) throw e1;
    const [decisao] = await atualizarAprovadores([bruta]);
    if (decisao.status !== 'pendente') throw new Error('Esta decisão não está pendente.');
    if (!souAprovador(decisao)) throw new Error('Você não é um dos aprovadores esperados desta decisão.');
    const now = new Date().toISOString();
    /* .eq('status','pendente') + select: se outra pessoa decidiu no meio tempo, 0 linhas voltam e não sobrescreve. */
    const { data: gravadas, error } = await c.from('decisoes_gerenciais').update({
      status: 'aprovada', decidido_por: meuEmail(), decidido_em: now, motivo: motivo || null, atualizado_em: now,
    }).eq('id', id).eq('status', 'pendente').select('id');
    if (error) throw error;
    if (!gravadas || !gravadas.length) throw new Error('Esta decisão já foi decidida por outra pessoa.');
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Central de Decisões', acao: `Aprovou decisão — ${TIPO_LABEL[decisao.tipo] || decisao.tipo}`,
      alvo: decisao.numero_cotacao != null ? `Cotação Nº ${decisao.numero_cotacao}` : id, alvo_id: id,
      detalhe: { motivo: motivo || null },
    });
    await desbloquearDependentes(c, id);
    await notificarResultado(c, { ...decisao, motivo: motivo || null }, 'aprovada');
    // Compra do CEO aprovada aqui também vale para o gate "Decidir comprar" (avais_financeiros) — ver aval-financeiro-store.
    if (decisao.tipo === 'compra_equipamento_ceo' && decisao.numero_cotacao != null && window.AvalFinanceiroStore && window.AvalFinanceiroStore.registrarAprovacaoCeo) {
      try { await window.AvalFinanceiroStore.registrarAprovacaoCeo(decisao.numero_cotacao, meuEmail()); }
      catch (e) { console.warn('[DecisoesStore] aprovação do CEO não registrada no Aval Financeiro', e); }
    }
  }

  /* Usada pela tela Aval Financeiro: aprova o cartão `compra_equipamento_ceo` pendente da cotação, se houver e se quem
     clica for aprovador dele. Não chama de volta o Aval Financeiro (quem chamou já gravou lá). */
  async function aprovarCompraCeoSeAberta(numeroCotacao, motivo) {
    const c = sb(); if (!c || numeroCotacao == null) return false;
    const { data, error } = await c.from('decisoes_gerenciais').select('*')
      .eq('tipo', 'compra_equipamento_ceo').eq('numero_cotacao', numeroCotacao).eq('status', 'pendente').limit(1);
    if (error) throw error;
    if (!data || !data.length) return false;
    const [decisao] = await atualizarAprovadores([data[0]]);
    if (!souAprovador(decisao)) return false;
    const now = new Date().toISOString();
    const { error: e2 } = await c.from('decisoes_gerenciais').update({
      status: 'aprovada', decidido_por: meuEmail(), decidido_em: now, motivo: motivo || null, atualizado_em: now,
    }).eq('id', decisao.id).eq('status', 'pendente');
    if (e2) throw e2;
    await desbloquearDependentes(c, decisao.id);
    await notificarResultado(c, { ...decisao, motivo: motivo || null }, 'aprovada');
    return true;
  }

  async function compraCeoAprovadaNaCentral(numeroCotacao) {
    const c = sb(); if (!c || numeroCotacao == null) return false;
    const { data, error } = await c.from('decisoes_gerenciais').select('id')
      .eq('tipo', 'compra_equipamento_ceo').eq('numero_cotacao', numeroCotacao).eq('status', 'aprovada').limit(1);
    if (error) throw error;
    return !!(data && data.length);
  }

  async function reprovar(id, motivo) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { data: bruta, error: e1 } = await c.from('decisoes_gerenciais').select('*').eq('id', id).single();
    if (e1) throw e1;
    const [decisao] = await atualizarAprovadores([bruta]);
    if (decisao.status !== 'pendente') throw new Error('Esta decisão não está pendente.');
    if (!souAprovador(decisao)) throw new Error('Você não é um dos aprovadores esperados desta decisão.');
    if (!motivo || !motivo.trim()) throw new Error('Informe o motivo da reprovação.');
    const now = new Date().toISOString();
    const { data: gravadas, error } = await c.from('decisoes_gerenciais').update({
      status: 'reprovada', decidido_por: meuEmail(), decidido_em: now, motivo: motivo.trim(), atualizado_em: now,
    }).eq('id', id).eq('status', 'pendente').select('id');
    if (error) throw error;
    if (!gravadas || !gravadas.length) throw new Error('Esta decisão já foi decidida por outra pessoa.');
    /* Quem dependia desta decisão (ex.: CEO depois do Gestor) não tem mais o que esperar: cancela com marca própria,
       para reabrir() restaurar se a decisão for solicitada de novo. */
    await c.from('decisoes_gerenciais').update({
      status: 'cancelada', decidido_por: 'sistema', decidido_em: now, atualizado_em: now, motivo: MOTIVO_DEPENDENCIA_REPROVADA,
    }).eq('status', 'bloqueada_por_dependencia').contains('depende_de', [id]);
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Central de Decisões', acao: `Reprovou decisão — ${TIPO_LABEL[decisao.tipo] || decisao.tipo}`,
      alvo: decisao.numero_cotacao != null ? `Cotação Nº ${decisao.numero_cotacao}` : id, alvo_id: id,
      detalhe: { motivo: motivo.trim() },
    });
    await notificarResultado(c, { ...decisao, motivo: motivo.trim() }, 'reprovada');
  }

  /* ---------- Cancelar / reabrir ---------- */
  const MOTIVO_DEPENDENCIA_REPROVADA = 'Cancelada: a decisão da qual dependia foi reprovada.';

  async function ehAdministrador() {
    try {
      const perfil = window.PropostaStore ? await window.PropostaStore.resolverPerfilAtual() : null;
      return !!(perfil && perfil.nivel === 'Administrador');
    } catch (_) { return false; }
  }

  /* Só Administrador cancela (decisão que perdeu o sentido: cotação descartada, regra mudou). Fica no histórico. */
  async function cancelar(id, motivo) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    if (!(await ehAdministrador())) throw new Error('Só o Administrador pode cancelar uma decisão.');
    if (!motivo || !motivo.trim()) throw new Error('Informe o motivo do cancelamento.');
    const now = new Date().toISOString();
    const { data, error } = await c.from('decisoes_gerenciais').update({
      status: 'cancelada', decidido_por: meuEmail(), decidido_em: now, motivo: motivo.trim(), atualizado_em: now,
    }).eq('id', id).in('status', ['pendente', 'bloqueada_por_dependencia']).select('id, tipo, numero_cotacao');
    if (error) throw error;
    if (!data || !data.length) throw new Error('Esta decisão já não está em aberto.');
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Central de Decisões', acao: `Cancelou decisão — ${TIPO_LABEL[data[0].tipo] || data[0].tipo}`,
      alvo: data[0].numero_cotacao != null ? `Cotação Nº ${data[0].numero_cotacao}` : id, alvo_id: id, detalhe: { motivo: motivo.trim() },
    });
  }

  /* Solicita de novo uma decisão reprovada/cancelada: a MESMA linha volta a pendente (os gates procuram por tipo+cotação,
     então um registro novo conviveria com o reprovado e continuaria bloqueando). O que houve antes fica em
     contexto.reaberturas. Decisões que foram canceladas por depender desta voltam a "bloqueada". */
  async function reabrirInterno(c, d) {
    const [atual] = await atualizarAprovadores([{ ...d, status: 'pendente' }]);
    let status = 'pendente';
    if (d.depende_de && d.depende_de.length) {
      const { data: pais } = await c.from('decisoes_gerenciais').select('id, status').in('id', d.depende_de);
      if (!(pais || []).every((p) => p.status === 'aprovada')) status = 'bloqueada_por_dependencia';
    }
    const now = new Date().toISOString();
    const reaberturas = [...((d.contexto || {}).reaberturas || []), {
      em: now, por: meuEmail() || null, statusAnterior: d.status, decididoPor: d.decidido_por || null, motivoAnterior: d.motivo || null,
    }];
    const { data, error } = await c.from('decisoes_gerenciais').update({
      status, decidido_por: null, decidido_em: null, motivo: null, atualizado_em: now,
      aprovadores_esperados: atual.aprovadores_esperados, aprovador_esperado_email: (atual.aprovadores_esperados || [])[0] || null,
      contexto: { ...(d.contexto || {}), reaberturas },
    }).eq('id', d.id).in('status', ['reprovada', 'cancelada']).select('*').single();
    if (error) throw error;
    await c.from('decisoes_gerenciais').update({ status: 'bloqueada_por_dependencia', decidido_por: null, decidido_em: null, motivo: null, atualizado_em: now })
      .eq('status', 'cancelada').eq('motivo', MOTIVO_DEPENDENCIA_REPROVADA).contains('depende_de', [d.id]);
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Central de Decisões', acao: `Solicitou novamente — ${TIPO_LABEL[d.tipo] || d.tipo}`,
      alvo: d.numero_cotacao != null ? `Cotação Nº ${d.numero_cotacao}` : d.id, alvo_id: d.id,
      detalhe: { statusAnterior: d.status, motivoAnterior: d.motivo || null },
    });
    return data;
  }

  async function reabrir(id) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { data: d, error } = await c.from('decisoes_gerenciais').select('*').eq('id', id).single();
    if (error) throw error;
    if (!['reprovada', 'cancelada'].includes(d.status)) throw new Error('Só dá para solicitar de novo uma decisão reprovada ou cancelada.');
    return reabrirInterno(c, d);
  }

  /* Gate que encontra a decisão cancelada (ex.: expirada) e precisa dela de novo: reabre em vez de ficar travado
     esperando algo que ninguém vê na fila. */
  async function garantirAtiva(d) {
    if (!d || d.status !== 'cancelada') return d;
    const c = sb(); if (!c) return d;
    try { return await reabrirInterno(c, d); } catch (e) { console.warn('[DecisoesStore] garantirAtiva falhou', e); return d; }
  }

  /* Dados que o aprovador precisa ver no card quando a decisão nasce de uma cotação (cliente, valor, margem). */
  async function contextoDaCotacao(numeroCotacao, extra) {
    const out = { ...(extra || {}) };
    const c = sb();
    if (!c || numeroCotacao == null) return out;
    try {
      const { data } = await c.from('propostas').select('titulo, valor_total, data_json, numero_documento')
        .eq('numero_cotacao', numeroCotacao).order('updated_at', { ascending: false }).limit(1);
      const p = data && data[0];
      if (p) {
        const cli = (p.data_json && p.data_json.cliente && p.data_json.cliente.nome) || p.titulo || null;
        if (!out.cliente && cli) out.cliente = cli;
        if (out.valor == null && p.valor_total != null) out.valor = Number(p.valor_total);
        if (!out.proposta) out.proposta = p.numero_documento || p.titulo || null;
      }
      if (out.margem_efetiva_pct == null) {
        const m = await margemEfetivaDaCotacao(numeroCotacao);
        if (m != null) out.margem_efetiva_pct = m;
      }
    } catch (e) { console.warn('[DecisoesStore] contextoDaCotacao falhou', e); }
    return out;
  }

  /* ---------- Gates ---------- */
  /* Regra combinada com o usuário (28/09, achado real na cotação 955: o
     CEO aprovou uma proposta com margem efetiva de 25,9%, bem acima da
     meta de 15%, só porque o gate mandava toda proposta pra ele sem
     checar nada — CEO tem pouco tempo, não deveria ver o que já está
     dentro da política). CEO só entra na alçada quando a margem efetiva
     da precificação fica ABAIXO da regra de 15% — dentro da regra, a
     aprovação do Gestor Comercial (Regiane ou Guilherme) já basta.
     Margem desconhecida (sem precificação finalizada pra essa cotação)
     mantém o CEO no circuito por segurança, igual ao comportamento
     anterior. */
  /* 13/11/2026 — DECISÃO do Gelson ("Confirmo remover"): o gate do CEO por margem (< 15%) saiu. Não existe "margem mínima" na
     Precificação (não consta da planilha) e o CEO deixa de entrar por margem no envio da proposta, na compra e no Aval Financeiro.
     Decisões `envio_proposta_ceo`/`compra_equipamento_ceo` já criadas antes continuam visíveis na Central, mas não travam mais. */

  async function margemEfetivaDaCotacao(numeroCotacao) {
    const c = sb(); if (!c) return null;
    const { data } = await c.from('precificacoes_elevador')
      .select('status, resultado_v2, resultado, updated_at')
      .eq('numero_cotacao', numeroCotacao).order('updated_at', { ascending: false });
    if (!data || !data.length) return null;
    const pz = data.find((p) => p.status === 'finalizado') || data[0];
    const v2 = pz.resultado_v2 && pz.resultado_v2.precificacao;
    if (v2 && v2.margemEfetivaPct != null) return v2.margemEfetivaPct;
    if (pz.resultado && pz.resultado.margemFinalPct != null) return pz.resultado.margemFinalPct;
    return null;
  }

  /* {precisa, margem} — o CEO só precisa decidir quando a margem efetiva
     fica abaixo de LIMITE_MARGEM_SEM_CEO (ou é desconhecida). Usado também
     por AvalFinanceiroStore.podeIniciarCompra e pela tela Aval Financeiro
     (29/09: a mesma regra dos 15% vale pra compra na China). */
  async function precisaAprovacaoCeo(numeroCotacao) {
    // Sem gate por margem (13/11/2026): o CEO nunca é exigido por margem. A margem segue devolvida só como informação.
    const margem = numeroCotacao == null ? null : await margemEfetivaDaCotacao(numeroCotacao);
    return { precisa: false, margem };
  }

  /* Envio de proposta exige Gestor Comercial (Regiane OU Guilherme) sempre
     e, quando a margem sai da regra acima, também o CEO — nesta ordem, o
     registro do CEO (quando existe) nasce bloqueado até o do Gestor ser
     aprovado. Cria as decisões sob demanda (idempotente) se ainda não
     existirem pra essa cotação. */
  async function podeEnviarProposta(numeroCotacao) {
    if (numeroCotacao == null) return { ok: true };
    const c = sb(); if (!c) return { ok: true };
    let decisoes = await listarPorCotacao(numeroCotacao);
    let gestor = decisoes.find((d) => d.tipo === 'envio_proposta_gestor');
    let ceo = decisoes.find((d) => d.tipo === 'envio_proposta_ceo');
    if (!gestor) {
      gestor = await criarDecisaoSeNaoExiste({ tipo: 'envio_proposta_gestor', papelRequerido: 'gestor_comercial', numeroCotacao, contexto: await contextoDaCotacao(numeroCotacao) });
    }
    gestor = await garantirAtiva(gestor);
    if (gestor.status === 'reprovada') return { ok: false, motivo: `Envio reprovado pelo Gestor Comercial (${gestor.decidido_por || ''}): ${gestor.motivo || 'sem motivo informado'}.` };
    if (gestor.status !== 'aprovada') return { ok: false, motivo: 'Aguardando aprovação do Gestor Comercial (Regiane ou Guilherme) para enviar a proposta.' };
    // 13/11/2026: o CEO não entra mais por margem — só o Gestor Comercial decide o envio (decisão do Gelson).
    return { ok: true };
  }

  /* Contratação de mão de obra (Engenharia envia Contrato Instalador) exige
     o aval da Juliana (papel 'aval_instalador') antes do envio pro parceiro. */
  async function podeContratarInstalador(numeroCotacao, contexto) {
    /* Contrato avulso (sem Proposta/Nº de cotação): antes passava direto
       (`ok: true`), pulando a alçada do CEO. Agora a decisão é chaveada pelo
       id do próprio contrato (referencia_tabela/referencia_id). */
    if (numeroCotacao == null) {
      const contratoId = contexto && contexto.contratoInstaladorId;
      const c = sb();
      if (!contratoId || !c) return { ok: true };
      const { data: existentes } = await c.from('decisoes_gerenciais').select('*')
        .eq('tipo', 'contratacao_mao_obra_ceo').eq('referencia_tabela', 'contratos_instalador').eq('referencia_id', contratoId);
      let avulsa = (existentes || [])[0];
      if (!avulsa) {
        avulsa = await criarDecisao({ tipo: 'contratacao_mao_obra_ceo', papelRequerido: 'aval_instalador', referenciaTabela: 'contratos_instalador', referenciaId: contratoId, contexto: { ...contexto, avulso: true } });
      }
      if (avulsa.status === 'reprovada') return { ok: false, decisaoId: avulsa.id, reenviavel: true, reprovada: true, motivo: `Aval da contratação recusado (${avulsa.decidido_por || ''}): ${avulsa.motivo || 'sem motivo informado'}.` };
      if (avulsa.status !== 'aprovada') return { ok: false, decisaoId: avulsa.id, reenviavel: true, reenvioPendente: !!(avulsa.contexto && avulsa.contexto.reenvioPendente), motivo: 'Aguardando o aval da Juliana para contratar mão de obra deste parceiro instalador (contrato avulso, sem Proposta). O pedido de aval foi enviado à Juliana por WhatsApp (ela responde SIM ou NÃO).' };
      return { ok: true };
    }
    let decisoes = await listarPorCotacao(numeroCotacao);
    let decisao = decisoes.find((d) => d.tipo === 'contratacao_mao_obra_ceo');
    if (!decisao) {
      decisao = await criarDecisaoSeNaoExiste({ tipo: 'contratacao_mao_obra_ceo', papelRequerido: 'aval_instalador', numeroCotacao, contexto: await contextoDaCotacao(numeroCotacao, contexto) });
    }
    decisao = await garantirAtiva(decisao);
    if (decisao.status === 'reprovada') return { ok: false, decisaoId: decisao.id, reenviavel: true, reprovada: true, motivo: `Aval da contratação recusado (${decisao.decidido_por || ''}): ${decisao.motivo || 'sem motivo informado'}.` };
    if (decisao.status !== 'aprovada') return { ok: false, decisaoId: decisao.id, reenviavel: true, reenvioPendente: !!(decisao.contexto && decisao.contexto.reenvioPendente), motivo: 'Aguardando o aval da Juliana para contratar mão de obra deste parceiro instalador. O pedido de aval foi enviado à Juliana por WhatsApp (ela responde SIM ou NÃO).' };
    return { ok: true };
  }

  /* 20/10/2026 — reenvia o pedido de aval à Juliana por WhatsApp (e, se ela recusou antes, reabre a decisão para ela poder dar o SIM).
     A função SQL decisao_aval_reenviar confere a sessão e enfileira o aviso (instalador.aval_pendente). */
  async function reenviarAvalWhatsApp(decisaoId) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { data, error } = await c.rpc('decisao_aval_reenviar', { p_decisao_id: decisaoId });
    if (error) throw error;
    if (!data || !data.ok) {
      const m = { sem_sessao: 'Entre no sistema para reenviar.', nao_encontrada: 'Decisão não encontrada.', ja_aprovada: 'Esse aval já foi aprovado — não precisa reenviar.' };
      throw new Error(m[data && data.erro] || 'Não foi possível reenviar o aval.');
    }
    return data;
  }

  /* Montador entra na obra (parceiro vinculado a um dossiê) exige aprovação
     do Supervisor de Obra (16/10/2026, Gelson; antes era o papel 'rh' — o RH fica
     para a homologação/documentação do montador, etapa futura) — por obra, mesmo que o parceiro já esteja homologado em geral.
     Chave é (dossierId, parceiroId): trocar o parceiro vinculado exige uma
     decisão nova, não reaproveita a aprovação de um montador diferente. */
  async function podeMontadorEntrarObra(dossierId, parceiroId, contexto) {
    if (!dossierId || !parceiroId) return { ok: true };
    const c = sb(); if (!c) return { ok: true };
    const { data: existentes } = await c.from('decisoes_gerenciais').select('*')
      .eq('dossier_id', dossierId).eq('tipo', 'montador_entra_obra_rh').eq('referencia_id', parceiroId);
    let decisao = (existentes || [])[0];
    if (!decisao) {
      decisao = await criarDecisao({ tipo: 'montador_entra_obra_rh', papelRequerido: 'supervisor_obra', dossierId, referenciaTabela: 'parceiros_instaladores', referenciaId: parceiroId, contexto });
    }
    if (decisao.status === 'reprovada') return { ok: false, motivo: `Entrada na obra reprovada pelo Supervisor de Obra (${decisao.decidido_por || ''}): ${decisao.motivo || 'sem motivo informado'}.` };
    if (decisao.status !== 'aprovada') return { ok: false, motivo: 'Aguardando aprovação do Supervisor de Obra (Maurício) para este montador entrar na obra.' };
    return { ok: true };
  }

  /* Pagamento de parcela ao instalador — hoje "Marcar paga" era um botão
     livre pra qualquer um com acesso à tela (achado ao investigar a
     granularidade de custo de instalação, 11-12/09): o sistema sinaliza
     "liberada" automaticamente pelo progresso da obra, mas nada exigia
     aprovação de verdade antes do clique que confirma o pagamento. Chave é
     o id da própria parcela (referencia_id) — cada parcela pede sua
     própria aprovação, não uma por contrato inteiro. */
  async function podePagarParcela(parcelaId, contexto) {
    if (!parcelaId) return { ok: true };
    const c = sb(); if (!c) return { ok: true };
    const { data: existentes } = await c.from('decisoes_gerenciais').select('*')
      .eq('referencia_tabela', 'contrato_instalador_parcelas').eq('referencia_id', parcelaId).eq('tipo', 'pagamento_instalador_parcela');
    let decisao = (existentes || [])[0];
    if (!decisao) {
      decisao = await criarDecisao({ tipo: 'pagamento_instalador_parcela', papelRequerido: 'gestor_comercial', referenciaTabela: 'contrato_instalador_parcelas', referenciaId: parcelaId, contexto });
    }
    if (decisao.status === 'reprovada') return { ok: false, motivo: `Pagamento reprovado pelo Gestor Comercial (${decisao.decidido_por || ''}): ${decisao.motivo || 'sem motivo informado'}.` };
    if (decisao.status !== 'aprovada') return { ok: false, motivo: 'Solicitação de aprovação enviada ao Gestor Comercial (Regiane ou Guilherme) — aguarde antes de marcar como paga.' };
    return { ok: true };
  }

  /* Compra do equipamento (elevador/escada rolante) — o pedido do usuário
     em 15/08: TODA compra de equipamento passa pelo CEO, disparada assim
     que o CLIENTE aprova a proposta — bem antes da assinatura do contrato
     ou do pagamento do sinal (equipamentos caros, só o frete marítimo já
     passa de R$ 7 mil). Ver hook em proposta-store.js (sign()).

     opts.somenteLeitura (06/10/2026, issue #728): só consulta — NÃO cria nem
     reabre a decisão. Obrigatório em prévia/aviso de tela: o formulário de
     Nova P.I. checava o gate a cada tecla do "Nº Cotação", então digitar
     "951" passava por 9 e 95 — criou decisões de CEO para cotações
     inexistentes (1, 2, 5, 7, 8, 9, 51, 70, 87, 89, 91, 93, 95, 97, 510…)
     e, depois de canceladas na revisão de 03/10, as reabriu (05/10). */
  async function podeComprarEquipamento(numeroCotacao, contexto, opts) {
    if (numeroCotacao == null) return { ok: true };
    /* 29/09 — CEO só em discrepância: margem >= 15% não cria (nem exige) a
       decisão de compra do CEO. Decisão já criada antes dessa regra fica
       na Central, mas deixa de travar. */
    const { precisa } = await precisaAprovacaoCeo(numeroCotacao);
    if (!precisa) return { ok: true };
    let decisoes = await listarPorCotacao(numeroCotacao);
    let decisao = decisoes.find((d) => d.tipo === 'compra_equipamento_ceo');
    if (opts && opts.somenteLeitura) {
      if (decisao && decisao.status === 'aprovada') return { ok: true };
      if (decisao && decisao.status === 'reprovada') return { ok: false, motivo: `Compra do equipamento reprovada pelo CEO (${decisao.decidido_por || ''}): ${decisao.motivo || 'sem motivo informado'}.` };
      return { ok: false, motivo: 'Aguardando aprovação do CEO (Diego) para comprar o equipamento deste pedido.' };
    }
    if (!decisao) {
      decisao = await criarDecisaoSeNaoExiste({ tipo: 'compra_equipamento_ceo', papelRequerido: 'ceo', numeroCotacao, contexto: await contextoDaCotacao(numeroCotacao, contexto) });
    }
    decisao = await garantirAtiva(decisao);
    if (decisao.status === 'reprovada') return { ok: false, motivo: `Compra do equipamento reprovada pelo CEO (${decisao.decidido_por || ''}): ${decisao.motivo || 'sem motivo informado'}.` };
    if (decisao.status !== 'aprovada') {
      // Aprovado pela tela Aval Financeiro (avais_financeiros.aprovacao_ceo_em) também vale — mesma regra, outra porta.
      const afs = window.AvalFinanceiroStore;
      const avVig = afs && afs.getByNumeroCotacao ? await afs.getByNumeroCotacao(numeroCotacao) : null;   // aval da revisão VIGENTE (22/10)
      if (avVig && avVig.aprovacao_ceo_em) return { ok: true };
      return { ok: false, motivo: 'Aguardando aprovação do CEO (Diego) para comprar o equipamento deste pedido.' };
    }
    return { ok: true };
  }

  /* Gate final antes do "start" real da compra (1ª P.I. criada pro
     fornecedor): exige a aprovação do CEO acima (só quando a margem < 15%)
     E que a cadeia automática de gatilhos já tenha liberado a compra — nó
     COMPRA_LIBERADA em gatilhos-engine.js, que só nasce com Aval de
     Pagamento + Aval Jurídico. Pedido explícito do usuário:
     aprovação do CEO é cedo (proposta aprovada), mas o start da compra em
     si só depois dos outros gatilhos.
     opts.somenteLeitura: repassado a podeComprarEquipamento (ver acima). */
  async function verificarGateCompra(numeroCotacao, opts) {
    if (numeroCotacao == null) return { ok: true };
    const c = sb(); if (!c) return { ok: true };
    const aprovacaoCeo = await podeComprarEquipamento(numeroCotacao, undefined, opts);
    if (!aprovacaoCeo.ok) return aprovacaoCeo;
    const { data } = await c.from('gatilhos').select('status').eq('numero_cotacao', numeroCotacao).eq('evento_key', 'COMPRA_LIBERADA').maybeSingle();
    if (!data || data.status !== 'ok') {
      return { ok: false, motivo: 'O início da compra ainda depende dos três avais: Aval de Pagamento do Financeiro (depois do sinal), Aval Jurídico e assinatura do Projeto de Instalação pelo cliente (nó "Compra ao Fornecedor liberada").' };
    }
    return { ok: true };
  }

  /* Compra de varejo pro estoque (Almoxarifado) — não é equipamento de
     venda, é insumo/peça. Exige aprovação do Chefe de Logística (Danilo).
     Cria a decisão vinculada ao pedido (referencia_tabela/id) na hora do
     pedido, não sob demanda como as outras — aqui o pedido É o gatilho. */
  async function criarDecisaoCompraVarejo(pedidoId, contexto) {
    return criarDecisao({
      tipo: 'compra_varejo_logistica', papelRequerido: 'logistica_lider',
      referenciaTabela: 'pedidos_compra_varejo', referenciaId: pedidoId, contexto,
    });
  }

  /* ---------- Inbox: "Pedir decisão" (04/10/2026) ----------
     Cria uma decisão ligada a um e-mail (referencia_tabela='emails_projeto'). De propósito SEM numero_cotacao na linha (o Nº vai em
     `contexto`): com numero_cotacao o botão "Ver documento" abriria o formulário da cotação em vez do e-mail. Papel 'inbox_decisao'
     não existe em EMAILS_FIXOS → os aprovadores escolhidos ficam como estão (atualizarAprovadores só recalcula papel conhecido).
     Qualquer um dos escolhidos pode decidir. */
  async function pedirDecisaoInbox({ emailId, assunto, de, numeroCotacao, pergunta, aprovadores }) {
    const lista = (aprovadores || []).filter(Boolean);
    if (!emailId) throw new Error('E-mail não informado.');
    if (!String(pergunta || '').trim()) throw new Error('Escreva a pergunta da decisão.');
    if (!lista.length) throw new Error('Escolha pelo menos uma pessoa para decidir.');
    const titulo = String(pergunta).trim().slice(0, 140);
    return criarDecisao({
      tipo: 'inbox_decisao', papelRequerido: 'inbox_decisao', referenciaTabela: 'emails_projeto', referenciaId: String(emailId),
      aprovadoresFixos: lista,
      contexto: { titulo: assunto ? `${titulo} — e-mail “${String(assunto).slice(0, 70)}”` : titulo, pergunta: String(pergunta).trim(), email_assunto: assunto || null, email_de: de || null, cotacao_do_email: numeroCotacao ?? null, solicitante: meuEmail() || null },
    });
  }

  window.DecisoesStore = {
    PAPEL_LABEL, TIPO_LABEL,
    resolverAprovadores, souAprovador, ehAdministrador,
    criarDecisao, criarDecisaoSeNaoExiste, contextoDaCotacao,
    cancelar, reabrir,
    listarPendentesParaMim, listarTodasEmAberto, listarDecididas, listarPorCotacao, listarPorDossier, statusMontadorObra,
    aprovar, reprovar, aprovarCompraCeoSeAberta, compraCeoAprovadaNaCentral,
    podeEnviarProposta, podeContratarInstalador, reenviarAvalWhatsApp, podeMontadorEntrarObra,
    podeComprarEquipamento, verificarGateCompra, precisaAprovacaoCeo,
    criarDecisaoCompraVarejo, podePagarParcela, pedirDecisaoInbox,
  };
}());
