/* ============================================================
   app.jsx — Main app: routing, role, tweaks, mount
   ============================================================ */

/* Títulos por rota — atualiza document.title ao navegar */
const ROUTE_TITLE = {
  dashboard: "Dashboard",
  inbox: "Inbox",
  decisoes: "Central de Decisões",
  "cadastro-clientes": "Clientes",
  "cadastro-fornecedores": "Fornecedores",
  "cadastro-materias-primas": "Matérias-Primas",
  "cadastro-produtos": "Produtos",
  "aval-financeiro": "Aval Financeiro",
  "aval-juridico": "Aval Jurídico",
  "linha-do-tempo": "Linha do Tempo da Cotação",
  "gi-painel": "Gestão Importação — Painel",
  "pi-importacao": "Gestão Importação — P.I.",
  "rfq-importacao": "Gestão Importação — RFQ",
  "ims-importacao": "Gestão Importação — IMS",
  "embarques-importacao": "Gestão Importação — Embarques",
  "embarques-aereo": "Gestão Importação — Embarques Aéreo",
  "gi-analise-precos": "Gestão Importação — Análise de Preços",
  "pedidos-acompanhamento": "Pedidos",
  "vistorias-envio": "Vistorias de Obras",
  almoxarifado: "Almoxarifado",
  "carga-maquina": "Carga Máquina",
  "montagem-produto": "Montagem do Produto",
  "evolucao-fabricacao": "Quadros de Comando · Fabricação QC",
  "fabricacao-corrimao": "Fabricação Corrimão",
  "fabricacao-corte": "Fabricação Corte",
  "quadros-pedidos": "Quadros de Comando · Pedidos",
  "quadros-formularios-respondidos": "Quadros de Comando · Formulários Respondidos",
  "quadros-separacao": "Quadros de Comando · Separação PV QC",
  "quadros-separacao-fab": "Quadros de Comando · Separação FAB QC",
  "quadros-calculadora-cabos": "Quadros de Comando · Calculadora de Cabos",
  "simulacao-producao": "Simulação",
  "relatorios-pcp": "Relatórios do PCP",
  expedicao: "Expedição",
  separacao: "Separação",
  etiquetas: "Etiquetas",
  "emissao-nf": "Emissão de NF",
  "fiscal-reforma": "Fiscal & Reforma",
  "boletos-avisos": "Boletos Avisos",
  pcp: "PCP — Planejamento e Controle da Produção",
  mes: "MES — Sistema de Execução da Manufatura",
  leads: "Pipeline de Leads",
  "crm-metas": "Vendas",
  "crm-automacao": "Metas",
  "lead-detail": "Detalhe de Lead",
  formularios: "Formulários",
  "dossier-obra": "Dossier da Obra",
  "status-obras": "Status de Obras",
  "formulario-elevador": "Formulário — Elevador",
  "formulario-escada": "Formulário — Escada Rolante",
  "formulario-esteira": "Formulário — Esteira Rolante",
  "formulario-quadro-comando": "Formulário — Quadro de Comando",
  "controle-cotacoes": "Controle de Cotações",
  "contratos-sociais": "Contratos Social",
  "cotacoes-fornecedor": "Cotações a Fornecedor",
  "cotacao-fornecedor-detail": "Detalhe de Cotação a Fornecedor",
  "consulta-precos": "Consulta de Preços",
  precificacao: "Precificação",
  propostas: "Propostas Comerciais",
  "proposta-editor": "Editor de Proposta",
  engenharia: "Projetos de Engenharia",
  "ncm-catalogo": "Catálogo Siscomex",
  "ncm-kanban": "Solicitações NCM",
  "ncm-detail": "Detalhe da Solicitação NCM",
  "eng-projeto-elevadores": "Projeto de Elevadores",
  "eng-configurador": "Projeto de Equipamento",
  "ficha-tecnica": "Ficha Técnica",
  "solicitacoes-produto": "Solicitações de Produto",
  juridico: "Contratos & Minutas",
  "contrato-editor": "Editor de Contrato",
  "contrato-venda-equipamentos": "Contrato Venda de Equipamentos",
  "contrato-instalador": "Contrato Instalador",
  vistorias: "Resultado Vistorias de Obras",
  instalacao: "Instalação em Campo",
  "mapa-obras": "Mapa de Obras",
  "checklists-obra": "Modelos de Checklist",
  "central-documentos": "Central de Documentos",
  art: "ART de Instalação",
  cronograma: "Cronograma de Instalação",
  databook: "Data Book & Termo",
  handover: "Entrega Final",
  "repositorio-documentos": "Repositório Documentos",
  "rh-homologacao": "Homologação de Instaladores",
  "cadastro-instaladores": "Empresas Instaladoras",
  "cadastro-custos": "Atualização de Custos",
  importacao: "Rastreio Marítimo",
  "importacao-detail": "Detalhe de Embarque",
  "importacao-rastreamento": "Rastreamento de Navios",
  compras: "Importação Varejo",
  "cotacoes-varejo": "Cotações de Varejo",
  financeiro: "Prazos & Pendências",
  comissoes: "Comissões",
  "pagamentos-instalador": "Pagamentos a Instaladores",
  notificacoes: "Notificações",
  logs: "Logs de Atividade",
  configuracoes: "Configurações",
};

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "density": "cozy",
  "sidebarCollapsed": false,
  "initialRole": "admin",
  "initialRoute": "dashboard"
}/*EDITMODE-END*/;

// ---- Error Boundary — captura erros de render e mostra mensagem amigável ----
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null, info: null }; }
  static getDerivedStateFromError(err) { return { error: err }; }
  componentDidCatch(err, info) { this.setState({ error: err, info: info }); }
  render() {
    if (this.state.error) {
      const stack = this.state.info && this.state.info.componentStack
        ? this.state.info.componentStack.trim().split('\n').slice(0, 6).join('\n')
        : '';
      return (
        <div style={{ padding: 40, fontFamily: 'monospace', maxWidth: 700, margin: '0 auto' }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>⚠️</div>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6, fontFamily: 'sans-serif' }}>Erro ao carregar o VP Gestão</div>
          <div style={{ fontSize: 12, color: '#c00', marginBottom: 16, wordBreak: 'break-all' }}>{String(this.state.error)}</div>
          {stack ? (
            <pre style={{ fontSize: 10, color: '#666', background: '#f5f5f5', padding: 12, borderRadius: 4, overflowX: 'auto', marginBottom: 20, whiteSpace: 'pre-wrap' }}>{stack}</pre>
          ) : null}
          <button onClick={() => { localStorage.removeItem('vpprd.role'); localStorage.removeItem('vpprd.route'); window.location.reload(); }}
            style={{ padding: '8px 20px', background: '#f5c400', border: 'none', fontWeight: 700, cursor: 'pointer', marginRight: 8 }}>
            Limpar cache e recarregar
          </button>
          <button onClick={() => window.location.reload()}
            style={{ padding: '8px 20px', background: '#eee', border: 'none', fontWeight: 600, cursor: 'pointer' }}>
            Só recarregar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function EmConstrucaoPage({ titulo, descricao }) {
  return (
    <div style={{ padding: 32, maxWidth: 720, margin: "40px auto", textAlign: "center" }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>🏗️</div>
      <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>{titulo}</div>
      <div style={{ fontSize: 13, color: "var(--vp-gray-500, #888)", lineHeight: 1.5 }}>{descricao}</div>
    </div>
  );
}

/* ---- Roteamento por URL — Fase 2 (issue #280): deep link real por ID ----
   Três formas como uma rota de detalhe recebe seu registro via `subsel`:

   1. SYNC_PASSTHROUGH_ROUTES — subsel É o id (string), e o componente já
      sabia buscar por conta própria antes desta Fase existir (dossier-obra,
      vistorias) ou aprende a fazer isso só de receber o id (formulario-
      elevador, via FormularioElevadorStore.obter — nenhuma mudança de
      componente precisou ser feita).
   2. WRAPPED_ID_KEY — subsel é um objeto-envelope com o id numa chave
      conhecida (proposta-editor usa `{__editId}`, convenção que o próprio
      editor já lia pra herdar proposta existente).
   3. ASYNC_FETCH_ROUTES — subsel é o registro inteiro, sem suporte a id
      solto no componente; app.jsx busca no Supabase e só then popula
      subsel (renderPage mostra "Carregando…" enquanto isso). */
const SYNC_PASSTHROUGH_ROUTES = new Set(["dossier-obra", "vistorias", "formulario-elevador", "formulario-escada", "formulario-esteira", "formulario-quadro-comando", "central-documentos", "cadastro-custos", "ficha-tecnica", "solicitacoes-produto", "precificacao", "linha-do-tempo", "inbox"]);
const WRAPPED_ID_KEY = { "proposta-editor": "__editId" };

/* Cada fetcher recebe o id da URL e resolve pro registro (ou null se não
   encontrado) — nunca rejeita, pra sempre cair no fallback em vez de
   quebrar a tela. */
const ASYNC_FETCH_ROUTES = {
  "lead-detail": (id) => window.__VP_SB.sb.from("leads").select("*").eq("id", id).maybeSingle()
    .then((r) => r.data || null).catch(() => null),
  "cotacao-fornecedor-detail": (id) => window.CotacaoElevadorFornecedorStore
    ? window.CotacaoElevadorFornecedorStore.getById(id).catch(() => null)
    : Promise.resolve(null),
  "contrato-editor": (id) => window.__VP_SB.sb.from("contratos_venda_equipamentos").select("*").eq("id", id).maybeSingle()
    .then((r) => r.data || null).catch(() => null),
  "importacao-detail": (id) => window.__VP_SB.sb.from("embarques").select("*").eq("id", id).maybeSingle()
    .then((r) => r.data || null).catch(() => null),
  // `ncm_solicitacoes` foi dropada (issue #273) e recriada depois (achado
  // "Urgente #1" da auditoria de código) — NcmDetailPage espera o registro
  // dentro de `{ ncmProduct }`, mesma forma que NcmKanbanPage já usa em
  // setSubsel({ ncmProduct: s }), então o fetcher embrulha aqui.
  "ncm-detail": (id) => window.__VP_SB.sb.from("ncm_solicitacoes").select("*").eq("id", id).maybeSingle()
    .then((r) => (r.data ? { ncmProduct: r.data } : null)).catch(() => null),
};

/* Pra onde cair quando não dá pra montar a tela de detalhe: id ausente na
   URL, registro não encontrado, ou fetch com erro. */
const SUBSEL_FALLBACK_ROUTE = {
  "lead-detail": "leads",
  "cotacao-fornecedor-detail": "cotacoes-fornecedor",
  "contrato-editor": "juridico",
  "ncm-detail": "ncm-kanban",
  "importacao-detail": "importacao",
};

function deriveIdForRoute(route, subsel) {
  if (subsel == null) return null;
  if (typeof subsel === "string" || typeof subsel === "number") return subsel;
  if (WRAPPED_ID_KEY[route]) return subsel[WRAPPED_ID_KEY[route]] != null ? subsel[WRAPPED_ID_KEY[route]] : null;
  if (route === "ncm-detail") return subsel.ncmProduct && subsel.ncmProduct.id;
  return subsel.id != null ? subsel.id : null;
}

/* Traduz { route, id } (vindo da URL, no mount ou de um popstate) pro trio
   que o App precisa: rota final a renderizar, subsel pronto pra usar (ou
   null) e um id pendente de fetch (ou null). Usada nos dois pontos onde
   uma navegação "de fora" chega — nunca duplica a decisão. */
function resolveIncomingLocation(loc) {
  const r = loc && loc.route;
  const id = loc && loc.id;
  if (!r) return { route: null, subsel: null, pendingFetchId: null };
  if (SYNC_PASSTHROUGH_ROUTES.has(r)) return { route: r, subsel: id, pendingFetchId: null };
  if (WRAPPED_ID_KEY[r]) return { route: r, subsel: id ? { [WRAPPED_ID_KEY[r]]: id } : null, pendingFetchId: null };
  if (ASYNC_FETCH_ROUTES[r] && id) return { route: r, subsel: null, pendingFetchId: id };
  if (SUBSEL_FALLBACK_ROUTE[r]) return { route: SUBSEL_FALLBACK_ROUTE[r], subsel: null, pendingFetchId: null };
  return { route: r, subsel: null, pendingFetchId: null };
}

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  // ---- Restore from localStorage on mount ----
  const readLS = (k, fallback) => {
    try { const v = localStorage.getItem("vpprd." + k); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  };
  const writeLS = (k, v) => {
    try { localStorage.setItem("vpprd." + k, JSON.stringify(v)); } catch (e) {}
  };

  // Estado inicial: URL manda, se tiver uma rota reconhecível (deep link,
  // refresh); senão cai no localStorage de sempre (comportamento antigo,
  // preservado durante a transição).
  const initialLoc = (window.VpRouter && window.VpRouter.parseLocation()) || { route: null, id: null };
  const initialResolved = resolveIncomingLocation(initialLoc);

  const [role, setRole] = React.useState(() => readLS("role", t.initialRole));
  const [route, setRoute] = React.useState(() => initialResolved.route || readLS("route", t.initialRoute));
  // Auto-collapse below 1024px
  const [collapsed, setCollapsed] = React.useState(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) return true;
    return readLS("sidebarCollapsed", t.sidebarCollapsed);
  });
  const [subsel, setSubsel] = React.useState(() => initialResolved.route ? initialResolved.subsel : null);
  // Id ainda sendo buscado no Supabase pra uma ASYNC_FETCH_ROUTE — enquanto
  // não resolve, `subsel` continua null e renderPage mostra "Carregando…"
  // em vez de tentar montar a tela de detalhe sem dado nenhum.
  const [pendingFetchId, setPendingFetchId] = React.useState(() => initialResolved.route ? initialResolved.pendingFetchId : null);

  // Persist navigation state
  React.useEffect(() => writeLS("role", role), [role]);
  React.useEffect(() => writeLS("route", route), [route]);
  React.useEffect(() => writeLS("sidebarCollapsed", collapsed), [collapsed]);

  // Espelha route/subsel na URL (pushState) e escuta voltar/avançar do
  // navegador (popstate). Sem-op se a URL já bate com o estado atual —
  // evita loop entre este effect e o handler de popstate abaixo. Usa
  // pendingFetchId como id quando subsel ainda não chegou, pra não perder
  // o link original da barra de endereço enquanto o fetch está em voo.
  React.useEffect(() => {
    if (!window.VpRouter) return;
    const id = deriveIdForRoute(route, subsel);
    // Preserva a aba (3º segmento) se a URL atual já é dessa mesma rota —
    // páginas com abas internas (ex.: dossier-obra) escrevem seu próprio
    // 3º segmento; sem isso, este efeito genérico apagaria a aba assim
    // que rodasse (ex.: no mount de um deep link .../DOS-M034/documentos).
    const atual = window.VpRouter.parseLocation();
    const tabAtual = atual.route === route ? atual.tab : null;
    // Mesma ideia, mas pro 2º segmento (id): rotas sem id de registro
    // (ex.: configuracoes) não têm subsel/deriveIdForRoute próprio, então
    // usam esse 2º segmento como identificador de aba (ver
    // ConfiguracoesPage) — sem preservar aqui, este efeito zeraria a aba
    // assim que rodasse no mount de um deep link .../configuracoes/permissoes.
    const idAtualPreservado = (id == null && pendingFetchId == null && atual.route === route) ? atual.id : null;
    window.VpRouter.navigate(route, id != null ? id : (pendingFetchId != null ? pendingFetchId : idAtualPreservado), tabAtual);
  }, [route, subsel, pendingFetchId]);

  React.useEffect(() => {
    if (!window.VpRouter) return;
    return window.VpRouter.subscribe((loc) => {
      if (!loc.route) return;
      const resolved = resolveIncomingLocation(loc);
      setSubsel(resolved.subsel);
      setPendingFetchId(resolved.pendingFetchId);
      setRoute(resolved.route);
    });
  }, []);

  // Busca de verdade das ASYNC_FETCH_ROUTES — dispara sempre que há um id
  // pendente pra rota atual (mount com deep link, ou popstate landing numa
  // dessas rotas). Nunca deixa a tela quebrada: sem resultado ou com erro,
  // cai na rota de lista correspondente.
  React.useEffect(() => {
    if (!pendingFetchId) return;
    const loader = ASYNC_FETCH_ROUTES[route];
    if (!loader) { setPendingFetchId(null); return; }
    let vivo = true;
    loader(pendingFetchId).then((registro) => {
      if (!vivo) return;
      setPendingFetchId(null);
      if (registro) { setSubsel(registro); return; }
      window.toast?.("Registro não encontrado.", "warning");
      setRoute(SUBSEL_FALLBACK_ROUTE[route] || "dashboard");
    }).catch(() => {
      if (!vivo) return;
      setPendingFetchId(null);
      window.toast?.("Erro ao carregar o registro.", "error");
      setRoute(SUBSEL_FALLBACK_ROUTE[route] || "dashboard");
    });
    return () => { vivo = false; };
  }, [route, pendingFetchId]);

  // Auto-collapse on resize
  React.useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 1024 && !collapsed) setCollapsed(true);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [collapsed]);

  // sync density to body data attr
  React.useEffect(() => {
    document.body.dataset.density = t.density;
  }, [t.density]);

  React.useEffect(() => {
    if (t.sidebarCollapsed !== collapsed) setCollapsed(t.sidebarCollapsed);
  }, [t.sidebarCollapsed]);

  // Atualiza document.title ao mudar de rota — sem sufixo "· VP Gestão"
  // genérico; dossier-obra.jsx assume o próprio título (obra + aba ativa).
  React.useEffect(() => {
    if (route === "dossier-obra") return;
    const label = ROUTE_TITLE[route];
    document.title = label || "VP Gestão";
  }, [route]);

  // AuthZ — impede acesso a rotas restritas independente de como a navegação ocorreu
  const RESTRICTED = {
    precificacao: ["financeiro", "admin"],
    financeiro: ["financeiro", "admin"],
    "aval-financeiro": ["financeiro", "admin"],
    "emissao-nf": ["financeiro", "admin"],
    "fiscal-reforma": ["financeiro", "admin"],
    "aval-juridico": ["juridico", "admin"],
    comissoes: ["financeiro", "admin"],
    "pagamentos-instalador": ["financeiro", "engenharia", "admin"],
    logs: ["admin"],
    configuracoes: ["admin"],
  };
  React.useEffect(() => {
    if (RESTRICTED[route] && !RESTRICTED[route].includes(role)) {
      setRoute("dashboard");
    }
  }, [role, route]); // react em mudança de role E de rota

  const renderPage = () => {
    // Deep link numa ASYNC_FETCH_ROUTE ainda buscando o registro no
    // Supabase — subsel só chega quando o fetch (effect acima) resolver.
    if (pendingFetchId && ASYNC_FETCH_ROUTES[route]) {
      return <div style={{ textAlign: "center", padding: "60px 0", color: "var(--fg3)", fontSize: 13 }}>Carregando…</div>;
    }
    switch (route) {
      case "dashboard": return <Dashboard role={role} setRoute={setRoute} setSubsel={setSubsel}/>;
      case "inbox": return <EmailInbox setRoute={setRoute} setSubsel={setSubsel} subsel={subsel}/>;
      case "leads": return <LeadsPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "lead-detail": return <LeadDetail lead={subsel} setRoute={setRoute} setSubsel={setSubsel}/>;
      case "crm-canais": return <CRMCanaisPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "crm-conversao": return <CRMConversaoPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "crm-automacao": return <CRMMetasPainelPage/>;
      case "crm-metas": return <CRMMetasPage/>;
      case "crm-analise": return <CRMAnalisePage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "formularios": return <FormulariosPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "formulario-elevador": return <FormularioElevadorPage setRoute={setRoute} subsel={subsel}/>;
      case "formulario-escada": return <FormularioElevadorPage setRoute={setRoute} subsel={subsel} tipoPadrao="escada"/>;
      case "formulario-esteira": return <FormularioElevadorPage setRoute={setRoute} subsel={subsel} tipoPadrao="esteira"/>;
      case "formulario-quadro-comando": return <QuadroComandoPage setRoute={setRoute} subsel={subsel}/>;
      case "controle-cotacoes": return <ControleCotacoesPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "contratos-sociais": return <ContratosSociaisPage/>;
      case "cotacao-quadro-comando": return <CotacaoQuadroComandoPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "dossier-obra": return <DossierObraPage dossierId={subsel} setRoute={setRoute} setSubsel={setSubsel}/>;
      case "status-obras": return <ObrasStatusPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "linha-do-tempo": return <window.LinhaDoTempoPage subsel={subsel}/>;
      case "cotacoes-fornecedor": return <CotacoesFornecedorPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "cotacao-fornecedor-detail": return <CotacaoFornecedorDetalhe cot={subsel} setRoute={setRoute}/>;
      case "consulta-precos": return <ConsultaPrecosPage/>;
      case "precificacao": return <PrecificacaoPage setRoute={setRoute} setSubsel={setSubsel} subsel={subsel}/>;
      case "propostas": return <PropostasPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "proposta-editor": return <PropostaEditor setRoute={setRoute} subsel={subsel}/>;
      case "engenharia": return <EngenhariaPage setRoute={setRoute}/>;
      case "ncm-catalogo": return <NcmCatalogoPage setRoute={setRoute}/>;
      case "ncm-kanban": return <NcmKanbanPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "ncm-detail": return <NcmDetailPage product={subsel?.ncmProduct} setRoute={setRoute}/>;
      case "eng-projeto-elevadores": return <window.ProjetoElevadorPage setRoute={setRoute}/>;
      case "eng-configurador": return <ConfiguradorPage setRoute={setRoute}/>;
      case "ficha-tecnica": return <FichaTecnicaPage fichaId={subsel} setRoute={setRoute} setSubsel={setSubsel}/>; /* deep-link support: /nova-ficha-tecnica */
      case "solicitacoes-produto": return <SolicitacoesProdutoPage solicitacaoId={subsel} setRoute={setRoute} setSubsel={setSubsel}/>; /* deep-link support */
      case "juridico": return <JuridicoPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "contrato-editor": return <ContratoEditorPage contrato={subsel} setRoute={setRoute} onSaved={() => {}} />;
      case "contrato-venda-equipamentos": return <ContratoVendaEquipamentosPage/>;
      case "contrato-instalador": return <ContratoInstaladorPage/>;
      case "vistorias-envio": return <VistoriasEnvio setRoute={setRoute}/>;
      case "vistorias": return <VistoriasObras obraId={subsel} setRoute={setRoute}/>;
      case "instalacao": return <InstalacaoPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "mapa-obras": return <window.MapaObrasPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "checklists-obra": return <window.ChecklistsObraPage/>;
      case "central-documentos": return <window.CentralDocumentosPage setRoute={setRoute} setSubsel={setSubsel} subsel={subsel}/>;
      case "art": return <window.ObraArtPage/>;
      case "cronograma": return <CronogramaPage/>;
      case "databook": return <DataBookPage setRoute={setRoute}/>;
      case "handover": return <window.HandoverManutencaoPage/>;
      case "repositorio-documentos": return <window.RepositorioDocumentosPage/>;
      case "importacao": return <ImportacaoPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "importacao-detail": return <ImportacaoDetail embarque={subsel} setRoute={setRoute}/>;
      case "importacao-rastreamento": return <ImportacaoRastreamento setRoute={setRoute} setSubsel={setSubsel}/>;
      case "compras": return <window.ImportacaoVarejoPage setRoute={setRoute}/>;
      case "cotacoes-varejo": return <window.CotacoesVarejoPage setRoute={setRoute}/>;
      case "financeiro": return <FinanceiroPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "aval-financeiro": return <window.AvalFinanceiroPage setRoute={setRoute}/>;
      case "aval-juridico": return <window.AvalJuridicoPage setRoute={setRoute}/>;
      case "comissoes": return <ComissoesPage/>;
      case "pagamentos-instalador": return <PagamentosInstaladorPage setRoute={setRoute}/>;
      case "rh-homologacao": return <window.RHHomologacaoPage/>;
      case "cadastro-instaladores": return <window.CadastroInstaladoresPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "cadastro-custos": return <window.CadastroCustosPage setSubsel={setSubsel} subsel={subsel}/>;
      case "notificacoes": return <NotificacoesPage setRoute={setRoute}/>;
      case "decisoes": return <window.DecisoesPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "almoxarifado": return <window.AlmoxarifadoPage/>;
      case "carga-maquina": return <window.CargaMaquinaPage/>;
      case "expedicao": return <window.ExpedicaoPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "separacao": return <window.SeparacaoPage/>;
      case "etiquetas": return <window.EtiquetasPage/>;
      case "emissao-nf": return <window.EmissaoNFPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "boletos-avisos": return <window.BoletosAvisosPage/>;
      case "fiscal-reforma": return <window.FiscalReformaPage/>;
      case "relatorios-pcp": return <window.RelatoriosPCPPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "simulacao-producao": return <window.SimulacaoProducaoPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "montagem-produto": return <window.MontagemProdutoPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "evolucao-fabricacao": return <window.EvolucaoFabricacaoQuadroPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "fabricacao-corrimao": return <window.FabricacaoCorrimaoPage/>;
      case "fabricacao-corte": return <window.FabricacaoCortePage/>;
      case "quadros-pedidos": return <window.QuadrosPedidosPage/>;
      case "quadros-formularios-respondidos": return <window.FormulariosRespondidosPage/>;
      case "quadros-separacao": return <window.QuadrosSeparacaoPage/>;
      case "quadros-separacao-fab": return <window.QuadrosSeparacaoFabPage/>;
      case "quadros-calculadora-cabos": return <window.CalculadoraCabosPage/>;
      case "pcp": return <window.PCPPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "pi-importacao": return <window.PIPage/>;
      case "rfq-importacao": return <window.RFQPage/>;
      case "ims-importacao": return <window.IMSPage/>;
      case "embarques-importacao": return <window.EmbarquesImportacaoPage/>;
      case "embarques-aereo": return <window.EmbarquesAereoPage/>;
      case "gi-painel": return <window.GIPainelPage/>;
      case "gi-analise-precos": return <window.GIAnalisePrecosPage/>;
      case "pedidos-acompanhamento": return <window.PedidosAcompanhamentoPage setRoute={setRoute}/>;
      case "cadastro-clientes": return <window.CadastroClientesPage/>;
      case "cadastro-fornecedores": return <window.CadastroFornecedoresPage/>;
      case "cadastro-materias-primas": return <window.CadastroMateriasPrimasPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "cadastro-produtos": return <window.CadastroProdutosPage setRoute={setRoute} setSubsel={setSubsel}/>;
      case "logs": return <LogsAdminPage/>;
      case "configuracoes": return <ConfiguracoesPage/>;
      default: return <Dashboard role={role} setRoute={setRoute}/>;
    }
  };

  return (
    <div className="app" data-sidebar={collapsed ? "collapsed" : "expanded"} data-role={role}>
      <Sidebar route={route} setRoute={(r) => { setRoute(r); setSubsel(null); }}
        role={role}
        collapsed={collapsed}
        onToggle={() => setCollapsed(c => !c)}/>
      <Header route={route} role={role} setRole={setRole} onSearch={(r) => setRoute(r)} onNavigate={(r, sub) => { setSubsel(sub ?? null); setRoute(r); }}/>
      <main className="main" key={route}>
        {window.MenuAcesso.ABAS_PRODUTOS_ESTRUTURA.some((a) => a.rotas.includes(route))
          ? <window.ProdutosEstruturaTela route={route} setRoute={setRoute} setSubsel={setSubsel}>{renderPage()}</window.ProdutosEstruturaTela>
          : renderPage()}
      </main>

      <ToastViewport/>

      {/* Copiloto VP — bolinha global. Na Ficha Técnica o especialista de NCM (FtCopiloto) já é dono da tela. */}
      {route !== "ficha-tecnica" && window.VpCopiloto && <window.VpCopiloto route={route} role={role}/>}

      <TweaksPanel title="Tweaks">
        <TweakSection label="Aparência">
          <TweakRadio
            label="Densidade"
            value={t.density}
            onChange={(v) => setTweak("density", v)}
            options={[
              { value: "compact", label: "Compacta" },
              { value: "cozy", label: "Confortável" },
              { value: "airy", label: "Arejada" },
            ]}/>
          <TweakToggle
            label="Sidebar colapsada"
            value={collapsed}
            onChange={(v) => { setCollapsed(v); setTweak("sidebarCollapsed", v); }}/>
        </TweakSection>
        <TweakSection label="Perfil ativo">
          <TweakSelect
            label="Perfil"
            value={role}
            onChange={(v) => { setRole(v); setTweak("initialRole", v); }}
            options={[
              { value: "comercial", label: "Comercial" },
              { value: "engenharia", label: "Engenharia" },
              { value: "financeiro", label: "Financeiro" },
              { value: "admin", label: "Admin" },
            ]}/>
        </TweakSection>
        <TweakSection label="Navegação rápida">
          <TweakSelect
            label="Pular para tela"
            value={route}
            onChange={(v) => setRoute(v)}
            options={[
              { value: "dashboard", label: "Dashboard" },
              { value: "leads", label: "Leads" },
              { value: "lead-detail", label: "Detalhe de Lead" },
              { value: "dossier-obra", label: "🏗 Dossier da Obra" },
              { value: "cotacoes-fornecedor", label: "Cotações a Fornecedor" },
              { value: "cotacao-fornecedor-detail", label: "Detalhe de Cotação a Fornecedor" },
              { value: "precificacao", label: "Precificação (calc)" },
              { value: "propostas", label: "Propostas (wizard)" },
              { value: "proposta-editor", label: "📝 Editor de Proposta (3 eq.)" },
              { value: "engenharia", label: "Engenharia + Laudo" },
              { value: "ncm-catalogo", label: "📋 Catálogo Siscomex" },
              { value: "eng-projeto-elevadores", label: "🛗 Projeto de Elevadores" },
              { value: "eng-configurador", label: "🛠 Projeto de Equipamento" },
              { value: "ficha-tecnica", label: "📋 Ficha Técnica" },
              { value: "juridico", label: "Jurídico (✂️ redator)" },
              { value: "contrato-venda-equipamentos", label: "📄 Contrato Venda de Equipamentos" },
              { value: "contrato-instalador", label: "👷 Contrato Instalador" },
              { value: "instalacao", label: "Instalação + Checklist" },
              { value: "central-documentos", label: "📁 Central de Documentos" },
              { value: "art", label: "ART de Instalação" },
              { value: "cronograma", label: "Cronograma de Instalação" },
              { value: "databook", label: "Data Book & Termo" },
              { value: "repositorio-documentos", label: "📁 Repositório Documentos" },
              { value: "handover", label: "📦 Entrega Final" },
              { value: "importacao", label: "Importação (lista)" },
              { value: "importacao-detail", label: "Detalhe de Embarque" },
              { value: "importacao-rastreamento", label: "🛰️ Mapa de Navios" },
              { value: "compras", label: "Importação Varejo" },
              { value: "cotacoes-varejo", label: "Cotações de Varejo" },
              { value: "inbox", label: "📧 Inbox" },
              { value: "financeiro", label: "⏰ Prazos & Pendências" },
              { value: "comissoes", label: "Comissões" },
              { value: "pagamentos-instalador", label: "Pagamentos a Instaladores" },
              { value: "rh-homologacao", label: "👥 Homologação de Instaladores" },
              { value: "cadastro-instaladores", label: "🏢 Empresas Instaladoras" },
              { value: "cadastro-custos", label: "💰 Atualização de Custos" },
              { value: "notificacoes", label: "🔔 Notificações" },
              { value: "configuracoes", label: "Configurações" },
            ]}/>
        </TweakSection>
      </TweaksPanel>
    </div>
  );
}

// Mantém o vídeo de abertura na tela até ele terminar (ou 12s, o que vier
// primeiro) — dá tempo do usuário ver a marca mesmo quando o carregamento
// real (CDNs + Babel) é rápido. Erro no vídeo nunca trava o usuário aqui.
const bootEl = document.getElementById('vp-boot');
const bootVideo = document.getElementById('vp-boot-video');
function removeBoot() {
  if (bootEl && bootEl.parentNode) bootEl.remove();
}
if (bootVideo) {
  bootVideo.addEventListener('ended', removeBoot);
  bootVideo.addEventListener('error', removeBoot);
  setTimeout(removeBoot, 12000);
} else {
  removeBoot();
}

// Timeout de emergência: se tudo ficar travado, força o app a renderizar
setTimeout(() => {
  if (!document.getElementById('root').innerHTML) {
    const boot = document.getElementById('vp-boot');
    if (boot) boot.remove();
    document.getElementById('root').innerHTML = '<div style="padding:40px;text-align:center;"><h1>⚠️ Timeout ao carregar</h1><p>O app está demorando. Recarregando...</p></div>';
    setTimeout(() => { window.location.reload(); }, 2000);
  }
}, 5000);

ReactDOM.createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App/>
  </ErrorBoundary>
);