/* Comercial | Pré-venda › Consulta de Preços: leitura pelas funções do banco (window.ConsultaPrecosStore).
   A trava de verdade está no banco: o vendedor nunca recebe custo nem fornecedor. docs/modulos/04_comercial_pre_venda.md, 4.7. */
(function () {
  const rpc = async (nome, args) => {
    const { data, error } = await window.__VP_SB.sb.rpc(nome, args);
    if (error) throw new Error(error.message);
    return data;
  };
  let cache = null; // { email, promessa }

  /* 'restrito' (vê custo e fornecedor), 'vendedor' ou null. Sem resposta do banco = não pode (falha fechada). */
  function acesso() {
    const email = String((window.__VP_USER || {}).email || '').toLowerCase();
    if (cache && cache.email === email) return cache.promessa;
    const promessa = Promise.resolve().then(() => rpc('consulta_precos_acesso'))
      .then((r) => (r === 'restrito' || r === 'vendedor' ? r : null))
      .catch((e) => { console.warn('[consulta-precos] não foi possível conferir o acesso:', e.message); cache = null; return null; });
    cache = { email, promessa };
    return promessa;
  }
  const buscar = (filtro, cliente) => rpc('consulta_precos_buscar', { p_filtro: filtro, p_cliente: cliente || null });
  const clientes = async (texto) => (await rpc('consulta_precos_clientes', { p_busca: texto })) || [];
  /* Mapa código → { fornecedor, custo, data }. Só responde para a lista restrita. */
  const custos = async (codigos) => Object.fromEntries(((await rpc('consulta_precos_custos', { p_codigos: codigos })) || []).map((c) => [c.codigo, c]));

  window.ConsultaPrecosStore = { acesso, buscar, clientes, custos };
})();
