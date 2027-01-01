/* ============================================================
   fabricacao-store.js — dados da tela Fabricação e da tela da oficina (31/12/2026). Só chama funções do banco (fab_* com login,
   public_oficina_* pelo token do link); não lê nem grava tabela direto. Quem decide o que pode é o banco: aqui só se traduz o erro.
   window.FabricacaoStore
   ============================================================ */
(function () {
  'use strict';
  const sb = () => window.__VP_SB && window.__VP_SB.sb;

  /* Erro das funções começa com "fabricacao: " e já vem escrito para a pessoa. O resto vira uma frase que diz o que fazer. */
  function traduzir(error) {
    const m = String((error && error.message) || error || '');
    const meu = m.match(/fabrica[cç][aã]o: ([\s\S]+)/);
    const e = new Error(meu ? meu[1].charAt(0).toUpperCase() + meu[1].slice(1) + (/[.?!]$/.test(meu[1]) ? '' : '.')
      : /PGRST202|could not find the function/i.test(m + (error && error.code)) ? 'Esta tela ainda não foi ligada no banco de dados.'
      : /JWT|permission denied|401/i.test(m) ? 'Seu acesso expirou. Entre de novo no hub.'
      : /fetch|network|load failed|timeout|abort/i.test(m) ? 'Sem resposta do servidor. Não deu para confirmar se gravou.'
      : 'Não deu certo. Tente de novo.');
    e.regra = !!meu;      // regra de negócio: repetir não adianta
    e.tecnico = m;
    return e;
  }
  /* Internet da oficina: sem limite, a chamada ficaria "Gravando…" para sempre. */
  async function rpc(nome, args) {
    const q = sb().rpc(nome, args || {});
    let t; const limite = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), 20000); });
    let r;
    try { r = await Promise.race([q, limite]); } catch (e) { throw traduzir(e); } finally { clearTimeout(t); }
    if (r.error) throw traduzir(r.error);
    return r.data;
  }

  const listar = (concluidas) => rpc('fab_ordens_listar', { p_concluidas: !!concluidas });
  const obter = (id) => rpc('fab_ordem_obter', { p_ordem: id });
  const marcar = (id, passo, feita) => rpc('fab_etapa_marcar', { p_ordem: id, p_passo: passo, p_feita: !!feita });
  const avisarProblema = (id, d) => rpc('fab_problema', { p_ordem: id, p_acao: 'abrir', p_codigo: d.codigo || null, p_texto: d.texto || null, p_para: d.para });
  const resolverProblema = (id, problema) => rpc('fab_problema', { p_ordem: id, p_acao: 'resolver', p_id: problema });
  const conferir = (id, d) => rpc('fab_ordem_conferir', { p_ordem: id, p_perdida: d.perdida || 0, p_causa: d.causa || null, p_acao: d.acao || null });
  const reabrir = (id, motivo) => rpc('fab_ordem_reabrir', { p_ordem: id, p_motivo: motivo });
  const cancelar = (id, motivo) => rpc('fab_ordem_cancelar', { p_ordem: id, p_motivo: motivo });
  const liberarCorrimao = (id, metros) => rpc('fab_corrimao_liberar', { p_ordem: id, p_metros: metros && metros.length ? metros : null });
  const registrarSobra = (id, q, obs) => rpc('fab_sobra_registrar', { p_ordem: id, p_quantidade: q, p_obs: obs || null });
  const linkDaOficina = async (id) => window.location.origin + await rpc('fab_link_obter', { p_ordem: id });
  /* Envio do item cortado: a mesma função que a Separação e a tela antiga de Corte usam. */
  const enviar = (o, destino) => rpc('separacao_enviar_destino', { p_codigo_pedido: Number(o.pedido_codigo), p_codigo: o.item_codigo, p_destino: destino, p_ordem_id: o.id });

  const oficinaObter = (token) => rpc('public_oficina_obter', { p_token: token });
  const oficinaMarcar = (token, passo, feita, por) => rpc('public_oficina_marcar', { p_token: token, p_passo: passo, p_feita: !!feita, p_por: por });
  const oficinaAvisar = (token, por, d) => rpc('public_oficina_problema', { p_token: token, p_acao: 'abrir', p_por: por, p_codigo: d.codigo || null, p_texto: d.texto || null, p_para: d.para });
  const oficinaResolver = (token, por, id) => rpc('public_oficina_problema', { p_token: token, p_acao: 'resolver', p_por: por, p_id: id });
  const oficinaSobra = (token, q, obs) => rpc('public_fab_sobra', { p_token: token, p_quantidade: q, p_obs: obs || null });

  window.FabricacaoStore = { traduzir, listar, obter, marcar, avisarProblema, resolverProblema, conferir, reabrir, cancelar, liberarCorrimao, registrarSobra, linkDaOficina, enviar,
    oficinaObter, oficinaMarcar, oficinaAvisar, oficinaResolver, oficinaSobra };
}());
