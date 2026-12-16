'use strict';
/* Reforma tributária 2027 na Proposta (15/12/2026): a proposta mostra preço + CBS/IBS. A herança guarda só as alíquotas e a
   proporção de CBS/IBS sobre o preço; o total da nota é calculado sobre o total visível (acompanha desconto e preço novo). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global.window || {};
require('./proposta-heranca.js');
new Function('window', fs.readFileSync(path.join(__dirname, 'proposta-opcoes.js'), 'utf8'))(global.window);
new Function('window', fs.readFileSync(path.join(__dirname, 'proposta-aumento-calc.js'), 'utf8'))(global.window);
const Calc = window.PropostaAumento;
const { montarPrefill } = window.PropostaHeranca;
const O = window.PropostaOpcoes;

function fontes(resultadoV2, snapshot) {
  return {
    encontrado: true, numeroCotacao: 1100, formulario: {}, cliente: { razao_social: 'X' },
    unidades: [{ id: 'U1', identificador: 'VPEL-EL1100-1', quantidade: 1, paradas: 4, capacidade_kg: 630, modelo: 'GEP' }], cotacao: null,
    precificacao: { id: 'PZ1', mo_lookup: [{ unidadeId: 'U1', identificador: 'VPEL-EL1100-1', equipamentoIndice: 1 }], modelos: [],
      parametros_fiscais_snapshot: snapshot, resultado_v2: resultadoV2 },
  };
}
const precif = { precoVendaPorEquipamento: 1000000, precoVendaProposta: 1000000, cbsVendaRs: 104000, ibsVendaRs: 1000 };
const modelos = [{ unidadeId: 'U1', valorUnitarioRs: 1000000 }];

test('herança: com o modelo 2027 ativo a proposta guarda alíquotas e proporção de CBS/IBS sobre o preço', () => {
  const p = montarPrefill(fontes({ modelos, precificacao: precif, importacao: { reformaAtiva: true } }, { cbs_pct: 0.104, ibs_pct: 0.001 })).elevador;
  assert.equal(p.valores.reforma.cbsPct, 0.104);
  assert.equal(p.valores.reforma.ibsPct, 0.001);
  assert.equal(p.valores.reforma.cbsSobrePreco, 0.104);
  assert.equal(p.valores.reforma.ibsSobrePreco, 0.001);
});

test('herança: sem o modelo 2027 (cálculo antigo) a proposta não ganha CBS/IBS', () => {
  const p = montarPrefill(fontes({ modelos, precificacao: precif, importacao: { reformaAtiva: false } }, {})).elevador;
  assert.equal(p.valores.reforma, undefined);
});

test('totaisValores: preço + CBS + IBS = total da nota, e acompanha o total visível', () => {
  const d = { elevador: { valores: { quantidade: '1', valorUnit: '1000000,00', reforma: { cbsPct: 0.104, ibsPct: 0.001, cbsSobrePreco: 0.104, ibsSobrePreco: 0.001 } } } };
  const t = O.totaisValores(d);
  assert.equal(t.totalEq, 1000000);
  assert.equal(t.cbs, 104000);
  assert.equal(t.ibs, 1000);
  assert.equal(t.totalNota, 1105000);
  d.elevador.valores.valorUnit = '900000,00'; // com desconto a CBS/IBS acompanham
  assert.equal(O.totaisValores(d).totalNota, 994500);
});

test('totaisValores: proposta antiga (sem reforma) não muda nada', () => {
  const t = O.totaisValores({ elevador: { valores: { quantidade: '1', valorUnit: '500000,00' } } });
  assert.equal(t.reforma, null);
  assert.equal(t.totalNota, 500000);
  assert.equal(t.cbs, 0);
});

test('aplicarNovosValores: preço novo da Precificação leva as alíquotas novas (ou retira as antigas)', () => {
  const atual = { elevador: { valores: { quantidade: '1', valorUnit: '1000000,00', parcelas: [], reforma: { cbsPct: 0.112, ibsPct: 0.001, cbsSobrePreco: 0.112, ibsSobrePreco: 0.001 } } } };
  const novos = { quantidade: '1', valorUnit: '1100000,00', reforma: { cbsPct: 0.104, ibsPct: 0.001, cbsSobrePreco: 0.104, ibsSobrePreco: 0.001 } };
  const r = Calc.aplicarNovosValores(atual, novos, { opcoes: O });
  assert.equal(r.mudou, true);
  assert.equal(r.valores.reforma.cbsPct, 0.104);
  const semReforma = Calc.aplicarNovosValores(atual, { quantidade: '1', valorUnit: '1100000,00' }, { opcoes: O });
  assert.equal(semReforma.valores.reforma, null);
});

test('parcelas: com CBS/IBS somam o total da nota (preço + CBS/IBS); sem CBS/IBS somam o preço', () => {
  const p = montarPrefill(fontes({ modelos, precificacao: precif, importacao: { reformaAtiva: true } }, { cbs_pct: 0.104, ibs_pct: 0.001 })).elevador;
  const soma = p.valores.parcelas.reduce((s, x) => s + Number(String(x.valor).replace(/\./g, '').replace(',', '.')), 0);
  assert.equal(Math.round(soma * 100), 110500000, 'R$ 1.105.000,00 = R$ 1.000.000 + CBS 104.000 + IBS 1.000');
  const q = montarPrefill(fontes({ modelos, precificacao: precif, importacao: { reformaAtiva: false } }, {})).elevador;
  const somaQ = q.valores.parcelas.reduce((s, x) => s + Number(String(x.valor).replace(/\./g, '').replace(',', '.')), 0);
  assert.equal(Math.round(somaQ * 100), 100000000);
});

test('totalNotaDe: sem reforma devolve o total; com reforma soma CBS e IBS', () => {
  assert.equal(O.totalNotaDe(1000, null), 1000);
  assert.equal(O.totalNotaDe(1000, { cbsSobrePreco: 0.104, ibsSobrePreco: 0.001 }), 1105);
});

test('sincronização de preço: parcelas refeitas somam o total da nota quando a Precificação traz reforma', () => {
  const atual = { elevador: { valores: { quantidade: '1', valorUnit: '1000000,00', formaTipo: 'parcelado', qtdParcelas: 5, parcelas: [] } } };
  const novos = { quantidade: '1', valorUnit: '1000000,00', reforma: { cbsPct: 0.104, ibsPct: 0.001, cbsSobrePreco: 0.104, ibsSobrePreco: 0.001 } };
  const r = Calc.aplicarNovosValores({ elevador: { valores: { ...atual.elevador.valores, valorUnit: '900000,00' } } }, novos, { opcoes: O });
  const soma = r.valores.parcelas.reduce((s, x) => s + Number(String(x.valor).replace(/\./g, '').replace(',', '.')), 0);
  assert.equal(Math.round(soma * 100), 110500000);
});

test('valorParaContrato: o contrato herda o total da nota (preço + CBS/IBS) quando a proposta tem reforma; senão o valor_total', () => {
  const comReforma = { valor_total: 1000000, data_json: { elevador: { valores: { quantidade: '1', valorUnit: '1000000,00', reforma: { cbsPct: 0.104, ibsPct: 0.001, cbsSobrePreco: 0.104, ibsSobrePreco: 0.001 } } } } };
  assert.equal(O.valorParaContrato(comReforma), 1105000);
  const antiga = { valor_total: 500000, data_json: { elevador: { valores: { quantidade: '1', valorUnit: '500000,00' } } } };
  assert.equal(O.valorParaContrato(antiga), 500000);
  assert.equal(O.valorParaContrato({ valor_total: null, data_json: { elevador: { valores: { quantidade: '2', valorUnit: '100,00' } } } }), 200, 'sem valor_total cai em valorUnit × quantidade');
});
