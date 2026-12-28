/* CRM › Metas (/crm/crm-automacao) — leitura e gravação (window.CrmMetasPainelStore). Só a gestão; a trava
   de verdade é a RLS (crm_metas_pode()). As tabelas novas (revisões, fechamento, indicadores, rampa) vêm da
   migration 20261228120000: enquanto ela não for aplicada, a leitura devolve `null` nessas partes e a tela
   mostra "não apurado"; as metas continuam gravando como antes (sem motivo nem histórico). */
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
  /* Tabela que ainda não existe (migration não aplicada) ou sem permissão: segue sem ela, com aviso no console. */
  const opcional = async (nome, fn) => {
    try { return await fn(); } catch (e) { console.warn('[crm-metas-painel] ' + nome + ' indisponível:', e.message); return null; }
  };
  /* Histórico do hub começa em 2025 (2.6). Para "clientes novos" e "distribuir pelo histórico" precisamos
     do ano anterior e da 1ª venda de cada cliente. */
  const INICIO_HISTORICO = '2025-01-01';

  /* Clientes que são empresas do grupo (a regra do nome é uma só: CrmMetasCalc.doGrupo). */
  async function codigosDoGrupo() {
    const l = await todas(() => sb().from('crm_clientes').select('codigo,nome').ilike('nome', 'escamax%').order('codigo'));
    return new Set(l.filter((x) => window.CrmMetasCalc.doGrupo(x.nome)).map((x) => Number(x.codigo)));
  }

  async function carregarAno(ano) {
    const c = sb();
    const ate = ano + '-12-31';
    const [vendas, metas, vendedores, sync, grupo] = await Promise.all([
      todas(() => c.from('crm_vendas')
        .select('codigo_pedido,numero_pedido,etapa,cancelado,devolvido,pendente,data_venda,codigo_cliente,vendedor_codigo,valor_total,fora_motivo,pagamento,permuta_valor')
        .gte('data_venda', INICIO_HISTORICO).lte('data_venda', ate).order('codigo_pedido')),
      todas(() => c.from('crm_metas').select('ano,mes,tipo,chave,valor').in('ano', [ano - 1, ano]).order('ano').order('mes').order('tipo').order('chave')),
      todas(() => c.from('crm_vendedores').select('*').order('codigo')),
      todas(() => c.from('crm_sync').select('atualizado_em').order('id')),
      codigosDoGrupo(),
    ]);
    const [revisoes, fechamento, indicadores, rampa, propostas] = await Promise.all([
      opcional('revisões', () => todas(() => c.from('crm_metas_revisoes').select('*').eq('ano', ano).order('em', { ascending: false }))),
      opcional('fechamento', () => todas(() => c.from('crm_metas_fechamento').select('*').eq('ano', ano).order('mes'))),
      opcional('indicadores', () => todas(() => c.from('crm_indicadores_mensais').select('*').eq('ano', ano).order('mes').order('indicador'))),
      opcional('rampa', () => todas(() => c.from('crm_metas_rampa').select('*').order('vendedor_codigo'))),
      opcional('propostas', () => propostasAbertas()),
    ]);
    const limpar = (l) => l.map((x) => ({ ...x, nome: window.CrmMetasCalc.nomeLimpo(x.nome) }));
    return {
      vendas: vendas.map((v) => ({ ...v, grupo: grupo.has(Number(v.codigo_cliente)) })), metas, vendedores: limpar(vendedores),
      atualizadoEm: sync[0] ? sync[0].atualizado_em : null,
      revisoes, fechamento, indicadores, rampa, propostas,
    };
  }

  /* Propostas abertas do Omie (etapa 00, nem convertidas nem canceladas, sem tratativa "perdida"/"ganha"),
     agrupadas por número como em Propostas & SLA. As propostas do hub (`propostas`) não têm o código de
     vendedor do Omie, por isso ficam de fora da cobertura (2.7.8). As feitas para empresas do grupo também: a venda a
     elas não conta para a meta. A tela corta as antigas (CrmMetasPainelCalc.propostasNaJanela). */
  async function propostasAbertas() {
    const c = sb();
    const PC = window.CrmPropostasCalc;
    const [linhas, tratativas, grupo] = await Promise.all([
      todas(() => c.from('crm_propostas_omie').select('codigo_pedido,numero_pedido,data_emissao,vendedor_codigo,codigo_cliente,valor_total,cancelado,convertida,data_conversao')
        .eq('convertida', false).eq('cancelado', false).order('codigo_pedido')),
      todas(() => c.from('crm_propostas_tratativas').select('chave_proposta,status_tratativa').eq('origem', 'omie')),
      codigosDoGrupo(),
    ]);
    const tr = new Map(tratativas.map((t) => [String(t.chave_proposta), t]));
    const grupos = PC && PC.agruparPropostasOmie ? PC.agruparPropostasOmie(linhas) : linhas;
    return grupos.filter((o) => {
      if (grupo.has(Number(o.codigo_cliente))) return false;
      const t = tr.get(String(o.numero_pedido)) || tr.get(String(o.codigo_pedido));
      return PC && PC.statusFunilOmie ? PC.statusFunilOmie(o, t) === 'aberta' : true;
    });
  }

  /* Itens (família) só das vendas de um intervalo — evita ler os itens do ano inteiro. */
  async function carregarItens(codigosPedido) {
    const c = sb();
    const itens = await emLotes(codigosPedido, (ids) =>
      todas(() => c.from('crm_venda_itens').select('codigo_pedido,seq,codigo_produto,valor_total').in('codigo_pedido', ids).order('codigo_pedido').order('seq')));
    const idsProd = [...new Set(itens.map((i) => i.codigo_produto).filter((x) => x != null))];
    const produtos = await emLotes(idsProd, (ids) => todas(() => c.from('crm_produtos').select('codigo_produto,familia').in('codigo_produto', ids).order('codigo_produto')));
    const fam = new Map(produtos.map((p) => [Number(p.codigo_produto), p.familia]));
    const C = window.CrmMetasCalc;
    return itens.map((i) => ({ ...i, grupo: C.grupoFamilia(fam.get(Number(i.codigo_produto)) || '') }));
  }

  async function carregarClientes(codigos) {
    const c = sb();
    const l = await emLotes(codigos, (ids) => todas(() => c.from('crm_clientes').select('codigo,nome,uf').in('codigo', ids).order('codigo')));
    return l.map((x) => ({ ...x, nome: window.CrmMetasCalc.nomeLimpo(x.nome) }));
  }

  /* Metas com motivo: pela função do banco (grava a revisão). Sem a função (migration não aplicada): grava
     como antes e avisa que o motivo não ficou guardado. */
  async function salvarMetas(linhas, motivo) {
    if (!linhas.length) return { gravadas: 0, semHistorico: false };
    const r = await sb().rpc('crm_metas_salvar', { p_linhas: linhas, p_motivo: motivo });
    if (!r.error) {
      window.VPLog?.registrar({ modulo: 'CRM', acao: 'Alterou metas de vendas', detalhe: { quantidade: linhas.length } });
      return { gravadas: r.data, semHistorico: false };
    }
    const faltaFuncao = /crm_metas_salvar|function|schema cache|PGRST202/i.test(r.error.message) && !/Mês fechado|permiss|motivo/i.test(r.error.message);
    if (!faltaFuncao) throw new Error(r.error.message);
    erro(await sb().from('crm_metas').upsert(
      linhas.map((l) => ({ ano: l.ano, mes: l.mes, tipo: l.tipo, chave: l.chave, valor: l.valor, atualizado_em: new Date().toISOString() })),
      { onConflict: 'ano,mes,tipo,chave' }));
    window.VPLog?.registrar({ modulo: 'CRM', acao: 'Alterou metas de vendas', detalhe: { quantidade: linhas.length, motivo } });
    return { gravadas: linhas.length, semHistorico: true };
  }

  async function fecharMes(ano, mes) {
    erro(await sb().from('crm_metas_fechamento').insert({ ano, mes }).select('ano'));
    window.VPLog?.registrar({ modulo: 'CRM', acao: 'Fechou o mês das metas', detalhe: { ano, mes } });
  }

  async function salvarIndicador({ ano, mes, indicador, alvo, realizado, fonte, dataDado, motivo }) {
    erro(await sb().rpc('crm_indicador_salvar', {
      p_ano: ano, p_mes: mes, p_indicador: indicador, p_alvo: alvo, p_realizado: realizado,
      p_fonte: fonte || null, p_data_dado: dataDado || null, p_motivo: motivo,
    }));
    window.VPLog?.registrar({ modulo: 'CRM', acao: 'Lançou indicador de meta', detalhe: { ano, mes, indicador } });
  }

  async function salvarRampa(linha) {
    erro(await sb().from('crm_metas_rampa').upsert({ ...linha, atualizado_em: new Date().toISOString() }, { onConflict: 'vendedor_codigo' }).select('vendedor_codigo'));
    window.VPLog?.registrar({ modulo: 'CRM', acao: 'Alterou a rampa de vendedor', alvo_id: String(linha.vendedor_codigo) });
  }

  window.CrmMetasPainelStore = { carregarAno, carregarItens, carregarClientes, propostasAbertas, salvarMetas, fecharMes, salvarIndicador, salvarRampa };
})();
