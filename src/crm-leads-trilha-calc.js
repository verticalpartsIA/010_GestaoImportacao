/* CRM › Leads — trilha de cada lead, do cadastro ao contrato (window.CrmLeadsTrilhaCalc).
   Funções puras: nada é digitado nem gravado; tudo sai do que Formulário, cotação a fornecedor,
   Precificação, Proposta e Contrato de Venda já registraram. Regras: docs/modulos/02_crm.md. */
(function (root) {
  const PASSOS = ['Lead', 'Cotação', 'Fornec.', 'Preço', 'Proposta', 'Enviada', 'Resposta', 'Fechou'];

  /* A ordem desta lista é a ordem da fila na tela. */
  const GRUPOS = [
    { id: 'enviar', nome: 'Enviar proposta', acao: 'Abrir proposta' },
    { id: 'contrato', nome: 'Fazer contrato', acao: 'Ver contratos' },
    { id: 'resposta', nome: 'Cobrar resposta', acao: 'Abrir proposta' },
    { id: 'proposta', nome: 'Montar proposta', acao: 'Abrir precificação' },
    { id: 'preco', nome: 'Precificar', acao: 'Precificar' },
    { id: 'fornecedor', nome: 'Pedir preço', acao: 'Abrir formulário' },
    { id: 'contato', nome: 'Fazer contato', acao: 'Abrir lead' },
    { id: 'revisar', nome: 'Revisar', acao: 'Abrir proposta' },
    { id: 'encerrado', nome: 'Sem retorno', acao: 'Abrir lead' },
    { id: 'fechado', nome: 'Fechados', acao: 'Ver contratos' },
  ];

  const dia = (ts) => (ts ? String(ts).slice(0, 10) : null);
  const maior = (datas) => datas.map(dia).filter(Boolean).sort().pop() || null;
  const diasEntre = (de, ate) => Math.max(0, Math.round((Date.parse(ate + 'T12:00:00Z') - Date.parse(de + 'T12:00:00Z')) / 86400000));

  const enviada = (p) => !!(p.sent_at || p.enviada_em || ['enviada', 'visualizada', 'revisao_solicitada', 'aprovada', 'recusada'].includes(p.status));
  const respondida = (p) => !!(p.signed_at || p.aprovada_em || ['aprovada', 'recusada', 'revisao_solicitada'].includes(p.status));
  const morta = (p) => p.status === 'cancelada' || p.status === 'recusada';

  /* Formulários do lead: os que apontam para ele; e os sem lead do mesmo cliente (marcados "pelo cliente").
     Cliente com mais de um lead: não escolhe sozinho (devolve ambiguo). */
  function formulariosDoLead(lead, forms, leads) {
    const diretos = forms.filter((f) => f.lead_id === lead.id);
    if (!lead.cliente_id) return { forms: diretos, viaCliente: false, ambiguo: false };
    const soltos = forms.filter((f) => !f.lead_id && f.cliente_id === lead.cliente_id);
    if (!soltos.length) return { forms: diretos, viaCliente: false, ambiguo: false };
    const doCliente = leads.filter((l) => l.cliente_id === lead.cliente_id).length;
    if (doCliente > 1) return { forms: diretos, viaCliente: false, ambiguo: true };
    return { forms: diretos.concat(soltos), viaCliente: true, ambiguo: false };
  }

  function trilha(lead, leads, dados, hoje) {
    const { forms, viaCliente, ambiguo } = formulariosDoLead(lead, dados.formularios, leads);
    const idsForm = new Set(forms.map((f) => f.id));
    const numeros = new Set(forms.map((f) => f.numero_cotacao).filter((n) => n != null));
    const cotacoes = dados.cotacoes.filter((c) => idsForm.has(c.formulario_elevador_id));
    const precos = dados.precificacoes.filter((p) => numeros.has(p.numero_cotacao));
    const propostas = dados.propostas
      .filter((p) => numeros.has(p.numero_cotacao) && !p.substituida_em)
      .sort((a, b) => String(b.criado_em || '').localeCompare(String(a.criado_em || '')));
    const vivas = propostas.filter((p) => !morta(p));
    const idsProposta = new Set(propostas.map((p) => p.id));
    const contratos = dados.contratos.filter((c) => idsProposta.has(c.proposta_id));
    const contratoAssinado = contratos.find((c) => c.status === 'assinado') || null;

    /* Proposta que vale: a mais adiantada entre as vivas; empate = a mais nova. */
    const nivel = (p) => (respondida(p) ? 3 : enviada(p) ? 2 : 1);
    const atual = vivas.slice().sort((a, b) => nivel(b) - nivel(a))[0] || propostas[0] || null;

    let feitos = 1;
    if (forms.length) feitos = 2;
    if (cotacoes.some((c) => c.responded_at || c.status === 'respondido')) feitos = 3;
    if (precos.some((p) => p.status === 'finalizado')) feitos = 4;
    if (atual) feitos = 5;
    if (atual && enviada(atual)) feitos = 6;
    if (atual && respondida(atual)) feitos = 7;
    if (contratoAssinado || lead.status === 'Convertido') feitos = 8;

    let grupo;
    if (feitos === 8) grupo = 'fechado';
    else if (lead.status === 'Sem retorno') grupo = 'encerrado';
    else if (atual && morta(atual)) grupo = 'revisar';
    else if (feitos === 7) grupo = atual.status === 'revisao_solicitada' ? 'revisar' : 'contrato';
    else grupo = { 1: 'contato', 2: 'fornecedor', 3: 'preco', 4: 'proposta', 5: 'enviar', 6: 'resposta' }[feitos];

    const ultimo = maior([
      lead.date || lead.created_at,
      ...forms.map((f) => f.created_at),
      ...cotacoes.flatMap((c) => [c.sent_at, c.responded_at]),
      ...precos.map((p) => p.updated_at || p.created_at),
      ...propostas.flatMap((p) => [p.criado_em, p.sent_at || p.enviada_em, p.viewed_at, p.signed_at || p.aprovada_em]),
      ...contratos.flatMap((c) => [c.sent_at, c.signed_at]),
    ]);

    const valorContrato = contratoAssinado && Number(contratoAssinado.valor_total_num);
    const valor = valorContrato || (atual && Number(atual.valor_total)) || Number(lead.value) || null;
    const cotacao = atual ? atual.numero_cotacao : (numeros.size ? Math.max(...numeros) : null);
    const precoAberto = precos.slice().sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))[0];
    const formAtual = forms.find((f) => f.numero_cotacao === cotacao) || forms[forms.length - 1] || null;

    return {
      lead, feitos, grupo, valor, cotacao, viaCliente, ambiguo,
      proposta: atual, versoes: vivas.length,
      rascunhos: vivas.filter((p) => p.status === 'rascunho'),
      precificacaoId: precoAberto ? precoAberto.id : null,
      formularioId: formAtual ? formAtual.id : null,
      diasParado: ultimo && hoje && feitos < 8 ? diasEntre(ultimo, dia(hoje)) : null,
      divergeStatus: feitos === 8 && lead.status !== 'Convertido',
    };
  }

  /* Monta a fila: na ordem dos grupos; dentro do grupo, maior valor e depois mais tempo parado. */
  function montar(leads, dados, hoje, todosOsLeads) {
    const base = todosOsLeads || leads;
    const ordem = GRUPOS.map((g) => g.id);
    return leads.map((l) => trilha(l, base, dados, hoje)).sort((a, b) =>
      ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo)
      || (b.valor || 0) - (a.valor || 0)
      || (b.diasParado || 0) - (a.diasParado || 0));
  }

  const igual = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

  /* Vendedor do lead: pelo e-mail gravado; sem ele, só pelo nome inteiro. */
  function acharVendedor(lista, lead) {
    if (lead.owner_email) return lista.find((v) => igual(v.email, lead.owner_email)) || null;
    return lead.owner ? lista.find((v) => igual(v.nome, lead.owner)) || null : null;
  }

  /* Trava de tela, não de segurança (#571). */
  const podeVerValor = (acesso, lead, meuEmail) => acesso === 'gestao' || (!!lead.owner_email && igual(lead.owner_email, meuEmail));

  const api = { PASSOS, GRUPOS, montar, trilha, formulariosDoLead, acharVendedor, podeVerValor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CrmLeadsTrilhaCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
