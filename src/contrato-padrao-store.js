/* Contrato PADRÃO (Jurídico): publicações em contrato_padrao_versoes. Vale a mais recente; nada se edita nem se apaga.
   Erro de leitura NUNCA vira "sem padrão": o contrato novo nasceria com o texto antigo sem ninguém saber. */
window.ContratoPadraoStore = (() => {
  const sb = () => window.__VP_SB && window.__VP_SB.sb;

  async function historico(documento, limite) {
    const c = sb(); if (!c) throw new Error('Supabase indisponível.');
    const { data, error } = await c.from('contrato_padrao_versoes').select('id,documento,alteracoes,publicado_por,publicado_em')
      .eq('documento', documento).order('id', { ascending: false }).limit(limite || 30);
    if (error) throw new Error('Não foi possível ler o contrato padrão: ' + error.message);
    return data || [];
  }

  /* A cópia que o contrato NOVO guarda em form_state.padrao. */
  async function copiaParaContratoNovo(documento) {
    const [v] = await historico(documento, 1);
    return v ? { versao: v.id, publicado_em: v.publicado_em, alteracoes: v.alteracoes || [] } : { versao: 0, alteracoes: [] };
  }

  /* `versaoBase` = a versão em que a tela foi aberta: se outra pessoa publicou depois, não sobrescreve. */
  async function publicar(documento, alteracoes, versaoBase) {
    const c = sb(); if (!c) throw new Error('Supabase indisponível.');
    const [atual] = await historico(documento, 1);
    if (((atual && atual.id) || 0) !== (versaoBase || 0)) throw new Error('Outra publicação foi feita enquanto você editava. Recarregue a página antes de publicar.');
    const { data, error } = await c.from('contrato_padrao_versoes').insert({ documento, alteracoes }).select('id,publicado_por,publicado_em').single();
    if (error) throw new Error('O contrato padrão NÃO foi publicado: ' + error.message);
    window.VPLog?.registrar({ modulo: 'Contratos & Jurídico', acao: 'Publicou o contrato padrão', alvo: documento, alvo_id: String(data.id), detalhe: { alteracoes: alteracoes.length } });
    return data;
  }

  return { historico, copiaParaContratoNovo, publicar };
})();
