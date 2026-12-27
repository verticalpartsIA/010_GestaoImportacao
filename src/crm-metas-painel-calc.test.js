const test = require('node:test');
const assert = require('node:assert');
const P = require('./crm-metas-painel-calc.js');

test('faixas de cor: crítico, abaixo, atenção, atingida e excelente', () => {
  assert.strictEqual(P.faixa(0.5).k, 'crit');
  assert.strictEqual(P.faixa(0.7).k, 'abx');
  assert.strictEqual(P.faixa(0.95).k, 'aten');
  assert.strictEqual(P.faixa(1).k, 'ating');
  assert.strictEqual(P.faixa(1.1).k, 'exc');
  assert.strictEqual(P.faixa(null), null);
});

test('situação no mês em andamento compara com o esperado até hoje', () => {
  const s = P.situacao({ realizado: 50, alvo: 100, fracEsperada: 0.5 });
  assert.strictEqual(s.k, 'ating');
  assert.strictEqual(s.nome, 'No ritmo');
  const fechado = P.situacao({ realizado: 50, alvo: 100, fracEsperada: 1 });
  assert.strictEqual(fechado.k, 'crit');
  assert.strictEqual(fechado.nome, 'Crítico');
});

test('situação sem alvo, sem dado e "menor é melhor"', () => {
  assert.strictEqual(P.situacao({ realizado: null, alvo: 10 }).nome, 'Não apurado');
  assert.strictEqual(P.situacao({ realizado: 10, alvo: 0 }).nome, 'Sem alvo');
  assert.strictEqual(P.situacao({ realizado: 2, alvo: 3, menorMelhor: true }).k, 'exc');
  assert.strictEqual(P.situacao({ realizado: 6, alvo: 3, menorMelhor: true }).nome, 'Acima do limite');
  assert.strictEqual(P.pctAtingido(2, 3, true), 1);
  assert.strictEqual(P.pctAtingido(50, 200), 0.25);
});

test('dias úteis e fração do mês (sem feriados)', () => {
  // junho/2026: 22 dias úteis
  const fr = P.fracaoMes(2026, 6, '2026-06-10');
  assert.strictEqual(fr.du, 22);
  assert.strictEqual(fr.passados, 8);
  assert.strictEqual(fr.restantes, 14);
  assert.ok(fr.emAndamento);
  assert.strictEqual(P.fracaoMes(2026, 6, '2026-07-01').frac, 1);
  assert.strictEqual(P.fracaoMes(2026, 6, '2026-05-31').frac, 0);
});

test('ritmo do mês: alvo diário, esperado, desvio e quanto precisa por dia', () => {
  const fr = { du: 20, passados: 5, restantes: 15 };
  const r = P.ritmoMes(200, 40, fr);
  assert.strictEqual(r.alvoDia, 10);
  assert.strictEqual(r.esperado, 50);
  assert.strictEqual(r.desvio, -10);
  assert.strictEqual(r.falta, 160);
  assert.ok(Math.abs(r.precisaDia - 160 / 15) < 1e-9);
  assert.strictEqual(P.ritmoMes(0, 40, fr).alvoDia, null);
});

test('cobertura do que falta pelas propostas abertas', () => {
  assert.strictEqual(P.cobertura(50, 100, 0).nome, 'Não cobre');
  assert.strictEqual(P.cobertura(120, 100, 0).nome, 'Apertada');
  assert.strictEqual(P.cobertura(250, 100, 0).nome, 'Boa');
  assert.strictEqual(P.cobertura(300, 100, 0).nome, 'Folgada');
  assert.strictEqual(P.cobertura(10, 100, 100).nome, 'Meta batida');
  assert.strictEqual(P.cobertura(10, 0, 0).nome, 'Sem meta');
});

test('projeções pelo ritmo', () => {
  assert.strictEqual(P.projecaoMes(100, { passados: 5, du: 20 }), 400);
  assert.strictEqual(P.projecaoMes(100, { passados: 0, du: 20 }), null);
  assert.strictEqual(P.projecaoAno(100, 2026, '2025-12-31'), null);
  assert.ok(P.projecaoAno(100, 2026, '2026-07-01') > 100);
});

test('rampa do vendedor novo pelo trimestre de casa', () => {
  assert.strictEqual(P.rampaPct('2026-01-01', 2026, 1), 30);
  assert.strictEqual(P.rampaPct('2026-01-01', 2026, 4), 50);
  assert.strictEqual(P.rampaPct('2026-01-01', 2026, 7), 75);
  assert.strictEqual(P.rampaPct('2026-01-01', 2026, 12), 100);
  assert.strictEqual(P.rampaPct('2026-05-01', 2026, 3), 0);
  assert.strictEqual(P.rampaPct(null, 2026, 3), null);
  assert.strictEqual(P.rampaPct('2026-01-01', 2026, 2, [20, 40, 60, 90]), 20);
  assert.strictEqual(P.mesDeCasa('2026-01-01', 2026, 3), 3);
});

test('soma das partes contra a meta do todo', () => {
  assert.strictEqual(P.avisoSoma(100, 90).k, 'r');
  assert.strictEqual(P.avisoSoma(100, 102).k, 'a');
  assert.strictEqual(P.avisoSoma(100, 107).k, 'v');
  assert.strictEqual(P.avisoSoma(100, 120).k, 'a');
});

const VENDAS = [
  { codigo_pedido: 1, etapa: '50', data_venda: '2026-06-02', vendedor_codigo: 7, codigo_cliente: 1, valor_total: 100 },
  { codigo_pedido: 2, etapa: '60', data_venda: '2026-06-03', vendedor_codigo: 8, codigo_cliente: 2, valor_total: 50 },
  { codigo_pedido: 3, etapa: '60', data_venda: '2026-06-04', vendedor_codigo: null, codigo_cliente: 3, valor_total: 30 },
  { codigo_pedido: 4, etapa: '00', data_venda: '2026-06-04', vendedor_codigo: 7, codigo_cliente: 4, valor_total: 999 },
  { codigo_pedido: 5, etapa: '60', data_venda: '2026-06-05', vendedor_codigo: 7, cancelado: true, valor_total: 999 },
  { codigo_pedido: 6, etapa: '60', data_venda: '2026-05-05', vendedor_codigo: 7, codigo_cliente: 1, valor_total: 20 },
];
const ITENS = [
  { codigo_pedido: 1, grupo: 'Elevador', valor_total: 60 },
  { codigo_pedido: 1, grupo: 'Corrimão', valor_total: 40 },
  { codigo_pedido: 2, grupo: 'Elevador', valor_total: 50 },
  { codigo_pedido: 4, grupo: 'Elevador', valor_total: 999 },
];

test('realizado por mês ignora proposta e cancelada', () => {
  const m = P.porMes(VENDAS, 2026);
  assert.strictEqual(m[5], 180);
  assert.strictEqual(m[4], 20);
});

test('agregar por vendedor, família e vendedor × família (sem vendedor fica à parte)', () => {
  const doMes = VENDAS.filter((v) => v.data_venda.startsWith('2026-06'));
  const a = P.agregar(doMes, ITENS, (i) => i.grupo);
  assert.strictEqual(a.total, 180);
  assert.strictEqual(a.porVendedor.get('7'), 100);
  assert.strictEqual(a.porVendedor.get('sem'), 30);
  assert.strictEqual(a.porFamilia.get('Elevador'), 110);
  assert.strictEqual(a.porVendFam.get('7|Corrimão'), 40);
  assert.strictEqual(a.qtd, 3);
});

test('concentração do 1º e dos 3 primeiros', () => {
  const c = P.concentracao(new Map([['1', 50], ['2', 30], ['3', 10], ['4', 5], ['sem', 5]]), 100);
  assert.strictEqual(c.primeiro, 0.5);
  assert.strictEqual(c.tres, 0.9);
  assert.ok(Math.abs(c.demais - 0.1) < 1e-9);
  assert.strictEqual(P.concentracao(new Map(), 0), null);
});

test('clientes novos: primeira venda válida no mês e só a partir da data de corte', () => {
  assert.deepStrictEqual(P.clientesNovos(VENDAS, 2026, 6, '2026-01').sort(), ['2', '3']);
  assert.strictEqual(P.clientesNovos(VENDAS, 2025, 12, '2026-01'), null);
});

test('leitura do valor digitado e lista de mudanças', () => {
  assert.strictEqual(P.lerValor('1.234,56'), 1234.56);
  assert.strictEqual(P.lerValor('1234.56'), 1234.56);
  assert.strictEqual(P.lerValor('1.500.000'), 1500000);
  assert.strictEqual(P.lerValor(''), null);
  assert.strictEqual(P.lerValor('-3'), null);
  const m = P.mudancas({ '2026|6|total|': 100 }, { '2026|6|total|': '120', '2026|7|total|': '', '2026|8|vendedor|7': '50' });
  assert.deepStrictEqual(m.map((x) => [x.mes, x.tipo, x.chave, x.antes, x.depois]), [[6, 'total', '', 100, 120], [8, 'vendedor', '7', null, 50]]);
});

test('venda que conta é a mesma regra da tela Vendas: entrega, repetida e etapa 10 ficam fora', () => {
  const C = require('./crm-metas-calc.js');
  assert.strictEqual(P.valida, C.valida);
  const base = { data_venda: '2026-06-02', vendedor_codigo: 7, codigo_cliente: 1, valor_total: 100 };
  const vendas = [
    { ...base, codigo_pedido: 1, etapa: '60' },
    { ...base, codigo_pedido: 2, etapa: '60', fora_motivo: 'entrega' },
    { ...base, codigo_pedido: 3, etapa: '60', fora_motivo: 'repetida' },
    { ...base, codigo_pedido: 4, etapa: '10', codigo_cliente: 2 },
  ];
  assert.strictEqual(P.porMes(vendas, 2026)[5], 100);
  assert.strictEqual(P.agregar(vendas, [], () => 'Outros').total, 100);
  assert.deepStrictEqual(P.clientesNovos(vendas, 2026, 6), ['1']);
});

test('distribuirAno: a soma do ano é a pedida, com ou sem mês fechado', () => {
  const doze = (v) => new Array(12).fill(v);
  const soma = (l) => Math.round(l.reduce((s, x) => s + (x || 0), 0) * 100) / 100;
  assert.strictEqual(soma(P.distribuirAno(1000, doze(1 / 12), doze(null))), 1000);
  const jan = [100, ...new Array(11).fill(null)];
  const r = P.distribuirAno(1200, doze(1 / 12), jan);
  assert.strictEqual(r[0], null);
  assert.strictEqual(r[1], 100);
  assert.strictEqual(100 + soma(r), 1200);
  const dez = [...new Array(11).fill(null), 50];
  assert.strictEqual(soma(P.distribuirAno(1000, doze(1 / 12), dez)), 950);
  assert.strictEqual(P.distribuirAno(90, doze(1 / 12), jan), null);
  assert.strictEqual(P.distribuirAno(90, doze(1 / 12), doze(1)), null);
  /* Meses abertos sem peso (sem venda no ano anterior): divide por igual. */
  assert.strictEqual(P.distribuirAno(120, doze(0), doze(null))[3], 10);
});
