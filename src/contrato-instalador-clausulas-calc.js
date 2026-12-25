/* Alteração de cláusulas POR CONTRATO (Jurídico, vpsistema#85/#87) — regras puras.
   As alterações ficam em form_state.clausulasAlteradas e são aplicadas sobre o texto padrão montado por buildContract.
   Cada uma: { id, ref, tipo: 'alterada'|'incluida'|'suprimida', texto, lista, textoPadrao, motivo, por, em }.
   `ref` = "<id da cláusula>:<número sem o da cláusula>", estável quando uma cláusula condicional muda a numeração.
   `textoPadrao` = o texto que o Jurídico viu; se o padrão mudou depois, NÃO aplica e devolve aviso. */
(function () {
  'use strict';

  const SUPRIMIDO = 'Item suprimido por acordo entre as partes.';
  const MOTIVO_MIN = 10;

  const padraoDe = (it) => [it.text].concat(it.list || []).join('\n');

  /* número do item sem o da cláusula: "5.3" -> "3"; "1." -> "" */
  const sufixo = (n) => String(n).replace(/\.$/, '').split('.').slice(1).join('.');

  function chaves(clause) {
    const vistos = {};
    return clause.items.map((it, i) => {
      const base = clause.id + ':' + (it.n ? sufixo(it.n) : 'i' + i);
      vistos[base] = (vistos[base] || 0) + 1;
      return vistos[base] > 1 ? base + '#' + vistos[base] : base;
    });
  }

  /* Lista para a tela, a partir do documento SEM alterações. */
  function itensEditaveis(doc) {
    return doc.clauses.map((c) => {
      const k = chaves(c);
      return { id: c.id, ord: c.ord, titulo: c.titulo,
        itens: c.items.map((it, i) => ({ ref: k[i], n: it.n, texto: it.text, lista: it.list || null, textoPadrao: padraoDe(it) })) };
    });
  }

  const letra = (i) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? String(Math.floor(i / 26)) : '');

  function aplicar(doc, alteracoes) {
    const lista = (alteracoes || []).filter(Boolean);
    if (!lista.length) return doc;
    const usadas = new Set();
    const avisos = [];
    const clauses = doc.clauses.map((c) => {
      const k = chaves(c);
      const items = [];
      c.items.forEach((it, i) => {
        const padrao = padraoDe(it);
        let item = it;
        let incluidas = 0;
        const doItem = lista.filter((a) => a.ref === k[i]);
        const vale = (a) => {
          usadas.add(a);
          if (a.textoPadrao === padrao) return true;
          avisos.push({ id: a.id, ref: a.ref, n: it.n, tipo: a.tipo });
          return false;
        };
        const troca = doItem.find((a) => a.tipo !== 'incluida');
        if (troca && vale(troca)) {
          item = troca.tipo === 'suprimida'
            ? { n: it.n, text: SUPRIMIDO, alterado: 'suprimida' }
            : { ...it, text: troca.texto, list: it.list ? (troca.lista || []) : undefined, alterado: 'alterada' };
        }
        items.push(item);
        doItem.filter((a) => a.tipo === 'incluida').forEach((a) => {
          if (!vale(a)) return;
          const n = (String(it.n || '').replace(/\.$/, '') || c.id) + '-' + letra(incluidas++);
          items.push({ n, text: a.texto, alterado: 'incluida' });
        });
      });
      return { ...c, items };
    });
    lista.filter((a) => !usadas.has(a)).forEach((a) => avisos.push({ id: a.id, ref: a.ref, n: '', tipo: a.tipo }));
    const temAlteracoes = clauses.some((c) => c.items.some((it) => it.alterado));
    return { ...doc, clauses, temAlteracoes, avisosClausulas: avisos };
  }

  /* Mensagem para quem tenta gravar com alteração que não pôde ser aplicada; '' quando está tudo certo. */
  function bloqueio(doc) {
    const av = (doc && doc.avisosClausulas) || [];
    if (!av.length) return '';
    return 'O texto padrão mudou em ' + av.length + ' item(ns) com alteração de cláusula'
      + ' (' + av.map((a) => a.n || a.ref).join(', ') + '). Abra "Cláusulas" e refaça ou descarte essas alterações.';
  }

  function validar(a) {
    if (a.tipo !== 'suprimida' && !String(a.texto || '').trim()) return 'Escreva o texto da cláusula.';
    if (String(a.motivo || '').trim().length < MOTIVO_MIN) return 'Explique o motivo (mínimo ' + MOTIVO_MIN + ' letras).';
    return '';
  }

  /* Grava a alteração na lista. Editar uma existente mantém a posição (a letra de 5.3-A/B vem da ordem);
     um item só tem uma troca (alterado OU suprimido), e várias inclusões. */
  function gravar(alteracoes, nova) {
    const mesma = (a) => a.id === nova.id || (nova.tipo !== 'incluida' && a.ref === nova.ref && a.tipo !== 'incluida');
    const i = alteracoes.findIndex(mesma);
    if (i < 0) return alteracoes.concat(nova);
    return alteracoes.flatMap((a, k) => (k === i ? [nova] : mesma(a) ? [] : [a]));
  }

  const api = { SUPRIMIDO, MOTIVO_MIN, padraoDe, chaves, itensEditaveis, aplicar, bloqueio, validar, gravar };
  if (typeof window !== 'undefined') window.CIClausulasCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
