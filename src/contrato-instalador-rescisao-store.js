/* ============================================================
   contrato-instalador-rescisao-store.js
   Rescisão unilateral do Contrato do Instalador (vpsistema#86). Gravação só
   pelas funções do banco (rescindir_contrato_instalador e
   registrar_envio_rescisao), que conferem a permissão.

   window.CIRescisaoStore
   ============================================================ */
(function () {
  'use strict';

  function sb() { return (window.__VP_SB || {}).sb; }

  const ERROS = {
    sem_sessao: 'Sua sessão expirou. Entre de novo pelo portal.',
    sem_permissao: 'Você não tem a permissão "Rescindir contrato". Peça ao administrador.',
    motivo_curto: 'Descreva o que aconteceu (ao menos 10 letras).',
    motivo_tipo: 'Escolha o motivo da rescisão.',
    sem_clausula: 'Marque ao menos uma cláusula do contrato.',
    texto_curto: 'O texto da notificação está curto demais.',
    nao_encontrado: 'Contrato não encontrado.',
    nao_assinado: 'Só contrato assinado pode ser rescindido.',
    distrato_assinado: 'O instalador já assinou um distrato deste contrato. Conclua o distrato.',
    canal: 'Escolha por onde a notificação foi enviada.',
    data: 'Informe a data do envio (não pode ser futura).',
  };

  async function rpc(nome, args) {
    const c = sb();
    if (!c) throw new Error('Sem conexão com o banco.');
    const { data, error } = await c.rpc(nome, args);
    if (error) throw new Error(error.message || String(error));
    if (!data || !data.ok) throw new Error(ERROS[data && data.erro] || 'Não foi possível concluir (' + ((data && data.erro) || 'sem resposta') + ').');
    return data;
  }

  async function obterPorContrato(contratoId) {
    const c = sb();
    if (!c) return null;
    const { data, error } = await c.from('contratos_instalador_rescisoes').select('*').eq('contrato_id', contratoId).limit(1);
    if (error) throw new Error(error.message || String(error));
    return (data && data[0]) || null;
  }

  /* Parcelas e recibos para a notificação. Sem acesso aos valores, ou com a leitura falhando, a lista viria
     vazia e a notificação diria que nada foi pago: nesses casos é erro, nunca zero. */
  async function lerPagamentos(contratoId) {
    const c = sb();
    if (!c) throw new Error('Sem conexão com o banco.');
    const pode = await c.rpc('vp_pode_valores', { p_tabela: 'contrato_instalador_parcelas' });
    if (pode.error) throw new Error(pode.error.message);
    if (pode.data === false) throw new Error('Você não tem acesso aos valores de pagamento a instaladores. Peça esse acesso ao administrador antes de rescindir.');
    const [p, r] = await Promise.all([
      c.from('contrato_instalador_parcelas').select('*').eq('contrato_id', contratoId),
      c.from('instalador_recibos').select('*').eq('contrato_id', contratoId),
    ]);
    if (p.error || r.error) throw new Error((p.error || r.error).message);
    return { parcelas: p.data || [], recibos: r.data || [] };
  }

  const rescindir = ({ contratoId, motivoId, descricao, clausulas, texto, valores }) => rpc('rescindir_contrato_instalador', {
    p_contrato_id: contratoId, p_motivo_tipo: motivoId, p_motivo: descricao, p_clausulas: clausulas, p_texto: texto, p_valores: valores,
  });

  const registrarEnvio = (id, data, canal, obs) => rpc('registrar_envio_rescisao', { p_id: id, p_data: data, p_canal: canal, p_obs: obs || null });

  const CANAIS = [['email', 'E-mail'], ['whatsapp', 'WhatsApp'], ['correio', 'Correio (AR)'], ['cartorio', 'Cartório'], ['maos', 'Em mãos']];

  window.CIRescisaoStore = { obterPorContrato, lerPagamentos, rescindir, registrarEnvio, CANAIS };
})();
