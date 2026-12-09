/* ============================================================
   ncm-validacao-calc.js — regras puras do Gate de Validação de NCM
   (Engenharia & Produto, PC-13). Sem acesso a dados: recebe linhas de
   fichas_tecnicas / solicitacoes_produto e devolve estados e resumos.
   window.NcmValidacao
   ============================================================ */
(function (root) {
  'use strict';

  var STATUS = { PENDENTE: 'Pendente', VALIDADO: 'Validado', REVISAO: 'Revisao_Solicitada' };
  var MOTIVO_MIN = 10; /* mesmo mínimo da função ncm_decidir no banco */

  /* Estados do card. "sem_ncm" não é um status do banco: é a ficha que ainda não tem NCM para validar. */
  var ESTADOS = {
    validado: { chave: 'validado', rotulo: 'NCM validado', cor: 'verde', emoji: '🟢' },
    pendente: { chave: 'pendente', rotulo: 'NCM pendente de validação', cor: 'amarelo', emoji: '🟡' },
    revisao: { chave: 'revisao', rotulo: 'Revisão solicitada', cor: 'vermelho', emoji: '🔴' },
    sem_ncm: { chave: 'sem_ncm', rotulo: 'Sem NCM — precisa ser tratado', cor: 'cinza', emoji: '⚪' },
  };

  function temNcm(item) {
    return !!item && String(item.ncm_recomendado == null ? '' : item.ncm_recomendado).trim() !== '';
  }

  function estadoDe(item) {
    if (!temNcm(item)) return ESTADOS.sem_ncm;
    if (item.ncm_status === STATUS.VALIDADO) return ESTADOS.validado;
    if (item.ncm_status === STATUS.REVISAO) return ESTADOS.revisao;
    return ESTADOS.pendente; /* status ausente ou desconhecido nunca vira "validado" */
  }

  /* Quem pode receber uma revisão (decisão do Gelson, 09/12/2026). Mesma lista da função ncm_revisores() do banco
     (a paridade é conferida em ncm-avisos-paridade.test.js). Bryan = automacao@. */
  var REVISORES = [
    { nome: 'Gelson Simoes', email: 'gelson.simoes@verticalparts.com.br' },
    { nome: 'Vinicius Leite', email: 'vinicius.leite@verticalparts.com.br' },
    { nome: 'Alexandre Schmidt', email: 'alexandre@verticalparts.com.br' },
    { nome: 'Bryan', email: 'automacao@verticalparts.com.br' },
    { nome: 'Felipe Barros', email: 'felipe.barros@verticalparts.com.br' },
  ];

  /* Padrão da lista: o autor da ficha, se estiver entre os revisores; senão o primeiro da lista. */
  function revisorPadrao(autorEmail) {
    var a = String(autorEmail == null ? '' : autorEmail).trim().toLowerCase();
    for (var i = 0; i < REVISORES.length; i++) if (REVISORES[i].email === a) return a;
    return REVISORES[0].email;
  }

  /* Botões do card: validar = só quem tem a alçada e só com NCM; solicitar revisão = qualquer ficha, com ou sem NCM,
     validada ou publicada (quem pode abrir a Ficha). */
  function acoesPermitidas(item, podeValidar) {
    return {
      validar: !!podeValidar && temNcm(item) && item.ncm_status !== STATUS.VALIDADO,
      solicitarRevisao: !!item,
    };
  }

  function motivoRevisaoValido(motivo) {
    return String(motivo == null ? '' : motivo).trim().length >= MOTIVO_MIN;
  }

  /* Selo verde "herdado": a ficha foi criada a partir de uma Solicitação cujo NCM já estava validado e continua validado.
     (A Solicitação só espelha o status da ficha; se o NCM mudar, o banco volta os dois para Pendente.) */
  function seloHerdado(ficha, solicitacao) {
    return !!ficha && !!solicitacao && ficha.ncm_status === STATUS.VALIDADO && solicitacao.ncm_status === STATUS.VALIDADO && temNcm(ficha);
  }

  /* Soft Gate de P.I. / Embarque. `itens` = [{ codigo, ficha: linha de fichas_tecnicas | null }].
     Banner conta só ficha COM NCM não validado (decisão do Gelson, 09/12/2026); ficha SEM NCM aparece à parte, destacada.
     Item sem ficha cadastrada é informado à parte e nunca conta como validado. */
  function resumoGate(itens) {
    var out = { total: 0, validados: [], pendentes: [], revisao: [], semNcm: [], semFicha: [], temAviso: false, bloqueia: false };
    (itens || []).forEach(function (it) {
      if (!it || !String(it.codigo || '').trim()) return;
      out.total += 1;
      if (!it.ficha) { out.semFicha.push(it.codigo); return; }
      var e = estadoDe(it.ficha);
      if (e.chave === 'validado') out.validados.push(it.codigo);
      else if (e.chave === 'revisao') out.revisao.push(it.codigo);
      else if (e.chave === 'sem_ncm') out.semNcm.push(it.codigo);
      else out.pendentes.push(it.codigo);
    });
    out.temAviso = out.pendentes.length + out.revisao.length > 0; /* banner amarelo */
    out.temAvisoSemNcm = out.semNcm.length > 0; /* destaque à parte */
    return out; /* "bloqueia" é sempre false: Soft Gate nunca trava Compra nem Embarque */
  }

  /* Filtro da lista de fichas. 'sem_ncm' mostra só as que ainda precisam de NCM. */
  function filtrar(lista, filtro) {
    var l = lista || [];
    if (!filtro || filtro === 'todos') return l;
    return l.filter(function (f) { return estadoDe(f).chave === filtro; });
  }

  function contarPorEstado(lista) {
    var c = { validado: 0, pendente: 0, revisao: 0, sem_ncm: 0 };
    (lista || []).forEach(function (f) { c[estadoDe(f).chave] += 1; });
    return c;
  }

  /* O gi-avisos descarta em silêncio o aviso que tiver, em qualquer parte do título, texto ou alerta_id,
     "teste", "playwright", "claude" ou "excluir" (inclusive dentro de outra palavra, ex.: "Testemunha").
     O motivo da revisão é texto livre: troca o trecho proibido por "[…]" para o aviso não ser derrubado. */
  var BLOQUEADAS = /teste|playwright|claude|excluir/gi;
  function sanitizarParaAviso(texto) {
    return String(texto == null ? '' : texto).replace(BLOQUEADAS, '[…]');
  }
  function contemPalavraBloqueada(texto) {
    return /teste|playwright|claude|excluir/i.test(String(texto == null ? '' : texto));
  }

  root.NcmValidacao = {
    STATUS: STATUS, ESTADOS: ESTADOS, MOTIVO_MIN: MOTIVO_MIN,
    REVISORES: REVISORES, revisorPadrao: revisorPadrao, temNcm: temNcm, estadoDe: estadoDe, acoesPermitidas: acoesPermitidas, motivoRevisaoValido: motivoRevisaoValido,
    seloHerdado: seloHerdado, resumoGate: resumoGate, filtrar: filtrar, contarPorEstado: contarPorEstado,
    sanitizarParaAviso: sanitizarParaAviso, contemPalavraBloqueada: contemPalavraBloqueada,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.NcmValidacao;
}(typeof window !== 'undefined' ? window : globalThis));
