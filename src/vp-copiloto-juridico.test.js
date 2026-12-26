const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('./vp-copiloto-juridico.js');

test('reconhece as quatro telas do Jurídico e não as outras', () => {
  for (const c of ['/juridico/juridico', '/juridico/contrato-venda-equipamentos/x', '/juridico/aval-juridico', '/juridico/contrato-instalador']) assert.ok(J.ehTelaJuridica(c), c);
  for (const c of ['/juridico/contrato-editor/1', '/comercial/propostas', '/geral/dashboard']) assert.ok(!J.ehTelaJuridica(c), c);
});

test('nunca oferece botão que envia, assina, grava, apaga ou dá aval', () => {
  for (const texto of ['Gerar e enviar para assinatura →', 'Pedir aval e enviar →', '💾 Salvar rascunho', 'Salvar como assinado', 'Salvar alterações',
    'Excluir', 'Excluir rascunho', 'Remover', 'Anular assinatura / enviado ao montador errado', 'Rescindir o contrato', 'Gerar e enviar Distrato',
    'Cancelar importação', 'Confirmar importação', 'Dar aval', 'Reprovar', 'Confirmar aval', 'Reenviar aviso da vez', 'WhatsApp', 'E-mail',
    'Copiar link', '+ Adicionar signatário', 'Criar contrato', 'Criar e Abrir Editor', 'Registrar envio', 'Criar nova revisão', 'Enviar']) {
    assert.equal(J.rotuloDoControle({ texto, classes: 'ci-btn' }), null, texto);
  }
});

test('oferece navegação do formulário e passos', () => {
  assert.match(J.rotuloDoControle({ texto: 'Avançar →', classes: 'ci-btn' }), /Avançar/);
  assert.match(J.rotuloDoControle({ texto: '2 Objeto', classes: 'ci-stepbar-item is-active' }), /passo "2 Objeto"/);
});

test('opção do formulário leva o estado marcada/desmarcada', () => {
  assert.match(J.rotuloDoControle({ texto: 'Instalação', classes: 'ci-seg ci-seg--on' }), /\(marcada/);
  assert.match(J.rotuloDoControle({ texto: 'ART', classes: 'cv-check-row' }), /\(desmarcada/);
});

test('com o formulário aberto não troca de aba (perderia o que não foi salvo)', () => {
  assert.equal(J.rotuloDoControle({ texto: '▦ Painel', classes: 'ci-tab', formularioAberto: true }), null);
  assert.match(J.rotuloDoControle({ texto: '▦ Painel', classes: 'ci-tab', formularioAberto: false }), /Painel/);
});

test('documento maior só nas telas do Jurídico', () => {
  assert.equal(J.limiteDoDocumento('/juridico/contrato-instalador'), 40000);
  assert.equal(J.limiteDoDocumento('/geral/dashboard'), 12000);
});
