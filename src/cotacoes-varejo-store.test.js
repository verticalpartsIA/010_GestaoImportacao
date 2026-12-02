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
