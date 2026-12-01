'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

function carregar() {
  const src = fs.readFileSync(path.join(__dirname, 'logistica.jsx'), 'utf8');
  const i = src.indexOf('function inboxHtmlEncaminhado');
  const j = src.indexOf('window.inboxHtmlEncaminhado');
  assert.ok(i > 0 && j > i, 'função não encontrada');
  return new Function(src.slice(i, j) + '\nreturn inboxHtmlEncaminhado;')();
}

test('encaminhar leva o HTML original (tabela) com o texto digitado e o cabeçalho', () => {
  const f = carregar();
  const html = f('PSC <ok>', { fromName: 'Hub', from: 'hub@x.com', subject: 'Request', html: '<table><tr><td>Code</td></tr></table>' });
  assert.ok(html.includes('<table><tr><td>Code</td></tr></table>'));
  assert.ok(html.includes('PSC &lt;ok&gt;'));
  assert.ok(html.includes('Mensagem encaminhada'));
  assert.ok(html.includes('hub@x.com'));
});

test('encaminhar remove script, iframe e handlers do HTML original', () => {
  const f = carregar();
  const html = f('x', { from: 'a@b.com', subject: 's', html: '<p onclick="evil()">oi</p><script>alert(1)</script><iframe src="x"></iframe><img src=y onerror=bad()>' });
  assert.ok(!/<script/i.test(html));
  assert.ok(!/<iframe/i.test(html));
  assert.ok(!/onclick|onerror/i.test(html));
  assert.ok(html.includes('oi'));
});
