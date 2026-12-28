/* CRM › Vendas e Metas — leitura do cache de vendas e gravação das metas (window.CrmMetasStore). */
(function () {
  const sb = () => window.__VP_SB && window.__VP_SB.sb;
  const erro = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

  async function todas(montar) {
    const out = [];
    for (let de = 0; ; de += 1000) {
      const l = erro(await montar().range(de, de + 999)) || [];
      out.push(...l);
      if (l.length < 1000) return out;
    }
  }
  const emLotes = async (ids, buscar) => {
    const out = [];
    for (let i = 0; i < ids.length; i += 300) out.push(...await buscar(ids.slice(i, i + 300)));
    return out;
  };

  /* 'gestao' (vê tudo), 'vendedor' (só o dele) ou null. A trava de verdade é a RLS do banco. */
  async function acesso() {
    const r = await sb().rpc('crm_acesso');
    if (!r.error) return r.data || null;
    /* Banco ainda sem crm_acesso: vale a função antiga. */
    const antiga = await sb().rpc('crm_metas_pode');
    if (antiga.error) throw new Error(antiga.error.message);
    return antiga.data ? 'gestao' : null;
  }

  /* Vendas de [de, ate] (mais o período comparativo anterior), com itens, cadastros e metas dos meses
     tocados pelo range (issue #1550, Fase 5 — calendário "De/Até" substitui o mês anterior+atual fixo).
     Clientes e produtos: só os referenciados pelas vendas/itens deste recorte (não a tabela inteira, que
     tem anos de histórico) — vendedores continuam completos, pois o modal Metas (issue #1539) lista todos
     os vendedores cadastrados no Omie, mesmo os sem venda no período. */
  async function carregar(de, ate, hoje) {
    const C = window.CrmMetasCalc;
    const c = sb();
    const [compIni] = C.periodoAnterior(de, ate);
    const inicio = compIni < de ? compIni : de;
    const meses = C.mesesTocadosPeriodo(de, ate);
    const vendas = await todas(() => c.from('crm_vendas').select('*').gte('data_venda', inicio).lte('data_venda', ate).order('codigo_pedido'));
    const itens = await emLotes(vendas.map((v) => v.codigo_pedido), (ids) =>
      todas(() => c.from('crm_venda_itens').select('*').in('codigo_pedido', ids).order('codigo_pedido').order('seq')));
    const idsClientes = [...new Set(vendas.map((v) => v.codigo_cliente).filter((x) => x != null))];
    const idsProdutos = [...new Set(itens.map((i) => i.codigo_produto).filter((x) => x != null))];
    /* Metas dos meses tocados por [de, ate] (podem ser vários, p.ex. "2025 inteiro" ou "Ano atual") —
       filtro por pares (ano, mes) exatos, nunca por "ano IN (...) e mes IN (...)" solto (misturaria
       pares que não existem de verdade quando o range cruza o fim de um ano). */
    const filtroMetas = meses.map((m) => `and(ano.eq.${m.ano},mes.eq.${m.mes})`).join(',');
    const [clientes, produtos, vendedores, metas, colaboradores, sync, metasFuturas] = await Promise.all([
      emLotes(idsClientes, (ids) => todas(() => c.from('crm_clientes').select('*').in('codigo', ids).order('codigo'))),
      emLotes(idsProdutos, (ids) => todas(() => c.from('crm_produtos').select('*').in('codigo_produto', ids).order('codigo_produto'))),
      todas(() => c.from('crm_vendedores').select('*').order('codigo')),
      todas(() => c.from('crm_metas').select('ano,mes,tipo,chave,valor').or(filtroMetas).order('ano').order('mes').order('tipo').order('chave')),
      todas(() => c.from('colaboradores_vpsistema').select('nome,email,avatar_url').order('nome')),
      todas(() => c.from('crm_sync').select('atualizado_em').order('id')),
      /* Mês sem meta: a tela diz quando começa a próxima (C.proximaMeta). */
      todas(() => c.from('crm_metas').select('ano,mes,tipo,chave,valor').gte('ano', Number(hoje.slice(0, 4))).order('ano').order('mes').order('tipo').order('chave')),
    ]);
    const grupo = new Set(clientes.filter((x) => C.doGrupo(x.nome)).map((x) => Number(x.codigo)));
    /* Contas a receber: se a tabela ainda não existe no banco, a tela segue sem a coluna.
       `parcela` (ex. "001/003") entra pra pegar recebimento incompleto (issue #1550): a sincronização só
       tem histórico desde 01/11/2026, então uma proposta antiga pode ter menos títulos no hub do que o
       total da numeração — sem essa coluna, todos os títulos PRESENTES pagos pareceria "Recebido". */
    let recebimentos = null;
    try {
      recebimentos = await emLotes([...new Set(vendas.map((v) => v.numero_pedido))], (ids) =>
        todas(() => c.from('crm_recebimentos').select('numero_pedido,parcela,situacao,valor,vencimento,adiantamento').in('numero_pedido', ids).order('codigo_titulo')));
    } catch (e) { console.warn('[crm-metas] recebimentos indisponíveis:', e.message); }
    const limpar = (l) => l.map((x) => ({ ...x, nome: window.CrmMetasCalc.nomeLimpo(x.nome) }));
    return { recebimentos, vendas: vendas.map((v) => ({ ...v, grupo: grupo.has(Number(v.codigo_cliente)) })), metasFuturas, itens, clientes: limpar(clientes), produtos, vendedores: limpar(vendedores), metas, colaboradores, atualizadoEm: sync[0] ? sync[0].atualizado_em : null };
  }

  /* Metas de UM mês específico, sob demanda — usado pelo modal Metas (issue #1550) pra cadastrar/consultar
     qualquer competência, mesmo fora do range de `carregar()` (que só traz os meses tocados pelo período
     escolhido na tela). */
  async function buscarMetasDoMes(ano, mes) {
    return todas(() => sb().from('crm_metas').select('ano,mes,tipo,chave,valor').eq('ano', ano).eq('mes', mes).order('tipo').order('chave'));
  }

  async function salvarMetas(ano, mes, linhas) {
    erro(await sb().from('crm_metas').upsert(
      linhas.map((l) => ({ ano, mes, tipo: l.tipo, chave: l.chave, valor: l.valor, atualizado_em: new Date().toISOString() })),
      { onConflict: 'ano,mes,tipo,chave' }));
    window.VPLog?.registrar({ modulo: 'CRM', acao: 'Alterou metas de vendas', detalhe: { ano, mes } });
  }

  /* Proposta com entrega parcial tem vários `codigo_pedido` com o mesmo `numero_pedido` — marcar pendente
     atualiza todos de uma vez (senão a proposta fica meio ativa/meio pendente e `recebidoMes`, que é por
     `numero_pedido`, continuaria contando 100% do recebido). Sem `numero_pedido` (dado anômalo), cai no
     `codigo_pedido` sozinho. */
  async function marcarPendente(venda, pendente) {
    const porProposta = venda.numero_pedido != null && String(venda.numero_pedido) !== '';
    const base = sb().from('crm_vendas').update({ pendente });
    const data = erro(await (porProposta ? base.eq('numero_pedido', venda.numero_pedido) : base.eq('codigo_pedido', venda.codigo_pedido)).select('codigo_pedido'));
    if (!data || !data.length) throw new Error('Nada foi alterado (sem permissão).');
    window.VPLog?.registrar({
      modulo: 'CRM', acao: pendente ? 'Marcou venda como pendente' : 'Liberou venda pendente',
      alvo: venda.numero_pedido, alvo_id: String(venda.codigo_pedido),
      detalhe: data.length > 1 ? { registros: data.length } : null,
    });
  }

  /* As duas funções agora exigem login da gestão (Fase 4, issue #1547: x-cron-secret para o cron, JWT da
     tela para o resto). `sb().functions.invoke()` só manda a chave pública por padrão — sem o token da
     sessão aqui, a função sempre responderia 401, mesmo para quem é da gestão (mesmo achado de 18/11/2026
     no boletos-avisos, ver `boletos-avisos-store.js` › `chamar()`, mesmo padrão reaproveitado aqui). Sem
     sessão ativa, avisa em vez de fingir que funcionou; 401/403 chegam com a mensagem da função, legível. */
  async function chamarSync(nome, body) {
    const token = (window.VpAuth && window.VpAuth.getAccessToken) ? await window.VpAuth.getAccessToken() : null;
    if (!token) throw new Error('Sua sessão não está ativa neste navegador. Recarregue a página (Ctrl+F5) ou entre de novo pelo portal e tente outra vez.');
    const { data, error } = await sb().functions.invoke(nome, { body, headers: { Authorization: 'Bearer ' + token } });
    if (error) {
      let msg = error.message;
      try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (e) { /* mensagem padrão */ }
      throw new Error(msg);
    }
    if (data && data.error) throw new Error(data.error);
    return data;
  }

  /* Lê no Omie os pedidos alterados desde `de`, seguindo as páginas. */
  async function sincronizar(de) {
    let pagina = 1, vendas = 0;
    for (let i = 0; i < 40 && pagina; i++) {
      const data = await chamarSync('sync-vendas-omie', { de, pagina });
      vendas += data.vendas || 0;
      pagina = data.proximaPagina;
    }
    /* O recebimento é um complemento: falha aqui não desfaz a leitura das vendas. */
    try {
      for (let i = 0, p = 1; i < 40 && p; i++) {
        const data = await chamarSync('sync-recebimentos-omie', { de, pagina: p });
        p = data?.proximaPagina;
      }
    } catch (e) { console.warn('[crm-metas] recebimentos:', e.message); }
    return { vendas, incompleto: !!pagina };
  }

  window.CrmMetasStore = { acesso, carregar, buscarMetasDoMes, salvarMetas, marcarPendente, sincronizar };
})();
