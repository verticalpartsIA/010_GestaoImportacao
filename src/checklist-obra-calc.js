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

  /* Percentual que a obra teria se a tarefa passasse a valer (ou não) — mostrado antes de confirmar.
     "todos" = a mesma tarefa em todos os elevadores (a já feita não muda). */
  function percentualDepois(statusRows, itemId, aplica, resumoProgresso, todos) {
    const texto = statusRows.find((s) => s.item_id === itemId)?.acompanhamento_obra_itens?.texto;
    const muda = (s) => s.item_id === itemId || (todos && !s.flegado && s.acompanhamento_obra_itens?.texto === texto);
    return resumoProgresso(statusRows.map((s) => (muda(s) ? { ...s, aplica } : s))).pct;
  }

  const idEquip = (s) => s.acompanhamento_obra_itens?.equipamento_id || null;
  /* Cabeçalho de cada checklist: de qual equipamento é (ID, descrição e nº de série). */
  const rotuloEquipamento = (e, i) => [e.id, e.descricao || `Elevador ${i + 1}`, e.numero_serie && 'Nº de série ' + e.numero_serie].filter(Boolean).join(' · ');

  /* Um bloco por elevador que tem checklist, na ordem dos equipamentos. Lista única (sem elevador) = 1 bloco. */
  function agruparPorEquipamento(statusRows, equipamentos) {
    const grupos = (equipamentos || []).map((e, i) => ({ id: e.id, rotulo: rotuloEquipamento(e, i), linhas: statusRows.filter((s) => idEquip(s) === e.id) }))
      .filter((g) => g.linhas.length);
    const soltas = statusRows.filter((s) => !grupos.some((g) => g.id === idEquip(s)));
    if (soltas.length) grupos.unshift({ id: null, rotulo: 'Obra', linhas: soltas });
    return grupos;
  }

  /* Elevadores que ficaram sem checklist numa obra que usa checklist por elevador (incluídos depois). */
  function semChecklist(statusRows, equipamentos) {
    if (!statusRows.some(idEquip)) return [];
    return (equipamentos || []).map((e, i) => ({ ...e, rotulo: rotuloEquipamento(e, i) })).filter((e) => !statusRows.some((s) => idEquip(s) === e.id));
  }

  window.ChecklistObraCalc = { pesoNumero, validarModelo, mover, percentualDepois, agruparPorEquipamento, semChecklist };
}());
