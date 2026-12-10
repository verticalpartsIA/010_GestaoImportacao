/* ============================================================
   embarques-aereo-store.js — Gestão Importação · Embarques Aéreo (7.12)
   Acesso a dados de embarques_aereos e da ligação com as P.I.
   (embarques_aereos_pi, FK RESTRICT). NÃO toca no marítimo
   (embarques_importacao / embarques) nem altera pi_importacao. O vínculo P.I. ↔ embarque
   é feito SÓ na tela de P.I. (definirEmbarqueDaPI); criar/atualizar não mexem em vínculos.

   Regra: toda falha de leitura ou gravação LANÇA erro (Art. 9); a tela
   mostra o aviso. Nada de "catch → lista vazia" silencioso.
   Exclusão é soft (excluido_em/excluido_por, Art. 27).

   window.EmbarquesAereoStore
   ============================================================ */
(function () {
  'use strict';

  const ANEXO_MAX = 25 * 1024 * 1024;
  const PAGINA = 1000;

  function cliente() {
    const c = (window.__VP_SB || {}).sb;
    if (!c) throw new Error('Supabase não carregado.');
    return c;
  }
  function emailUsuario() { return ((window.__VP_USER || {}).email) || null; }
  function calc() {
    if (!window.EmbAereoCalc) throw new Error('Regras do embarque aéreo não carregadas (EmbAereoCalc).');
    return window.EmbAereoCalc;
  }

  /* Mensagem legível. A guarda de valores do banco já devolve texto em português; o resto vai como veio. */
  function mensagem(error) {
    if (!error) return 'Erro desconhecido.';
    const m = String(error.message || error);
    if (error.code === '42501' && !/valores/i.test(m)) return 'Você não tem permissão para esta ação.';
    if (error.code === '23503') return 'Operação bloqueada: este registro está ligado a outro e não pode ser removido.';
    return m;
  }

  /* Lê todas as páginas (o PostgREST corta em 1000 linhas sem avisar). */
  async function lerTudo(montar) {
    let todas = []; let de = 0;
    for (;;) {
      const { data, error } = await montar().range(de, de + PAGINA - 1);
      if (error) throw new Error(mensagem(error));
      todas = todas.concat(data || []);
      if (!data || data.length < PAGINA) break;
      de += PAGINA;
    }
    return todas;
  }

  function registrarLog(acao, emb, detalhe) {
    /* Falha de auditoria é tolerada de propósito (Art. 9): nunca derruba a gravação já feita. */
    try {
      if (window.VPLog && emb) {
        window.VPLog.registrar({ modulo: 'Embarques Aéreo', acao, alvo: emb.nome || '', alvo_id: emb.id, detalhe: detalhe || { regime: emb.regime, etapa: emb.status_etapa } });
      }
    } catch (e) { console.warn('[EmbarquesAereoStore] log falhou', e); }
  }

  async function listarTodas() {
    const c = cliente();
    return lerTudo(() => c.from('embarques_aereos').select('*').is('excluido_em', null).order('created_at', { ascending: false }));
  }

  /* Só os vínculos de embarques que NÃO foram excluídos (o excluído continua protegendo a P.I., mas não conta como "já vinculada"). */
  async function listarVinculos(idsAtivos) {
    const c = cliente();
    const todos = await lerTudo(() => c.from('embarques_aereos_pi').select('embarque_id, pi_id').order('created_at', { ascending: true }));
    if (!idsAtivos) return todos;
    const ativos = new Set(idsAtivos);
    return todos.filter((v) => ativos.has(v.embarque_id));
  }

  /* P.I. para escolher: só leitura de pi_importacao (a tela de P.I. não muda). */
  async function listarPIs() {
    const c = cliente();
    return lerTudo(() => c.from('pi_importacao')
      .select('id, numero_pi, fornecedor, valor_total, moeda, status, embarque_id, incoterms, numero_cotacao, data_abertura, valor_primeiro_pagamento, valor_segundo_pagamento, pagamentos_adicionais, transferencias_pagamento, created_at')
      .order('created_at', { ascending: false }));
  }

  /* { embarque_id: [pi_id], ... } e { pi_id: embarque_id } */
  function indexarVinculos(vinculos) {
    const porEmbarque = {}; const porPI = {};
    (vinculos || []).forEach((v) => {
      (porEmbarque[v.embarque_id] = porEmbarque[v.embarque_id] || []).push(v.pi_id);
      porPI[v.pi_id] = v.embarque_id;
    });
    return { porEmbarque, porPI };
  }

  /* Só leitura, usada pela tela de P.I.: { pi_id: { id, nome, regime } } com o embarque aéreo (não excluído) de cada P.I. */
  async function mapaPIparaEmbarque() {
    const embs = await listarTodas();
    const porId = Object.fromEntries(embs.map((e) => [e.id, e]));
    const vinculos = await listarVinculos(embs.map((e) => e.id));
    const mapa = {};
    vinculos.forEach((v) => {
      const e = porId[v.embarque_id];
      if (e) mapa[v.pi_id] = { id: e.id, nome: e.nome || e.nome_embarque || 'Embarque aéreo', regime: e.regime };
    });
    return mapa;
  }

  /* Vínculo P.I. ↔ embarque aéreo: só a tela de P.I. grava (regra de 10/12/2026). A P.I. é de UMA modalidade:
     quem chama garante que pi_importacao.embarque_id (marítimo) já foi limpo (PIStore.definirEmbarque). */
  async function listarEmbarquesParaVinculo() {
    const embs = await listarTodas();
    return embs.filter((e) => !e.arquivado).map((e) => ({ id: e.id, nome: e.nome, regime: e.regime }));
  }

  /* Insere a ligação nova ANTES de apagar as antigas: se a 2ª etapa falhar, a P.I. não fica sem vínculo. */
  async function definirEmbarqueDaPI(piId, embarqueId) {
    const c = cliente();
    if (!piId) throw new Error('P.I. não informada.');
    const { data: atuais, error: e0 } = await c.from('embarques_aereos_pi').select('embarque_id').eq('pi_id', piId);
    if (e0) throw new Error(mensagem(e0));
    const tem = (atuais || []).map((x) => x.embarque_id);
    if (embarqueId && !tem.includes(embarqueId)) {
      const { error } = await c.from('embarques_aereos_pi').insert({ embarque_id: embarqueId, pi_id: piId });
      if (error) throw new Error(mensagem(error));
    }
    const remover = tem.filter((id) => id !== embarqueId);
    if (remover.length) {
      const { error } = await c.from('embarques_aereos_pi').delete().eq('pi_id', piId).in('embarque_id', remover);
      if (error) throw new Error('O vínculo novo foi gravado, mas não consegui desfazer o anterior: ' + mensagem(error));
    }
  }

  async function criar(form) {
    const c = cliente();
    const v = calc().validar(form);
    if (v.erros.length) throw new Error(v.erros[0]);
    const payload = calc().montarPayload(form);
    const { data, error } = await c.from('embarques_aereos').insert(payload).select().single();
    if (error) throw new Error(mensagem(error));
    registrarLog('Criou embarque aéreo', data);
    return data;
  }

  async function atualizar(id, form) {
    const c = cliente();
    const v = calc().validar(form);
    if (v.erros.length) throw new Error(v.erros[0]);
    const payload = calc().montarPayload(form);
    /* .select() para provar que a linha mudou: update barrado por política volta sem erro e sem linhas. */
    const { data, error } = await c.from('embarques_aereos').update(payload).eq('id', id).select();
    if (error) throw new Error(mensagem(error));
    if (!data || !data.length) throw new Error('Não consegui salvar: o embarque não existe mais ou você não tem permissão.');
    registrarLog('Atualizou embarque aéreo', data[0]);
    return data[0];
  }

  async function arquivar(id, arquivado) {
    const c = cliente();
    const { data, error } = await c.from('embarques_aereos').update({ arquivado: !!arquivado }).eq('id', id).select();
    if (error) throw new Error(mensagem(error));
    if (!data || !data.length) throw new Error('Não consegui arquivar: o embarque não existe mais ou você não tem permissão.');
    registrarLog(arquivado ? 'Arquivou embarque aéreo' : 'Desarquivou embarque aéreo', data[0]);
    return data[0];
  }

  /* Soft-delete. Os vínculos com as P.I. FICAM (histórico): a P.I. continua protegida de exclusão física. */
  async function excluir(id) {
    const c = cliente();
    const { data, error } = await c.from('embarques_aereos').update({ excluido_em: new Date().toISOString(), excluido_por: emailUsuario() }).eq('id', id).select();
    if (error) throw new Error(mensagem(error));
    if (!data || !data.length) throw new Error('Não consegui excluir: o embarque não existe mais ou você não tem permissão.');
    registrarLog('Excluiu embarque aéreo', data[0]);
    return data[0];
  }

  async function uploadAnexoCotacao(embarqueId, cotacaoId, file) {
    const c = cliente();
    if (!embarqueId) throw new Error('Salve o embarque antes de anexar arquivos.');
    if (!file) throw new Error('Arquivo não informado.');
    if (file.size > ANEXO_MAX) throw new Error('Arquivo acima de 25 MB.');
    const ok = /^(image\/|application\/pdf)/.test(file.type || '') || /\.(pdf|png|jpe?g|webp|gif|xlsx?|docx?|csv)$/i.test(file.name || '');
    if (!ok) throw new Error('Envie PDF, imagem ou planilha/documento.');
    const seguro = String(file.name).replace(/[^\w.\-]/g, '_');
    const path = 'embarques-aereo/' + String(embarqueId) + '/' + String(cotacaoId).replace(/[^\w\-]/g, '_') + '/' + Date.now() + '_' + seguro;
    const { error } = await c.storage.from('engenharia').upload(path, file, { upsert: false });
    if (error) throw new Error(mensagem(error));
    const { data: pub } = c.storage.from('engenharia').getPublicUrl(path);
    return { nome: file.name, url: pub.publicUrl, path, tipo: file.type || '', tamanho: file.size, por: emailUsuario(), em: new Date().toISOString() };
  }

  /* Transportadoras vêm do Cadastro de Fornecedores (categoria "Transportador"). A leitura do cadastro é a do Cadastros. */
  async function listarTransportadoras(todos) {
    const S = window.CadastrosFornecedoresStore;
    if (!S) throw new Error('Cadastro de Fornecedores não carregado.');
    return S.listarAtivos(todos ? undefined : 'Transportador');
  }

  window.EmbarquesAereoStore = {
    listarTodas, listarVinculos, listarPIs, indexarVinculos, mapaPIparaEmbarque, listarEmbarquesParaVinculo, definirEmbarqueDaPI, criar, atualizar, arquivar, excluir, uploadAnexoCotacao, listarTransportadoras,
  };
}());
