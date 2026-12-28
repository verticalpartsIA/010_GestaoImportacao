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

test('periodoAnterior: mês atual compara com o mesmo trecho do mês anterior', () => {
  // 2026-12-01 → 2026-12-24 (mês em curso, como mesAnterior já fazia)
  assert.deepStrictEqual(C.periodoAnterior('2026-12-01', '2026-12-24'), ['2026-11-01', '2026-11-24']);
});

test('periodoAnterior: mês fechado (Mês anterior) compara com o mês fechado anterior', () => {
  assert.deepStrictEqual(C.periodoAnterior('2026-11-01', '2026-11-30'), ['2026-10-01', '2026-10-31']);
  // mês de 31 dias comparado com mês de 28/29: o dia-fim é limitado ao tamanho do mês comparativo
  assert.deepStrictEqual(C.periodoAnterior('2027-03-01', '2027-03-31'), ['2027-02-01', '2027-02-28']);
});

test('periodoAnterior: range customizado (não começa no dia 1) compara com os N dias imediatamente antes', () => {
  // "Últimos 7 dias": 2026-12-18 → 2026-12-24 (7 dias) compara com os 7 dias anteriores
  assert.deepStrictEqual(C.periodoAnterior('2026-12-18', '2026-12-24'), ['2026-12-11', '2026-12-17']);
  assert.deepStrictEqual(C.periodoAnterior('2026-12-10', '2026-12-18'), ['2026-12-01', '2026-12-09']); // 9 dias
});

test('periodoAnterior: ano inteiro compara com o ano inteiro anterior', () => {
  assert.deepStrictEqual(C.periodoAnterior('2025-01-01', '2025-12-31'), ['2024-01-01', '2024-12-31']);
  // "Ano atual" parcial (até hoje) compara com o mesmo trecho do ano anterior
  assert.deepStrictEqual(C.periodoAnterior('2026-01-01', '2026-12-24'), ['2025-01-01', '2025-12-24']);
});

test('mesesCompletosPeriodo: só mês(es) civis inteiros; recorte parcial devolve []', () => {
  assert.deepStrictEqual(C.mesesCompletosPeriodo('2026-11-01', '2026-11-30'), [{ ano: 2026, mes: 11 }]);
  assert.deepStrictEqual(C.mesesCompletosPeriodo('2025-01-01', '2025-12-31'), Array.from({ length: 12 }, (_, i) => ({ ano: 2025, mes: i + 1 })));
  assert.deepStrictEqual(C.mesesCompletosPeriodo('2026-12-01', '2026-12-24'), []); // mês atual, ainda não fechou
  assert.deepStrictEqual(C.mesesCompletosPeriodo('2026-12-10', '2026-12-18'), []); // recorte parcial no meio do mês
});

test('mesesTocadosPeriodo: todo (ano, mes) tocado pelo range, inclusive recorte parcial', () => {
  assert.deepStrictEqual(C.mesesTocadosPeriodo('2026-11-15', '2027-01-10'), [{ ano: 2026, mes: 11 }, { ano: 2026, mes: 12 }, { ano: 2027, mes: 1 }]);
});

test('diasUteisPeriodo: conta só seg–sex dentro do range, inclusive os extremos', () => {
  assert.strictEqual(C.diasUteisPeriodo('2026-12-21', '2026-12-25'), 5); // segunda a sexta, 5 dias úteis
  assert.strictEqual(C.diasUteisPeriodo('2026-12-19', '2026-12-20'), 0); // sábado e domingo
});

test('ritmoMeta: acumula proporcional aos dias úteis, em patamar no fim de semana', () => {
  // 2026-12-21 (seg) a 2026-12-27 (dom): 5 dias úteis (21 a 25), meta 1000
  const r = C.ritmoMeta(1000, '2026-12-21', '2026-12-27');
  const esperado = Object.fromEntries(r.map((p) => [p.iso, p.esperado]));
  assert.strictEqual(esperado['2026-12-21'], 200); // 1/5
  assert.strictEqual(esperado['2026-12-25'], 1000); // último dia útil = 100%
  assert.strictEqual(esperado['2026-12-26'], 1000); // sábado: patamar, não volta a crescer nem cai
  assert.strictEqual(esperado['2026-12-27'], 1000); // domingo: patamar
  // sem meta ou sem dia útil, fica 0
  assert.strictEqual(C.ritmoMeta(0, '2026-12-21', '2026-12-27')[0].esperado, 0);
  assert.deepStrictEqual(C.ritmoMeta(1000, '2026-12-19', '2026-12-20').map((p) => p.esperado), [0, 0]); // só fim de semana
});

test('acumuladoPeriodo: acumula por dia dentro de [de, ate], ignorando venda fora do range', () => {
  const vendas = [
    { data_venda: '2026-12-20', valor_total: 10 }, { data_venda: '2026-12-21', valor_total: 5 },
    { data_venda: '2026-12-25', valor_total: 100 }, // fora do range
  ];
  const r = C.acumuladoPeriodo(vendas, '2026-12-20', '2026-12-22');
  assert.deepStrictEqual(r.map((p) => [p.iso, p.total]), [['2026-12-20', 10], ['2026-12-21', 15], ['2026-12-22', 15]]);
});

test('agruparSerie: range curto fica por dia; range longo agrupa por semana/mês', () => {
  const serie = C.acumuladoPeriodo([{ data_venda: '2026-12-01', valor_total: 10 }], '2026-12-01', '2026-12-10');
  const ritmo = C.ritmoMeta(0, '2026-12-01', '2026-12-10');
  assert.strictEqual(C.agruparSerie(serie, ritmo, '2026-12-01', '2026-12-10').granularidade, 'dia');
  assert.strictEqual(C.agruparGranularidade('2026-01-01', '2026-03-01'), 'semana'); // ~60 dias
  assert.strictEqual(C.agruparGranularidade('2025-01-01', '2025-12-31'), 'mes'); // ano inteiro
});

test('recebimento: todos os títulos presentes pagos mas abaixo da numeração vira Incompleto, nunca Recebido', () => {
  const t = (situacao, vencimento, parcela, valor = 100) => ({ situacao, vencimento, parcela, valor });
  const r = (l) => C.recebimento(l, '2026-12-24');
  assert.strictEqual(r([t('RECEBIDO', '2026-12-01', '001/003'), t('RECEBIDO', '2026-12-10', '002/003')]).rotulo, 'Incompleto · 2 de 3');
  // os 3 presentes e pagos: Recebido de verdade
  assert.strictEqual(r([t('RECEBIDO', '2026-12-01', '001/003'), t('RECEBIDO', '2026-12-10', '002/003'), t('PAGO', '2026-12-15', '003/003')]).rotulo, 'Recebido');
  // sem numeração reconhecível (parcela vazia/formato antigo), continua Recebido como sempre
  assert.strictEqual(r([t('RECEBIDO', '2026-12-01', '')]).rotulo, 'Recebido');
  // atrasado continua tendo prioridade (não há título "incompleto" sem todos pagos)
  assert.strictEqual(r([t('A VENCER', '2026-12-20', '001/002')]).rotulo, 'Atrasado');
});

test('clicarDataRange: 1º clique começa, 2º fecha (trocando ordem se preciso), 3º começa de novo', () => {
  assert.deepStrictEqual(C.clicarDataRange('', '', '2026-12-10'), ['2026-12-10', '']);
  assert.deepStrictEqual(C.clicarDataRange('2026-12-10', '', '2026-12-20'), ['2026-12-10', '2026-12-20']);
  assert.deepStrictEqual(C.clicarDataRange('2026-12-10', '', '2026-12-01'), ['2026-12-01', '2026-12-10']); // clicou antes do início
  assert.deepStrictEqual(C.clicarDataRange('2026-12-01', '2026-12-10', '2026-12-05'), ['2026-12-05', '']); // 3º clique recomeça
});

test('atalhosPeriodo/rotuloPeriodo: os 7 atalhos batem exatamente com o que o botão aplica', () => {
  const hoje = '2026-12-24';
  const atalhos = C.atalhosPeriodo(hoje);
  assert.strictEqual(atalhos.length, 7);
  assert.deepStrictEqual(atalhos.find((a) => a.chave === 'mes_atual'), { chave: 'mes_atual', rotulo: 'Mês atual', de: '2026-12-01', ate: '2026-12-24' });
  assert.deepStrictEqual(atalhos.find((a) => a.chave === 'mes_anterior'), { chave: 'mes_anterior', rotulo: 'Mês anterior', de: '2026-11-01', ate: '2026-11-30' });
  assert.deepStrictEqual(atalhos.find((a) => a.chave === '7dias'), { chave: '7dias', rotulo: 'Últimos 7 dias', de: '2026-12-18', ate: hoje });
  assert.deepStrictEqual(atalhos.find((a) => a.chave === '2025'), { chave: '2025', rotulo: '2025 inteiro', de: '2025-01-01', ate: '2025-12-31' });
  assert.strictEqual(C.rotuloPeriodo('2026-12-01', '2026-12-24', hoje), 'Mês atual');
  assert.strictEqual(C.rotuloPeriodo('2026-12-10', '2026-12-18', hoje), 'Personalizado');
});

test('limitarData: trava um valor dentro de [min, max]', () => {
  assert.strictEqual(C.limitarData('2024-01-01', '2025-01-01', '2026-12-24'), '2025-01-01');
  assert.strictEqual(C.limitarData('2027-01-01', '2025-01-01', '2026-12-24'), '2026-12-24');
  assert.strictEqual(C.limitarData('2026-06-01', '2025-01-01', '2026-12-24'), '2026-06-01');
});

test('aplicarPendente: sem numero_pedido, só mexe no próprio codigo_pedido', () => {
  const vendas = [
    { codigo_pedido: 5, numero_pedido: '', pendente: false },
    { codigo_pedido: 6, numero_pedido: '', pendente: false },
  ];
  const r = C.aplicarPendente(vendas, { codigo_pedido: 5, numero_pedido: '' }, true);
  assert.deepStrictEqual(r.map((v) => v.pendente), [true, false]);
});

test('etapa 10 e pedido que só entrega ou repete outra venda não contam', () => {
  const base = { etapa: '70', cancelado: false, devolvido: false, pendente: false };
  assert.strictEqual(C.valida({ ...base, etapa: '10' }), false); // "Proposta Comercial" no Omie
  assert.strictEqual(C.valida({ ...base, fora_motivo: 'entrega' }), false);
  assert.strictEqual(C.valida({ ...base, fora_motivo: null }), true);
  assert.strictEqual(C.seloFora({ fora_motivo: 'entrega', numero_origem: '30100' }), 'Entrega da 30100 · fora da conta');
  assert.strictEqual(C.seloFora({ fora_motivo: 'repetida', numero_origem: null }), 'Repetida · fora da conta');
  assert.strictEqual(C.seloFora(base), '');
});

test('adiantamento e a parcela que ele baixou são o mesmo dinheiro', () => {
  const t = (parcela, valor, situacao, adiantamento = false) => ({ parcela, valor, situacao, adiantamento, vencimento: '2027-01-10' });
  const r = C.recebimento([t('001/002', 60, 'RECEBIDO', true), t('001/002', 60, 'RECEBIDO'), t('002/002', 40, 'A VENCER')], '2026-12-27');
  assert.strictEqual(r.recebido, 60);
  assert.strictEqual(r.rotulo, 'Parcial · 1 de 2');
  assert.strictEqual(C.recebimento([t('001/001', 60, 'RECEBIDO', true)], '2026-12-27').recebido, 60); // nota ainda não saiu
  assert.strictEqual(C.recebimento([t('001/001', 60, 'RECEBIDO'), t('001/001', 60, 'RECEBIDO')], '2026-12-27').recebido, 120); // dois envios iguais
});

test('permuta: selo só na venda que conta, e o total em permuta sem repetir a proposta em partes', () => {
  assert.strictEqual(C.seloPagamento({ pagamento: 'permuta' }), 'Permuta');
  assert.strictEqual(C.seloPagamento({ pagamento: 'parte_permuta' }), 'Permuta em parte');
  assert.strictEqual(C.seloPagamento({ pagamento: 'sem_cobranca' }), 'Sem cobrança no Omie');
  assert.strictEqual(C.seloPagamento({ pagamento: 'sem_cobranca', fora_motivo: 'entrega' }), '');
  assert.strictEqual(C.seloPagamento({}), '');
  const v = (numero_pedido, valor_total, pagamento, permuta_valor) => ({ numero_pedido, valor_total, pagamento, permuta_valor });
  const lista = [v('1', 100, 'permuta', 100), v('2', 300, 'parte_permuta', 400), v('2', 300, 'parte_permuta', 400), v('3', 50, 'parte_permuta', 80),
    v('4', 70, 'sem_cobranca'), v('5', 90, null)];
  assert.deepStrictEqual(C.permuta(lista), { valor: 550, semValor: 0 });
  assert.strictEqual(C.textoPermuta(lista, (x) => 'R$ ' + x), 'inclui R$ 550 em permuta');
  assert.strictEqual(C.textoPermuta([v('9', 70, 'parte_permuta', null)], String), '1 venda(s) com permuta sem valor informado');
  assert.strictEqual(C.textoPermuta([v('5', 90, null)], String), '');
});

test('permuta em proposta entregue em partes: selo e valor pela soma dos envios', () => {
  const v = (valor_total) => ({ numero_pedido: '1', etapa: '60', valor_total, pagamento: 'parte_permuta', permuta_valor: 300 });
  const total = C.totalPorProposta([v(200), v(400)]).get('1');
  assert.strictEqual(total, 600);
  assert.strictEqual(C.seloPagamento(v(200), total), 'Permuta em parte');
  assert.deepStrictEqual([C.permutaDoEnvio(v(200), total), C.permutaDoEnvio(v(400), total)], [100, 200]);
  assert.strictEqual(C.permuta([v(200), v(400)]).valor, 300);
  assert.strictEqual(C.seloPagamento(v(300), 300), 'Permuta');
  assert.strictEqual(C.permutaDoEnvio({ valor_total: 50, pagamento: null }, 50), 0);
});

test('empresa do grupo: vale como venda, não conta para a meta, e a tela diz quanto', () => {
  assert.strictEqual(C.doGrupo('Escamax - Filial Teste'), true);
  assert.strictEqual(C.doGrupo('Outra Escamax'), false);
  const venda = { etapa: '60', valor_total: 10, grupo: true };
  assert.strictEqual(C.valida(venda), true);
  assert.strictEqual(C.contaNaMeta(venda), false);
  assert.strictEqual(C.contaNaMeta({ ...venda, grupo: false }), true);
  assert.strictEqual(C.textoGrupo([venda, { valor_total: 5 }], (x) => 'R$ ' + x), 'inclui R$ 10 de empresas do grupo, fora da meta');
  assert.strictEqual(C.textoGrupo([{ valor_total: 5 }], String), '');
});

test('próxima meta: a primeira depois do mês, atravessando o ano', () => {
  const m = [{ ano: 2032, mes: 2, tipo: 'total', chave: '', valor: 9 }, { ano: 2032, mes: 1, tipo: 'total', chave: '', valor: '8' }, { ano: 2032, mes: 1, tipo: 'vendedor', chave: '7', valor: 0 }];
  assert.deepStrictEqual(C.proximaMeta(m, 2031, 12, 'total', ''), m[1]);
  assert.strictEqual(C.proximaMeta(m, 2032, 2, 'total', ''), null);
  assert.strictEqual(C.proximaMeta(m, 2031, 12, 'vendedor', '7'), null);
});

test('desafio: aparece ao lado da meta, nunca no lugar dela', () => {
  assert.deepStrictEqual(C.desafioDe(60, 120, 100), { valor: 120, pct: 0.5, falta: 60 });
  assert.strictEqual(C.desafioDe(130, 120, 100).falta, 0);
  assert.strictEqual(C.desafioDe(60, 120, 0), null, 'sem meta não há desafio');
  assert.strictEqual(C.desafioDe(60, 0, 100), null);
  assert.strictEqual(C.desafioDe(60, 90, 100), null, 'abaixo da meta (ex.: período com mês sem desafio) não aparece');
});
