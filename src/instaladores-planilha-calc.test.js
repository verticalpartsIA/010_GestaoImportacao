'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('./instaladores-planilha-calc.js');

const DADOS = {
  empresas: [{ id: 'A', nome: 'Alfa' }, { id: 'G', nome: 'Gama', cnpj: '00.000.000/0001-00' }],
  colaboradores: [
    { id: 'd2', empresa_id: 'A', nome_completo: 'Zeca', tipo_vinculo: 'Sócio', status: 'Ativo' },
    { id: 'd1', empresa_id: 'A', nome_completo: 'Ana', tipo_vinculo: 'Proprietário', status: 'Ativo' },
    { id: 'm1', empresa_id: 'A', nome_completo: 'Bia', tipo_vinculo: 'CLT', status: 'Ativo' },
    { id: 'm2', empresa_id: 'G', nome_completo: 'Caio', funcao: 'Ajudante', status: 'Inativo' },
  ],
  dossiers: [{ id: 'o1', parceiro_instalador_id: 'A' }],
  roster: [{ dossier_id: 'o1', parceiro_instalador_id: 'A' }, { dossier_id: 'o2', parceiro_instalador_id: 'G' }],
  equipamentos: [{ dossier_id: 'o3', parceiro_instalador_id: 'A', montador_responsavel_id: 'm1' }],
  pagamentos: [
    { empresa_id: 'A', valor_pago: 100.1 },
    { empresa_id: 'A', colaborador_id: 'd2', valor_pago: 0.2 },
    { empresa_id: 'A', colaborador_id: 'm1', valor_pago: 50 },
    { empresa_id: 'G', valor_pago: 7 },
  ],
};
const porId = (linhas, id) => linhas.find((l) => l.id === id);

test('o valor da empresa fica no 1º proprietário e o outro sócio aponta para ele', () => {
  const { linhas } = C.montarLinhas(DADOS);
  assert.strictEqual(porId(linhas, 'd1').valor, 100.3);
  assert.strictEqual(porId(linhas, 'd2').valor, null);
  assert.strictEqual(porId(linhas, 'd2').somadoEm, 'Ana');
});

test('pago direto a quem não é dono fica na linha da pessoa, sem contar em dobro', () => {
  const { linhas } = C.montarLinhas(DADOS);
  assert.strictEqual(porId(linhas, 'm1').valor, 50);
  assert.strictEqual(C.totais(linhas, false).valor, 157.3);
});

test('empresa sem proprietário ganha linha própria com o CNPJ e o valor', () => {
  const g = porId(C.montarLinhas(DADOS).linhas, 'G');
  assert.strictEqual(g.semDono, true);
  assert.strictEqual(g.valor, 7);
  assert.strictEqual(g.docTipo, 'CNPJ');
});

test('proprietário leva as obras da empresa; os demais, só as que têm como responsável', () => {
  const { linhas } = C.montarLinhas(DADOS);
  assert.deepStrictEqual(porId(linhas, 'd1').obras.sort(), ['o1', 'o3']);
  assert.deepStrictEqual(porId(linhas, 'm1').obras, ['o3']);
  assert.strictEqual(C.totais(linhas, false).obras, 3);
});

test('filtros de função, status e busca sem acento', () => {
  const { linhas } = C.montarLinhas(DADOS);
  const ids = (f) => C.filtrar(linhas, f, false).map((l) => l.id);
  assert.deepStrictEqual(ids({ funcao: 'Proprietário' }), ['d1', 'd2']);
  assert.deepStrictEqual(ids({ funcao: 'sem' }), ['m1']);
  assert.deepStrictEqual(ids({ status: 'inativos' }), ['m2']);
  assert.deepStrictEqual(ids({ busca: 'zéca' }), ['d2']);
});

test('e-mail e WhatsApp da pessoa só contam como falta quando o banco tem os campos', () => {
  const l = { doc: '1', endereco: 'x', email: '', whatsapp: '', semDono: false };
  assert.deepStrictEqual(C.faltando(l, false), []);
  assert.deepStrictEqual(C.faltando(l, true), ['email', 'whatsapp']);
});

test('CSV usa ponto e vírgula, decimal com vírgula e neutraliza fórmula', () => {
  const txt = C.csv([{ id: '=1+1', nome: 'A', empresaNome: 'B', funcao: 'Montador', obras: [], valor: 1.5 }]);
  const linha = txt.split('\r\n')[1];
  assert.ok(linha.startsWith('"\'=1+1";"A"'));
  assert.ok(linha.includes('"";"X";"";"0";"1,50"'));
});

test('responsável legal segue a Função: dono novo entra e quem virou montador sai', () => {
  const r = C.responsavelLegal([
    { nome_completo: 'Ana', tipo_vinculo: 'Proprietário', funcao: 'Montador', status: 'Ativo' },
    { nome_completo: 'Bruno', tipo_vinculo: '', funcao: 'Proprietário', status: 'Ativo' },
    { nome_completo: 'Alda', tipo_vinculo: 'Sócio', status: 'Inativo' },
  ]);
  assert.strictEqual(r.nome_completo, 'Bruno');
});

test('CSV de quem não vê valores não leva o número', () => {
  const txt = C.csv([{ id: '1', obras: [], valor: 1234.5 }], { semValores: true });
  assert.ok(txt.includes('"restrito"'));
  assert.ok(!txt.includes('1234'));
});
