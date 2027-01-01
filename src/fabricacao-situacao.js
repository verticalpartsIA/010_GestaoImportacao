/* ============================================================
   fabricacao-situacao.js — regras da tela Fabricação (31/12/2026): em que pé está cada ordem, o que falta, prazo em dias úteis e a ordem da
   lista. Puro: não fala com o banco nem com a tela. Recebe a ordem no formato de public.fab_ordens_listar / fab_ordem_obter.
   O percentual NÃO é calculado aqui: vem de fabricacao-quadro-calc.js e fabricacao-oficina-calc.js, os mesmos de Pedidos com Quadro.
   window.FabSituacao
   ============================================================ */
(function () {
  'use strict';

  /* peso: 0 = precisa de alguém agora; a lista põe esses na frente. `acao` é o texto do botão na lista; `forte` = botão amarelo. */
  const SITUACOES = {
    parada:            { rotulo: 'Parada', tom: 'er', peso: 0, acao: 'Ver o problema' },
    falta_conferencia: { rotulo: 'Falta conferência final', tom: 'av', peso: 0, acao: 'Conferir', forte: true },
    a_enviar:          { rotulo: 'Cortada, falta enviar', tom: 'av', peso: 0, acao: 'Enviar', forte: true },
    engenharia:        { rotulo: 'Com a Engenharia', tom: 'er', peso: 0, acao: 'Abrir' },
    a_conferir:        { rotulo: 'A liberar', tom: 'av', peso: 0, acao: 'Liberar', forte: true },
    fazendo:           { rotulo: 'Fazendo', tom: 'in', peso: 1, acao: 'Continuar' },
    pronta:            { rotulo: 'Pode começar', tom: '', peso: 1, acao: 'Começar' },
    concluida:         { rotulo: 'Concluída', tom: 'ok', peso: 2, acao: 'Ver' },
    cancelada:         { rotulo: 'Cancelada', tom: '', peso: 3, acao: 'Ver' },
  };
  const TIPOS = { quadro: { nome: 'Quadro', plural: 'Quadros' }, corrimao: { nome: 'Corrimão', plural: 'Corrimãos' }, corte: { nome: 'Corte', plural: 'Cortes' } };

  const passos = (o, grupo) => (o.passos || []).filter((p) => !grupo || p.grupo === grupo).sort((a, b) => (a.grupo === b.grupo ? a.ordem - b.ordem : a.grupo < b.grupo ? -1 : 1));
  const abertos = (o) => (o.problemas || []).filter((p) => p.aberto);
  const queParam = (o) => abertos(o).filter((p) => p.para);
  const todosFeitos = (o) => passos(o).length > 0 && passos(o).every((p) => p.feita);

  /* Ordem de decisão: o que encerra, depois o que trava, depois o andamento. Parada vence "falta conferência". */
  function situacao(o) {
    if (o.status === 'cancelada') return 'cancelada';
    if (o.status === 'concluida' || o.conferida_em) return faltaEnviar(o) ? 'a_enviar' : 'concluida';
    if (o.devolvida_motivo) return 'engenharia';
    if (!o.liberada_em) return 'a_conferir';
    if (queParam(o).length) return 'parada';
    if (todosFeitos(o)) return 'falta_conferencia';
    return passos(o).some((p) => p.feita) ? 'fazendo' : 'pronta';
  }
  /* Só o corte que veio da Separação tem para onde ir depois (Expedição ou Quadro). */
  function faltaEnviar(o) { return o.tipo === 'corte' && !!o.item_codigo && o.pedido_codigo != null && !(o.enviados || []).length; }
  const encerrada = (o) => o.status === 'concluida' || o.status === 'cancelada' || !!o.conferida_em;

  /* A fiação não entra no percentual do quadro (é assim em Pedidos com Quadro); por isso aparece ao lado, contada. */
  function progresso(o, calc) {
    const c = calc || (typeof window !== 'undefined' ? window : {});
    const et = passos(o, 'etapa'), fi = passos(o, 'fiacao');
    const pct = o.tipo === 'quadro'
      ? c.FabricacaoQuadroCalc.resumoProgresso(et.map((p) => ({ item_id: p.id, flegado: p.feita, fabricacao_quadro_itens: { ordem: p.ordem, peso: p.peso } }))).pct
      : c.FabOficinaCalc.progresso(et.map((p) => ({ id: p.id, ordem: p.ordem, peso: p.peso, flegado: p.feita })));
    const n = (l) => l.filter((p) => p.feita).length;
    return { pct, feitas: n(et), total: et.length, fiacaoFeitas: n(fi), fiacaoTotal: fi.length };
  }
  const proximoPasso = (o) => passos(o, 'etapa').find((p) => !p.feita) || passos(o, 'fiacao').find((p) => !p.feita) || null;

  /* Por que ainda não dá para fazer a conferência final. Vazio = pode. Espelha public.fab_ordem_conferir. */
  function pendencias(o) {
    const r = [], falta = (g) => passos(o, g).filter((p) => !p.feita).length;
    const e = falta('etapa'), f = falta('fiacao'), p = queParam(o).length;
    if (e) r.push(e === 1 ? 'terminar 1 etapa' : `terminar ${e} etapas`);
    if (f) r.push(f === 1 ? 'terminar 1 item da fiação' : `terminar ${f} itens da fiação`);
    if (p) r.push(p === 1 ? 'resolver o problema que parou o trabalho' : `resolver ${p} problemas que pararam o trabalho`);
    if (o.devolvida_motivo) r.push('esperar a Engenharia');
    else if (!o.liberada_em) r.push('liberar a ordem');
    return r;
  }

  /* O código é o número que existe no Omie: "9007" (pedido de venda) ou "OS 1300". Qual das unidades é vem em palavras, em qual(). */
  function nome(o) { return o.pedido ? (o.origem === 'ordem_servico' ? `OS ${o.pedido}` : String(o.pedido)) : 'Sem número do Omie'; }
  const titulo = (o) => (o.pedido && o.origem !== 'ordem_servico' ? `Pedido ${o.pedido}` : nome(o));
  function qual(o) { const t = TIPOS[o.tipo].nome; return o.unidades > 1 && o.unidade ? `${t} ${o.unidade} de ${o.unidades}` : t; }
  /* Para leitor de tela e título da aba: "pedido 9007, quadro 1 de 2". Sem número do Omie, a referência do hub desempata. */
  const falado = (o) => `${titulo(o)}${o.pedido ? '' : ` (${o.numero})`}, ${qual(o).toLowerCase()}`;

  const dec = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  const igual = (a, b) => Math.abs(Number(a) - Number(b)) < 0.0005;
  /* [40,40,40] => "3 de 40 m"; [28.7,31.34] => "28,7 m e 31,34 m" */
  function juntar(l, nomeDaPeca) {
    const g = []; l.forEach((q) => { const x = g.find((y) => igual(y.q, q)); if (x) x.n++; else g.push({ q, n: 1 }); });
    const t = g.map((x) => (g.length === 1 ? `${x.n} ${nomeDaPeca} de ${dec(x.q)} m` : x.n === 1 ? `${dec(x.q)} m` : `${x.n} de ${dec(x.q)} m`));
    return t.length === 1 ? t[0] : `${t.slice(0, -1).join(', ')} e ${t[t.length - 1]}`;
  }
  /* Quantidade com a unidade do pedido no Omie. Metro nunca é adivinhado: o que o pedido não diz vira `aviso`.
     Linhas do mesmo item não se somam. Uma linha de corrimão pode ser várias peças (decisão de 01/01/2027): quem confere a ordem divide.
     o.linhas: linhas do item no Omie · o.linha: o seq da linha de onde a ordem veio · o.linhas_com_ordem: quantas linhas do item têm ordem viva
     o.pecas_da_linha e o.soma_da_linha: em quantas peças a linha foi dividida, e quanto somam. */
  function medida(o) {
    const q = Number(o.quantidade) || 0, linhas = o.linhas || [], un = (linhas[0] || {}).unidade, r = (texto, aviso) => ({ texto, aviso: aviso || '' });
    const contar = (n) => `${dec(n)} ${n === 1 ? 'unidade' : 'unidades'}`;
    if (o.tipo === 'quadro') return r(contar(q || 1));
    if (linhas.length && un !== 'M') return r(contar(q || 1), `O pedido conta este item em ${un || 'peças'}, sem dizer o comprimento. Confirme os metros antes de cortar.`);
    const m = linhas.map((x) => Number(x.quantidade)), soma = m.reduce((a, b) => a + b, 0);
    /* Ordem antiga de corte nasceu com quantidade 1, sem o código do item: só o pedido sabe os metros. */
    if (!m.length) return o.item_codigo ? r(`${dec(q)} m`, 'Este item não aparece mais no pedido do Omie. Os metros são os de quando a ordem nasceu.') : r('metros não encontrados', 'O pedido no Omie não mostra os metros deste item. Confirme antes de cortar.');
    const mudou = (tinha, hoje) => `A ordem nasceu com ${dec(tinha)} m; esta linha no pedido do Omie hoje tem ${dec(hoje)} m.`;
    if (o.tipo === 'corte') {
      const av = o.item_codigo && !igual(q, soma) ? mudou(q, soma) : '';
      return r(m.length === 1 ? `${dec(m[0])} m` : `${juntar(m, 'lances')}, ${dec(soma)} m no total`, av);
    }
    /* Corrimão: a ordem diz os seus metros. O confronto com o Omie é pela linha inteira, somando as peças em que ela foi dividida. */
    const daLinha = o.soma_da_linha == null ? q : Number(o.soma_da_linha), achada = o.linha == null ? linhas[0] : linhas.find((x) => x.seq === o.linha), linha = achada && Number(achada.quantidade);
    if (m.length > 1 && !(o.linhas_com_ordem > 1) && igual(daLinha, soma)) return o.pecas_da_linha > 1 ? r(`${dec(q)} m`) : r(juntar(m, 'peças'), `Esta ordem junta ${m.length} linhas do pedido. Não é uma peça só de ${dec(soma)} m: diga em quantas peças cortar.`);
    return r(`${dec(q)} m`, linha == null ? 'Esta linha não aparece mais no pedido do Omie.' : igual(daLinha, linha) ? '' : mudou(daLinha, linha));
  }
  /* Partes iguais, com a última levando o resto do arredondamento: repartir(73.3, 3) => [24.433, 24.433, 24.434] */
  function repartir(total, n) { const mil = Math.round(Number(total) * 1000), b = Math.floor(mil / n); return Array.from({ length: n }, (_, i) => (i === n - 1 ? mil - b * (n - 1) : b) / 1000); }
  /* O que falta (positivo) ou passa (negativo) para as peças fecharem com a linha. */
  const faltaNaLinha = (total, pecas) => Math.round((Number(total) - pecas.reduce((a, b) => a + b, 0)) * 1000) / 1000;
  /* Linha muito longa ou peças demais costumam ser venda de rolo. Só avisa: quem decide é a pessoa. */
  const pareceRolo = (total, n) => Number(total) > 120 || n > 12;
  /* O que o Omie diz hoje do pedido e que muda a decisão de fabricar. Só para ordem aberta. */
  const antesDaFabricacao = (o) => o.origem !== 'ordem_servico' && !!o.pedido && (!!o.omie_cancelado || ['00', '10', '80'].includes(o.omie_etapa));
  function avisoDoPedido(o) {
    if (encerrada(o)) return '';
    if (!o.pedido) return 'Esta ordem não tem pedido no Omie.';
    if (o.omie_cancelado) return 'Este pedido está cancelado no Omie.';
    if (o.faturado) return 'A nota deste pedido já foi emitida no Omie.';
    if (o.origem === 'ordem_servico') return '';
    if (o.omie_etapa === '00' || o.omie_etapa === '10') return 'No Omie este número está como proposta comercial, fora de Separar Estoque.';
    if (o.omie_etapa === '80') return 'No Omie este pedido está em Pedido de Venda, fora de Separar Estoque.';
    return '';
  }
  /* O que acontece com o pedido depois da última ordem. O Fiscal só o vê com a fabricação pronta e o pedido em Faturar (50) no Omie. */
  function aoFiscal(o) {
    if (!o.pedido) return '';
    if (o.faturado) return 'A nota deste pedido já foi emitida no Omie.';
    return ['50', '60', '70'].includes(o.omie_etapa) ? 'O pedido fica pronto para o Fiscal emitir a nota.' : 'Depois, falta passar o pedido para Faturar no Omie. Só então ele aparece para o Fiscal.';
  }
  /* Título legível: descrição do cadastro; senão o título gravado sem o prefixo "Montagem — ". */
  function oQue(o) { return o.descricao || String(o.titulo || '').replace(/^\s*(montagem|corte|corrim[aã]o)\s*[—–-]\s*/i, '').replace(/\s*[—–-]\s*unidade \d+\/\d+\s*$/i, '') || o.codigo || 'Sem descrição'; }
  const textoDoProblema = (p) => [p.codigo && `Falta ${p.codigo}`, p.texto].filter(Boolean).join(': ') || 'Problema sem descrição';

  const amanha = (iso) => new Date(Date.parse(iso + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
  const dataPura = (v) => (v ? String(v).slice(0, 10) : null);
  /* dias > 0 faltam; 0 é hoje; < 0 atrasada. Dias úteis com o calendário de feriados do SLA. */
  function prazo(o, hoje, feriados, cal) {
    const d = dataPura(o.prazo), C = cal || window.CalendarioUteis;
    if (!d) return { data: null, dias: null, texto: 'sem prazo', tom: '' };
    if (encerrada(o)) return { data: d, dias: null, texto: '', tom: '' };
    if (d === hoje) return { data: d, dias: 0, texto: 'é hoje', tom: 'av' };
    if (d < hoje) { const n = C.diasUteis(amanha(d), hoje, feriados); return { data: d, dias: -n, texto: n ? `atrasada ${n} ${n === 1 ? 'dia útil' : 'dias úteis'}` : 'venceu', tom: 'er' }; }
    const n = C.diasUteis(amanha(hoje), d, feriados);
    return { data: d, dias: n, texto: n === 0 ? 'sem dia útil até lá' : n === 1 ? 'falta 1 dia útil' : `faltam ${n} dias úteis`, tom: n <= 3 ? 'av' : '' };
  }

  function ordenar(lista) {
    const k = (o) => [SITUACOES[situacao(o)].peso, dataPura(o.prazo) || '9999', [nome(o), o.unidade || 0, o.numero].join(' ')];
    return [...lista].sort((a, b) => { const x = k(a), y = k(b); return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2].localeCompare(y[2], 'pt-BR', { numeric: true }); });
  }
  const norm = (v) => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function bate(o, busca) {
    const t = norm([titulo(o), qual(o), o.numero, o.pedido_antes, o.cliente, o.codigo, o.titulo, o.descricao, o.omie_op_numero].join(' '));
    return norm(busca).split(/\s+/).filter(Boolean).every((x) => t.includes(x));
  }
  /* Corte: a tela só cuida de cabo de aço e cinta (decisão de 04/11/2026); cabo de manobra segue com o quadro. */
  function noEscopo(o, calc) {
    if (o.tipo !== 'corte') return true;
    const C = calc || window.FabOficinaCalc;
    return !!C.categoriaCorte(o.codigo, [o.descricao, o.titulo].join(' '));
  }
  const pessoa = (v) => String(v || '').split('@')[0] || 'sem nome';

  const api = { SITUACOES, TIPOS, passos, abertos, queParam, situacao, encerrada, faltaEnviar, progresso, proximoPasso, pendencias, nome, titulo, qual, falado, medida, antesDaFabricacao, repartir, faltaNaLinha, pareceRolo, dec, avisoDoPedido, aoFiscal, oQue, textoDoProblema, prazo, ordenar, bate, noEscopo, pessoa, dataPura };
  if (typeof window !== 'undefined') window.FabSituacao = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
