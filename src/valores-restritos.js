'use strict';
/* Quem vê valores em R$ nas telas de Clientes e Leads (decisão do Gelson, 28/12/2026). Para liberar mais alguém,
   acrescente o e-mail aqui. É trava de tela: não substitui a regra do banco (#571). */
(function () {
  const PODEM = ['gelson.simoes@verticalparts.com.br', 'diego@verticalparts.com.br'];
  const pode = (email) => PODEM.includes(String(email || '').trim().toLowerCase());
  const eu = () => pode(typeof window !== 'undefined' && window.__VP_USER && window.__VP_USER.email);
  /* No lugar do número vai um enfeite borrado: o valor real não entra na página. */
  const Oculto = () => window.React.createElement('span', { className: 'vp-borrado', title: 'Valor restrito', 'aria-label': 'valor restrito' }, 'R$ 000.000,00');
  const api = { PODEM, pode, eu, Oculto };
  if (typeof window !== 'undefined') window.VpValores = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
