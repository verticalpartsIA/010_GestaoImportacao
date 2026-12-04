'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

/* registrarRespostaPorEmail: o certificado declarado por e-mail marca tem_certificado SEM a data de aceite do portal.
   Supabase simulado em memória (só o que a função usa). */
function fakeSb(respostasExistentes) {
  const gravado = { inserts: [], updates: [], convite: null };
  const tabela = (nome) => {
    const q = {
      _f: [],
      select() { return q; },
      eq(col, val) { q._f.push([col, val]); return q; },
      maybeSingle() { return Promise.resolve({ data: nome === 'iv_cotacao_lotes' ? { id: 'L1', numero: 'COTV-T', status: 'em_cotacao' } : null }); },
      then(res) { return Promise.resolve({ data: nome === 'iv_cotacao_respostas' ? respostasExistentes : [], error: null }).then(res); },
      insert(row) { gravado.inserts.push({ nome, row }); return Promise.resolve({ error: null }); },
      update(row) { gravado.updates.push({ nome, row }); const r = { eq: () => Promise.resolve({ error: null }) }; return r; },
    };
    return q;
  };
  return { sb: { from: tabela }, gravado };
}

function carregar(respostasExistentes) {
  const f = fakeSb(respostasExistentes);
  global.window = { __VP_SB: { sb: f.sb }, __VP_USER: { email: 'teste@x' } };
  delete require.cache[require.resolve('./cotacoes-varejo-store.js')];
  require('./cotacoes-varejo-store.js');
  return { S: window.CotacoesVarejoStore, gravado: f.gravado };
}

test('e-mail: "disse que tem" grava tem_certificado sem data de aceite', async () => {
  const { S, gravado } = carregar([]);
  await S.registrarRespostaPorEmail({ id: 'c1', lote_id: 'L1', rodada: 1, fornecedor_nome: 'F' }, [{ item_id: 'i1', preco: 2, tem_certificado: true }], { emailId: 'e1', por: 'x' });
  const ins = gravado.inserts.find((x) => x.nome === 'iv_cotacao_respostas').row;
  assert.equal(ins.tem_certificado, true);
  assert.equal('compromisso_certificado_em' in ins, false);
});

test('e-mail: sem marcar, o campo não é enviado (não apaga o que já estava marcado)', async () => {
  const { S, gravado } = carregar([]);
  await S.registrarRespostaPorEmail({ id: 'c1', lote_id: 'L1', rodada: 1, fornecedor_nome: 'F' }, [{ item_id: 'i1', preco: 2, tem_certificado: false }], { emailId: 'e1', por: 'x' });
  assert.equal('tem_certificado' in gravado.inserts.find((x) => x.nome === 'iv_cotacao_respostas').row, false);
});

test('e-mail: item só com o certificado marcado (sem preço) também é gravado', async () => {
  const { S, gravado } = carregar([]);
  const r = await S.registrarRespostaPorEmail({ id: 'c1', lote_id: 'L1', rodada: 1, fornecedor_nome: 'F' }, [{ item_id: 'i1', preco: 0, tem_certificado: true }], { emailId: 'e1', por: 'x' });
  assert.equal(r.itens, 1);
});

/* reaproveitarLote: nasce lote NOVO com os itens escolhidos e os mesmos fornecedores (links novos); o original não é tocado; falha no meio apaga o lote novo. */
function fakeReaproveitar({ falharItens }) {
  const log = { inserts: [], deletes: [] };
  const ORIGEM = { id: 'L0', numero: 'COTV-0027', titulo: 'Original' };
  const ITENS = [{ id: 'a', codigo: 'R1', descricao: 'Rail', unidade: 'PC', quantidade_pedida: 8, medida: 4, medida_unidade: 'm', ordem: 0 }, { id: 'b', codigo: 'B1', descricao: 'Bolt', quantidade_pedida: 10, ordem: 1 }];
  const CONV = [{ id: 'c1', fornecedor_id: 'f1', fornecedor_nome: 'Forn A', email: 'a@a', idioma: 'bilingue', moeda: 'USD', token: 'tokenvelho' }, { id: 'c2', fornecedor_id: null, fornecedor_nome: 'Sem cadastro' }];
  const tabela = (nome) => {
    const q = {
      select() { return q; }, eq() { return q; }, in() { return q; }, order() { return q; },
      maybeSingle() { return Promise.resolve({ data: ORIGEM, error: null }); },
      single() { return Promise.resolve({ data: { id: 'L1', numero: 'COTV-0028' }, error: null }); },
      then(res) { const d = nome === 'iv_cotacao_itens' ? ITENS : nome === 'iv_cotacao_convites' ? CONV : []; return Promise.resolve({ data: d, error: null }).then(res); },
      insert(row) { log.inserts.push({ nome, row }); const r = Promise.resolve({ error: nome === 'iv_cotacao_itens' && falharItens ? { message: 'falhou' } : null }); r.select = () => q; return r; },
      delete() { return { eq: (c, v) => { log.deletes.push({ nome, c, v }); return Promise.resolve({ error: null }); } }; },
    };
    return q;
  };
  global.window = { __VP_SB: { sb: { from: tabela } }, __VP_USER: { email: 'teste@x' } };
  delete require.cache[require.resolve('./cotacoes-varejo-calc.js')];
  require('./cotacoes-varejo-calc.js');   // script de navegador: registra window.CotacoesVarejoCalc
  delete require.cache[require.resolve('./cotacoes-varejo-store.js')];
  require('./cotacoes-varejo-store.js');
  return { S: window.CotacoesVarejoStore, log };
}

test('reaproveitar cotação: itens escolhidos + mesmos fornecedores com link novo; lote novo registra a origem', async () => {
  const { S, log } = fakeReaproveitar({});
  const r = await S.reaproveitarLote('L0', { titulo: 'Nova', escolhas: { b: { incluir: false }, a: { incluir: true, quantidade: '16' } }, copiarFornecedores: true });
  assert.equal(r.lote.numero, 'COTV-0028'); assert.equal(r.de, 'COTV-0027'); assert.equal(r.itens, 1); assert.equal(r.fornecedores, 1);
  const lote = log.inserts.find((x) => x.nome === 'iv_cotacao_lotes').row; assert.match(lote.observacao, /COTV-0027/);
  const itens = log.inserts.find((x) => x.nome === 'iv_cotacao_itens').row; assert.equal(itens.length, 1); assert.equal(itens[0].quantidade_pedida, 16); assert.equal(itens[0].lote_id, 'L1'); assert.equal(itens[0].medida, 4);
  const conv = log.inserts.find((x) => x.nome === 'iv_cotacao_convites').row; assert.equal(conv.length, 1);   // sem cadastro (fornecedor_id nulo) não é convidado
  assert.notEqual(conv[0].token, 'tokenvelho'); assert.equal(conv[0].lote_id, 'L1'); assert.equal('status' in conv[0], false);
});

test('reaproveitar cotação: sem copiar fornecedores não convida ninguém; falha nos itens apaga o lote novo', async () => {
  const a = fakeReaproveitar({});
  await a.S.reaproveitarLote('L0', { copiarFornecedores: false });
  assert.equal(a.log.inserts.some((x) => x.nome === 'iv_cotacao_convites'), false);
  const b = fakeReaproveitar({ falharItens: true });
  await assert.rejects(() => b.S.reaproveitarLote('L0', { copiarFornecedores: true }), (e) => e.message === 'falhou');
  assert.deepEqual(b.log.deletes, [{ nome: 'iv_cotacao_lotes', c: 'id', v: 'L1' }]);
});
