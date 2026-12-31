/* CRM › Análise: leitura da cópia do Omie (tabelas analise_*, só quem analise_pode()) e pedido de atualização.
   docs/modulos/02_crm.md, 2.5.12. Falha de leitura sempre vira erro na tela, nunca zero. */
(function () {
  const sb = () => window.__VP_SB && window.__VP_SB.sb;
  const C = () => window.AnaliseBorderoCalc;

  async function todas(montar) {
    const out = [];
    for (let de = 0; ; de += 1000) {
      const r = await montar().range(de, de + 999);
      if (r.error) throw new Error(r.error.message);
      out.push(...r.data);
      if (r.data.length < 1000) return out;
    }
  }

  /* Tudo o que o Borderô de uma data precisa: o ano até ela e o próximo dia útil (o "Previsto"). */
  async function carregarBordero(data) {
    const ini = data.slice(0, 4) + '-01-01';
    const prox = C().proximoDiaUtil(data);
    const semana = C().periodos(data).semana.de; // pode começar em dezembro do ano anterior
    const desde = semana < ini ? semana : ini;
    const [lancamentos, notas, contas, vencidos, sync] = await Promise.all([
      todas(() => sb().from('analise_lancamentos').select('*').gte('data', desde).lte('data', prox).order('id')),
      todas(() => sb().from('analise_notas').select('id,numero,data,tipo_nf,finalidade,cliente,cfops,valor,cancelada,inutilizada,denegada').gte('data', desde).lte('data', data).order('id')),
      todas(() => sb().from('analise_contas').select('codigo,descricao,entra_caixa').order('codigo')),
      todas(() => sb().from('analise_vencidos').select('*').order('codigo_titulo')),
      todas(() => sb().from('analise_sync').select('terminado_em,ok,erro,de,ate').order('id', { ascending: false })),
    ]);
    return {
      lancamentos, notas, vencidos,
      contas: Object.fromEntries(contas.map((c) => [c.codigo, c.entra_caixa])),
      nomesConta: Object.fromEntries(contas.map((c) => [c.codigo, c.descricao])),
      ultimaOk: sync.find((s) => s.ok) || null,
      ultima: sync[0] || null,
      /* Sem uma leitura inteira desde o começo do ano, os totais do ano sairiam menores sem aviso. */
      completa: sync.some((s) => s.ok && s.de && s.de <= ini),
    };
  }

  /* Pede a leitura do Omie (a função só lê) e chama de novo até terminar. `aoAndar` recebe a etapa. */
  async function atualizar(corpo, aoAndar) {
    const token = window.VpAuth && window.VpAuth.getAccessToken ? await window.VpAuth.getAccessToken() : null;
    if (!token) throw new Error('Sua sessão não está ativa neste navegador. Recarregue a página e tente de novo.');
    let body = corpo || {};
    for (let volta = 0; volta < 200; volta += 1) {
      const { data, error } = await sb().functions.invoke('sync-analise-omie', { body, headers: { Authorization: 'Bearer ' + token } });
      if (error) {
        let msg = error.message;
        try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (e) { /* mensagem padrão */ }
        throw new Error(msg);
      }
      if (!data || data.error) throw new Error((data && data.error) || 'Resposta vazia da leitura do Omie.');
      if (data.fim) return;
      body = data.proximo;
      if (aoAndar) aoAndar(body.passo);
    }
    throw new Error('A leitura do Omie não terminou. Tente de novo.');
  }

  /* Premissas salvas. Enquanto a tabela não existir, vale o padrão do código (e a aba Premissas avisa). */
  async function lerPremissas() {
    const r = await sb().from('analise_premissas').select('chave,valor,atualizado_por,atualizado_em').order('chave');
    if (r.error) {
      if (['42P01', 'PGRST205'].includes(r.error.code)) return { linhas: [], semTabela: true };
      throw new Error(r.error.message);
    }
    return { linhas: r.data, semTabela: false };
  }
  async function salvarPremissas(valores) {
    const u = await sb().auth.getUser();
    const email = (u.data && u.data.user && u.data.user.email) || null;
    const linhas = Object.entries(valores).map(([chave, valor]) => ({ chave, valor, atualizado_por: email, atualizado_em: new Date().toISOString() }));
    const r = await sb().from('analise_premissas').upsert(linhas, { onConflict: 'chave' });
    if (r.error) throw new Error(r.error.message);
    if (window.VPLog) window.VPLog.registrar({ modulo: 'CRM', acao: 'Salvou as premissas da Análise', alvo_id: 'premissas', detalhe: valores });
  }

  /* A DRE de um ano compara com o anterior, então lê os dois. */
  async function carregarDre(ano) {
    const ini = Math.max(2025, ano - 1) + '-01-01';
    const fim = ano + '-12-31';
    const [notas, titulos, sync, categorias, premissas] = await Promise.all([
      todas(() => sb().from('analise_notas').select('id,data,tipo_nf,finalidade,categoria,cancelada,inutilizada,denegada,por_cfop').gte('data', ini).lte('data', fim).order('id')),
      todas(() => sb().from('analise_titulos').select('codigo,tipo,categoria,emissao,valor,com_nota').gte('emissao', ini).lte('emissao', fim).order('codigo').order('tipo').order('categoria')),
      todas(() => sb().from('analise_sync').select('terminado_em,ok,erro,detalhe').order('id', { ascending: false })),
      todas(() => sb().from('analise_categorias').select('codigo,descricao').order('codigo')),
      lerPremissas(),
    ]);
    window.AnaliseDreCalc.usarPremissas(Object.fromEntries(premissas.linhas.map((l) => [l.chave, l.valor])));
    return { notas, titulos, categorias, premissas, ultimaOk: sync.find((s) => s.ok && s.detalhe && s.detalhe.dre) || null, ultima: sync[0] || null };
  }

  /* A ponte do caixa usa os dados da DRE mais o extrato dos mesmos anos. */
  async function carregarCaixa(ano) {
    const ini = Math.max(2025, ano - 1) + '-01-01';
    const fim = ano + '-12-31';
    const [dre, lancamentos, contas] = await Promise.all([
      carregarDre(ano),
      todas(() => sb().from('analise_lancamentos').select('conta,data,valor,categoria,situacao').gte('data', ini).lte('data', fim).order('id')),
      todas(() => sb().from('analise_contas').select('codigo,entra_caixa').order('codigo')),
    ]);
    return { ...dre, lancamentos, contas };
  }

  /* Auditoria: junta o que o HUB registra com o que foi lido do Omie. */
  async function carregarAuditoria(ano) {
    const [dre, pagamentos, dossies, diario, parceiros, clientes, vencidos, embarques, lancamentos] = await Promise.all([
      carregarDre(ano),
      todas(() => sb().from('omie_pagamentos_cache').select('dossier_id,empresa_id,fonte,pago,valor_a_pagar,data_previsao,data_vencimento').eq('pago', false).eq('fonte', 'empresa').order('codigo_lancamento_omie')),
      todas(() => sb().from('dossier_obra').select('id,client_name,status_master,equipamento_entregue,cliente_id').order('id')),
      todas(() => sb().from('acompanhamento_obra_status').select('dossier_id,flegado,flegado_em,aplica,acompanhamento_obra_itens(id,ordem,peso,dossier_id)').order('dossier_id').order('item_id')),
      todas(() => sb().from('parceiros_instaladores').select('id,nome').order('id')),
      todas(() => sb().from('clientes').select('id,codigo_cliente_omie').not('codigo_cliente_omie', 'is', null).order('id')),
      todas(() => sb().from('analise_vencidos').select('codigo_cliente,cliente,vencimento,valor').order('codigo_titulo')),
      todas(() => sb().from('embarques_importacao').select('nome_embarque,status_etapa,etd_atual,eta_atual,eta_santos,presenca_carga,di,data_entrega,arquivado').order('id')),
      todas(() => sb().from('analise_lancamentos').select('data,valor,categoria,natureza,situacao').eq('categoria', '1.04.01').order('id')),
    ]);
    const extras = await todas(() => sb().from('analise_notas').select('data,tipo_nf,inutilizada,valor').eq('inutilizada', true).order('id'));
    return { ...dre, notasInutilizadas: extras, pagamentos, dossies, diario, parceiros, clientes, vencidos, embarques, lancamentos };
  }

  /* Metas: pedidos de venda que o HUB já recebe do Omie (os mesmos de Vendas e Metas). */
  async function carregarMetas(base) {
    const [vendas, vendedores, clientes, linhas, tratativas, sync] = await Promise.all([
      todas(() => sb().from('crm_vendas').select('codigo_pedido,etapa,cancelado,devolvido,pendente,fora_motivo,data_venda,codigo_cliente,vendedor_codigo,valor_total').gte('data_venda', '2024-01-01').lte('data_venda', base + '-12-31').order('codigo_pedido')),
      todas(() => sb().from('crm_vendedores').select('*').order('codigo')),
      todas(() => sb().from('crm_clientes').select('codigo,nome').order('codigo')),
      todas(() => sb().from('crm_propostas_omie').select('codigo_pedido,numero_pedido,data_emissao,vendedor_codigo,codigo_cliente,valor_total,cancelado,convertida,data_conversao').gte('data_emissao', base + '-01-01').order('codigo_pedido')),
      todas(() => sb().from('crm_propostas_tratativas').select('chave_proposta,status_tratativa').eq('origem', 'omie').order('chave_proposta')),
      todas(() => sb().from('crm_sync').select('atualizado_em').order('id')),
    ]);
    const propostas = window.AnaliseMetasCalc.propostasAbertas(linhas, tratativas, window.CrmPropostasCalc);
    /* Fotos do ranking, como na tela Vendas; se não der para ler, o ranking mostra as iniciais. */
    const colaboradores = await todas(() => sb().from('colaboradores_vpsistema').select('nome,email,avatar_url').order('nome')).catch(() => []);
    return { vendas, vendedores, clientes, propostas, colaboradores, atualizadoEm: sync.map((s) => s.atualizado_em).filter(Boolean).sort().pop() || null };
  }

  window.AnaliseStore = { salvarPremissas, carregarMetas, carregarBordero, carregarDre, carregarCaixa, carregarAuditoria, atualizar };
})();
