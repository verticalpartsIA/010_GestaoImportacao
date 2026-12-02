/* ============================================================
   logistica.jsx — Email Inbox (EmailInbox, EmailNovoModal, EmailBody) — ÁREA BLINDADA (CLAUDE.md, Sistema de E-mail / Inbox)
   30/11/2026: a Importação (lista, Detalhe do embarque, Novo embarque, Rastreio Marítimo e Mapa de navios) saiu daqui para
   src/embarques-logistica.jsx e src/rastreio-maritimo.jsx (cópia fiel). O Importação Varejo mora em src/importacao-varejo.jsx.
   ============================================================ */
/* ---------- IMPORTAÇÃO VAREJO — movida pra src/importacao-varejo.jsx =
   29/09/2026: a casca vazia que existia aqui (ex-"Compras Nacional",
   esvaziada no PR #496 pra reserva de processo novo) virou o módulo real
   de estoque/sugestão de compra (`ImportacaoVarejoPage`, arquivo próprio
   `src/importacao-varejo.jsx` + `-store.js`, Edge Functions
   list-importacao-varejo/sync-importacao-varejo/
   criar-requisicao-compra-importacao-varejo). Rota/menu continuam com o
   id interno `compras` — ver `case "compras"` em app.jsx/print-app.jsx. */

/* ---------- EMAIL INBOX (Importação + Compras) ============== */
/* 30/09 — pedido do usuário: "as respostas dos fornecedores devem aparecer
   dentro do Inbox". O fornecedor (ex.: Glarie) costuma responder pelo
   FORMULÁRIO do link (cotacoes_elevador_fornecedor.respostas), nunca pela
   caixa suporte@ — então essas respostas não apareciam aqui, só as por
   e-mail. Bloco SOMENTE LEITURA, separado da lista de e-mails: não toca em
   emails_projeto, vínculo, matching nem soft-delete. */
function InboxRespostasFormulario({ onAbrir, verOk, liberado }) {
  const [itens, setItens] = React.useState(null);
  React.useEffect(() => {
    const sb = window.__VP_SB && window.__VP_SB.sb;
    if (!sb) { setItens([]); return; }
    let vivo = true;
    sb.from('cotacoes_elevador_fornecedor')
      .select('id, numero_documento, fornecedor, responded_at, respostas, dados_envio')
      .not('responded_at', 'is', null).is('excluido_em', null)
      .order('responded_at', { ascending: false }).limit(6)
      .then(async ({ data }) => {
        const linhas = data || [];
        /* 04/10 — Inbox fase 1: estas respostas (com preço) não passam por emails_projeto, então a regra de dono
           também vale aqui: o dono é o vendedor da cotação (formularios_elevador.created_by). */
        const nums = [...new Set(linhas.map((c) => c.dados_envio && c.dados_envio.header ? c.dados_envio.header.numero_cotacao : null).filter((n) => n != null))];
        let donos = {};
        if (nums.length) {
          const { data: fs } = await sb.from('formularios_elevador').select('numero_cotacao, created_by').in('numero_cotacao', nums);
          (fs || []).forEach((f) => { donos[f.numero_cotacao] = f.created_by ? String(f.created_by).toLowerCase() : null; });
        }
        if (vivo) setItens(linhas.filter((c) => {
          const n = c.dados_envio && c.dados_envio.header ? c.dados_envio.header.numero_cotacao : null;
          return !verOk || verOk(n != null ? (donos[n] || null) : null);
        }));
      })
      .catch(() => { if (vivo) setItens([]); });
    return () => { vivo = false; };
  }, [liberado]);
  if (!itens || itens.length === 0) return null;
  return (
    <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle, rgba(0,0,0,.03))' }}>
      <div className="small" style={{ fontWeight: 600, marginBottom: 4 }}>Respostas de fornecedores pelo formulário (link)</div>
      {itens.map((c) => {
        const num = c.dados_envio && c.dados_envio.header ? c.dados_envio.header.numero_cotacao : null;
        const total = ((c.respostas && c.respostas.itens) || []).reduce((t, it) => t + (Number(it.preco_total) || 0), 0);
        const moeda = (c.respostas && c.respostas.moeda) || 'USD';
        return (
          <div key={c.id} className="small" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '3px 0', cursor: num != null ? 'pointer' : 'default' }}
            onClick={(ev) => num != null && onAbrir(ev, num)}>
            <span><b>{c.fornecedor}</b> respondeu {c.numero_documento}{total > 0 ? ` — ${moeda} ${total.toLocaleString('pt-BR')}` : ''}</span>
            <span className="muted">{c.responded_at ? new Date(c.responded_at).toLocaleString('pt-BR') : ''}</span>
          </div>
        );
      })}
    </div>
  );
}

/* 01/10 — rótulo curto por `referencia_tipo`, só pra deixar visível na
   lista/detalhe de qual documento veio o e-mail (RFQ/Proposta/Contrato/
   Tratativa) — antes só se via o Nº da cotação, sem saber qual dos 4+
   fluxos que compartilham o mesmo Nº gerou aquele e-mail específico.
   Puramente de exibição — não influencia nenhum vínculo/matching. */
const INBOX_REFERENCIA_TIPO_LABEL = {
  cotacao_fornecedor: 'RFQ ao fornecedor',
  proposta: 'Proposta',
  contrato_venda: 'Contrato de Venda',
  contrato_instalador: 'Contrato Instalador',
  tratativa_cotacao: 'Tratativa',
  cotacao_varejo: 'Cotação de varejo',
};

/* 07/10 — MÃO DUPLA Inbox ⇄ Tratativas (cotação a fornecedor). A Tratativa de cada cotação a
   fornecedor (Comercial → Cotação a Fornecedor → Tratativas) mostra os e-mails daqui ligados a ela
   (por referencia_id). Estes dois helpers só LEEM emails_projeto/cotacoes_elevador_fornecedor:
   • inboxRefCotacaoFornecedor — devolve a cotação a fornecedor à qual o e-mail está ligado (ou null);
   • quem responde a um e-mail assim herda a ligação (a resposta também aparece nas Tratativas).
   Nenhuma lógica de vínculo/matching/soft-delete do read-inbox foi tocada. */
const INBOX_TIPOS_COTACAO_FORNECEDOR = ['cotacao_fornecedor', 'tratativa_cotacao'];
async function inboxRefCotacaoFornecedor(sb, msg) {
  try {
    if (!sb || !msg || !msg.id) return null;
    const { data } = await sb.from('emails_projeto').select('referencia_id, referencia_tipo, numero_cotacao').eq('id', msg.id).maybeSingle();
    if (data && data.referencia_id && INBOX_TIPOS_COTACAO_FORNECEDOR.includes(data.referencia_tipo)) return { id: data.referencia_id };
    return null;
  } catch (e) { return null; }
}
function inboxIrParaRota(caminho) {
  try { window.history.pushState({}, '', caminho); window.dispatchEvent(new PopStateEvent('popstate')); } catch (e) { window.location.assign(caminho); }
}

/* 10/09 — IMAP conectado de verdade (Edge Function read-inbox, mesma
   caixa suporte@vpsistema.com usada pra enviar em send-email). Movida do
   módulo Comercial pro módulo Geral no mesmo dia — pedido do usuário: é
   uma caixa só, compartilhada por Comercial/Compras/Importação/quem mais
   precisar, não faz sentido morar dentro de um módulo específico. Botão
   "Inbox" dentro de Importação/Compras aponta pra cá também (mesma rota).
   Sem categorização automática por módulo ainda (não fabrica um filtro
   que não existe). Sem cron: busca só quando a tela abre/atualiza. */
function EmailInbox({ setRoute, setSubsel, subsel }) {
  const [emailsBase, setEmails] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [erro, setErro] = React.useState(null);
  const [activeId, setActiveId] = React.useState(null);
  /* Abrir um e-mail (clique na linha, na conversa, na faixa "precisa de você"…) também grava
     na URL (/geral/inbox/<id>) — antes só setActiveId, então o endereço na barra do navegador
     nunca refletia qual e-mail estava aberto. Fechar (null) volta pra /geral/inbox. */
  /* Pasta, e-mail aberto e pesquisa na URL (31/10/2026; antes a pasta ia em ?pasta=, desde 31/10):
       /geral/inbox                          Caixa de entrada (padrão)
       /geral/inbox/<pasta>                  starred, adiados, mine, triagem, sent, all, spam ou m:<marcador>
       /geral/inbox/<id do e-mail>           e-mail aberto na Caixa de entrada (forma antiga, continua valendo)
       /geral/inbox/<pasta>/<id do e-mail>   e-mail aberto em outra pasta
     + ?q=<pesquisa> (só a pesquisa fica na query). Link antigo com ?pasta= abre e é regravado no formato novo.
     O App entrega o 2º segmento como `subsel`; esta tela mantém o `subsel` igual ao 2º segmento (setSubsel) para o App
     nunca reescrever o endereço, e escreve o 3º segmento por conta própria (o App o preserva).
     Trocar de pasta ou abrir e-mail cria entrada no Voltar/Avançar; digitar na pesquisa só substitui.
     Janelas de ação (Escrever, Atribuir, Pedir decisão, Extrair preço…) ficam fora de propósito.
     Nada aqui toca send-email/read-inbox/vínculo/soft-delete (área blindada). */
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const locInbox = () => { const l = window.VpRouter && window.VpRouter.parseLocation(); return l && l.route === 'inbox' ? l : null; };
  const emailDaUrl = () => { const l = locInbox(); if (!l) return null; if (UUID_RE.test(l.id || '')) return l.id; if (UUID_RE.test(l.tab || '')) return l.tab; return null; };
  const lerUrlInbox = () => {
    const l = locInbox();
    let q = '', pastaQuery = '';
    try { const u = new URLSearchParams(window.location.search); q = u.get('q') || ''; pastaQuery = u.get('pasta') || ''; } catch (_) { /* sem query */ }
    const pasta = (l && l.id && !UUID_RE.test(l.id)) ? l.id : (pastaQuery || 'inbox');
    return { pasta, q, email: emailDaUrl() };
  };
  const segmentosInbox = (pasta, email) => (email && pasta === 'inbox') ? [email, null] : (pasta && pasta !== 'inbox') ? [pasta, email || null] : [null, null];
  const urlInbox = (pasta, email, q) => {
    const [a, b] = segmentosInbox(pasta, email);
    const path = window.VpRouter.buildPath('inbox', a, b);
    return path + (q ? '?q=' + encodeURIComponent(q).replace(/%20/g, '+') : '');
  };
  const urlAtual = () => window.location.pathname + window.location.search + window.location.hash;
  const naRotaInbox = () => !!locInbox();
  const [folder, setFolderState] = React.useState(() => lerUrlInbox().pasta);
  const queryRef = React.useRef({ folder: 'inbox', busca: '', email: null });
  const [, setUrlTick] = React.useState(0);
  const irPara = (pasta, email, opts) => {
    setFolderState(pasta); setActiveId(email || null);
    queryRef.current = { ...queryRef.current, folder: pasta, email: email || null };
    if (!naRotaInbox()) { if (setSubsel) setSubsel(email || null); return; }
    const url = urlInbox(pasta, email, queryRef.current.busca);
    if (url !== urlAtual()) {
      try { if (opts && opts.replace) window.history.replaceState(window.history.state, '', url); else window.history.pushState(window.history.state, '', url); } catch (_) { /* segue só na tela */ }
    }
    if (setSubsel) setSubsel(segmentosInbox(pasta, email)[0]);
  };
  const abrirEmail = (id, opts) => irPara(queryRef.current.folder, id || null, opts);
  const setFolder = (pasta, opts) => irPara(pasta, null, opts);
  const [enviadosBase, setEnviados] = React.useState([]);
  const [carregandoEnviados, setCarregandoEnviados] = React.useState(false);
  const [limiteEnv, setLimiteEnv] = React.useState(50);               // fase 4B: "Carregar mais" nos Enviados
  /* Fase 4B (04/10): a pesquisa também olha o HISTÓRICO COMPLETO no banco (inbox-historico.jsx). As linhas achadas entram
     na lista junto das carregadas (sem duplicar); tudo mais (pastas, permissões, marcadores) trata como e-mail comum. */
  const [busca, setBusca] = React.useState(() => lerUrlInbox().q);
  queryRef.current = { folder, busca, email: activeId };
  React.useEffect(() => {
    if (!naRotaInbox()) return;
    const url = urlInbox(folder, emailDaUrl() || activeId, busca);
    if (url !== urlAtual()) { try { window.history.replaceState(window.history.state, '', url); } catch (_) { /* segue só na tela */ } }
    if (setSubsel) setSubsel(segmentosInbox(folder, emailDaUrl() || activeId)[0]);
  }, [busca]);
  React.useEffect(() => {
    const reaplicar = () => {   // o App trocou o caminho (navigate): devolve só o ?q= e tira o ?pasta= antigo
      if (!naRotaInbox()) return;
      const q = queryRef.current.busca;
      const url = window.location.pathname + (q ? '?q=' + encodeURIComponent(q).replace(/%20/g, '+') : '') + window.location.hash;
      if (url !== urlAtual()) { try { window.history.replaceState(window.history.state, '', url); } catch (_) { /* segue só na tela */ } }
    };
    const voltar = () => {      // Voltar/Avançar: pasta, e-mail e pesquisa vêm da URL
      if (!naRotaInbox()) return;
      const u = lerUrlInbox();
      setFolderState(u.pasta); setBusca(u.q);
      queryRef.current = { ...queryRef.current, folder: u.pasta, busca: u.q };
      if (!u.email) setActiveId(null);   // e-mail novo é aberto pelo efeito de idParaAbrir (acha no histórico se preciso)
      setUrlTick((n) => n + 1);
    };
    window.addEventListener('vp:navigate', reaplicar);
    window.addEventListener('popstate', voltar);
    return () => { window.removeEventListener('vp:navigate', reaplicar); window.removeEventListener('popstate', voltar); };
  }, []);
  const consulta = window.InboxBusca ? window.InboxBusca.parseConsulta(busca) : null;
  const buscando = !!(consulta && !window.InboxBusca.vazia(consulta));
  const hist = (window.useInboxHistorico || (() => ({ entrada: [], saida: [], carregando: false, truncado: false })))(consulta, buscando);
  const emails = React.useMemo(() => {
    const ids = new Set(emailsBase.map((e) => e.id));
    return hist.entrada.length ? [...emailsBase, ...hist.entrada.filter((e) => !ids.has(e.id))] : emailsBase;
  }, [emailsBase, hist.entrada]);
  const enviados = React.useMemo(() => {
    const ids = new Set(enviadosBase.map((e) => e.id));
    return hist.saida.length ? [...enviadosBase, ...hist.saida.filter((e) => !ids.has(e.id)).map((n) => ({ id: n.id, direcao: 'saida', dono_email: n.dono, atribuido_a: n.atribuido, para: n.to, assunto: n.subject, corpo_texto: n.preview, corpo_html: n.html, data_mensagem: n.date, numero_cotacao: n.numeroCotacao, vinculo_confianca: n.vinculoConfianca, referencia_tipo: n.referenciaTipo, anexos: n.anexos }))] : enviadosBase;
  }, [enviadosBase, hist.saida]);
  /* 04/10 — Inbox fase 1: DONO do e-mail + permissões (Administração › Alçadas › Inbox). Quem vê o quê vem de
     src/inbox-visibilidade.js (regras testadas): é meu → vejo; senão pelas alçadas ver_todos/equipe/departamento/áreas/triagem.
     Começa liberado para todos. `perm` = undefined enquanto carrega, null se falhou (aí mostra tudo: organização na
     tela, não isolamento — ver CLAUDE.md/#571). Não toca leitura/vínculo/envio. */
  const meta = (window.useInboxMeta || (() => ({ ia: {}, dono: {}, pronto: true })))(emails);
  const perm = (window.useInboxPermissoes || (() => null))();
  const verOk = (dono, atribuido) => !perm || !window.InboxVisibilidade || window.InboxVisibilidade.podeVer(dono, perm, atribuido);
  const pode = (c) => !perm || !!(perm.flags && perm.flags[c]);
  const podeExcluirDe = (dono) => !perm || (pode('excluir') && String(dono || '').toLowerCase() === perm.eu) || pode('excluir_de_outros');
  /* Normaliza as linhas de emails_projeto (saida) pro mesmo formato que
     read-inbox devolve — reusa a mesma lista/detalhe sem duplicar JSX.
     "Para" vira o indicador principal (não "De", que seria sempre a
     própria caixa suporte@vpsistema.com — inútil pra escanear a lista). */
  const enviadosNormalizados = React.useMemo(() => enviados.filter((e) => perm === undefined ? false : verOk(e.dono_email || null, e.atribuido_a || null)).map((e) => ({
    id: e.id,
    _pasta: 'sent',
    dono: e.dono_email || null,
    atribuido: e.atribuido_a || null,
    from: (e.para && e.para[0]) || '',
    fromName: 'Para: ' + ((e.para || []).join(', ') || '—'),
    subject: e.assunto || '(sem assunto)',
    date: e.data_mensagem,
    unread: false,
    preview: (e.corpo_texto || '').slice(0, 2000),
    html: e.corpo_html || null,
    numeroCotacao: e.numero_cotacao,
    vinculoConfianca: e.vinculo_confianca,
    referenciaTipo: e.referencia_tipo,
    anexos: (e.anexos || []).map((a) => ({ ...a, url: a.url || null })),
    to: e.para || [],
    cc: [],
  })), [enviados, perm]);
  /* 22/09 — lixeira: soft-delete só no site (excluido_em em emails_projeto),
     NUNCA mexe na caixa real via IMAP. Caixa de entrada vem de um fetch ao
     vivo (read-inbox), que não sabe de exclusões — por isso filtra aqui,
     contra a lista de ids já marcados como excluídos no banco. */
  const [excluidos, setExcluidos] = React.useState([]);
  const [exclVerificados, setExclVerificados] = React.useState(() => new Set());   // ids já conferidos (não pisca e-mail excluído)
  /* #1213 E.4: antes buscava os 500 primeiros excluídos de TODA a tabela (passando disso, os mais antigos voltavam a
     aparecer) e ignorava erro. Agora pergunta só pelos e-mails carregados na tela, em lotes de 100 ids. Em falha mantém a
     lista anterior e avisa no console (os excluídos nesta sessão continuam escondidos pelo estado local). */
  const chaveExcl = emails.map((e) => e.id).filter((id) => /^[0-9a-f-]{36}$/i.test(String(id))).sort().join(',');
  const marcarExclVerificados = (ids) => setExclVerificados((prev) => { const n = new Set(prev); ids.forEach((id) => n.add(id)); return n; });
  const carregarExcluidos = React.useCallback(() => {
    if (!chaveExcl) return;
    const ids = chaveExcl.split(',');
    const lotes = [];
    for (let i = 0; i < ids.length; i += 100) lotes.push(ids.slice(i, i + 100));
    Promise.all(lotes.map((lote) => window.__VP_SB.sb.from('emails_projeto').select('id').in('id', lote).not('excluido_em', 'is', null)))
      .then((resps) => {
        const falhou = resps.find((r) => r && r.error);
        if (falhou) { console.warn('[Inbox] não foi possível ler os e-mails excluídos', falhou.error); marcarExclVerificados(ids); return; }   // falha: mostra (não esconde e-mail)
        const achados = resps.flatMap((r) => (r.data || []).map((d) => d.id));
        setExcluidos((prev) => [...new Set([...prev, ...achados])]);
        marcarExclVerificados(ids);
      })
      .catch((e) => { console.warn('[Inbox] não foi possível ler os e-mails excluídos', e); marcarExclVerificados(ids); });
  }, [chaveExcl]);
  React.useEffect(() => { carregarExcluidos(); }, [carregarExcluidos]);
  const emailsVisiveis = React.useMemo(() => (perm === undefined || !meta.pronto) ? []
    : emails.filter((e) => !excluidos.includes(e.id) && (!/^[0-9a-f-]{36}$/i.test(String(e.id)) || exclVerificados.has(e.id)))
      // #1213 E.2: sem saber o responsável (falha de leitura) não dá para aplicar a regra de dono — mostra tudo com aviso, nunca esconde.
      .filter((e) => meta.erro || verOk(meta.dono[e.id] || null, (meta.atribuido || {})[e.id] || null)), [emails, excluidos, exclVerificados, meta, perm]);
  /* 04/10 — triagem silenciosa (estilo JEV, só regras; autorizada pelo usuário): a decisão (assunto/departamento/
     prioridade/confiança) é calculada no banco e só LIDA aqui (inbox-triagem.jsx). Esconde apenas e-mail automático
     com confiança suficiente (nunca apaga; "ver tudo" devolve) e destaca o que precisa de resposta. Sem classificação,
     a tela se comporta exatamente como antes. Não toca leitura/vínculo/envio/exclusão. */
  const iaMapa = meta.ia;
  /* Fase 2 (04/10): lido/estrela POR PESSOA, troca de responsável, aviso ao responder e-mail de outro, pop-up de vínculo. */
  const { estado, marcarLido, definirLido, alternarEstrela, arquivar, adiar } = (window.useInboxEstado || (() => ({ estado: {}, marcarLido() {}, definirLido() {}, alternarEstrela() {}, arquivar: async () => false, adiar: async () => false })))([...emails, ...enviados]);
  /* Fase 4A (04/10): marcadores (pessoal/equipe), arquivar e suspender POR PESSOA, spam compartilhado — ver inbox-organizar*.js */
  const mk = (window.useInboxMarcadores || (() => ({ marcadores: [], porEmail: {}, pronto: true, criar: async () => 'Marcadores indisponíveis.', apagar: async () => null, aplicar: async () => null })))([...emails, ...enviados]);
  const [modalMarcador, setModalMarcador] = React.useState(false);
  const [, setTick] = React.useState(0);
  React.useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 60000); return () => clearInterval(t); }, []);   // e-mail suspenso volta sozinho na hora marcada, com a tela aberta
  const naoLida = (m) => (window.InboxTriagem ? window.InboxTriagem.naoLidaPara(m.unread, estado[m.id]) : m.unread);
  const [atribuirAberto, setAtribuirAberto] = React.useState(false);
  const [avisoOutro, setAvisoOutro] = React.useState(null);        // { modo, responsavel }
  const [popupVinculo, setPopupVinculo] = React.useState(null);    // resultado de inboxBuscarSugestao
  const avisoConfirmado = React.useRef({});                         // e-mails de outra pessoa que já confirmei responder
  const numeroForcado = React.useRef(null);
  const vinculoDecidido = React.useRef(false);
  const [foco, setFoco] = React.useState(true);
  const politicaDe = (m) => (window.InboxTriagem ? window.InboxTriagem.politica(iaMapa[m.id], { vinculado: m.numeroCotacao != null }) : 'normal');
  const silenciosos = folder === 'inbox' ? emailsVisiveis.filter((m) => politicaDe(m) === 'silencioso') : [];
  const importantes = folder === 'inbox' ? emailsVisiveis.filter((m) => politicaDe(m) === 'precisa_de_voce').map((m) => ({ ...m, decisao: iaMapa[m.id] })) : [];
  /* Fase 2: responsável (dono ou atribuído), sugestão de cotação (JEV) e vínculo em 1 clique. */
  const donoDe = (m) => (m ? ((m.dono !== undefined ? m.dono : meta.dono[m.id]) || null) : null);
  const atribuidoDe = (m) => (m ? ((m.atribuido !== undefined ? m.atribuido : (meta.atribuido || {})[m.id]) || null) : null);
  /* Fase 3 (04/10) — fluxo de lista estilo Gmail: pasta → pesquisa (operadores) → ordem → seleção em massa.
     Pasta + pesquisa olham o que já está carregado na tela (Caixa de entrada + Enviados); histórico completo = fase 4. */
  const [prefs, atualizarPrefs] = (window.useInboxPrefs || (() => [{ densidade: 'padrao', painel: 'direita', ordem: 'padrao' }, () => {}]))();
  const [configAberta, setConfigAberta] = React.useState(false);
  const [ajudaAba, setAjudaAba] = React.useState(null);              // null | 'guia' | 'passo'
  const [novoInicial, setNovoInicial] = React.useState(null);        // { para, assunto } — ex.: feedback
  const [selecionados, setSelecionados] = React.useState(() => new Set());
  const eu = perm ? perm.eu : String((window.__VP_USER || {}).email || '').toLowerCase();
  const ehEnviado = (m) => !!m && m._pasta === 'sent';
  const respDe = (m) => (window.InboxTriagem ? window.InboxTriagem.responsavelDe(donoDe(m), atribuidoDe(m)) : null);
  const estrelaDe = (m) => !!(estado[m.id] && estado[m.id].estrela);
  const todasLinhas = [...emailsVisiveis, ...enviadosNormalizados];
  /* Fase 4C (04/10): CONVERSAS — uma linha por conversa (cabeçalho In-Reply-To; senão mesmo assunto + mesma ponta externa).
     Ações da barra (arquivar, suspender, spam, marcador, lida, excluir) agem na conversa toda; o e-mail aberto mostra as demais mensagens. */
  const usaConversas = prefs.conversas !== false;
  const conv = (window.useInboxConversas || (() => ({ porId: {} })))(todasLinhas, usaConversas);
  const conversaDe = (m) => (usaConversas && m ? conv.porId[m.id] : null) || null;
  const expandirConv = (ids) => { const out = new Set(); (ids || []).forEach((id) => { const c = usaConversas ? conv.porId[id] : null; (c ? c.ids : [id]).forEach((x) => out.add(x)); }); return [...out]; };
  const eMeu = (m) => !!respDe(m) && respDe(m) === eu;
  const semResp = (m) => !ehEnviado(m) && !donoDe(m) && !atribuidoDe(m);
  const O = window.InboxOrganizar;
  const spamDe = (m) => !!(meta.spam && meta.spam[m.id]);
  const marcadorPorId = Object.fromEntries((mk.marcadores || []).map((x) => [x.id, x]));
  const mkArvore = O ? O.arvoreMarcadores(mk.marcadores || []) : [];
  const capsOrg = { editar: pode('editar'), triagem: !perm || !!(perm.caps && perm.caps.triagem), ver_todos: !perm || !!(perm.caps && perm.caps.ver_todos) };
  /* quem aparece em cada pasta (arquivado/suspenso/spam/marcador) vem de inbox-organizar-calc.js — regra única e testada */
  const ctxPasta = { ehEnviado, estado: (m) => estado[m.id], spam: spamDe, eMeu, semResp, marcadores: (m) => mk.porEmail[m.id] || [], agora: new Date() };
  const pastaLinhas = (id) => {
    const base = id === 'inbox' ? (foco ? emailsVisiveis.filter((m) => politicaDe(m) !== 'silencioso') : emailsVisiveis) : todasLinhas;
    return O ? base.filter((m) => O.visivelNaPasta(m, id, ctxPasta)) : base;
  };
  const pastaEfetiva = buscando ? (consulta.em || 'all') : folder;           // pesquisar sem "em:" olha todas as mensagens, como no Gmail
  const listaAtual = pastaLinhas(pastaEfetiva);
  // nos Enviados o remetente é a nossa caixa e a outra ponta é o destinatário (`de:` e `para:` precisam refletir isso)
  const paraBusca = (m) => ({ ...m, ...(ehEnviado(m) ? { from: 'suporte@vpsistema.com', fromName: 'VerticalParts' } : {}), naoLida: naoLida(m), estrela: estrelaDe(m),
    marcadoresNomes: (mk.porEmail[m.id] || []).map((id) => marcadorPorId[id] && marcadorPorId[id].nome).filter(Boolean) });
  const listaFiltrada0 = buscando ? listaAtual.filter((m) => window.InboxBusca.aplicar(paraBusca(m), consulta)) : listaAtual;
  const listaOrdenada = window.InboxBusca
    ? window.InboxBusca.ordenar(listaFiltrada0, prefs.ordem, { naoLida, estrela: estrelaDe, importante: (m) => politicaDe(m) === 'precisa_de_voce' }) : listaFiltrada0;
  // uma linha por conversa: a primeira da ordem (a mais recente, ou a mais relevante pelo tipo de caixa) representa as demais
  const listaFiltrada = (() => {
    if (!usaConversas) return listaOrdenada;
    const vistos = new Set();
    return listaOrdenada.filter((m) => { const c = conv.porId[m.id]; if (!c) return true; if (vistos.has(c.chave)) return false; vistos.add(c.chave); return true; });
  })();
  const naoLidaConv = (m) => { const c = conversaDe(m); return c ? c.ids.some((id) => { const x = todasLinhas.find((y) => y.id === id); return x && naoLida(x); }) : naoLida(m); };
  const active = listaFiltrada.find((e) => e.id === activeId) || todasLinhas.find((e) => e.id === activeId);   // o e-mail aberto continua aberto mesmo que a pesquisa o esconda
  /* "Pedir decisão" (04/10): decisão ligada ao e-mail aberto na Central de Decisões. Também é o destino do "Ver documento" do cartão
     (subsel = id do e-mail): abre o e-mail; se ele não está nas listas carregadas, pesquisa o assunto no histórico e abre. */
  const [pedirDecisaoAberto, setPedirDecisaoAberto] = React.useState(false);
  const [precoVarejoAberto, setPrecoVarejoAberto] = React.useState(false);   // 20/10: resposta de fornecedor de COTAÇÃO DE VAREJO por e-mail → mapa do lote, com confirmação
  const [precoEmailAberto, setPrecoEmailAberto] = React.useState(false);   // "Extrair preço" (04/10): propõe preço/condições do e-mail do fornecedor; só grava após conferência
  const [tickDecisao, setTickDecisao] = React.useState(0);
  const decisoesDoEmail = (window.useDecisoesDoEmail || (() => []))(active ? active.id : null, tickDecisao);
  const idParaAbrir = emailDaUrl() || (typeof subsel === 'string' && UUID_RE.test(subsel) ? subsel : null);
  const buscouParaAbrir = React.useRef(null);
  React.useEffect(() => {
    if (!idParaAbrir || perm === undefined || loading) return;
    /* #1213 E.1: clicar numa linha já abre o e-mail (abrirEmail) e grava o id na URL — esse id volta como `subsel`.
       Sem esta saída, o clique caía aqui e trocava a pasta para "Todos os e-mails". Este efeito é só para o id que
       chega de fora (link direto, Voltar/Avançar, "Ver documento" da Central). */
    if (idParaAbrir === activeId) return;
    if (todasLinhas.some((m) => m.id === idParaAbrir)) {
      // só troca de pasta se a atual não mostra o e-mail
      irPara(listaFiltrada.some((m) => m.id === idParaAbrir) ? queryRef.current.folder : 'all', idParaAbrir, { replace: true }); return;
    }
    if (buscouParaAbrir.current === idParaAbrir) return;
    buscouParaAbrir.current = idParaAbrir;
    /* #1213 E.7: e-mail excluído da lista (soft-delete) não abre — avisa e limpa o id da URL (com subsel nulo o App
       preservaria o id antigo no endereço). */
    const largarLink = (msg) => {
      window.toast?.(msg, 'warning');
      irPara(queryRef.current.folder, null, { replace: true });
    };
    window.__VP_SB.sb.from('emails_projeto').select('assunto, excluido_em').eq('id', idParaAbrir).maybeSingle().then(({ data, error }) => {
      if (error) return largarLink('Não foi possível abrir este e-mail agora.');
      if (data && data.excluido_em) return largarLink('Este e-mail foi excluído da lista do site.');
      if (data && data.assunto) setBusca('assunto:"' + String(data.assunto).replace(/["]/g, ' ').trim() + '"');
      else largarLink('Não encontrei este e-mail (pode ter sido excluído).');
    });
  }, [idParaAbrir, todasLinhas.length, perm, loading, activeId]);
  const nomeDe = (email) => { const p = ((perm && perm.colaboradores) || []).find((x) => String(x.email).toLowerCase() === String(email || '').toLowerCase()); return (p && p.nome) || email; };
  const pontaAtiva = active ? (ehEnviado(active) ? (active.to || []).join(',') : active.from) : '';
  const sugAtiva = (window.useSugestaoVinculo || (() => null))(active, pontaAtiva);
  const [vinculandoSug, setVinculandoSug] = React.useState(false);
  const vincularA = async (numero) => {
    if (!active) return;
    if (!pode('editar')) { window.toast?.('Sem permissão para vincular (alçada Inbox › Editar).', 'warning'); return; }
    setVinculandoSug(true);
    try {
      const { error } = await window.__VP_SB.sb.from('emails_projeto').update({ numero_cotacao: numero, vinculo_confianca: 'certo' }).eq('id', active.id);
      if (error) throw error;
      window.toast?.(`Vinculado à Cotação Nº ${numero}.`, 'success');
      carregar(); carregarEnviados(); if (meta.recarregar) meta.recarregar();
    } catch (e) { window.toast?.('Erro ao vincular: ' + (e.message || e), 'error'); }
    finally { setVinculandoSug(false); }
  };

  /* 28/09 — pedido do usuário: campo de busca no Inbox (não existia nenhum,
     só filtro por pasta e por Nº Cotação pra vínculo manual). Filtro em
     memória sobre a lista já carregada (assunto/remetente/preview/nº
     cotação) — não é busca no histórico completo de emails_projeto, só na
     janela recente que read-inbox/Enviados já trazem. Limpa ao trocar de
     pasta pra não confundir "sem resultado" com "pasta vazia". */
  /* 04/10 (fase 3): `busca`, `consulta` e `listaFiltrada` agora vivem no fluxo de lista mais acima (operadores estilo Gmail,
     inbox-busca-calc.js). A seleção em massa zera quando a pasta ou a pesquisa muda. */
  React.useEffect(() => { setSelecionados(new Set()); }, [folder, busca]);

  const [respondendo, setRespondendo] = React.useState(false);
  const [modoCompose, setModoCompose] = React.useState('responder'); // 'responder' | 'responder-todos' | 'encaminhar'
  const [destinatarioEncaminhar, setDestinatarioEncaminhar] = React.useState('');
  const [ccResposta, setCcResposta] = React.useState('');
  const [respostaTexto, setRespostaTexto] = React.useState('');
  const [enviandoResposta, setEnviandoResposta] = React.useState(false);
  const [sugerindoIA, setSugerindoIA] = React.useState(false);
  const [vinculando, setVinculando] = React.useState(false);
  const [vincularInput, setVincularInput] = React.useState('');
  const [salvandoVinculo, setSalvandoVinculo] = React.useState(false);
  const [anexosResposta, setAnexosResposta] = React.useState([]);
  const [gatilhoAberto, setGatilhoAberto] = React.useState(null);
  const [marcandoGatilho, setMarcandoGatilho] = React.useState(false);
  const [novoEmailAberto, setNovoEmailAberto] = React.useState(false);

  /* #1213 E.5: só a leitura mais recente vale — uma resposta antiga do IMAP que chegue depois não sobrescreve a nova. */
  const leituraInbox = React.useRef(0);
  const carregar = React.useCallback(() => {
    const minha = ++leituraInbox.current;
    const atual = () => minha === leituraInbox.current;
    setLoading(true); setErro(null);
    window.__VP_SB.sb.functions.invoke('read-inbox', { body: { limit: 25 } }).then(({ data, error }) => {
      if (!atual()) return;
      if (error) { setErro(error.message || String(error)); setEmails([]); return; }
      if (data && data.error) { setErro(data.error); setEmails([]); return; }
      setEmails((data && data.messages) || []);
    }).catch((e) => { if (atual()) setErro(e.message || String(e)); }).finally(() => { if (atual()) setLoading(false); });
  }, []);
  React.useEffect(() => { carregar(); }, [carregar]);

  /* Realtime (28/09, área blindada — CLAUDE.md): o cron read-inbox-poll já
     grava resposta de fornecedor em emails_projeto (direcao='entrada') a
     cada 10 min mesmo sem ninguém com a tela aberta; sem isto, quem já
     estava com a Inbox aberta só via a resposta nova fechando e reabrindo a
     tela. NÃO troca a leitura por emails_projeto (isso sim mexeria na
     lógica de vínculo/matching) — só chama de novo o mesmíssimo `carregar`
     acima (a mesma chamada do refresh manual, via read-inbox/IMAP). `active`
     é só um id (linha ~1390), então a thread aberta e a resposta em
     digitação (`respondendo`/`respostaTexto`) não são afetadas por este
     refetch. */
  React.useEffect(() => {
    const sb = window.__VP_SB?.sb;
    if (!sb) return;
    /* #1213 E.5: o cron grava vários e-mails de uma vez (um INSERT por mensagem) — sem esperar, cada um disparava uma
       leitura IMAP inteira. Agora junta os avisos de 3 s numa leitura só. */
    let espera = null;
    const agendar = () => { clearTimeout(espera); espera = setTimeout(carregar, 3000); };
    const canal = sb.channel('emails-projeto-entrada')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'emails_projeto', filter: 'direcao=eq.entrada' }, agendar)
      .subscribe();
    return () => { clearTimeout(espera); sb.removeChannel(canal); };
  }, [carregar]);

  /* 11/09 — achado real do usuário: mandou o RFQ pra fornecedora, não
     apareceu em lugar nenhum ("não vi ela na inbox") — na verdade tinha
     sido enviado com sucesso (confirmado em emails_projeto), só que
     "Enviados" era um placeholder que nunca lia dado real. E-mail que a
     gente manda não passa pelo IMAP de entrada — vem direto de
     emails_projeto (direcao='saida'), gravado pelo próprio send-email. */
  /* 14/09 — achado real (auditoria do tour.md): anexos de "Enviados" nunca
     tinham link de download (badge sem href), mesmo com o arquivo salvo de
     verdade no Storage — só a Caixa de Entrada gerava link (via read-inbox,
     que assina com a chave de serviço do Supabase, não a chave anônima). O
     bucket emails-anexos nega SELECT pra anon (só authenticated/chave de
     serviço), então o navegador não consegue assinar sozinho: precisa da
     edge function sign-email-anexos, que faz exatamente o mesmo que
     read-inbox já fazia pros anexos recebidos. */
  const carregarEnviados = React.useCallback(() => {
    setCarregandoEnviados(true);
    window.__VP_SB.sb.from('emails_projeto').select('*').eq('direcao', 'saida').is('excluido_em', null)
      .order('data_mensagem', { ascending: false }).limit(limiteEnv)
      .then(async ({ data, error: errEnv }) => {
        // #1213 E.6: falha de leitura não pode virar "Nenhum e-mail enviado ainda" — mantém o que já estava na tela e avisa.
        if (errEnv) { console.warn('[Inbox] falha ao carregar Enviados', errEnv); window.toast?.('Não foi possível carregar os e-mails enviados agora. Use Atualizar para tentar de novo.', 'error'); return; }
        const rows = data || [];
        const paths = [...new Set(rows.flatMap((r) => (r.anexos || []).map((a) => a.path).filter(Boolean)))];
        if (!paths.length) { setEnviados(rows); return; }
        try {
          const { data: signed, error } = await window.__VP_SB.sb.functions.invoke('sign-email-anexos', { body: { paths } });
          const urls = (!error && signed && signed.urls) || {};
          setEnviados(rows.map((r) => ({
            ...r,
            anexos: (r.anexos || []).map((a) => ({ ...a, url: (a.path && urls[a.path]) || null })),
          })));
        } catch (e) {
          console.warn('[Inbox] falha ao assinar anexos de Enviados', e);
          setEnviados(rows);
        }
      }).finally(() => setCarregandoEnviados(false));
  }, [limiteEnv]);
  React.useEffect(() => { carregarEnviados(); }, [carregarEnviados]);
  React.useEffect(() => {
    setRespondendo(false); setModoCompose('responder'); setDestinatarioEncaminhar('');
    setRespostaTexto(''); setVinculando(false); setVincularInput(''); setAnexosResposta([]); setGatilhoAberto(null);
  }, [activeId]);

  /* Sugestão de gatilho (10/09) — não dispara sozinho: um e-mail chegando
     não prova que É a resposta do fornecedor (pode ser só "recebido,
     aguarde"). Só avisa quando existe um nó SLA_FORNECEDOR aberto pra
     essa cotação, e deixa o vendedor decidir clicando. */
  React.useEffect(() => {
    if (!active || active.numeroCotacao == null) { setGatilhoAberto(null); return; }
    let cancelado = false;
    window.__VP_SB.sb.from('gatilhos').select('id, alvo_id')
      .eq('numero_cotacao', active.numeroCotacao).eq('evento_key', 'SLA_FORNECEDOR').is('concluido_em', null).maybeSingle()
      .then(({ data }) => { if (!cancelado) setGatilhoAberto(data || null); });
    return () => { cancelado = true; };
  }, [active && active.id, active && active.numeroCotacao]);

  /* 22/09 — pedido do usuário: botão de lixeira, mas NUNCA exclui sem
     perguntar antes. Soft-delete (excluido_em) — o e-mail continua na
     caixa real (IMAP)/no banco, só some da lista do site. */
  const excluirEmail = async (ev, email) => {
    if (ev) ev.stopPropagation();
    if (!email) return;
    if (!podeExcluirDe(email.dono !== undefined ? email.dono : meta.dono[email.id])) {
      window.toast?.('Você não tem permissão para excluir este e-mail (só o dono, ou quem tem a alçada "Exclui e-mails de outras pessoas").', 'warning');
      return;
    }
    const assunto = email.subject || '(sem assunto)';
    const cv = conversaDe(email);
    if (!window.confirm(`Tem certeza que deseja excluir este e-mail?${cv && cv.total > 1 ? `\n\n(Só esta mensagem — a conversa tem ${cv.total}. Para a conversa toda, marque a linha e use Excluir na barra.)` : ''}\n\n"${assunto}"\n\nEle continua existindo na caixa de e-mail real — isso só remove da lista do site.`)) return;
    try {
      const user = window.__VP_USER || {};
      const { data: gravadas, error } = await window.__VP_SB.sb.from('emails_projeto')
        .update({ excluido_em: new Date().toISOString(), excluido_por: user.email || null })
        .eq('id', email.id).select('id');
      if (error) throw error;
      // #1213 E.3: update barrado (RLS) ou e-mail inexistente volta 0 linhas sem erro — não pode virar "excluído".
      if (!gravadas || !gravadas.length) throw new Error('o e-mail não foi encontrado ou você não tem permissão para alterá-lo.');
      if (ehEnviado(email)) setEnviados((prev) => prev.filter((e) => e.id !== email.id));
      else setExcluidos((prev) => [...prev, email.id]);
      if (activeId === email.id) abrirEmail(null);
      window.toast?.('E-mail excluído da lista.', 'success');
      if (window.VPLog) window.VPLog.registrar({
        modulo: 'Inbox de E-mail', acao: 'Excluiu e-mail da lista (soft-delete)',
        alvo: assunto, alvo_id: email.id,
      });
    } catch (e) {
      window.toast?.('Erro ao excluir: ' + e.message, 'error');
    }
  };

  const marcarComoRespostaFornecedor = async () => {
    if (!active || !gatilhoAberto) return;
    setMarcandoGatilho(true);
    try {
      await window.EventosFluxo.registrar({
        evento: 'FORNECEDOR_RESPONDEU', numeroCotacao: active.numeroCotacao, alvoId: gatilhoAberto.alvo_id || null,
      });
      window.toast?.('Marcado — gatilho "Aguardando resposta do Fornecedor" fechado.', 'success');
      setGatilhoAberto(null);
    } catch (e) {
      window.toast?.('Erro ao marcar gatilho: ' + (e.message || e), 'error');
    } finally {
      setMarcandoGatilho(false);
    }
  };

  const lerArquivoBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const anexarArquivos = async (fileList) => {
    const arquivos = Array.from(fileList || []);
    if (!arquivos.length) return;
    const totalAtual = anexosResposta.reduce((s, a) => s + a.size, 0);
    const totalNovo = arquivos.reduce((s, f) => s + f.size, 0);
    if (totalAtual + totalNovo > MAX_ANEXO_TOTAL) {
      window.toast?.(`Anexos somam mais de ${MAX_ANEXO_TOTAL / 1024 / 1024}MB — limite real do ambiente de envio (confirmado em teste). Remova algum antes de adicionar mais.`, 'warning');
      return;
    }
    const novos = await Promise.all(arquivos.map(async (f) => ({
      filename: f.name, contentType: f.type || 'application/octet-stream', size: f.size, base64: await lerArquivoBase64(f),
    })));
    setAnexosResposta((prev) => [...prev, ...novos]);
  };

  const verNaLinhaDoTempo = (e, numeroCotacao) => {
    e.stopPropagation();
    if (setSubsel) setSubsel(numeroCotacao);
    setRoute('linha-do-tempo');
  };

  /* 10/09 — "Responder"/"Vincular" eram botões desabilitados desde que o
     Inbox foi criado, só com título "em desenvolvimento". Pedido do
     usuário (com print do site em produção): precisa funcionar de
     verdade. Responder reusa a mesma send-email (mesma caixa suporte@
     vpsistema.com); se o e-mail original já estava vinculado a uma
     cotação, a resposta herda o vínculo automaticamente. */
  const NOSSO_EMAIL = 'suporte@vpsistema.com'; // caixa própria — nunca incluir como destinatário em "responder a todos"
  const enviarCompose = async () => {
    if (!active || !respostaTexto.trim()) return;
    if (modoCompose === 'encaminhar' && !destinatarioEncaminhar.trim()) {
      window.toast?.('Digite o e-mail de quem vai receber o encaminhamento.', 'warning');
      return;
    }
    setEnviandoResposta(true);
    try {
      const sb = window.__VP_SB.sb;
      let to, subject, text, html;
      if (modoCompose === 'encaminhar') {
        to = destinatarioEncaminhar.trim();
        subject = /^fwd:/i.test(active.subject || '') ? active.subject : `Fwd: ${active.subject || ''}`;
        text = `${respostaTexto}\n\n---------- Mensagem encaminhada ----------\nDe: ${active.fromName || active.from} <${active.from}>\nAssunto: ${active.subject}\n\n${active.preview || ''}`;
        /* 01/12/2026 (Gelson: "Confirmo"): o encaminhamento leva o HTML original (tabelas, formatação); sem HTML, segue só o texto. */
        if (active.html) html = inboxHtmlEncaminhado(respostaTexto, active);
      } else if (modoCompose === 'responder-todos') {
        const todos = [active.from, ...(active.to || []), ...(active.cc || [])]
          .map((e) => String(e).toLowerCase())
          .filter((e, i, arr) => e && e !== NOSSO_EMAIL && arr.indexOf(e) === i);
        to = todos.join(', ');
        subject = /^re:/i.test(active.subject || '') ? active.subject : `Re: ${active.subject || ''}`;
        text = respostaTexto;
      } else {
        to = active.from;
        subject = /^re:/i.test(active.subject || '') ? active.subject : `Re: ${active.subject || ''}`;
        text = respostaTexto;
      }
      const erroValidacao = validarEmails(to);
      if (erroValidacao) { window.toast?.(erroValidacao, 'warning'); setEnviandoResposta(false); return; }
      const ccRuim = window.EmailEnvioHelper ? window.EmailEnvioHelper.ccInvalidos(ccResposta) : [];
      if (ccRuim.length) { window.toast?.('Corrija o(s) e-mail(s) em cópia: ' + ccRuim.join(', '), 'warning'); setEnviandoResposta(false); return; }
      /* Fase 2 (JEV): sem Nº de cotação, sugere uma — o pop-up só aparece se há evidência (forte/perguntar). */
      if (active.numeroCotacao == null && numeroForcado.current == null && !vinculoDecidido.current && window.inboxBuscarSugestao) {
        const r = await window.inboxBuscarSugestao(modoCompose === 'encaminhar' ? to : active.from, subject);
        if (r.politica !== 'silencio') { setPopupVinculo(r); setEnviandoResposta(false); return; }
      }
      const numeroEfetivo = active.numeroCotacao ?? numeroForcado.current ?? undefined;
      /* 07/10 — resposta a e-mail de cotação a fornecedor herda a ligação (aparece também nas Tratativas) */
      const refForn = modoCompose !== 'encaminhar' ? await inboxRefCotacaoFornecedor(sb, active) : null;
      const { data, error } = await sb.functions.invoke('send-email', {
        body: {
          to, subject, text, html,
          cc: window.EmailEnvioHelper ? window.EmailEnvioHelper.normalizarLista(ccResposta) : undefined,
          numeroCotacao: numeroEfetivo,
          referenciaTipo: refForn ? 'tratativa_cotacao' : (numeroEfetivo != null ? 'resposta_inbox' : undefined),
          referenciaId: refForn ? refForn.id : undefined,
          attachments: anexosResposta.length ? anexosResposta.map((a) => ({ filename: a.filename, contentType: a.contentType, base64: a.base64 })) : undefined,
        },
      });
      if (error) { window.toast?.('Erro ao enviar: ' + await extrairErroFuncao(error), 'error'); return; }
      if (data && data.avisoPersistencia) window.toast?.(data.avisoPersistencia, 'warning');
      window.toast?.(modoCompose === 'encaminhar' ? 'E-mail encaminhado.' : 'Resposta enviada.', 'success');
      /* Fase 2: vínculo confirmado no pop-up vale também para o e-mail original; e quem era o responsável é avisado. */
      if (numeroForcado.current != null && !ehEnviado(active)) {
        sb.from('emails_projeto').update({ numero_cotacao: numeroForcado.current, vinculo_confianca: 'certo' }).eq('id', active.id).then(() => { if (meta.recarregar) meta.recarregar(); });
      }
      numeroForcado.current = null; vinculoDecidido.current = false;
      const respAnterior = window.InboxTriagem ? window.InboxTriagem.avisoOutroDono({ dono: donoDe(active), atribuido: atribuidoDe(active), eu: perm ? perm.eu : String((window.__VP_USER || {}).email || '').toLowerCase() }) : null;
      if (respAnterior && window.inboxNotificar) window.inboxNotificar(respAnterior, 'Responderam um e-mail seu', `${nomeDe(String((window.__VP_USER || {}).email || ''))} respondeu "${active.subject || '(sem assunto)'}".`);
      if (window.VPLog) window.VPLog.registrar({
        modulo: 'Inbox de E-mail',
        acao: modoCompose === 'encaminhar' ? 'Encaminhou e-mail' : modoCompose === 'responder-todos' ? 'Respondeu a todos' : 'Respondeu e-mail',
        alvo: subject, alvo_id: active.id,
        detalhe: { para: to, numeroCotacao: active.numeroCotacao ?? null },
      });
      setRespondendo(false); setRespostaTexto(''); setAnexosResposta([]); setDestinatarioEncaminhar('');
      carregar();
    } catch (e) {
      window.toast?.('Erro ao enviar: ' + await extrairErroFuncao(e), 'error');
    } finally {
      setEnviandoResposta(false);
    }
  };

  const abrirCompose = (modo) => {
    if (!pode('editar')) { window.toast?.('Sem permissão para responder ou encaminhar (alçada Inbox › Editar).', 'warning'); return; }
    /* Fase 2: e-mail de OUTRA pessoa (dono ou atribuído) → aviso antes de responder; o responsável é avisado depois do envio. */
    const outroResp = active && window.InboxTriagem ? window.InboxTriagem.avisoOutroDono({ dono: donoDe(active), atribuido: atribuidoDe(active), eu: perm ? perm.eu : String((window.__VP_USER || {}).email || '').toLowerCase() }) : null;
    if (outroResp && !avisoConfirmado.current[active.id]) { setAvisoOutro({ modo, responsavel: outroResp }); return; }
    setModoCompose(modo);
    setRespondendo(true);
    setVinculando(false);
    if (modo !== 'encaminhar') setDestinatarioEncaminhar('');
  };

  /* Sugestão de resposta por IA (10/09) — pedido do usuário, botão que já
     existia desabilitado. Manda o corpo real do e-mail (texto puro, sem
     tags HTML) pra suggest-email-reply e só preenche o campo — o
     vendedor sempre revisa/edita antes de enviar, nunca envia sozinho. */
  const sugerirResposta = async () => {
    if (!active) return;
    if (!pode('editar')) { window.toast?.('Sem permissão para responder (alçada Inbox › Editar).', 'warning'); return; }
    const outroResp = window.InboxTriagem ? window.InboxTriagem.avisoOutroDono({ dono: donoDe(active), atribuido: atribuidoDe(active), eu: perm ? perm.eu : String((window.__VP_USER || {}).email || '').toLowerCase() }) : null;
    if (outroResp && !avisoConfirmado.current[active.id]) { setAvisoOutro({ modo: 'responder', responsavel: outroResp }); return; }
    setSugerindoIA(true);
    try {
      const sb = window.__VP_SB.sb;
      const bodyText = active.preview || (active.html || '').replace(/<[^>]+>/g, ' ');
      const { data, error } = await sb.functions.invoke('suggest-email-reply', {
        body: { subject: active.subject, fromName: active.fromName, from: active.from, bodyText, numeroCotacao: active.numeroCotacao ?? undefined },
      });
      if (error) throw error;
      if (data && data.error) throw new Error(data.error);
      setModoCompose((m) => (m === 'encaminhar' ? m : 'responder'));
      setRespondendo(true);
      setRespostaTexto(data.sugestao || '');
      window.toast?.('Sugestão gerada — revise antes de enviar.', 'success');
    } catch (e) {
      window.toast?.('Erro ao sugerir resposta: ' + (e.message || e), 'error');
    } finally {
      setSugerindoIA(false);
    }
  };

  /* Vínculo manual — cobre o caso do vínculo automático (Message-ID ou
     regex no assunto) não ter achado nada, ou ter achado errado. Marca
     como 'certo' porque é confirmação humana, mais confiável que
     qualquer heurística automática. */
  const salvarVinculo = async () => {
    if (!active) return;
    if (!pode('editar')) { window.toast?.('Sem permissão para vincular (alçada Inbox › Editar).', 'warning'); return; }
    const numero = parseInt(String(vincularInput).replace(/\D/g, ''), 10);
    if (!numero) { window.toast?.('Digite um Nº Cotação válido (ex.: 950).', 'warning'); return; }
    setSalvandoVinculo(true);
    try {
      const sb = window.__VP_SB.sb;
      const { data: existe } = await sb.from('formularios_elevador').select('numero_cotacao').eq('numero_cotacao', numero).maybeSingle();
      if (!existe) { window.toast?.(`Não existe Cotação Nº ${numero} no sistema.`, 'error'); return; }
      const { error } = await sb.from('emails_projeto').update({ numero_cotacao: numero, vinculo_confianca: 'certo' }).eq('id', active.id);
      if (error) throw error;
      window.toast?.(`Vinculado à Cotação Nº ${numero}.`, 'success');
      setVinculando(false); setVincularInput('');
      carregar();
    } catch (e) {
      window.toast?.('Erro ao vincular: ' + (e.message || e), 'error');
    } finally {
      setSalvandoVinculo(false);
    }
  };

  /* ---- Fase 3: ações do layout Gmail (todas funcionam com o backend de hoje) ---- */
  const abrirEscrever = () => {
    if (!pode('criar')) { window.toast?.('Sem permissão para escrever e-mails (alçada Inbox › Criar).', 'warning'); return; }
    setNovoInicial(null); setNovoEmailAberto(true);
  };
  const abrirAjuda = (aba) => {
    if (aba === 'feedback') {      // feedback vira um e-mail para a caixa de suporte (mesmo fluxo de envio, fica no histórico)
      if (!pode('criar')) { window.toast?.('Sem permissão para escrever e-mails (alçada Inbox › Criar).', 'warning'); return; }
      setNovoInicial({ para: 'suporte@vpsistema.com', assunto: '[Feedback Inbox] ' }); setNovoEmailAberto(true); return;
    }
    setAjudaAba(aba);
  };
  const alternarSel = (id) => setSelecionados((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const alternarTodas = () => setSelecionados(listaFiltrada.length > 0 && listaFiltrada.every((m) => selecionados.has(m.id)) ? new Set() : new Set(listaFiltrada.map((m) => m.id)));
  const marcarSelecionados = (lido) => {
    if (!pode('editar')) { window.toast?.('Sem permissão (alçada Inbox › Editar).', 'warning'); return; }
    const n = selecionados.size;
    expandirConv([...selecionados]).forEach((id) => definirLido(id, lido));
    setSelecionados(new Set());
    window.toast?.(`${n} e-mail(s) marcado(s) como ${lido ? 'lido(s)' : 'não lido(s)'} para você.`, 'success');
  };
  const excluirSelecionados = async () => {
    const idsConv = new Set(expandirConv([...selecionados]));
    const linhas = todasLinhas.filter((m) => idsConv.has(m.id));
    const permitidas = linhas.filter((m) => podeExcluirDe(donoDe(m)));
    if (!permitidas.length) { window.toast?.('Você não tem permissão para excluir os e-mails selecionados (só o dono, ou quem tem a alçada “Exclui e-mails de outras pessoas”).', 'warning'); return; }
    const pulados = linhas.length - permitidas.length;
    if (!window.confirm(`Excluir ${permitidas.length} e-mail(s) da lista?\n\nEles continuam na caixa de e-mail real — isso só remove da lista do site.${pulados ? `\n\n${pulados} selecionado(s) de outra pessoa será(ão) mantido(s).` : ''}`)) return;
    try {
      const ids = permitidas.map((m) => m.id);
      const { data, error } = await window.__VP_SB.sb.from('emails_projeto')
        .update({ excluido_em: new Date().toISOString(), excluido_por: (window.__VP_USER || {}).email || null }).in('id', ids).select('id');
      if (error) throw error;
      const feitos = new Set((data || []).map((r) => r.id));
      if (!feitos.size) throw new Error('nenhum e-mail foi alterado (não encontrados ou sem permissão).');
      setEnviados((prev) => prev.filter((e) => !feitos.has(e.id)));
      setExcluidos((prev) => [...prev, ...feitos]);
      if (activeId && feitos.has(activeId)) abrirEmail(null);
      setSelecionados(new Set());
      if (window.VPLog) window.VPLog.registrar({ modulo: 'Inbox de E-mail', acao: 'Excluiu e-mails da lista (soft-delete, em massa)', alvo: `${feitos.size} e-mail(s)` });
      window.toast?.(`${feitos.size} e-mail(s) excluído(s) da lista.${feitos.size < ids.length ? ` ${ids.length - feitos.size} não puderam ser excluídos.` : ''}`, feitos.size < ids.length ? 'warning' : 'success');
    } catch (e) { window.toast?.('Erro ao excluir: ' + (e.message || e), 'error'); }
  };

  /* ---- Fase 4A: Arquivar, Spam, Suspender e Marcadores. Agem nos e-mails MARCADOS ou, se nada estiver marcado, no e-mail ABERTO. ---- */
  const alvosIds = expandirConv(selecionados.size ? [...selecionados] : (active ? [active.id] : []));
  const alvosLinhas = alvosIds.map((id) => todasLinhas.find((m) => m.id === id)).filter(Boolean);
  const todosArquivados = alvosLinhas.length > 0 && alvosLinhas.every((m) => estado[m.id] && estado[m.id].arquivado);
  const concluirAcao = (msg) => { setSelecionados(new Set()); if (msg) window.toast?.(msg, 'success'); };
  const semPermissaoEditar = () => { window.toast?.('Sem permissão (alçada Inbox › Editar).', 'warning'); };
  const arquivarAlvos = async () => {
    if (!pode('editar')) return semPermissaoEditar();
    const desfazer = todosArquivados;
    if (await arquivar(alvosIds, !desfazer)) {
      if (!desfazer && activeId && alvosIds.includes(activeId)) abrirEmail(null);
      concluirAcao(`${alvosIds.length} e-mail(s) ${desfazer ? 'de volta à Caixa de entrada' : 'arquivado(s) — continuam em “Todos os e-mails”'}.`);
    }
  };
  const spamAlvos = async (marcar) => {
    if (!pode('editar')) return semPermissaoEditar();
    let ids = alvosIds;
    if (marcar) {
      const veredito = alvosLinhas.map((m) => ({ m, r: O.podeMarcarSpam(m, ehEnviado(m)) }));
      ids = veredito.filter((x) => x.r.ok).map((x) => x.m.id);
      const barrados = veredito.filter((x) => !x.r.ok);
      if (!ids.length) { window.toast?.(`Não dá para marcar como spam: ${barrados[0] ? barrados[0].r.motivo : 'nada selecionado'}.`, 'warning'); return; }
      if (barrados.length) window.toast?.(`${barrados.length} e-mail(s) ficaram de fora do spam (ligados a cotação/documento ou enviados por nós).`, 'info');
    }
    try {
      const n = await window.inboxMarcarSpam(ids, marcar);
      if (meta.recarregar) meta.recarregar();
      if (activeId && ids.includes(activeId)) abrirEmail(null);
      concluirAcao(marcar ? `${n} e-mail(s) marcado(s) como spam (aparece em “Spam”, para todos).` : `${n} e-mail(s) tirado(s) do spam.`);
    } catch (e) { window.toast?.('Erro: ' + (e.message || e), 'error'); }
  };
  const adiarAlvos = async (quando) => {
    if (!pode('editar')) return semPermissaoEditar();
    if (await adiar(alvosIds, quando)) {
      if (quando && activeId && alvosIds.includes(activeId)) abrirEmail(null);
      concluirAcao(quando ? `${alvosIds.length} e-mail(s) suspenso(s) até ${new Date(quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.` : 'Adiamento cancelado — de volta à Caixa de entrada.');
    }
  };
  const estadoMarcador = (id) => {
    if (!alvosIds.length) return 'nenhum';
    const n = alvosIds.filter((e) => (mk.porEmail[e] || []).includes(id)).length;
    return n === 0 ? 'nenhum' : n === alvosIds.length ? 'todos' : 'alguns';
  };
  const aplicarMarcador = async (mc, st) => {
    if (!O.podeAplicarMarcador(mc, eu, capsOrg)) { window.toast?.('Você não pode usar este marcador.', 'warning'); return; }
    const err = await mk.aplicar(alvosIds, mc.id, st !== 'todos');
    if (err) window.toast?.(err, 'error');
  };
  const moverPara = async (mc) => {
    if (!O.podeAplicarMarcador(mc, eu, capsOrg)) { window.toast?.('Você não pode usar este marcador.', 'warning'); return; }
    const err = await mk.aplicar(alvosIds, mc.id, true);
    if (err) { window.toast?.(err, 'error'); return; }
    await arquivar(alvosIds, true);
    if (activeId && alvosIds.includes(activeId)) abrirEmail(null);
    concluirAcao(`${alvosIds.length} e-mail(s) movido(s) para “${mc.nome}”.`);
  };
  const apagarMarcador = async (mc) => {
    if (!window.confirm(`Apagar o marcador “${mc.nome}”?\n\nOs e-mails não são apagados — só perdem este marcador.`)) return;
    const err = await mk.apagar(mc.id);
    if (err) { window.toast?.(err, 'error'); return; }
    if (folder === 'm:' + mc.id) setFolder('inbox', { replace: true });
    window.toast?.('Marcador apagado.', 'success');
  };
  const contaPasta = (pasta, soNaoLidas) => (O ? todasLinhas.filter((m) => O.visivelNaPasta(m, pasta, ctxPasta) && (!soNaoLidas || naoLida(m))).length : 0);

  const mostrarTriagem = !perm || !!(perm.caps && (perm.caps.triagem || perm.caps.ver_todos));
  const folders = [
    { id: "inbox", label: "Caixa de entrada", icon: "mail", count: contaPasta('inbox', true) },
    { id: "starred", label: "Com estrela", icon: "star" },
    { id: "adiados", label: "Adiados", icon: "clock", count: contaPasta('adiados', false) },
    { id: "mine", label: "Atribuídos a mim", icon: "users", count: contaPasta('mine', true) },
    ...(mostrarTriagem ? [{ id: "triagem", label: "Sem responsável", icon: "inbox", count: contaPasta('triagem', true) }] : []),
    { id: "sent", label: "Enviados", icon: "send" },
    { id: "all", label: "Todos os e-mails", icon: "layers" },
    { id: "spam", label: "Spam", icon: "warning", count: contaPasta('spam', true) },
  ];
  /* Pasta vinda do link que não existe para esta pessoa (marcador apagado ou que ela não vê, "Sem responsável" sem a
     alçada de triagem, nome inventado): avisa e volta à Caixa de entrada. Espera alçadas e marcadores carregarem. */
  const pastaValida = folders.some((f) => f.id === folder)
    || (String(folder).startsWith('m:') && (mk.marcadores || []).some((x) => 'm:' + x.id === folder));
  const podeConferirPasta = perm !== undefined && mk.pronto !== false;   // perm undefined = carregando; null = falhou (mostra tudo)
  React.useEffect(() => {
    if (!podeConferirPasta || pastaValida) return;
    window.toast?.('Esta pasta não está disponível para você (marcador apagado ou sem permissão) — mostrando a Caixa de entrada.', 'warning');
    setFolder('inbox', { replace: true });
  }, [podeConferirPasta, pastaValida, folder]);

  if (perm && !pode('ver')) {
    return (
      <div className="page fade-in">
        <div className="page-head"><div className="page-head__l"><h1 className="page-head__title">Inbox</h1>
          <p className="page-head__sub">Você não tem acesso ao Inbox. Peça ao administrador a alçada Inbox › Ver (Administração › Alçadas).</p></div></div>
      </div>
    );
  }

  return (
    <div className="page fade-in" style={{ paddingBottom: 0, paddingRight: 24, paddingLeft: 24 }}>
      <div className="ig-topo">
        <Button variant="ghost" size="sm" icon="chevLeft" onClick={() => setRoute("dashboard")}>Voltar</Button>
        <span className="ig-topo__titulo">Inbox</span>
        {window.InboxBarraBusca && <window.InboxBarraBusca valor={busca} onChange={setBusca} onDicas={() => abrirAjuda('guia')}/>}
        <div className="ig-topo__fim">
          {erro ? <Badge variant="danger" dot>Erro na conexão</Badge> : <Badge variant="success" dot>Conectado</Badge>}
          <button className="ig-iconbtn ig-iconbtn--grande" title="Configurações rápidas" onClick={() => setConfigAberta((a) => !a)}><Icon.settings size={16}/></button>
        </div>
      </div>
      <div className="small muted" style={{ margin: '-4px 0 8px' }}>
        {erro ? `Falha ao conectar: ${erro}` : 'Caixa suporte@vpsistema.com — compartilhada por Comercial, Compras e Importação.'}
      </div>
      {novoEmailAberto && <EmailNovoModal inicial={novoInicial} onClose={() => { setNovoEmailAberto(false); setNovoInicial(null); }} onEnviado={() => { carregar(); carregarEnviados(); }}/>}
      {avisoOutro && window.InboxAvisoOutroDono && (
        <window.InboxAvisoOutroDono responsavel={avisoOutro.responsavel} nomeDe={nomeDe} onCancelar={() => setAvisoOutro(null)}
          onConfirmar={() => { if (active) avisoConfirmado.current[active.id] = true; const m = avisoOutro.modo; setAvisoOutro(null); abrirCompose(m); }}/>
      )}
      {popupVinculo && window.InboxPopupVinculoEnvio && (
        <window.InboxPopupVinculoEnvio r={popupVinculo} onCancelar={() => setPopupVinculo(null)}
          onSemVinculo={() => { vinculoDecidido.current = true; setPopupVinculo(null); enviarCompose(); }}
          onEscolher={(n) => { numeroForcado.current = n; vinculoDecidido.current = true; setPopupVinculo(null); enviarCompose(); }}/>
      )}
      {modalMarcador && window.InboxModalMarcador && (
        <window.InboxModalMarcador marcadores={mk.marcadores} caps={capsOrg} onCriar={mk.criar} onClose={() => setModalMarcador(false)}/>
      )}
      {precoVarejoAberto && active && window.InboxModalPrecoVarejo && (
        <window.InboxModalPrecoVarejo email={active} eu={eu} onClose={() => setPrecoVarejoAberto(false)} onRegistrado={() => setPrecoVarejoAberto(false)}/>
      )}
      {precoEmailAberto && active && window.InboxModalPrecoEmail && (
        <window.InboxModalPrecoEmail email={active} eu={eu} onClose={() => setPrecoEmailAberto(false)} onRegistrado={() => { setPrecoEmailAberto(false); }}/>
      )}
      {pedirDecisaoAberto && active && window.InboxModalPedirDecisao && (
        <window.InboxModalPedirDecisao email={active} responsavel={respDe(active)} colaboradores={(perm && perm.colaboradores) || []} eu={eu}
          onClose={() => setPedirDecisaoAberto(false)} onCriada={() => setTickDecisao((t) => t + 1)}/>
      )}
      {atribuirAberto && active && window.InboxModalAtribuir && (
        <window.InboxModalAtribuir email={active} dono={donoDe(active)} atribuido={atribuidoDe(active)} decisao={iaMapa[active.id]} ctx={perm}
          onClose={() => setAtribuirAberto(false)} onSalvo={() => { setAtribuirAberto(false); if (meta.recarregar) meta.recarregar(); carregarEnviados(); }}/>
      )}

      <div className={"inbox inbox--gmail inbox--den-" + prefs.densidade}>
        <div className="inbox__folders">
          <button className="ig-escrever" disabled={!pode('criar')} onClick={abrirEscrever} title={pode('criar') ? 'Escrever um e-mail novo' : 'Sem permissão (alçada Inbox › Criar)'}>
            <Icon.edit size={18}/> Escrever
          </button>
          {folders.map((f) => {
            const I = Icon[f.icon] || Icon.mail;
            return (
              <div key={f.id} className={"inbox__folder " + (folder === f.id && !buscando ? "is-active" : "")} onClick={() => { abrirEmail(null, { replace: true }); setBusca(''); setFolder(f.id); }}>
                <I size={14}/>
                <span>{f.label}</span>
                {f.count ? <span className="count">{f.count}</span> : null}
              </div>
            );
          })}
          {window.InboxSecaoMarcadores && O && (
            <window.InboxSecaoMarcadores arvore={mkArvore} pasta={folder}
              onAbrir={(id) => { abrirEmail(null, { replace: true }); setBusca(''); setFolder(id); }} onNovo={() => setModalMarcador(true)}
              contagem={(id) => todasLinhas.filter((m) => (mk.porEmail[m.id] || []).includes(id) && naoLida(m) && !spamDe(m)).length}
              podeGerir={(m) => O.podeGerirMarcador(m, eu, capsOrg)} onApagar={apagarMarcador}/>
          )}
        </div>

        <div className={"inbox__main inbox__main--" + prefs.painel}>
          {(prefs.painel !== 'sem' || !active) && (
        <div className="inbox__list">
          <div className="inbox__list-toolbar">
            {window.InboxToolbarLista && (
              <window.InboxToolbarLista total={listaFiltrada.length} selecionadas={selecionados.size}
                alvos={alvosIds.length} rotuloAlvo={selecionados.size ? undefined : 'E-mail aberto:'}
                extras={O && window.InboxMenuSuspender ? (
                  <>
                    {pastaEfetiva === 'spam'
                      ? <Button variant="ghost" size="sm" disabled={!pode('editar')} onClick={() => spamAlvos(false)}>Não é spam</Button>
                      : (<>
                          <Button variant="ghost" size="sm" disabled={!pode('editar')} onClick={arquivarAlvos}>{todosArquivados ? 'Mover para a Caixa de entrada' : 'Arquivar'}</Button>
                          <Button variant="ghost" size="sm" disabled={!pode('editar')} onClick={() => spamAlvos(true)}>Denunciar spam</Button>
                        </>)}
                    {pastaEfetiva === 'adiados'
                      ? <Button variant="ghost" size="sm" disabled={!pode('editar')} onClick={() => adiarAlvos(null)}>Cancelar adiamento</Button>
                      : <window.InboxMenuSuspender desabilitado={!pode('editar')} onEscolher={adiarAlvos}/>}
                    <window.InboxMenuMarcadores rotulo="Mover para" icone="arrowRight" marcadores={mk.marcadores} estadoDe={estadoMarcador}
                      onEscolher={(mc) => moverPara(mc)} onNovo={() => setModalMarcador(true)} desabilitado={!pode('editar')}/>
                    <window.InboxMenuMarcadores rotulo="Marcadores" icone="layers" marcadores={mk.marcadores} estadoDe={estadoMarcador}
                      onEscolher={aplicarMarcador} onNovo={() => setModalMarcador(true)} desabilitado={!pode('editar')}/>
                  </>) : null}
                todasMarcadas={listaFiltrada.length > 0 && listaFiltrada.every((m) => selecionados.has(m.id))}
                onToggleTodas={alternarTodas} onLida={() => marcarSelecionados(true)} onNaoLida={() => marcarSelecionados(false)}
                onExcluir={excluirSelecionados} onAtualizar={() => { carregar(); carregarEnviados(); }} carregando={loading} podeEditar={pode('editar')}/>
            )}
            <div className="inbox__list-head">
              <span>{buscando ? 'Resultados da pesquisa' : (folders.find((f) => f.id === folder)?.label || folder)}</span>
              <span className="mono">{listaFiltrada.length}</span>
            </div>
          </div>
          {meta.erro && (
            <div className="small" style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', background: 'var(--vp-warning-tint, rgba(245,158,11,.10))' }}>
              Não foi possível conferir o responsável dos e-mails — mostrando todos. <a href="#" onClick={(ev) => { ev.preventDefault(); if (meta.recarregar) meta.recarregar(); }}>Tentar de novo</a>
            </div>
          )}
          {folder === "inbox" && !buscando && window.InboxFaixaImportante && (
            <window.InboxFaixaImportante itens={importantes} ocultos={silenciosos.length} foco={foco} onToggleFoco={() => setFoco((f) => !f)} onAbrir={abrirEmail}/>
          )}
          {folder === "inbox" && !buscando && perm !== undefined && <InboxRespostasFormulario onAbrir={verNaLinhaDoTempo} verOk={verOk} liberado={perm === null ? 'sem' : perm.eu + ':' + (perm.flags && perm.flags.ver_todos)}/>}
          {folder === "inbox" && !buscando && !loading && emails.length === 0 && (
            <div style={{ textAlign:'center', padding:'48px 24px', color:'var(--fg3)', fontSize:13, lineHeight:1.6 }}>
              <div style={{ fontWeight:600, color:'var(--fg2)', marginBottom:4 }}>{erro ? 'Não foi possível carregar' : 'Nenhuma mensagem'}</div>
              {erro || 'A caixa está vazia.'}
            </div>
          )}
          {pastaEfetiva === "sent" && !buscando && !carregandoEnviados && enviadosNormalizados.length === 0 && (
            <div style={{ textAlign:'center', padding:'48px 24px', color:'var(--fg3)', fontSize:13, lineHeight:1.6 }}>
              <div style={{ fontWeight:600, color:'var(--fg2)', marginBottom:4 }}>Nenhum e-mail enviado ainda</div>
              Aparece aqui assim que você mandar um pelo Responder, Escrever ou Cotação a Fornecedor.
            </div>
          )}
          {buscando && (hist.carregando || hist.entrada.length > 0 || hist.saida.length > 0) && (
            <div className="small muted" style={{ padding:'6px 16px', borderBottom:'1px solid var(--border)' }}>
              {hist.carregando ? 'Pesquisando em todo o histórico…'
                : `Pesquisa no histórico completo: ${hist.entrada.length + hist.saida.length} resultado(s)${hist.truncado ? ' (mostrando os 100 mais recentes — refine a pesquisa)' : ''}.`}
            </div>
          )}
          {listaFiltrada.length === 0 && (buscando || (folder !== 'inbox' && folder !== 'sent')) && (
            <div style={{ textAlign:'center', padding:'40px 24px', color:'var(--fg3)', fontSize:13, lineHeight:1.6 }}>
              {buscando ? <>Nenhum resultado para “{busca}”. <a href="#" onClick={(ev) => { ev.preventDefault(); setBusca(''); }}>Limpar pesquisa</a></>
                : folder === 'starred' ? 'Nenhum e-mail com estrela. Clique na ☆ de uma mensagem para marcá-la (só você vê).'
                : folder === 'mine' ? 'Nenhum e-mail atribuído a você.'
                : folder === 'triagem' ? 'Nenhum e-mail sem responsável. Tudo tem dono.'
                : folder === 'adiados' ? 'Nada suspenso. Use “Suspender” para um e-mail voltar à Caixa de entrada na hora que você escolher.'
                : folder === 'spam' ? 'Nenhum spam. E-mails ligados a cotação ou documento nunca vão para cá.'
                : String(folder).startsWith('m:') ? 'Nenhum e-mail com este marcador. Selecione e-mails e use “Marcadores”.' : 'Nenhuma mensagem.'}
            </div>
          )}
          {listaFiltrada.map((m) => {
            const sent = ehEnviado(m);
            const sel = selecionados.has(m.id);
            const est = estrelaDe(m);
            return (
              <div key={m.id} className={"inbox__item inbox__row " + (naoLidaConv(m) ? "unread " : "") + (activeId === m.id ? "is-active " : "") + (sel ? "is-sel" : "")}
                onClick={() => { abrirEmail(m.id); marcarLido(m.id); }}>
                <label className="ig-check" onClick={(ev) => ev.stopPropagation()}><input type="checkbox" checked={sel} onChange={() => alternarSel(m.id)}/></label>
                <span className={"ig-estrela" + (est ? " on" : "")} title={est ? 'Tirar a estrela' : 'Marcar com estrela (só para você)'}
                  onClick={(ev) => { ev.stopPropagation(); alternarEstrela(m.id, est); }}>{est ? '★' : '☆'}</span>
                <span className="ig-quem">{m.fromName || m.from}{conversaDe(m) && conversaDe(m).total > 1 ? <span className="io-conv-n" title="Mensagens nesta conversa">{conversaDe(m).total}</span> : null}</span>
                <span className="ig-texto"><b className="subj">{m.subject}</b>{m.preview ? <span> — {String(m.preview).replace(/\s+/g, ' ').slice(0, 160)}</span> : null}
                  {m.anexos && m.anexos.length > 0 ? <Icon.paperclip size={11} style={{ marginLeft: 6, verticalAlign: 'middle', opacity: .6 }}/> : null}</span>
                <span className="ig-chips">
                  {window.InboxChipsMarcadores && <window.InboxChipsMarcadores ids={mk.porEmail[m.id]} porId={marcadorPorId}/>}
                  {!sent && window.InboxChip && iaMapa[m.id] && <window.InboxChip decisao={iaMapa[m.id]}/>}
                  {m.numeroCotacao != null && (
                    <Badge variant={m.vinculoConfianca === 'certo' ? 'success' : 'warning'} onClick={(ev) => verNaLinhaDoTempo(ev, m.numeroCotacao)} style={{ cursor: 'pointer' }}>
                      <Icon.link2 size={10}/> Cotação Nº {m.numeroCotacao}{m.vinculoConfianca === 'provavel' ? ' (provável)' : ''}
                    </Badge>
                  )}
                  {INBOX_REFERENCIA_TIPO_LABEL[m.referenciaTipo] && <Badge variant="outline">{INBOX_REFERENCIA_TIPO_LABEL[m.referenciaTipo]}</Badge>}
                </span>
                <span className="ig-quando">{window.igQuando ? window.igQuando(m.date) : ''}</span>
                <span className="ig-lixo"><Button variant="ghost" size="sm" icon="trash" title="Excluir" onClick={(ev) => excluirEmail(ev, m)}/></span>
              </div>
            );
          })}
          {pastaEfetiva === 'sent' && !buscando && !carregandoEnviados && enviadosBase.length >= limiteEnv && (
            <div style={{ textAlign:'center', padding:'12px' }}>
              <Button variant="outline" size="sm" onClick={() => setLimiteEnv((n) => n + 50)}>Carregar mais enviados</Button>
            </div>
          )}
        </div>
          )}

          {(prefs.painel !== 'sem' || active) && (
        <div className="inbox__msg">
          {prefs.painel === 'sem' && active && (
            <div className="ig-voltar"><Button variant="ghost" size="sm" icon="chevLeft" onClick={() => abrirEmail(null)}>Voltar à lista</Button></div>
          )}
          {active ? (
            <>
              <div className="inbox__msg-head">
                <h3 className="inbox__msg-subj">{active.subject}</h3>
                {active.numeroCotacao != null && (
                  <Badge variant={active.vinculoConfianca === 'certo' ? 'success' : 'warning'} onClick={(ev) => verNaLinhaDoTempo(ev, active.numeroCotacao)} style={{ cursor: 'pointer', marginTop: 6 }}>
                    <Icon.link2 size={10}/> Ver na Linha do Tempo — Cotação Nº {active.numeroCotacao}{active.vinculoConfianca === 'provavel' ? ' (vínculo provável)' : ''}
                  </Badge>
                )}
                {INBOX_REFERENCIA_TIPO_LABEL[active.referenciaTipo] && (
                  <Badge variant="outline" style={{ marginTop: 6, marginLeft: 6 }}>{INBOX_REFERENCIA_TIPO_LABEL[active.referenciaTipo]}</Badge>
                )}
                {(donoDe(active) || atribuidoDe(active)) ? (
                  <div className="small muted" style={{ marginTop: 6 }}>
                    Responsável: <b>{nomeDe(atribuidoDe(active) || donoDe(active))}</b>
                    {atribuidoDe(active) && donoDe(active) && atribuidoDe(active) !== donoDe(active) ? <> · autor original: {nomeDe(donoDe(active))}</> : null}
                  </div>
                ) : (folder === 'inbox' && <div className="small muted" style={{ marginTop: 6 }}>Sem responsável — fica na fila de triagem até alguém atribuir.</div>)}
                {window.InboxSugestaoBarra && <window.InboxSugestaoBarra s={sugAtiva} onVincular={vincularA} ocupado={vinculandoSug}/>}
                {window.InboxFaixaConversa && <window.InboxFaixaConversa conversa={conversaDe(active)} linhas={todasLinhas} ativoId={active.id} onAbrir={(id) => { abrirEmail(id); marcarLido(id); }} quando={window.igQuando}/>}
                {gatilhoAberto && (
                  <div className="alert warning" style={{ marginTop: 8 }}>
                    <Icon.warning/>
                    <div style={{ flex: 1 }}>
                      <div className="alert__title">Nova mensagem na Cotação Nº {active.numeroCotacao} — o gatilho "Aguardando resposta do Fornecedor" ainda está aberto.</div>
                      <div className="small muted">Confirme se este e-mail é a resposta técnica/comercial antes de marcar — um e-mail pode ser só "recebido, aguarde".</div>
                    </div>
                    <Button variant="primary" size="sm" disabled={marcandoGatilho} onClick={marcarComoRespostaFornecedor}>
                      {marcandoGatilho ? 'Marcando…' : 'Marcar como resposta do fornecedor'}
                    </Button>
                  </div>
                )}
                <div className="inbox__msg-meta">
                  <div className="avatar">{(active.fromName || active.from || "").split(/[\s.\-_]/).filter(Boolean).slice(0,2).map(w => (w[0]||"").toUpperCase()).join("") || "?"}</div>
                  <div>
                    <div className="from-name">{active.fromName || active.from}</div>
                    <div className="from-email">{active.from}</div>
                  </div>
                  <div className="from-email">{active.date ? new Date(active.date).toLocaleString('pt-BR') : ''}</div>
                  <div className="inbox__msg-actions">
                    <Button variant="outline" size="sm" icon="reply" onClick={() => (respondendo && modoCompose === 'responder' ? setRespondendo(false) : abrirCompose('responder'))}>Responder</Button>
                    <Button variant="ghost" size="sm" icon="link2" onClick={() => { setVinculando(v => !v); setRespondendo(false); setVincularInput(active.numeroCotacao != null ? String(active.numeroCotacao) : ''); }}>Vincular</Button>
                    {perm && window.InboxVisibilidade && window.InboxVisibilidade.podeAtribuir(donoDe(active), atribuidoDe(active), perm) && (
                      <Button variant="ghost" size="sm" icon="users" onClick={() => setAtribuirAberto(true)}>Atribuir</Button>
                    )}
                    {pode('editar') && !ehEnviado(active) && (active.numeroCotacao != null || active.referenciaTipo === 'cotacao_fornecedor') && window.InboxModalPrecoEmail && (
                      <Button variant="ghost" size="sm" icon="dollar" title="Lê o e-mail do fornecedor, propõe os preços e as condições e registra a resposta depois que você conferir" onClick={() => setPrecoEmailAberto(true)}>Extrair preço</Button>
                    )}
                    {pode('editar') && !ehEnviado(active) && window.InboxModalPrecoVarejo && (active.referenciaTipo === 'cotacao_varejo' || (active.numeroCotacao == null && !active.referenciaTipo)) && (
                      <Button variant="ghost" size="sm" icon="dollar" title="Resposta de fornecedor de uma Cotação de Varejo: propõe os preços e lança no mapa do lote depois que você conferir" onClick={() => setPrecoVarejoAberto(true)}>Preço p/ cotação de varejo</Button>
                    )}
                    {INBOX_TIPOS_COTACAO_FORNECEDOR.includes(active.referenciaTipo) && (
                      <Button variant="ghost" size="sm" icon="message" title="Abre a cotação a fornecedor deste e-mail, na aba Tratativas (histórico único da conversa)" onClick={async () => {
                        const r = await inboxRefCotacaoFornecedor(window.__VP_SB?.sb, active);
                        if (r) inboxIrParaRota('/comercial/cotacao-fornecedor-detail/' + r.id + '/tratativas');
                        else window.toast?.('Não achei a cotação a fornecedor ligada a este e-mail.', 'warning');
                      }}>Abrir tratativas</Button>
                    )}
                    {pode('editar') && window.InboxModalPedirDecisao && (
                      <Button variant="ghost" size="sm" icon="shield" title="Cria uma decisão na Central de Decisões ligada a este e-mail" onClick={() => setPedirDecisaoAberto(true)}>Pedir decisão</Button>
                    )}
                    <Button variant="ghost" size="sm" icon="trash" title="Excluir" onClick={(ev) => excluirEmail(ev, active)}>Excluir</Button>
                  </div>
                </div>
                {window.InboxFaixaDecisao && <window.InboxFaixaDecisao decisoes={decisoesDoEmail} nomeDe={nomeDe}/>}
                {vinculando && (
                  <div className="row gap-2" style={{ marginTop: 10, alignItems: 'center' }}>
                    <input className="input" style={{ maxWidth: 180 }} placeholder="Nº Cotação (ex.: 950)" value={vincularInput}
                      onChange={(e) => setVincularInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && salvarVinculo()}/>
                    <Button variant="primary" size="sm" disabled={salvandoVinculo} onClick={salvarVinculo}>{salvandoVinculo ? 'Salvando…' : 'Salvar vínculo'}</Button>
                    <Button variant="ghost" size="sm" onClick={() => setVinculando(false)}>Cancelar</Button>
                  </div>
                )}
              </div>
              <div className="inbox__msg-body">
                <EmailBody active={active}/>
              </div>
              {active.anexos && active.anexos.length > 0 && (
                <div style={{ padding: '0 16px 12px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {active.anexos.map((a, i) => (
                    a.url ? (
                      <a key={i} href={a.url} target="_blank" rel="noreferrer" className="badge badge--outline" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Icon.paperclip size={10}/> {a.filename} <span className="muted small">({Math.round((a.size || 0) / 1024)}kb)</span>
                      </a>
                    ) : (
                      <span key={i} className="badge badge--outline" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Icon.paperclip size={10}/> {a.filename}
                      </span>
                    )
                  ))}
                </div>
              )}
              {respondendo && (
                <div style={{ padding: '0 16px 12px' }}>
                  {modoCompose === 'encaminhar' && (
                    <input className="input" style={{ width: '100%', marginBottom: 6 }} placeholder="Encaminhar para (e-mail)"
                      value={destinatarioEncaminhar} onChange={(e) => setDestinatarioEncaminhar(e.target.value)}/>
                  )}
                  {modoCompose === 'responder-todos' && (
                    <div className="small muted" style={{ marginBottom: 6 }}>
                      Para: {[active.from, ...(active.to || []), ...(active.cc || [])].map((e) => String(e).toLowerCase()).filter((e, i, arr) => e && e !== NOSSO_EMAIL && arr.indexOf(e) === i).join(', ')}
                    </div>
                  )}
                  <div style={{ marginBottom: 6 }}>{window.EmailCcInput && <window.EmailCcInput value={ccResposta} onChange={setCcResposta} />}</div>
                  <textarea className="input" rows={5} style={{ width: '100%', resize: 'vertical' }}
                    placeholder={modoCompose === 'encaminhar' ? 'Mensagem (opcional) antes do conteúdo encaminhado…' : `Respondendo a ${active.fromName || active.from}…`}
                    value={respostaTexto} onChange={(e) => setRespostaTexto(e.target.value)} autoFocus/>
                  {anexosResposta.length > 0 && (
                    <div className="row gap-2" style={{ marginTop: 6, flexWrap: 'wrap' }}>
                      {anexosResposta.map((a, i) => (
                        <span key={i} className="badge badge--outline" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Icon.paperclip size={10}/> {a.filename} <span className="muted small">({Math.round(a.size / 1024)}kb)</span>
                          <span style={{ cursor: 'pointer', marginLeft: 4 }} onClick={() => setAnexosResposta((prev) => prev.filter((_, idx) => idx !== i))}>×</span>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="row gap-2" style={{ marginTop: 8 }}>
                    <Button variant="primary" size="sm" icon="send" disabled={enviandoResposta || !respostaTexto.trim()} onClick={enviarCompose}>
                      {enviandoResposta ? 'Enviando…' : modoCompose === 'encaminhar' ? 'Encaminhar' : 'Enviar resposta'}
                    </Button>
                    <label className="btn btn--outline btn--sm" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Icon.paperclip size={12}/> Anexar
                      <input type="file" multiple style={{ display: 'none' }} onChange={(e) => { anexarArquivos(e.target.files); e.target.value = ''; }}/>
                    </label>
                    <Button variant="ghost" size="sm" icon="zap" disabled={sugerindoIA} onClick={sugerirResposta}>{sugerindoIA ? 'Pensando…' : 'Sugerir resposta (AI)'}</Button>
                    <Button variant="ghost" size="sm" onClick={() => { setRespondendo(false); setRespostaTexto(''); setAnexosResposta([]); }}>Cancelar</Button>
                  </div>
                </div>
              )}
              <div className="inbox__compose">
                <Button variant="primary" size="sm" icon="reply" onClick={() => abrirCompose('responder')}>Responder</Button>
                <Button variant="outline" size="sm" icon="reply" onClick={() => abrirCompose('responder-todos')}>Responder a todos</Button>
                <Button variant="outline" size="sm" icon="arrowRight" onClick={() => abrirCompose('encaminhar')}>Encaminhar</Button>
                <div className="spacer" style={{ flex: 1 }}/>
                <Button variant="ghost" size="sm" icon="zap" disabled={sugerindoIA} onClick={sugerirResposta}>{sugerindoIA ? 'Pensando…' : 'Sugerir resposta (AI)'}</Button>
              </div>
            </>
          ) : (
            <div className="ig-msg-vazio">Selecione um e-mail para ler.</div>
          )}
        </div>
        )}
        </div>
        {configAberta && window.InboxConfigRapida && (
          <window.InboxConfigRapida prefs={prefs} atualizar={atualizarPrefs} foco={foco} setFoco={setFoco} onClose={() => setConfigAberta(false)}/>
        )}
      </div>
      {ajudaAba && window.InboxAjudaModal && (
        <window.InboxAjudaModal aba={ajudaAba} onTrocar={setAjudaAba} onClose={() => setAjudaAba(null)}/>
      )}
    </div>
  );
}

/* 11/09 — pedido do usuário: "faltou um botão de enviar novo, tipo um
   usuário quer enviar um e-mail novo, como faz?". Antes só existia
   Responder/Responder a todos/Encaminhar, todos dependentes de uma
   mensagem já aberta — não tinha jeito de começar um e-mail do zero.
   Mesmo send-email, com "Nº Cotação (opcional)" pra já nascer vinculado
   a um projeto, igual ao RFQ do Formulário. */
function EmailNovoModal({ onClose, onEnviado, inicial }) {
  const [para, setPara] = React.useState((inicial && inicial.para) || '');
  const [cc, setCc] = React.useState(() => (window.EmailEnvioHelper ? window.EmailEnvioHelper.ccSalvo() : ''));
  const [assunto, setAssunto] = React.useState((inicial && inicial.assunto) || '');
  const [corpo, setCorpo] = React.useState('');
  const [numeroCotacaoInput, setNumeroCotacaoInput] = React.useState('');
  const [anexos, setAnexos] = React.useState([]);
  const [enviando, setEnviando] = React.useState(false);
  /* Fase 2 (JEV): sem Nº de cotação, sugere uma antes de enviar — só pergunta quando há evidência. */
  const [popupVinculo, setPopupVinculo] = React.useState(null);
  const numeroForcado = React.useRef(null);
  const vinculoDecidido = React.useRef(false);

  const lerArquivoBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const anexarArquivos = async (fileList) => {
    const arquivos = Array.from(fileList || []);
    if (!arquivos.length) return;
    const totalAtual = anexos.reduce((s, a) => s + a.size, 0);
    const totalNovo = arquivos.reduce((s, f) => s + f.size, 0);
    if (totalAtual + totalNovo > MAX_ANEXO_TOTAL) {
      window.toast?.(`Anexos somam mais de ${MAX_ANEXO_TOTAL / 1024 / 1024}MB — limite real do ambiente de envio (confirmado em teste). Remova algum antes de adicionar mais.`, 'warning');
      return;
    }
    const novos = await Promise.all(arquivos.map(async (f) => ({
      filename: f.name, contentType: f.type || 'application/octet-stream', size: f.size, base64: await lerArquivoBase64(f),
    })));
    setAnexos((prev) => [...prev, ...novos]);
  };

  const enviar = async () => {
    if (!para.trim() || !assunto.trim() || !corpo.trim()) {
      window.toast?.('Preencha destinatário, assunto e mensagem.', 'warning');
      return;
    }
    const erroValidacao = validarEmails(para);
    if (erroValidacao) { window.toast?.(erroValidacao, 'warning'); return; }
    const numero = numeroForcado.current != null ? numeroForcado.current : (numeroCotacaoInput.trim() ? parseInt(numeroCotacaoInput.replace(/\D/g, ''), 10) : null);
    if (!numero && !vinculoDecidido.current && window.inboxBuscarSugestao) {
      const r = await window.inboxBuscarSugestao(para, assunto);
      if (r.politica !== 'silencio') { setPopupVinculo(r); return; }
    }
    setEnviando(true);
    try {
      const sb = window.__VP_SB.sb;
      const { data, error } = await sb.functions.invoke('send-email', {
        body: {
          to: para.trim(), subject: assunto.trim(), text: corpo,
          cc: window.EmailEnvioHelper ? window.EmailEnvioHelper.normalizarLista(cc) : undefined,
          numeroCotacao: numero || undefined,
          referenciaTipo: numero ? 'avulso_inbox' : undefined,
          attachments: anexos.length ? anexos.map((a) => ({ filename: a.filename, contentType: a.contentType, base64: a.base64 })) : undefined,
        },
      });
      if (error) { window.toast?.('Erro ao enviar: ' + await extrairErroFuncao(error), 'error'); return; }
      if (data && data.avisoPersistencia) window.toast?.(data.avisoPersistencia, 'warning');
      window.toast?.('E-mail enviado.', 'success');
      if (window.VPLog) window.VPLog.registrar({
        modulo: 'Inbox de E-mail', acao: 'Enviou e-mail novo',
        alvo: assunto.trim(), detalhe: { para: para.trim(), numeroCotacao: numero || null },
      });
      onEnviado?.();
      onClose();
    } catch (e) {
      window.toast?.('Erro ao enviar: ' + await extrairErroFuncao(e), 'error');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
    {popupVinculo && window.InboxPopupVinculoEnvio && (
      <window.InboxPopupVinculoEnvio r={popupVinculo} onCancelar={() => setPopupVinculo(null)}
        onSemVinculo={() => { vinculoDecidido.current = true; setPopupVinculo(null); enviar(); }}
        onEscolher={(n) => { numeroForcado.current = n; vinculoDecidido.current = true; setPopupVinculo(null); enviar(); }}/>
    )}
    {/* Fase 3: "Escrever" abre a janela flutuante do canto da tela (como no Gmail); sem o componente novo, cai no modal de sempre. */}
    {React.createElement(window.InboxJanela || Modal,
      window.InboxJanela
        ? { titulo: 'Nova mensagem', onClose, footer: <div className="row gap-2">
            <Button variant="primary" icon="send" disabled={enviando} onClick={enviar}>{enviando ? 'Enviando…' : 'Enviar'}</Button>
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          </div> }
        : { title: 'Novo e-mail', onClose, width: 560, footer: <div className="row gap-2">
            <Button variant="primary" icon="send" disabled={enviando} onClick={enviar}>{enviando ? 'Enviando…' : 'Enviar'}</Button>
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          </div> },
      <div className="stack" style={{ gap: 8 }}>
        <input className="input" placeholder="Para (e-mail)" value={para} onChange={(e) => setPara(e.target.value)}/>
        {window.EmailCcInput && <window.EmailCcInput value={cc} onChange={setCc} />}
        <input className="input" placeholder="Assunto" value={assunto} onChange={(e) => setAssunto(e.target.value)}/>
        <textarea className="input" rows={7} style={{ resize: 'vertical' }} placeholder="Mensagem…" value={corpo} onChange={(e) => setCorpo(e.target.value)}/>
        <input className="input" style={{ maxWidth: 220 }} placeholder="Nº Cotação (opcional)" value={numeroCotacaoInput} onChange={(e) => setNumeroCotacaoInput(e.target.value)}/>
        {anexos.length > 0 && (
          <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
            {anexos.map((a, i) => (
              <span key={i} className="badge badge--outline" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Icon.paperclip size={10}/> {a.filename} <span className="muted small">({Math.round(a.size / 1024)}kb)</span>
                <span style={{ cursor: 'pointer', marginLeft: 4 }} onClick={() => setAnexos((prev) => prev.filter((_, idx) => idx !== i))}>×</span>
              </span>
            ))}
          </div>
        )}
        <label className="btn btn--outline btn--sm" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, width: 'fit-content' }}>
          <Icon.paperclip size={12}/> Anexar
          <input type="file" multiple style={{ display: 'none' }} onChange={(e) => { anexarArquivos(e.target.files); e.target.value = ''; }}/>
        </label>
      </div>
    )}
    </>
  );
}

/* 10/09 — antes 100% mockado por kind/id, mas nunca renderizava de
   verdade (a lista de e-mails era sempre []). Agora recebe a mensagem
   real (vinda de read-inbox) e mostra o corpo de verdade: HTML dentro de
   um iframe sandboxed (sandbox="" desativa script/form/popup — é a forma
   segura de renderizar HTML de terceiro, o fornecedor pode mandar
   qualquer coisa no corpo do e-mail) com fallback pro texto puro. */
/* Monta o HTML do encaminhamento: o texto digitado, o cabeçalho da mensagem original e o corpo HTML original (sem script/iframe/handlers). */
function inboxHtmlEncaminhado(resposta, active) {
  const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const limpo = String(active.html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<(iframe|object|embed)[\s\S]*?(<\/\1>|\/>)/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;white-space:pre-wrap">' + esc(resposta) + '</div>'
    + '<hr style="margin:14px 0;border:0;border-top:1px solid #ccc"/>'
    + '<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#555">---------- Mensagem encaminhada ----------<br/>De: ' + esc((active.fromName || active.from) + ' <' + active.from + '>') + '<br/>Assunto: ' + esc(active.subject) + '</div><br/>'
    + limpo;
}
window.inboxHtmlEncaminhado = inboxHtmlEncaminhado;

function EmailBody({ active }) {
  if (!active) return null;
  if (active.html) {
    return <iframe title="corpo do e-mail" sandbox="allow-popups allow-top-navigation-by-user-activation" srcDoc={active.html}
      style={{ width: '100%', minHeight: 420, border: 'none', background: '#fff' }}/>;
  }
  return <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13, margin: 0 }}>{active.preview ? window.linkifyTexto(active.preview) : 'Mensagem sem conteúdo de texto.'}</pre>;
}

Object.assign(window, { EmailInbox });
