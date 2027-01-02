/* Gestão Importação › Compras: pendentes e a caminho (7.1). Só leitura, numa chamada: public.compras_acompanhamento().
   A trava está no banco (usuário ativo com "ver" em Painel, P.I. ou Importação). window.AcompanhamentoComprasStore */
(function () {
  'use strict';
  async function carregar() {
    const c = window.__VP_SB && window.__VP_SB.sb;
    if (!c) throw new Error('Banco não carregado');
    const { data, error } = await c.rpc('compras_acompanhamento');
    if (error) { const e = new Error(error.message || 'Falha ao ler as compras'); e.semAcesso = error.code === '42501'; throw e; }
    if (!data || !Array.isArray(data.pis)) throw new Error('O banco respondeu sem a lista de compras.');
    return data;
  }
  /* Quantos produtos a Importação Varejo manda comprar. A regra é dela (sugestaoCompra): aqui só se conta. */
  async function produtosParaComprar() {
    const r = await window.ImportacaoVarejoStore.carregar();
    return r.items.filter((i) => i.sugestaoCompra > 0 && !(i.caminhoTotal > 0)).length;
  }
  window.AcompanhamentoComprasStore = { carregar, produtosParaComprar };
}());
