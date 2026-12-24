const test = require('node:test');
const assert = require('node:assert');
const C = require('./contrato-instalador-rescisao-calc.js');

const doc = {
  contratante: { razaoSocial: 'VERTICAL PARTS', cnpj: '00.000.000/0001-00', representante: 'REP' },
  contratada: { razao: 'MONTADOR X', cnpj: '11.111.111/0001-11' },
  clauses: [
    { id: 'objeto', items: [{ n: '1.1', text: 'objeto' }] },
    { id: 'rescisao', items: [
      { n: '9.1', text: 'Constituem motivos para a resolução do presente contrato:', list: ['o descumprimento de obrigações contratuais essenciais;', 'a desistência injustificada da execução dos serviços;', 'o abandono injustificado da obra;'] },
      { n: '9.2', text: 'poderá ser caracterizado abandono da obra quando...' },
      { n: '9.5', text: 'a parte prejudicada poderá declarar resolvido o contrato' },
    ] },
    { id: 'penalidades', items: [{ n: '11.1', text: 'pagamento de multa compensatória equivalente a 20% (vinte por cento) do valor global' }] },
  ],
};

test('cláusulas vêm do contrato, com cada alínea dos motivos como opção', () => {
  const o = C.opcoesDeClausulas(doc);
  assert.deepStrictEqual(o.map((x) => x.ref), ['9.1, "a"', '9.1, "b"', '9.1, "c"', '9.2', '9.5', '11.1']);
});

test('motivo abandono marca a alínea, o item do abandono, a resolução e a multa', () => {
  const o = C.opcoesDeClausulas(doc);
  assert.deepStrictEqual(C.clausulasSugeridas(o, 'abandono'), ['9.1, "c"', '9.2', '9.5', '11.1']);
  assert.deepStrictEqual(C.clausulasSugeridas(o, 'desistencia'), ['9.1, "b"', '9.5', '11.1']);
  assert.deepStrictEqual(C.clausulasSugeridas(o, ''), []);
});

test('valores: só parcela paga conta; multa vem do percentual do contrato', () => {
  const o = C.opcoesDeClausulas(doc);
  const v = C.valores({ valor_total: 10000 }, [{ status: 'paga', valor: 3000 }, { status: 'pendente', valor: 7000 }], o);
  assert.deepStrictEqual(v, { valorContrato: 10000, totalPago: 3000, recibosAssinados: 0, multaPct: 20, multa: 2000 });
  assert.strictEqual(C.valores({ valor_total: 10000 }, [], []).multa, null);
});

test('minuta traz partes, motivo, cláusulas marcadas, valores e a data sem perder um dia', () => {
  const o = C.opcoesDeClausulas(doc);
  const t = C.minuta({ contrato: { numero_documento: 'VPNI-1' }, doc, motivoId: 'abandono', descricao: 'Não compareceu.',
    refs: ['9.2'], opcoes: o, val: C.valores({ valor_total: 10000 }, [], o), data: '2026-12-24' });
  for (const s of ['MONTADOR X', 'VPNI-1', 'Abandono da obra', 'Não compareceu.', 'Item 9.2:', 'R$ 2.000,00', '24/12/2026']) assert.ok(t.includes(s), s);
  assert.ok(!t.includes('Item 9.5'));
  assert.ok(!t.includes('restituir'));
});

test('adiantamento com recibo assinado aparece e pede restituição, sem contar duas vezes a parcela paga', () => {
  const o = C.opcoesDeClausulas(doc);
  const v = C.valores({ valor_total: 10000 }, [{ id: 'p1', status: 'paga', valor: 1000 }], o, [
    { status: 'assinado', tipo: 'adiantamento', valor: 500 },
    { status: 'assinado', tipo: 'parcela', parcela_id: 'p1', valor: 1000 },
    { status: 'pendente', tipo: 'adiantamento', valor: 900 },
  ]);
  assert.strictEqual(v.totalPago, 1000);
  assert.strictEqual(v.recibosAssinados, 500);
  const t = C.minuta({ contrato: {}, doc, motivoId: 'abandono', descricao: 'x', refs: [], opcoes: o,
    val: C.valores({ valor_total: 10000 }, [], o, [{ status: 'assinado', valor: 500 }]), data: '2026-12-24' });
  assert.ok(t.includes('(adiantamentos): R$ 500,00') && t.includes('restituir'));
});
