/* ============================================================
   cotacoes-varejo-perguntas-store.js — perguntas por item aos fornecedores escolhidos no mapa (window.CVPerguntasStore).
   Spec: docs/modulos/07_suprimentos_importacao.md 7.10. Reaproveita a tratativa que já existe: 1 mensagem (e-mail + registro) por fornecedor,
   listando os itens; e grava 1 linha por item × fornecedor em iv_cotacao_perguntas (quem perguntou = criado_por = quem recebe o aviso).
   Ordem de propósito: confere a tabela ANTES de enviar; manda a mensagem; só então registra as perguntas. Se o registro falhar depois do
   envio, o erro diz isso com todas as letras (nunca silencioso). send-email e read-inbox NÃO são tocados (área blindada).
   ============================================================ */
(function () {
  'use strict';
  const sb = () => (window.__VP_SB || {}).sb;
  function emailAtual() {
    let u = window.__VP_USER;
    if (!u) { try { u = JSON.parse(sessionStorage.getItem('vpprd_user')); } catch (e) { /* sem usuário */ } }
    return String((u && u.email) || '').toLowerCase();
  }

  async function tabelaExiste() {
    const c = sb(); if (!c) throw new Error('Sem conexão com o banco.');
    const { error } = await c.from('iv_cotacao_perguntas').select('id').limit(1);
    if (error) throw new Error('A tabela de perguntas ainda não está disponível no banco (' + error.message + '). Nada foi enviado.');
  }

  async function listarDoLote(loteId) {
    const c = sb(); if (!c) return [];
    const { data, error } = await c.from('iv_cotacao_perguntas').select('*').eq('lote_id', loteId).order('enviado_em', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  }

  /* grupos = [{ convite_id, item_ids }] (CotacoesVarejoCalc.agruparPerguntasPorConvite); textos = { item_id: texto }; arquivos = File[] (opcional).
     Devolve 1 resultado por fornecedor: { convite_id, nome, codigos, ok, erro?, email: { ok, motivo } }. Um fornecedor com erro não derruba os outros. */
  async function enviar({ lote, convites, itens, grupos, textos, arquivos, precos } = {}) {
    const C = window.CotacoesVarejoCalc; const R = window.RFQVarejoStore; const S = window.CotacoesVarejoStore;
    const c = sb(); if (!c) throw new Error('Sem conexão com o banco.');
    if (!lote || !(grupos || []).length) throw new Error('Nada selecionado para perguntar.');
    const todosIds = Array.from(new Set(grupos.flatMap((g) => g.item_ids)));
    if (C.itensSemTexto(todosIds, textos).length) throw new Error('Escreva a pergunta de todos os itens marcados.');
    await tabelaExiste();
    const autor = emailAtual();
    const resultados = [];
    for (const g of grupos) {
      const convite = convites.find((x) => x.id === g.convite_id);
      const itensG = g.item_ids.map((id) => itens.find((x) => x.id === id)).filter(Boolean);
      const r = { convite_id: g.convite_id, nome: convite ? convite.fornecedor_nome : '?', codigos: itensG.map((i) => i.codigo), ok: false, email: null };
      try {
        if (!convite) throw new Error('Fornecedor não está mais no lote.');
        const anexos = [];
        for (const f of (arquivos || [])) anexos.push(await R.uploadAnexo(convite.id, f));
        const m = C.montarMensagemPerguntas({ lote, itens: itensG, textos, descricaoEn: S.descricaoEn });
        const t = await R.enviar({ lote, convite, mensagem: m.mensagem, anexos, tabela: m.tabela });
        r.email = t.__email || null;
        const linhas = itensG.map((it) => ({
          lote_id: lote.id, item_id: it.id, convite_id: convite.id, lote_numero: lote.numero, item_codigo: it.codigo,
          fornecedor_nome: convite.fornecedor_nome, texto: String(textos[it.id]).trim(), anexos, criado_por: autor,
          preco_na_pergunta: (precos && precos[C.chaveSel(it.id, convite.id)]) != null ? precos[C.chaveSel(it.id, convite.id)] : null,   // base para marcar 'divergente'
        }));
        const { error } = await c.from('iv_cotacao_perguntas').insert(linhas);
        if (error) throw new Error('A mensagem JÁ FOI enviada (veja nas Tratativas), mas as perguntas não foram registradas: ' + error.message);
        r.ok = true;
      } catch (e) { r.erro = e.message || String(e); }
      resultados.push(r);
    }
    if (window.VPLog) window.VPLog.registrar({ modulo: 'RFQ Importação (varejo)', acao: 'Perguntou por item a fornecedores', alvo: lote.numero + ' · ' + resultados.filter((x) => x.ok).length + '/' + resultados.length + ' fornecedor(es)', alvo_id: lote.id });
    return resultados;
  }

  /* Marca a pergunta como resolvida (some do selo e da barra). O histórico fica: nada é apagado. */
  async function resolver(id) {
    const c = sb(); if (!c) throw new Error('Sem conexão com o banco.');
    const { data, error } = await c.from('iv_cotacao_perguntas').update({ resolvido_em: new Date().toISOString(), resolvido_por: emailAtual() }).eq('id', id).is('resolvido_em', null).select('id');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Não foi possível marcar como resolvida (sem permissão ou já resolvida).');
    if (window.VPLog) window.VPLog.registrar({ modulo: 'RFQ Importação (varejo)', acao: 'Resolveu pergunta ao fornecedor', alvo: String(id), alvo_id: id });
  }

  window.CVPerguntasStore = { tabelaExiste, listarDoLote, enviar, resolver };
}());
