/* ============================================================
   ncm-validacao-store.js — acesso a dados do Gate de Validação de NCM
   (Engenharia & Produto, PC-13). A decisão (validar / pedir revisão) só
   acontece pela função ncm_decidir do banco, que confere a alçada no servidor.
   window.NcmValidacaoStore
   ============================================================ */
window.NcmValidacaoStore = (() => {
  const _sb = () => {
    const c = window.__VP_SB && window.__VP_SB.sb;
    if (!c) throw new Error('Supabase não carregado');
    return c;
  };
  const N = () => window.NcmValidacao;
  const MODULO = 'ncm-validacao';

  /* Só destrava os botões; quem decide de verdade é o banco (ncm_decidir). */
  async function podeValidar() {
    try { return !!(await window.PropostaStore.temCapacidade(MODULO, 'validar')); } catch (e) { return false; }
  }

  /* acao: 'validar' | 'solicitar_revisao'. Erro de gravação sempre sobe para a tela (Art. 9). */
  async function decidir(fichaId, acao, motivo) {
    if (!fichaId) throw new Error('Salve a ficha antes de validar o NCM.');
    if (acao === 'solicitar_revisao' && !N().motivoRevisaoValido(motivo)) {
      throw new Error('Explique o motivo da revisão (mínimo ' + N().MOTIVO_MIN + ' letras).');
    }
    const { data, error } = await _sb().rpc('ncm_decidir', { p_ficha_id: fichaId, p_acao: acao, p_motivo: motivo || null });
    if (error) throw new Error(error.message || 'Não foi possível registrar a decisão do NCM.');
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Ficha Técnica', acao: acao === 'validar' ? 'Validou o NCM' : 'Solicitou revisão do NCM',
      alvo: fichaId, alvo_id: fichaId, detalhe: { ncm_status: data && data.ncm_status, motivo: acao === 'solicitar_revisao' ? motivo : undefined },
    });
    return data;
  }

  /* Estado salvo do NCM de uma ficha (é o que o banco tem, não o que está digitado na tela). */
  async function obter(fichaId) {
    if (!fichaId) return null;
    const { data, error } = await _sb().from('fichas_tecnicas')
      .select('id, codigo_produto, ncm_recomendado, ncm_status, ncm_motivo_revisao, ncm_data_validacao, ncm_validado_por')
      .eq('id', fichaId).maybeSingle();
    if (error) throw new Error(error.message);
    return data || null;
  }

  /* Histórico imutável de uma ficha, do mais novo para o mais antigo. */
  async function historico(fichaId) {
    const { data, error } = await _sb().from('ncm_historico_eventos')
      .select('id, tipo_evento, usuario_id, detalhes, data_evento')
      .eq('ficha_id', fichaId).order('data_evento', { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return data || [];
  }

  /* Soft Gate (P.I./Embarque): status do NCM por código de produto, via ficha. Retorna { itens, erro }.
     Leitura que falha NÃO vira "validado": a tela recebe erro:true e mostra o aviso de que não foi possível conferir. */
  async function statusPorCodigos(codigos) {
    const lista = Array.from(new Set((codigos || []).map((c) => String(c || '').trim()).filter(Boolean)));
    if (!lista.length) return { itens: [], erro: false };
    try {
      const { data, error } = await _sb().from('fichas_tecnicas')
        .select('id, codigo_produto, ncm_recomendado, ncm_status, ncm_motivo_revisao, arquivado')
        .in('codigo_produto', lista);
      if (error) throw error;
      const porCodigo = {};
      (data || []).filter((f) => !f.arquivado).forEach((f) => {
        const k = String(f.codigo_produto || '').trim();
        const atual = porCodigo[k];
        /* mais de uma ficha com o mesmo código: vale a pior situação (nunca esconde pendência) */
        if (!atual || N().estadoDe(f).chave !== 'validado') porCodigo[k] = f;
      });
      return { itens: lista.map((c) => ({ codigo: c, ficha: porCodigo[c] || null })), erro: false };
    } catch (e) {
      console.warn('[NcmValidacaoStore] falha ao ler status do NCM:', e && e.message);
      return { itens: lista.map((c) => ({ codigo: c, ficha: null })), erro: true };
    }
  }

  return { MODULO, podeValidar, obter, decidir, historico, statusPorCodigos };
})();
