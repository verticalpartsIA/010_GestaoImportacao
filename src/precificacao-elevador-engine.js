/* ============================================================
   precificacao-elevador-engine.js
   Motor de cálculo da Precificação de Elevador. A fonte da verdade é a planilha do
   Financeiro ("JA - COTAÇÃO N° ...", aba FIN - ELEV; golden 963 e 1048 nos testes), com UMA
   exceção decidida pelo Gelson (13/11/2026): comissão sobre o valor líquido de impostos.
   Cada variável traz em comentário a célula original, pra facilitar auditoria/manutenção.
   Função pura — sem I/O, sem Supabase. window.PrecificacaoElevadorEngine
   ============================================================ */
(function () {
  'use strict';

  function creditoElegivel(regime, tipo) {
    // ICMS/IPI: qualquer regime exceto Simples aproveita crédito.
    // PIS/COFINS (até 2026): só Lucro Real aproveita crédito (regime não-cumulativo).
    // A partir de 2027 (reforma, ver `reformaAtiva`) PIS/COFINS deixam de existir e a CBS/IBS é creditada em qualquer regime exceto Simples.
    if (tipo === 'icms' || tipo === 'ipi') return regime !== 'Simples';
    return regime === 'Real';
  }

  /* Reforma tributária (15/12/2026, pedido do Financeiro; planilha "Precificação 2027"; alíquotas da Contabilidade).
     Vale quando a data prevista de chegada do equipamento (NF de entrada) é >= à data de vigência. Datas 'AAAA-MM-DD'.
     Sem as duas datas = modelo antigo (PIS/COFINS), nada muda. */
  function reformaAtiva(dataRef, aPartirDe) {
    const re = /^\d{4}-\d{2}-\d{2}/;
    if (!re.test(String(dataRef || '')) || !re.test(String(aPartirDe || ''))) return false;
    return String(dataRef).slice(0, 10) >= String(aPartirDe).slice(0, 10);
  }

  /* inputs = {
       vmleUsd, seguroUsd, freteSeguroCapataziaUsd, siscomexRs, txCambial, outrasDespesasImportacaoRs,
       despachanteDesembaracoRs, demurrageRs, freteInternoRs, armazenagemRs,
       itensInstalacaoMontagem: [{descricao, valor}],
       containers: [{tipo_tamanho, quantidade, preco_rs}],
       itensDespesasExtras: [{descricao, valor}],
       quantidadeEquipamentos, percentualServicos,
       modelos: [{unidadeId, identificador, modelo, quantidade, valorUnitarioUsd}],
       parametros: { regimeTributario, icmsImportacaoPct, ipiImportacaoPct, pisImportacaoPct, cofinsImportacaoPct,
         iiImportacaoPct, icmsVendaPct, ipiVendaPct, pisVendaPct, cofinsVendaPct, irpjVendaPct, csllVendaPct,
         irpjAdicionalPct, impostosPagarServicosPct, markUpPct, comissaoConsultoriaPct, comissaoVendedorPct,
         comissaoIndicacaoPct },
       dataReferencia ('AAAA-MM-DD' = chegada prevista; com parametros.reformaAPartirDe liga o modelo CBS/IBS de 2027: cbsPct, ibsPct, cbsNaBaseIcms),
       difalCustoRs (0 se não aplicável ou se responsabilidade é do cliente),
     } */
  function calcular(inputs) {
    const p = inputs.parametros || {};
    const regime = p.regimeTributario || 'Presumido';
    const reforma = reformaAtiva(inputs.dataReferencia, p.reformaAPartirDe);
    const cbsPct = reforma ? (Number(p.cbsPct) || 0) : 0;
    const ibsPct = reforma ? (Number(p.ibsPct) || 0) : 0;

    // ---------- Despesas de importação (D6:D13) ----------
    const D6_vmleUsd = Number(inputs.vmleUsd) || 0;
    const D7_seguroUsd = Number(inputs.seguroUsd) || 0;
    const D8_freteSeguroCapataziaUsd = Number(inputs.freteSeguroCapataziaUsd) || 0;
    const D9_siscomexRs = Number(inputs.siscomexRs) || 0;
    const D12_txCambial = Number(inputs.txCambial) || 0;
    const D13_outrasDespesasRs = Number(inputs.outrasDespesasImportacaoRs) || 0;
    /* Container e capatazia são Despesa Operacional (herdados do cadastro de
       Containers, decisão do Financeiro 01/10/2026). `containerRateioDivisor`
       divide os dois quando o container é compartilhado (card 120d com 1
       equipamento); 1 = container inteiro (card 90d / 2+ equipamentos). */
    const containers = Array.isArray(inputs.containers) ? inputs.containers : [];
    const rateio = Math.max(Number(inputs.containerRateioDivisor) || 1, 1);
    const K13_containersRs = containers.reduce((s, c) => s + (Number(c.quantidade) || 0) * (Number(c.preco_rs) || 0), 0) / rateio;
    const K13b_capataziaRs = containers.reduce((s, c) => s + (Number(c.quantidade) || 0) * (Number(c.capatazia_rs) || 0), 0) / rateio;
    // GRI (General Rate Increase) — sobretaxa do frete marítimo, vem do cadastro de Containers
    // (01/10/2026), mesma mecânica da capatazia: despesa operacional, dividida no rateio.
    const K13c_griRs = containers.reduce((s, c) => s + (Number(c.quantidade) || 0) * (Number(c.gri_rs) || 0), 0) / rateio;
    // Taxa de porto (06/11/2026): taxa do porto de chegada, por container (cadastro de Containers, por ID-TAG).
    // Mesmo tratamento da capatazia/GRI: dividida no rateio e dentro da base do AFRMM. Vazia conta zero.
    const K13d_taxaPortoRs = containers.reduce((s, c) => s + (Number(c.quantidade) || 0) * (Number(c.taxa_porto_rs) || 0), 0) / rateio;
    // AFRMM = 8% do frete marítimo: frete informado (USD) + container + capatazia + GRI + taxa de porto (R$).
    const D11_afrmmRs = (D8_freteSeguroCapataziaUsd * D12_txCambial + K13_containersRs + K13b_capataziaRs + K13c_griRs + K13d_taxaPortoRs) * 0.08;

    // ---------- Despesas extras (K6:K12) ----------
    const itensInstalacao = Array.isArray(inputs.itensInstalacaoMontagem) ? inputs.itensInstalacaoMontagem : [];
    const K11_instalacaoMontagemRs = itensInstalacao.reduce((s, it) => s + (Number(it.valor) || 0), 0);
    const K6_despachanteRs = Number(inputs.despachanteDesembaracoRs) || 0;
    const K8_demurrageRs = Number(inputs.demurrageRs) || 0;
    const K9_freteInternoRs = Number(inputs.freteInternoRs) || 0;
    const K10_armazenagemRs = Number(inputs.armazenagemRs) || 0;
    // K13_containersRs não é célula original da planilha — extensão (28/08) pro
    // card "Despesas Operacionais" (Containers), soma no mesmo bucket que
    // Instalação e Montagem já usava (K11).
    // (K13_containersRs e K13b_capataziaRs já calculados acima, junto do AFRMM.)
    // K14_despesasExtrasItensRs também não é célula original — lista avulsa
    // do card catch-all "Despesas Extras", mesmo bucket de K11/K13.
    const itensExtras = Array.isArray(inputs.itensDespesasExtras) ? inputs.itensDespesasExtras : [];
    const K14_despesasExtrasItensRs = itensExtras.reduce((s, it) => s + (Number(it.valor) || 0), 0);

    // ---------- VMLE/Seguro/Frete convertidos p/ R$ (Q20:S23) ----------
    const S20_vmleRs = D6_vmleUsd * D12_txCambial;
    const S21_seguroRs = D7_seguroUsd * D12_txCambial;
    const S22_freteRs = D8_freteSeguroCapataziaUsd * D12_txCambial;
    const S23_vmldRs = S20_vmleRs + S21_seguroRs + S22_freteRs;

    const K7_adValoremRs = S23_vmldRs * 0.001; // Ad-Valorem = VMLD * 0,1%
    const K12_despesasExtrasTotalRs = K6_despachanteRs + K7_adValoremRs + K8_demurrageRs + K9_freteInternoRs + K10_armazenagemRs + K11_instalacaoMontagemRs + K13_containersRs + K13b_capataziaRs + K13c_griRs + K13d_taxaPortoRs + K14_despesasExtrasItensRs;

    // ---------- Cascata de impostos na importação (M24:S30) ----------
    const M24_bcII = S23_vmldRs;
    const P24_aliqII = Number(p.iiImportacaoPct) || 0;
    const S24_ii = M24_bcII * P24_aliqII;

    const M25_bcIPI = S23_vmldRs + S24_ii;
    const P25_aliqIPI = Number(p.ipiImportacaoPct) || 0;
    const S25_ipi = M25_bcIPI * P25_aliqIPI;

    const M26_bcPIS = S23_vmldRs;
    const P26_aliqPIS = reforma ? 0 : (Number(p.pisImportacaoPct) || 0);
    const S26_pis = M26_bcPIS * P26_aliqPIS;

    const M27_bcCOFINS = S23_vmldRs;
    const P27_aliqCOFINS = reforma ? 0 : (Number(p.cofinsImportacaoPct) || 0);
    const S27_cofins = M27_bcCOFINS * P27_aliqCOFINS;

    const S28_outrasBaseIcms = D9_siscomexRs + D11_afrmmRs + D13_outrasDespesasRs;
    const U29_totalAntesIcms = S23_vmldRs + S24_ii + S25_ipi + S26_pis + S27_cofins + S28_outrasBaseIcms;
    // CBS/IBS na importação (2027): base = subtotal antes do ICMS; crédito integral; só entram na base do ICMS se p.cbsNaBaseIcms.
    const cbsImportacaoRs = U29_totalAntesIcms * cbsPct;
    const ibsImportacaoRs = U29_totalAntesIcms * ibsPct;
    const cbsIbsNaBase = reforma && p.cbsNaBaseIcms ? (cbsImportacaoRs + ibsImportacaoRs) : 0;
    const cbsIbsForaDaBase = reforma ? (cbsImportacaoRs + ibsImportacaoRs) - cbsIbsNaBase : 0;

    const P30_aliqICMS = Number(p.icmsImportacaoPct) || 0;
    const M30_bcICMS = (U29_totalAntesIcms + cbsIbsNaBase) / (1 - P30_aliqICMS);
    const S30_icms = M30_bcICMS * P30_aliqICMS;

    const U31_totalNotaFiscal = U29_totalAntesIcms + S30_icms + cbsIbsNaBase + cbsIbsForaDaBase;
    const U32_despesasInstalacaoMontagem = K12_despesasExtrasTotalRs;
    const U33_totalDesembolso = U31_totalNotaFiscal + U32_despesasInstalacaoMontagem;

    const U34_creditos =
      (creditoElegivel(regime, 'icms') ? S30_icms : 0) +
      (creditoElegivel(regime, 'ipi') ? S25_ipi : 0) +
      (creditoElegivel(regime, 'pis') ? S26_pis : 0) +
      (creditoElegivel(regime, 'cofins') ? S27_cofins : 0) +
      (reforma && regime !== 'Simples' ? (cbsImportacaoRs + ibsImportacaoRs) : 0);

    const U35_custoTotalMercadorias = U31_totalNotaFiscal - U34_creditos;
    const quantidadeEquipamentos = Number(inputs.quantidadeEquipamentos) || 1;
    const U36_custoPorEquipamento = U35_custoTotalMercadorias / quantidadeEquipamentos;

    // ---------- Rateio por modelo/unidade (W57:AC61) ----------
    const modelosIn = Array.isArray(inputs.modelos) ? inputs.modelos : [];
    const modelosComTotal = modelosIn.map((m) => {
      const quantidade = Number(m.quantidade) || 1;
      const valorUnitarioUsd = Number(m.valorUnitarioUsd) || 0;
      return { ...m, quantidade, valorUnitarioUsd, valorTotalUsd: quantidade * valorUnitarioUsd };
    });
    const totalUsdModelos = modelosComTotal.reduce((s, m) => s + m.valorTotalUsd, 0);

    // ---------- Cálculo do lucro / precificação (S39:V79) ----------
    const percentualServicos = Number(inputs.percentualServicos) || 0;
    const K39_icmsVendaPct = Number(p.icmsVendaPct) || 0;
    const K40_ipiVendaPct = Number(p.ipiVendaPct) || 0;
    const K41_pisVendaPct = reforma ? 0 : (Number(p.pisVendaPct) || 0);
    const K42_cofinsVendaPct = reforma ? 0 : (Number(p.cofinsVendaPct) || 0);
    const K43_irpjVendaPct = Number(p.irpjVendaPct) || 0;
    const K44_csllVendaPct = Number(p.csllVendaPct) || 0;
    const K45_irpjAdicionalPct = Number(p.irpjAdicionalPct) || 0;
    const K51_impostosServicosPct = Number(p.impostosPagarServicosPct) || 0;
    const K53_markUpPct = Number(inputs.markUpPct ?? p.markUpPct) || 0;
    const K55_comissaoConsultoriaPct = Number(inputs.comissaoConsultoriaPct ?? p.comissaoConsultoriaPct) || 0;
    const K56_comissaoVendedorPct = Number(inputs.comissaoVendedorPct ?? p.comissaoVendedorPct) || 0;
    const K57_comissaoIndicacaoPct = Number(inputs.comissaoIndicacaoPct ?? p.comissaoIndicacaoPct) || 0;

    const K50_impostosPagarProdutoPct = K39_icmsVendaPct + K40_ipiVendaPct + K41_pisVendaPct + K42_cofinsVendaPct + K43_irpjVendaPct + K44_csllVendaPct + K45_irpjAdicionalPct;
    /* 13/11/2026 — DECISÃO do Gelson: "o cálculo é o da planilha, sempre". O divisor da planilha (K64 = K49 + K52, K66 = 100% − K64)
       soma os impostos de PRODUTO (K49) e o MARK-UP sobre 100% do preço; o imposto de SERVIÇOS (K50) NÃO entra no divisor — ele só
       aparece depois, na apuração do lucro (S50 = −parcela de serviços × K50). Isto REVOGA a ponderação de 19/10/2026 (que usava
       (1 − serv)×impostos de produto + serv×impostos de serviços no divisor e elevava o preço ~3,9% no caso 1048 com 30% de serviços).
       A apuração do lucro abaixo continua separando produto × serviços (impostos de produto só nos 70%, de serviços só nos 30%). */
    const K63_subTotalPct = K50_impostosPagarProdutoPct + K53_markUpPct;
    const K65_precoVendaPct = 1 - K63_subTotalPct;

    const S65_precoVendaProposta = K65_precoVendaPct > 0 ? U35_custoTotalMercadorias / K65_precoVendaPct : 0;
    const S66_precoVendaProduto = S65_precoVendaProposta * (1 - percentualServicos);
    const S67_precoVendaServicos = S65_precoVendaProposta * percentualServicos;
    const U69_precoVendaPorEquipamento = S65_precoVendaProposta / quantidadeEquipamentos;

    /* Modelo CBS/IBS (16/12/2026): a CBS/IBS compõem a base do ICMS (SEFAZ/SP, Resposta à Consulta nº 40.123/2026) e o ICMS sai da base da
       CBS/IBS (Fiscal). O ICMS passa a incidir sobre o TOTAL DA NOTA (preço + CBS + IBS) e, como as bases dependem uma da outra, o total
       sai da forma fechada: N = preço ÷ (1 − (CBS+IBS) × (1 − ICMS do produto ÷ N)). O PREÇO do equipamento não muda (decisão do Gelson);
       o ICMS maior só reduz o lucro. Sem reforma, o ICMS é o de sempre (sobre o preço do produto). */
    const icmsFracNota = K39_icmsVendaPct * (1 - percentualServicos);
    // inputs.icmsSobreTotalNota === false: reprodução do cálculo SALVO antes desta regra (a Memória não pode mostrar números diferentes do cartão).
    const usaIcmsTotalNota = reforma && inputs.icmsSobreTotalNota !== false;
    const gReforma = usaIcmsTotalNota ? (cbsPct + ibsPct) * (1 - icmsFracNota) : 0;
    const totalNotaBaseRs = usaIcmsTotalNota && gReforma < 1 ? S65_precoVendaProposta / (1 - gReforma) : S65_precoVendaProposta;
    const S39_custoIcmsVenda = usaIcmsTotalNota ? -totalNotaBaseRs * icmsFracNota : -S66_precoVendaProduto * K39_icmsVendaPct;
    const S40_custoIpiVenda = -S66_precoVendaProduto * K40_ipiVendaPct;
    const S41_custoPisVenda = -(S66_precoVendaProduto + S39_custoIcmsVenda) * K41_pisVendaPct;
    const S42_custoCofinsVenda = -(S66_precoVendaProduto + S39_custoIcmsVenda) * K42_cofinsVendaPct;
    const S43_custoIrpjVenda = -(S66_precoVendaProduto * K43_irpjVendaPct);
    const S44_custoCsllVenda = -(S66_precoVendaProduto * K44_csllVendaPct);
    const S45_custoIrpjAdicional = -(S66_precoVendaProduto * K45_irpjAdicionalPct);
    const S46_creditoIcmsCompra = S30_icms;
    const S47_creditoIpiCompra = S25_ipi;
    const S48_creditoPisVenda = reforma ? 0 : M26_bcPIS * 0.0165; // crédito PIS 1,65% (não-cumulativo) — referência/exibição
    const S49_creditoCofinsVenda = reforma ? 0 : M27_bcCOFINS * 0.076; // crédito COFINS 7,6% (não-cumulativo) — referência/exibição
    const S50_impostosPagarProdutoRs = S39_custoIcmsVenda + S40_custoIpiVenda + S41_custoPisVenda + S42_custoCofinsVenda + S43_custoIrpjVenda + S44_custoCsllVenda + S45_custoIrpjAdicional + S46_creditoIcmsCompra + S47_creditoIpiCompra;

    const S51_impostosPagarServicosRs = -(S67_precoVendaServicos * K51_impostosServicosPct);
    const S53_markUpRs = -S65_precoVendaProposta * K53_markUpPct;
    /* 13/11/2026 — DECISÃO do Gelson: a comissão é sobre o valor LÍQUIDO de impostos, nunca sobre o bruto. Base = preço de venda
       menos os impostos de PRODUTO da venda (ICMS, IPI, PIS, COFINS, IRPJ, CSLL e IRPJ adicional — S39:S45, brutos, antes do
       crédito de importação). O imposto de serviços (16%) NÃO sai da base (opção A). Vale para vendedor, indicação e consultoria.
       A planilha calcula sobre o preço bruto (S55 = S66 × K55); aqui a regra é do Gelson e a planilha não é seguida neste ponto. */
    const impostosVendaProdutoBrutosRs = Math.abs(S39_custoIcmsVenda) + Math.abs(S40_custoIpiVenda) + Math.abs(S41_custoPisVenda) + Math.abs(S42_custoCofinsVenda)
      + Math.abs(S43_custoIrpjVenda) + Math.abs(S44_custoCsllVenda) + Math.abs(S45_custoIrpjAdicional);
    const baseComissaoRs = Math.max(0, S65_precoVendaProposta - impostosVendaProdutoBrutosRs);
    const S55_comissaoConsultoriaRs = baseComissaoRs * K55_comissaoConsultoriaPct;
    const S56_comissaoVendedorRs = baseComissaoRs * K56_comissaoVendedorPct;
    const U57_comissaoIndicacaoRs = baseComissaoRs * K57_comissaoIndicacaoPct;
    const U59_totalComissaoRs = S56_comissaoVendedorRs + U57_comissaoIndicacaoRs;

    // CBS/IBS na venda (2027): cobradas POR FORA do preço, sobre (total da nota − ICMS). Não entram no lucro (débito − crédito é só caixa).
    const cbsVendaRs = reforma ? (totalNotaBaseRs + S39_custoIcmsVenda) * cbsPct : 0;
    const ibsVendaRs = reforma ? (totalNotaBaseRs + S39_custoIcmsVenda) * ibsPct : 0;
    // Total da nota = soma das três parcelas já em centavos, como a Proposta e o PDF somam (sem diferença de 1 centavo entre as telas).
    const c2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
    const valorTotalNotaRs = reforma ? c2(S65_precoVendaProposta) + c2(cbsVendaRs) + c2(ibsVendaRs) : S65_precoVendaProposta;

    const U70_difalRs = Number(inputs.difalCustoRs) || 0; // custo do DIFAL, só quando responsabilidade é da VerticalParts

    const S71_lucroVenda = S65_precoVendaProposta - U35_custoTotalMercadorias + S50_impostosPagarProdutoRs + S51_impostosPagarServicosRs - S55_comissaoConsultoriaRs - U59_totalComissaoRs - U32_despesasInstalacaoMontagem - U70_difalRs;

    const S77_lucroFinal = S71_lucroVenda; // IRPJ/CSLL adicionais sobre o lucro ficam 0 no regime Presumido (já capturados em S43/S44)
    const U78_margemFinalPct = S65_precoVendaProposta > 0 ? (S77_lucroFinal + S55_comissaoConsultoriaRs) / S65_precoVendaProposta : 0;
    const V79_lucroPorEquipamento = S77_lucroFinal / quantidadeEquipamentos;

    const modelosComRateio = modelosComTotal.map((m) => {
      const percentual = totalUsdModelos > 0 ? m.valorTotalUsd / totalUsdModelos : 0;
      const valorTotalRs = percentual * S65_precoVendaProposta;
      const valorUnitarioRs = m.quantidade > 0 ? valorTotalRs / m.quantidade : 0;
      return { ...m, percentual, valorTotalRs, valorUnitarioRs };
    });

    return {
      importacao: {
        vmleRs: S20_vmleRs, seguroRs: S21_seguroRs, freteRs: S22_freteRs, vmldRs: S23_vmldRs,
        ii: S24_ii, ipi: S25_ipi, pis: S26_pis, cofins: S27_cofins, outrasBaseIcms: S28_outrasBaseIcms,
        totalAntesIcms: U29_totalAntesIcms, bcIcms: M30_bcICMS, icms: S30_icms,
        totalNotaFiscal: U31_totalNotaFiscal, despesasInstalacaoMontagem: U32_despesasInstalacaoMontagem,
        totalDesembolso: U33_totalDesembolso, creditos: U34_creditos,
        custoTotalMercadorias: U35_custoTotalMercadorias, custoPorEquipamento: U36_custoPorEquipamento,
        afrmm: D11_afrmmRs, adValorem: K7_adValoremRs, despesasExtrasTotal: K12_despesasExtrasTotalRs, containersRs: K13_containersRs, capataziaRs: K13b_capataziaRs, griRs: K13c_griRs, taxaPortoRs: K13d_taxaPortoRs,
        itensDespesasExtrasRs: K14_despesasExtrasItensRs,
        reformaAtiva: reforma, cbs: cbsImportacaoRs, ibs: ibsImportacaoRs,
      },
      modelos: modelosComRateio,
      precificacao: {
        impostosPagarProdutoPct: K50_impostosPagarProdutoPct, subTotalPct: K63_subTotalPct, precoVendaPct: K65_precoVendaPct,
        precoVendaProposta: S65_precoVendaProposta, precoVendaProduto: S66_precoVendaProduto, precoVendaServicos: S67_precoVendaServicos,
        precoVendaPorEquipamento: U69_precoVendaPorEquipamento,
        custosIcmsVenda: S39_custoIcmsVenda, custosIpiVenda: S40_custoIpiVenda, custosPisVenda: S41_custoPisVenda,
        custosCofinsVenda: S42_custoCofinsVenda, custosIrpjVenda: S43_custoIrpjVenda, custosCsllVenda: S44_custoCsllVenda,
        custosIrpjAdicional: S45_custoIrpjAdicional,
        creditoIcmsCompra: S46_creditoIcmsCompra, creditoIpiCompra: S47_creditoIpiCompra,
        creditoPisVenda: S48_creditoPisVenda, creditoCofinsVenda: S49_creditoCofinsVenda,
        impostosPagarProdutoRs: S50_impostosPagarProdutoRs, impostosPagarServicosRs: S51_impostosPagarServicosRs,
        markUpRs: S53_markUpRs, comissaoConsultoriaRs: S55_comissaoConsultoriaRs, comissaoVendedorRs: S56_comissaoVendedorRs,
        comissaoIndicacaoRs: U57_comissaoIndicacaoRs, totalComissaoRs: U59_totalComissaoRs, baseComissaoRs, impostosVendaProdutoBrutosRs,
        difalRs: U70_difalRs,
        cbsVendaRs, ibsVendaRs, valorTotalNotaRs, icmsSobreTotalNota: usaIcmsTotalNota,
        lucroVenda: S71_lucroVenda, lucroFinal: S77_lucroFinal, margemFinalPct: U78_margemFinalPct,
        lucroPorEquipamento: V79_lucroPorEquipamento,
      },
    };
  }

  /* ============================================================
     calcularV2 — motor de custo econômico completo (issue: "Precificação
     real"). Corrige a fragilidade herdada da planilha: despesas
     operacionais/instalação (K12/U32 no V1) só entravam no lucro depois de
     formado o preço, então markup positivo podia conviver com margem
     negativa (ver precificacao-elevador-engine.test.js, bloco "V2 — bug
     replicado"). V2 reusa a cascata de importação/créditos do V1 (mesma
     fonte de verdade fiscal) e muda apenas a BASE e o DIVISOR do preço:
     custo_economico_completo entra inteiro na base, e markup/margem viram
     modos explícitos e mutuamente exclusivos. Não substitui calcular() —
     os dois convivem pra permitir comparação lado a lado (V1 x V2) até a
     migração ser aceita pelo Financeiro. */
  function calcularV2(inputs) {
    // 10/10/2026 — terceiro modo: "Método da planilha" (planilha do Financeiro é a mãe).
    if (inputs.modoFormacaoPreco === 'planilha') return calcularPlanilha(inputs);
    const v1 = calcular(inputs);
    const p = inputs.parametros || {};

    const modoFormacaoPreco = inputs.modoFormacaoPreco === 'markup_sobre_custo' ? 'markup_sobre_custo' : 'margem_sobre_venda';
    const markUpPct = Number(inputs.markUpPct ?? p.markUpPct) || 0;
    const margemDesejadaPct = Number(inputs.margemDesejadaPct) || 0;
    const contingenciaValor = Number(inputs.contingenciaValor) || 0;
    const outrosCustosNaoRecuperaveisRs = Number(inputs.outrosCustosNaoRecuperaveisRs) || 0;

    // custo_economico_completo = custo_liquido_importacao + despesas_operacionais
    // (despachante + ad-valorem + demurrage + frete interno + armazenagem +
    // instalação/montagem + containers + itens avulsos — já unificados em
    // U32 no V1) + contingência + outros custos não recuperáveis.
    const custoLiquidoImportacao = v1.importacao.custoTotalMercadorias;
    const despesasOperacionais = v1.importacao.despesasInstalacaoMontagem;
    const custoEconomicoCompleto = custoLiquidoImportacao + despesasOperacionais + contingenciaValor + outrosCustosNaoRecuperaveisRs;

    const impostosPagarProdutoPct = v1.precificacao.impostosPagarProdutoPct;
    const comissaoConsultoriaPct = Number(inputs.comissaoConsultoriaPct ?? p.comissaoConsultoriaPct) || 0;
    const comissaoVendedorPct = Number(inputs.comissaoVendedorPct ?? p.comissaoVendedorPct) || 0;
    const comissaoIndicacaoPct = Number(inputs.comissaoIndicacaoPct ?? p.comissaoIndicacaoPct) || 0;
    // Percentuais que incidem sobre o preço de venda (não sobre o custo) —
    // entram no divisor pra não serem contados duas vezes, conforme regra
    // financeira principal do documento de origem.
    const percentuaisSobreVenda = impostosPagarProdutoPct + comissaoConsultoriaPct + comissaoVendedorPct + comissaoIndicacaoPct;

    let divisor, precoVendaProposta;
    if (modoFormacaoPreco === 'markup_sobre_custo') {
      // preco_antes_despesas_percentuais = custo_economico_completo * (1 + markup_pct);
      // resolvido pelo divisor pra não contar os percentuais de venda 2x.
      divisor = 1 - percentuaisSobreVenda;
      precoVendaProposta = divisor > 0 ? (custoEconomicoCompleto * (1 + markUpPct)) / divisor : 0;
    } else {
      // preco_venda = custos_fixos_totais / (1 - margem_desejada_pct - percentuais_incidentes_sobre_venda)
      divisor = 1 - margemDesejadaPct - percentuaisSobreVenda;
      precoVendaProposta = divisor > 0 ? custoEconomicoCompleto / divisor : 0;
    }
    const divisorValido = divisor > 0;

    const quantidadeEquipamentos = Number(inputs.quantidadeEquipamentos) || 1;
    const percentualServicos = Number(inputs.percentualServicos) || 0;
    const precoVendaProduto = precoVendaProposta * (1 - percentualServicos);
    const precoVendaServicos = precoVendaProposta * percentualServicos;
    const impostosPagarProdutoRs = precoVendaProduto * impostosPagarProdutoPct;
    const impostosPagarServicosPct = Number(p.impostosPagarServicosPct) || 0;
    const impostosPagarServicosRs = precoVendaServicos * impostosPagarServicosPct;
    const comissaoConsultoriaRs = precoVendaProposta * comissaoConsultoriaPct;
    const comissaoVendedorRs = precoVendaProposta * comissaoVendedorPct;
    const comissaoIndicacaoRs = precoVendaProposta * comissaoIndicacaoPct;
    const totalComissaoRs = comissaoVendedorRs + comissaoIndicacaoRs;
    const difalRs = Number(inputs.difalCustoRs) || 0;

    // Diferente do V1 (S71), despesasOperacionais NÃO é subtraída de novo
    // aqui — ela já está dentro de custoEconomicoCompleto, que é o que o
    // preço foi formado pra cobrir. Subtrair de novo seria contar 2x.
    const lucroFinal = precoVendaProposta - custoEconomicoCompleto - impostosPagarProdutoRs - impostosPagarServicosRs - comissaoConsultoriaRs - totalComissaoRs - difalRs;
    const margemEfetivaPct = precoVendaProposta > 0 ? lucroFinal / precoVendaProposta : 0;

    return {
      versaoMotor: '2.0.0',
      modoFormacaoPreco,
      divisorValido,
      // Rateio do preço do V2 por unidade/modelo — antes só o V1 devolvia
      // `modelos`, então a Proposta herdava o rateio sobre o preço do V1.
      modelos: ratearPorModelo(inputs.modelos, precoVendaProposta),
      custoEconomicoCompleto,
      componentes: { custoLiquidoImportacao, despesasOperacionais, contingenciaValor, outrosCustosNaoRecuperaveisRs },
      importacao: v1.importacao,
      precificacao: {
        precoVendaProposta, precoVendaProduto, precoVendaServicos,
        precoVendaPorEquipamento: precoVendaProposta / quantidadeEquipamentos,
        percentuaisSobreVenda, impostosPagarProdutoPct, markUpPct, margemDesejadaPct,
        impostosPagarProdutoRs, impostosPagarServicosRs,
        comissaoConsultoriaRs, comissaoVendedorRs, comissaoIndicacaoRs, totalComissaoRs,
        difalRs, lucroFinal, margemEfetivaPct,
        lucroPorEquipamento: lucroFinal / quantidadeEquipamentos,
      },
      v1Comparacao: {
        precoVendaProposta: v1.precificacao.precoVendaProposta,
        lucroFinal: v1.precificacao.lucroFinal,
        margemFinalPct: v1.precificacao.margemFinalPct,
      },
    };
  }

  /* ============================================================
     calcularPlanilha — "Método da planilha" (10/10/2026).
     A planilha do Financeiro ("JA - COTAÇÃO N° 963", aba FIN - ELEVADOR) é a
     mãe do projeto: o preço sai de  S66 = U35 / (1 − impostos da venda −
     MARK-UP), onde o MARK-UP é uma margem sobre o PREÇO DE VENDA (divisor),
     não sobre o custo, e as despesas extras (despachante, ad-valorem, frete
     interno, armazenagem, instalação…) só entram no LUCRO, depois do preço.
     A cascata é a do V1 (que reproduz a planilha ao centavo — ver o teste
     "golden 963"). Diferença de insumo em relação ao V2: na planilha o frete
     internacional (container + capatazia + GRI + taxa de porto) está DENTRO do valor CIF
     (célula D8, em US$) e portanto entra na base de II/PIS/COFINS/ICMS e
     do AFRMM; aqui os containers do cadastro (R$) são convertidos para US$ pelo
     câmbio da cotação e somados ao frete informado. Contingência e outros
     custos não recuperáveis não existem na planilha: se informados, abatem do
     lucro (nunca entram no preço). Mesmo formato de saída do V2, para os
     cartões, a Proposta e a aprovação lerem sem mudar nada. */
  function calcularPlanilha(inputs) {
    const tx = Number(inputs.txCambial) || 0;
    const containers = Array.isArray(inputs.containers) ? inputs.containers : [];
    const rateio = Math.max(Number(inputs.containerRateioDivisor) || 1, 1);
    // Taxa de porto (06/11/2026) soma junto: entra no CIF como a capatazia e o GRI (paga II/PIS/COFINS/ICMS/AFRMM).
    const containersRs = containers.reduce((s, c) => s + (Number(c.quantidade) || 0) * ((Number(c.preco_rs) || 0) + (Number(c.capatazia_rs) || 0) + (Number(c.gri_rs) || 0) + (Number(c.taxa_porto_rs) || 0)), 0) / rateio;
    const taxaPortoRs = containers.reduce((s, c) => s + (Number(c.quantidade) || 0) * (Number(c.taxa_porto_rs) || 0), 0) / rateio;
    const containersUsd = tx > 0 ? containersRs / tx : 0;
    const freteSeguroCapataziaUsd = (Number(inputs.freteSeguroCapataziaUsd) || 0) + containersUsd;
    const v1 = calcular({ ...inputs, freteSeguroCapataziaUsd, containers: [], containerRateioDivisor: 1 });
    const p = inputs.parametros || {};

    const contingenciaValor = Number(inputs.contingenciaValor) || 0;
    const outrosCustosNaoRecuperaveisRs = Number(inputs.outrosCustosNaoRecuperaveisRs) || 0;
    const q = Number(inputs.quantidadeEquipamentos) || 1;
    const pv = v1.precificacao;
    const precoVendaProposta = pv.precoVendaProposta;
    const lucroFinal = pv.lucroVenda - contingenciaValor - outrosCustosNaoRecuperaveisRs;
    const margemEfetivaPct = precoVendaProposta > 0 ? (lucroFinal + pv.comissaoConsultoriaRs) / precoVendaProposta : 0;
    const custoEconomicoCompleto = v1.importacao.custoTotalMercadorias + v1.importacao.despesasInstalacaoMontagem + contingenciaValor + outrosCustosNaoRecuperaveisRs;

    return {
      versaoMotor: 'planilha-1.0',
      modoFormacaoPreco: 'planilha',
      divisorValido: pv.precoVendaPct > 0,
      modelos: ratearPorModelo(inputs.modelos, precoVendaProposta),
      custoEconomicoCompleto,
      componentes: {
        custoLiquidoImportacao: v1.importacao.custoTotalMercadorias,
        despesasOperacionais: v1.importacao.despesasInstalacaoMontagem,
        contingenciaValor, outrosCustosNaoRecuperaveisRs,
      },
      planilha: { containersRs, containersUsd, taxaPortoRs, freteSeguroCapataziaUsdNaBase: freteSeguroCapataziaUsd },
      importacao: v1.importacao,
      precificacao: {
        ...pv,
        precoVendaPorEquipamento: precoVendaProposta / q,
        percentuaisSobreVenda: pv.impostosPagarProdutoPct + (Number(inputs.markUpPct ?? p.markUpPct) || 0),
        markUpPct: Number(inputs.markUpPct ?? p.markUpPct) || 0,
        margemDesejadaPct: null,
        // líquido de créditos, como "IMPOSTOS A PAGAR – PRODUTO" da planilha (sinal positivo = custo)
        impostosPagarProdutoRs: -pv.impostosPagarProdutoRs,
        impostosPagarServicosRs: -pv.impostosPagarServicosRs,
        difalRs: pv.difalRs, lucroFinal, margemEfetivaPct,
        lucroPorEquipamento: lucroFinal / q,
      },
      v1Comparacao: { precoVendaProposta: pv.precoVendaProposta, lucroFinal: pv.lucroFinal, margemFinalPct: pv.margemFinalPct },
    };
  }

  /* Divide o preço de venda total entre as unidades/modelos, ponderando pelo
     custo do fornecedor (USD × quantidade) — mesma regra do rateio do V1.
     Equipamento mais caro no fornecedor sai com preço de venda maior; o
     valorUnitarioRs de cada unidade já é "por equipamento" (÷ quantidade).
     Sem custo USD em nenhuma unidade, divide igualmente pela quantidade. */
  function ratearPorModelo(modelos, precoVendaTotal) {
    const lista = (Array.isArray(modelos) ? modelos : []).map((m) => {
      const quantidade = Number(m.quantidade) || 1;
      const valorUnitarioUsd = Number(m.valorUnitarioUsd) || 0;
      return { ...m, quantidade, valorUnitarioUsd, valorTotalUsd: quantidade * valorUnitarioUsd };
    });
    const totalUsd = lista.reduce((s, m) => s + m.valorTotalUsd, 0);
    const totalQtd = lista.reduce((s, m) => s + m.quantidade, 0);
    const total = Number(precoVendaTotal) || 0;
    return lista.map((m) => {
      const percentual = totalUsd > 0 ? m.valorTotalUsd / totalUsd : (totalQtd > 0 ? m.quantidade / totalQtd : 0);
      const valorTotalRs = percentual * total;
      return { ...m, percentual, valorTotalRs, valorUnitarioRs: valorTotalRs / m.quantidade };
    });
  }

  /* Inverso do preço (10/10/2026): dado um resultado de calcularV2/calcularPlanilha e um PREÇO-ALVO total,
     devolve a alavanca da tela que produz exatamente esse preço — "VLR Sugerido CEO" → o que digitar em
     Mark-up/Margem para chegar lá. Os três modos têm fórmula fechada (o preço é custo ÷ divisor):
       planilha ........... mark-up (% do preço) = 1 − impostos da venda − custo da nota ÷ preço
       markup_sobre_custo . mark-up (% do custo) = preço × (1 − % sobre a venda) ÷ custo completo − 1
       margem_sobre_venda . margem desejada      = 1 − % sobre a venda − custo completo ÷ preço
     `valido` = a alavanca fica numa faixa possível (preço-alvo acima do custo + impostos). */
  function alavancaParaPreco(res, precoAlvo) {
    const P = Number(precoAlvo) || 0;
    if (!(P > 0) || !res || !res.precificacao) return null;
    const pv = res.precificacao;
    const modo = res.modoFormacaoPreco;
    if (modo === 'planilha') {
      const m = 1 - pv.impostosPagarProdutoPct - res.componentes.custoLiquidoImportacao / P;
      return { modo, campo: 'mark_up_pct', valor: m, valido: m > 0 && m < 1 };
    }
    const custo = res.custoEconomicoCompleto;
    if (!(custo > 0)) return null;
    if (modo === 'markup_sobre_custo') {
      const m = P * (1 - pv.percentuaisSobreVenda) / custo - 1;
      return { modo, campo: 'mark_up_pct', valor: m, valido: m >= 0 && m < 1 };
    }
    const marg = 1 - pv.percentuaisSobreVenda - custo / P;
    return { modo, campo: 'margem_desejada_pct', valor: marg, valido: marg > 0 && marg < 1 };
  }

  /* Quanto de cada R$ a mais (ou a menos) de PREÇO vira LUCRO (12/11/2026, caso 1048: o campo "Lucro líquido
     desejado (CEO)" prometia R$ 80.000 e entregava R$ 70.834). Tudo o que depende do preço sai da conta: impostos da
     venda (cada um já calculado sobre a sua base), imposto de serviços, comissões e DIFAL (proporcional ao preço do
     produto). Créditos de importação, custos e despesas não mudam com o preço. O lucro é linear no preço, então
     desconto/acréscimo de preço = diferença de lucro ÷ este número (exato, sem tentativa e erro).
     Sem os campos detalhados (resultado de modo antigo), cai na conta simples de antes: 1 − % impostos − % comissões. */
  function margemMarginal(pv) {
    if (!pv) return 0;
    const P = Number(pv.precoVendaProposta) || 0;
    if (!(P > 0)) return 0;
    const abs = (k) => Math.abs(Number(pv[k]) || 0);
    const comissoes = abs('comissaoConsultoriaRs') + abs('comissaoVendedorRs') + abs('comissaoIndicacaoRs');
    const detalhado = ['custosIcmsVenda', 'custosPisVenda', 'custosCofinsVenda', 'custosIrpjVenda', 'custosCsllVenda'].every((k) => pv[k] != null);
    if (!detalhado) return 1 - (Number(pv.impostosPagarProdutoPct) || 0) - comissoes / P;
    const impostosVenda = abs('custosIcmsVenda') + abs('custosIpiVenda') + abs('custosPisVenda') + abs('custosCofinsVenda')
      + abs('custosIrpjVenda') + abs('custosCsllVenda') + abs('custosIrpjAdicional');
    const variavel = impostosVenda + abs('impostosPagarServicosRs') + abs('difalRs') + comissoes;
    return 1 - variavel / P;
  }

  /* Lucro LÍQUIDO de cada equipamento (10/10/2026) — resposta oficial para "quanto cada equipamento deixa de lucro?".
     Tudo o que é custo ou imposto é rateado pela participação do equipamento no PREÇO (e o preço já é rateado pelo custo
     em US$ de cada modelo, então mercadoria, despesas gerais, impostos da venda, comissões, DIFAL e contingência seguem
     a mesma proporção). A ÚNICA exceção é a MÃO DE OBRA, que é específica de cada equipamento (tabela tração × capacidade
     × paradas): cada um paga a sua. Fórmula, para o equipamento i:
        líquido_i = (lucro total + Σ mão de obra) × (VLR Proposta_i ÷ preço total) − mão de obra_i
     A soma dos líquidos é SEMPRE o lucro total da precificação. linhas = [{ preco, mo }] (VLR Proposta e mão de obra, R$). */
  function ratearLucroPorEquipamento({ lucroTotal, precoTotal, linhas }) {
    const lista = Array.isArray(linhas) ? linhas : [];
    const P = Number(precoTotal) > 0 ? Number(precoTotal) : lista.reduce((s, l) => s + (Number(l.preco) || 0), 0);
    const L = Number(lucroTotal) || 0;
    const somaMo = lista.reduce((s, l) => s + (Number(l.mo) || 0), 0);
    return lista.map((l) => (P > 0 ? (L + somaMo) * ((Number(l.preco) || 0) / P) - (Number(l.mo) || 0) : 0));
  }

  window.PrecificacaoElevadorEngine = { calcular, calcularV2, calcularPlanilha, alavancaParaPreco, margemMarginal, ratearLucroPorEquipamento, creditoElegivel, reformaAtiva, ratearPorModelo };
}());
