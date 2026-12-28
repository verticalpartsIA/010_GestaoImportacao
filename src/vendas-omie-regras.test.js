const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const carregar = () => import(pathToFileURL(path.join(__dirname, '../supabase/functions/sync-vendas-omie/regras.mjs')).href);

test('dia da venda é a data de liberação escrita na observação', async () => {
  const { dataLiberacao } = await carregar();
  assert.strictEqual(dataLiberacao('ALMOX: separado 04/12/26|03/12/2026 - Fulano - Liberação de proposta', '2026-12-24'), '2026-12-03');
  assert.strictEqual(dataLiberacao('Liberação em 30/12', '2027-01-05'), '2026-12-30');
  assert.strictEqual(dataLiberacao('Liberação em 31/02/2026', '2026-12-24'), null);
  assert.strictEqual(dataLiberacao('sem data aqui', '2026-12-24'), null);
});

test('registro do Omie vira venda com o total dos itens que têm quantidade', async () => {
  const { montarVenda } = await carregar();
  const pedido = {
    cabecalho: { codigo_pedido: 1, numero_pedido: '100', etapa: '70', codigo_cliente: 9 },
    infoCadastro: { dInc: '09/12/2026', dFat: '15/12/2026', cancelado: 'N' },
    informacoes_adicionais: { codVend: 7 },
    det: [
      { produto: { codigo: 'X', quantidade: 2, valor_total: 10.5, codigo_produto: 3 } },
      { produto: { codigo: 'Y', quantidade: 0, valor_total: 99 } },
    ],
  };
  const { venda, itens } = montarVenda(pedido, '2026-12-24');
  assert.strictEqual(venda.valor_total, 10.5);
  assert.strictEqual(venda.data_venda, '2026-12-09'); // inclusão, não o faturamento
  assert.strictEqual(itens.length, 1);
  const com = (obs) => montarVenda({ ...pedido, observacoes: { obs_venda: obs } }, '2026-12-24').venda.data_venda;
  assert.strictEqual(com('Liberação 10/12/2026'), '2026-12-10');
  assert.strictEqual(com('Liberação 26/11/2502'), '2026-12-09'); // ano digitado errado
});

test('envios parciais contam todos no dia da venda, e repetir não muda nada', async () => {
  const { datasDaVenda } = await carregar();
  const r = (numero_pedido, data_venda, data_origem, cancelado = false) => ({ numero_pedido, data_venda, data_origem, cancelado });
  const entrada = [
    r('1', '2026-09-20', 'inclusao'), // proposta original: criada antes da venda
    r('1', '2026-12-01', 'parcial'), r('1', '2026-09-25', 'parcial'),
    r('2', '2026-12-04', 'parcial'), r('2', '2026-12-03', 'liberacao'),
    r('3', '2026-12-10', 'inclusao'), r('3', '2026-11-01', 'liberacao', true),
  ];
  const saida = datasDaVenda(entrada);
  assert.deepStrictEqual(saida.map((x) => x.data_venda),
    ['2026-09-25', '2026-09-25', '2026-09-25', '2026-12-03', '2026-12-03', '2026-12-10', '2026-12-10']);
  assert.deepStrictEqual(datasDaVenda(saida), saida);
});

test('liberação sem ano usa o ano da inclusão do pedido, não o de hoje', async () => {
  const { montarVenda, dataLiberacao } = await import('../supabase/functions/sync-vendas-omie/regras.mjs');
  const venda = (dInc, obs, hoje) => montarVenda({ cabecalho: { codigo_pedido: 1 }, infoCadastro: { dInc }, observacoes: { obs_venda: obs } }, hoje).venda.data_venda;
  assert.strictEqual(venda('02/01/2025', 'Liberação 03/01', '2026-12-25'), '2025-01-03');
  assert.strictEqual(venda('10/03/2025', 'Liberação 20/05', '2026-12-25'), '2025-05-20');
  assert.strictEqual(venda('20/12/2025', 'Liberação 05/01', '2026-12-25'), '2026-01-05');
  assert.strictEqual(venda('02/01/2026', 'Liberação 30/12', '2026-01-10'), '2025-12-30');
  assert.strictEqual(dataLiberacao('Liberação 20/12', '2026-01-05'), '2025-12-20');
});

test('hojeBrasilia e diasAntes: fuso de Brasília, nunca UTC', async () => {
  const { hojeBrasilia, diasAntes } = await carregar();
  // 02h UTC de 25/12 = 23h de Brasília do dia 24 (UTC-3): "hoje" tem que ser 24, não 25.
  assert.strictEqual(hojeBrasilia(Date.UTC(2026, 11, 25, 2, 0, 0)), '2026-12-24');
  // 04h UTC de 25/12 = 01h de Brasília do dia 25: já virou o dia.
  assert.strictEqual(hojeBrasilia(Date.UTC(2026, 11, 25, 4, 0, 0)), '2026-12-25');
  assert.strictEqual(diasAntes('2026-12-25', 3), '2026-12-22');
  assert.strictEqual(diasAntes('2027-01-01', 3), '2026-12-29'); // cruza virada de ano
  assert.strictEqual(diasAntes('2026-03-01', 1), '2026-02-28'); // fevereiro não bissexto
});

test('proposta comercial do Omie (etapa 00) vira linha de crm_propostas_omie — CRM Fase 6A (issue #1554)', async () => {
  const { montarPropostaOmie } = await carregar();
  const pedido = {
    cabecalho: { codigo_pedido: 42, numero_pedido: '900', etapa: '00', codigo_cliente: 9 },
    infoCadastro: { dInc: '10/12/2026', dAlt: '15/12/2026', cancelado: 'N' },
    informacoes_adicionais: { codVend: 603461175 },
    det: [
      { produto: { quantidade: 2, valor_total: 10.5 } },
      { produto: { quantidade: 0, valor_total: 99 } }, // quantidade 0 não entra na soma
    ],
  };
  const p = montarPropostaOmie(pedido, '2026-12-24');
  assert.strictEqual(p.codigo_pedido, 42);
  assert.strictEqual(p.numero_pedido, '900');
  assert.strictEqual(p.etapa, '00');
  assert.strictEqual(p.cancelado, false);
  assert.strictEqual(p.data_emissao, '2026-12-10');
  assert.strictEqual(p.data_alteracao, '2026-12-15');
  assert.strictEqual(p.codigo_cliente, 9);
  assert.strictEqual(p.vendedor_codigo, 603461175);
  assert.strictEqual(p.valor_total, 10.5);
});

test('proposta do Omie sem dInc/dAlt/vendedor/cliente: usa hoje e deixa nulo o que falta', async () => {
  const { montarPropostaOmie } = await carregar();
  const p = montarPropostaOmie({ cabecalho: { codigo_pedido: 1, numero_pedido: '1', etapa: '00' }, infoCadastro: {} }, '2026-12-24');
  assert.strictEqual(p.data_emissao, '2026-12-24');
  assert.strictEqual(p.data_alteracao, null);
  assert.strictEqual(p.codigo_cliente, null);
  assert.strictEqual(p.vendedor_codigo, null);
  assert.strictEqual(p.valor_total, 0);
});

test('propostasOmieFaltantes: cria o espelho de quem virou venda sem nunca ter passado pela etapa "00" neste sync (issue #1559, achado 5a)', async () => {
  const { propostasOmieFaltantes } = await carregar();
  const pedido100 = {
    cabecalho: { codigo_pedido: 1, numero_pedido: '100', etapa: '70', codigo_cliente: 9 },
    infoCadastro: { dInc: '01/12/2026', cancelado: 'N' },
    informacoes_adicionais: { codVend: 7 },
    det: [{ produto: { quantidade: 2, valor_total: 50 } }],
  };
  const pedido200 = {
    cabecalho: { codigo_pedido: 2, numero_pedido: '200', etapa: '70', codigo_cliente: 3 },
    infoCadastro: { dInc: '02/12/2026', cancelado: 'N' },
    informacoes_adicionais: { codVend: 8 },
    det: [{ produto: { quantidade: 1, valor_total: 30 } }],
  };
  const vendidas = [
    { numero_pedido: '100', data_venda: '2026-12-05' },
    { numero_pedido: '200', data_venda: '2026-12-06' },
    { numero_pedido: '300', data_venda: '2026-12-07' }, // sem pedido correspondente nesta página: ignorado
  ];
  // '200' já existe em crm_propostas_omie (leitura anterior) — não entra no backfill.
  const faltantes = propostasOmieFaltantes([pedido100, pedido200], vendidas, ['200'], '2026-12-24');
  assert.strictEqual(faltantes.length, 1);
  assert.strictEqual(faltantes[0].numero_pedido, '100');
  assert.strictEqual(faltantes[0].codigo_pedido, 1);
  assert.strictEqual(faltantes[0].convertida, true);
  assert.strictEqual(faltantes[0].data_conversao, '2026-12-05');
  assert.strictEqual(faltantes[0].valor_total, 50);
});

test('propostasOmieFaltantes: 2 parciais do mesmo número geram só 1 linha de backfill, não 2', async () => {
  const { propostasOmieFaltantes } = await carregar();
  const pedido = {
    cabecalho: { codigo_pedido: 1, numero_pedido: '100', etapa: '70', codigo_cliente: 9 },
    infoCadastro: { dInc: '01/12/2026', cancelado: 'N' },
    informacoes_adicionais: { codVend: 7 },
    det: [{ produto: { quantidade: 2, valor_total: 50 } }],
  };
  const vendidas = [
    { numero_pedido: '100', data_venda: '2026-12-05' },
    { numero_pedido: '100', data_venda: '2026-12-09' }, // 2ª parcial da mesma proposta
  ];
  const faltantes = propostasOmieFaltantes([pedido], vendidas, [], '2026-12-24');
  assert.strictEqual(faltantes.length, 1);
  assert.strictEqual(faltantes[0].data_conversao, '2026-12-05'); // a primeira venda vista, não a última
});

test('liberação digitada errada: zero a mais no mês, ano seguinte, depois da nota ou no futuro', async () => {
  const { montarVenda } = await import('../supabase/functions/sync-vendas-omie/regras.mjs');
  const venda = (dInc, dFat, obs) => montarVenda({ cabecalho: { codigo_pedido: 1 }, infoCadastro: { dInc, dFat }, observacoes: { obs_venda: obs } }, '2026-12-25').venda.data_venda;
  assert.strictEqual(venda('27/11/2026', '04/12/2026', '03/012/2026 - Fulano - Liberação de proposta'), '2026-12-03');
  assert.strictEqual(venda('13/11/2025', '12/02/2026', 'Proposta Liberada dia 17/12/2026'), '2025-11-13');
  assert.strictEqual(venda('01/12/2026', '', 'Liberação 30/12/2026'), '2026-12-01');
  assert.strictEqual(venda('01/12/2026', '03/12/2026', 'Liberação 03/12/2026'), '2026-12-03');
});

/* Vendas contadas uma vez, no mês da proposta original (27/12/2026). */
const pedidoCom = ({ numero = '30200', cfop = '5.102', semCobranca = false, contrato = '', nota = '', obs = '' }) => ({
  cabecalho: { codigo_pedido: 1, numero_pedido: numero, etapa: '70' },
  informacoes_adicionais: { numero_contrato: contrato, dados_adicionais_nf: nota }, observacoes: { obs_venda: obs },
  det: [{ produto: { quantidade: 1, valor_total: 100, cfop }, inf_adic: { nao_gerar_financeiro: semCobranca ? 'S' : 'N' } }],
});
const registro = (extra) => ({ numero_pedido: '30100', etapa: '70', cancelado: false, devolvido: false, data_venda: '2026-08-05', codigo_cliente: 9, valor_total: 100, ...extra });
const vendaNova = { numero_pedido: '30200', codigo_cliente: 9, valor_total: 100, data_venda: '2026-12-10', data_origem: 'inclusao', numero_origem: null, fora_motivo: null };

test('propostas citadas: contrato, nota e observação, sem a própria nem outros números', async () => {
  const { vinculoDoPedido } = await carregar();
  const citadas = (p) => vinculoDoPedido(pedidoCom(p)).citadas;
  assert.deepStrictEqual(citadas({ contrato: '30100 | 706' }), ['30100']);
  assert.deepStrictEqual(citadas({ contrato: '540 D 30100 MX/2026' }), ['30100']);
  assert.deepStrictEqual(citadas({ nota: 'Proposta Comercial n°30100/30200.' }), ['30100']);
  assert.deepStrictEqual(citadas({ nota: 'Proposta Comercial n° 30150 - SUBSTITUIÇÃO DA PROPOSTA 30100' }), ['30100', '30150']);
  assert.deepStrictEqual(citadas({ obs: 'Dados da Obra: CEP: 88801-505|Proposta Comercial/Contrato: 30100 - 736 C' }), ['30100']);
  assert.deepStrictEqual(citadas({ nota: 'Proposta Comercial n° 30200' }), []);
});

test('pedido de entrega (sem cobrança própria no Omie) fica fora da conta', async () => {
  const { vinculoDoPedido, aplicarVinculo } = await carregar();
  const r = aplicarVinculo(vendaNova, vinculoDoPedido(pedidoCom({ cfop: '5.117', semCobranca: true, contrato: '30100 | 1004' })), new Map());
  assert.strictEqual(r.fora_motivo, 'entrega');
  assert.strictEqual(r.numero_origem, '30100');
});

test('simples faturamento ou substituição de uma venda ainda válida não conta de novo', async () => {
  const { vinculoDoPedido, aplicarVinculo } = await carregar();
  const por = new Map([['30100', [registro({ valor_total: 99.5 })]]]);
  const aplicar = (p, mapa = por) => aplicarVinculo(vendaNova, vinculoDoPedido(pedidoCom(p)), mapa);
  assert.strictEqual(aplicar({ cfop: '6.922', nota: 'Proposta Comercial n° 30100' }).fora_motivo, 'repetida');
  assert.strictEqual(aplicar({ obs: 'Essa proposta está substituindo a NF 1.', nota: 'Proposta Comercial n°30100/30200' }).fora_motivo, 'repetida');
  assert.strictEqual(aplicar({ cfop: '6.922', nota: 'Proposta Comercial n° 30100' }, new Map([['30100', [registro({ valor_total: 500 })]]])).fora_motivo, null); // valor não bate
});

test('nota refeita ou entrega de outra parte da venda conta no mês da original', async () => {
  const { vinculoDoPedido, aplicarVinculo, datasDaVenda } = await carregar();
  const aplicar = (p, original) => aplicarVinculo(vendaNova, vinculoDoPedido(pedidoCom(p)), new Map([['30100', [registro(original)]]]));
  for (const original of [{ cancelado: true }, { devolvido: true }]) {
    const r = aplicar({ nota: 'Proposta Comercial n° 30100' }, original);
    assert.strictEqual(r.data_venda, '2026-08-05');
    assert.strictEqual(r.fora_motivo, null);
    assert.strictEqual(datasDaVenda([r, { ...vendaNova, data_origem: 'liberacao' }])[1].data_venda, '2026-08-05'); // vale para todos os envios
  }
  assert.strictEqual(aplicar({ obs: 'Proposta referente a entrega.|Proposta Comercial/Contrato: 30100' }, { valor_total: 700 }).data_venda, '2026-08-05');
});

test('citar uma proposta antiga válida, sem outro sinal, é texto copiado: venda nova', async () => {
  const { vinculoDoPedido, aplicarVinculo } = await carregar();
  const r = aplicarVinculo(vendaNova, vinculoDoPedido(pedidoCom({ nota: 'Proposta Comercial nº30100' })), new Map([['30100', [registro()]]]));
  assert.deepStrictEqual(r, vendaNova);
});

test('pagamento que cita o próprio pedido de entrega: a venda é o pagamento, e só um dos dois conta', async () => {
  const { vinculoDoPedido, aplicarVinculo } = await carregar();
  const entrega = registro({ fora_motivo: 'entrega', numero_origem: '30200' });
  const pagamento = vinculoDoPedido(pedidoCom({ cfop: '6.922', nota: 'Proposta Comercial n° 30100' }));
  for (const e of [entrega, { ...entrega, numero_origem: null }, { ...entrega, numero_origem: '30050' }]) { // 30050: fora do banco
    const r = aplicarVinculo(vendaNova, pagamento, new Map([['30100', [e]]]));
    assert.strictEqual(r.fora_motivo, null);
    assert.strictEqual(r.data_venda, '2026-08-05');
  }
  /* A entrega é de outra venda que já conta: aí o novo pedido repete essa outra. */
  const r = aplicarVinculo(vendaNova, pagamento, new Map([['30100', [{ ...entrega, numero_origem: '30050' }]], ['30050', [registro({ numero_pedido: '30050' })]]]));
  assert.strictEqual(r.fora_motivo, 'repetida');
  /* Sem sinal de pagamento, substituição ou entrega, citar a entrega continua sem efeito. */
  assert.deepStrictEqual(aplicarVinculo(vendaNova, vinculoDoPedido(pedidoCom({ nota: 'Proposta Comercial n° 30100' })), new Map([['30100', [entrega]]])), vendaNova);
});

/* Venda direta sem cobrança: `cat` = categoria do item no Omie (1.01.90 = equipamento). */
const semCobrar = ({ cat = '1.01.90', cfop = '6.108', nao = 'S', ...p } = {}) => {
  const x = pedidoCom({ cfop, semCobranca: nao === 'S', ...p });
  x.det.forEach((d) => { d.inf_adic = { ...d.inf_adic, nao_gerar_financeiro: nao, codigo_categoria_item: cat }; });
  return x;
};

test('venda paga em permuta conta; entrega, troca e reposição sem cobrança continuam fora', async () => {
  const { vinculoDoPedido, aplicarVinculo } = await carregar();
  const fora = (p) => aplicarVinculo(vendaNova, vinculoDoPedido(p), new Map()).fora_motivo;
  assert.strictEqual(fora(semCobrar({ nota: 'VENDA CONFORME CONTRATO DE PERMUTA' })), null);
  assert.strictEqual(fora(semCobrar({ cat: '1.01.01', nota: 'Pago em permuta' })), null);
  assert.strictEqual(fora(semCobrar()), null); // equipamento em venda direta, sem dizer o motivo
  assert.strictEqual(fora(semCobrar({ cat: '1.01.01', cfop: '5.101' })), 'entrega'); // peças trocadas
  assert.strictEqual(fora(semCobrar({ cat: '1.01.83', cfop: '5.102', nota: 'Proposta Comercial 30100' })), 'entrega'); // reposição
  assert.strictEqual(fora(semCobrar({ cfop: '6.102', contrato: '30100/2026' })), 'entrega'); // cita a venda que entrega
  for (const cfop of ['5.116', '6.117', '5.917', '6.922']) assert.strictEqual(fora(semCobrar({ cfop, nota: 'permuta' })), 'entrega', cfop);
});

test('pagamento: só chama de permuta quando o pedido diz', async () => {
  const { pagamentoDoPedido } = await carregar();
  assert.deepStrictEqual(pagamentoDoPedido(semCobrar({ nota: 'Contrato de permuta de 02/02/2020' }), 100), { pagamento: 'permuta', permuta_valor: 100 });
  assert.deepStrictEqual(pagamentoDoPedido(semCobrar(), 100), { pagamento: 'sem_cobranca', permuta_valor: null });
  assert.deepStrictEqual(pagamentoDoPedido(semCobrar({ nao: 'N' }), 100), { pagamento: null, permuta_valor: null });
  const parte = (obs, total) => pagamentoDoPedido(semCobrar({ nao: 'N', obs }), total);
  assert.deepStrictEqual(parte('Permuta: R$ 1.500,50 - Parcelas: R$ 200,00', 3000), { pagamento: 'parte_permuta', permuta_valor: 1500.5 });
  assert.deepStrictEqual(parte('Total R$ 3.000,00 | Permuta R$ 700,00 | Aditivo R$ 9,00', 3000), { pagamento: 'parte_permuta', permuta_valor: 700 });
  /* O valor escrito é da proposta: num envio menor que ele, a função não corta nem chama de permuta inteira. */
  assert.deepStrictEqual(parte('Permuta: R$ 3.000,00', 3000), { pagamento: 'parte_permuta', permuta_valor: 3000 });
  assert.deepStrictEqual(parte('Permuta: R$ 3.000,00', 1000), { pagamento: 'parte_permuta', permuta_valor: 3000 });
  assert.deepStrictEqual(parte('Contrato de permuta de 02/02/2020', 3000), { pagamento: 'parte_permuta', permuta_valor: null });
  assert.deepStrictEqual(parte('verificar permutação', 3000), { pagamento: null, permuta_valor: null });
});
