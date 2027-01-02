/* Financeiro & Preços › Fiscal & Reforma: leitura (só SELECT). docs/modulos/05_financeiro_precos.md, 5.7.
   Quem pode: fiscal_reforma_pode() (Gelson, Diego e Juliana; migration 20270101230000). As notas da cópia do Omie
   (analise_notas) chegam pela função fiscal_notas_recuperacao(), que confere o mesmo acesso e dá erro para os demais.
   O catálogo de produtos vem de importacao_varejo_produtos. Falha de leitura vira erro na tela, nunca zero (Art. 9).
   Fase 2 (migration 20270102010000): itens das notas (fiscal_itens), tabela oficial de classificação
   (fiscal_classificacoes_lista), estado das leituras (fiscal_sync_estado), importação de XML (fiscal_importar_xml, a
   única escrita, só nos itens importados) e o pedido de leitura às Edge Functions sync-fiscal-itens e
   sync-fiscal-classificacoes (que só leem o Omie e a Receita). */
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

  /* Fase 2: itens de um período (a função já ordena e não repete XML de nota que veio do Omie). */
  async function carregarItens(de, ate) {
    return todas(() => sb().rpc('fiscal_itens', { p_de: de, p_ate: ate }));
  }

  async function carregarClassificacoes() {
    return todas(() => sb().rpc('fiscal_classificacoes_lista'));
  }

  async function estadoLeituras() {
    const r = await sb().rpc('fiscal_sync_estado');
    if (r.error) throw new Error(r.error.message);
    return r.data || [];
  }

  /* Itens já lidos pelo FiscalItensCalc.lerXml, de uma ou mais notas. Devolve quantos entraram. */
  async function importarXml(itens) {
    let total = 0;
    for (let i = 0; i < itens.length; i += 3000) {
      const r = await sb().rpc('fiscal_importar_xml', { p_itens: itens.slice(i, i + 3000) });
      if (r.error) throw new Error(r.error.message);
      total += Number(r.data) || 0;
    }
    return total;
  }

  /* Pede uma leitura (a função só lê) e chama de novo até terminar. `fonte`: 'itens' ou 'classificacoes'. */
  async function lerAgora(fonte, corpo) {
    const token = window.VpAuth && window.VpAuth.getAccessToken ? await window.VpAuth.getAccessToken() : null;
    if (!token) throw new Error('Sua sessão não está ativa neste navegador. Recarregue a página e tente de novo.');
    const nome = fonte === 'classificacoes' ? 'sync-fiscal-classificacoes' : 'sync-fiscal-itens';
    let body = corpo || {};
    for (let volta = 0; volta < 200; volta += 1) {
      const { data, error } = await sb().functions.invoke(nome, { body, headers: { Authorization: 'Bearer ' + token } });
      if (error) {
        let msg = error.message;
        try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (e) { /* mensagem padrão */ }
        throw new Error(msg);
      }
      if (!data || data.error) throw new Error((data && data.error) || 'Resposta vazia da leitura.');
      if (fonte === 'classificacoes' || data.fim) return data;
      body = data.proximo;
    }
    throw new Error('A leitura não terminou. Tente de novo.');
  }

  window.FiscalStore = {
    pode, carregarNotas, carregarCbsIbs, carregarParametros, carregarProdutos, ultimaLeitura,
    carregarItens, carregarClassificacoes, estadoLeituras, importarXml, lerAgora,
  };
})();
