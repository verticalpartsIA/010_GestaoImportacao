/* ============================================================
   menu-acesso-calc.js — regra pura do grupo "Logística e Produção" do menu (31/12/2026, etapa 1 da limpeza do menu).
   Juntou no menu os antigos grupos Logística Interna, Fabricação e Quadros de Comando. Só a ARRUMAÇÃO mudou: a alocação da
   pessoa continua gravada com os nomes antigos (colaborador_alocacoes), então cada tela guarda a `origem` (o grupo de onde
   veio) e continua aparecendo para quem já a via. Ninguém ganha nem perde tela por causa do grupo novo.
   Quem desenha é o Sidebar (shell.jsx) e as abas de ProdutosEstruturaAbas (produtos-estrutura.jsx). Trava de tela é
   organização, não segurança (Art. 25): quem protege o dado é o banco.
   window.MenuAcesso
   ============================================================ */
(function () {
  'use strict';

  /* Grupo antigo → alocações que o mostravam. Igual ao GRUPO_ALIAS que existia no shell.jsx. */
  const QUEM_VE = {
    'Logística Interna': ['Logística Interna'],
    'Fabricação': ['Fabricação', 'Logística Interna'],
    'Quadros de Comando': ['Quadros de Comando', 'Fabricação', 'Logística Interna'],
  };

  /* As cinco telas de consulta que viraram a tela única "Produtos e Estrutura". Cada aba é a rota de sempre: link antigo,
     F5 e atalho de outra tela seguem abrindo. `nome` = nome antigo (usado na busca Ctrl K); `rotas` = rotas que acendem a aba. */
  const ABAS_PRODUTOS_ESTRUTURA = [
    { rota: 'cadastro-produtos', aba: 'Itens', nome: 'Produtos', icon: 'package', origem: 'Fabricação', rotas: ['cadastro-produtos', 'cadastro-materias-primas'],
      filtros: [{ rota: 'cadastro-materias-primas', nome: 'Matérias-Primas', icon: 'layers' }] },
    { rota: 'montagem-produto', aba: 'Estrutura e custo', nome: 'Montagem do Produto', icon: 'layers', origem: 'Fabricação', rotas: ['montagem-produto'] },
    { rota: 'simulacao-producao', aba: 'Simulação', nome: 'Simulação', icon: 'history', origem: 'Fabricação', rotas: ['simulacao-producao'] },
    { rota: 'quadros-calculadora-cabos', aba: 'Calculadora de cabos', nome: 'Calculadora de Cabos', icon: 'bolt', origem: 'Quadros de Comando', rotas: ['quadros-calculadora-cabos'] },
  ];

  /* Telas que saíram do menu e continuam na busca (Ctrl K) de quem já as via. O endereço também segue abrindo. */
  const SO_NA_BUSCA = [
    { id: 'carga-maquina', label: 'Carga Máquina', icon: 'calculator', origem: 'Fabricação' },
    { id: 'quadros-formularios-respondidos', label: 'Formulários Respondidos', icon: 'fileText', origem: 'Quadros de Comando' },
    /* Nomes antigos da tela Fabricação: abrem a mesma tela já com o filtro do tipo. */
    { id: 'evolucao-fabricacao', label: 'Fabricação QC', icon: 'history', origem: 'Quadros de Comando' },
    { id: 'fabricacao-corrimao', label: 'Fabricação Corrimão', icon: 'history', origem: 'Fabricação' },
    { id: 'fabricacao-corte', label: 'Fabricação Corte', icon: 'history', origem: 'Fabricação' },
  ];

  /* Sem alocação gravada = sem filtro (vê tudo), como sempre foi. */
  function filtra(alocados) { return Array.isArray(alocados) && alocados.length > 0; }

  function origemLiberada(origem, alocados) {
    if (!filtra(alocados)) return true;
    return (QUEM_VE[origem] || [origem]).some((g) => alocados.includes(g));
  }

  function abasVisiveis(abas, alocados) {
    return (abas || []).filter((a) => origemLiberada(a.origem, alocados));
  }

  /* true/false para item com `origem` ou `abas`; null = item comum, vale a regra do grupo. */
  function itemLiberado(item, alocados) {
    if (item.abas) return abasVisiveis(item.abas, alocados).length > 0;
    if (item.origem) return origemLiberada(item.origem, alocados);
    return null;
  }

  /* Como o item aparece para ESTA pessoa: abre na 1ª aba que ela vê; se só vê uma, mostra o nome e o ícone dela
     (quem só tinha a Calculadora de Cabos continua vendo "Calculadora de Cabos"). */
  function apresentar(item, alocados) {
    if (!item.abas) return item;
    const v = abasVisiveis(item.abas, alocados);
    if (!v.length) return item;
    return Object.assign({}, item, { destino: v[0].rota }, v.length === 1 ? { label: v[0].nome, icon: v[0].icon } : {});
  }

  function itemAtivo(item, route) {
    return item.id === route || (item.abas || []).some((a) => a.rotas.includes(route));
  }

  /* Abas da tela única: as que a pessoa vê e, se ela abriu por link uma que não vê no menu, também a aberta. */
  function abasDaTela(route, alocados) {
    return ABAS_PRODUTOS_ESTRUTURA.filter((a) => a.rotas.includes(route) || origemLiberada(a.origem, alocados));
  }

  /* Itens de um grupo para a busca (Ctrl K): a tela única entra com o nome novo e com os nomes antigos das abas e filtros. */
  function itensDaBusca(itens, alocados) {
    const out = [];
    itens.forEach((it) => {
      if (!it.abas) { out.push(it); return; }
      const ap = apresentar(it, alocados);
      out.push({ id: ap.destino || it.id, label: ap.label, icon: ap.icon });
      abasVisiveis(it.abas, alocados).forEach((a) => {
        if (a.rota !== ap.destino) out.push({ id: a.rota, label: a.nome, icon: a.icon });
        (a.filtros || []).forEach((f) => out.push({ id: f.rota, label: f.nome, icon: f.icon }));
      });
    });
    return out;
  }

  /* Telas fora do menu que esta pessoa já via; `jaTem` = ids que o menu dela já mostra (não repete). */
  function soNaBusca(alocados, jaTem) {
    const tem = new Set(jaTem || []);
    return SO_NA_BUSCA.filter((i) => !tem.has(i.id) && origemLiberada(i.origem, alocados));
  }

  const api = { QUEM_VE, ABAS_PRODUTOS_ESTRUTURA, SO_NA_BUSCA, origemLiberada, abasVisiveis, itemLiberado, apresentar, itemAtivo, abasDaTela, itensDaBusca, soNaBusca };
  if (typeof window !== 'undefined') window.MenuAcesso = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
