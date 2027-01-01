/* ============================================================
   router.js — VP Gestão · Roteamento por URL (Fase 1 da série de
   roteirização, issues #278-#282)

   Espelha `route` (+ id de detalhe, quando existir) na URL via
   window.history.pushState/popstate. Zero dependência nova: este
   projeto é React UMD + Babel Standalone via CDN, sem bundler — uma
   lib como react-router-dom v6+ não tem build UMD instalável aqui
   (decisão registrada na issue #278).

   Carrega DEPOIS de supabase.js e ANTES de shell.jsx/app.jsx. O
   guard de SSO em supabase.js só mexe na query string (sso_token),
   nunca no pathname (window.history.replaceState({}, '', pathname)),
   então este router pode usar o pathname livremente sem conflito.

   window.VpRouter
   ============================================================ */
(function () {
  'use strict';

  /* Lista de rotas válidas — precisa ficar em sincronia com o switch(route)
     de src/app.jsx. Se uma rota nova for adicionada lá, adicionar aqui
     também (checklist já existe pro ?v= do index.html; este é o mesmo
     tipo de lembrete). */
  const KNOWN_ROUTES = [
    'dashboard', 'notificacoes', 'decisoes', 'financeiro', 'inbox',
    'leads', 'lead-detail', 'crm-canais', 'crm-conversao', 'crm-automacao', 'crm-analise', 'crm-metas',
    'formularios', 'formulario-elevador', 'formulario-escada', 'formulario-esteira', 'formulario-quadro-comando', 'cotacao-quadro-comando', 'controle-cotacoes',
    'cotacoes-fornecedor', 'cotacao-fornecedor-detail', 'consulta-precos', 'contratos-sociais', 'precificacao', 'propostas', 'proposta-editor',
    'aval-financeiro',
    'cadastro-clientes', 'cadastro-fornecedores', 'cadastro-materias-primas', 'cadastro-produtos', 'ncm-catalogo', 'cadastro-instaladores', 'cadastro-custos',
    'juridico', 'contrato-venda-equipamentos', 'aval-juridico', 'contrato-instalador', 'contrato-editor',
    'importacao', 'importacao-detail', 'importacao-rastreamento',
    'gi-painel', 'pi-importacao', 'rfq-importacao', 'ims-importacao', 'embarques-importacao', 'embarques-aereo', 'gi-analise-precos',
    'compras', 'cotacoes-varejo', 'pedidos-acompanhamento',
    'engenharia', 'eng-projeto-elevadores', 'eng-configurador', 'ficha-tecnica',
    'solicitacoes-produto',
    'ncm-kanban', 'ncm-detail',
    'status-obras', 'linha-do-tempo', 'central-documentos', 'dossier-obra', 'vistorias-envio', 'vistorias', 'instalacao', 'mapa-obras', 'checklists-obra',
    'art', 'cronograma', 'databook', 'handover', 'repositorio-documentos',
    'rh-homologacao',
    'almoxarifado', 'carga-maquina', 'montagem-produto', 'evolucao-fabricacao', 'fabricacao-corrimao', 'fabricacao-corte', 'simulacao-producao', 'pcp', 'relatorios-pcp', 'expedicao', 'separacao', 'etiquetas', 'emissao-nf', 'boletos-avisos', 'fiscal-reforma',
    'quadros-pedidos', 'quadros-formularios-respondidos', 'quadros-separacao', 'quadros-separacao-fab', 'quadros-calculadora-cabos',
    'logs', 'configuracoes', 'comissoes', 'pagamentos-instalador',
  ];
  const KNOWN_ROUTES_SET = new Set(KNOWN_ROUTES);

  /* Módulo (grupo do menu, via BREADCRUMB_MAP de shell.jsx) -> slug da
     URL. Só o 1º segmento; o 2º é o próprio id de rota (já é kebab-case).
     shell.jsx carrega DEPOIS deste arquivo, então window.BREADCRUMB_MAP
     só existe quando estas funções são chamadas em runtime — nunca no
     carregamento deste script. */
  const MODULE_SLUG = {
    'Dashboard': 'geral',
    'Notificações': 'geral',
    'Comercial': 'comercial',
    'CRM': 'crm',
    'Operações': 'engenharia',
    'Jurídico': 'juridico',
    'Cadastros': 'cadastros',
    'Engenharia': 'engenharia',
    'Logística': 'logistica',
    'Importação': 'gestao-importacao',
    'Suprimentos': 'logistica',
    'Obras & Instalação': 'engenharia',
    'Entrega & Documentação': 'engenharia',
    'Parceiros & Instaladores': 'engenharia',
    'Quadros de Comando': 'quadros-de-comando',
    'Financeiro': 'adm-financeiro',
    'RH Operacional': 'rh',
    'Admin': 'admin',
  };
  const DEFAULT_MODULE_SLUG = 'geral';

  function moduleSlugFor(routeId) {
    const bc = (window.BREADCRUMB_MAP || {})[routeId];
    const moduleLabel = bc && bc.module;
    return MODULE_SLUG[moduleLabel] || DEFAULT_MODULE_SLUG;
  }

  function isKnownRoute(routeId) {
    return KNOWN_ROUTES_SET.has(routeId);
  }

  /* `tab` é um 3º segmento opcional — só faz sentido junto com `id`, pra
     páginas de detalhe com abas internas (ex.: Dossiê da Obra: visao-geral,
     documentos, instalacao...). Páginas sem aba nunca passam esse argumento
     e o comportamento fica idêntico ao de antes. */
  function buildPath(routeId, id, tab) {
    if (!routeId || !isKnownRoute(routeId)) return '/';
    let path = '/' + moduleSlugFor(routeId) + '/' + routeId;
    if (id !== undefined && id !== null && id !== '') path += '/' + encodeURIComponent(String(id));
    if (tab !== undefined && tab !== null && tab !== '') path += '/' + encodeURIComponent(String(tab));
    return path;
  }

  /* Lê a URL atual -> { route, id, tab }. `route` só vem preenchido se for
     uma rota conhecida (protege contra path arbitrário/digitado à mão). */
  function parseLocation() {
    const parts = window.location.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return { route: null, id: null, tab: null };
    const routeId = parts[1];
    if (!isKnownRoute(routeId)) return { route: null, id: null, tab: null };
    const id = parts.length > 2 ? decodeURIComponent(parts[2]) : null;
    const tab = parts.length > 3 ? decodeURIComponent(parts[3]) : null;
    return { route: routeId, id: id, tab: tab };
  }

  let listeners = [];
  function notify() {
    const loc = parseLocation();
    listeners.forEach(function (fn) { try { fn(loc); } catch (e) { /* isola erro de um listener */ } });
  }
  window.addEventListener('popstate', notify);

  /* Atualiza a URL pra refletir route/id atuais. Não dispara popstate
     (browser só dispara em navegação real, back/forward) — quem chama
     já está de posse do estado novo. Sem-op se a URL já é a mesma,
     o que também evita loop quando esta função é chamada em reação a
     um popstate que o próprio browser já aplicou. */
  function navigate(routeId, id, tab, opts) {
    opts = opts || {};
    const path = buildPath(routeId, id, tab);
    if (path === window.location.pathname) return;
    if (opts.replace) window.history.replaceState({}, '', path);
    else window.history.pushState({}, '', path);
    /* Avisa SÓ os hooks useRotaId/useRotaItem (rota-pcp.js), que leem a URL a cada render: sem isto, telas que abrem
       modal chamando navigate() direto (Central de Decisões, Avais, Cadastros, P.I., Dashboard) trocavam a URL e o modal
       não aparecia até outro re-render. Evento próprio de propósito: o App só escuta popstate/subscribe e não reage. */
    try { window.dispatchEvent(new Event('vp:navigate')); } catch (e) { /* navegador sem Event construtor */ }
  }

  function subscribe(fn) {
    listeners.push(fn);
    return function unsubscribe() {
      listeners = listeners.filter(function (l) { return l !== fn; });
    };
  }

  /* ---- Aba (submódulo) de uma tela na URL ----
     Convenção do projeto (já usada por configuracoes e dossier-obra):
       tela de lista com abas   → /<módulo>/<rota>/<aba>        (aba = 2º segmento)
       tela de detalhe com abas → /<módulo>/<rota>/<id>/<aba>   (aba = 3º segmento; withId)
     Função pura (testável): devolve a aba da URL se a rota é essa e a aba é
     válida; senão, a aba padrão. */
  function tabFromLocation(route, defaultTab, valid, withId) {
    const loc = parseLocation();
    if (loc.route !== route) return defaultTab;
    const t = withId ? loc.tab : loc.id;
    if (!t) return defaultTab;
    if (valid && valid.indexOf(t) === -1) return defaultTab;
    return t;
  }

  /* Substitui `const [aba, setAba] = React.useState('padrao')` por uma linha:
       const [aba, setAba] = window.useRouteTab('rota', 'padrao', ['padrao', 'outra']);
     O resto da tela não muda. Clicar na aba grava na URL (a aba padrão deixa a
     URL limpa); Voltar/Avançar do navegador e F5 restauram a aba. */
  /* `explicit` (5º argumento, só para telas sem id): a aba padrão TAMBÉM aparece
     na URL (/logistica/almoxarifado/estoque, não só /logistica/almoxarifado).
     Ao abrir a tela sem aba na URL, ela é completada na hora (replaceState,
     sem criar entrada extra no Voltar). Usado na Logística Interna. */
  window.useRouteTab = function useRouteTab(route, defaultTab, valid, withId, explicit) {
    const R = window.React;
    const st = R.useState(function () { return tabFromLocation(route, defaultTab, valid, withId); });
    const tab = st[0], setTabState = st[1];
    R.useEffect(function () {
      if (!explicit || withId) return;
      const loc = parseLocation();
      if (loc.route === route && !loc.id) navigate(route, defaultTab, null, { replace: true });
    }, []);
    R.useEffect(function () {
      return subscribe(function () { setTabState(tabFromLocation(route, defaultTab, valid, withId)); });
    }, []);
    const setTab = R.useCallback(function (t) {
      setTabState(t);
      const novaTab = (t === defaultTab && !explicit) ? null : t;
      if (withId) {
        const loc = parseLocation();
        navigate(route, loc.route === route ? loc.id : null, novaTab);
      } else {
        navigate(route, novaTab);
      }
    }, [route, defaultTab, withId, explicit]);
    return [tab, setTab];
  };

  window.VpRouter = {
    KNOWN_ROUTES: KNOWN_ROUTES,
    isKnownRoute: isKnownRoute,
    buildPath: buildPath,
    parseLocation: parseLocation,
    navigate: navigate,
    subscribe: subscribe,
    tabFromLocation: tabFromLocation,
  };
}());
