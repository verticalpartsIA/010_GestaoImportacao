'use strict';
/* Gate de NCM — avisos de WhatsApp (T17/T18). Os avisos nascem no banco (migration 20261209130000); este teste trava o que a
   sessão da VPS combinou (09/12/2026): prefixos do alerta_id, palavras bloqueadas, tamanhos e ausência de decisao_tipo.
   Se mudar a migration ou o calc de um lado só, o teste falha. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = global.window || {};
require('./ncm-validacao-calc.js');
const N = window.NcmValidacao;

const dir = path.join(__dirname, '..', 'supabase', 'migrations');
const sql = fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((f) => f.includes('ncm_tarefa_prazos_avisos'))), 'utf8');

test('prefixos do alerta_id: todos começam por "ncm-" e são só os combinados com a VPS', () => {
  assert.ok(sql.includes("values ('ncm-' || p_tipo || '-' ||"), 'o id deve começar por ncm-<tipo>-');
  const tipos = new Set([...sql.matchAll(/ncm_avisar\('([a-z-]+)'/g)].map((m) => m[1]));
  assert.deepEqual([...tipos].sort(), ['corrigido', 'proposto', 'revisao', 'validado']);
  assert.ok(sql.includes("replace(v_tipo, 'sla_', 'sla-')"), 'os 3 níveis de prazo saem como sla-lembrete / sla-atraso / sla-escalonado');
  for (const nivel of ['sla_lembrete', 'sla_atraso', 'sla_escalonado']) assert.ok(sql.includes("'" + nivel + "'"), nivel);
});

test('palavras bloqueadas: o SQL e o calc trocam exatamente os mesmos trechos', () => {
  const m = sql.match(/regexp_replace\(coalesce\(p, ''\), '\(([^']+)\)', '\[…\]', 'gi'\)/);
  assert.ok(m, 'ncm_san não encontrada');
  assert.equal(m[1], 'teste|playwright|claude|excluir');
  const re = new RegExp('(' + m[1] + ')', 'gi');
  for (const amostra of ['Testemunha do cabo', 'CLAUDE pediu', 'contestei', 'Playwright e excluir', 'NCM de outra família', '']) {
    assert.equal(N.sanitizarParaAviso(amostra), amostra.replace(re, '[…]'), amostra);
    assert.equal(N.contemPalavraBloqueada(N.sanitizarParaAviso(amostra)), false);
  }
});

test('limites: título ≤ 120, texto ≤ 330 (a VPS corta em 400), sem decisao_tipo e avisos nascem desligados', () => {
  assert.ok(sql.includes('left(public.ncm_san(p_titulo), 120)'));
  assert.ok(sql.includes('left(public.ncm_san(p_sub), 330)'));
  assert.ok(!/decisao_tipo/i.test(sql), 'aviso de NCM é só alerta: nunca preencher decisao_tipo');
  assert.ok(sql.includes("values ('avisos_whatsapp', 'off')"));
  assert.ok(sql.includes("<> 'on' then return 0"));
});

test('motivo da revisão vai no início do texto (o gi-avisos corta o fim) e quem agiu não recebe o próprio aviso', () => {
  assert.ok(sql.includes("'🔴 NCM em revisão: ' || v_nome, v_motivo || ' · NCM '"));
  assert.ok(sql.includes('if lower(e) = lower(coalesce(p_excluir, \'\')) then continue'));
});

test('mínimo do motivo: 10 letras no banco e no calc', () => {
  assert.equal(N.MOTIVO_MIN, 10);
  assert.ok(sql.includes('length(v_motivo) < 10'));
});

test('destinatários: avisos da Importação para Andreia e Beatriz; autor da ficha no validado e na revisão', () => {
  const m = sql.match(/ncm_avisados\(\) returns text\[\][^$]*\$\$\s*select array\[([^\]]+)\]/);
  assert.ok(m);
  assert.deepEqual(m[1].split(',').map((x) => x.trim().replace(/'/g, '')), ['andreia.oliveira@verticalparts.com.br', 'beatriz@verticalparts.com.br']);
  assert.ok(sql.includes("perform public.ncm_avisar('validado', p_ficha_id::text || '-' || to_char(now(), 'YYMMDDHH24MISS'), v_autor,"));
  assert.ok(sql.includes("perform public.ncm_avisar('revisao', v_tarefa::text, v_autor,"));
});
