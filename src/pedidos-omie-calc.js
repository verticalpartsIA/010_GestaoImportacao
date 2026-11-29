/* ============================================================
   pedidos-omie-calc.js — regras puras da tela PEDIDOS (Suprimentos & Importação › Pedidos), que lê os Pedidos de Compra do Omie.
   Testadas em pedidos-omie-calc.test.js. window.PedidosOmieCalc. Só leitura/apresentação.

   Fontes (duas cópias do mesmo Pedido de Compra do Omie, já sincronizadas):
   - PCP (`pcp_compras_itens`): itens do PCP, com valor e situação;
   - Varejo (`importacao_varejo_pedidos_hist`): revenda importada, sem valor.
   Decisões do Gelson (29/11/2026): unir as duas por nº do pedido; separar Nacional × Importação pelo fornecedor ser do EXTERIOR
   (cadastro do fornecedor no Omie, quando sincronizado); o que não se sabe fica em Nacional e marcado "não classificado".
   ============================================================ */
(function () {
  'use strict';

  function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
  function chave(v) { return String(v == null ? '' : v).trim(); }

  /* Item recebido: recebeu a quantidade pedida; ou, sem quantidade recebida gravada, a situação diz "recebido". */
  function itemRecebido(it) {
    const q = num(it.qtde); const r = it.recebida;
    if (r != null && q > 0) return num(r) >= q;
    return it.situacao === 'recebido';
  }

  /* Situação do pedido a partir dos itens: recebido (todos), parcial (alguns, ou recebimento parcial de algum), pendente (nenhum). */
  function situacaoDoPedido(itens) {
    if (!itens.length) return 'pendente';
    const todos = itens.every(itemRecebido);
    if (todos) return 'recebido';
    const algum = itens.some((i) => itemRecebido(i) || num(i.recebida) > 0);
    return algum ? 'parcial' : 'pendente';
  }

  function menorData(a, b) { if (!a) return b || null; if (!b) return a; return a < b ? a : b; }

  /* pcpItens: linhas de pcp_compras_itens; varejoItens: linhas de importacao_varejo_pedidos_hist;
     fornecedores: [{ fornecedor_codigo_omie, fornecedor_nome, fornecedor_exterior }].
     Devolve pedidos únicos, mais recentes primeiro. */
  function unirPedidos(pcpItens, varejoItens, fornecedores) {
    const forn = {};
    (Array.isArray(fornecedores) ? fornecedores : []).forEach((f) => {
      const k = chave(f && f.fornecedor_codigo_omie); if (!k) return;
      const atual = forn[k] || {};
      forn[k] = {
        nome: atual.nome || f.fornecedor_nome || null,
        exterior: atual.exterior === true ? true : (f.fornecedor_exterior === true ? true : (f.fornecedor_exterior === false ? false : (atual.exterior == null ? null : atual.exterior))),
      };
    });

    const pedidos = {};
    const pega = (numero) => pedidos[numero] || (pedidos[numero] = { numero, origens: [], fornecedorCod: null, dataPedido: null, previsao: null, valorTotal: null, itens: [], _porCodigo: {} });

    (Array.isArray(pcpItens) ? pcpItens : []).forEach((r) => {
      const n = chave(r.numero_pedido); if (!n) return;
      const p = pega(n);
      if (!p.origens.includes('PCP')) p.origens.push('PCP');
      p.fornecedorCod = p.fornecedorCod || (r.fornecedor_cod != null ? chave(r.fornecedor_cod) : null);
      p.dataPedido = menorData(p.dataPedido, r.data_pedido);
      p.previsao = menorData(p.previsao, r.data_previsao);
      if (r.valor_total != null) p.valorTotal = (p.valorTotal || 0) + num(r.valor_total);
      const it = { codigo: chave(r.codigo), qtde: num(r.quantidade), recebida: r.qtde_recebida == null ? null : num(r.qtde_recebida), situacao: r.situacao || null };
      p.itens.push(it); p._porCodigo[it.codigo] = true;
    });

    (Array.isArray(varejoItens) ? varejoItens : []).forEach((r) => {
      const n = chave(r.pedido); if (!n) return;
      const p = pega(n);
      if (!p.origens.includes('Varejo')) p.origens.push('Varejo');
      p.fornecedorCod = p.fornecedorCod || (r.fornecedor_codigo_omie != null ? chave(r.fornecedor_codigo_omie) : null);
      p.dataPedido = menorData(p.dataPedido, r.data_pedido);
      p.previsao = menorData(p.previsao, r.data_previsao);
      const codigo = chave(r.codigo);
      if (p._porCodigo[codigo]) return;   // pedido nas duas cópias: o item do PCP (com valor e situação) vale
      p.itens.push({ codigo, qtde: num(r.qtde), recebida: r.qtde_recebida == null ? null : num(r.qtde_recebida), situacao: null });
      p._porCodigo[codigo] = true;
    });

    return Object.values(pedidos).map((p) => {
      const f = p.fornecedorCod ? forn[p.fornecedorCod] : null;
      const exterior = f && f.exterior != null ? f.exterior : null;
      return {
        numero: p.numero, origens: p.origens, fornecedorCod: p.fornecedorCod, fornecedorNome: f ? f.nome : null,
        exterior, classificado: exterior !== null, setor: exterior === true ? 'Importação' : 'Nacional',
        dataPedido: p.dataPedido, previsao: p.previsao, valorTotal: p.valorTotal, itens: p.itens, situacao: situacaoDoPedido(p.itens),
      };
    }).sort((a, b) => String(b.dataPedido || '').localeCompare(String(a.dataPedido || '')) || String(b.numero).localeCompare(String(a.numero)));
  }

  window.PedidosOmieCalc = { unirPedidos, situacaoDoPedido, itemRecebido };
})();
