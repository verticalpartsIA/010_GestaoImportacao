'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./contrato-instalador-engine.js');
const Calc = require('./contrato-instalador-clausulas-calc.js');
const CI = window.CI;

const base = () => CI.defaultState();
const montar = (s) => CI.buildContract(s, 'VPNI-TESTE');
const itemDe = (s, ref) => Calc.itensEditaveis(montar(s)).flatMap((c) => c.itens).find((i) => i.ref === ref);
const alt = (s, ref, tipo, extra) => ({ id: tipo + ref + (extra && extra.texto), ref, tipo, textoPadrao: itemDe(s, ref).textoPadrao, motivo: 'pedido do cliente', ...extra });
const todos = (doc) => doc.clauses.flatMap((c) => c.items);

test('cláusulas — sem alteração o documento é o de sempre', () => {
  assert.deepEqual(montar({ ...base(), clausulasAlteradas: [] }), montar(base()));
});

test('cláusulas — as referências dos itens não se repetem, com e sem condicionais', () => {
  const casos = [base(), { ...base(), modalidade: 'remocao' }, { ...base(), modalidade: 'remocao_adequacao', equipamento: 'escada_rolante' }];
  for (const s of casos) {
    const refs = Calc.itensEditaveis(montar(s)).flatMap((c) => c.itens.map((i) => i.ref));
    assert.equal(new Set(refs).size, refs.length);
  }
});

test('cláusulas — altera, suprime e inclui sem renumerar os demais', () => {
  const s = base();
  const antes = todos(montar(s)).map((i) => i.n);
  const doc = montar({ ...s, clausulasAlteradas: [
    alt(s, 'pagamento:3', 'alterada', { texto: 'Novo texto do adiantamento.' }),
    alt(s, 'pagamento:4', 'suprimida'),
    alt(s, 'pagamento:3', 'incluida', { texto: 'Primeiro incluído.' }),
    alt(s, 'pagamento:3', 'incluida', { texto: 'Segundo incluído.' }),
  ] });
  const porN = Object.fromEntries(todos(doc).map((i) => [i.n, i]));
  const num = itemDe(s, 'pagamento:3').n;
  assert.equal(porN[num].text, 'Novo texto do adiantamento.');
  assert.equal(porN[num].alterado, 'alterada');
  assert.equal(porN[num + '-A'].text, 'Primeiro incluído.');
  assert.equal(porN[num + '-B'].text, 'Segundo incluído.');
  assert.equal(porN[itemDe(s, 'pagamento:4').n].text, Calc.SUPRIMIDO);
  assert.equal(doc.temAlteracoes, true);
  assert.equal(Calc.bloqueio(doc), '');
  assert.deepEqual(todos(doc).map((i) => i.n).filter((n) => !/-[A-Z]$/.test(n || '')), antes);
});

test('cláusulas — se o texto padrão mudou depois, não aplica e bloqueia', () => {
  const s = base();
  const a = alt(s, 'pagamento:3', 'alterada', { texto: 'Novo.' });
  const doc = montar({ ...s, clausulasAlteradas: [{ ...a, textoPadrao: 'texto antigo' }] });
  assert.equal(doc.temAlteracoes, false);
  assert.equal(doc.avisosClausulas.length, 1);
  assert.match(Calc.bloqueio(doc), /texto padrão mudou/);
});

test('cláusulas — item que deixou de existir vira aviso', () => {
  const doc = montar({ ...base(), clausulasAlteradas: [{ id: 'x', ref: 'pagamento:99', tipo: 'suprimida', textoPadrao: 'y' }] });
  assert.equal(doc.avisosClausulas.length, 1);
});

test('cláusulas — texto e motivo são obrigatórios', () => {
  assert.match(Calc.validar({ tipo: 'alterada', texto: ' ', motivo: 'motivo bom aqui' }), /texto/);
  assert.match(Calc.validar({ tipo: 'suprimida', motivo: 'curto' }), /motivo/);
  assert.equal(Calc.validar({ tipo: 'suprimida', motivo: 'pedido do cliente' }), '');
});

test('cláusulas — editar o primeiro incluído não troca a ordem nem as letras', () => {
  const s = base();
  const a = alt(s, 'pagamento:3', 'incluida', { texto: 'Primeiro.' });
  const b = alt(s, 'pagamento:3', 'incluida', { texto: 'Segundo.' });
  const lista = Calc.gravar(Calc.gravar(Calc.gravar([], a), b), { ...a, texto: 'Primeiro revisto.' });
  assert.deepEqual(lista.map((x) => x.texto), ['Primeiro revisto.', 'Segundo.']);
});

test('cláusulas — suprimir um item já alterado substitui a alteração e mantém as inclusões', () => {
  const s = base();
  const a = alt(s, 'pagamento:3', 'alterada', { texto: 'Novo.' });
  const inc = alt(s, 'pagamento:3', 'incluida', { texto: 'Extra.' });
  const sup = alt(s, 'pagamento:3', 'suprimida');
  assert.deepEqual(Calc.gravar([a, inc], sup).map((x) => x.tipo), ['suprimida', 'incluida']);
});
