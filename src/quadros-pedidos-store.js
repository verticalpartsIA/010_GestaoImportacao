/* ============================================================
   quadros-pedidos-store.js — carga de dados do módulo Quadros de Comando (04/11/2026). SÓ LEITURA.
   window.QuadrosPedidosStore.carregar(sb) → lista de pedidos (uma linha por pedido de venda do Omie). Usada pelas telas
   "Pedidos com Quadro" e "Separação PV QC", para as duas mostrarem sempre os mesmos pedidos.
   Quem entra: pedidos do Omie na etapa 20 que têm item que é quadro de comando (pcp_quadro_variante) + o pedido de toda OP de quadro
   ativa (aguardando/em produção), inclusive Ordem de Serviço (pedido da OP-mãe) e proposta (etapa 00). OP de quadro SEM pedido de
   venda do Omie não entra (decisão do Gelson, 04/11/2026: não se fabrica o que não é pedido de venda).
   Cada linha traz: itens (com estoque físico e falta), pedido, ops, esperado (nº de quadros), fab {pct, sub}, sep {linhas, unidades}, itensSeparar [...], cabos,
   numero, cliente, vendedor, incluido, prazo. Regras puras em quadros-pedidos-calc.js; andamento = mesmo % da Evolução da Fabricação.
   ============================================================ */
(function () {
  'use strict';

  // Lê do banco TUDO o que a montagem precisa, em formato de dados brutos (o mesmo que a função pública qc_publico_dados devolve).
  async function buscarDados(sb) {
    const FQ = window.FabricacaoQuadroStore;
    // 1) quais códigos são quadro de comando
    const v = await sb.from('pcp_quadro_variante').select('codigo_produto');
    if (v.error) throw v.error;
    const codigosQuadro = Array.from(new Set((v.data || []).map((x) => x.codigo_produto).filter(Boolean)));

    // 1b) pedidos ARQUIVADOS (migration 20261121100000): saem das listas. Falha ao ler (sem alçada) = não filtra, nunca derruba a tela.
    let arquivados = new Set();
    try {
      const a = await sb.rpc('qc_arquivados_listar');
      if (!a.error && a.data && a.data.length) {
        const pa = await sb.from('pcp_pedidos').select('codigo_pedido').in('numero_pedido', a.data.map((x) => x.numero_pedido)).limit(2000);
        if (!pa.error) arquivados = new Set((pa.data || []).map((x) => String(x.codigo_pedido)));
      }
    } catch (e) { /* segue sem filtrar */ }

    // 2) as OPs de quadro que a Evolução da Fabricação lista (aguardando / em produção) e as OPs-mãe delas (para a Ordem de Serviço)
    const o = await sb.from('pcp_ordens')
      .select('id, numero, titulo, produto, cliente, status, prazo_entrega, data_abertura, pedido_codigo, ordem_mae_id')
      .eq('frente', 'quadro').in('status', ['aguardando', 'em_producao']);
    if (o.error) throw o.error;
    let ops = o.data || [];
    // 2b) quadros já conferidos (tela Fabricação): contam como 100% enquanto o pedido deles estiver na lista (montar descarta os outros).
    //     Falha ao ler não derruba a tela: só deixa de contar o que já foi conferido.
    const cf = await sb.from('pcp_ordens')
      .select('id, numero, titulo, produto, cliente, status, prazo_entrega, data_abertura, pedido_codigo, ordem_mae_id')
      .eq('frente', 'quadro').eq('status', 'concluida').not('conferida_em', 'is', null).order('conferida_em', { ascending: false }).limit(500);
    if (!cf.error) ops = ops.concat(cf.data || []);
    const maeIds = Array.from(new Set(ops.map((x) => x.ordem_mae_id).filter(Boolean)));
    const maePedido = {};
    if (maeIds.length) {
      const m = await sb.from('pcp_ordens').select('id, pedido_codigo').in('id', maeIds);
      if (m.error) throw m.error;
      (m.data || []).forEach((x) => { maePedido[x.id] = x.pedido_codigo; });
    }
    if (arquivados.size) ops = ops.filter((x) => !arquivados.has(String(x.pedido_codigo != null ? x.pedido_codigo : maePedido[x.ordem_mae_id])));

    // 3) andamento de cada OP de quadro (o mesmo cálculo da Evolução da Fabricação)
    const [checklist, st] = await Promise.all([
      FQ.listarItens(),
      ops.length ? sb.from('fabricacao_quadro_status').select('*, fabricacao_quadro_itens(id, texto, ordem, peso)').in('ordem_id', ops.map((x) => x.id)) : Promise.resolve({ data: [] }),
    ]);
    if (st.error) throw st.error;

    // 4) pedidos do Omie que têm item de quadro (quantos quadros cada um tem)
    let itensQuadro = [];
    if (codigosQuadro.length) {
      const it = await sb.from('pcp_pedido_itens').select('codigo_pedido, codigo, quantidade').in('codigo', codigosQuadro).limit(5000);
      if (it.error) throw it.error;
      itensQuadro = (it.data || []).filter((x) => !arquivados.has(String(x.codigo_pedido)));
    }

    // 5) cabeçalho e itens dos pedidos (da união das duas fontes)
    const C = window.QuadrosPedidosCalc;
    const qtdIds = Array.from(new Set(itensQuadro.map((x) => String(x.codigo_pedido))));
    const idsOps = new Set(ops.map((op) => C.chaveDaOp(op, maePedido[op.ordem_mae_id])).filter((k) => !k.startsWith('op:')));
    const ids = Array.from(new Set([...qtdIds, ...idsOps])).filter((k) => !arquivados.has(k));
    let pedidos = [], itens = [];
    if (ids.length) {
      const [p, ip] = await Promise.all([
        sb.from('pcp_pedidos')
          .select('codigo_pedido, numero_pedido, etapa, origem, cancelado, so_separacao, cliente_nome, vendedor_nome, data_pedido, data_previsao')
          .in('codigo_pedido', ids).limit(1000),
        sb.from('pcp_pedido_itens').select('codigo_pedido, codigo, descricao, unidade, quantidade, obs_item').in('codigo_pedido', ids).limit(5000),
      ]);
      if (p.error) throw p.error;
      if (ip.error) throw ip.error;
      pedidos = p.data || []; itens = ip.data || [];
    }

    // 6) estoque físico dos itens com código de estoque (a linha de componente "<ITEM>#n" não tem). Falha ao ler NÃO derruba a tela:
    //    as linhas ficam com estoque desconhecido (null) e `estoqueErro` diz por quê (a tela mostra "—" e avisa).
    const codigos = new Set();
    itens.forEach((i) => { if (i.codigo && !String(i.codigo).includes('#')) codigos.add(String(i.codigo)); });
    const fisico = {};
    let estoqueErro = null;
    try {
      const lista = Array.from(codigos);
      for (let k = 0; k < lista.length; k += 150) {
        const parte = lista.slice(k, k + 150);
        const a = await sb.from('importacao_varejo_estoque').select('codigo, fisico').in('codigo', parte);
        if (a.error) throw a.error;
        (a.data || []).forEach((x) => { fisico[String(x.codigo).toUpperCase()] = Number(x.fisico) || 0; });
        const faltam = parte.filter((c) => fisico[c.toUpperCase()] === undefined);
        if (faltam.length) {
          const b = await sb.from('pcp_estoque').select('codigo, quantidade, local_estoque').in('codigo', faltam);
          if (b.error) throw b.error;
          (b.data || []).forEach((x) => { const c = String(x.codigo).toUpperCase(); fisico[c] = (fisico[c] || 0) + (Number(x.quantidade) || 0); });
        }
      }
    } catch (e) { estoqueErro = (e && e.message) || String(e); }
    return { codigosQuadro, ops, maePedido, status: st.data || [], checklist, itensQuadro, pedidos, itens, fisico, estoqueErro };
  }

  async function carregar(sb) { return montar(await buscarDados(sb)); }

  // Monta as linhas (uma por pedido) a partir dos dados brutos — mesma função para a tela interna e para os links públicos.
  function montar(d) {
    const C = window.QuadrosPedidosCalc, FC = window.FabricacaoQuadroCalc;
    const { codigosQuadro, ops, maePedido, checklist: chk, itensQuadro } = d;
    const statusPorOp = {};
    (d.status || []).forEach((s) => { (statusPorOp[s.ordem_id] = statusPorOp[s.ordem_id] || []).push(s); });
    const pctDaOp = (op) => (op.status === 'concluida' ? 100 : FC.resumoProgresso(FC.mergeStatusComItens(chk, statusPorOp[op.id] || [])).pct);
    const qtdQuadros = {};
    (itensQuadro || []).forEach((x) => { qtdQuadros[String(x.codigo_pedido)] = (qtdQuadros[String(x.codigo_pedido)] || 0) + Math.max(1, Math.round(Number(x.quantidade) || 1)); });
    const chaveOp = (op) => C.chaveDaOp(op, maePedido[op.ordem_mae_id]);
    const ped = {}, itensPorPedido = {};
    (d.pedidos || []).forEach((x) => { ped[String(x.codigo_pedido)] = x; });
    (d.itens || []).forEach((x) => { (itensPorPedido[String(x.codigo_pedido)] = itensPorPedido[String(x.codigo_pedido)] || []).push(x); });

    // 6) uma linha por pedido
    const porChave = new Map();
    const linha = (k) => { if (!porChave.has(k)) porChave.set(k, { chave: k, ops: [], esperado: 0, pedido: ped[k] || null }); return porChave.get(k); };
    Object.keys(qtdQuadros).forEach((k) => {
      const p = ped[k];
      if (p && p.etapa === '20' && !p.cancelado && !p.so_separacao) linha(k).esperado = qtdQuadros[k];
    });
    ops.filter((op) => op.status !== 'concluida').forEach((op) => { linha(chaveOp(op)).ops.push(op); });
    // Conferida entra só em pedido que já está na lista; sozinha, não traz o pedido de volta.
    ops.filter((op) => op.status === 'concluida' && porChave.has(chaveOp(op))).forEach((op) => { linha(chaveOp(op)).ops.push(op); });

    const linhasFinais = Array.from(porChave.values()).filter((r) => r.pedido).map((r) => {
      const f = C.progressoFabricacao(r.ops.map(pctDaOp), r.esperado);
      // Quadro de comando = código de variante ou o produto da OP de quadro (ex.: 702b/704b); cabos vão no kit do quadro.
      const codigosDoQuadro = [...codigosQuadro, ...r.ops.map((x) => x.produto).filter(Boolean)];
      const itens = itensPorPedido[r.chave] || [];
      const res = C.resumoItens(itens, codigosDoQuadro);
      const kit = res.cabos ? ` + ${res.cabos} itens do kit` : '';
      const fab = f ? { pct: f.pct, sub: (!f.ops ? 'sem OP' : (f.esperado > f.ops ? `${f.ops} de ${f.esperado} quadros com OP` : `${f.ops} quadro(s)`)) + kit } : null;
      const op0 = r.ops[0] || null;
      return {
        ...r, fab, sep: res.separacao, cabos: res.cabos, itensSeparar: C.itensParaSeparar(itens, codigosDoQuadro),
        // Separação FAB QC = cabos do kit + componentes do quadro (linhas da observação do item no Omie, ver componentesDoQuadro).
        itensKit: C.itensDoKit(itens, codigosDoQuadro).map((i) => ({ ...i, grupo: 'Cabo do kit' })),
        itensComponentes: C.componentesDoQuadro(itens, codigosDoQuadro).map((i) => ({ ...i, rotulo: i.codigo.replace('#', ' · item '), grupo: 'Componente do quadro' })),
        numero: r.pedido.numero_pedido,
        cliente: r.pedido.cliente_nome || (op0 && op0.cliente) || null,
        vendedor: r.pedido.vendedor_nome,
        incluido: r.pedido.data_pedido,
        prazo: r.pedido.data_previsao,
      };
    }).sort((a, b) => String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')));

    const fisico = d.fisico || {}, estoqueErro = d.estoqueErro || null;
    const estoqueDe = (i) => (estoqueErro || String(i.codigo).includes('#') ? null : (fisico[String(i.codigo).toUpperCase()] ?? null));
    const comEstoque = (i) => ({ ...i, estoque: estoqueDe(i), falta: C.calcularFalta(i.quantidade, estoqueDe(i)) });
    return linhasFinais.map((r) => ({ ...r, itensSeparar: r.itensSeparar.map(comEstoque), itensKit: r.itensKit.map(comEstoque), itensComponentes: r.itensComponentes.map(comEstoque), estoqueErro }));
  }

  /* "Peguei" dos itens a separar (tabela qc_separacao_itens, só por função: exige sessão real do portal + alçada
     quadros-separacao ver/editar). Chave do mapa: "<codigo_pedido>|<CODIGO>" → { por, em }. Falha vira erro (nunca silenciosa). */
  const chavePeguei = (codigoPedido, codigo) => `${codigoPedido}|${String(codigo).toUpperCase()}`;

  async function listarPegos(sb, codigosPedido) {
    const ids = (codigosPedido || []).map(Number).filter(Boolean);
    if (!ids.length) return {};
    const { data, error } = await sb.rpc('qc_separacao_listar', { p_pedidos: ids });
    if (error) throw error;
    const m = {};
    (data || []).forEach((x) => { m[chavePeguei(x.codigo_pedido, x.codigo)] = { por: x.peguei_por, em: x.peguei_em }; });
    return m;
  }

  async function marcar(sb, codigoPedido, codigo, peguei) {
    const { data, error } = await sb.rpc('qc_separacao_marcar', { p_codigo_pedido: Number(codigoPedido), p_codigo: String(codigo), p_peguei: !!peguei });
    if (error) throw error;
    return data;
  }

  /* Anotações por item: previsão de entrega, observação e ESTOQUE REAL digitado (tabela qc_separacao_previsao, migrations 20261104140000 e 20261104150000; só por função, mesma alçada do Peguei).
     Mapa "<codigo_pedido>|<CODIGO>" → { previsao 'AAAA-MM-DD' | null, obs, por, em }. */
  async function listarPrevisoes(sb, codigosPedido) {
    const ids = (codigosPedido || []).map(Number).filter(Boolean);
    if (!ids.length) return {};
    const { data, error } = await sb.rpc('qc_separacao_previsao_listar', { p_pedidos: ids });
    if (error) throw error;
    const m = {};
    (data || []).forEach((x) => { m[chavePeguei(x.codigo_pedido, x.codigo)] = { previsao: x.previsao, obs: x.obs, estoque_real: x.estoque_real == null ? null : Number(x.estoque_real), por: x.atualizado_por, em: x.atualizado_em }; });
    return m;
  }

  async function gravarPrevisao(sb, codigoPedido, codigo, previsao, obs, estoqueReal) {
    const real = estoqueReal === '' || estoqueReal == null ? null : Number(estoqueReal);
    const { data, error } = await sb.rpc('qc_separacao_previsao_gravar', { p_codigo_pedido: Number(codigoPedido), p_codigo: String(codigo), p_previsao: previsao || null, p_obs: obs || null, p_estoque_real: real });
    if (error) throw error;
    return data;
  }

  /* Links públicos (migration 20261105100000): o token é secreto; quem tem alçada ver obtém, quem tem editar cria/renova. */
  async function linkPublico(sb, tipo, renovar) {
    const { data, error } = await sb.rpc('qc_publico_link_obter', { p_tipo: tipo, p_renovar: !!renovar });
    if (error) throw error;
    return `${window.location.origin}/quadros-publico/${tipo}/${data}`;
  }

  /* ---------- Formulário do cliente por pedido (10/11/2026; spec 2026-11-10-quadro-link-por-pedido-pdf.md) ----------
     Tabela qc_pedido_formularios (fechada): o hub lê por alçada "ver" e grava SÓ pelas funções (alçada "link_cliente").
     Nada aqui escreve no Omie. Mapa "<codigo_pedido>" → { id, token, status, resumo, respondido_em, … } (só o link ativo). */
  async function listarFormularios(sb) {
    const { data, error } = await sb.from('qc_pedido_formularios')
      .select('id, token, codigo_pedido, numero_pedido, cliente_nome, status, resumo, respondido_em, corrigido_por, corrigido_em, criado_em')
      .neq('status', 'cancelado').limit(2000);
    if (error) throw new Error('formulários do cliente: ' + error.message);
    const m = {};
    (data || []).forEach((x) => { m[String(x.codigo_pedido)] = x; });
    return m;
  }
  async function gerarFormulario(sb, codigoPedido) {
    const { data, error } = await sb.rpc('qc_formulario_gerar', { p_codigo_pedido: Number(codigoPedido) });
    if (error) throw new Error(error.message);
    return data;
  }
  async function cancelarFormulario(sb, id) {
    const { error } = await sb.rpc('qc_formulario_cancelar', { p_id: id });
    if (error) throw new Error(error.message);
  }
  async function corrigirFormulario(sb, id, resumo) {
    const { error } = await sb.rpc('qc_formulario_corrigir', { p_id: id, p_resumo: resumo });
    if (error) throw new Error(error.message);
  }
  const linkFormulario = (token) => `${window.location.origin}/formulario-quadro-comando-publico.html?t=${encodeURIComponent(token)}`;

  /* Arquivo de pedidos (migration 20261121100000): arquiva sozinho (cron de 15 min) quando faturado no Omie ou 100% pego + fabricado. */
  async function listarArquivados(sb) {
    const { data, error } = await sb.rpc('qc_arquivados_listar');
    if (error) throw error;
    return data || [];
  }
  async function desarquivar(sb, numero) {
    const { data, error } = await sb.rpc('qc_pedido_desarquivar', { p_numero: String(numero) });
    if (error) throw error;
    return data;
  }

  window.QuadrosPedidosStore = { listarArquivados, desarquivar, listarFormularios, gerarFormulario, cancelarFormulario, corrigirFormulario, linkFormulario, carregar, buscarDados, montar, listarPegos, marcar, chavePeguei, listarPrevisoes, gravarPrevisao, linkPublico };
})();
