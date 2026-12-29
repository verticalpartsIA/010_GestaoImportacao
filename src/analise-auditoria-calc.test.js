const test = require('node:test');
const assert = require('node:assert');
const A = require('./analise-auditoria-calc.js');

// Dados inventados.
const dossies = new Map([
  ['D1', { id: 'D1', client_name: 'Comercial Exemplo Ltda', status_master: 'Instalação', equipamento_entregue: false, cliente_id: 'c1' }],
  ['D2', { id: 'D2', client_name: 'Outra Empresa Teste S.A.', status_master: 'Entregue', equipamento_entregue: true, cliente_id: null }],
]);

test('montador: só parcela aberta em obra com o Diário incompleto', () => {
  const p = (dossier_id, valor, extra = {}) => ({ dossier_id, valor_a_pagar: valor, pago: false, fonte: 'empresa', empresa_id: 'e1', data_previsao: '2026-03-01', ...extra });
  const diario = [{ dossier_id: 'D1', flegado: true, flegado_em: '2026-02-01T10:00:00Z' }, { dossier_id: 'D1', flegado: false }, { dossier_id: 'D1', flegado: false, aplica: false }, { dossier_id: 'D2', flegado: true }];
  const completa = (linhas) => linhas.filter((l) => l.aplica !== false).every((l) => l.flegado);
  const r = A.montadores([p('D1', 100), p('D1', 50), p('D2', 999), p(null, 7), p('D1', 999, { pago: true }), p('D1', 999, { fonte: 'colaborador' })], diario, dossies, new Map([['e1', 'Montadora Teste']]), completa);
  assert.deepEqual([r.total, r.linhas.length, r.linhas[0].feitos, r.linhas[0].itens, r.linhas[0].ultimo, r.semObra], [150, 1, 1, 2, '2026-02-01', 7]);
});

test('vencido com obra: pelo código do Omie e, sem ele, pelo nome marcado', () => {
  const v = (codigo_cliente, cliente, valor) => ({ codigo_cliente, cliente, valor, vencimento: '2026-01-10' });
  const r = A.vencidosComObra([v(1, 'Qualquer nome', 10), v(1, 'Qualquer nome', 5), v(2, 'OUTRA EMPRESA TESTE', 8), v(3, 'Sem obra nenhuma', 99)], dossies, new Map([['c1', 1]]));
  assert.deepEqual(r.linhas.map((l) => [l.valor, l.porNome]), [[15, false], [8, true]]);
  assert.equal(r.obrasSemCliente, 1);
});

test('embarques: datas que não combinam com a etapa', () => {
  const e = (nome_embarque, status_etapa, extra) => ({ nome_embarque, status_etapa, ...extra });
  const r = A.embarques([
    e('1', 'Produção', {}), e('2', 'Desembaraço', { etd_atual: '2026-11-20', eta_atual: '2026-10-13' }),
    e('3', 'Embarque', { etd_atual: '2026-12-01', eta_atual: '2027-02-01' }), e('4', 'Pagamento', { eta_atual: '2026-12-31' }),
    e('5', 'Produção', { arquivado: true }),
  ], '2026-12-29');
  assert.deepEqual(r.map((l) => l.nome), ['1', '2', '4']);
  assert.match(r[1].motivos, /anterior à saída.*sem declaração/);
});

test('entrega sem marcação', () => {
  const r = A.entregas(dossies);
  assert.deepEqual([r.instalacao.sem.length, r.instalacao.total, r.entregue.sem.length, r.entregue.total], [1, 1, 0, 1]);
});

test('pontos do Omie do ano', () => {
  const r = A.pontosOmie({ ano: 2026, dre: { semCusto: 3, semLinha: 0 },
    notas: [{ inutilizada: true, tipo_nf: '1', data: '2026-01-01', valor: 4 }, { inutilizada: true, tipo_nf: '1', data: '2025-01-01', valor: 9 }],
    lancamentos: [{ categoria: '1.04.01', natureza: 'P', valor: -20, data: '2026-02-01' }, { categoria: '1.04.01', natureza: 'R', valor: 50, data: '2026-02-01' }] });
  assert.deepEqual([r.inutilizadas, r.pagoComoAdiantamentoDeCliente], [{ qtd: 1, valor: 4 }, { qtd: 1, valor: 20 }]);
});
