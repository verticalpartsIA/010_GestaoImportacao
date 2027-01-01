/* Financeiro & Preços › Fiscal & Reforma: leitura (só SELECT). docs/modulos/05_financeiro_precos.md, 5.7.
   As notas vêm da cópia do Omie da CRM › Análise (analise_notas, RLS por analise_pode(): quem não está em
   analise_acessos não lê nada). O catálogo de produtos vem de importacao_varejo_produtos.
   Falha de leitura vira erro na tela, nunca zero (Art. 9). */
(function () {
  const sb = () => window.__VP_SB && window.__VP_SB.sb;

  async function todas(montar) {
    const out = [];
    for (let de = 0; ; de += 1000) {
      const r = await montar().range(de, de + 999);
      if (r.error) throw new Error(r.error.message);
      out.push(...r.data);
      if (r.data.length < 1000) return out;
    }
  }

  /* Vendas e devoluções de venda com PIS destacado: só o que a Recuperação usa. */
  async function carregarNotas() {
    return todas(() => sb().from('analise_notas')
      .select('id,numero,data,tipo_nf,finalidade,cfops,valor_produtos,icms,pis,cofins,cancelada,inutilizada,denegada')
      .gt('pis', 0).order('id'));
  }

  async function carregarProdutos() {
    return todas(() => sb().from('importacao_varejo_produtos').select('codigo,descricao,ncm,ativo').order('codigo'));
  }

  async function ultimaLeitura() {
    const r = await sb().from('analise_sync').select('terminado_em,ok').eq('ok', true).order('terminado_em', { ascending: false }).limit(1);
    if (r.error) return null;
    return (r.data && r.data[0] && r.data[0].terminado_em) || null;
  }

  window.FiscalStore = { carregarNotas, carregarProdutos, ultimaLeitura };
})();
