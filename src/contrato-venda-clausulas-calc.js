/* Alteração de cláusulas POR CONTRATO no Contrato de Venda (vpsistema#85/#87). Mesmo formato de form_state.clausulasAlteradas do
   Instalador; aqui o documento tem seções (`sections[].body[]`) com texto em HTML. O Jurídico escreve texto simples (sempre escapado).
   Tabelas, anexos e a linha de data/assinatura não são editáveis. */
(function () {
  'use strict';

  const base = (typeof window !== 'undefined' && window.CIClausulasCalc) || (typeof require === 'function' ? require('./contrato-instalador-clausulas-calc.js') : null);

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>');
  const plano = (it) => {
    const t = String(it.text || '');
    if (!it.html) return t;
    return t.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  };
  const editavel = (it) => !it.table && !it.equipamentos && !it.anexos && !it.sign && typeof it.text === 'string';
  /* número no começo do item: "3.2", "8.2.1", "5.1.", "a)", "iii." */
  const NUMERO = /^\s*(\d+(?:-[A-Z])?(?:\.\d+(?:-[A-Z])?)+\.?|[ivx]+\.|[a-z]\))(?=\s)/;
  const numeroDe = (it) => { const m = plano(it).match(NUMERO); return m ? m[1] : ''; };
  const corpo = (it) => plano(it).replace(NUMERO, '').trim();

  function chaves(sec) {
    const vistos = {};
    return (sec.body || []).map((it, i) => {
      const k = sec.id + ':' + (numeroDe(it).replace(/\.$/, '') || 'i' + i);
      vistos[k] = (vistos[k] || 0) + 1;
      return vistos[k] > 1 ? k + '#' + vistos[k] : k;
    });
  }

  function itensEditaveis(doc) {
    return doc.sections.map((sec) => {
      const k = chaves(sec);
      return { id: sec.id, rotulo: sec.num ? sec.num + ' – ' + sec.title : 'PREÂMBULO',
        itens: (sec.body || []).map((it, i) => (editavel(it)
          ? { ref: k[i], n: numeroDe(it), texto: corpo(it), lista: null, textoPadrao: plano(it) } : null)).filter(Boolean) };
    });
  }

  const montado = (n, texto) => (n ? '<b>' + n + '</b> ' : '') + esc(texto);

  function aplicar(doc, alteracoes) {
    const lista = (alteracoes || []).filter(Boolean);
    if (!lista.length) return doc;
    const usadas = new Set();
    const avisos = [];
    const sections = doc.sections.map((sec) => {
      const k = chaves(sec);
      const body = [];
      const usados = new Set((sec.body || []).map((it) => numeroDe(it)).filter(Boolean));
      (sec.body || []).forEach((it, i) => {
        if (!editavel(it)) { body.push(it); return; }
        const padrao = plano(it);
        const n = numeroDe(it);
        const doItem = lista.filter((a) => a.ref === k[i]);
        const vale = (a) => {
          usadas.add(a);
          if (a.textoPadrao === padrao) return true;
          avisos.push({ id: a.id, ref: a.ref, n, tipo: a.tipo });
          return false;
        };
        const troca = doItem.find((a) => a.tipo !== 'incluida');
        let item = it;
        if (troca && vale(troca)) {
          item = { ...it, html: true, callout: false, bancario: false, alterado: troca.tipo,
            text: montado(n, troca.tipo === 'suprimida' ? base.SUPRIMIDO : troca.texto) };
        }
        body.push(item);
        doItem.filter((a) => a.tipo === 'incluida').forEach((a) => {
          if (!vale(a)) return;
          const num = base.proximoNumero(n.replace(/[.)]$/, '') || sec.num || sec.id, usados);
          body.push({ html: true, indent: it.indent, li: it.li, alterado: 'incluida', text: montado(num, a.texto) });
        });
      });
      return { ...sec, body };
    });
    lista.filter((a) => !usadas.has(a)).forEach((a) => avisos.push({ id: a.id, ref: a.ref, n: '', tipo: a.tipo }));
    const temAlteracoes = sections.some((s) => (s.body || []).some((it) => it.alterado));
    return { ...doc, sections, temAlteracoes, avisosClausulas: avisos };
  }

  const ADAPTADOR = {
    grupos: (doc) => doc.sections,
    itens: (s) => s.body || [],
    refs: (s) => chaves(s),
    editavel,
    padraoDe: plano,
    numero: numeroDe,
    numeroDoGrupo: (s) => s.num || '',
    trocar: (it, n, texto) => ({ ...it, html: true, callout: false, bancario: false, text: montado(n, texto) }),
    incluir: (it, n, texto) => ({ html: true, indent: it.indent, li: it.li, text: montado(n, texto) }),
    grupo: (s, body, titulo) => ({ ...s, body, title: titulo || s.title }),
    novoGrupo: (s, a, num, itens) => ({ id: 'nova-' + a.id, num, title: a.titulo, body: itens.map((x) => ({ html: true, text: montado(x.n, x.texto) })) }),
    doc: (doc, sections) => ({ ...doc, sections }),
  };
  const aplicarPadrao = (doc, alteracoes) => base.aplicarPadrao(doc, alteracoes, ADAPTADOR);

  const api = { itensEditaveis, aplicar, aplicarPadrao, chaves, plano };
  if (typeof window !== 'undefined') window.CVClausulasCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
