/* CRM › Propostas & Conversão — leitura/escrita das tabelas da Fase 6A (window.CrmPropostasStore), issue #1554.
   Mesmo padrão de crm-metas-store.js: nada de tela aqui (a Fase 6B constrói a tela em cima disto). */
(function () {
  const sb = () => window.__VP_SB && window.__VP_SB.sb;
  const erro = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
  const meuEmail = () => (window.__VP_USER || {}).email || null;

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
  const semRepetir = (lista) => [...new Set(lista.filter((x) => x != null))];

  /* Vendas e Metas já trata "data" como "AAAA-MM-DD"; `propostas.enviada_em` é timestamptz — o fim do dia
     precisa incluir a hora, senão o `.lte()` corta o dia inteiro de `ate` fora do range. */
  const fimDoDia = (ate) => ate + 'T23:59:59.999999';

  /* Propostas abertas (Omie e Hub) ficam na fila de SLA mesmo fora do período, além das emitidas dentro
     de [de, ate] — mesma filosofia de "Vendas e Metas": o recorte de data é pra medir o período, não pra
     esconder o que ainda está pendente de tratar. */
  async function carregar(de, ate, hoje) {
    const c = sb();
    const [omie, hub, tratativas, vendas, configRow] = await Promise.all([
      todas(() => c.from('crm_propostas_omie').select('*')
        .or(`and(data_emissao.gte.${de},data_emissao.lte.${ate}),and(convertida.eq.false,cancelado.eq.false)`)
        .order('data_emissao')),
      todas(() => c.from('propostas')
        .select('id,numero_documento,vendedor_id,titulo,status,valor_total,numero_cotacao,criado_em,enviada_em,cliente_id,cliente:data_json->cliente')
        .neq('status', 'rascunho')
        .or(`and(enviada_em.gte.${de},enviada_em.lte.${fimDoDia(ate)}),status.in.(enviada,visualizada,revisao_solicitada)`)
        .order('criado_em')),
      todas(() => c.from('crm_propostas_tratativas').select('*')),
      /* Valor REAL vendido (issue #1559): crm_propostas_omie.valor_total só é o saldo ainda não enviado —
         com entrega parcial, o valor de verdade está espalhado em crm_vendas por numero_pedido. Tabela
         pequena (~5 mil linhas): carrega inteira, sem filtro de período (o período já filtra as propostas
         em `omie`/`hub`; esta é só a fonte de valor pra quem já passou nesse filtro). */
      todas(() => c.from('crm_vendas').select('numero_pedido,valor_total,cancelado,devolvido')),
      c.from('crm_sla_config').select('*').eq('id', 1).maybeSingle(),
    ]);
    if (configRow.error) throw new Error(configRow.error.message);

    const idsClientes = semRepetir(omie.map((o) => o.codigo_cliente));
    const idsCotacoesHub = semRepetir(hub.map((p) => p.numero_cotacao));
    const idsVendedoresHub = semRepetir(hub.map((p) => p.vendedor_id));
    const idsClientesHub = semRepetir(hub.map((p) => p.cliente_id));

    const [clientes, vendedoresOmie, formularios, perfisHub, colaboradores, clientesHub] = await Promise.all([
      emLotes(idsClientes, (ids) => todas(() => c.from('crm_clientes').select('*').in('codigo', ids))),
      todas(() => c.from('crm_vendedores').select('*').order('codigo')),
      emLotes(idsCotacoesHub, (ids) => todas(() => c.from('formularios_elevador').select('id,numero_cotacao,created_at,lead_id').in('numero_cotacao', ids))),
      emLotes(idsVendedoresHub, (ids) => todas(() => c.from('perfis').select('id,nome,email').in('id', ids))),
      /* Foto do vendedor (mesma fonte de /crm/crm-metas — crm-metas-store.js): casa por e-mail, com
         fallback por nome, nunca pelo código/id interno (Omie e Hub não têm o mesmo identificador). */
      todas(() => c.from('colaboradores_vpsistema').select('nome,email,avatar_url').order('nome')),
      /* Nome real do cliente do Hub (issue #1559): fallback só quando `data_json.cliente.nome` da
         proposta vem vazio — a maioria das propostas reais já traz o nome ali (ver CrmPropostasCalc.
         clienteNomeHub); `clientes` (tabela de Cadastros Mestres, não confundir com `crm_clientes` do
         Omie acima) só entra quando falta os dois. */
      emLotes(idsClientesHub, (ids) => todas(() => c.from('clientes').select('id,razao_social').in('id', ids))),
    ]);

    const idsLeads = semRepetir(formularios.map((f) => f.lead_id));
    const leads = await emLotes(idsLeads, (ids) => todas(() => c.from('leads').select('id,date,created_at').in('id', ids)));

    return {
      omie, hub, tratativas, vendas, clientes, clientesHub, formularios, leads,
      vendedores: { omie: vendedoresOmie, hub: perfisHub },
      colaboradores,
      config: configRow.data || null,
      hoje,
    };
  }

  async function listarHistorico(origem, chaveProposta) {
    return todas(() => sb().from('crm_propostas_historico').select('*')
      .eq('origem', origem).eq('chave_proposta', chaveProposta).order('criado_em', { ascending: false }));
  }

  /* Upsert em crm_propostas_tratativas + log imutável em crm_propostas_historico + auditoria em vp_logs
     (nunca valor/cliente — só o que mudou). `motivoPerda` obrigatório ao encerrar como Perdida. */
  async function registrarTratativa({ origem, chaveProposta, statusTratativa, motivoPerda, observacao, proximoContato, statusAnterior }) {
    if (!origem || !chaveProposta) throw new Error('Falta identificar a proposta (origem/chave).');
    if (statusTratativa === 'perdida' && !motivoPerda) throw new Error('Informe o motivo para encerrar como Perdida.');
    const agora = new Date().toISOString();
    const encerra = statusTratativa === 'perdida' || statusTratativa === 'ganha';
    const patch = {
      origem, chave_proposta: chaveProposta, status_tratativa: statusTratativa,
      motivo_perda: statusTratativa === 'perdida' ? motivoPerda : null,
      observacao: observacao || null,
      proximo_contato: proximoContato || null,
      ultimo_contato_em: agora,
      tratado_por: meuEmail(),
      atualizado_em: agora,
      ...(encerra ? { encerrada_em: agora, encerrada_por: meuEmail() } : { encerrada_em: null, encerrada_por: null }),
    };
    erro(await sb().from('crm_propostas_tratativas').upsert(patch, { onConflict: 'origem,chave_proposta' }));
    erro(await sb().from('crm_propostas_historico').insert({
      origem, chave_proposta: chaveProposta, acao: 'Tratativa registrada',
      status_anterior: statusAnterior || null, status_novo: statusTratativa,
      motivo_perda: patch.motivo_perda, observacao: observacao || null, proximo_contato: proximoContato || null,
    }));
    window.VPLog?.registrar({
      modulo: 'CRM', acao: 'Registrou tratativa de proposta',
      alvo: chaveProposta, alvo_id: chaveProposta,
      detalhe: { origem, de: statusAnterior || null, para: statusTratativa, motivo: patch.motivo_perda || undefined },
    });
  }

  async function salvarSlaConfig({ slaFollowupDiasUteis, slaEmissaoDiasUteis }) {
    erro(await sb().from('crm_sla_config').update({
      sla_followup_dias_uteis: slaFollowupDiasUteis,
      sla_emissao_dias_uteis: slaEmissaoDiasUteis,
      atualizado_por: meuEmail(),
      atualizado_em: new Date().toISOString(),
    }).eq('id', 1));
    window.VPLog?.registrar({ modulo: 'CRM', acao: 'Alterou configuração de SLA de propostas', detalhe: { slaFollowupDiasUteis, slaEmissaoDiasUteis } });
  }

  window.CrmPropostasStore = { carregar, listarHistorico, registrarTratativa, salvarSlaConfig };
})();
