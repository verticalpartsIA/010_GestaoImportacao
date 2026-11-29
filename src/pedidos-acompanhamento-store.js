/* ============================================================
   pedidos-acompanhamento-store.js
   Pedidos — acompanhamento de status de pedidos de compra (Nacional/
   Importação). NÃO é pedidos_fornecedor (esse é o envio de RFQ nacional
   com rastreamento de visualização/resposta) — são coisas diferentes.

   window.PedidosAcompanhamentoStore
   ============================================================ */
(function () {
  'use strict';

  function sb() { return (window.__VP_SB || {}).sb; }

  async function listarTodos() {
    const c = sb(); if (!c) return [];
    const { data, error } = await c.from('pedidos_acompanhamento').select('*').order('created_at', { ascending: false });
    if (error) { console.warn('[PedidosAcompanhamentoStore] listarTodos falhou', error); return []; }
    return data || [];
  }

  function _payload(form) {
    return {
      numero_pedido: form.numero_pedido || null, setor: form.setor || 'Nacional',
      fornecedor: form.fornecedor || null, descricao: form.descricao || null,
      status: form.status || 'Aberto', data_pedido: form.data_pedido || null,
      data_prevista: form.data_prevista || null, data_recebimento: form.data_recebimento || null,
      valor_total: form.valor_total !== '' && form.valor_total != null ? Number(form.valor_total) : null,
      moeda: form.moeda || 'BRL', observacoes: form.observacoes || null,
    };
  }

  async function criar(form) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const row = { ..._payload(form), created_by: (window.__VP_USER || {}).email || null };
    const { data, error } = await c.from('pedidos_acompanhamento').insert(row).select().single();
    if (error) throw error;
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Pedidos', acao: 'Criou pedido de acompanhamento', alvo: data.numero_pedido, alvo_id: data.id,
    });
    return data;
  }

  async function atualizar(id, form) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const row = { ..._payload(form), updated_at: new Date().toISOString() };
    const { data, error } = await c.from('pedidos_acompanhamento').update(row).eq('id', id).select().single();
    if (error) throw error;
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Pedidos', acao: 'Editou pedido de acompanhamento', alvo: data.numero_pedido, alvo_id: id,
    });
    return data;
  }

  async function remover(id) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { error } = await c.from('pedidos_acompanhamento').delete().eq('id', id);
    if (error) throw error;
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Pedidos', acao: 'Excluiu pedido de acompanhamento', alvo_id: id,
    });
  }

  /* Pedidos de Compra do Omie (só leitura): une as cópias do PCP e da Importação Varejo (ver PedidosOmieCalc).
     Pagina por .range(): o PostgREST corta em 1.000 linhas sem avisar. Falha de leitura LANÇA — a tela avisa, não mostra lista vazia. */
  async function _lerTudo(c, tabela, colunas, ordem) {   // `ordem` = colunas que identificam a linha: a paginação por .range() exige ordem estável
    const PAG = 1000; const todas = [];
    for (let de = 0; ; de += PAG) {
      let q = c.from(tabela).select(colunas); ordem.forEach((col) => { q = q.order(col, { ascending: true }); });
      const { data, error } = await q.range(de, de + PAG - 1);
      if (error) throw new Error(tabela + ': ' + (error.message || error));
      (data || []).forEach((r) => todas.push(r));
      if (!data || data.length < PAG) break;
    }
    return todas;
  }
  async function listarOmie() {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const [pcp, varejo, forn] = await Promise.all([
      _lerTudo(c, 'pcp_compras_itens', 'numero_pedido, codigo, quantidade, qtde_recebida, situacao, fornecedor_cod, data_pedido, data_previsao, valor_total', ['numero_pedido', 'codigo', 'item_id']),
      _lerTudo(c, 'importacao_varejo_pedidos_hist', 'pedido, codigo, qtde, qtde_recebida, fornecedor_codigo_omie, data_pedido, data_previsao', ['pedido', 'codigo']),
      c.from('importacao_varejo_fornecedor').select('fornecedor_codigo_omie, fornecedor_nome, fornecedor_exterior').not('fornecedor_codigo_omie', 'is', null).then(({ data, error }) => { if (error) throw new Error('importacao_varejo_fornecedor: ' + (error.message || error)); return data || []; }),
    ]);
    return window.PedidosOmieCalc.unirPedidos(pcp, varejo, forn);
  }

  window.PedidosAcompanhamentoStore = { listarTodos, listarOmie, criar, atualizar, remover };
}());
