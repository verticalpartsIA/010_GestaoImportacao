/* CRM › Leads — leitura da trilha (window.CrmLeadsTrilhaStore). Só lê. */
(function () {
  const sb = () => window.__VP_SB && window.__VP_SB.sb;

  async function todas(montar) {
    const out = [];
    for (let de = 0; ; de += 1000) {
      const r = await montar().range(de, de + 999);
      if (r.error) throw new Error(r.error.message);
      out.push(...(r.data || []));
      if ((r.data || []).length < 1000) return out;
    }
  }

  async function carregar() {
    const c = sb();
    if (!c) throw new Error('Banco de dados indisponível.');
    const [formularios, cotacoes, precificacoes, propostas, contratos, acesso] = await Promise.all([
      todas(() => c.from('formularios_elevador').select('id,lead_id,cliente_id,numero_cotacao,created_at').order('created_at')),
      todas(() => c.from('cotacoes_elevador_fornecedor').select('formulario_elevador_id,status,sent_at,responded_at').is('excluido_em', null).order('created_at')),
      todas(() => c.from('precificacoes_elevador').select('id,numero_cotacao,status,created_at,updated_at').order('created_at')),
      todas(() => c.from('propostas').select('id,numero,numero_cotacao,status,' + (window.VpValores.eu() ? 'valor_total,' : '') + 'criado_em,enviada_em,sent_at,viewed_at,signed_at,aprovada_em,substituida_em').not('numero_cotacao', 'is', null).order('criado_em')),
      todas(() => c.from('contratos_venda_equipamentos').select('proposta_id,status,' + (window.VpValores.eu() ? 'valor_total_num,' : '') + 'sent_at,signed_at').not('proposta_id', 'is', null).order('criado_em')),
      /* 'gestao' | 'vendedor' | null. Falha = não mostra valor. */
      Promise.resolve(c.rpc('crm_acesso')).then((r) => (r.error ? null : r.data)).catch(() => null),
    ]);
    return { formularios, cotacoes, precificacoes, propostas, contratos, acesso };
  }

  async function vendedores() {
    const c = sb();
    if (!c) throw new Error('Banco de dados indisponível.');
    const r = await c.rpc('crm_leads_vendedores');
    if (r.error) throw new Error(r.error.message);
    return Array.isArray(r.data) ? r.data : [];
  }

  window.CrmLeadsTrilhaStore = { carregar, vendedores };
})();
