/* CRM › Leads — "Registrar envio": a proposta saiu por fora do sistema (WhatsApp, e-mail pessoal, em mãos)
   e precisa constar como enviada. Usa o mesmo PropostaStore.markSent e as mesmas travas do envio pelo
   editor; não envia nada a ninguém. window.CrmLeadsEnvio. */
(function (root) {
  const CANAIS = [
    { id: 'externo_whatsapp', nome: 'WhatsApp' },
    { id: 'externo_email', nome: 'E-mail pessoal' },
    { id: 'externo_maos', nome: 'Entregue em mãos' },
    { id: 'externo_outro', nome: 'Outro' },
  ];

  /* Datas "AAAA-MM-DD". Devolve a mensagem de erro, ou null. */
  function validar({ canal, data, criadoEm, hoje }) {
    if (!CANAIS.some((c) => c.id === canal)) return 'Escolha por onde a proposta foi enviada.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) return 'Informe a data do envio.';
    if (data > hoje) return 'A data do envio não pode ser no futuro.';
    if (criadoEm && data < String(criadoEm).slice(0, 10)) return 'A data do envio é anterior à criação da proposta.';
    return null;
  }

  async function registrar({ propostaId, canal, data, hoje }) {
    const store = root.PropostaStore;
    if (!store) throw new Error('Store de propostas não carregado.');
    const rec = await store.getById(propostaId);
    if (!rec) throw new Error('Proposta não encontrada.');
    if (rec.status !== 'rascunho') throw new Error('Só dá para registrar o envio de proposta em rascunho.');
    const erro = validar({ canal, data, criadoEm: rec.criado_em, hoje });
    if (erro) throw new Error(erro);

    const conteudo = rec.data_json || {};
    if (root.PropostaCotado && root.PropostaCotado.pendentes(conteudo).length) {
      throw new Error('Há divergência do fornecedor sem resolver nesta proposta.');
    }
    const itens = ((conteudo[rec.proposal_type || 'elevador'] || {}).valores || {}).itens || [];
    if (root.PropostaAumento && root.PropostaAumento.pendentesDeDesconto(conteudo, itens).length) {
      throw new Error('Há pedido de desconto aguardando o Financeiro nesta proposta.');
    }
    if (root.DecisoesStore && rec.numero_cotacao != null) {
      const gate = await root.DecisoesStore.podeEnviarProposta(rec.numero_cotacao);
      if (!gate.ok) throw new Error(gate.motivo);
    }

    const quando = data === hoje ? new Date().toISOString() : new Date(data + 'T12:00:00-03:00').toISOString();
    await store.markSent(propostaId, canal, rec.recipient, { quando });
    const depois = await store.getById(propostaId);
    if (!depois || depois.status !== 'enviada') throw new Error('O banco não gravou o envio.');
    return depois;
  }

  const api = { CANAIS, validar, registrar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CrmLeadsEnvio = api;
})(typeof window !== 'undefined' ? window : globalThis);
