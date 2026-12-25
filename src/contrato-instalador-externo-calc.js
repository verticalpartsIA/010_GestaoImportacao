/* ============================================================
   contrato-instalador-externo-calc.js
   Contrato do Instalador assinado fora do sistema (vpsistema#93) — validação e número sugerido.
   Funções puras; o banco confere tudo de novo (importar_contrato_instalador).
   window.CIExternoCalc
   ============================================================ */
(function () {
  'use strict';
  const MAX_BYTES = 15 * 1024 * 1024;

  /* "1.234,56" (ou "1234.56") -> número; vazio/inválido -> 0. */
  function numero(v) {
    let s = String(v == null ? '' : v).replace(/[^\d.,]/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return Math.round((Number(s) || 0) * 100) / 100;
  }
  const soma = (parcelas) => Math.round((parcelas || []).reduce((t, p) => t + numero(p.valor) * 100, 0)) / 100;

  /* VPNI-DOS-M001; se já existir, -2, -3… */
  function numeroSugerido(dossie, usados) {
    if (!dossie) return '';
    const set = new Set(usados || []);
    const base = 'VPNI-' + String(dossie).toUpperCase();
    if (!set.has(base)) return base;
    let n = 2;
    while (set.has(base + '-' + n)) n++;
    return base + '-' + n;
  }

  /* Devolve a lista do que falta; vazia = pode enviar. `hoje` = 'AAAA-MM-DD'. */
  function pendencias(f, arquivo, hoje) {
    const e = [];
    if (!f.parceiroId) e.push('Escolha a empresa instaladora.');
    if (!(f.dossierIds || []).length) e.push('Vincule ao menos um Dossiê/obra.');
    if (!/^VPNI-[A-Za-z0-9._-]{2,40}$/.test(String(f.numero || '').trim())) e.push('Informe o número do contrato (ex.: VPNI-DOS-M001).');
    if (String(f.objeto || '').trim().length < 5) e.push('Descreva o objeto.');
    const total = numero(f.valor);
    if (!(total > 0)) e.push('Informe o valor do contrato.');
    if (!f.dataAssinatura || f.dataAssinatura > hoje) e.push('Informe a data da assinatura (não pode ser futura).');
    const ps = f.parcelas || [];
    if (!ps.length || ps.some((p) => !(numero(p.valor) > 0))) e.push('Toda parcela precisa de valor.');
    else if (total > 0 && soma(ps) !== total) e.push('As parcelas somam diferente do valor do contrato.');
    if (ps.some((p) => p.paga && (!p.pagaEm || p.pagaEm > hoje))) e.push('Parcela já paga precisa da data do pagamento (não futura).');
    if (!arquivo) e.push('Anexe o PDF assinado.');
    else if (!/\.pdf$/i.test(arquivo.name || '')) e.push('O arquivo precisa ser um PDF.');
    else if (arquivo.size > MAX_BYTES) e.push('O PDF passa de 15 MB.');
    return e;
  }

  const api = { MAX_BYTES, numero, soma, numeroSugerido, pendencias };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.CIExternoCalc = api;
})();
