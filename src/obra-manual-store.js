/* ============================================================
   obra-manual-store.js — acesso a dados da tela "Nova obra (cadastro manual)"
   (módulo 9, 9.1.10). As regras (validação, duplicidade, textos) ficam em
   obra-manual-calc.js. window.ObraManualStore
   ============================================================ */
(function () {
  'use strict';

  const ALCADA = { modulo: 'status-obras', acao: 'cadastrar_manual' };

  function sb() { return (window.__VP_SB || {}).sb; }
  function usuario() { return (window.__VP_USER && window.__VP_USER.email) || 'system'; }
  function aleatorio(n) { return Math.random().toString(36).slice(2, 2 + n).toUpperCase().padEnd(n, '0'); }
  function so(v) { const t = String(v == null ? '' : v).trim(); return t || null; }

  /** Quem pode cadastrar: alçada status-obras.cadastrar_manual (Administrador passa sempre). */
  async function podeCadastrar() {
    const PS = window.PropostaStore;
    if (!PS || !PS.temCapacidade) return false;
    try { return !!(await PS.temCapacidade(ALCADA.modulo, ALCADA.acao)); } catch (e) { return false; }
  }

  let _clientes = null;
  /** Só clientes ATIVOS do cadastro (Art. 16: cliente fora do cadastro não entra). */
  async function buscarClientes(texto) {
    const S = window.CadastrosClientesStore;
    if (!S) throw new Error('Cadastro de clientes indisponível.');
    if (!_clientes) {
      const r = await S.listarTodosDetalhado();
      if (r.erro) throw new Error(r.erro);
      _clientes = r.itens;
    }
    const t = String(texto || '').trim().toLowerCase();
    if (t.length < 2) return [];
    const dig = t.replace(/\D/g, '');
    return _clientes.filter((c) => {
      if (c.ativo === false) return false;
      const alvo = [c.razao_social, c.nome_fantasia].filter(Boolean).join(' ').toLowerCase();
      if (alvo.includes(t)) return true;
      return dig.length >= 4 && String(c.cnpj || c.cpf || '').replace(/\D/g, '').includes(dig);
    }).slice(0, 12);
  }

  async function listarInstaladores() {
    if (!window.RHHomologacao) return [];
    try { return await window.RHHomologacao.listarMontadores(); } catch (e) { return []; }
  }

  /** Lê o que já existe para o aviso de duplicidade. Falha de leitura vira erro (a tela avisa). */
  async function checarDuplicidade(form) {
    const c = sb();
    if (!c) throw new Error('Banco indisponível.');
    const C = window.ObraManualCalc;
    const series = (form.equipamentos || []).map((e) => C.normalizarSerie(e.serie)).filter(Boolean);
    let seriesExistentes = [];
    if (series.length) {
      const { data, error } = await c.from('equipamentos_obra').select('numero_serie, dossier_id').in('numero_serie', series);
      if (error) throw new Error('Não consegui conferir os nºs de série: ' + error.message);
      seriesExistentes = data || [];
    }
    let obrasDoCliente = [];
    if (form.clienteId) {
      const { data, error } = await c.from('dossier_obra')
        .select('id, codigo_obra, endereco_logradouro, endereco_numero, city').eq('cliente_id', form.clienteId);
      if (error) throw new Error('Não consegui conferir as obras do cliente: ' + error.message);
      obrasDoCliente = data || [];
    }
    return C.avisosDuplicidade({
      seriesExistentes, obrasDoCliente,
      endereco: { logradouro: form.logradouro, numero: form.numero, cidade: form.cidade },
    });
  }

  /** Grava o dossiê. Devolve { id, codigoObra }. Lança erro se não gravar (Art. 9). */
  async function gravarDossie(form, clienteNome) {
    const c = sb();
    if (!c) throw new Error('Banco indisponível.');
    const id = 'DOS-M' + aleatorio(7);
    const cot = so(form.numeroCotacao);
    const { data, error } = await c.from('dossier_obra').insert({
      id,
      cliente_id: form.clienteId,
      client_name: clienteNome,
      building_name: String(form.obra).trim(),
      city: so(form.cidade), state: String(form.uf).trim().toUpperCase(),
      equip_type: form.tipoEquip,
      status_master: form.status,
      numero_cotacao: cot ? Number(cot) : null,
      endereco_logradouro: so(form.logradouro), endereco_numero: so(form.numero),
      endereco_complemento: so(form.complemento), endereco_bairro: so(form.bairro),
      endereco_cep: so(form.cep),
      created_by: usuario(), updated_by: usuario(),
    }).select('id, codigo_obra');
    if (error) throw new Error('Não gravei o dossiê: ' + error.message);
    const linha = (data || [])[0] || {};
    const codigoObra = linha.codigo_obra || null;
    await window.__DOSSIER.registrarHistorico(id, null, form.status, 'Obra cadastrada manualmente por ' + usuario());
    if (cot && window.EventosFluxo) {
      window.EventosFluxo.registrar({ evento: 'DOSSIE_CRIADO', numeroCotacao: Number(cot), alvoLabel: String(form.obra).trim(), alvoId: id });
    }
    return { id, codigoObra };
  }

  /** Grava os equipamentos de uma vez (tudo ou nada). Devolve a quantidade gravada. */
  async function gravarEquipamentos(dossierId, form) {
    const c = sb();
    const C = window.ObraManualCalc;
    const linhas = (form.equipamentos || []).map((e) => ({
      id: 'EQO-' + aleatorio(8),
      dossier_id: dossierId,
      numero_serie: C.normalizarSerie(e.serie),
      tipo: form.tipoEquip,
      descricao: String(e.descricao).trim(),
      vistoriador: 'Á definir',
      parceiro_instalador_id: so(e.instaladorId),
      observacoes: C.observacaoEquipamento(e),
      criado_por: usuario(),
    }));
    const { error } = await c.from('equipamentos_obra').insert(linhas);
    if (error) throw new Error('O dossiê foi gravado, mas os equipamentos não: ' + error.message);
    if (window.VPLog && window.VPLog.registrar) {
      window.VPLog.registrar({
        modulo: 'Dossiê de Obras', acao: 'Cadastro manual de obra', alvo: String(form.obra).trim(), alvo_id: dossierId,
        detalhe: { equipamentos: linhas.length, status: form.status },
      });
    }
    return linhas.length;
  }

  window.ObraManualStore = { ALCADA, podeCadastrar, buscarClientes, listarInstaladores, checarDuplicidade, gravarDossie, gravarEquipamentos };
})();
