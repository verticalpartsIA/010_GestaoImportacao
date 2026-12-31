const test = require('node:test');
const assert = require('node:assert');
const C = require('./consulta-precos-calc.js');
const f = (t) => C.interpretar(t).filtro;

test('norm: sem acento, minúsculas, vírgula só entre números', () => {
  assert.equal(C.norm('Corrimão, Ref.: ATLAS (75 x 23.5mm)'), 'corrimao ref atlas 75 x 23,5mm');
  assert.equal(C.junto('VPER-172'), 'vper172');
});
test('texto vazio ou de uma letra não vira busca', () => {
  assert.equal(C.interpretar(''), null);
  assert.equal(C.interpretar(' - a '), null);
  assert.equal(C.interpretar('de com'), null);
});
test('código com ou sem hífen vira o mesmo código', () => {
  for (const t of ['VPER-172', 'vper 172', 'VPER172']) assert.equal(f(t).codigo, 'vper172');
});
test('nome de peça vira termos, sem as palavras de ligação', () => {
  assert.deepEqual(f('Roldana de degrau').termos, ['roldana', 'degrau']);
  assert.equal(f('Roldana de degrau').tipo, undefined);
});
test('elevador por paradas: número exato', () => {
  assert.deepEqual(f('elevador com 6 paradas'), { tipo: 'elevador', termos: [], m2: [6, 6] });
  assert.deepEqual(C.interpretar('Elevador 6 paradas').entendido, ['6 paradas']);
});
test('capacidade e percurso do elevador são aproximados', () => {
  assert.deepEqual(f('elevador de passageiros 600kg 10 paradas 29,2 m'), { tipo: 'elevador', termos: ['passageiros'], m1: [540, 660], m2: [10, 10], m3: [26.28, 32.12] });
});
test('escada rolante: inclinação exata, largura e desnível aproximados', () => {
  assert.deepEqual(f('escada rolante 35° 1000mm 4500 mm'), { tipo: 'escada', termos: [], m1: [35, 35], m2: [900, 1100], m3: [4050, 4950] });
  assert.deepEqual(f('esteira rolante 12 graus'), { tipo: 'esteira', termos: [], m1: [12, 12] });
  assert.deepEqual(f('escada rolante 4,5 m').m3, [4050, 4950]);
});
test('só o nome do equipamento traz todos os já vendidos', () => {
  for (const [t, tipo] of [['elevadores', 'elevador'], ['Escada Rolante', 'escada'], ['esteiras rolantes', 'esteira']]) assert.deepEqual(f(t), { tipo, termos: [] });
});
test('peça de escada ou elevador continua sendo busca por texto', () => {
  assert.equal(f('corrimão escada rolante').tipo, undefined);
  assert.equal(f('elevador polia').tipo, undefined);
  assert.deepEqual(f('elevador polia').termos, ['elevador', 'polia']);
});
test('defasado: só depois de 12 meses completos', () => {
  assert.equal(C.defasado('2025-12-31', '2026-12-31'), false);
  assert.equal(C.defasado('2025-12-30', '2026-12-31'), true);
  assert.equal(C.defasado(null, '2026-12-31'), false);
});
test('situação da linha', () => {
  assert.equal(C.situacao({ preco: null, data: null }, '2026-12-31'), 'aberto');
  assert.equal(C.situacao({ preco: 10, data: '2024-01-01' }, '2026-12-31'), 'defasado');
  assert.equal(C.situacao({ preco: 10, data: '2026-06-01' }, '2026-12-31'), 'atual');
});
test('"Nunca comprou" só com cliente escolhido e venda para outros', () => {
  const outros = { situacao: 'ok', linhas: [{ do_cliente: false }] };
  assert.equal(C.nuncaComprou(outros, { codigo: 1 }), true);
  assert.equal(C.nuncaComprou(outros, null), false);
  assert.equal(C.nuncaComprou({ situacao: 'ok', linhas: [{ do_cliente: true }] }, { codigo: 1 }), false);
  assert.equal(C.nuncaComprou({ situacao: 'nao_existe', linhas: [] }, { codigo: 1 }), false);
});
test('medidas do equipamento em texto', () => {
  assert.equal(C.medidas({ tipo: 'elevador', m1: 2000, m2: 12, m3: 35.76 }), '2.000 kg · 12 paradas · 35,76 m de percurso');
  assert.equal(C.medidas({ tipo: 'escada', m1: 35, m2: 1000, m3: 4500 }), '35° · 1.000 mm de largura · 4.500 mm de desnível');
  assert.equal(C.medidas({ tipo: null }), '');
});
test('medidas: a que falta na descrição fica de fora', () => {
  assert.equal(C.medidas({ tipo: 'escada', m1: null, m2: 600, m3: null }), '600 mm de largura');
  assert.equal(C.medidas({ tipo: 'escada', m1: null, m2: null, m3: null }), '');
  assert.equal(C.medidas({ tipo: 'elevador', m1: 1000, m2: 1, m3: 3.5 }), '1.000 kg · 1 parada · 3,5 m de percurso');
});
