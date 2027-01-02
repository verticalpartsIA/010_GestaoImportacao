/* Gestão Importação › Compras: pendentes e a caminho (7.1). Regra pura: etapa, prazo (SLA), previsão de chegada e situação de cada compra.
   Entrada = o que public.compras_acompanhamento() devolve (fatos). Datas sempre 'aaaa-mm-dd'.
   docs/modulos/07_suprimentos_importacao.md, 7.1.8. window.AcompanhamentoComprasCalc */
(function () {
  'use strict';

  /* Prazos por trecho. Só `confirmar` (7 dias úteis) já era regra do hub (NEGOCIACAO_COMPRA); os outros são SUGESTÃO, à espera do ok do Gelson. */
  const PRAZOS = {
    solicitacao: 2,   // dias úteis: solicitação → entrar num lote
    rascunho: 3,      // dias úteis: lote em rascunho → enviado
    cotacao: 10,      // dias úteis: cotação enviada → aprovada
    confirmar: 7,     // dias úteis: compra aprovada → P.I. confirmada
    maritimo: 120,    // dias corridos: 1º pagamento → nota
    aereo: 30,        // dias corridos: 1º pagamento → nota
    folga: 7,         // dias corridos: folga menor ou igual a isto = no limite
    folgaPendente: 1, // dias corridos: idem, para o que falta comprar
  };
  /* Previsão da nota, medida no histórico (02/01/2027): 9 embarques no rastreio, 29 P.I.s no resto. */
  const PREVISAO = { chegadaAteNota: 9, prontidaoAteNota: 85, inicioAteNota: 98 };
  /* Uma nota só vale como chegada de uma P.I. se for possível: o navio mais rápido medido levou 63 dias. */
  const NOTA = { minimoMaritimo: 60, minimoOutros: 10, antesDaChegada: 5, depoisDaChegada: 45, antesDaEstimada: 30 };

  const DIA = 864e5;
  const ms = (d) => Date.parse(d + 'T00:00:00Z');
  const somar = (d, n) => new Date(ms(d) + n * DIA).toISOString().slice(0, 10);
  const dias = (de, ate) => Math.round((ms(ate) - ms(de)) / DIA);
  const maior = (a, b) => (!a ? b : !b ? a : (a > b ? a : b));
  const qtdDe = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };

  /* Sem número definitivo: rascunho automático, ou P.I. numerada que ainda não tem data, pagamento nem embarque. */
  const semConfirmacao = (p) => /^RASCUNHO/i.test(p.numero || '') || (!p.abertura && !p.pagamento && !p.embarque);
  const inicioDe = (p) => p.pagamento || p.abertura || p.criada;
  const encerrado = (e) => !!e && (e.etapa === 'Concluído' || e.etapa === 'Entregue' || !!e.entrega);

  /* Quando a carga chega ao Brasil e de onde veio a data. Chegada real > rastreio > ETA digitado. */
  function chegadaDe(p) {
    const e = p.embarque;
    if (!e) return null;
    if (e.chegou_em) return { data: e.eta_rastreio && e.eta_rastreio < e.chegou_em ? e.eta_rastreio : e.chegou_em, origem: 'chegou' };
    if (e.eta_rastreio) return { data: e.eta_rastreio, origem: 'rastreio' };
    if (e.eta_informada) return { data: e.eta_informada, origem: 'informada' };
    return null;
  }

  function previsaoDe(p) {
    const c = chegadaDe(p);
    if (c) return { data: somar(c.data, PREVISAO.chegadaAteNota), origem: c.origem };
    if (p.embarque && p.embarque.tipo === 'aereo') return { data: null, origem: 'sem_data' };   // aéreo: histórico curto demais para estimar
    if (p.prontidao) return { data: somar(p.prontidao, PREVISAO.prontidaoAteNota), origem: 'estimada' };
    return { data: somar(inicioDe(p), PREVISAO.inicioAteNota), origem: 'estimada' };
  }

  const primeiraNotaPossivel = (p) => {
    const c = encerrado(p.embarque) ? null : chegadaDe(p);   // embarque encerrado: o ETA guardado pode ser de outra viagem do navio
    if (c) return somar(c.data, -NOTA.antesDaChegada);
    return somar(inicioDe(p), p.embarque && p.embarque.tipo === 'maritimo' ? NOTA.minimoMaritimo : NOTA.minimoOutros);
  };

  /* Distribui as notas de importação entre as P.I.s, pelo código: a nota mais antiga atende a P.I. mais antiga que já podia ter chegado.
     Devolve { recebido: Map(id da P.I. → [qtd por item]), ultima: Map(id → data), sobras: [notas com item que não serviu a ninguém] }. */
  function casarNotas(pis, notas) {
    const ordem = pis.slice().sort((a, b) => (inicioDe(a) < inicioDe(b) ? -1 : inicioDe(a) > inicioDe(b) ? 1 : String(a.numero).localeCompare(String(b.numero))));
    const recebido = new Map(ordem.map((p) => [p.id, (p.itens || []).map(() => 0)]));
    const ultima = new Map();
    const fila = new Map();   // código → [{ pi, i, falta }]
    ordem.forEach((p) => (p.itens || []).forEach((it, i) => {
      if (!it.codigo) return;
      if (!fila.has(it.codigo)) fila.set(it.codigo, []);
      fila.get(it.codigo).push({ p, i, falta: qtdDe(it.quantidade), desde: primeiraNotaPossivel(p) });
    }));
    const sobras = new Map();
    (notas || []).slice().sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0)).forEach((n) => {
      let resta = qtdDe(n.qtd);
      (fila.get(n.codigo) || []).forEach((f) => {
        if (resta <= 0 || f.falta <= 0 || n.data < f.desde) return;
        const usa = Math.min(resta, f.falta);
        f.falta -= usa; resta -= usa;
        recebido.get(f.p.id)[f.i] += usa;
        ultima.set(f.p.id, maior(ultima.get(f.p.id), n.data));
      });
      if (resta > 0 && n.forn != null) {
        const k = n.numero + '|' + n.data;
        if (!sobras.has(k)) sobras.set(k, { numero: n.numero, data: n.data, forn: n.forn, itens: 0 });
        sobras.get(k).itens++;
      }
    });
    return { recebido, ultima, sobras: Array.from(sobras.values()) };
  }

  /* Nota do mesmo fornecedor, perto da chegada, com item que não casou com nenhuma P.I.: provável chegada com outro código. */
  function notaProvavel(p, sobras) {
    if (p.forn == null) return null;
    const c = chegadaDe(p), prev = previsaoDe(p);
    const ref = c ? c.data : (prev.data && somar(prev.data, -PREVISAO.chegadaAteNota));
    if (!ref) return null;
    const de = somar(ref, c ? -NOTA.antesDaChegada : -NOTA.antesDaEstimada), ate = somar(ref, NOTA.depoisDaChegada);
    return sobras.filter((s) => s.forn === p.forn && s.data >= de && s.data <= ate)
      .sort((a, b) => Math.abs(dias(ref, a.data)) - Math.abs(dias(ref, b.data)))[0] || null;
  }

  function ondeEsta(p, hoje) {
    const e = p.embarque;
    if (!e) return p.prontidao && p.prontidao <= hoje ? 'Pronta, sem embarque' : 'Sem embarque';
    const n = e.numero ? ' ' + e.numero + 'º' : '';
    if (e.tipo === 'aereo') return (e.chegou_em ? 'Aéreo no Brasil' : 'Aéreo') + (n && ',' + n);
    if (e.chegou_em) return 'No porto,' + (n || ' sem número');
    if (e.eta_rastreio) return (e.eta_rastreio <= hoje ? 'Chegando ao porto' : 'No mar') + (n && ',' + n);
    return 'Embarque' + n + (e.eta_informada ? ', sem rastreio' : ', sem navio');
  }

  /* Prazo × previsão. A previsão que já passou sem nota vale como hoje: a chegada ainda não aconteceu. */
  function situacaoDaCompra(prazo, previsao, hoje) {
    if (hoje > prazo) return { chave: 'atrasada', dias: dias(prazo, hoje) };
    if (!previsao) return { chave: 'sem_data', dias: null };
    const efetiva = maior(previsao, hoje);
    const folga = dias(efetiva, prazo);
    if (folga < 0) return { chave: 'vai_atrasar', dias: -folga };
    return { chave: folga <= PRAZOS.folga ? 'no_limite' : 'no_prazo', dias: folga };
  }
  function situacaoPendente(prazo, hoje) {
    if (hoje > prazo) return { chave: 'atrasada', dias: dias(prazo, hoje) };
    const folga = dias(hoje, prazo);
    return { chave: folga <= PRAZOS.folgaPendente ? 'no_limite' : 'no_prazo', dias: folga };
  }

  const PESO = { atrasada: 0, vai_atrasar: 1, sem_data: 2, no_limite: 3, no_prazo: 4 };
  const porUrgencia = (a, b) => (PESO[a.situacao.chave] - PESO[b.situacao.chave]) || (a.prazo < b.prazo ? -1 : a.prazo > b.prazo ? 1 : 0)
    || String(a.titulo).localeCompare(String(b.titulo), 'pt-BR', { numeric: true });
  const itensDe = (l) => (l.itens || []).map((i) => ({ codigo: i.codigo || null, descricao: i.descricao || '', quantidade: qtdDe(i.quantidade), unidade: i.unidade || '' }));

  /* Tudo que a tela mostra. `uteis` = window.CalendarioUteis. */
  function montar(d, opcoes) {
    const o = opcoes || {};
    const uteis = o.uteis || window.CalendarioUteis;
    const hoje = o.hoje || d.hoje;
    const feriados = new Set(d.feriados || []);
    const mais = (ini, n) => uteis.somarDiasUteis(ini, n, feriados);
    const pis = (d.pis || []).filter((p) => !p.teste), lotes = (d.lotes || []).filter((l) => !l.teste);
    const testes = (d.pis || []).length - pis.length + ((d.lotes || []).length - lotes.length);

    const pendente = (base, desde, n, passo) => {
      const prazo = mais(desde, n);
      return { ...base, bloco: 'pendente', passo, desde, prazo, situacao: situacaoPendente(prazo, hoje) };
    };
    const pendentes = [
      ...(d.solicitacoes || []).map((s) => pendente({ id: s.id, tipo: 'solicitacao', titulo: s.numero, itens: itensDe(s) }, s.criada, PRAZOS.solicitacao, 'Entrar num lote de cotação')),
      ...lotes.map((l) => {
        const b = { id: l.id, tipo: 'lote', titulo: l.numero, itens: itensDe(l) };
        if (l.status === 'rascunho') return pendente(b, l.criado, PRAZOS.rascunho, 'Enviar aos fornecedores');
        if (l.status === 'em_cotacao') return pendente(b, l.enviado || l.criado, PRAZOS.cotacao, 'Aprovar a cotação');
        return pendente(b, l.aprovado || l.criado, PRAZOS.confirmar, 'Criar a P.I.');
      }),
      ...pis.filter(semConfirmacao).map((p) => pendente({ id: p.id, tipo: 'pi', titulo: p.numero, lote: p.lote || null, itens: itensDe(p) }, p.criada, PRAZOS.confirmar,
        /^RASCUNHO/i.test(p.numero || '') ? 'Confirmar a P.I.' : 'Informar data e pagamento da P.I.')),
    ].sort(porUrgencia);

    const confirmadas = pis.filter((p) => !semConfirmacao(p));
    const { recebido, ultima, sobras } = casarNotas(confirmadas, d.notas);
    const aReceber = [], conferir = [], recebidas = [];
    confirmadas.forEach((p) => {
      const inicio = inicioDe(p), aereo = !!p.embarque && p.embarque.tipo === 'aereo';
      const prazo = somar(inicio, aereo ? PRAZOS.aereo : PRAZOS.maritimo);
      const prev = previsaoDe(p), veio = recebido.get(p.id);
      const itens = itensDe(p).map((i, n) => ({ ...i, recebido: veio[n] }));
      const comCodigo = itens.filter((i) => i.codigo && i.quantidade > 0);
      const completa = comCodigo.length > 0 && comCodigo.every((i) => i.recebido >= i.quantidade);
      const linha = {
        id: p.id, tipo: 'pi', titulo: p.numero, lote: p.lote || null, itens, aereo, onde: ondeEsta(p, hoje), inicio, semPagamento: !p.pagamento, prazo,
        previsao: prev.data, origem: prev.origem, rastreioEm: (p.embarque && p.embarque.rastreio_em) || null,
        embarque: p.embarque ? { id: p.embarque.id, tipo: p.embarque.tipo, numero: p.embarque.numero } : null,
        recebidos: comCodigo.filter((i) => i.recebido >= i.quantidade).length,
      };
      if (encerrado(p.embarque) || completa) {
        const em = ultima.get(p.id) || (p.embarque && p.embarque.entrega) || null;
        const levou = em && (p.pagamento || p.abertura) ? dias(inicio, em) : null;
        recebidas.push({ ...linha, bloco: 'recebida', recebidaEm: em, levou: levou >= 0 ? levou : null, embarqueAberto: !!p.embarque && !encerrado(p.embarque) });
        return;
      }
      const nota = notaProvavel(p, sobras);
      if (nota) { conferir.push({ ...linha, bloco: 'conferir', nota, situacao: { chave: 'conferir', dias: null } }); return; }
      aReceber.push({ ...linha, bloco: 'a_receber', situacao: situacaoDaCompra(prazo, prev.data, hoje) });
    });
    aReceber.sort(porUrgencia);
    conferir.sort((a, b) => (a.nota.data < b.nota.data ? 1 : a.nota.data > b.nota.data ? -1 : 0));
    recebidas.sort((a, b) => ((a.recebidaEm || '') < (b.recebidaEm || '') ? 1 : (a.recebidaEm || '') > (b.recebidaEm || '') ? -1 : 0));
    const emRisco = pendentes.concat(aReceber).filter((l) => l.situacao.chave === 'atrasada' || l.situacao.chave === 'vai_atrasar').length;
    const contadores = {
      pis: pis.filter((p) => p.status !== 'Concluída').length,
      lotes: lotes.filter((l) => l.status === 'rascunho' || l.status === 'em_cotacao').length,
      ims: (d.contadores || {}).ims, embarques: (d.contadores || {}).embarques,
    };
    return { hoje, pendentes, aReceber, conferir, recebidas, testes, emRisco, contadores };
  }

  /* Busca por número da compra, lote, embarque, código ou descrição do item. */
  const limpo = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function combina(l, busca) {
    const t = limpo(busca).trim();
    if (!t) return true;
    return [l.titulo, l.lote, l.embarque && l.embarque.numero, l.passo, l.onde].some((v) => limpo(v).includes(t))
      || (l.itens || []).some((i) => limpo(i.codigo).includes(t) || limpo(i.descricao).includes(t));
  }

  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  function textoSituacao(s) {
    const d = s.dias;
    return { atrasada: 'Atrasada ' + plural(d, 'dia', 'dias'), vai_atrasar: 'Deve atrasar ' + plural(d, 'dia', 'dias'), no_limite: 'No limite', no_prazo: 'No prazo', sem_data: 'Sem data', conferir: 'Conferir' }[s.chave] || '';
  }
  const ORIGENS = { chegou: 'já chegou ao Brasil', rastreio: 'pelo rastreio', informada: 'data digitada', estimada: 'estimada', sem_data: '' };

  /* Planilha (CSV com ; para o Excel em português). Célula que começa com = + - @ vira texto: nunca é fórmula. */
  function csv(m) {
    const data = (d) => (d ? d.split('-').reverse().join('/') : '');
    const cel = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const linha = (bloco, l) => [bloco, l.titulo, (l.itens || []).length, l.passo || l.onde, data(l.desde || l.inicio), data(l.prazo), data(l.previsao), ORIGENS[l.origem] || '',
      l.situacao ? textoSituacao(l.situacao) : data(l.recebidaEm)];
    return '\ufeff' + [['Bloco', 'Compra', 'Itens', 'Etapa', 'Desde', 'Prazo', 'Previsão de chegada', 'Origem da previsão', 'Situação']]
      .concat(m.pendentes.map((l) => linha('Falta comprar', l)), m.aReceber.map((l) => linha('Comprado, a receber', l)), m.conferir.map((l) => linha('Chegou, conferir', l)))
      .map((r) => r.map(cel).join(';')).join('\r\n');
  }

  window.AcompanhamentoComprasCalc = { PRAZOS, PREVISAO, NOTA, ORIGENS, montar, combina, textoSituacao, csv, situacaoDaCompra, situacaoPendente, previsaoDe, casarNotas, semConfirmacao };
}());
