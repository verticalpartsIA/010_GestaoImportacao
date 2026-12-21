/* ============================================================
   obra-manual-calc.js — regras puras da tela "Nova obra (cadastro manual)"
   (módulo 9, 9.1.10). Sem acesso a dados: validação, duplicidade e textos.
   O acesso ao banco fica em obra-manual-store.js; a tela, em obra-manual.jsx.
   ============================================================ */
(function () {
  'use strict';

  const TIPOS_EQUIP = ['elevador', 'escada', 'esteira'];

  function semAcento(t) {
    return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  /** Série sem espaços; vazio vira null (a coluna aceita nulo). */
  function normalizarSerie(s) {
    const t = String(s == null ? '' : s).replace(/\s+/g, '');
    return t || null;
  }

  /** Chave de comparação de endereço: sem acento, caixa nem pontuação. Vazia se não há logradouro. */
  function chaveEndereco(logradouro, numero, cidade) {
    const norm = (v) => semAcento(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const l = norm(logradouro);
    if (!l) return '';
    return [l, norm(numero), norm(cidade)].join('|');
  }

  /** Lista de erros (texto pronto para a tela); vazia = pode gravar. */
  function validar(f, statusFlow) {
    const erros = [];
    if (!f.clienteId) erros.push('Escolha o cliente na busca do cadastro (cliente fora do cadastro precisa ser cadastrado antes em Cadastros Mestres).');
    if (!String(f.obra || '').trim()) erros.push('Informe o nome da obra.');
    if (!String(f.cidade || '').trim()) erros.push('Informe a cidade.');
    if (!/^[A-Za-z]{2}$/.test(String(f.uf || '').trim())) erros.push('Informe a UF com 2 letras.');
    if (!(statusFlow || []).includes(f.status)) erros.push('Escolha um status válido para a obra.');
    if (!TIPOS_EQUIP.includes(f.tipoEquip)) erros.push('Escolha o tipo de equipamento (elevador, escada ou esteira).');
    const cot = String(f.numeroCotacao == null ? '' : f.numeroCotacao).trim();
    if (cot && !(/^\d+$/.test(cot) && Number(cot) > 0)) erros.push('O Nº da cotação precisa ser um número inteiro maior que zero (ou fique em branco).');
    const eqs = f.equipamentos || [];
    if (!eqs.length) erros.push('Cadastre ao menos um equipamento.');
    const vistas = new Set();
    eqs.forEach((e, i) => {
      if (!String(e.descricao || '').trim()) erros.push('Equipamento ' + (i + 1) + ': informe a descrição.');
      const s = normalizarSerie(e.serie);
      if (s) {
        if (vistas.has(s)) erros.push('O nº de série ' + s + ' está repetido nesta tela.');
        vistas.add(s);
      }
    });
    return erros;
  }

  /** Observação gravada no equipamento: código do Omie e proposta (decisão do Gelson: só em observação). */
  function observacaoEquipamento(eq, hoje) {
    const d = hoje instanceof Date ? hoje : new Date();
    const dd = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    const partes = [];
    const omie = String((eq && eq.codigoOmie) || '').trim();
    const prop = String((eq && eq.proposta) || '').trim();
    const livre = String((eq && eq.observacao) || '').trim();
    if (omie) partes.push('Código Omie: ' + omie + '.');
    if (prop) partes.push('Proposta ' + prop + '.');
    if (livre) partes.push(livre.replace(/\s*$/, '') + (/[.!?]$/.test(livre) ? '' : '.'));
    partes.push('Obra cadastrada manualmente em ' + dd + ' (tratativa anterior ao hub).');
    return partes.join(' ');
  }

  /** Avisos (nunca bloqueiam): série já cadastrada e mesma obra (cliente + endereço) já existente. */
  function avisosDuplicidade({ seriesExistentes, obrasDoCliente, endereco }) {
    const avisos = [];
    (seriesExistentes || []).forEach((s) => {
      avisos.push('O nº de série ' + s.numero_serie + ' já existe no dossiê ' + s.dossier_id + '.');
    });
    const minha = chaveEndereco(endereco && endereco.logradouro, endereco && endereco.numero, endereco && endereco.cidade);
    if (minha) {
      (obrasDoCliente || []).forEach((o) => {
        const dela = chaveEndereco(o.endereco_logradouro, o.endereco_numero, o.city);
        if (dela && dela === minha) {
          avisos.push('Este cliente já tem uma obra neste endereço: ' + (o.codigo_obra || o.id) + ' (' + o.id + '). Se for a mesma obra, abra o dossiê dela e acrescente os equipamentos.');
        }
      });
    }
    return avisos;
  }

  /** Aviso fixo quando o Nº da cotação é informado. */
  function avisoCotacao(numeroCotacao) {
    const t = String(numeroCotacao == null ? '' : numeroCotacao).trim();
    if (!t) return null;
    return 'Com o Nº da cotação preenchido, a obra entra nos gatilhos, nos avais e em Prazos & Pendências dessa cotação. Preencha só se a obra nasceu de uma cotação do hub.';
  }

  window.ObraManualCalc = { TIPOS_EQUIP, normalizarSerie, chaveEndereco, validar, observacaoEquipamento, avisosDuplicidade, avisoCotacao };
})();
