/* ============================================================
   checklist-obra-calc.js — regras puras do checklist de obra
   personalizável (módulo 9, Acompanhamento de Obra).
   O percentual mora em acompanhamento-obra-store.js (resumoProgresso),
   que a página pública do montador também usa.
   window.ChecklistObraCalc
   ============================================================ */
(function () {
  'use strict';

  const pesoNumero = (v) => Number(String(v == null ? '' : v).trim().replace(',', '.'));

  function validarModelo(modelo) {
    const erros = [];
    if (!String((modelo && modelo.nome) || '').trim()) erros.push('Informe o nome do modelo.');
    const itens = (modelo && modelo.itens) || [];
    if (!itens.length) erros.push('O modelo precisa de ao menos 1 tarefa.');
    itens.forEach((it, i) => {
      if (!String(it.texto || '').trim()) erros.push(`Tarefa ${i + 1}: escreva o que deve ser feito.`);
      if (!(pesoNumero(it.peso) > 0)) erros.push(`Tarefa ${i + 1}: o peso precisa ser maior que zero.`);
    });
    return erros;
  }

  function mover(lista, indice, passo) {
    const destino = indice + passo;
    if (destino < 0 || destino >= lista.length) return lista;
    const nova = lista.slice();
    [nova[indice], nova[destino]] = [nova[destino], nova[indice]];
    return nova;
  }

  /* Percentual que a obra teria se a tarefa passasse a valer (ou não) — mostrado antes de confirmar. */
  function percentualDepois(statusRows, itemId, aplica, resumoProgresso) {
    return resumoProgresso(statusRows.map((s) => (s.item_id === itemId ? { ...s, aplica } : s))).pct;
  }

  window.ChecklistObraCalc = { pesoNumero, validarModelo, mover, percentualDepois };
}());
