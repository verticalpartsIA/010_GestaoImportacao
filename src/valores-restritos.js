'use strict';
/* Quem vê valores em R$ nas telas de Clientes, Leads, Vendas, Metas e Empresas Instaladoras (decisão do Gelson, 28/12/2026; Regiane
   acrescentada no mesmo dia — é gestora, cargo de confiança; Jéssica e Victória ficam de fora de propósito).
   Para liberar mais alguém, acrescente o e-mail aqui. É trava de tela: não substitui a regra do banco (#571). */
(function () {
  const PODEM = ['gelson.simoes@verticalparts.com.br', 'diego@verticalparts.com.br', 'regiane.rocha@verticalparts.com.br'];
  const pode = (email) => PODEM.includes(String(email || '').trim().toLowerCase());
  const eu = () => pode(typeof window !== 'undefined' && window.__VP_USER && window.__VP_USER.email);
  /* No lugar do número vai um enfeite borrado: o valor real não entra na página. */
  const Oculto = () => window.React.createElement('span', { className: 'vp-borrado', title: 'Valor restrito', 'aria-label': 'valor restrito' }, 'R$ 000.000,00');
  /* Igual ao Oculto, mas em TEXTO — para tooltip, título, SVG, CSV ou qualquer lugar onde o valor entra
     dentro de uma string (não dá para misturar texto com um componente React). Sem o filtro de desfoque
     do Oculto (não dá para aplicar CSS num texto solto); o próprio "••••••" já avisa que é restrito. */
  const PLACEHOLDER_TXT = 'R$ ••••••';
  const fmt = (v, opts) => (eu() ? (typeof fmtBRL === 'function' ? fmtBRL(v, opts) : String(v)) : PLACEHOLDER_TXT);
  const api = { PODEM, pode, eu, Oculto, fmt, PLACEHOLDER_TXT };
  if (typeof window !== 'undefined') window.VpValores = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
