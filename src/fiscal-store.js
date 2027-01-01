/* Financeiro & Preços › Fiscal & Reforma: leitura (só SELECT). docs/modulos/05_financeiro_precos.md, 5.7.
   Quem pode: fiscal_reforma_pode() (Gelson, Diego e Juliana; migration 20270101230000). As notas da cópia do Omie
   (analise_notas) chegam pela função fiscal_notas_recuperacao(), que confere o mesmo acesso e dá erro para os demais.
   O catálogo de produtos vem de importacao_varejo_produtos. Falha de leitura vira erro na tela, nunca zero (Art. 9). */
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

  /* Sem resposta do banco = não pode (falha fechada). */
  async function pode() {
    try {
      const r = await sb().rpc('fiscal_reforma_pode');
      if (r.error) throw r.error;
      return r.data === true;
    } catch (e) {
      console.warn('[fiscal] não foi possível conferir o acesso:', e && e.message);
      return false;
    }
  }

  /* Notas com PIS destacado, só as colunas que a Recuperação usa (a função já ordena por id). */
  async function carregarNotas() {
    return todas(() => sb().rpc('fiscal_notas_recuperacao'));
  }

  /* Fase 3: CBS/IBS por nota desde 2026 (só cfop, cbs e ibs por CFOP). */
  async function carregarCbsIbs() {
    return todas(() => sb().rpc('fiscal_cbs_ibs_notas'));
  }

  /* Fase 4: CBS, IBS e ICMS padrão da Precificação (linha 'default' de parametros_fiscais_elevador, leitura aberta). */
  async function carregarParametros() {
    const r = await sb().from('parametros_fiscais_elevador').select('cbs_pct,ibs_pct,icms_venda_pct').eq('id', 'default').maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return r.data || null;
  }

  async function carregarProdutos() {
    return todas(() => sb().from('importacao_varejo_produtos').select('codigo,descricao,ncm,ativo').order('codigo'));
  }

  async function ultimaLeitura() {
    const r = await sb().rpc('fiscal_ultima_leitura_notas');
    if (r.error) return null;
    return r.data || null;
  }

  window.FiscalStore = { pode, carregarNotas, carregarCbsIbs, carregarParametros, carregarProdutos, ultimaLeitura };
})();
