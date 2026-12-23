/* ============================================================
   contrato-importado-store.js — Importar contrato de venda assinado fora do sistema (fase 1).
   Banco: tabela fechada contratos_venda_importados + funções contrato_importar/_dar_aval/_divergencia/_cancelar;
   PDFs no bucket PRIVADO `contratos-importados` (link temporário). Nenhum e-mail ou link é enviado.
   Migration: supabase/migrations/20261223150000_contrato_venda_importado.sql.
   ============================================================ */
(function () {
  'use strict';
  const BUCKET = 'contratos-importados';
  const sb = () => (window.__VP_SB || {}).sb;
  /* Antes de a migration ser aplicada a função ainda não existe: tratado como "nenhum importado". */
  const funcaoAusente = (e) => !!e && (e.code === 'PGRST202' || e.code === '42883' || e.code === '42P01' || e.code === 'PGRST205');

  async function resumo(numeroCotacao) {
    const c = sb(); if (!c || !c.rpc) return [];
    const { data, error } = await c.rpc('contrato_importado_resumo', { p_cotacao: numeroCotacao == null ? null : Number(numeroCotacao) });
    if (error) { if (funcaoAusente(error)) return []; throw error; }
    return data || [];
  }

  async function sha256(file) {
    const buf = await file.arrayBuffer();
    const h = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function subir(pasta, papel, file) {
    const c = sb();
    const path = `${pasta}/${papel}_${file.name.replace(/[^\w.\-]/g, '_')}`;
    const up = await c.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: 'application/pdf' });
    if (up.error) throw new Error(up.error.message);
    return { papel, path, nome: file.name, bytes: file.size, sha256: await sha256(file) };
  }

  /* Sobe os PDFs e grava tudo numa única função do banco. Se ela recusar, os PDFs enviados são apagados. */
  async function importar(payload, arquivos) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const pasta = crypto.randomUUID();
    const enviados = [];
    try {
      for (const [papel, file] of Object.entries(arquivos)) {
        if (file) enviados.push(await subir(pasta, papel, file));
      }
      const { data, error } = await c.rpc('contrato_importar', { p: Object.assign({}, payload, { arquivos: enviados }) });
      if (error) throw new Error(error.message);
      await registrarEventos(payload, data);
      return data;
    } catch (e) {
      if (enviados.length) await c.storage.from(BUCKET).remove(enviados.map((a) => a.path)).catch(() => {});
      throw e;
    }
  }

  /* Só o que aconteceu de verdade: não se simula envio nem assinatura no sistema. Contrato cujo equipamento já
     foi comprado não gera etapa nova. */
  async function registrarEventos(payload, r) {
    if (window.VPLog) window.VPLog.registrar({ modulo: 'Contratos & Minutas', acao: 'Importou contrato assinado fora do sistema',
      alvo: r.numero_documento, alvo_id: r.contrato_id, detalhe: { numero_original: payload.numero_original, data_assinatura: payload.data_assinatura } });
    if (!window.EventosFluxo) return;
    const alvoLabel = `${payload.dados.comprador.nome} · ${r.numero_documento} (importado, assinado em ${payload.data_assinatura.split('-').reverse().join('/')})`;
    await window.EventosFluxo.registrar({ evento: 'CONTRATO_IMPORTADO', numeroCotacao: r.numero_cotacao, alvoLabel, alvoId: r.contrato_id });
    if (!payload.equipamento_comprado) {
      await window.EventosFluxo.registrar({ evento: 'CONTRATO_VENDA_ASSINADO', numeroCotacao: r.numero_cotacao, alvoLabel, alvoId: r.contrato_id });
    }
  }

  async function listar() {
    const c = sb(); if (!c) return [];
    const { data, error } = await c.from('contratos_venda_importados').select('*').order('importado_em', { ascending: false }).limit(1000);
    if (error) { if (funcaoAusente(error)) return []; throw new Error(error.message); }
    return data || [];
  }

  async function urlDoArquivo(path) {
    const { data, error } = await sb().storage.from(BUCKET).createSignedUrl(path, 300);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  }

  async function abrirArquivo(importacaoId, papel) {
    const { data, error } = await sb().from('contratos_venda_importados').select('arquivos').eq('id', importacaoId).maybeSingle();
    if (error) throw new Error(error.message);
    const arqs = (data && data.arquivos) || [];
    const a = arqs.find((x) => x.papel === papel) || arqs.find((x) => x.papel === 'contrato');
    if (!a) throw new Error('Sem permissão para abrir o arquivo.');
    window.open(await urlDoArquivo(a.path), '_blank', 'noopener');
  }

  async function darAval(linha) {
    const c = sb();
    const { error } = await c.rpc('contrato_importado_dar_aval', { p_id: linha.id });
    if (error) throw new Error(error.message);
    if (window.VPLog) window.VPLog.registrar({ modulo: 'Engenharia', acao: 'Deu o aval ao desenho do contrato importado',
      alvo: linha.cliente_nome, alvo_id: linha.id });
    if (window.EventosFluxo && !linha.equipamento_comprado) await window.EventosFluxo.registrar({
      evento: 'PROJETO_INSTALACAO_ASSINADO', numeroCotacao: linha.numero_cotacao,
      alvoLabel: `${linha.cliente_nome} · desenho assinado fora do sistema (aval da Engenharia)`, alvoId: linha.id,
    });
  }

  async function apontarDivergencia(id, motivo) {
    const { error } = await sb().rpc('contrato_importado_divergencia', { p_id: id, p_motivo: motivo });
    if (error) throw new Error(error.message);
  }

  async function cancelar(id, motivo) {
    const { error } = await sb().rpc('contrato_importado_cancelar', { p_id: id, p_motivo: motivo });
    if (error) throw new Error(error.message);
    if (window.VPLog) window.VPLog.registrar({ modulo: 'Contratos & Minutas', acao: 'Cancelou a importação de contrato', alvo_id: id, detalhe: { motivo } });
  }

  async function equipamentoJaComprado(numeroCotacao) {
    if (numeroCotacao == null) return false;
    return (await resumo(numeroCotacao)).some((i) => i.equipamento_comprado);
  }

  /* Propostas que ainda podem receber um contrato (para o vínculo da importação). */
  async function propostasParaVinculo() {
    const c = sb(); if (!c) return [];
    const todas = [];
    for (let de = 0; de < 5000; de += 1000) {
      const { data, error } = await c.from('propostas')
        .select('id, numero_documento, titulo, valor_total, numero_cotacao, status, data_json')
        .not('status', 'in', '(cancelada,recusada)').order('numero', { ascending: false }).range(de, de + 999);
      if (error) throw new Error(error.message);
      todas.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    return todas;
  }

  async function desenhosCadastrados() {
    const { data, error } = await sb().from('projetos_elevador_desenhos')
      .select('id, referencia, arquivo_nome, cliente_nome, numero_cotacao, arquivo_url')
      .eq('tipo_documento', 'projeto_instalacao').is('excluido_em', null).order('criado_em', { ascending: false }).limit(1000);
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function temAlcada(modulo, cap) {
    return !!(window.PropostaStore && await window.PropostaStore.temCapacidade(modulo, cap));
  }

  window.ContratoImportadoStore = { resumo, importar, listar, abrirArquivo, darAval, apontarDivergencia, cancelar,
    equipamentoJaComprado, propostasParaVinculo, desenhosCadastrados, temAlcada };
}());
