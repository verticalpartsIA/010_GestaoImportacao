/* obra-historico-calc.js — junta as passagens de status do Dossiê com os acontecimentos das conversas (9.1). Puro, com teste. */
(function (root) {
  'use strict';
  const CATEGORIAS = {
    marco: 'Marco', material: 'Material', engenharia: 'Engenharia', documentacao: 'Documentação',
    instalacao: 'Instalação', acesso: 'Acesso', financeiro: 'Financeiro', problema: 'Problema',
  };
  const DIA_BR = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });

  function diaDe(iso) { return iso ? DIA_BR.format(new Date(iso)) : ''; }
  /* 'AAAA-MM-DD' -> 'dd/mm/aaaa' sem passar por Date (senão cai um dia no fuso do Brasil). */
  function dataBR(dia) { return dia ? dia.split('-').reverse().join('/') : '—'; }

  /* Mais recente primeiro. Ocultos só entram com mostrarOcultos. */
  function montarLinha(status, conversa, mostrarOcultos) {
    const itens = (status || []).map((h) => ({ tipo: 'status', chave: 's-' + h.id, dia: diaDe(h.created_at), ordem: h.created_at || '', dado: h }))
      .concat((conversa || []).filter((c) => mostrarOcultos || !c.oculto_em)
        .map((c) => ({ tipo: 'conversa', chave: 'c-' + c.id, dia: c.data, ordem: c.data, dado: c })));
    return itens.sort((a, b) => b.dia.localeCompare(a.dia) || b.ordem.localeCompare(a.ordem) || b.chave.localeCompare(a.chave));
  }

  const api = { CATEGORIAS, montarLinha, dataBR, diaDe };
  root.ObraHistoricoCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
