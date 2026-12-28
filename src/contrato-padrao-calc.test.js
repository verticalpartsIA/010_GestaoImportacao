const test = require('node:test');
const assert = require('node:assert');

global.window = global.window || {};
require('./contrato-instalador-engine.js');
require('./contrato-venda-engine.js');
const CiC = require('./contrato-instalador-clausulas-calc.js');
const CvC = require('./contrato-venda-clausulas-calc.js');
const P = require('./contrato-padrao-calc.js');
const CI = global.window.CI;
const CV = global.window.CV;

const achar = (cls, fn) => { for (const c of cls) { const it = c.itens.find(fn); if (it) return { c, it }; } return null; };
const alt = (c, it, tipo, extra) => ({ id: 'p' + Math.random(), tipo, clausula: c.id, ref: it && it.ref, textoPadrao: it && it.textoPadrao,
  ...(it ? P.chaveDe(it) : {}), motivo: 'motivo de teste', ...extra });
const doInstalador = (alteracoes, s = {}) => CI.buildContract({ ...CI.defaultState(), ...s, padrao: { alteracoes } }, 'VPNI-1');
const textos = (doc) => doc.clauses.flatMap((c) => c.items.map((i) => i.n + ' ' + i.text)).join('\n');

test('padrão: item de texto fixo vale em qualquer variação, sem marca de alteração', () => {
  const cls = P.itensDaVariacao('instalador', P.variacaoInicial('instalador'));
  const { c, it } = achar(cls, (i) => i.ref === 'pagamento:3');
  const lista = [alt(c, it, 'alterada', { texto: 'Novo texto padrão do adiantamento.' })];
  for (const modalidade of ['instalacao', 'remocao']) {
    const doc = doInstalador(lista, { modalidade });
    assert.match(textos(doc), /Novo texto padrão do adiantamento\./);
    assert.strictEqual(doc.clauses.flatMap((x) => x.items).filter((i) => i.alterado).length, 0);
    assert.ok(!doc.temAlteracoes);
  }
});

test('padrão: item com dado do contrato é marcado e a supressão acha o item com outros dados', () => {
  const v = { ...P.variacaoInicial('instalador'), modalidade: 'remocao' };
  const { c, it } = achar(P.itensDaVariacao('instalador', v), (i) => i.textoPadrao.startsWith('Destino do equipamento removido'));
  assert.ok(it.dinamico);
  const lista = [alt(c, it, 'suprimida', {})];
  const doc = doInstalador(lista, { modalidade: 'remocao', destino: 'galpão de Santos' });
  assert.doesNotMatch(textos(doc), /galpão de Santos/);
  /* sem remoção não há esse item: nada é suprimido no lugar dele */
  assert.doesNotMatch(textos(doInstalador(lista)), new RegExp(CiC.SUPRIMIDO));
});

test('padrão: inclusão, título e cláusula nova; o ajuste do contrato vai por cima sem repetir número', () => {
  const v = P.variacaoInicial('instalador');
  const cls = P.itensDaVariacao('instalador', v);
  const { c, it } = achar(cls, (i) => i.ref === 'pagamento:3');
  const lista = [
    alt(c, it, 'incluida', { texto: 'Item padrão novo.' }),
    alt(c, null, 'titulo', { texto: 'DO PREÇO' }),
    alt(c, null, 'clausula', { titulo: 'DA CONFIDENCIALIDADE', itens: ['Sigilo das informações.'] }),
  ];
  const base = doInstalador(lista);
  const pag = base.clauses.find((x) => x.id === 'pagamento');
  assert.strictEqual(pag.titulo, 'DO PREÇO');
  assert.ok(pag.items.some((i) => i.n === '5.3-A' && i.text === 'Item padrão novo.'));
  const nova = base.clauses[base.clauses.indexOf(pag) + 1];
  assert.strictEqual(nova.titulo, 'DA CONFIDENCIALIDADE');
  assert.strictEqual(nova.ord, pag.ord + '-A');
  assert.strictEqual(nova.items[0].n, '5-A.1');

  const item = achar(CiC.itensEditaveis(base), (i) => i.ref === 'pagamento:3').it;
  const doc = CI.buildContract({ ...CI.defaultState(), padrao: { alteracoes: lista },
    clausulasAlteradas: [{ id: 'c', ref: item.ref, tipo: 'incluida', textoPadrao: item.textoPadrao, texto: 'Só deste contrato.' }] }, 'VPNI-1');
  const numeros = doc.clauses.find((x) => x.id === 'pagamento').items.map((i) => i.n);
  assert.strictEqual(new Set(numeros).size, numeros.length);
  assert.ok(numeros.includes('5.3-B'));
});

test('padrão no contrato de venda: alterar item, renomear e criar cláusula', () => {
  const cls = P.itensDaVariacao('venda', P.variacaoInicial('venda'));
  const { c, it } = achar(cls, (i) => i.ref === 's3:3.2');
  const fs = CV.defaultState();
  const lista = [alt(c, it, 'alterada', { texto: 'Serviços são 25% do preço.' }),
    alt(c, null, 'clausula', { titulo: 'PROTEÇÃO DE DADOS', itens: ['As partes cumprem a LGPD.'] })];
  const doc = CV.buildContract({ form: { ...fs, padrao: { alteracoes: lista } }, comprador: fs.comprador, valor: 500, sinalPct: 30, parcelas: 2, numero: 'VPCV-1' });
  const s3 = doc.sections.findIndex((s) => s.id === 's3');
  assert.match(CvC.plano(doc.sections[s3].body.find((b) => /^<b>3\.2</.test(b.text))), /^3\.2 Serviços são 25% do preço\./);
  assert.strictEqual(doc.sections[s3 + 1].num, '3-A');
  assert.strictEqual(CvC.plano(doc.sections[s3 + 1].body[0]), '3-A.1 As partes cumprem a LGPD.');
  assert.ok(!doc.temAlteracoes);
});

test('padrão vazio não muda o texto', () => {
  const s = CI.defaultState();
  assert.deepStrictEqual(CI.buildContract({ ...s, padrao: { alteracoes: [] } }, 'V'), CI.buildContract(s, 'V'));
});

test('alteração sem correspondência em nenhuma variação é apontada', () => {
  const orfa = { id: 'x', tipo: 'alterada', clausula: 'pagamento', ref: 'pagamento:3', chave: 'texto', textoPadrao: 'texto que o sistema não tem', texto: 'a' };
  assert.deepStrictEqual(P.semCorrespondencia('instalador', [orfa]), [orfa]);
});

test('gravar: uma troca por item, várias inclusões; validar exige motivo', () => {
  const { c, it } = achar(P.itensDaVariacao('venda', P.variacaoInicial('venda')), (i) => i.ref === 's3:3.2');
  let lista = P.gravar([], alt(c, it, 'alterada', { texto: 'a' }), it);
  lista = P.gravar(lista, alt(c, it, 'suprimida', {}), it);
  assert.strictEqual(lista.length, 1);
  lista = P.gravar(lista, alt(c, it, 'incluida', { texto: 'b' }), it);
  lista = P.gravar(lista, alt(c, it, 'incluida', { texto: 'c' }), it);
  assert.strictEqual(lista.length, 3);
  assert.match(P.validar({ tipo: 'incluida', texto: 'x', motivo: 'curto' }), /motivo/);
});

test('distrato: o padrão vale no distrato e não mexe no que veio do contrato', () => {
  const { c, it } = achar(P.itensDaVariacao('distrato', { transferencia: 'nao' }), (i) => i.textoPadrao.startsWith('Este distrato não gera'));
  const padrao = { alteracoes: [alt(c, it, 'alterada', { texto: 'Nada mais é devido entre as partes.' }), alt(c, null, 'titulo', { texto: 'DO ENCERRAMENTO' })] };
  const s = CI.defaultState();
  const doc = CI.buildDistratoContract(s, { motivo: 'troca de obra', padrao }, 'VPNI-1-DISTRATO');
  const ult = doc.clauses[doc.clauses.length - 1];
  assert.strictEqual(ult.titulo, 'DO ENCERRAMENTO');
  assert.strictEqual(ult.items[0].text, 'Nada mais é devido entre as partes.');
  assert.ok(!doc.temAlteracoes);
  /* o padrão do CONTRATO (form_state) não entra no distrato */
  assert.deepStrictEqual(CI.buildDistratoContract({ ...s, padrao }, { motivo: 'x' }, 'V'), CI.buildDistratoContract(s, { motivo: 'x' }, 'V'));
});

test('rescisão: texto com marcador, parágrafo novo e cláusula nova entram na notificação', () => {
  const R = require('./contrato-instalador-rescisao-calc.js');
  const cls = P.itensDaVariacao('rescisao', {});
  const res = achar(cls, (i) => i.textoPadrao.startsWith('Pelo presente instrumento'));
  const prov = achar(cls, (i) => i.textoPadrao.startsWith('A NOTIFICADA deverá'));
  assert.ok(!res.it.dinamico);
  assert.ok(achar(cls, (i) => i.textoPadrao === '{valores}').it.dinamico);
  const padrao = { alteracoes: [
    alt(res.c, res.it, 'alterada', { texto: 'O contrato fica rescindido em {data}.' }),
    alt(prov.c, prov.it, 'incluida', { texto: 'Entregar também o diário de obra.' }),
    alt(prov.c, null, 'clausula', { titulo: 'DO FORO', itens: ['Foro de Guarulhos.'] }),
  ] };
  const t = R.minuta({ contrato: {}, descricao: 'valor de {data} dito pela pessoa', motivoId: 'abandono', refs: [], opcoes: [], data: '2026-12-28', padrao });
  assert.match(t, /3\. DA RESCISÃO\nO contrato fica rescindido em 28\/12\/2026\./);
  assert.match(t, /Entregar também o diário de obra\./);
  assert.match(t, /5-A\. DO FORO\nForo de Guarulhos\./);
  assert.match(t, /valor de \{data\} dito pela pessoa/);
  assert.deepStrictEqual(P.semCorrespondencia('rescisao', padrao.alteracoes), []);
});
