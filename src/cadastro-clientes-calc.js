'use strict';
/* Cadastros › Clientes: junta o cadastro com vendas do Omie, leads, cotações e obras. Puro (window.CadClientesCalc). */
(function () {
  const FILTROS = [
    { id: 'todos', nome: 'Todos' },
    { id: 'abertos', nome: 'Negócio aberto' },
    { id: 'compraram', nome: 'Já compraram', valores: true },
    { id: 'fora', nome: 'Fora do cadastro', valores: true, soGestao: true },
    { id: 'sem-contato', nome: 'Sem contato' },
    { id: 'sem-documento', nome: 'Sem documento' },
  ];
  const ENCERRADOS = ['convertido', 'perdido'];
  const vazio = (v) => !String(v == null ? '' : v).trim();
  const valida = (v) => !v.cancelado && !v.devolvido;

  function vendasPorCliente(vendas) {
    const m = new Map();
    for (const v of vendas || []) {
      if (!valida(v) || v.codigo_cliente == null) continue;
      const k = String(v.codigo_cliente);
      const a = m.get(k) || { total: 0, ano: {}, pedidos: 0, ultima: '' };
      const valor = Number(v.valor_total) || 0;
      a.total += valor; a.pedidos += 1;
      const d = String(v.data_venda || '');
      if (d > a.ultima) a.ultima = d;
      if (d) a.ano[d.slice(0, 4)] = (a.ano[d.slice(0, 4)] || 0) + valor;
      m.set(k, a);
    }
    return m;
  }

  /* Regra do Gelson (28/12/2026): é cliente quem tem cadastro no Omie ou já fechou negócio (lead convertido ou
     proposta aprovada). Os demais continuam no banco, mas não aparecem na tela. */
  function soClientes(clientes, neg) {
    const n = neg || {};
    const fechou = new Set((n.leads || []).filter((l) => !l.excluido_em && String(l.status || '').toLowerCase() === 'convertido').map((l) => l.cliente_id));
    const aprovadas = new Set((n.propostas || []).filter((p) => p.status === 'aprovada').map((p) => String(p.numero_cotacao)));
    (n.formularios || []).forEach((f) => { if (aprovadas.has(String(f.numero_cotacao))) fechou.add(f.cliente_id); });
    return (clientes || []).filter((c) => c.codigo_cliente_omie != null || fechou.has(c.id));
  }

  function montar(clientes, neg, hoje) {
    const n = neg || {};
    const vendas = vendasPorCliente(n.vendas);
    const soma = (lista, chave) => {
      const m = new Map();
      for (const x of lista || []) if (x[chave]) m.set(x[chave], (m.get(x[chave]) || []).concat(x));
      return m;
    };
    const leads = soma((n.leads || []).filter((l) => !l.excluido_em && !ENCERRADOS.includes(String(l.status || '').toLowerCase())), 'cliente_id');
    const forms = soma(n.formularios, 'cliente_id');
    const obras = soma(n.dossies, 'cliente_id');
    const ano = String(hoje || '').slice(0, 4);
    const usados = new Set();

    const linhas = (clientes || []).map((c) => {
      const cod = c.codigo_cliente_omie == null ? '' : String(c.codigo_cliente_omie);
      if (cod) usados.add(cod);
      const v = (cod && vendas.get(cod)) || null;
      return {
        cliente: c,
        total: v ? v.total : 0,
        pedidos: v ? v.pedidos : 0,
        ultima: v ? v.ultima : '',
        leads: (leads.get(c.id) || []).length,
        cotacoes: [...new Set((forms.get(c.id) || []).map((f) => f.numero_cotacao).filter(Boolean))],
        obras: (obras.get(c.id) || []).length,
        semContato: vazio(c.telefone) && vazio(c.email),
        semDocumento: vazio(c.cnpj) && vazio(c.cpf),
      };
    });

    const nomes = new Map((n.compradores || []).map((x) => [String(x.codigo), x]));
    const fora = [];
    vendas.forEach((v, cod) => {
      if (usados.has(cod) || !v.pedidos) return;
      const x = nomes.get(cod) || {};
      fora.push({ codigo: cod, nome: x.nome || 'Cliente Omie ' + cod, uf: x.uf || '', total: v.total, pedidos: v.pedidos, ultima: v.ultima });
    });
    fora.sort((a, b) => b.total - a.total);

    let totalCadastro = 0, anoTotal = 0, totalFora = 0;
    vendas.forEach((v, cod) => {
      anoTotal += v.ano[ano] || 0;
      if (usados.has(cod)) totalCadastro += v.total; else totalFora += v.total;
    });

    return {
      linhas, fora,
      resumo: {
        ano, anoTotal, totalCadastro, totalFora,
        compradores: linhas.filter((l) => l.pedidos > 0).length,
      },
    };
  }

  const doFiltro = {
    todos: () => true,
    abertos: (l) => l.leads > 0,
    compraram: (l) => l.pedidos > 0,
    'sem-contato': (l) => l.semContato,
    'sem-documento': (l) => l.semDocumento,
  };
  const filtrar = (linhas, id) => linhas.filter(doFiltro[id] || doFiltro.todos);

  const nomeDe = (l) => String(l.cliente.razao_social || '');
  const porNome = (a, b) => nomeDe(a).localeCompare(nomeDe(b), 'pt-BR', { numeric: true });
  const ORDENS = {
    negocio: { nome: 'Negócio aberto e valor', f: (a, b) => (b.leads > 0) - (a.leads > 0) || b.total - a.total || porNome(a, b) },
    nome: { nome: 'Nome', f: porNome },
    compra: { nome: 'Última compra', f: (a, b) => b.ultima.localeCompare(a.ultima) || porNome(a, b) },
    codigo: { nome: 'Código', f: (a, b) => String(a.cliente.codigo || '￿').localeCompare(String(b.cliente.codigo || '￿'), 'pt-BR', { numeric: true }) },
  };
  const ordenar = (linhas, id) => [...linhas].sort((ORDENS[id] || ORDENS.negocio).f);

  const api = { FILTROS, ORDENS, soClientes, montar, filtrar, ordenar };
  if (typeof window !== 'undefined') window.CadClientesCalc = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
