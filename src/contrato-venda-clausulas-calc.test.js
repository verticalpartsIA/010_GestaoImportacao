'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global.window || {};
require('./contrato-venda-engine.js');
const Calc = require('./contrato-venda-clausulas-calc.js');
const CV = window.CV;

const form = () => ({ ...CV.defaultState() });
const montar = (f) => CV.buildContract({ form: f, comprador: f.comprador, valor: 10000, sinalPct: 30, parcelas: 5, numero: 'VPCV-1' });
const itens = () => Calc.itensEditaveis(montar(form())).flatMap((c) => c.itens);
const item = (ref) => itens().find((i) => i.ref === ref);
const alt = (ref, tipo, texto) => ({ id: ref + tipo, ref, tipo, texto, textoPadrao: item(ref).textoPadrao });
const linhas = (doc) => doc.sections.flatMap((s) => s.body);

test('venda — referências únicas e linha de data fora da edição', () => {
  const refs = itens().map((i) => i.ref);
  assert.equal(new Set(refs).size, refs.length);
  assert.ok(refs.includes('s3:3.2'));
  assert.ok(!itens().some((i) => /^Guarulhos, \d/.test(i.texto)));
});

test('venda — altera, suprime e inclui, escapando o texto digitado', () => {
  const doc = montar({ ...form(), clausulasAlteradas: [
    alt('s3:3.2', 'alterada', 'Serviços <b>x</b> & "y"'), alt('s3:3.3', 'suprimida'), alt('s3:3.2', 'incluida', 'Item novo.'),
  ] });
  const porTipo = (t) => linhas(doc).find((i) => i.alterado === t).text;
  assert.equal(porTipo('alterada'), '<b>3.2</b> Serviços &lt;b&gt;x&lt;/b&gt; &amp; "y"');
  assert.equal(porTipo('incluida'), '<b>3.2-A</b> Item novo.');
  assert.match(porTipo('suprimida'), /^<b>3\.3<\/b> Item suprimido/);
  assert.equal(doc.temAlteracoes, true);
  assert.equal(doc.avisosClausulas.length, 0);
});

test('venda — padrão mudou depois: não aplica e avisa', () => {
  const doc = montar({ ...form(), clausulasAlteradas: [{ ...alt('s3:3.2', 'alterada', 'Novo.'), textoPadrao: 'antigo' }] });
  assert.equal(doc.temAlteracoes, false);
  assert.equal(doc.avisosClausulas.length, 1);
});

test('venda — contrato antigo continua remontado; o novo exibe o texto gravado', () => {
  const rec = (meta, status) => ({ status, form_state: form(), numero_documento: 'VPCV-1', valor_total_num: 10000, doc: { sections: [], titulo: 'GRAVADO', meta } });
  assert.notEqual(CV.documentoVigente(rec({}, 'assinado')).titulo, 'GRAVADO');
  assert.equal(CV.documentoVigente(rec({ textoFixo: true }, 'assinado')).titulo, 'GRAVADO');
  assert.equal(CV.documentoVigente(rec({ textoFixo: true }, 'enviado')).titulo, 'GRAVADO');
  assert.notEqual(CV.documentoVigente(rec({ textoFixo: true }, 'rascunho')).titulo, 'GRAVADO');
});

test('venda — salvar marcos num contrato antigo não o torna de texto fixo', () => {
  const novo = () => montar(form());
  assert.equal(CV.manterOrigemDoTexto(novo(), { status: 'assinado', doc: { meta: {} } }).meta.textoFixo, undefined);
  assert.equal(CV.manterOrigemDoTexto(novo(), { status: 'rascunho', doc: { meta: {} } }).meta.textoFixo, true);
  assert.equal(CV.manterOrigemDoTexto(novo(), { status: 'assinado', doc: { meta: { textoFixo: true } } }).meta.textoFixo, true);
});
