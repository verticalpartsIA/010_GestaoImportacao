/* ============================================================
   checklist-obra-store.js — modelos de checklist e a lista de cada obra
   (módulo 9, Acompanhamento de Obra). Toda gravação passa por função do
   banco, que confere a alçada instalacao.montar_checklist.
   window.ChecklistObraStore
   ============================================================ */
(function () {
  'use strict';

  function sb() { return window.__VP_SB && window.__VP_SB.sb; }

  async function rpc(nome, args) {
    const { data, error } = await sb().rpc(nome, args);
    if (error) throw new Error(error.message);
    return data;
  }

  function registrar(acao, alvoId, detalhe) {
    if (window.VPLog) window.VPLog.registrar({ modulo: 'Instalação', acao, alvo_id: alvoId, detalhe });
  }

  /* Mudar a lista muda o percentual: reavalia o marco de 50% (mesma regra do envio do montador). */
  async function reavaliarMarco(dossierId) {
    if (window.AcompanhamentoObraStore) await window.AcompanhamentoObraStore.checarMetadeExecucao(dossierId);
  }

  async function podeMontar() {
    try { return !!(await window.PropostaStore?.temCapacidade('instalacao', 'montar_checklist')); } catch (e) { return false; }
  }

  async function listarModelos() {
    const { data, error } = await sb().from('acompanhamento_obra_modelos')
      .select('id, nome, ativo, atualizado_em, atualizado_por, acompanhamento_obra_modelo_itens(id, ordem, texto, peso)')
      .order('nome');
    if (error) throw new Error(error.message);
    return (data || []).map((m) => ({
      id: m.id, nome: m.nome, ativo: m.ativo, atualizadoEm: m.atualizado_em, atualizadoPor: m.atualizado_por,
      itens: (m.acompanhamento_obra_modelo_itens || []).slice().sort((a, b) => a.ordem - b.ordem)
        .map((i) => ({ ordem: i.ordem, texto: i.texto, peso: String(i.peso) })),
    }));
  }

  async function salvarModelo({ id, nome, ativo, itens }) {
    const limpos = itens.map((i) => ({ texto: i.texto.trim(), peso: window.ChecklistObraCalc.pesoNumero(i.peso) }));
    const novoId = await rpc('acomp_modelo_salvar', { p_id: id || null, p_nome: nome.trim(), p_ativo: ativo !== false, p_itens: limpos });
    registrar(id ? 'Alterou um modelo de checklist' : 'Criou um modelo de checklist', novoId, { nome: nome.trim(), tarefas: limpos.length });
    return novoId;
  }

  /* "ordens" = tarefas marcadas na seleção; as demais entram como "não se aplica". */
  async function aplicarModelo(dossierId, modeloId, ordens) {
    const n = await rpc('acomp_obra_aplicar_modelo', { p_dossier_id: dossierId, p_modelo_id: modeloId, p_ordens: ordens });
    registrar('Definiu o checklist da obra', dossierId, { modeloId, tarefasMarcadas: ordens.length, equipamentos: n });
    return n;
  }

  async function incluirEquipamento(dossierId, equipamentoId) {
    await rpc('acomp_obra_incluir_equipamento', { p_dossier_id: dossierId, p_equipamento_id: equipamentoId });
    registrar('Deu o checklist da obra a um equipamento', dossierId, { equipamentoId });
    await reavaliarMarco(dossierId);
  }

  async function definirAplica(dossierId, itemId, aplica, motivo, todos) {
    await rpc('acomp_obra_definir_aplica', { p_dossier_id: dossierId, p_item_id: itemId, p_aplica: aplica, p_motivo: motivo || null, p_todos: !!todos });
    registrar(aplica ? 'Voltou a aplicar uma tarefa do checklist' : 'Marcou tarefa do checklist como não se aplica', dossierId, { itemId, todos: !!todos, motivo: motivo || null });
    await reavaliarMarco(dossierId);
  }

  async function incluirTarefa(dossierId, texto, peso, motivo, equipamentoId) {
    await rpc('acomp_obra_incluir_tarefa', { p_dossier_id: dossierId, p_texto: texto, p_peso: window.ChecklistObraCalc.pesoNumero(peso), p_motivo: motivo || null, p_equipamento_id: equipamentoId || null });
    registrar('Incluiu tarefa no checklist da obra', dossierId, { texto, equipamentoId: equipamentoId || null, motivo: motivo || null });
  }

  window.ChecklistObraStore = { podeMontar, listarModelos, salvarModelo, aplicarModelo, incluirEquipamento, definirAplica, incluirTarefa };
}());
