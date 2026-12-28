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

  /* Próximo número livre "base-A", "base-B"... (o padrão pode já ter incluído um). */
  function proximoNumero(base, usados) {
    let i = 0;
    while (usados.has(base + '-' + letra(i))) i++;
    const n = base + '-' + letra(i);
    usados.add(n);
    return n;
  }

  /* CONTRATO PADRÃO (28/12/2026): alterações publicadas pelo Jurídico, aplicadas ANTES das do contrato. Os itens saem sem marca.
     Item de texto fixo é achado pelo TEXTO (o número muda entre variações); item com dado do contrato, pela posição (`chave:'ref'`).
     Além de alterar/incluir/suprimir: 'titulo' (renomeia a cláusula) e 'clausula' (cláusula nova depois de outra, numerada "5-A").
     `ad` adapta o formato do documento (Instalador: clauses/items; Venda: sections/body). */
  /* 'texto' (padrão): o mesmo texto. 'molde': item com dado do contrato, achado pelo começo e pelo fim fixos; se sobrar pouco texto
     fixo, exige também a posição. */
  const casa = (a, padrao, ref) => {
    if (a.chave !== 'molde') return a.textoPadrao === padrao;
    const [ini, fim] = a.molde || ['', ''];
    if (!(padrao.startsWith(ini) && padrao.endsWith(fim))) return false;
    return (ini.length + fim.length >= 20) || a.ref === ref;
  };

  function aplicarPadrao(doc, alteracoes, ad) {
    const lista = (alteracoes || []).filter(Boolean);
    if (!lista.length) return doc;
    const grupos = [];
    const numerosDeClausula = new Set(ad.grupos(doc).map((g) => String(ad.numeroDoGrupo(g) || '')));
    ad.grupos(doc).forEach((g) => {
      const refs = ad.refs(g);
      const usados = new Set(ad.itens(g).map((it) => ad.numero(it)).filter(Boolean));
      const doGrupo = lista.filter((a) => a.clausula === g.id);
      const itens = [];
      ad.itens(g).forEach((it, i) => {
        if (!ad.editavel(it)) { itens.push(it); return; }
        const padrao = ad.padraoDe(it);
        const n = ad.numero(it);
        const doItem = doGrupo.filter((a) => (a.tipo === 'alterada' || a.tipo === 'incluida' || a.tipo === 'suprimida') && casa(a, padrao, refs[i]));
        const troca = doItem.find((a) => a.tipo !== 'incluida');
        itens.push(troca ? ad.trocar(it, n, troca.tipo === 'suprimida' ? SUPRIMIDO : troca.texto, troca) : it);
        doItem.filter((a) => a.tipo === 'incluida').forEach((a) => {
          itens.push(ad.incluir(it, proximoNumero(String(n || '').replace(/[.)]$/, '') || String(ad.numeroDoGrupo(g) || g.id), usados), a.texto));
        });
      });
      const titulo = doGrupo.find((a) => a.tipo === 'titulo');
      grupos.push(ad.grupo(g, itens, titulo ? titulo.texto : null));
      doGrupo.filter((a) => a.tipo === 'clausula').forEach((a) => {
        const num = proximoNumero(String(ad.numeroDoGrupo(g) || g.id), numerosDeClausula);
        grupos.push(ad.novoGrupo(g, a, num, (a.itens || []).map((texto, k) => ({ n: num + '.' + (k + 1), texto }))));
      });
    });
    return ad.doc(doc, grupos);
  }

  const ADAPTADOR = {
    grupos: (doc) => doc.clauses,
    itens: (c) => c.items,
    refs: (c) => chaves(c),
    editavel: () => true,
    padraoDe: (it) => padraoDe(it),
    numero: (it) => String(it.n || ''),
    numeroDoGrupo: (c) => c.num || String((c.items[0] && c.items[0].n) || '').split('.')[0],
    trocar: (it, n, texto, a) => (a.tipo === 'suprimida' ? { n: it.n, text: texto } : { ...it, text: texto, list: it.list ? (a.lista || []) : undefined }),
    incluir: (_, n, texto) => ({ n, text: texto }),
    grupo: (c, items, titulo) => ({ ...c, items, titulo: titulo || c.titulo }),
    novoGrupo: (c, a, num, itens) => ({ id: 'nova-' + a.id, ord: c.ord + '-' + num.split('-').pop(), titulo: a.titulo, items: itens.map((x) => ({ n: x.n, text: x.texto })) }),
    doc: (doc, clauses) => ({ ...doc, clauses }),
  };

  function aplicar(doc, alteracoes) {
    const lista = (alteracoes || []).filter(Boolean);
    if (!lista.length) return doc;
    const usadas = new Set();
    const avisos = [];
    const clauses = doc.clauses.map((c) => {
      const k = chaves(c);
      const usados = new Set(c.items.map((it) => String(it.n || '')));
      const items = [];
      c.items.forEach((it, i) => {
        const padrao = padraoDe(it);
        let item = it;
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
          const n = proximoNumero(String(it.n || '').replace(/\.$/, '') || c.id, usados);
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

  const aplicarPadraoInstalador = (doc, alteracoes) => aplicarPadrao(doc, alteracoes, ADAPTADOR);

  const api = { SUPRIMIDO, MOTIVO_MIN, padraoDe, casa, chaves, itensEditaveis, aplicar, aplicarPadrao, aplicarPadraoInstalador, proximoNumero, bloqueio, validar, gravar };
  if (typeof window !== 'undefined') window.CIClausulasCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
