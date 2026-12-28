/* obra-historico-store.js — acontecimentos das conversas de obra (obra_historico_conversa). O navegador só lê e oculta. */
(function () {
  'use strict';
  const sb = () => window.__VP_SB && window.__VP_SB.sb;

  async function listar(codigoObra) {
    if (!codigoObra) return [];
    const itens = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await sb().from('obra_historico_conversa')
        .select('id, data, categoria, texto, quem, oculto_em, oculto_por, oculto_motivo')
        .eq('codigo_obra', codigoObra).order('data', { ascending: false }).order('id', { ascending: false })
        .range(de, de + 999);
      if (error) throw error;
      itens.push(...(data || []));
      if (!data || data.length < 1000) return itens;
    }
  }

  async function ocultar(id, ocultarItem, motivo) {
    const { error } = await sb().rpc('obra_historico_ocultar', { p_id: id, p_ocultar: ocultarItem, p_motivo: motivo || null });
    if (error) throw error;
    if (window.VPLog) window.VPLog.registrar({ modulo: 'Dossiê de Obras', acao: ocultarItem ? 'Ocultou item do histórico' : 'Voltou a mostrar item do histórico', alvo_id: String(id) });
  }

  window.ObraHistoricoStore = { listar, ocultar };
})();
