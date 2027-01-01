/* Financeiro & Preços › Fiscal & Reforma › Transição 2027–2033: regras puras. docs/modulos/05_financeiro_precos.md, 5.7. Fase 4.

   Cronograma (Conferido em 01/01/2027 no texto da EC 132/2023, ADCT arts. 125 a 129, em planalto.gov.br):
   - 2026: teste, CBS 0,9% e IBS 0,1% (art. 125), compensáveis; PIS/Cofins continuam.
   - 2027 e 2028: PIS/Cofins extintos (art. 126); IBS 0,05% estadual + 0,05% municipal (art. 127); CBS cheia
     reduzida em 0,1 ponto (art. 127, parágrafo único).
   - 2029 a 2032: ICMS e ISS a 9/10, 8/10, 7/10 e 6/10 da alíquota (art. 128); o IBS sobe com alíquotas de
     referência fixadas pelo Senado a cada ano (ainda não publicadas).
   - 2033: ICMS e ISS extintos (art. 129).
   A alíquota do IBS de 2029 a 2033 não existe ainda: a tela pede uma estimativa e mostra que é estimativa.
   Cálculo simplificado, só para comparar os anos: ICMS "por dentro" sobre o valor da venda; CBS e IBS sobre
   (valor − ICMS). A Precificação usa a regra completa (5.2.6 item 16). */
(function (root) {
  const cent = (n) => Math.round(n * 100) / 100;
  const CRONOGRAMA = [
    { ano: 2026, fatorIcms: 1, pisCofins: true, cbs: 'teste', ibs: 'teste' },
    { ano: 2027, fatorIcms: 1, pisCofins: false, cbs: 'cheia', ibs: 'transicao' },
    { ano: 2028, fatorIcms: 1, pisCofins: false, cbs: 'cheia', ibs: 'transicao' },
    { ano: 2029, fatorIcms: 0.9, pisCofins: false, cbs: 'cheia', ibs: 'referencia' },
    { ano: 2030, fatorIcms: 0.8, pisCofins: false, cbs: 'cheia', ibs: 'referencia' },
    { ano: 2031, fatorIcms: 0.7, pisCofins: false, cbs: 'cheia', ibs: 'referencia' },
    { ano: 2032, fatorIcms: 0.6, pisCofins: false, cbs: 'cheia', ibs: 'referencia' },
    { ano: 2033, fatorIcms: 0, pisCofins: false, cbs: 'cheia', ibs: 'referencia' },
  ];
  const TESTE_CBS = 0.009, TESTE_IBS = 0.001, TRANSICAO_IBS = 0.001;
  const PIS_COFINS_PRESUMIDO = 0.0365;

  /* valor: venda de referência (R$); icms: alíquota do ICMS hoje (fração); cbs: CBS cheia (fração, do parâmetro
     da Precificação); ibsCheio: estimativa do IBS cheio de 2033 (fração) ou null quando não informada.
     De 2029 a 2032 o IBS estimado é ibsCheio × (1 − fator do ICMS): estimativa, porque a lei manda o Senado fixar. */
  function simular({ valor, icms, cbs, ibsCheio }) {
    return CRONOGRAMA.map((a) => {
      const icmsPct = icms * a.fatorIcms;
      let cbsPct = a.cbs === 'teste' ? TESTE_CBS : cbs;
      let ibsPct = a.ibs === 'teste' ? TESTE_IBS : a.ibs === 'transicao' ? TRANSICAO_IBS : (ibsCheio == null ? null : ibsCheio * (1 - a.fatorIcms));
      if (a.ibs === 'referencia' && a.fatorIcms === 0 && ibsCheio != null) ibsPct = ibsCheio;
      const icmsRs = valor * icmsPct;
      const base = valor - icmsRs;
      const pisCofinsRs = a.pisCofins ? base * PIS_COFINS_PRESUMIDO : 0;
      /* 2026: CBS/IBS de teste são compensados com PIS/Cofins (não somam na carga). */
      const cbsRs = a.cbs === 'teste' ? 0 : base * cbsPct;
      const ibsRs = a.ibs === 'teste' ? 0 : (ibsPct == null ? null : base * ibsPct);
      const total = ibsRs == null ? null : icmsRs + pisCofinsRs + cbsRs + ibsRs;
      return {
        ano: a.ano, fatorIcms: a.fatorIcms, pisCofins: a.pisCofins, icmsPct, cbsPct, ibsPct, ibsEstimado: a.ibs === 'referencia',
        icmsRs: cent(icmsRs), pisCofinsRs: cent(pisCofinsRs), cbsRs: cent(cbsRs), ibsRs: ibsRs == null ? null : cent(ibsRs),
        total: total == null ? null : cent(total),
      };
    });
  }

  const api = { CRONOGRAMA, simular, TESTE_CBS, TESTE_IBS, TRANSICAO_IBS, PIS_COFINS_PRESUMIDO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FiscalTransicaoCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
