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

  const OUTRA = 'Outra publicação foi feita enquanto você editava. Recarregue a página antes de publicar.';

  /* `versaoBase` = a versão em que a tela foi aberta. O índice único (documento, versao_base) do banco recusa a segunda
     publicação feita sobre a mesma base, mesmo que as duas cheguem juntas. */
  async function publicar(documento, alteracoes, versaoBase) {
    const c = sb(); if (!c) throw new Error('Supabase indisponível.');
    const [atual] = await historico(documento, 1);
    if (((atual && atual.id) || 0) !== (versaoBase || 0)) throw new Error(OUTRA);
    const { data, error } = await c.from('contrato_padrao_versoes').insert({ documento, alteracoes, versao_base: versaoBase || 0 })
      .select('id,publicado_por,publicado_em').single();
    if (error && error.code === '23505') throw new Error(OUTRA);
    if (error) throw new Error('O contrato padrão NÃO foi publicado: ' + error.message);
    window.VPLog?.registrar({ modulo: 'Contratos & Jurídico', acao: 'Publicou o contrato padrão', alvo: documento, alvo_id: String(data.id), detalhe: { alteracoes: alteracoes.length } });
    return data;
  }

  return { historico, copiaParaContratoNovo, publicar };
})();
