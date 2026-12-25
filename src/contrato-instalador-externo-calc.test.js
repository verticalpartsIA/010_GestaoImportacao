const test = require('node:test');
const assert = require('node:assert');
const C = require('./contrato-instalador-externo-calc.js');

const form = { parceiroId: 'P1', dossierIds: ['DOS-M1'], numero: 'VPNI-DOS-M1', objeto: '1× Elevador · Instalação', valor: '1.000,00',
  dataAssinatura: '2026-12-01', parcelas: [{ valor: '400,00', paga: true, pagaEm: '2026-12-02' }, { valor: '600,00' }] };
const pdf = { name: 'c.pdf', size: 1000 };

test('formulário completo não tem pendência', () => {
  assert.deepStrictEqual(C.pendencias(form, pdf, '2026-12-25'), []);
});

test('bloqueia soma diferente, data futura, paga sem data, arquivo errado', () => {
  const p = (x, a) => C.pendencias({ ...form, ...x }, a === undefined ? pdf : a, '2026-12-25').join(' ');
  assert.match(p({ parcelas: [{ valor: '999,99' }] }), /somam diferente/);
  assert.match(p({ dataAssinatura: '2027-01-01' }), /data da assinatura/);
  assert.match(p({ parcelas: [{ valor: '1.000,00', paga: true }] }), /já paga/);
  assert.match(p({}, { name: 'c.docx', size: 1 }), /PDF/);
  assert.match(p({}, { name: 'c.pdf', size: C.MAX_BYTES + 1 }), /15 MB/);
  assert.match(p({}, null), /Anexe/);
});

test('número sugerido segue o Dossiê e não repete', () => {
  assert.strictEqual(C.numeroSugerido('dos-m1', []), 'VPNI-DOS-M1');
  assert.strictEqual(C.numeroSugerido('DOS-M1', ['VPNI-DOS-M1', 'VPNI-DOS-M1-2']), 'VPNI-DOS-M1-3');
  assert.strictEqual(C.numeroSugerido('', []), '');
});
