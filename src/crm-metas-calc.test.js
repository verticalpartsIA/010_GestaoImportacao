const test = require('node:test');
const assert = require('node:assert');
const C = require('./crm-metas-calc.js');

test('família do Omie cai no grupo de meta do procedimento', () => {
  const casos = {
    'ELEVADORES/PEÇAS/COMPONENTES': 'Elevador', 'PENTES': 'Elevador', 'EQP/ELEVADORES CARGA': 'Elevador',
    'EQP/ESCADA': 'Escada/Esteira', 'MODERNIZAÇÃO EQP/ESTEIRA': 'Escada/Esteira', 'CORRIMÃOS': 'Corrimão',
    'EIXOS MOTRIZ/CORRIMÃO E PARTES': 'Elevador', 'CORRENTES DE DEGRAUS/PALLETS': 'Cor. de Degrau', 'DEGRAUS': 'Cor. de Degrau',
    'INOVANCE/CABOS': 'Inovance', 'ELEVADORES/MÁQUINAS': 'Máquinas', 'CORREIAS': 'Outros', 'EPI': 'Outros', '': 'Outros',
  };
  for (const [familia, grupo] of Object.entries(casos)) assert.strictEqual(C.grupoFamilia(familia), grupo, familia);
});

test('proposta, cancelada, devolvida e pendente não contam', () => {
  const base = { etapa: '20', cancelado: false, devolvido: false, pendente: false };
  assert.strictEqual(C.valida(base), true);
  for (const extra of [{ etapa: '00' }, { cancelado: true }, { devolvido: true }, { pendente: true }]) {
    assert.strictEqual(C.valida({ ...base, ...extra }), false);
  }
});

test('períodos: semana começa na segunda e mês anterior respeita o fim do mês', () => {
  assert.deepStrictEqual(C.periodo('2026-12-24', 'semana'), ['2026-12-21', '2026-12-24']);
  assert.deepStrictEqual(C.periodo('2026-12-27', 'semana'), ['2026-12-21', '2026-12-27']);
  assert.deepStrictEqual(C.mesAnterior('2027-03-31'), ['2027-02-01', '2027-02-28']);
  assert.deepStrictEqual(C.mesAnterior('2027-01-10'), ['2026-12-01', '2026-12-10']);
  assert.strictEqual(C.diaUtilAnterior('2026-12-21'), '2026-12-18');
  assert.deepStrictEqual(C.diasUteis('2026-12-04'), { total: 23, passados: 4 });
});

test('ranking soma por chave e proposta parcial conta como uma compra', () => {
  const vendas = [
    { numero_pedido: '1', cli: 'a', valor_total: 10.1, data_venda: '2026-12-01' },
    { numero_pedido: '1', cli: 'a', valor_total: 20.2, data_venda: '2026-12-02' },
    { numero_pedido: '2', cli: 'b', valor_total: 50, data_venda: '2026-12-02' },
  ];
  const r = C.ranking(vendas, (v) => v.cli);
  assert.deepStrictEqual(r.map((x) => x.chave), ['b', 'a']);
  assert.strictEqual(C.soma(vendas), 80.3);
  assert.strictEqual(C.compras(vendas), 2);
  assert.deepStrictEqual(C.acumulado(vendas, '2026-12-02').map((x) => x.total), [10.1, 80.3]);
  assert.strictEqual(C.variacao(50, 0), null);
});

test('nome que vem do Omie com código de HTML volta ao normal', () => {
  assert.strictEqual(C.nomeLimpo('A &amp; B &quot;C&quot;'), 'A & B "C"');
  assert.strictEqual(C.nomeLimpo(null), '');
});

test('filtro cruzado: vendedor, estado, dia e família, ignorando a própria dimensão', () => {
  const vendas = [
    { codigo_pedido: 1, vendedor_codigo: 7, data_venda: '2026-12-01', valor_total: 30, uf: 'SP' },
    { codigo_pedido: 2, vendedor_codigo: 8, data_venda: '2026-12-02', valor_total: 50, uf: 'RJ' },
  ];
  const itens = [{ codigo_pedido: 1, g: 'A', valor_total: 10 }, { codigo_pedido: 1, g: 'B', valor_total: 20 }, { codigo_pedido: 2, g: 'A', valor_total: 50 }];
  const rodar = (f, ignorar) => C.filtrar(vendas, itens, f, (i) => i.g, (v) => v.uf, ignorar);
  assert.strictEqual(rodar({ vend: '7' }).vendas.length, 1);
  assert.strictEqual(rodar({ uf: 'RJ' }).itens.length, 1);
  assert.deepStrictEqual(rodar({ fam: 'A' }).vendas.map((v) => v.valor_total), [10, 50]);
  assert.strictEqual(rodar({ vend: '7' }, 'vend').vendas.length, 2);
  assert.strictEqual(rodar({ dia: '2026-12-02', vend: '7' }).vendas.length, 0);
});

test('recebimento: recebido, parcial, atrasado, a receber e sem título', () => {
  const t = (situacao, vencimento, valor = 100) => ({ situacao, vencimento, valor });
  const r = (l) => C.recebimento(l, '2026-12-24');
  assert.strictEqual(r([]).rotulo, 'Sem título');
  assert.strictEqual(r([t('CANCELADO', '2026-12-01')]).rotulo, 'Sem título');
  assert.deepStrictEqual([r([t('RECEBIDO', '2026-12-01')]).rotulo, r([t('RECEBIDO', '2026-12-01')]).recebido], ['Recebido', 100]);
  assert.strictEqual(r([t('RECEBIDO', '2026-12-01'), t('A VENCER', '2027-01-01')]).rotulo, 'Parcial · 1 de 2');
  assert.strictEqual(r([t('A VENCER', '2026-12-20')]).rotulo, 'Atrasado');
  assert.strictEqual(r([t('A VENCER', '2027-01-20')]).rotulo, 'A receber');
});

test('dias úteis restantes: dia útil, fim de semana e fim de mês', () => {
  assert.strictEqual(C.diasUteisRestantes('2026-12-10'), 16); // quinta-feira, meio do mês
  assert.strictEqual(C.diasUteisRestantes('2026-12-31'), 1); // quinta-feira, último dia útil do mês
  assert.strictEqual(C.diasUteisRestantes('2026-12-12'), 14); // sábado, meio do mês
  assert.strictEqual(C.diasUteisRestantes('2026-12-13'), 14); // domingo, meio do mês
  assert.strictEqual(C.diasUteisRestantes('2027-01-30'), 1); // sábado, depois do último dia útil (29) do mês
  assert.strictEqual(C.diasUteisRestantes('2027-01-31'), 1); // domingo, mesmo caso
});

test('parser de moeda: formato brasileiro e ponto decimal', () => {
  assert.strictEqual(C.parseMoeda('150.000,50'), 150000.5);
  assert.strictEqual(C.parseMoeda('150.000'), 150000);
  assert.strictEqual(C.parseMoeda('1.234.567,89'), 1234567.89);
  assert.strictEqual(C.parseMoeda('1.234.567'), 1234567);
  assert.strictEqual(C.parseMoeda('1500,50'), 1500.5);
  assert.strictEqual(C.parseMoeda('150000.50'), 150000.5);
  assert.strictEqual(C.parseMoeda('1500.5'), 1500.5);
  assert.strictEqual(C.parseMoeda(''), 0);
  assert.strictEqual(C.parseMoeda(null), 0);
});

test('mais(): soma dias em cima de uma data AAAA-MM-DD, sem depender de fuso', () => {
  assert.strictEqual(C.mais('2026-12-01', -3), '2026-11-28');
  assert.strictEqual(C.mais('2027-01-01', -3), '2026-12-29');
  assert.strictEqual(C.mais('2026-12-25', 7), '2027-01-01');
});

test('familiasDoGrupo: soma por família real, ordena por valor e conta o resto fora do topo', () => {
  const linhas = [
    { familia: 'EQP/ELEVADORES CARGA', valor: 100 }, { familia: 'EQP/ELEVADORES CARGA', valor: 50 },
    { familia: 'PENTES', valor: 200 }, { familia: '', valor: 10 }, { familia: null, valor: 5 },
    { familia: 'A', valor: 1 }, { familia: 'B', valor: 2 }, { familia: 'C', valor: 3 }, { familia: 'D', valor: 4 },
  ];
  const r = C.familiasDoGrupo(linhas, 3);
  assert.deepStrictEqual(r.topo.map((t) => t.familia), ['PENTES', 'EQP/ELEVADORES CARGA', '']);
  assert.strictEqual(r.topo[0].valor, 200);
  assert.strictEqual(r.topo[1].valor, 150);
  assert.strictEqual(r.topo[2].valor, 15); // '' e null caem na mesma chave ''
  assert.strictEqual(r.resto, 4); // A, B, C, D ficaram fora do topo 3
  assert.deepStrictEqual(C.familiasDoGrupo([]), { topo: [], resto: 0 });
});

test('contarVendas: propostas distintas, não registros; marca quais são parciais', () => {
  const linhas = [
    { proposta: '101' }, { proposta: '102' }, { proposta: '102' }, { proposta: '103' }, { proposta: '103' }, { proposta: '103' },
  ];
  const r = C.contarVendas(linhas);
  assert.strictEqual(r.vendas, 3);
  assert.deepStrictEqual([...r.parciais].sort(), ['102', '103']);
  assert.strictEqual(r.parciais.has('101'), false);
  const vazio = C.contarVendas([]);
  assert.strictEqual(vazio.vendas, 0);
  assert.strictEqual(vazio.parciais.size, 0);
});

test('filtros por coluna da lista de vendas', () => {
  const l = [{ data: '02/12/2026', proposta: '101', cliente: 'Cliente Árvore', vendedor: 'Ana', familia: 'Elevador, Máquinas', recebimento: 'Parcial · 1 de 2', valor: 1500 },
    { data: '03/12/2026', proposta: '102', cliente: 'Outro', vendedor: 'Bruno', familia: 'Corrimão', recebimento: 'Recebido', valor: 90 }];
  const ids = (f) => C.filtrarLinhas(l, f).map((x) => x.proposta).join();
  assert.strictEqual(ids({}), '101,102');
  assert.strictEqual(ids({ cliente: 'arvore' }), '101');
  assert.strictEqual(ids({ familia: 'Máquinas' }), '101');
  assert.strictEqual(ids({ recebimento: 'Parcial' }), '101');
  assert.strictEqual(ids({ vendedor: 'Bruno', data: '03/12' }), '102');
  assert.strictEqual(ids({ valorMinimo: '1.000' }), '101');
  assert.strictEqual(ids({ proposta: '10', valorMinimo: '' }), '101,102');
});

test('aplicarPendente: atualiza todos os registros da mesma proposta, sem mutar a lista recebida', () => {
  const vendas = [
    { codigo_pedido: 1, numero_pedido: '900', pendente: false },
    { codigo_pedido: 2, numero_pedido: '900', pendente: false },
    { codigo_pedido: 3, numero_pedido: '901', pendente: false },
  ];
  const r = C.aplicarPendente(vendas, { codigo_pedido: 1, numero_pedido: '900' }, true);
  assert.deepStrictEqual(r.map((v) => v.pendente), [true, true, false]);
  assert.strictEqual(vendas[0].pendente, false); // original não muda
  const r2 = C.aplicarPendente(r, { codigo_pedido: 1, numero_pedido: '900' }, false);
  assert.deepStrictEqual(r2.map((v) => v.pendente), [false, false, false]);
});

test('aplicarPendente: sem numero_pedido, só mexe no próprio codigo_pedido', () => {
  const vendas = [
    { codigo_pedido: 5, numero_pedido: '', pendente: false },
    { codigo_pedido: 6, numero_pedido: '', pendente: false },
  ];
  const r = C.aplicarPendente(vendas, { codigo_pedido: 5, numero_pedido: '' }, true);
  assert.deepStrictEqual(r.map((v) => v.pendente), [true, false]);
});
