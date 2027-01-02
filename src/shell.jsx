/* ============================================================
   shell.jsx — Sidebar + Header + role switcher
   ============================================================ */

/* Reorganização IA Fase 1 (auditoria 2026-09-03, "não commitar/Imagens da
   tela/Auditoria_Sidebar..."): grupos passam de organograma departamental
   para jornada operacional. Só rótulo/agrupamento/ordem mudou — nenhum
   `id` de rota foi alterado (preserva URLs, ver router.js/MODULE_SLUG,
   que lê de BREADCRUMB_MAP, não deste array). Rótulos de grupo também
   controlam permissão via alocação de colaborador (ver grupoVisivel
   abaixo e colaboradores-admin-store.js/GRUPOS_MODULO) — renomear um
   label aqui exige migrar colaborador_alocacoes junto (feito em 2026-09-03). */
const NAV_GROUPS = [
  { label: "Geral", items: [
    { id: "dashboard", label: "Dashboard", icon: "home" },
    { id: "notificacoes", label: "Notificações", icon: "bell" },
    { id: "decisoes", label: "Central de Decisões", icon: "check" },
    { id: "financeiro", label: "Prazos & Pendências", icon: "dollar", restrict: ["financeiro", "admin"] },
    { id: "inbox", label: "Inbox", icon: "mail" },
  ]},
  /* Leads (Pipeline + Kanban) migrou de "Comercial | Pré-venda" pra cá
     26/09/2026, a pedido do usuário — este era o espaço reservado desde o
     início para o CRM. `colaborador_alocacoes` foi migrado junto (mesmo
     padrão da reorganização de 2026-09-03): todo colaborador que tinha
     "Comercial | Pré-venda" ganhou "CRM" também, senão perderia a
     visibilidade do Leads sem aviso. */
  { label: "CRM", items: [
    { id: "leads", label: "Leads", icon: "flag" },
    /* Visibilidade não depende de `gruposExtras`/alocação de módulo desde 25/12/2026 (issue #1539):
       ver `podeCrmMetas` em `Sidebar`, que segue o acesso real do banco (`crm_acesso()`). */
    { id: "crm-metas", label: "Vendas", icon: "trending" },
    { id: "crm-canais", label: "Canais", icon: "mail" },
    { id: "crm-conversao", label: "Propostas & Conversão", icon: "arrowRight" },
    /* "Metas" (27/12/2026, docs/modulos/02_crm.md 2.7): só a gestão vê, pelo `crmModo` em `Sidebar` (ignora a alocação).
       O id continua "crm-automacao" para não quebrar link; a Automação virou a aba "Lead → Cliente" de Propostas & Conversão. */
    { id: "crm-automacao", label: "Metas", icon: "check" },
    { id: "crm-analise", label: "Análise", icon: "trending" },
  ]},
  /* Só os cadastros mestres de verdade (usados por múltiplos domínios) ficam
     aqui. Produtos, Empresas Instaladoras e Atualização de Custos migraram
     pro domínio que efetivamente os usa. */
  { label: "Cadastros Mestres", items: [
    { id: "cadastro-clientes", label: "Clientes", icon: "users" },
    { id: "cadastro-fornecedores", label: "Fornecedores", icon: "truck" },
  ]},
  { label: "Comercial | Pré-venda", items: [
    { id: "formularios", label: "Formulários", icon: "layers" },
    { id: "controle-cotacoes", label: "Controle de Cotações", icon: "history" },
    { id: "cotacoes-fornecedor", label: "Cotações a Fornecedor", icon: "globe" },
    /* Visibilidade pelo banco (consulta_precos_acesso()), como "Análise": quem não tem a alçada nem a lista restrita não vê o item. */
    { id: "consulta-precos", label: "Consulta de Preços", icon: "search" },
    { id: "propostas", label: "Propostas", icon: "proposal" },
    { id: "contratos-sociais", label: "Contratos Social", icon: "fileText" },
    /* 31/12/2026: veio do antigo grupo Quadros de Comando (é pedido de orçamento). Quem só tem Logística/Fabricação acha pela busca (Ctrl K). */
    { id: "quadros-formularios-respondidos", label: "Formulários Respondidos", icon: "fileText" },
  ]},
  { label: "Financeiro & Preços", items: [
    { id: "cadastro-custos", label: "Atualização de Custos", icon: "calculator" },
    { id: "precificacao", label: "Precificação", icon: "calculator", restrict: ["financeiro", "admin"] },
    { id: "aval-financeiro", label: "Aval Financeiro", icon: "shield", restrict: ["financeiro", "admin"] },
    { id: "boletos-avisos", label: "Boletos Avisos", icon: "mail", emails: ["gelson.simoes@verticalparts.com.br", "diego@verticalparts.com.br", "juliana@verticalparts.com.br"] },
    /* 01/01/2027: Emissão de NF desceu para baixo de Boletos Avisos (pedido do Gelson) e entrou Fiscal & Reforma (5.7). */
    { id: "emissao-nf", label: "Emissão de NF", icon: "fileText", restrict: ["financeiro", "admin"] },
    /* Fiscal & Reforma: só Gelson, Diego e Juliana (pedido do Gelson, 01/01/2027); a trava de verdade é fiscal_reforma_pode() no banco. */
    { id: "fiscal-reforma", label: "Fiscal & Reforma", icon: "calculator", emails: ["gelson.simoes@verticalparts.com.br", "diego@verticalparts.com.br", "juliana@verticalparts.com.br"] },
    /* 01/01/2027: Comissões saiu do Financeiro & Preços (pedido do Gelson). A rota e o código continuam (/adm-financeiro/comissoes);
       o novo lugar no menu está por decidir (docs/modulos/05_financeiro_precos.md, 5.6.10). */
  ]},
  { label: "Contratos & Jurídico", items: [
    { id: "contrato-venda-equipamentos", label: "Contrato Venda de Equipamentos", icon: "fileText" },
    { id: "aval-juridico", label: "Aval Jurídico", icon: "scale" },
    { id: "juridico", label: "Contratos & Minutas", icon: "scale" },
  ]},
  { label: "Suprimentos & Importação", sublabel: "Siscomex & Compras", items: [
    /* Sub-telas da Importação — consolidação de uma solução de importação
       já usada pela equipe (P.I., Embarques, RFQ, IMS), trazida pra dentro
       do VP Gestão em fases. Só P.I. está pronta; as demais entram indentadas
       aqui conforme forem migradas. "Importação" (legado — embarques em
       trânsito + AIS) fica logo após Embarques por decisão do usuário
       (25/08); sobreposição de conteúdo entre as duas telas é assunto
       para outra rodada, não resolvida aqui (Fase 2 da reorganização). */
    { label: "Gestão Importação", subheader: true },
    { id: "gi-painel", label: "Pendentes e a caminho", icon: "ship", indent: true },
    { id: "pi-importacao", label: "P.I.", icon: "fileText", indent: true },
    { id: "rfq-importacao", label: "RFQ", icon: "fileSearch", indent: true },
    { id: "ims-importacao", label: "IMS", icon: "package", indent: true },
    { id: "embarques-importacao", label: "Embarques", icon: "ship", indent: true },
    { id: "embarques-aereo", label: "Embarques Aéreo", icon: "send", indent: true },
    { id: "importacao", label: "Rastreio Marítimo", icon: "ship", indent: true },
    { id: "gi-analise-precos", label: "Análise de Preços", icon: "calculator", indent: true },
    { id: "ncm-catalogo", label: "Catálogo Siscomex", icon: "fileSearch", indent: true },
    { id: "compras", label: "Importação Varejo", icon: "truck" },
    { id: "cotacoes-varejo", label: "Cotações de Varejo", icon: "fileSearch" },
    { id: "pedidos-acompanhamento", label: "Pedidos", icon: "package" },
  ]},
  /* Só o que define/projeta o produto. Vistoria, instalação, entrega e
     documentação saíram daqui — Engenharia parava de ser "gaveta de tudo". */
  { label: "Engenharia & Produto", items: [
    { id: "eng-projeto-elevadores", label: "Projeto de Elevadores", icon: "grid" },
    { id: "eng-configurador", label: "Projeto de Equipamento", icon: "grid" },
    { id: "solicitacoes-produto", label: "Solicitações de Produto", icon: "inbox" },
    { id: "ficha-tecnica", label: "Ficha Técnica", icon: "fileText" },
    { id: "linha-do-tempo", label: "Linha do Tempo da Cotação", icon: "clock" },
  ]},
  /* Novo grupo — execução da obra. "Dossiês de Obras" é a tela que já lista
     as obras e abre o Dossiê de cada uma (ObrasStatusPage, ex-"Status de
     Obras"); só o rótulo mudou pra deixar isso descobrível (Achado 01 da
     auditoria). Vistorias de Obras/Resultado seguem como 2 itens — fundi-los
     numa aba só é Fase 2, não Fase 1. */
  { label: "Obras & Instalação", items: [
    { id: "status-obras", label: "Dossiês de Obras", icon: "building" },
    { id: "vistorias-envio", label: "Vistorias de Obras", icon: "send" },
    { id: "vistorias", label: "Resultado Vistorias de Obras", icon: "history" },
    { id: "instalacao", label: "Instalação em Campo", icon: "hardhat" },
    { id: "mapa-obras", label: "Mapa de Obras", icon: "pin" },
    { id: "checklists-obra", label: "Modelos de Checklist", icon: "layers" },
    { id: "art", label: "ART", icon: "scale" },
  ]},
  /* Novo grupo — fechamento documental/entrega, separado de execução de obra.
     Os 3 itens históricos (Central de Documentos/Data Book & Termo/Entrega
     Final) são telas DIFERENTES, cada uma com sua própria função — nunca
     consolidar num item só sem pedido explícito (já aconteceu, revertido:
     ver "Repositório Documentos" abaixo). "Repositório Documentos" é um 4º
     item NOVO, independente dos outros 3: um upload genérico de qualquer
     documento que a Engenharia ache necessário guardar (ver
     repositorio-documentos.jsx/-store.js), rota própria `repositorio-documentos`. */
  { label: "Entrega & Documentação", items: [
    { id: "central-documentos", label: "Central de Documentos", icon: "fileSearch" },
    { id: "databook", label: "Data Book & Termo", icon: "fileSearch" },
    { id: "handover", label: "Entrega Final", icon: "package" },
    { id: "repositorio-documentos", label: "Repositório Documentos", icon: "upload" },
  ]},
  /* Novo grupo — o ciclo inteiro do parceiro instalador (cadastro → homologação
     → contrato → pagamento) num só lugar. Permissão de edição continua
     separada por item (RH edita homologação, Jurídico edita contrato,
     Financeiro edita pagamento) — só a localização visual mudou. Substitui
     o antigo grupo "RH Operacional" (1 item só). */
  { label: "Parceiros & Instaladores", items: [
    { id: "cadastro-instaladores", label: "Empresas Instaladoras", icon: "hardhat" },
    { id: "rh-homologacao", label: "Homologação de Instaladores", icon: "hardhat" },
    { id: "contrato-instalador", label: "Contrato Instalador", icon: "hardhat" },
    { id: "pagamentos-instalador", label: "Pagamentos a Instaladores", icon: "dollar", restrict: ["financeiro", "engenharia", "admin"] },
    /* Cronograma de Pagamento da Instalação (29/10/2026) — só reagrupa no
       menu (pedido do usuário: mora melhor perto de Pagamentos a
       Instaladores, que já paga a mão de obra por marco físico). Rota,
       URL (/engenharia/cronograma) e `id` de alçada NÃO mudaram, mesmo
       padrão já usado em PCP/MES→Fabricação (17/10) e Matérias-Primas/
       Produtos (18/10) — mudar a URL seria decisão à parte. */
    { id: "cronograma", label: "Cronograma de Pagamento da Instalação", icon: "clock" },
  ]},
  /* Logística e Produção (31/12/2026, pedido do Gelson; docs/modulos/13_fabricacao.md PC-9): junta os antigos grupos Logística
     Interna, Fabricação e Quadros de Comando, na ordem em que o pedido anda. Rotas, URLs, alçadas e alocações NÃO mudaram: `origem`
     é o grupo antigo da tela e decide quem a vê (menu-acesso-calc.js). Fora do menu, mas ainda na busca (Ctrl K) e pelo endereço:
     Carga Máquina (sem roteiro cadastrado). */
  { label: "Logística e Produção", items: [
    { id: "quadros-pedidos", label: "Pedidos com Quadro", icon: "layers", origem: "Quadros de Comando" },
    { id: "separacao", label: "Separação", icon: "layers", origem: "Logística Interna" },
    { id: "quadros-separacao", label: "Separação PV QC", icon: "package", origem: "Quadros de Comando" },
    { id: "quadros-separacao-fab", label: "Separação FAB QC", icon: "package", origem: "Quadros de Comando" },
    { id: "pcp", label: "PCP", icon: "calendar", origem: "Fabricação" },
    { id: "evolucao-fabricacao", label: "Fabricação QC", icon: "history", origem: "Quadros de Comando" },
    { id: "fabricacao-corrimao", label: "Fabricação Corrimão", icon: "history", origem: "Fabricação" },
    { id: "fabricacao-corte", label: "Fabricação Corte", icon: "history", origem: "Fabricação" },
    { id: "expedicao", label: "Expedição", icon: "truck", origem: "Logística Interna" },
    { id: "etiquetas", label: "Etiquetas", icon: "fileText", origem: "Logística Interna" },
    { id: "almoxarifado", label: "Almoxarifado", icon: "package", origem: "Logística Interna" },
    /* Tela única com abas: Itens (Produtos e Matérias-Primas), Estrutura e custo, Simulação, Calculadora de cabos. */
    { id: "cadastro-produtos", label: "Produtos e Estrutura", icon: "package", abas: window.MenuAcesso.ABAS_PRODUTOS_ESTRUTURA },
    { id: "relatorios-pcp", label: "Relatórios", icon: "fileText", origem: "Fabricação" },
  ]},
  { label: "Administração", items: [
    { id: "logs", label: "Logs de Atividade", icon: "history", restrict: ["admin"] },
    { id: "configuracoes", label: "Configurações do Sistema", icon: "settings", restrict: ["admin"] },
  ]},
];

const ROLE_MAP = {
  comercial:   { name: "Comercial",   initials: "CO", title: "Perfil Comercial" },
  engenharia:  { name: "Engenharia",  initials: "EN", title: "Perfil Engenharia" },
  financeiro:  { name: "Financeiro",  initials: "FI", title: "Perfil Financeiro" },
  admin:       { name: "Admin",       initials: "AD", title: "Perfil Admin" },
};

/* "21/07/26 14:32h" — confirma visualmente que a aba está na versão
   publicada mais recente (ver src/version-check.js). */
function formatBuildTime(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const date = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${date} ${time}h`;
}

const GROUPS_LS_KEY = "vp_sidebar_collapsed_groups";

function Sidebar({ route, setRoute, role, collapsed, onToggle }) {
  const emailLogado = String((window.__VP_USER || {}).email || "").toLowerCase();
  /* "emails": item visível só para esses e-mails (organização do menu; a trava de verdade está no banco, Art. 25) */
  /* Boletos Avisos (17/11/2026): aparece para os 3 e-mails fixos OU para quem o banco libera pela grade de alçadas
     (boletos_avisos_pode). Não depende do perfil de visão (role): na 1ª versão dependia e o item sumia para o Financeiro. */
  const [podeBoletos, setPodeBoletos] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    const checar = () => { try { const p = window.BoletosAvisosStore && window.BoletosAvisosStore.pode(); if (p && p.then) p.then(ok => { if (vivo) setPodeBoletos(ok === true); }).catch(() => {}); } catch (e) { /* menu segue sem o item */ } };
    checar();
    window.addEventListener('vpprd:user', checar);
    return () => { vivo = false; window.removeEventListener('vpprd:user', checar); };
  }, [emailLogado]);
  /* Vendas e Metas (25/12/2026, issue #1539): a visibilidade segue o acesso real do banco (crm_acesso() —
     gestão em crm_gestores ou vendedor com e-mail igual ao cadastro no Omie, RLS própria), não a alocação
     de módulo "CRM"/"Comercial | Pré-venda". Mesmo padrão de `podeBoletos` acima: sem isso, quem tem a
     alocação mas não é gestor/vendedor clicava e caía numa tela de bloqueio, e um gestor sem a alocação
     manual não via o item no menu. */
  const [crmModo, setCrmModo] = React.useState(null);
  const podeCrmMetas = Boolean(crmModo);
  React.useEffect(() => {
    let vivo = true;
    const checar = () => { try { const p = window.CrmMetasStore && window.CrmMetasStore.acesso(); if (p && p.then) p.then(modo => { if (vivo) setCrmModo(modo || null); }).catch(() => {}); } catch (e) { /* menu segue sem o item */ } };
    checar();
    window.addEventListener('vpprd:user', checar);
    return () => { vivo = false; window.removeEventListener('vpprd:user', checar); };
  }, [emailLogado]);
  /* Análise (financeira): só quem o banco libera (analise_pode()); ignora alocação de módulo e perfil. */
  const [podeAnalise, setPodeAnalise] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    const checar = () => { if (window.AnaliseAcesso) window.AnaliseAcesso.pode().then((ok) => { if (vivo) setPodeAnalise(ok); }); };
    checar();
    window.addEventListener('vpprd:user', checar);
    return () => { vivo = false; window.removeEventListener('vpprd:user', checar); };
  }, [emailLogado]);
  /* Consulta de Preços: alçada consulta-precos.ver ou lista restrita, decidido no banco; ignora alocação de módulo e perfil. */
  const [podeConsultaPrecos, setPodeConsultaPrecos] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    const checar = () => { if (window.ConsultaPrecosStore) window.ConsultaPrecosStore.acesso().then((a) => { if (vivo) setPodeConsultaPrecos(Boolean(a)); }); };
    checar();
    window.addEventListener('vpprd:user', checar);
    return () => { vivo = false; window.removeEventListener('vpprd:user', checar); };
  }, [emailLogado]);
  const filterVisible = (item) => item.id === "boletos-avisos"
    ? (item.emails.includes(emailLogado) || podeBoletos)
    : item.id === "crm-metas"
    ? podeCrmMetas
    : item.id === "crm-automacao"
    ? crmModo === "gestao"
    : item.id === "crm-analise"
    ? podeAnalise
    : item.id === "consulta-precos"
    ? podeConsultaPrecos
    : ((!item.restrict || item.restrict.includes(role)) && (!item.emails || item.emails.includes(emailLogado)));
  /* Badge de decisões pendentes — o dado já existia em DecisoesStore
     (listarPendentesParaMim, usado por decisoes.jsx), só nunca tinha sido
     plugado no nav. Sidebar já re-renderiza a cada navegação (recebe
     `route`), reaproveita isso pra recalcular ao sair de /decisoes. */
  const [pendentesDecisoes, setPendentesDecisoes] = React.useState(0);
  /* Contador de Notificações: o mesmo hook leve do sino do cabeçalho (sem consulta nova). */
  const naoLidasNotif = window.NotificacoesLidasStore && window.NotificacoesLidasStore.useNaoLidas ? window.NotificacoesLidasStore.useNaoLidas() : 0;
  /* Busca de telas (Ctrl/⌘ K) e interruptores opcionais Vidro/Escuro (05/11/2026) — guardados por navegador;
     padrão = visual de sempre. Aplicados em <html data-vp-vidro / data-vp-escuro> (ver styles/sidebar-busca.css). */
  const [buscaAberta, setBuscaAberta] = React.useState(false);
  const lerFlag = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
  const [vidro, setVidro] = React.useState(() => lerFlag("vp_sidebar_vidro"));
  const [escuro, setEscuro] = React.useState(() => lerFlag("vp_tema_escuro"));
  React.useEffect(() => {
    document.documentElement.dataset.vpVidro = vidro ? "1" : "0";
    try { localStorage.setItem("vp_sidebar_vidro", vidro ? "1" : "0"); } catch {}
  }, [vidro]);
  React.useEffect(() => {
    document.documentElement.dataset.vpEscuro = escuro ? "1" : "0";
    try { localStorage.setItem("vp_tema_escuro", escuro ? "1" : "0"); } catch {}
  }, [escuro]);
  React.useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === "k") {
        e.preventDefault();
        setBuscaAberta(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  React.useEffect(() => {
    const atualizar = () => window.DecisoesStore?.listarPendentesParaMim().then((l) => setPendentesDecisoes(l.length)).catch(() => {});
    atualizar();
    /* Além de a cada navegação: a Central avisa (vp:decisoes) quando algo muda e há uma conferência a cada 3 min,
       para a decisão nova de outra pessoa aparecer no badge sem F5. */
    const t = setInterval(() => { if (!document.hidden) atualizar(); }, 180000);
    window.addEventListener('vp:decisoes', atualizar);
    return () => { clearInterval(t); window.removeEventListener('vp:decisoes', atualizar); };
  }, [route]);
  /* Alocação de módulos (Administração › Configurações) — só filtra grupo
     quando o colaborador tem pelo menos 1 alocação; sem isso, comportamento
     de sempre (mostra tudo, igual antes desta feature existir). "Geral" é
     nav básico e sempre aparece, independente de alocação. */
  const gruposAlocados = (window.__VP_USER || {}).gruposAlocados;
  const filtrarPorAlocacao = Array.isArray(gruposAlocados) && gruposAlocados.length > 0;
  const grupoAlocadoInteiro = (group) => !filtrarPorAlocacao || group.label === "Geral" || group.empty || gruposAlocados.includes(group.label);
  /* Item com `origem` ou `abas` (grupo "Logística e Produção"): quem o vê é decidido em menu-acesso-calc.js, pelos grupos antigos.
     "crm-metas" (25/12/2026, issue #1539) é a exceção: a alocação de módulo não importa, só o acesso real do banco (`podeCrmMetas`). */
  const itemPorAlocacao = (group, item) => item.id === "crm-metas"
    ? podeCrmMetas
    : item.id === "crm-automacao"
    ? crmModo === "gestao"
    : item.id === "crm-analise"
    ? podeAnalise
    : item.id === "consulta-precos"
    ? podeConsultaPrecos
    : window.MenuAcesso.itemLiberado(item, gruposAlocados) ?? grupoAlocadoInteiro(group);
  const grupoVisivel = (group) => grupoAlocadoInteiro(group) || group.items.some((i) => itemPorAlocacao(group, i));
  /* Módulos recolhidos individualmente (clique no título) — persiste por navegador. */
  const [collapsedGroups, setCollapsedGroups] = React.useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem(GROUPS_LS_KEY) || "[]")); }
    catch { return new Set(); }
  });
  const toggleGroup = (label) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      next.has(label) ? next.delete(label) : next.add(label);
      try { localStorage.setItem(GROUPS_LS_KEY, JSON.stringify([...next])); } catch {}
      return next;
    });
  };
  /* Re-renderiza quando a identidade SSO (vpsistema) chega/é confirmada */
  const [, forceUser] = React.useState(0);
  React.useEffect(() => {
    const on = () => forceUser((n) => n + 1);
    window.addEventListener('vpprd:user', on);
    return () => window.removeEventListener('vpprd:user', on);
  }, []);
  /* Re-renderiza quando src/version-check.js confirma a versão publicada */
  const [, forceVersion] = React.useState(0);
  React.useEffect(() => {
    const on = () => forceVersion((n) => n + 1);
    window.addEventListener('vpprd:version', on);
    return () => window.removeEventListener('vpprd:version', on);
  }, []);
  const version = window.__VP_VERSION;
  const versionLabel = version && formatBuildTime(version.buildTime);
  /* Lista da busca = a MESMA filtragem que desenha o menu (perfil + alocação): não mostra tela que a pessoa não vê. */
  const gruposBusca = NAV_GROUPS.filter((g) => grupoVisivel(g)).map((g) => ({ label: g.label, items: window.MenuAcesso.itensDaBusca(g.items.filter((i) => filterVisible(i) && itemPorAlocacao(g, i)), gruposAlocados) }));
  /* Telas que saíram do menu em 31/12/2026: quem já as via continua achando pela busca. */
  const foraDoMenu = window.MenuAcesso.soNaBusca(gruposAlocados, gruposBusca.flatMap((g) => g.items.map((i) => i.id)));
  if (foraDoMenu.length) gruposBusca.push({ label: "Fora do menu", items: foraDoMenu });
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        {collapsed
          ? <img src="/assets/logo-mark-white.png" alt="VerticalParts" className="sidebar__brand-mark"/>
          : <img src="/assets/logo-verticalparts-white.png" alt="VerticalParts" className="sidebar__brand-logo"/>}
      </div>
      <button className="sidebar__collapse" onClick={onToggle} aria-label="Toggle sidebar">
        {collapsed ? <Icon.chevRight size={12}/> : <Icon.chevLeft size={12}/>}
      </button>
      <button type="button" className="sidebar__busca" onClick={() => setBuscaAberta(true)}
        aria-label="Pesquisar telas (Ctrl K)" data-tooltip="Pesquisar telas (Ctrl K)">
        <Icon.search size={15}/><span>Pesquisar telas…</span><kbd>Ctrl K</kbd>
      </button>
      {window.SidebarBusca ? <window.SidebarBusca aberto={buscaAberta} grupos={gruposBusca}
        onFechar={() => setBuscaAberta(false)}
        onEscolher={(r) => { setBuscaAberta(false); setRoute(r.id); }}/> : null}
      <div className="sidebar__scroll">
        {NAV_GROUPS.filter((group) => grupoVisivel(group)).map((group) => {
          const items = group.items.filter((i) => filterVisible(i) && itemPorAlocacao(group, i)).map((i) => window.MenuAcesso.apresentar(i, gruposAlocados));
          /* Seção com `empty: true` é placeholder proposital sem nenhum item —
             mostra o label mesmo assim. Seção comum sem itens visíveis
             (todos ocultados pela role atual) continua oculta por completo. */
          if (!items.length && !group.empty) return null;
          /* Só respeita o recolher por módulo quando a sidebar inteira está expandida —
             no modo ícone (collapsed) os itens continuam visíveis, o rótulo já some por CSS. */
          const isCollapsed = !collapsed && collapsedGroups.has(group.label);
          return (
            <div className={"sidebar__group " + (isCollapsed ? "is-collapsed" : "")} key={group.label}>
              <div className="sidebar__group-head">
                <button type="button" className="sidebar__group-label" onClick={() => toggleGroup(group.label)}
                  aria-expanded={!isCollapsed} title={isCollapsed ? "Expandir módulo" : "Recolher módulo"}>
                  <span className="sidebar__group-label__text">
                    <span>{group.label}</span>
                    {group.sublabel ? <span className="sidebar__group-sublabel">{group.sublabel}</span> : null}
                  </span>
                  <span className="sidebar__group-toggle">
                    <Icon.chevDown size={13}/>
                  </span>
                </button>
                {/* "?" do módulo: irmão do botão de recolher (botão dentro de botão é inválido e o clique recolheria o grupo).
                    Só nos grupos que têm tutorial do módulo (MODULOS_TUTORIAL). Abre o tutorial direto, em nova aba. */}
                {MODULOS_TUTORIAL[group.label] ? (
                  <button type="button" className="sidebar__group-help"
                    aria-label={"Tutorial do módulo " + group.label}
                    title={"Tutorial do módulo " + group.label + " (abre em nova aba)"}
                    onClick={() => window.open('/TreinamentoVP/' + MODULOS_TUTORIAL[group.label] + '/', '_blank', 'noopener')}>?</button>
                ) : null}
              </div>
              {isCollapsed ? null : <>
              {!items.length && group.empty && (
                <div className="nav-item nav-item--empty" style={{ color: 'var(--fg3)', cursor: 'default', fontStyle: 'italic' }}>
                  <span className="nav-item__label">Em breve</span>
                </div>
              )}
              {items.map((item) => {
                /* Rótulo indentado de sub-grupo (ex.: "Gestão Importação" dentro de
                   Importação | Suprimentos) — não navega, só organiza. */
                if (item.subheader) {
                  return (
                    <div className="nav-item nav-item--subheader" key={item.label}
                      style={{ paddingLeft: 34, fontSize: 11, fontWeight: 700, letterSpacing: '.03em',
                        textTransform: 'uppercase', color: 'var(--fg3)', cursor: 'default', marginTop: 2 }}>
                      {item.label}
                    </div>
                  );
                }
                const ItemIcon = React.createElement(Icon[item.icon] || Icon.bolt);
                /* Sem rota própria ainda — anuncia o submódulo sem fingir navegação. */
                if (item.planned) {
                  return (
                    <div className="nav-item nav-item--planned" key={item.label}
                      style={{ color: 'var(--fg3)', cursor: 'default', fontStyle: 'italic' }}
                      data-tooltip={item.label}>
                      <span className="nav-item__icon">{ItemIcon}</span>
                      <span className="nav-item__label">{item.label}</span>
                    </div>
                  );
                }
                return (
                  <button type="button" key={item.id}
                    className={"nav-item " + (item.indent ? "nav-item--indent " : "") + (window.MenuAcesso.itemAtivo(item, route) ? "is-active" : "")}
                    style={item.indent ? { paddingLeft: 34 } : undefined}
                    onClick={() => setRoute(item.destino || item.id)}
                    aria-current={window.MenuAcesso.itemAtivo(item, route) ? "page" : undefined}
                    data-tooltip={item.label}>
                    <span className="nav-item__icon">{ItemIcon}</span>
                    <span className="nav-item__label">{item.label}</span>
                    {(item.id === 'decisoes' ? pendentesDecisoes : item.id === 'notificacoes' ? naoLidasNotif : item.badge)
                      ? <span className="nav-item__badge">{item.id === 'decisoes' ? pendentesDecisoes : item.id === 'notificacoes' ? (naoLidasNotif > 99 ? '99+' : naoLidasNotif) : item.badge}</span> : null}
                  </button>
                );
              })}
              </>}
            </div>
          );
        })}
      </div>
      <div className="sidebar__foot">
        <div className="sidebar__tgls">
          <button type="button" className="sidebar__tgl" role="switch" aria-checked={vidro}
            onClick={() => setVidro((v) => !v)} title="Painel flutuante com efeito de vidro">
            <span>Modo vidro</span><span className="sidebar__tgl-sw"/>
          </button>
          <button type="button" className="sidebar__tgl" role="switch" aria-checked={escuro}
            onClick={() => setEscuro((v) => !v)} title="Escurece a sidebar e o cabeçalho (as telas internas seguem claras)">
            <span>Tema escuro</span><span className="sidebar__tgl-sw"/>
          </button>
        </div>
        <div className="sidebar__user">
          {window.AvatarColaborador
            ? <window.AvatarColaborador src={(window.__VP_USER || {}).avatarUrl} nome={(window.__VP_USER || {}).nome || (ROLE_MAP[role] || {}).name}/>
            : <div className="avatar">{(window.__VP_USER || {}).iniciais || (ROLE_MAP[role] || {}).initials || "VP"}</div>}
          <div className="sidebar__user-info">
            <div className="sidebar__user-name">{(window.__VP_USER || {}).nome || (ROLE_MAP[role] || {}).name || "VP Gestão"}</div>
            <div className="sidebar__user-role" title={(window.__VP_USER || {}).email || ""}>
              {(window.__VP_USER || {}).email || (ROLE_MAP[role] || {}).title || "Sistema"}
            </div>
          </div>
          <span className="chev" style={{ color: "var(--vp-gray-500)" }}><Icon.chevUp size={14}/></span>
        </div>
        <div className="sidebar__version" title={version ? `commit ${version.commit}` : 'Aguardando confirmação da versão…'}>
          {versionLabel ? `Última atualização: ${versionLabel}` : 'Verificando versão…'}
        </div>
      </div>
    </aside>
  );
}

const BREADCRUMB_MAP = {
  dashboard:     { module: "Dashboard", page: "Visão Geral", icon: "home" },
  notificacoes:  { module: "Notificações", page: "Central de Alertas", icon: "bell" },
  inbox:         { module: "Geral", page: "Inbox", icon: "mail" },
  decisoes:      { module: "Geral", page: "Central de Decisões", icon: "check" },
  leads:         { module: "CRM", page: "Leads", icon: "flag" },
  "lead-detail": { module: "CRM", page: "Detalhe de Lead", icon: "flag" },
  "crm-canais":     { module: "CRM", page: "Canais", icon: "mail" },
  "crm-conversao":  { module: "CRM", page: "Propostas & Conversão", icon: "arrowRight" },
  "crm-automacao":  { module: "CRM", page: "Metas", icon: "check" },
  "crm-metas":      { module: "CRM", page: "Vendas", icon: "trending" },
  "crm-analise":    { module: "CRM", page: "Análise", icon: "trending" },
  formularios:   { module: "Comercial", page: "Formulários", icon: "layers" },
  "formulario-elevador": { module: "Comercial", page: "Formulário — Elevador", icon: "layers" },
  "formulario-escada": { module: "Comercial", page: "Formulário — Escada Rolante", icon: "layers" },
  "formulario-esteira": { module: "Comercial", page: "Formulário — Esteira Rolante", icon: "layers" },
  "formulario-quadro-comando": { module: "Comercial", page: "Quadro de Comando", icon: "layers" },
  "controle-cotacoes":   { module: "Comercial", page: "Controle de Cotações", icon: "history" },
  "cotacao-quadro-comando": { module: "Comercial", page: "Cotação Quadro de Comando", icon: "grid" },
  "contratos-sociais": { module: "Comercial", page: "Contratos Social", icon: "fileText" },
  "cotacoes-fornecedor": { module: "Financeiro", page: "Cotações a Fornecedor", icon: "globe" },
  "cotacao-fornecedor-detail": { module: "Comercial", page: "Detalhe de Cotação", icon: "globe" },
  "consulta-precos": { module: "Comercial", page: "Consulta de Preços", icon: "search" },
  precificacao:  { module: "Comercial", page: "Precificação", icon: "calculator" },
  propostas:     { module: "Comercial", page: "Propostas", icon: "proposal" },
  "proposta-editor": { module: "Comercial", page: "Editor de Proposta", icon: "proposal" },
  "dossier-obra":  { module: "Engenharia", page: "Dossiê da Obra", icon: "briefcase" },
  "status-obras":  { module: "Obras & Instalação", page: "Dossiês de Obras", icon: "building" },
  "linha-do-tempo": { module: "Engenharia", page: "Linha do Tempo da Cotação", icon: "clock" },
  "central-documentos": { module: "Entrega & Documentação", page: "Central de Documentos", icon: "fileSearch" },
  "repositorio-documentos": { module: "Engenharia", page: "Repositório Documentos", icon: "upload" },
  juridico:      { module: "Jurídico", page: "Contratos & Minutas", icon: "scale" },
  "aval-juridico": { module: "Jurídico", page: "Aval Jurídico", icon: "scale" },
  "contrato-editor": { module: "Jurídico", page: "Editor de Contrato", icon: "fileText" },
  "contrato-venda-equipamentos": { module: "Jurídico", page: "Contrato Venda de Equipamentos", icon: "fileText" },
  "contrato-instalador":         { module: "Jurídico", page: "Contrato Instalador", icon: "hardhat" },
  "cadastro-clientes":     { module: "Cadastros", page: "Clientes", icon: "users" },
  "cadastro-fornecedores": { module: "Cadastros", page: "Fornecedores", icon: "truck" },
  "cadastro-materias-primas": { module: "Fabricação", page: "Matérias-Primas", icon: "layers" },
  "cadastro-produtos": { module: "Fabricação", page: "Produtos", icon: "package" },
  engenharia:    { module: "Engenharia", page: "Engenharia", icon: "ruler" },
  "ncm-catalogo": { module: "Importação", page: "Catálogo Siscomex", icon: "fileSearch" },
  "cadastro-instaladores": { module: "Cadastros", page: "Empresas Instaladoras", icon: "hardhat" },
  "cadastro-custos": { module: "Cadastros", page: "Atualização de Custos", icon: "calculator" },
  "ncm-kanban": { module: "Engenharia", page: "Solicitações NCM", icon: "fileSearch" },
  "ncm-detail": { module: "Engenharia", page: "Detalhe da Solicitação NCM", icon: "fileSearch" },
  "eng-projeto-elevadores": { module: "Engenharia", page: "Projeto de Elevadores", icon: "grid" },
  "eng-configurador": { module: "Engenharia", page: "Projeto de Equipamento", icon: "grid" },
  "solicitacoes-produto": { module: "Engenharia", page: "Solicitações de Produto", icon: "inbox" },
  "ficha-tecnica":   { module: "Engenharia", page: "Ficha Técnica", icon: "fileText" },
  importacao:    { module: "Importação", page: "Gestão Importação — Rastreio Marítimo (AIS)", icon: "ship" },
  "pi-importacao": { module: "Importação", page: "Gestão Importação — P.I.", icon: "fileText" },
  "rfq-importacao": { module: "Importação", page: "Gestão Importação — RFQ", icon: "fileSearch" },
  "ims-importacao": { module: "Importação", page: "Gestão Importação — IMS", icon: "package" },
  "embarques-importacao": { module: "Importação", page: "Gestão Importação — Embarques", icon: "ship" },
  "embarques-aereo": { module: "Importação", page: "Gestão Importação — Embarques Aéreo", icon: "send" },
  "gi-painel": { module: "Importação", page: "Compras: pendentes e a caminho", icon: "ship" },
  "gi-analise-precos": { module: "Importação", page: "Gestão Importação — Análise de Preços", icon: "calculator" },
  "pedidos-acompanhamento": { module: "Suprimentos", page: "Pedidos", icon: "package" },
  "importacao-detail":        { module: "Importação", page: "Gestão Importação — Detalhe de Embarque", icon: "ship" },
  "importacao-rastreamento":  { module: "Importação", page: "Gestão Importação — Rastreamento de Navios", icon: "mapIcon" },
  compras:       { module: "Logística", page: "Importação Varejo", icon: "truck" },
  "cotacoes-varejo": { module: "Suprimentos", page: "Cotações de Varejo", icon: "fileSearch" },
  almoxarifado: { module: "Logística", page: "Almoxarifado", icon: "package" },
  "carga-maquina": { module: "Logística", page: "Carga Máquina", icon: "calculator" },
  "montagem-produto": { module: "Logística", page: "Montagem do Produto", icon: "layers" },
  "evolucao-fabricacao": { module: "Quadros de Comando", page: "Fabricação QC", icon: "history" },
  "fabricacao-corrimao": { module: "Logística", page: "Fabricação Corrimão", icon: "history" },
  "fabricacao-corte": { module: "Logística", page: "Fabricação Corte", icon: "history" },
  "quadros-pedidos": { module: "Quadros de Comando", page: "Pedidos com Quadro", icon: "layers" },
  "quadros-formularios-respondidos": { module: "Quadros de Comando", page: "Formulários Respondidos", icon: "fileText" },
  "quadros-separacao": { module: "Quadros de Comando", page: "Separação PV QC", icon: "package" },
  "quadros-separacao-fab": { module: "Quadros de Comando", page: "Separação FAB QC", icon: "package" },
  "quadros-calculadora-cabos": { module: "Quadros de Comando", page: "Calculadora de Cabos", icon: "bolt" },
  "simulacao-producao": { module: "Logística", page: "Simulação", icon: "history" },
  "relatorios-pcp": { module: "Logística", page: "Relatórios", icon: "fileText" },
  expedicao: { module: "Logística", page: "Expedição", icon: "truck" },
  separacao: { module: "Logística", page: "Separação", icon: "layers" },
  etiquetas: { module: "Logística", page: "Etiquetas", icon: "fileText" },
  "emissao-nf": { module: "Financeiro", page: "Emissão de NF", icon: "fileText" },
  "fiscal-reforma": { module: "Financeiro", page: "Fiscal & Reforma", icon: "calculator" },
  "boletos-avisos": { module: "Financeiro", page: "Boletos Avisos", icon: "mail" },
  pcp:           { module: "Logística", page: "PCP — Planejamento e Controle da Produção", icon: "calendar" },
  mes:           { module: "Logística", page: "MES — Sistema de Execução da Manufatura", icon: "settings" },
  "mes-cadastros": { module: "Logística", page: "MES — Cadastros do chão de fábrica", icon: "layers" },
  "vistorias-envio": { module: "Obras & Instalação", page: "Vistorias de Obras", icon: "send" },
  vistorias:     { module: "Obras & Instalação", page: "Resultado Vistorias de Obras", icon: "history" },
  instalacao:    { module: "Obras & Instalação", page: "Instalação em Campo", icon: "hardhat" },
  "mapa-obras":  { module: "Obras & Instalação", page: "Mapa de Obras", icon: "pin" },
  "checklists-obra": { module: "Obras & Instalação", page: "Modelos de Checklist", icon: "layers" },
  art:           { module: "Obras & Instalação", page: "ART de Instalação", icon: "scale" },
  cronograma:    { module: "Parceiros & Instaladores", page: "Cronograma de Pagamento da Instalação", icon: "clock" },
  databook:      { module: "Entrega & Documentação", page: "Data Book & Termo", icon: "fileSearch" },
  handover:      { module: "Entrega & Documentação", page: "Entrega Final", icon: "package" },
  financeiro:    { module: "Financeiro", page: "Prazos & Pendências", icon: "dollar" },
  "aval-financeiro": { module: "Financeiro", page: "Aval Financeiro", icon: "shield" },
  comissoes:     { module: "Financeiro", page: "Comissões", icon: "award" },
  "pagamentos-instalador": { module: "Financeiro", page: "Pagamentos a Instaladores", icon: "dollar" },
  "rh-homologacao": { module: "RH Operacional", page: "Homologação de Instaladores", icon: "hardhat" },
  logs: { module: "Admin", page: "Logs de Atividade", icon: "history" },
  configuracoes: { module: "Admin", page: "Configurações", icon: "settings" },
};
// Exposto pra src/router.js montar o prefixo de módulo na URL (Fase 1
// da roteirização, issue #279) sem duplicar este mapa.
window.BREADCRUMB_MAP = BREADCRUMB_MAP;

/* Nome do grupo mostrado no topo da tela, quando difere de `module` (que decide o 1º segmento da URL e por isso não muda). */
function grupoExibido(route, bc) {
  const g = NAV_GROUPS.find((x) => x.label === "Logística e Produção");
  if (route === "carga-maquina" || g.items.some((i) => window.MenuAcesso.itemAtivo(i, route))) return g.label;
  if (route === "quadros-formularios-respondidos") return "Comercial";
  return bc.module;
}

/* Rota "home" de cada módulo do breadcrumb — usada pra tornar o segmento
   do meio clicável (ex.: clicar em "Engenharia" volta pro landing da Engenharia). */
const MODULE_HOME = {
  "Dashboard": "dashboard",
  "Notificações": "notificacoes",
  "Cadastros": "cadastro-clientes",
  "Comercial": "formularios",
  "CRM": "leads",
  "Jurídico": "juridico",
  "Engenharia": "eng-projeto-elevadores", // o antigo hub "engenharia" saiu do menu (30/10/2026, nenhum dado em `projetos`)
  "RH Operacional": "rh-homologacao",
  "Logística": "compras",
  "Logística e Produção": "quadros-pedidos",
  "Importação": "gi-painel",
  "Obras & Instalação": "status-obras",
  "Entrega & Documentação": "central-documentos",
  "Parceiros & Instaladores": "cadastro-instaladores",
  "Financeiro": "financeiro",
  "Admin": "logs",
};

/* Ajuda contextual por rota — texto curto do que a tela faz / próximos passos. */
const HELP_TOPICS = {
  "checklists-obra": "Modelos do checklist que o montador responde no Diário de Obra. Crie, copie ou edite (tarefas e peso de cada uma). Para usar numa obra: Dossiê, aba Acompanhamento de Obra, escolha o modelo. Ali também se marca \"Não se aplica\" e se incluem tarefas só daquela obra. Mudar um modelo não altera obras já criadas.",
  "mapa-obras": "Duas abas. Mapa: amarelo = em andamento, verde = concluída, azul = aguardando os equipamentos; passe o mouse sobre um ponto para ver a obra (em andamento: status e quem está instalando) e clique para abrir o Dossiê. A posição vem do endereço da obra no Dossiê (sem endereço, centro da cidade). Evolução dos equipamentos: uma linha do tempo por equipamento (obra aberta, saída da fábrica, chegada ao Brasil e na obra, início, 50%, 75%, conclusão e entrega), com datas reais, previstas e a etapa atual; \"Ver no mapa\" leva ao ponto da obra.",
  "mes-cadastros": "A base do chão de fábrica (MES). Frentes: as linhas de produção (quadro, fiação, botoeiras, cabos de aço…). Postos: as bancadas e máquinas de cada frente (são os mesmos recursos da Carga Máquina, agora ligados a uma frente). Etapas modelo: as etapas que toda OP nova herda, com tipo (produção ou inspeção) e nº de operadores. Jornada: o horário normal da fábrica. Operadores: o posto onde cada colaborador costuma trabalhar. Nada é apagado: itens saem de uso ao serem desativados.",
  dashboard: "Visão geral do dia: KPIs, tarefas de hoje, projetos em andamento (Gantt/Lista/Kanban) e alertas críticos. Os cartões seguem o seu departamento e o que a sua alçada permite; se algum não aparece, peça ao administrador em Administração › Alçadas.",
  notificacoes: "Seu painel de avisos: o sistema escreve aqui quando algo importante acontece (proposta aprovada, decisão esperando por você, prazo vencido, resposta por e-mail). Um aviso só informa: para agir, clique em Abrir origem e resolva na tela certa. Marcar como lida e Arquivar valem só para você; em Arquivadas fica o que você guardou; Preferências escolhe o que aparece para você aqui e no sino. Os avisos somem sozinhos (informativos em 14 dias, os demais em 45).",
  decisoes: "Pedidos de aprovação que vêm de outras telas (envio de proposta, desconto, compra, montador). Em Pendentes está o que espera por você: leia o cartão, use Ver documento para conferir e depois Aprovar ou Reprovar (a reprovação pede o motivo). Em Decididas fica o histórico. “Bloqueada” quer dizer que depende de outra decisão ser aprovada antes.",
  leads: "O pipeline de possíveis clientes, na lista ou no quadro Kanban. O lead guarda só a identificação do cliente (prédio, contato, telefone, e-mail, CNPJ/CPF); o equipamento é escolhido depois, no Formulário, que o lead abre com os dados já preenchidos. Ao digitar o CNPJ, o sistema consulta o Omie (só leitura) e mostra se o cliente já existe. Use Qualificar → Dossier para criar o Dossiê da obra (um só por lead). O lead vira Convertido quando a proposta é assinada (ou quando você muda o status) e passa a entrar nos indicadores.",
  "crm-canais": "As formas de falar com um lead: aqui o CRM oferece o WhatsApp, com um clique e mensagem de apresentação pronta. A lista traz os leads ativos que têm telefone ou e-mail, do mais novo para o mais antigo; clicar na linha abre o detalhe do lead. Esta tela só consulta e chama: ela não cadastra nem edita leads (use Leads) e não envia e-mails (o e-mail é feito pelo Inbox).",
  "crm-conversao": "De onde vêm os seus leads: a tela conta quantos leads ativos foram capturados e mostra, com uma barra para comparar, quantos vieram de cada origem (indicação, site, evento, LinkedIn…). Lead sem origem entra em \"Não informado\"; os excluídos não contam; o formulário do site verticalparts.com.br cria o lead sozinho e ele passa a contar aqui. É uma tela só de consulta: a origem é escolhida por quem cadastra o lead, na tela Leads. Na aba Lead → Cliente fica a regra que cadastra como cliente o lead convertido, com a lista dos convertidos e o botão Vincular agora para os que ficaram sem vínculo.",
  "crm-automacao": "Só para a gestão: as metas do ano (empresa, famílias e vendedores) contra o que foi vendido. Executivo mostra os cartões com a situação em cinco cores (do Crítico ao Excelente, sempre com o texto), o gráfico do ano, o ritmo do mês com o alvo por dia útil e a cobertura das propostas abertas; Vendedores mostra a árvore empresa → família → vendedor e a contribuição de cada um; Cadastro é onde se digitam as metas (sempre com motivo), a rampa do vendedor novo e os indicadores lançados à mão. Clique em qualquer número para ver de onde ele vem. O vínculo Lead → Cliente que ficava aqui está em Propostas & Conversão.",
  "crm-metas": "Vendas lidas do Omie contra as metas do mês. A gestão vê tudo; o vendedor vê só as próprias vendas e a própria meta. A pílula no topo abre um calendário \"De/Até\" com atalhos (Mês atual, Mês anterior, Últimos 7/30 dias, Trimestre atual, Ano atual, 2025 inteiro) — escolha qualquer período e os indicadores, a curva (com o ritmo da meta em dias úteis), os rankings, o mapa e a lista se ajustam a ele; fora de um mês fechado, \"Meta atingida\" mostra que não há meta para somar num recorte parcial. A gestão digita as metas na tela Metas (Cadastro); aqui o bloco Contribuição para a meta mostra quanto cada vendedor já fez da meta, a projeção pelo ritmo e a cobertura das propostas abertas; o botão Marcar pendente tira da conta a venda com pagamento ou crédito pendente; a coluna Recebimento marca \"Incompleto\" quando falta título no hub.",
  "crm-analise": "Como está o funil de leads: a tela mostra quatro indicadores (total de leads, convertidos, taxa de conversão e sem retorno), quantos leads estão em cada status do funil e quantos cada responsável tem. Conta apenas os leads cadastrados no sistema (não é análise de site nem de anúncios) e é só de consulta: para mudar um número, atualize o lead na tela Leads.",
  "cadastro-clientes": "O cadastro dos clientes da empresa: pesquise na lista, cadastre um cliente novo, edite e abra o histórico dele (leads, obras e score de relacionamento). O CNPJ/CPF é conferido ao salvar e precisa combinar com o tipo escolhido (CPF para Pessoa Física, CNPJ para Pessoa Jurídica). Exclua com cuidado.",
  "cadastro-fornecedores": "O cadastro dos fornecedores: pesquise e filtre por categoria, veja a avaliação em estrelas, cadastre um fornecedor novo (escolhendo as categorias), edite e avalie com nota e comentário. O CNPJ/CPF é conferido ao salvar.",
  "cadastro-materias-primas": "Tela só de consulta: as matérias-primas vêm do Omie. Pesquise por código ou descrição, filtre por família e leia cada coluna (NCM, peso, endereço). Se um dado estiver errado, a correção é feita no Omie, não aqui.",
  "cotacoes-varejo": "Os lotes de cotação que o comprador pediu na Importação Varejo. Abra um lote, convide fornecedores já cadastrados e envie o link; cada um responde com preço por faixa de quantidade, prazo e MOQ. No mapa comparativo digite quanto comprar de cada fornecedor (pode dividir, e pode ser mais ou menos que o pedido) e aprove: só então a requisição vai ao Omie.",
  "cadastro-produtos": "Tela só de consulta: os produtos vêm do Omie. Pesquise por código ou descrição, filtre por família e leia cada coluna; o código do produto abre a Montagem do Produto. Se um dado estiver errado, a correção é feita no Omie, não aqui.",
  formularios: "Formulários de intake por tipo de equipamento. O de Elevador coleta os dados que alimentam cotação e precificação.",
  "formulario-elevador": "Formulário de coleta de dados do elevador, da escada ou da esteira. Escolha o cliente, informe a obra e cadastre cada equipamento: o rascunho sempre salva, e os campos com * são obrigatórios para enviar a cotação (o que faltar acende em vermelho). Com o formulário salvo, use Enviar cotação a fornecedores. O botão Link p/ cliente preencher deixa o próprio cliente preencher. Trocar o Tipo de equipamento do 1º card muda o endereço na barra do navegador (elevador/escada/esteira) — é a mesma tela.",
  "formulario-escada": "Mesmo formulário de coleta de dados do elevador — aberto já com Escada Rolante selecionada no 1º equipamento. Preencha a Aplicação/Uso, o Desnível Vertical e os demais parâmetros da planilha técnica; o resto segue igual (cliente, obra, envio ao fornecedor).",
  "formulario-esteira": "Mesmo formulário de coleta de dados do elevador — aberto já com Esteira Rolante selecionada no 1º equipamento. Preencha a Aplicação/Uso, o Desnível Vertical e os demais parâmetros da planilha técnica; o resto segue igual (cliente, obra, envio ao fornecedor).",
  "cotacoes-fornecedor": "Cotações enviadas aos fornecedores (Glarie/Seloon…). Acompanhe status, tratativas e a decisão de compra.",
  precificacao: "Precificação a partir da cotação respondida. Só libera depois da Análise Técnica aprovada.",
  propostas: "Propostas comerciais geradas da precificação aprovada. Editor com PDF de 18 páginas para Elevador.",
  engenharia: "Projetos de engenharia, configurador e catálogo NCM.",
  "ncm-catalogo": "Catálogo de produtos para cadastro no Siscomex/Duimp. Use 'Solicitações NCM' para a fila de pendências.",
  "ncm-kanban": "Fila de solicitações NCM por status. Abra um produto para ver a ficha e exportar para o LogComex.",
  juridico: "Contratos e minutas. O contrato de venda nasce da proposta aprovada; contrato do instalador exige homologação.",
  importacao: "Embarques, rastreamento de navios (AIS) e inbox. Vincule o embarque à obra do Dossiê.",
  inbox: "A caixa de e-mail compartilhada da empresa (suporte@vpsistema.com): nela chegam as respostas de fornecedores e clientes, e dela saem as cotações, propostas e contratos enviados pelo sistema. A faixa “Precisa de você” mostra o que pede ação; a etiqueta amarela é só uma sugestão do sistema (assunto, área e prioridade). Cada e-mail tem um responsável, e Atribuir passa o e-mail para outra pessoa. Vincule o e-mail à cotação para ele entrar no histórico dela. Organize com estrela, marcadores, arquivar, suspender e spam, e pesquise na caixa de cima. O que você vê e faz depende das suas alçadas. Excluir só tira o e-mail da lista do sistema: ele continua na caixa real.",
  financeiro: "Painel de controle de prazos: cada cotação percorre uma sequência de etapas (do Formulário ao Pós-venda); cada etapa nasce sozinha quando a anterior termina, tem um prazo e fecha sozinha quando a ação acontece na tela de origem. Os prazos contam só de segunda a sexta (exceto a espera do cliente e o embarque). Clique numa etapa para abrir o documento real. Só duas ações dependem de uma pessoa: Boleto pago e Dar Aval; Fechar com motivo encerra uma cotação parada, e Exportar fluxo baixa as etapas em planilha. Todo dia útil, às 7h20, um resumo das etapas vencidas chega em Notificações.",
  "rh-homologacao": "Homologação de parceiros instaladores e controle documental (NRs, ASO, PGR…).",
};

/* Tutoriais passo a passo publicados em /TreinamentoVP/<pasta>/ (páginas HTML geradas por outra sessão do Claude;
   ver CLAUDE.md, seção "Tutoriais"). Tutorial novo = uma linha aqui: rota do app → pasta.
   Rota sem linha: o item "Treinamento" do menu "?" (src/ajuda-suporte.jsx) aparece apagado ("em breve"). */
const TUTORIAIS = {
  "mapa-obras": "obras-instalacao/mapa-de-obras",
  "checklists-obra": "obras-instalacao/modelos-de-checklist",
  "dossier-obra": "obras-instalacao/acompanhamento-de-obra",
  dashboard: "geral/dashboard",
  decisoes: "geral/central-de-decisoes",
  notificacoes: "geral/notificacoes",
  financeiro: "geral/prazos-e-pendencias",   // a rota interna continua `financeiro`; só o rótulo do menu virou "Prazos & Pendências"
  inbox: "geral/inbox",
  leads: "crm/leads",
  "crm-canais": "crm/canais",
  "crm-conversao": "crm/conversao",
  "crm-automacao": "crm/automacao",
  "crm-analise": "crm/analise",
  "crm-metas": "crm/metas",
  "cadastro-clientes": "cadastros-mestres/clientes",
  "cadastro-fornecedores": "cadastros-mestres/fornecedores",
  "cadastro-materias-primas": "cadastros-mestres/materias-primas",
  "cadastro-produtos": "cadastros-mestres/produtos",
  "cadastro-custos": "financeiro-precos/atualizacao-de-custos",
  precificacao: "financeiro-precos/precificacao",
  "aval-financeiro": "financeiro-precos/aval-financeiro",
  comissoes: "financeiro-precos/comissoes",
  "aval-juridico": "contratos-juridico/aval-juridico",
  "contrato-venda-equipamentos": "contratos-juridico/contrato-venda-equipamentos",
  juridico: "contratos-juridico/contratos-minutas",
  "contrato-instalador": "parceiros-instaladores/contrato-instalador",
  formularios: "comercial-pre-venda/formularios",
  "formulario-elevador": "comercial-pre-venda/formulario-de-equipamento",
  "formulario-escada": "comercial-pre-venda/formulario-de-equipamento",
  "formulario-esteira": "comercial-pre-venda/formulario-de-equipamento",
  "controle-cotacoes": "comercial-pre-venda/controle-de-cotacoes",
  "cotacoes-fornecedor": "comercial-pre-venda/cotacoes-a-fornecedor",
  "cotacao-fornecedor-detail": "comercial-pre-venda/cotacao-a-fornecedor-detalhe",
  "cotacao-quadro-comando": "comercial-pre-venda/cotacao-quadro-comando",
  propostas: "comercial-pre-venda/propostas",
  "contratos-sociais": "comercial-pre-venda/contratos-sociais",
};

/* Tutorial do MÓDULO (grupo do menu lateral, ex.: "Geral", que aninha várias telas): rótulo do grupo em NAV_GROUPS → pasta em
   /TreinamentoVP/. Grupo com linha aqui ganha um "?" no título do grupo (ao lado da setinha de recolher) que abre o tutorial
   direto, em nova aba. O rótulo é a chave porque é ele que `NAV_GROUPS` usa para permissão. Grupo sem linha: sem "?". */
const MODULOS_TUTORIAL = {
  "Geral": "geral",
  "CRM": "crm",
  "Cadastros Mestres": "cadastros-mestres",
  "Comercial | Pré-venda": "comercial-pre-venda",
  "Financeiro & Preços": "financeiro-precos",
};

/* Nome da tela como aparece no menu lateral (NAV_GROUPS). (O BREADCRUMB_MAP ganhou a rota `decisoes` em 04/10/2026 — issue #654 —,
   mas o nome do menu continua sendo a fonte certa para o formulário de feedback.) */
function nomeDaTela(route, bc) {
  for (const g of NAV_GROUPS) for (const it of (g.items || [])) if (it.id === route) return it.label;
  return (bc && bc.page) || "VP Gestão";
}

/* Busca global — consulta leads/projetos/contratos/embarques no Supabase e
   deep-linka pro registro (mesmo objeto que as listas passam via select('*')). */
async function runGlobalSearch(term) {
  const sb = window.__VP_SB && window.__VP_SB.sb;
  if (!sb) return { error: true };
  const clean = term.replace(/[,%()]/g, " ").trim();
  if (!clean) return { groups: [] };
  const like = "%" + clean + "%";
  const safe = (p) => p.then((r) => r).catch(() => ({ data: [], error: true }));
  const [L, P, C, E] = await Promise.all([
    safe(sb.from("leads").select("*").is("excluido_em", null).or(`building.ilike.${like},contact.ilike.${like},email.ilike.${like}`).limit(6)),
    safe(sb.from("projetos").select("*").or(`name.ilike.${like},client.ilike.${like}`).limit(6)),
    safe(sb.from("contratos_venda_equipamentos").select("*").ilike("client", like).limit(6)),
    safe(sb.from("embarques").select("*").or(`client.ilike.${like},vessel.ilike.${like},bl.ilike.${like},container_number.ilike.${like}`).limit(6)),
  ]);
  const groups = [];
  const push = (module, rows, mapFn) => {
    const items = (rows || []).map(mapFn).filter((it) => it.title);
    if (items.length) groups.push({ module, items });
  };
  push("Leads", L.data, (l) => ({ id: l.id, title: l.building, sub: l.contact || l.status, route: "lead-detail", subsel: l }));
  push("Projetos", P.data, (p) => ({ id: p.id, title: p.name || p.client, sub: p.client || p.current_phase, route: "status-obras", subsel: null }));
  push("Contratos", C.data, (c) => ({ id: c.id, title: c.client, sub: c.status, route: "contrato-editor", subsel: c }));
  push("Embarques", E.data, (e) => ({ id: e.id, title: e.client, sub: e.vessel || e.bl || e.container_number, route: "importacao-detail", subsel: e }));
  return { groups };
}

function GlobalSearch({ onNavigate }) {
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [groups, setGroups] = React.useState([]);
  const [err, setErr] = React.useState(false);
  const boxRef = React.useRef(null);
  const reqRef = React.useRef(0);

  React.useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setGroups([]); setLoading(false); setErr(false); return; }
    setLoading(true); setErr(false);
    const myReq = ++reqRef.current;
    const t = setTimeout(async () => {
      const res = await runGlobalSearch(term);
      if (myReq !== reqRef.current) return; // descarta resposta obsoleta
      setLoading(false);
      if (res.error) { setErr(true); setGroups([]); return; }
      setGroups(res.groups);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const go = (r) => { setOpen(false); setQ(""); setGroups([]); onNavigate(r.route, r.subsel); };
  const total = groups.reduce((s, g) => s + g.items.length, 0);
  const showPanel = open && q.trim().length >= 2;

  return (
    <div className="header__search-wrap" ref={boxRef}>
      <div className="header__search">
        <Icon.search size={14} color="var(--fg3)"/>
        <input placeholder="Buscar leads, projetos, contratos, embarques…"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}/>
        {q ? <button className="header__search-clear" aria-label="Limpar busca" onClick={() => { setQ(""); setGroups([]); }}>×</button> : null}
      </div>
      {showPanel && (
        <div className="gsearch-panel" role="listbox">
          {loading && <div className="gsearch-empty">Buscando…</div>}
          {!loading && err && <div className="gsearch-empty">Não foi possível buscar agora. Verifique a conexão.</div>}
          {!loading && !err && total === 0 && <div className="gsearch-empty">Nada encontrado para “{q.trim()}”.</div>}
          {!loading && !err && groups.map((g) => (
            <div key={g.module} className="gsearch-group">
              <div className="gsearch-group__label">{g.module}</div>
              {g.items.map((r) => (
                <button key={r.route + "-" + r.id} className="gsearch-item" onClick={() => go(r)}>
                  <span className="gsearch-item__title">{r.title}</span>
                  {r.sub ? <span className="gsearch-item__sub">{r.sub}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* Dropdown compacto pra trocar o perfil ativo — antes eram 4 botões fixos
   sempre visíveis, competindo por espaço com a busca (ver header__search). */
function RoleSwitch({ role, setRole }) {
  const [open, setOpen] = React.useState(false);
  const boxRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const current = ROLE_MAP[role] || ROLE_MAP.admin;
  return (
    <div className="role-dropdown" ref={boxRef} title="Trocar perfil ativo">
      <button type="button" className="role-dropdown__trigger" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="role-dropdown__label">Visualizando como</span>
        <span className="role-dropdown__value">{current.name}</span>
        <Icon.chevDown size={12}/>
      </button>
      {open && (
        <div className="role-dropdown__menu" role="listbox">
          {Object.keys(ROLE_MAP).map((key) => (
            <button type="button" key={key}
              className={"role-dropdown__option " + (role === key ? "is-active" : "")}
              onClick={() => { setRole(key); setOpen(false); }}>
              {ROLE_MAP[key].name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* Sino do cabeçalho: contador REAL de não lidas (antes era um ponto vermelho fixo, sempre aceso). Mesma fonte e mesmas
   regras da Central (NotificacoesLidasStore.useNaoLidas: destinatário, arquivadas e Preferências). Sem não lidas, sem ponto. */
function SinoNotificacoes({ onClick }) {
  const n = window.NotificacoesLidasStore && window.NotificacoesLidasStore.useNaoLidas ? window.NotificacoesLidasStore.useNaoLidas() : 0;
  return (
    <button className="header__btn" data-tip={n ? `Notificações (${n} não lida${n > 1 ? 's' : ''})` : 'Notificações'} aria-label={n ? `${n} notificações não lidas` : 'Notificações'} onClick={onClick}>
      <Icon.bell size={16}/>
      {n > 0 && <span style={{ position: 'absolute', top: -6, right: -6, minWidth: 16, height: 16, padding: '0 4px', borderRadius: 8, background: 'var(--vp-danger)', color: '#fff', fontSize: 10, fontWeight: 700, lineHeight: '16px', textAlign: 'center', border: '1.5px solid #fff' }}>{n > 99 ? '99+' : n}</span>}
    </button>
  );
}

function Header({ route, role, setRole, onSearch, onNavigate }) {
  const bc = BREADCRUMB_MAP[route] || BREADCRUMB_MAP.dashboard;
  const dadosVisao = window.DashboardVisaoStore ? window.DashboardVisaoStore.useVisao() : null;
  const podeTrocarVisao = !dadosVisao || dadosVisao.semDados || dadosVisao.ehAdmin;
  const grupo = grupoExibido(route, bc);
  const moduleHome = MODULE_HOME[grupo];
  return (
    <header className="header">
      <div className="breadcrumb">
        <button type="button" className="breadcrumb__link" onClick={() => onNavigate("dashboard")}>vp-gestao</button>
        <span className="sep">/</span>
        {moduleHome && moduleHome !== route ? (
          <button type="button" className="breadcrumb__link" onClick={() => onNavigate(moduleHome)}>{grupo}</button>
        ) : (
          <span>{grupo}</span>
        )}
        <span className="sep">/</span>
        <span className="cur">{bc.page}</span>
      </div>
      <GlobalSearch onNavigate={onNavigate}/>
      {/* Só o Administrador escolhe a visão; os demais seguem o departamento (docs/modulos/01_geral.md 1.1.3). Sem dados (carregando ou falha de leitura) o seletor continua como antes. */}
      {podeTrocarVisao ? <RoleSwitch role={role} setRole={setRole}/> : null}
      <SinoNotificacoes onClick={() => onSearch?.("notificacoes")}/>
      {window.AjudaSuporte ? <window.AjudaSuporte route={route} telaNome={nomeDaTela(route, bc)} ajudaTexto={HELP_TOPICS[route]} tutorial={TUTORIAIS[route]}/> : null}
    </header>
  );
}

Object.assign(window, { Sidebar, Header, BREADCRUMB_MAP, ROLE_MAP });
