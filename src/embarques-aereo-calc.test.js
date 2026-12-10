const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'embarques-aereo-calc.js'), 'utf8'), ctx);
const C = ctx.window.EmbAereoCalc;
const j = (x) => JSON.parse(JSON.stringify(x));

/* ---- Regimes, etapas e abas ---- */
test('courier — etapas curtas e sem as abas Aduaneiro e Faturamento', () => {
  assert.deepEqual(j(C.etapasDoRegime('courier')), ['Cotação', 'Contratado', 'Em trânsito', 'Entregue']);
  assert.deepEqual(j(C.abasDoRegime('courier')), ['identificacao', 'pagamentos', 'frete', 'embarque', 'entrega']);
  assert.equal(C.etapaPadrao('courier'), 'Cotação');
});
test('formal — as seis etapas do marítimo e as sete abas', () => {
  assert.deepEqual(j(C.etapasDoRegime('formal')), ['Pagamento', 'Produção', 'Embarque', 'Desembaraço', 'Entrega', 'Concluído']);
  assert.equal(C.abasDoRegime('formal').length, 7);
  assert.ok(C.abasDoRegime('formal').includes('aduaneiro') && C.abasDoRegime('formal').includes('faturamento'));
});
test('aba pedida pela URL que não existe no regime cai em identificação', () => {
  assert.equal(C.abaValida('courier', 'aduaneiro'), 'identificacao');
  assert.equal(C.abaValida('courier', 'frete'), 'frete');
  assert.equal(C.abaValida('formal', 'aduaneiro'), 'aduaneiro');
  assert.equal(C.abaValida('formal', 'qualquer-coisa'), 'identificacao');
});
test('trocar o regime nunca deixa etapa inválida', () => {
  assert.equal(C.ajustarEtapa('courier', 'Desembaraço'), 'Cotação');
  assert.equal(C.ajustarEtapa('formal', 'Em trânsito'), 'Pagamento');
  assert.equal(C.ajustarEtapa('formal', 'Embarque'), 'Embarque');
  assert.equal(C.ehFinal('formal', 'Concluído'), true);
  assert.equal(C.ehFinal('courier', 'Entregue'), true);
  assert.equal(C.ehFinal('courier', 'Concluído'), false);
});

/* ---- IATA ---- */
test('IATA — 3 letras, normaliza minúscula e espaço', () => {
  assert.equal(C.normalizarIata(' gru '), 'GRU');
  assert.equal(C.normalizarIata('mia123'), 'MIA');
  assert.equal(C.iataValido('GRU'), true);
  assert.equal(C.iataValido('gr'), false);
  assert.equal(C.iataValido('GRU1'), false);
});

/* ---- Cotações ---- */
test('cotações — só uma contratada: marcar outra troca, clicar de novo desmarca', () => {
  let l = [{ id: 'A', contratada: false }, { id: 'B', contratada: false }, { id: 'C', contratada: false }];
  l = C.marcarContratada(l, 'A'); assert.deepEqual(l.map((c) => c.contratada), [true, false, false]);
  l = C.marcarContratada(l, 'B'); assert.deepEqual(l.map((c) => c.contratada), [false, true, false]);
  l = C.marcarContratada(l, 'B'); assert.deepEqual(l.map((c) => c.contratada), [false, false, false]);
  assert.equal(C.contratada(l), null);
});
test('cotações — sem limite de quatro e normaliza o que veio do banco (duas contratadas viram uma)', () => {
  const raw = Array.from({ length: 6 }, (_, i) => ({ id: 'X' + i, contratada: i < 2, valor: 100 + i, moeda: 'USD' }));
  const n = C.normalizarCotacoes(raw);
  assert.equal(n.length, 6);
  assert.equal(n.filter((c) => c.contratada).length, 1);
  assert.equal(n[0].contratada, true);
  assert.deepEqual(j(C.normalizarCotacoes(null)), []);
  assert.deepEqual(j(C.normalizarCotacoes('lixo')), []);
});
test('cotação contratada preenche transportadora, valor e moeda do embarque', () => {
  const l = [{ id: 'A', transportadora: 'DHL', fornecedor_id: 'f1', valor: '1.234,50', moeda: 'USD', contratada: true }, { id: 'B', transportadora: 'FedEx', valor: 900, moeda: 'USD', contratada: false }];
  assert.deepEqual(j(C.aplicarContratada(l)), { transportadora: 'DHL', transportadora_id: 'f1', valor_frete: 1234.5, moeda_frete: 'USD' });
  assert.equal(C.aplicarContratada([{ id: 'B', contratada: false }]), null);
});
test('menor valor só entre cotações da mesma moeda e com 2 ou mais', () => {
  const l = [{ id: 'A', valor: 500, moeda: 'USD' }, { id: 'B', valor: 420, moeda: 'USD' }, { id: 'C', valor: 100, moeda: 'BRL' }];
  assert.deepEqual(j(C.menoresPorMoeda(l)), { USD: 'B' });
  assert.deepEqual(j(C.menoresPorMoeda([{ id: 'A', valor: 5, moeda: 'USD' }])), {});
});
test('número — aceita pt-BR e ponto; vazio e lixo viram null, nunca 0', () => {
  assert.equal(C.num('1.200,50'), 1200.5);
  assert.equal(C.num('1200.5'), 1200.5);
  assert.equal(C.num(''), null);
  assert.equal(C.num('abc'), null);
  assert.equal(C.num(0), 0);
});

/* ---- Limite do courier ---- */
test('courier com P.I. acima de USD 3.000 avisa; no limite ou abaixo não', () => {
  assert.equal(C.alertaLimiteCourier('courier', [{ valor_total: 3500, moeda: 'USD' }]).nivel, 'aviso');
  assert.equal(C.alertaLimiteCourier('courier', [{ valor_total: 3000, moeda: 'USD' }]), null);
  assert.equal(C.alertaLimiteCourier('courier', [{ valor_total: 1000, moeda: 'USD' }]), null);
});
test('limite — soma P.I. em USD, avisa que não conferiu as de outra moeda e ignora formal e sem P.I.', () => {
  assert.equal(C.alertaLimiteCourier('courier', [{ valor_total: 2000, moeda: 'USD' }, { valor_total: 1500, moeda: 'USD' }]).nivel, 'aviso');
  const ind = C.alertaLimiteCourier('courier', [{ valor_total: 500, moeda: 'USD' }, { valor_total: 99999, moeda: 'EUR' }]);
  assert.equal(ind.nivel, 'indeterminado');
  assert.match(ind.msg, /EUR/);
  assert.equal(C.alertaLimiteCourier('formal', [{ valor_total: 99999, moeda: 'USD' }]), null);
  assert.equal(C.alertaLimiteCourier('courier', []), null);
});

/* ---- Vínculo com P.I. ---- */
test('avisa P.I. já em embarque marítimo ou em outro aéreo; a ligação com o próprio embarque não é aviso', () => {
  const pis = [{ id: 'p1', numero_pi: 'PI-1', embarque_id: 'mar1' }, { id: 'p2', numero_pi: 'PI-2' }, { id: 'p3', numero_pi: 'PI-3' }];
  const msgs = C.avisosVinculo(pis, { p2: 'aer9', p3: 'aer1' }, 'aer1');
  assert.equal(msgs.length, 2);
  assert.match(msgs[0], /PI-1.*marítimo/);
  assert.match(msgs[1], /PI-2.*outro embarque aéreo/);
  assert.deepEqual(j(C.avisosVinculo([], {}, 'x')), []);
});

/* ---- Validação ---- */
const base = { nome: 'Peças urgentes', regime: 'courier', status_etapa: 'Cotação' };
test('validação — nome, regime e etapa do regime são obrigatórios', () => {
  assert.deepEqual(j(C.validar(base).erros), []);
  assert.ok(C.validar({ ...base, nome: '  ' }).erros.some((e) => /nome/i.test(e)));
  assert.ok(C.validar({ ...base, regime: '' }).erros.some((e) => /regime/i.test(e)));
  assert.ok(C.validar({ ...base, status_etapa: 'Desembaraço' }).erros.some((e) => /não existe no regime Courier/.test(e)));
});
test('validação — IATA inválido, número negativo e inteiro de volumes', () => {
  assert.ok(C.validar({ ...base, aeroporto_origem: 'GR' }).erros.some((e) => /IATA/.test(e)));
  assert.deepEqual(j(C.validar({ ...base, aeroporto_origem: 'gru' }).erros), []);
  assert.ok(C.validar({ ...base, peso_bruto_kg: '-5' }).erros.some((e) => /Peso bruto.*negativo/.test(e)));
  assert.ok(C.validar({ ...base, volumes: 'x' }).erros.some((e) => /volumes/i.test(e)));
  assert.ok(C.validar({ ...base, numero_cotacao: 12.5 }).erros.some((e) => /cotação/i.test(e)));
});
test('validação — ETA antes do ETD é aviso, não erro', () => {
  const v = C.validar({ ...base, etd_atual: '2026-12-10', eta_atual: '2026-12-05' });
  assert.deepEqual(j(v.erros), []);
  assert.equal(v.avisos.length, 1);
});

/* ---- Payload ---- */
test('payload — só colunas da tabela, vazio vira null, números e IATA normalizados', () => {
  const p = C.montarPayload({ ...base, awb: ' 123-45678901 ', peso_bruto_kg: '12,5', volumes: '3', aeroporto_origem: 'gru', numero_cotacao: '', etd_atual: '', pi_ids: ['x'], id: 'zzz', excluido_em: 'x' });
  assert.equal(p.awb, '123-45678901');
  assert.equal(p.peso_bruto_kg, 12.5);
  assert.equal(p.volumes, 3);
  assert.equal(p.aeroporto_origem, 'GRU');
  assert.equal(p.numero_cotacao, null);
  assert.equal(p.etd_atual, null);
  assert.ok(!('pi_ids' in p) && !('id' in p) && !('excluido_em' in p));
});
test('payload — a contratada manda nos campos de frete e a etapa inválida volta ao padrão', () => {
  const p = C.montarPayload({ ...base, status_etapa: 'Concluído', valor_frete: 1, cotacoes_frete: [{ id: 'A', transportadora: 'DHL', valor: '2.000,00', moeda: 'BRL', contratada: true }] });
  assert.equal(p.status_etapa, 'Cotação');
  assert.equal(p.transportadora, 'DHL');
  assert.equal(p.valor_frete, 2000);
  assert.equal(p.moeda_frete, 'BRL');
  assert.equal(p.cotacoes_frete[0].valor, 2000);
});
test('payload — mudar o regime NÃO apaga dado do outro regime (duimp e canal do formal ficam)', () => {
  const p = C.montarPayload({ ...base, duimp: '25BR123', canal_parametrizacao: 'Verde', valor_faturamento_rs: '1.000,00' });
  assert.equal(p.duimp, '25BR123');
  assert.equal(p.canal_parametrizacao, 'Verde');
  assert.equal(p.valor_faturamento_rs, 1000);
  assert.equal(C.montarPayload({ ...base, canal_parametrizacao: 'Roxo' }).canal_parametrizacao, null);
});

/* ---- Apresentação ---- */
test('datas — hoje no fuso local e formato sem passar por Date', () => {
  assert.equal(C.hojeISO(new Date(2026, 11, 4, 23, 30)), '2026-12-04');
  assert.equal(C.hojeISO(new Date(2026, 0, 5, 0, 10)), '2026-01-05');
  assert.equal(C.fmtData('2026-12-04'), '04/12/2026');
  assert.equal(C.fmtData(''), '—');
  assert.equal(C.fmtData(null), '—');
});
test('moeda — formata pt-BR e mostra traço quando não há valor', () => {
  assert.match(C.fmtMoeda(1234.5, 'USD'), /^USD 1\.234,50$/);
  assert.equal(C.fmtMoeda('', 'USD'), '—');
  assert.equal(C.fmtMoeda('abc', 'USD'), '—');
});

/* ---- Achados da revisão do PR #1497 (Codex): o valor digitado nunca é alterado em silêncio ---- */
test('número — o texto inteiro precisa ser numérico: "123abc" e "1,5x" são inválidos, não viram 123 e 1,5', () => {
  assert.equal(C.num('123abc'), null);
  assert.equal(C.num('1,5x'), null);
  assert.equal(C.num('12 34'), 1234); // espaço é só separador visual
  assert.equal(C.num('1.200,50'), 1200.5);
  assert.equal(C.num('-3'), -3);
  assert.equal(C.num('.5'), 0.5);
  assert.equal(C.num('1e5'), null);
  assert.equal(C.num('1.200.50'), null);
});
test('validação — valor com lixo no fim é rejeitado, e não salvo com o prefixo', () => {
  assert.ok(C.validar({ ...base, peso_bruto_kg: '12abc' }).erros.some((e) => /Peso bruto.*inválido/.test(e)));
  assert.ok(C.validar({ ...base, valor_frete: '99x' }).erros.some((e) => /Valor do frete.*inválido/.test(e)));
  assert.ok(C.validar({ ...base, cotacoes_frete: [{ valor: '450abc' }] }).erros.some((e) => /Cotação 1/.test(e)));
});
test('validação — nº de volumes fracionado é erro, e nunca é arredondado em silêncio', () => {
  assert.ok(C.validar({ ...base, volumes: '1.5' }).erros.some((e) => /volumes.*inteiro/i.test(e)));
  assert.ok(C.validar({ ...base, volumes: '2,5' }).erros.some((e) => /volumes.*inteiro/i.test(e)));
  assert.deepEqual(j(C.validar({ ...base, volumes: '3' }).erros), []);
  assert.deepEqual(j(C.validar({ ...base, volumes: '' }).erros), []);
});

/* ---- Escolha de embarque na tela de P.I. (uma modalidade só) ---- */
test('escolha de embarque — marítimo e aéreo são exclusivos e ida e volta bate', () => {
  assert.equal(C.codificarEscolha('M1', null), 'm:M1');
  assert.equal(C.codificarEscolha(null, 'A1'), 'a:A1');
  assert.equal(C.codificarEscolha(null, null), '');
  assert.equal(C.codificarEscolha('M1', 'A1'), 'm:M1'); /* dado inconsistente: o marítimo prevalece */
  assert.deepEqual(j(C.decodificarEscolha('m:M1')), { maritimoId: 'M1', aereoId: null });
  assert.deepEqual(j(C.decodificarEscolha('a:A1')), { maritimoId: null, aereoId: 'A1' });
  assert.deepEqual(j(C.decodificarEscolha('')), { maritimoId: null, aereoId: null });
  assert.deepEqual(j(C.decodificarEscolha('a:')), { maritimoId: null, aereoId: null });
});
