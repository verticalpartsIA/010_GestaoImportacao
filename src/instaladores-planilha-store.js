/* instaladores-planilha-store.js — leitura para Empresas Instaladoras › Planilha. Só lê.
   Falha de leitura vira erro na tela (nunca "planilha vazia"), e toda tabela é paginada (o PostgREST corta em 1000). */
(function () {
  'use strict';
  function sb() { return (window.__VP_SB || {}).sb; }
  const PAGINA = 1000;

  async function tudo(tabela, colunas, ordem) {
    const c = sb();
    if (!c) throw new Error('Supabase indisponível');
    const linhas = [];
    for (let de = 0; ; de += PAGINA) {
      let q = c.from(tabela).select(colunas);
      ordem.forEach((col) => { q = q.order(col); });
      const { data, error } = await q.range(de, de + PAGINA - 1);
      if (error) throw new Error(tabela + ': ' + error.message);
      linhas.push(...(data || []));
      if (!data || data.length < PAGINA) return linhas;
    }
  }

  /* As colunas email/whatsapp/funcao entram pela migration 20261228200000. Antes dela a tela funciona sem os campos.
     Só o erro de "coluna não existe" (42703) significa isso; qualquer outra falha é erro de verdade. */
  async function temCamposContato() {
    const c = sb();
    if (!c) return false;
    const { error } = await c.from('parceiros_colaboradores').select('email,whatsapp,funcao').limit(1);
    if (!error) return true;
    if (error.code === '42703') return false;
    throw new Error(error.message);
  }

  async function carregar() {
    const [temContato, empresas, colaboradores, dossiers, roster, equipamentos, pagamentos] = await Promise.all([
      temCamposContato(),
      tudo('parceiros_instaladores', '*', ['id']),
      tudo('parceiros_colaboradores', '*', ['id']),
      tudo('dossier_obra', 'id, parceiro_instalador_id', ['id']),
      tudo('dossier_obra_instaladores', 'dossier_id, parceiro_instalador_id', ['dossier_id', 'parceiro_instalador_id']),
      tudo('equipamentos_obra', 'dossier_id, parceiro_instalador_id, montador_responsavel_id', ['id']),
      tudo('omie_pagamentos_cache', 'empresa_id, colaborador_id, valor_pago', ['codigo_lancamento_omie', 'cpf_cnpj_consultado']),
    ]);
    return { temContato, empresas, colaboradores, dossiers, roster, equipamentos, pagamentos };
  }

  window.InstaladoresPlanilhaStore = { carregar, temCamposContato };
}());
