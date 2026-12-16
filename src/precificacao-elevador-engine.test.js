'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./precificacao-elevador-engine.js');
const E = window.PrecificacaoElevadorEngine;

function closeTo(actual, expected, epsilon, msg) {
  assert.ok(Math.abs(actual - expected) < epsilon, `${msg}: esperado ~${expected}, veio ${actual}`);
}

test('creditoElegivel — ICMS/IPI: todo regime aproveita crédito, exceto Simples', () => {
  assert.equal(E.creditoElegivel('Presumido', 'icms'), true);
  assert.equal(E.creditoElegivel('Real', 'icms'), true);
  assert.equal(E.creditoElegivel('Simples', 'icms'), false);
  assert.equal(E.creditoElegivel('Simples', 'ipi'), false);
});

test('creditoElegivel — PIS/COFINS: só Lucro Real aproveita crédito (não-cumulativo)', () => {
  assert.equal(E.creditoElegivel('Real', 'pis'), true);
  assert.equal(E.creditoElegivel('Real', 'cofins'), true);
  assert.equal(E.creditoElegivel('Presumido', 'pis'), false);
  assert.equal(E.creditoElegivel('Simples', 'cofins'), false);
});

test('reformaAtiva — liga só quando a chegada prevista é >= à vigência; sem as duas datas = modelo antigo', () => {
  assert.equal(E.reformaAtiva('2026-12-31', '2027-01-01'), false);
  assert.equal(E.reformaAtiva('2027-01-01', '2027-01-01'), true);
  assert.equal(E.reformaAtiva('2027-06-15', '2027-01-01'), true);
  assert.equal(E.reformaAtiva('', '2027-01-01'), false);
  assert.equal(E.reformaAtiva('2027-06-15', undefined), false);
});

/* Caso da planilha do Financeiro "Precificação 2027 – Elevador Reforma Tributária" (aba Cálculo 2027, valores calculados pelo Excel):
   4 × US$ 10.000 + 1 × US$ 18.000, câmbio 5,69, frete US$ 18.858,40, II 20%, ICMS imp. 12%, CBS 11,2% + IBS 0,1% (alíquotas da planilha,
   só para reproduzir os números dela; o padrão do sistema é CBS 10,4%), mark-up 50,5%, IRPJ efetivo 2,2%, CSLL efetiva 1,188%, ICMS venda 4%. */
const PLANILHA_2027 = {
  vmleUsd: 58000, seguroUsd: 0, freteSeguroCapataziaUsd: 18858.4, siscomexRs: 214.5, txCambial: 5.69, outrasDespesasImportacaoRs: 0,
  quantidadeEquipamentos: 5, percentualServicos: 0, markUpPct: 0.505, dataReferencia: '2027-03-01',
  parametros: { regimeTributario: 'Presumido', icmsImportacaoPct: 0.12, iiImportacaoPct: 0.2, ipiImportacaoPct: 0, pisImportacaoPct: 0.021, cofinsImportacaoPct: 0.1025,
    icmsVendaPct: 0.04, pisVendaPct: 0.0065, cofinsVendaPct: 0.03, irpjVendaPct: 0.022, csllVendaPct: 0.01188, irpjAdicionalPct: 0,
    reformaAPartirDe: '2027-01-01', cbsPct: 0.112, ibsPct: 0.001, cbsNaBaseIcms: false },
};

test('calcular — modelo CBS/IBS 2027: custo e preço reproduzem a planilha; CBS/IBS/ICMS seguem a regra do Fiscal (ICMS sobre o total da nota)', () => {
  const r = E.calcular(PLANILHA_2027);
  assert.equal(r.importacao.reformaAtiva, true);
  closeTo(r.importacao.cbs, 59761.86, 0.01, 'CBS importação (C56)');
  closeTo(r.importacao.ibs, 533.59, 0.01, 'IBS importação (C57)');
  closeTo(r.importacao.custoTotalMercadorias, 533587.999, 0.01, 'custo da mercadoria (C63): CBS/IBS creditadas integralmente');
  closeTo(r.precificacao.precoVendaProposta, 1267068.77, 0.01, 'preço sem CBS/IBS (C77): o preço do equipamento não muda');
  /* A planilha (C79:C81) calculava CBS/IBS sobre (preço − ICMS de 4% do preço): CBS 136.235,23 e total 1.404.520,39. Em 16/12/2026 o Fiscal
     informou que, pela SEFAZ/SP (consulta 40.123/2026), a CBS/IBS entram na base do ICMS: o ICMS passa a ser 4% do TOTAL DA NOTA e a
     CBS/IBS incidem sobre (total − ICMS). Valores abaixo derivados da forma fechada N = preço ÷ (1 − 11,3% × 96%). */
  closeTo(r.precificacao.custosIcmsVenda, -56849.82, 0.01, 'ICMS = 4% do total da nota');
  closeTo(r.precificacao.cbsVendaRs, 152812.31, 0.01, 'CBS por fora sobre (total − ICMS)');
  closeTo(r.precificacao.ibsVendaRs, 1364.40, 0.01, 'IBS por fora sobre (total − ICMS)');
  closeTo(r.precificacao.valorTotalNotaRs, 1421245.48, 0.01, 'valor total da nota');
  assert.equal(Math.abs(r.precificacao.custosPisVenda), 0);
  assert.equal(Math.abs(r.precificacao.custosCofinsVenda), 0);
});

test('calcular — modelo CBS/IBS: total da nota = preço + CBS + IBS e ICMS = alíquota × total da nota (também com serviços)', () => {
  for (const servicos of [0, 0.3]) {
    const r = E.calcular({ ...PLANILHA_2027, percentualServicos: servicos });
    const p = r.precificacao;
    const total = p.valorTotalNotaRs;
    closeTo(total, p.precoVendaProposta + p.cbsVendaRs + p.ibsVendaRs, 0.01, 'total = preço + CBS + IBS');
    closeTo(Math.abs(p.custosIcmsVenda), 0.04 * (1 - servicos) * total, 0.01, 'ICMS do produto = alíquota × total da nota');
    closeTo(p.cbsVendaRs, 0.112 * (total - Math.abs(p.custosIcmsVenda)), 0.01, 'CBS sobre (total − ICMS)');
    closeTo(p.precoVendaProposta, 1267068.77, 0.01, 'o preço não muda');
  }
});

test('calcular — antes da vigência (ou sem data) o modelo é o antigo, com PIS/COFINS e sem CBS/IBS', () => {
  const antes = E.calcular({ ...PLANILHA_2027, dataReferencia: '2026-12-15' });
  const semData = E.calcular({ ...PLANILHA_2027, dataReferencia: undefined });
  for (const r of [antes, semData]) {
    assert.equal(r.importacao.reformaAtiva, false);
    assert.ok(r.importacao.pis > 0 && r.importacao.cofins > 0);
    assert.equal(r.precificacao.cbsVendaRs, 0);
    assert.equal(r.precificacao.valorTotalNotaRs, r.precificacao.precoVendaProposta);
  }
  closeTo(antes.precificacao.precoVendaProposta, semData.precificacao.precoVendaProposta, 0.001, 'mesma conta');
});

test('calcular — CBS/IBS na base do ICMS (opção) aumenta o ICMS, e o custo só sobe pelo ICMS não aproveitado; Simples não credita', () => {
  const base = E.calcular(PLANILHA_2027);
  const naBase = E.calcular({ ...PLANILHA_2027, parametros: { ...PLANILHA_2027.parametros, cbsNaBaseIcms: true } });
  assert.ok(naBase.importacao.icms > base.importacao.icms);
  closeTo(naBase.importacao.custoTotalMercadorias, base.importacao.custoTotalMercadorias, 0.01, 'crédito integral de ICMS e CBS: custo igual');
  const simples = E.calcular({ ...PLANILHA_2027, parametros: { ...PLANILHA_2027.parametros, regimeTributario: 'Simples' } });
  assert.ok(simples.importacao.custoTotalMercadorias > base.importacao.custoTotalMercadorias);
});

test('calcular — entradas todas zeradas não quebra nem gera NaN', () => {
  const out = E.calcular({ parametros: {} });
  assert.equal(out.precificacao.precoVendaProposta, 0);
  assert.ok(!Number.isNaN(out.precificacao.margemFinalPct));
  assert.ok(!Number.isNaN(out.importacao.custoTotalMercadorias));
});

/* Caso de referência (regime Presumido, só ICMS-importação de 18% e
   markup de 20% não-zerados, sem comissões/serviços/DIFAL) — números
   calculados à mão a partir das mesmas fórmulas da planilha
   Modelo_Pricing_Elevador.xlsx, servem de regressão contra mudança
   silenciosa na cascata de impostos. */
const inputsBase = {
  vmleUsd: 1000, seguroUsd: 0, freteSeguroCapataziaUsd: 0, siscomexRs: 0,
  txCambial: 5, outrasDespesasImportacaoRs: 0,
  despachanteDesembaracoRs: 0, demurrageRs: 0, freteInternoRs: 0, armazenagemRs: 0,
  itensInstalacaoMontagem: [],
  quantidadeEquipamentos: 1, percentualServicos: 0,
  modelos: [],
  markUpPct: 0.2,
  parametros: {
    regimeTributario: 'Presumido',
    icmsImportacaoPct: 0.18, ipiImportacaoPct: 0, pisImportacaoPct: 0, cofinsImportacaoPct: 0, iiImportacaoPct: 0,
    icmsVendaPct: 0, ipiVendaPct: 0, pisVendaPct: 0, cofinsVendaPct: 0, irpjVendaPct: 0, csllVendaPct: 0, irpjAdicionalPct: 0,
    impostosPagarServicosPct: 0, comissaoConsultoriaPct: 0, comissaoVendedorPct: 0, comissaoIndicacaoPct: 0,
  },
};

test('calcular — VMLE em R$ é VMLE(USD) × câmbio', () => {
  const out = E.calcular(inputsBase);
  closeTo(out.importacao.vmleRs, 5000, 0.01, 'vmleRs');
});

test('calcular — crédito de ICMS (regime Presumido) cancela o próprio ICMS pago na importação', () => {
  const out = E.calcular(inputsBase);
  // Base Única, ICMS "por dentro": bcICMS = 5000 / (1 - 0.18)
  closeTo(out.importacao.icms, 5000 / (1 - 0.18) * 0.18, 0.01, 'icms');
  closeTo(out.importacao.custoTotalMercadorias, 5000, 0.01, 'custoTotalMercadorias — crédito de ICMS cancela o próprio ICMS');
});

test('calcular — preço de venda reflete custo + markup (sem impostos de venda)', () => {
  const out = E.calcular(inputsBase);
  // precoVendaPct = 1 - markUpPct = 0.8 -> precoVenda = custoTotalMercadorias / 0.8
  closeTo(out.precificacao.precoVendaProposta, 5000 / 0.8, 0.01, 'precoVendaProposta');
});

test('calcular — lucro final positivo quando markup cobre os custos', () => {
  const out = E.calcular(inputsBase);
  assert.ok(out.precificacao.lucroFinal > 0, 'lucroFinal deveria ser positivo com markup de 20%');
  assert.ok(out.precificacao.margemFinalPct > 0 && out.precificacao.margemFinalPct < 1, 'margem deveria estar entre 0 e 100%');
});

test('calcular — regressão: subir o markup aumenta o preço de venda e a margem final', () => {
  const baixo = E.calcular({ ...inputsBase, markUpPct: 0.1 });
  const alto = E.calcular({ ...inputsBase, markUpPct: 0.3 });
  assert.ok(alto.precificacao.precoVendaProposta > baixo.precificacao.precoVendaProposta, 'markup maior deveria gerar preço de venda maior');
  assert.ok(alto.precificacao.margemFinalPct > baixo.precificacao.margemFinalPct, 'markup maior deveria gerar margem final maior');
});

test('calcular — comissão de consultoria/vendedor/indicação saem do lucro, não do preço de venda', () => {
  const semComissao = E.calcular(inputsBase);
  const comComissao = E.calcular({
    ...inputsBase,
    parametros: { ...inputsBase.parametros, comissaoConsultoriaPct: 0.05, comissaoVendedorPct: 0.03, comissaoIndicacaoPct: 0.02 },
  });
  // precoVendaProposta não depende das comissões nas fórmulas do motor
  closeTo(comComissao.precificacao.precoVendaProposta, semComissao.precificacao.precoVendaProposta, 0.01, 'precoVendaProposta não muda com comissão');
  assert.ok(comComissao.precificacao.lucroFinal < semComissao.precificacao.lucroFinal, 'lucro final deveria cair quando há comissão a pagar');
});

test('calcular — regime Simples não aproveita crédito de ICMS, custo da mercadoria fica maior', () => {
  const presumido = E.calcular(inputsBase);
  const simples = E.calcular({ ...inputsBase, parametros: { ...inputsBase.parametros, regimeTributario: 'Simples' } });
  assert.ok(simples.importacao.custoTotalMercadorias > presumido.importacao.custoTotalMercadorias, 'sem crédito de ICMS, o custo total da mercadoria deveria ser maior no Simples');
});

test('calcular — containers somam no mesmo bucket que Instalação e Montagem (reduz lucro, não muda preço de venda)', () => {
  const semContainers = E.calcular(inputsBase);
  const comContainers = E.calcular({
    ...inputsBase,
    containers: [{ tipo_tamanho: "40'HC", quantidade: 1, preco_rs: 500 }, { tipo_tamanho: "20'DV", quantidade: 1, preco_rs: 300 }],
  });
  closeTo(comContainers.importacao.containersRs, 800, 0.01, 'containersRs deveria ser 1×500 + 1×300');
  closeTo(comContainers.importacao.despesasExtrasTotal - semContainers.importacao.despesasExtrasTotal, 800, 0.01, 'containers deveriam entrar no total de despesas extras/operacionais');
  // 01/10/2026: container entra na base do AFRMM (8% sobre container + capatazia) — única parte
  // que chega ao custo da mercadoria; o valor do container em si continua despesa operacional.
  closeTo(comContainers.importacao.afrmm - semContainers.importacao.afrmm, 64, 0.01, 'AFRMM deveria somar 8% × (500 + 300)');
  assert.ok(comContainers.precificacao.precoVendaProposta > semContainers.precificacao.precoVendaProposta, 'só o AFRMM do container sobe o preço de venda');
  // No V1 o preço sobe um pouco (AFRMM), compensando parte dos 800 de container no lucro.
  const quedaLucro = semContainers.precificacao.lucroFinal - comContainers.precificacao.lucroFinal;
  assert.ok(quedaLucro > 0 && quedaLucro < 800, `lucro final deveria cair, mas menos que os 800 dos containers (o preço sobe pelo AFRMM): caiu ${quedaLucro}`);
});

test('calcular — capatazia soma como despesa operacional e entra na base do AFRMM', () => {
  const sem = E.calcular(inputsBase);
  const com = E.calcular({ ...inputsBase, containers: [{ tipo_tamanho: "40'HC", quantidade: 1, preco_rs: 1000, capatazia_rs: 250 }] });
  closeTo(com.importacao.capataziaRs, 250, 0.01, 'capataziaRs deveria ser 1×250');
  closeTo(com.importacao.despesasExtrasTotal - sem.importacao.despesasExtrasTotal, 1250, 0.01, 'container + capatazia entram nas despesas operacionais');
  closeTo(com.importacao.afrmm - sem.importacao.afrmm, 100, 0.01, 'AFRMM = 8% × (1000 + 250)');
});

test('calcular — containerRateioDivisor divide container e capatazia (card 120d compartilhado)', () => {
  const containers = [{ tipo_tamanho: "40'HC", quantidade: 1, preco_rs: 1000, capatazia_rs: 200 }];
  const inteiro = E.calcular({ ...inputsBase, containers });
  const metade = E.calcular({ ...inputsBase, containers, containerRateioDivisor: 2 });
  closeTo(metade.importacao.containersRs, inteiro.importacao.containersRs / 2, 0.01, 'container dividido por 2');
  closeTo(metade.importacao.capataziaRs, inteiro.importacao.capataziaRs / 2, 0.01, 'capatazia dividida por 2');
  closeTo(metade.importacao.afrmm - E.calcular(inputsBase).importacao.afrmm, 48, 0.01, 'AFRMM acompanha o valor dividido: 8% × (500 + 100)');
  const invalido = E.calcular({ ...inputsBase, containers, containerRateioDivisor: 0 });
  closeTo(invalido.importacao.containersRs, 1000, 0.01, 'divisor inválido (0) vale como 1');
});

test('calcular — itens avulsos de "Despesas Extras" somam no mesmo bucket que Instalação e Montagem/Containers', () => {
  const sem = E.calcular(inputsBase);
  const com = E.calcular({
    ...inputsBase,
    itensDespesasExtras: [{ descricao: 'Taxa bancária', valor: 120 }, { descricao: 'Seguro adicional', valor: 80 }],
  });
  closeTo(com.importacao.itensDespesasExtrasRs, 200, 0.01, 'itensDespesasExtrasRs deveria ser 120 + 80');
  closeTo(com.importacao.despesasExtrasTotal - sem.importacao.despesasExtrasTotal, 200, 0.01, 'itens avulsos deveriam entrar no total de despesas extras/operacionais');
  closeTo(sem.precificacao.lucroFinal - com.precificacao.lucroFinal, 200, 0.01, 'lucro final deveria cair exatamente o valor dos itens avulsos');
});

/* ============================================================
   V2 — bug replicado + correção (issue "Precificação real")
   ============================================================ */

test('BUG V1 — markup positivo pode conviver com margem/lucro negativo quando a instalação é cara', () => {
  // custoTotalMercadorias = 5000; markup 20% -> precoVenda = 6250, e o
  // crédito de ICMS da compra (~1097,56) ainda soma ao lucro (S46). Uma
  // instalação de 5000 (bem maior que 6250-5000+1097,56 = 2342,56) já
  // vira lucro negativo: o V1 subtrai a instalação do lucro DEPOIS de
  // formado o preço, sem ela ter entrado na base.
  const out = E.calcular({
    ...inputsBase,
    itensInstalacaoMontagem: [{ descricao: 'Instalação', valor: 5000 }],
  });
  closeTo(out.precificacao.precoVendaProposta, 6250, 0.01, 'precoVendaProposta não deveria mudar com a instalação (é o bug)');
  assert.ok(out.precificacao.lucroFinal < 0, 'BUG: lucro final negativo mesmo com markup de 20% positivo');
  assert.ok(out.precificacao.margemFinalPct < 0, 'BUG: margem final negativa mesmo com markup de 20% positivo');
});

test('V2 margem_sobre_venda — mesmo cenário do bug agora forma preço cobrindo a instalação, margem bate com a desejada', () => {
  const out = E.calcularV2({
    ...inputsBase,
    itensInstalacaoMontagem: [{ descricao: 'Instalação', valor: 2000 }],
    modoFormacaoPreco: 'margem_sobre_venda',
    margemDesejadaPct: 0.2,
  });
  // 5000 (mercadoria) + 2000 (instalação) + 5 (ad-valorem = VMLD*0,1%)
  closeTo(out.custoEconomicoCompleto, 7005, 0.01, 'custoEconomicoCompleto = 5000 (mercadoria) + 2000 (instalação) + 5 (ad-valorem)');
  // precoVenda = 7005 / (1 - 0.2) = 8756.25
  closeTo(out.precificacao.precoVendaProposta, 8756.25, 0.01, 'preço de venda deveria cobrir custo completo + margem desejada');
  closeTo(out.precificacao.margemEfetivaPct, 0.2, 0.001, 'margem efetiva deveria bater com a margem desejada (sem impostos/comissões no cenário)');
  assert.ok(out.precificacao.lucroFinal > 0, 'lucro final deveria ser positivo — instalação já está na base do preço');
});

test('V2 markup_sobre_custo — preço cobre custo completo × (1+markup), diferente do modo margem', () => {
  const inputsComInstalacao = { ...inputsBase, itensInstalacaoMontagem: [{ descricao: 'Instalação', valor: 2000 }] };
  const markup = E.calcularV2({ ...inputsComInstalacao, modoFormacaoPreco: 'markup_sobre_custo', markUpPct: 0.2 });
  const margem = E.calcularV2({ ...inputsComInstalacao, modoFormacaoPreco: 'margem_sobre_venda', margemDesejadaPct: 0.2 });
  // custoEconomicoCompleto = 7005 (5000 mercadoria + 2000 instalação + 5 ad-valorem)
  // markup: 7005 * 1.2 = 8406 | margem: 7005 / 0.8 = 8756.25 — resultados diferentes por desenho
  closeTo(markup.precificacao.precoVendaProposta, 8406, 0.01, 'modo markup: custo completo * (1+markup)');
  assert.notStrictEqual(markup.precificacao.precoVendaProposta, margem.precificacao.precoVendaProposta, 'markup e margem devem produzir preços diferentes pro mesmo percentual');
});

test('V2 — divisor inválido (margem >= 100%) não gera preço, sinaliza divisorValido=false', () => {
  const out = E.calcularV2({ ...inputsBase, modoFormacaoPreco: 'margem_sobre_venda', margemDesejadaPct: 1 });
  assert.equal(out.divisorValido, false, 'margem desejada de 100% deveria invalidar o divisor');
  assert.equal(out.precificacao.precoVendaProposta, 0, 'sem divisor válido, não deveria devolver preço calculado');
});

test('V2 — custo econômico completo soma containers e itens avulsos, não só instalação', () => {
  const out = E.calcularV2({
    ...inputsBase,
    itensInstalacaoMontagem: [{ descricao: 'Instalação', valor: 1000 }],
    containers: [{ tipo_tamanho: "40'HC", quantidade: 1, preco_rs: 500 }],
    itensDespesasExtras: [{ descricao: 'Taxa', valor: 300 }],
    modoFormacaoPreco: 'margem_sobre_venda', margemDesejadaPct: 0.2,
  });
  // 5000 (mercadoria) + 1000 (instalação) + 500 (containers) + 300 (itens avulsos) + 5 (ad-valorem)
  // + 40 (AFRMM = 8% × 500 de container, desde 01/10/2026)
  closeTo(out.custoEconomicoCompleto, 6845, 0.01, 'custoEconomicoCompleto = 5000 + 1000 + 500 + 300 + 5 (ad-valorem) + 40 (AFRMM do container)');
});

test('V2 — contingência e outros custos não recuperáveis entram na base do preço', () => {
  const out = E.calcularV2({
    ...inputsBase,
    contingenciaValor: 500,
    outrosCustosNaoRecuperaveisRs: 250,
    modoFormacaoPreco: 'margem_sobre_venda', margemDesejadaPct: 0.2,
  });
  // 5000 (mercadoria) + 5 (ad-valorem) + 500 (contingência) + 250 (outros custos)
  closeTo(out.custoEconomicoCompleto, 5755, 0.01, 'custoEconomicoCompleto = 5000 + 5 (ad-valorem) + 500 + 250');
});

test('V2 — comissões e impostos de venda entram no divisor (percentuaisSobreVenda), não são contados 2x', () => {
  const out = E.calcularV2({
    ...inputsBase,
    parametros: { ...inputsBase.parametros, icmsVendaPct: 0.1, comissaoVendedorPct: 0.05 },
    modoFormacaoPreco: 'margem_sobre_venda', margemDesejadaPct: 0.2,
  });
  closeTo(out.precificacao.percentuaisSobreVenda, 0.15, 0.001, 'percentuaisSobreVenda = icmsVenda(10%) + comissaoVendedor(5%)');
  // custoEconomicoCompleto = 5000 + 5 (ad-valorem) = 5005; divisor = 1 - 0.2 - 0.15 = 0.65 -> preco = 5005/0.65
  closeTo(out.precificacao.precoVendaProposta, 5005 / 0.65, 0.01, 'preço deveria usar o divisor completo (margem + percentuais de venda)');
});

test('calcular — rateio por modelo soma 100% do preço de venda proposto', () => {
  const out = E.calcular({
    ...inputsBase,
    modelos: [
      { unidadeId: 'E1', identificador: 'E1', modelo: 'A', quantidade: 1, valorUnitarioUsd: 600 },
      { unidadeId: 'E2', identificador: 'E2', modelo: 'B', quantidade: 1, valorUnitarioUsd: 400 },
    ],
  });
  const somaValorTotalRs = out.modelos.reduce((s, m) => s + m.valorTotalRs, 0);
  closeTo(somaValorTotalRs, out.precificacao.precoVendaProposta, 0.01, 'soma do rateio deveria bater com o preço de venda total');
  closeTo(out.modelos[0].percentual, 0.6, 0.001, 'E1 é 60% do valor USD total (600/1000)');
});

test('calcular — GRI soma como despesa operacional, entra na base do AFRMM e acompanha o rateio', () => {
  const sem = E.calcular(inputsBase);
  const containers = [{ tipo_tamanho: "40'HC", quantidade: 1, preco_rs: 1000, capatazia_rs: 250, gri_rs: 150 }];
  const com = E.calcular({ ...inputsBase, containers });
  closeTo(com.importacao.griRs, 150, 0.01, 'griRs deveria ser 1×150');
  closeTo(com.importacao.despesasExtrasTotal - sem.importacao.despesasExtrasTotal, 1400, 0.01, 'container + capatazia + GRI entram nas despesas operacionais');
  closeTo(com.importacao.afrmm - sem.importacao.afrmm, 112, 0.01, 'AFRMM = 8% × (1000 + 250 + 150)');
  const metade = E.calcular({ ...inputsBase, containers, containerRateioDivisor: 2 });
  closeTo(metade.importacao.griRs, 75, 0.01, 'GRI dividida pelo rateio (card 120d compartilhado)');
});

test('ratearPorModelo — equipamento mais caro no fornecedor sai com preço de venda maior; soma fecha no total', () => {
  const modelos = [
    { unidadeId: 'a', quantidade: 1, valorUnitarioUsd: 16830 },
    { unidadeId: 'b', quantidade: 1, valorUnitarioUsd: 16830 },
    { unidadeId: 'c', quantidade: 1, valorUnitarioUsd: 17670 },
  ];
  const r = E.ratearPorModelo(modelos, 652551.14);
  assert.ok(r[2].valorUnitarioRs > r[0].valorUnitarioRs, 'o 3º é mais caro');
  assert.equal(r[0].valorUnitarioRs, r[1].valorUnitarioRs);
  closeTo(r.reduce((s, m) => s + m.valorUnitarioRs * m.quantidade, 0), 652551.14, 0.01, 'soma = total');
});

test('ratearPorModelo — quantidade > 1 devolve valor POR equipamento; sem custo USD divide por quantidade', () => {
  const r = E.ratearPorModelo([{ quantidade: 2, valorUnitarioUsd: 100 }, { quantidade: 1, valorUnitarioUsd: 200 }], 1000);
  closeTo(r[0].valorUnitarioRs, 250, 0.001, 'cada um dos 2');
  closeTo(r[1].valorUnitarioRs, 500, 0.001, 'o único');
  const igual = E.ratearPorModelo([{ quantidade: 1 }, { quantidade: 1 }], 1000);
  closeTo(igual[0].valorUnitarioRs, 500, 0.001, 'sem USD: igual');
  assert.deepEqual(E.ratearPorModelo(undefined, 100), []);
});

test('calcularV2 — devolve modelos rateados sobre o preço do próprio V2', () => {
  const out = E.calcularV2({
    parametros: {}, vmleUsd: 1000, txCambial: 5, quantidadeEquipamentos: 2,
    modoFormacaoPreco: 'markup_sobre_custo', markUpPct: 0.3,
    modelos: [{ quantidade: 1, valorUnitarioUsd: 400 }, { quantidade: 1, valorUnitarioUsd: 600 }],
  });
  closeTo(out.modelos.reduce((s, m) => s + m.valorTotalRs, 0), out.precificacao.precoVendaProposta, 0.01, 'soma = preço V2');
});

/* ============================================================
   Método da planilha — GOLDEN da cotação Nº 963 (10/10/2026)
   Insumos e resultados copiados da planilha do Financeiro
   "JA - COTAÇÃO N° 963 - 27 EL" (aba FIN - ELEVADOR, valores calculados
   pelo Excel). Se este teste quebrar, o motor deixou de reproduzir a planilha.
   ============================================================ */
const GOLDEN_963 = {
  vmleUsd: 351100, seguroUsd: 0, freteSeguroCapataziaUsd: 96589.79, siscomexRs: 214.5, txCambial: 5.5, outrasDespesasImportacaoRs: 0,
  despachanteDesembaracoRs: 2702.7, demurrageRs: 0, freteInternoRs: 279400, armazenagemRs: 15910.8,
  itensInstalacaoMontagem: [{ descricao: 'Instalação e montagem', valor: 669831 }],
  containers: [], containerRateioDivisor: 1, itensDespesasExtras: [],
  quantidadeEquipamentos: 27, percentualServicos: 0, difalCustoRs: 1433824.4, modelos: [],
  markUpPct: 0.53, comissaoConsultoriaPct: 0, comissaoVendedorPct: 0.01, comissaoIndicacaoPct: 0.01,
  modoFormacaoPreco: 'planilha',
  parametros: {
    regimeTributario: 'Presumido', icmsImportacaoPct: 0.12, ipiImportacaoPct: 0, pisImportacaoPct: 0.021, cofinsImportacaoPct: 0.1025, iiImportacaoPct: 0.2,
    icmsVendaPct: 0.04, ipiVendaPct: 0, pisVendaPct: 0.0065, cofinsVendaPct: 0.03, irpjVendaPct: 0.0132, csllVendaPct: 0.01188, irpjAdicionalPct: 0, impostosPagarServicosPct: 0.16,
  },
};

test('Método da planilha — golden 963: reproduz o Excel (preço, impostos, comissões, lucro, por equipamento)', () => {
  const r = E.calcularV2(GOLDEN_963); // modo 'planilha' desvia para calcularPlanilha
  assert.equal(r.modoFormacaoPreco, 'planilha');
  closeTo(r.importacao.afrmm, 42499.51, 0.01, 'AFRMM (D11)');
  closeTo(r.importacao.vmldRs, 2462293.85, 0.02, 'VMLD (S23)');
  closeTo(r.importacao.totalNotaFiscal, 3751772.63, 0.02, 'Total da nota (U31)');
  closeTo(r.importacao.despesasExtrasTotal, 970306.79, 0.01, 'Despesas extras (K12)');
  closeTo(r.importacao.custoTotalMercadorias, 3301559.91, 0.02, 'Custo p/ precificação (U35)');
  closeTo(r.precificacao.precoVendaProposta, 8961402.51, 0.02, 'Preço de venda (S66)');
  closeTo(r.precificacao.precoVendaPorEquipamento, 331903.80, 0.01, 'Preço por equipamento (U70)');
  closeTo(r.precificacao.impostosPagarProdutoRs, 447002.90, 0.02, 'Impostos a pagar produto (S49, sinal positivo = custo)');
  /* 13/11/2026 — comissão sobre o valor LÍQUIDO de impostos (decisão do Gelson; a planilha calcula sobre o bruto: U60 = 179.228,05,
     S72 = 2.629.480,45). Tudo acima continua igual ao Excel; só comissões e lucro mudam, e o lucro muda exatamente pela diferença. */
  const pv = r.precificacao;
  closeTo(pv.baseComissaoRs, pv.precoVendaProposta - pv.impostosVendaProdutoBrutosRs, 0.005, 'base da comissão = preço − impostos de produto brutos');
  closeTo(pv.totalComissaoRs, pv.baseComissaoRs * 0.02, 0.005, 'comissões = 2% (vendedor + indicação) da base líquida');
  assert.ok(pv.totalComissaoRs < 179228.05, 'comissão sobre o líquido é menor que a do Excel (bruto)');
  closeTo(pv.lucroFinal, 2629480.45 + (179228.05 - pv.totalComissaoRs), 0.02, 'Lucro = lucro do Excel + (comissão do Excel − comissão sobre o líquido)');
});

test('Método da planilha — o mark-up é margem sobre o PREÇO (divisor), e preço-alvo por equipamento fecha ao contrário', () => {
  // quero R$ 300 mil por equipamento (27 un.) => markup necessário ≈ 49,08%
  const alvoTotal = 300000 * 27;
  const base = E.calcularV2(GOLDEN_963);
  const custoU35 = base.importacao.custoTotalMercadorias;
  const markNecessario = 1 - base.precificacao.impostosPagarProdutoPct - custoU35 / alvoTotal;
  closeTo(markNecessario, 0.4908, 0.0001, 'markup necessário');
  const r = E.calcularV2({ ...GOLDEN_963, markUpPct: markNecessario });
  closeTo(r.precificacao.precoVendaPorEquipamento, 300000, 0.01, 'preço por equipamento atingido');
});

test('Método da planilha — containers do cadastro (R$) viram US$ no frete e entram na base de impostos', () => {
  const sem = E.calcularV2({ ...GOLDEN_963, freteSeguroCapataziaUsd: 0 });
  const com = E.calcularV2({ ...GOLDEN_963, freteSeguroCapataziaUsd: 0, containers: [{ tipo_tamanho: "40'HC", quantidade: 2, preco_rs: 35000, capatazia_rs: 1500, gri_rs: 500 }] });
  closeTo(com.planilha.containersRs, 2 * 37000, 0.001, 'containers em R$');
  closeTo(com.planilha.containersUsd, 74000 / 5.5, 0.001, 'containers em US$');
  assert.ok(com.importacao.vmldRs > sem.importacao.vmldRs, 'o frete dos containers aumenta a base (VMLD) — como na planilha');
  assert.ok(com.importacao.ii > sem.importacao.ii, 'e paga II sobre ele');
  assert.ok(com.importacao.afrmm > sem.importacao.afrmm, 'e entra no AFRMM');
});

test('Método da planilha — taxa de porto (06/11/2026): entra no CIF como a capatazia; taxa vazia não muda o preço', () => {
  const base = { ...GOLDEN_963, freteSeguroCapataziaUsd: 0 };
  const ct = { tipo_tamanho: "40'HC", quantidade: 2, preco_rs: 35000, capatazia_rs: 1500, gri_rs: 500 };
  const semTaxa = E.calcularV2({ ...base, containers: [ct] });
  const taxaVazia = E.calcularV2({ ...base, containers: [{ ...ct, taxa_porto_rs: null }] });
  closeTo(taxaVazia.precificacao.precoVendaProposta, semTaxa.precificacao.precoVendaProposta, 1e-9, 'taxa vazia não muda nada');
  closeTo(taxaVazia.planilha.containersRs, semTaxa.planilha.containersRs, 1e-9, 'nem o total dos containers');

  const comTaxa = E.calcularV2({ ...base, containers: [{ ...ct, taxa_porto_rs: 800 }] });
  closeTo(comTaxa.planilha.containersRs, 2 * 37800, 0.001, 'containers em R$ passam a incluir 2 × 800 de taxa de porto');
  closeTo(comTaxa.planilha.taxaPortoRs, 1600, 0.001, 'taxa de porto isolada para exibição');
  closeTo(comTaxa.planilha.containersUsd, 75600 / 5.5, 0.001, 'em US$, no frete');
  assert.ok(comTaxa.importacao.vmldRs > semTaxa.importacao.vmldRs, 'a taxa aumenta a base (VMLD) — como a capatazia');
  assert.ok(comTaxa.importacao.ii > semTaxa.importacao.ii, 'paga II');
  closeTo(comTaxa.importacao.afrmm - semTaxa.importacao.afrmm, 0.08 * 1600, 0.01, 'e entra no AFRMM (8%)');
  assert.ok(comTaxa.precificacao.precoVendaProposta > semTaxa.precificacao.precoVendaProposta, 'e encarece o preço de venda');

  // container compartilhado (card 120d com 1 equipamento): a taxa acompanha o rateio, como container/capatazia/GRI
  const metade = E.calcularV2({ ...base, containers: [{ ...ct, taxa_porto_rs: 800 }], containerRateioDivisor: 2 });
  closeTo(metade.planilha.taxaPortoRs, 800, 0.001, 'taxa dividida pelo rateio');
});

test('calcular — taxa de porto soma como despesa operacional, entra na base do AFRMM e acompanha o rateio', () => {
  const sem = E.calcular(inputsBase);
  const containers = [{ tipo_tamanho: "40'HC", quantidade: 2, preco_rs: 1000, capatazia_rs: 250, gri_rs: 150, taxa_porto_rs: 300 }];
  const com = E.calcular({ ...inputsBase, containers });
  closeTo(com.importacao.taxaPortoRs, 600, 0.01, 'taxaPortoRs deveria ser 2×300');
  closeTo(com.importacao.despesasExtrasTotal - sem.importacao.despesasExtrasTotal, 2 * (1000 + 250 + 150 + 300), 0.01, 'container + capatazia + GRI + taxa entram nas despesas operacionais');
  closeTo(com.importacao.afrmm - sem.importacao.afrmm, 0.08 * 2 * 1700, 0.01, 'AFRMM = 8% × (1000 + 250 + 150 + 300) × 2');
  const metade = E.calcular({ ...inputsBase, containers, containerRateioDivisor: 2 });
  closeTo(metade.importacao.taxaPortoRs, 300, 0.01, 'taxa dividida pelo rateio');
  const semTaxa = E.calcular({ ...inputsBase, containers: [{ ...containers[0], taxa_porto_rs: undefined }] });
  closeTo(semTaxa.importacao.taxaPortoRs, 0, 1e-9, 'taxa ausente conta zero');
});

test('Modos antigos (markup_sobre_custo / margem_sobre_venda) continuam intactos', () => {
  const m = E.calcularV2({ ...GOLDEN_963, modoFormacaoPreco: 'markup_sobre_custo', markUpPct: 0.4 });
  assert.equal(m.versaoMotor, '2.0.0');
  assert.equal(m.modoFormacaoPreco, 'markup_sobre_custo');
});

test('alavancaParaPreco — "VLR Sugerido CEO": a alavanca devolvida fecha EXATAMENTE no preço-alvo, nos 3 modos', () => {
  const alvo = 8100000; // 27 equipamentos × R$ 300.000
  // planilha
  const pl = E.calcularV2(GOLDEN_963);
  const a1 = E.alavancaParaPreco(pl, alvo);
  assert.equal(a1.campo, 'mark_up_pct'); assert.ok(a1.valido);
  closeTo(E.calcularV2({ ...GOLDEN_963, markUpPct: a1.valor }).precificacao.precoVendaProposta, alvo, 0.01, 'planilha');
  // markup sobre o custo (V2)
  const base2 = { ...GOLDEN_963, modoFormacaoPreco: 'markup_sobre_custo', markUpPct: 0.9, containers: [{ tipo_tamanho: "40'HC", quantidade: 11, preco_rs: 36450.4, capatazia_rs: 1827.77, gri_rs: 5222.2 }], freteSeguroCapataziaUsd: 0 };
  const a2 = E.alavancaParaPreco(E.calcularV2(base2), alvo);
  assert.equal(a2.campo, 'mark_up_pct'); assert.ok(a2.valido);
  closeTo(E.calcularV2({ ...base2, markUpPct: a2.valor }).precificacao.precoVendaProposta, alvo, 0.01, 'markup sobre custo');
  // margem sobre a venda (V2)
  const base3 = { ...base2, modoFormacaoPreco: 'margem_sobre_venda', margemDesejadaPct: 0.2 };
  const a3 = E.alavancaParaPreco(E.calcularV2(base3), alvo);
  assert.equal(a3.campo, 'margem_desejada_pct'); assert.ok(a3.valido);
  closeTo(E.calcularV2({ ...base3, margemDesejadaPct: a3.valor }).precificacao.precoVendaProposta, alvo, 0.01, 'margem sobre venda');
});

test('alavancaParaPreco — preço-alvo abaixo do custo é inválido (ex.: R$ 35 mil por equipamento na 963)', () => {
  const a = E.alavancaParaPreco(E.calcularV2(GOLDEN_963), 35000 * 27);
  assert.equal(a.valido, false);
  assert.equal(E.alavancaParaPreco(E.calcularV2(GOLDEN_963), 0), null);
});

test('ratearLucroPorEquipamento — a soma fecha no lucro total e a mão de obra de cada equipamento pesa só nele', () => {
  const linhas = [{ preco: 250000, mo: 15000 }, { preco: 300000, mo: 30000 }, { preco: 450000, mo: 15000 }];
  const lucros = E.ratearLucroPorEquipamento({ lucroTotal: 400000, precoTotal: 1000000, linhas });
  closeTo(lucros.reduce((s, v) => s + v, 0), 400000, 0.001, 'soma = lucro total');
  // mesmo preço-base (rateio), mas quem tem mais mão de obra deixa menos líquido: 2º (30k) × 1º (15k)
  const lucrosMesmoPreco = E.ratearLucroPorEquipamento({ lucroTotal: 400000, precoTotal: 600000, linhas: [{ preco: 300000, mo: 15000 }, { preco: 300000, mo: 45000 }] });
  closeTo(lucrosMesmoPreco[0] - lucrosMesmoPreco[1], 30000, 0.001, 'diferença = diferença de mão de obra');
  // exemplo à mão: (400.000 + 60.000) × 25% − 15.000 = 100.000
  closeTo(lucros[0], 100000, 0.001, 'equipamento 1');
});

test('ratearLucroPorEquipamento — golden 963 (V2 oficial): soma dos 27 líquidos = lucro total', () => {
  const r = E.calcularV2({ ...GOLDEN_963, modelos: [{ unidadeId: 'a', quantidade: 27, valorUnitarioUsd: 13000 }] });
  const linhas = Array.from({ length: 27 }, (_, i) => ({ preco: r.precificacao.precoVendaProposta / 27, mo: 20000 + i * 500 }));
  const lucros = E.ratearLucroPorEquipamento({ lucroTotal: r.precificacao.lucroFinal, precoTotal: r.precificacao.precoVendaProposta, linhas });
  closeTo(lucros.reduce((s, v) => s + v, 0), r.precificacao.lucroFinal, 0.01, 'soma');
});

/* 12/11/2026 — campo "Lucro líquido desejado (CEO)": margemMarginal = quanto de cada R$ de preço vira lucro.
   Caso 1048: com serviços (30%) e DIFAL proporcional ao preço do produto, a conta antiga (1 − impostos − comissões)
   prometia R$ 80.000 e o motor entregava R$ 70.834. */
function rodarComDifalProporcional(base, mk, aliqDifalSobreProduto) {
  let difal = 0; let r;
  for (let i = 0; i < 60; i++) {
    r = E.calcularV2({ ...base, markUpPct: mk, difalCustoRs: difal });
    const novo = r.precificacao.precoVendaProduto * aliqDifalSobreProduto;
    if (Math.abs(novo - difal) < 0.001) break;
    difal = novo;
  }
  return r.precificacao;
}
const CASO_1048 = {
  vmleUsd: 32690, seguroUsd: 98.07, freteSeguroCapataziaUsd: 0, siscomexRs: 214.5, txCambial: 5.67, outrasDespesasImportacaoRs: 0,
  despachanteDesembaracoRs: 954.95, demurrageRs: 0, freteInternoRs: 42450, armazenagemRs: 1988.85,
  itensInstalacaoMontagem: [{ descricao: 'Instalação e montagem', valor: 72205 }],
  containers: [{ quantidade: 1, preco_rs: 19295.5, capatazia_rs: 1755.78, gri_rs: 0, taxa_porto_rs: 0 }], containerRateioDivisor: 2, itensDespesasExtras: [],
  quantidadeEquipamentos: 1, percentualServicos: 0.3, modelos: [{ unidadeId: 'U', quantidade: 1, valorUnitarioUsd: 32690 }],
  comissaoConsultoriaPct: 0, comissaoVendedorPct: 0.01, comissaoIndicacaoPct: 0.01, modoFormacaoPreco: 'planilha',
  parametros: GOLDEN_963.parametros,
};

test('margemMarginal — prevê exatamente o lucro de um novo preço (serviços + DIFAL proporcional ao preço)', () => {
  const A = 0.2075471698; // DIFAL BA sobre o preço do produto (base dupla composta)
  const p0 = rodarComDifalProporcional(CASO_1048, 0.38, A);
  const m = E.margemMarginal(p0);
  assert.ok(m > 0.70 && m < 0.73, `m deveria ficar perto de 71,7% e veio ${m}`);
  // a conta antiga (88%) erra: confirma que é bem diferente
  assert.ok(Math.abs(m - (1 - p0.impostosPagarProdutoPct - 0.02)) > 0.1);
  const lucroAlvo = 80000;
  const novoPreco = p0.precoVendaProposta + (lucroAlvo - p0.lucroFinal) / m;
  // mark-up que fecha nesse preço (conta inversa do próprio motor) e lucro REAL do motor nele
  let lo = 0.1, hi = 0.7;
  for (let i = 0; i < 80; i++) { const k = (lo + hi) / 2; if (rodarComDifalProporcional(CASO_1048, k, A).precoVendaProposta < novoPreco) lo = k; else hi = k; }
  const real = rodarComDifalProporcional(CASO_1048, lo, A);
  closeTo(real.precoVendaProposta, novoPreco, 0.05, 'preço');
  closeTo(real.lucroFinal, lucroAlvo, 0.5, 'o lucro real do motor é o desejado');
});

test('margemMarginal — sem campos detalhados cai na conta simples; sem preço devolve 0', () => {
  closeTo(E.margemMarginal({ precoVendaProposta: 1000, impostosPagarProdutoPct: 0.1, comissaoVendedorRs: 20 }), 0.88, 1e-9, 'fallback');
  assert.equal(E.margemMarginal({ precoVendaProposta: 0 }), 0);
  assert.equal(E.margemMarginal(null), 0);
});

/* 13/11/2026 — golden 1048 (planilha "JA - COTAÇÃO N° 1048 - 1 EL - CONDOMINIO SALVADOR PRIME", aba FIN - ELEV 12.11.2026): o 1º
   caso golden COM SERVIÇOS (30%). Decisão do Gelson: o divisor é o da planilha (impostos de produto + mark-up sobre 100% do preço;
   o imposto de serviços só entra na apuração do lucro). Valores lidos do xlsx (células S66, U35, K12, S49, S50, U60, S72).
   A planilha tem 2 equipamentos (a cotação do fornecedor veio com 2; o formulário do vendedor tinha 1 — o certo é 1). */
const GOLDEN_1048_PLANILHA = {
  vmleUsd: 65380, seguroUsd: 0, freteSeguroCapataziaUsd: 3937.05, siscomexRs: 214.5, txCambial: 5.67, outrasDespesasImportacaoRs: 0,
  despachanteDesembaracoRs: 954.95, demurrageRs: 0, freteInternoRs: 42450, armazenagemRs: 1988.85,
  itensInstalacaoMontagem: [{ descricao: 'Instalação e montagem', valor: 138205 }],
  containers: [], containerRateioDivisor: 1, itensDespesasExtras: [],
  quantidadeEquipamentos: 2, percentualServicos: 0.3, difalCustoRs: 161886.79, modelos: [],
  markUpPct: 0.43, comissaoConsultoriaPct: 0, comissaoVendedorPct: 0.01, comissaoIndicacaoPct: 0.01,
  modoFormacaoPreco: 'planilha',
  parametros: GOLDEN_963.parametros,
};

test('Método da planilha — golden 1048 (com 30% de serviços): reproduz o Excel (divisor sem ponderar serviços)', () => {
  const r = E.calcularV2(GOLDEN_1048_PLANILHA);
  closeTo(r.importacao.vmldRs, 393027.67, 0.01, 'VMLD (S23)');
  closeTo(r.importacao.afrmm, 1785.85, 0.01, 'AFRMM (D11)');
  closeTo(r.importacao.custoTotalMercadorias, 522172.47, 0.01, 'Custo p/ precificação (U35)');
  closeTo(r.importacao.despesasExtrasTotal, 183991.83, 0.01, 'Despesas nacionais (K12/U32)');
  closeTo(r.precificacao.subTotalPct, 0.53158, 1e-9, 'Sub-total K64 = impostos de produto + mark-up');
  closeTo(r.precificacao.precoVendaPct, 0.46842, 1e-9, 'Divisor K66');
  closeTo(r.precificacao.precoVendaProposta, 1114752.73, 0.01, 'Preço de venda (S66)');
  closeTo(r.precificacao.precoVendaServicos, 334425.82, 0.01, 'Parcela de serviços (S68)');
  closeTo(r.precificacao.precoVendaProduto, 780326.91, 0.01, 'Parcela de produto (S67)');
  closeTo(r.precificacao.impostosPagarProdutoRs, 6920.99, 0.01, 'Impostos a pagar produto líquidos de crédito (S49, positivo = custo)');
  closeTo(r.precificacao.impostosPagarServicosRs, 53508.13, 0.01, 'Impostos sobre serviços (S50)');
  // Comissão sobre o LÍQUIDO (decisão do Gelson, 13/11/2026): a planilha dá U60 = 22.295,05 e lucro 163.977,46 (comissão sobre o bruto).
  const pv = r.precificacao;
  closeTo(pv.impostosVendaProdutoBrutosRs, 78126.33, 0.01, 'Impostos de produto brutos (S39:S45 sem o crédito)');
  closeTo(pv.baseComissaoRs, 1114752.73 - 78126.33, 0.02, 'Base da comissão = preço − impostos de produto (serviços não saem)');
  closeTo(pv.totalComissaoRs, 20732.53, 0.01, 'Total comissões (2% da base líquida)');
  closeTo(pv.lucroFinal, 163977.46 + (22295.05 - pv.totalComissaoRs), 0.01, 'Lucro = lucro do Excel + diferença da comissão');
  closeTo(pv.margemEfetivaPct, pv.lucroFinal / pv.precoVendaProposta, 1e-9, 'Margem = lucro ÷ preço');
});

test('alavancaParaPreco — com serviços, o inverso do preço devolve o mark-up digitado (mesmo divisor do motor)', () => {
  const r = E.calcularV2(GOLDEN_1048_PLANILHA);
  const al = E.alavancaParaPreco(r, r.precificacao.precoVendaProposta);
  closeTo(al.valor, 0.43, 1e-9, 'mark-up de volta');
});

test('calcular — valor total da nota = soma das parcelas arredondadas (preço + CBS + IBS), igual à Proposta', () => {
  const c2 = (v) => Math.round(v * 100) / 100;
  for (const cbs of [0.104, 0.112]) {
    const r = E.calcular({ ...PLANILHA_2027, parametros: { ...PLANILHA_2027.parametros, cbsPct: cbs } });
    const p = r.precificacao;
    assert.equal(p.valorTotalNotaRs.toFixed(2), (c2(p.precoVendaProposta) + c2(p.cbsVendaRs) + c2(p.ibsVendaRs)).toFixed(2));
  }
});

test('calcular — icmsSobreTotalNota:false reproduz o cálculo CBS/IBS salvo antes da regra (a Memória não diverge do cartão)', () => {
  const novo = E.calcular(PLANILHA_2027).precificacao;
  assert.equal(novo.icmsSobreTotalNota, true);
  const legado = E.calcular({ ...PLANILHA_2027, icmsSobreTotalNota: false }).precificacao;
  assert.equal(legado.icmsSobreTotalNota, false);
  closeTo(legado.cbsVendaRs, 136235.23, 0.01, 'CBS da planilha (base = preço − ICMS do preço)');
  closeTo(legado.ibsVendaRs, 1216.39, 0.01, 'IBS da planilha');
  closeTo(legado.valorTotalNotaRs, 1404520.39, 0.01, 'total da nota da planilha');
  closeTo(legado.precoVendaProposta, novo.precoVendaProposta, 0.001, 'o preço é o mesmo nos dois');
});

