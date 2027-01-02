const test = require('node:test');
const assert = require('node:assert');
const C = require('./fiscal-apuracao-calc.js');

// Dados inventados, no formato de analise_notas.
const nota = (data, tipo_nf, finalidade, itens, extra = {}) => ({ data, tipo_nf, finalidade, por_cfop: itens, ...extra });

test('débito das vendas menos devolução e crédito das entradas próprias, por mês', () => {
  const r = C.apurar([
    nota('2027-01-10', '1', '1', [{ cfop: '6.102', cbs: 100, ibs: 1 }]),
    nota('2027-01-11', '1', '1', [{ cfop: '5.949', cbs: 50, ibs: 0.5 }]), // outra saída: não é venda
    nota('2027-01-12', '0', '4', [{ cfop: '2.202', cbs: 10, ibs: 0.1 }]), // devolução de venda
    nota('2027-01-13', '0', '1', [{ cfop: '3.102', cbs: 30, ibs: 0.3 }]), // importação: crédito
    nota('2027-01-14', '1', '1', [{ cfop: '6.102', cbs: 999, ibs: 9 }], { cancelada: true }),
    nota('2027-02-01', '1', '1', [{ cfop: '5.102', cbs: 20, ibs: 0.2 }]),
  ]);
  assert.equal(r.meses.length, 2);
  const jan = r.meses[0];
  assert.equal(jan.debitoCbs, 90);
  assert.equal(jan.debitoIbs, 0.9);
  assert.equal(jan.creditoCbs, 30);
  assert.equal(jan.saldoCbs, 60);
  assert.equal(jan.teste, false);
  assert.equal(jan.notasVenda, 1);
  assert.equal(jan.notasCredito, 1);
  assert.equal(r.total.saldoCbs, 80);
});

test('2026 é ano de teste e mês sem CBS/IBS não aparece', () => {
  const r = C.apurar([
    nota('2026-05-02', '1', '1', [{ cfop: '6.102', cbs: 9, ibs: 1 }]),
    nota('2026-06-02', '1', '1', [{ cfop: '6.102', cbs: 0, ibs: 0 }]),
  ]);
  assert.equal(r.meses.length, 1);
  assert.equal(r.meses[0].teste, true);
});
