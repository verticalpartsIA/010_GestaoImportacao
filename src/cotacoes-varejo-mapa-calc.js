/* ============================================================
   cotacoes-varejo-mapa-calc.js — regras puras do MAPA COMPARATIVO compacto (RFQ Importação › Comparar).
   Testadas em cotacoes-varejo-mapa-calc.test.js. window.CVMapaCalc. Só leitura/apresentação: não mexe em preço, decisão nem gravação
   (isso continua em CotacoesVarejoCalc / CotacoesVarejoStore).
   ============================================================ */
(function () {
  'use strict';

  const FILTROS = [
    { id: 'todos', rotulo: 'Todos' },
    { id: 'semdec', rotulo: 'Sem decisão' },
    { id: 'preco', rotulo: 'Só com preço' },
    { id: 'obs', rotulo: 'Com obs. do fornecedor' },
    { id: 'aviso', rotulo: 'Com aviso' },
    { id: 'empate', rotulo: 'Empate técnico', dica: 'Itens em que dois ou mais fornecedores têm preço quase igual (diferença abaixo de ' + window.CotacoesVarejoCalc.TOLERANCIA_EMPATE_PCT + '%): vale olhar o prazo antes de decidir' },
  ];

  /* O que a célula compacta do fornecedor precisa mostrar. `qtdRef` = quantidade que escolhe a faixa de preço. */
  function resumoCelula(resp, qtdRef) {
    const C = window.CotacoesVarejoCalc;
    const faixas = resp ? C.faixasOrdenadas(resp.faixas) : [];
    if (!faixas.length) return { temPreco: false };
    const ap = C.precoNaQuantidade(resp.faixas, qtdRef) || faixas[0];
    const fora = C.faixasForaDeOrdem(resp.faixas);
    return {
      temPreco: true,
      preco: ap.preco,
      min: ap.min,
      abaixoMin: !!ap.abaixoMin,
      foraDeOrdem: fora,
      aviso: !!(ap.abaixoMin || fora),
      prazo: resp.lead_time_dias ? Number(resp.lead_time_dias) : null,
      obs: resp.obs ? String(resp.obs) : '',
      nFotos: Array.isArray(resp.fotos_fornecedor) ? resp.fotos_fornecedor.length : 0,
      certificado: !!resp.certificado_url,
      temCertificado: !!resp.tem_certificado,
      compromissoEm: resp.compromisso_certificado_em || null,   // sem data = declarado por e-mail ou anterior ao aceite no portal
      rodada: Number(resp.rodada) || 1,
      nFaixas: faixas.length,
    };
  }

  /* Um item passa pelo filtro? `ctx` = { comprada (qtd decidida), qtdRef, resps: [resposta de cada fornecedor] }. */
  function itemPassa(filtro, ctx) {
    if (!filtro || filtro === 'todos') return true;
    const rs = (ctx.resps || []).map((r) => resumoCelula(r, ctx.qtdRef));
    if (filtro === 'semdec') return !(Number(ctx.comprada) > 0);
    if (filtro === 'preco') return rs.some((r) => r.temPreco);
    if (filtro === 'obs') return rs.some((r) => r.temPreco && r.obs) || (ctx.resps || []).some((r) => r && r.obs);
    if (filtro === 'aviso') return rs.some((r) => r.aviso);
    if (filtro === 'empate') {   // preço quase igual entre fornecedores (mesma regra da barra lateral)
      const linhas = [];
      (ctx.resps || []).forEach((resp, i) => { const r = rs[i]; if (r && r.temPreco) linhas.push({ convite_id: i, moeda: (resp && resp._moeda) || 'USD', preco: r.preco, prazo: r.prazo }); });
      return window.CotacoesVarejoCalc.ordenarCotacoesDoItem(linhas, ctx.cambio).empate;
    }
    return true;
  }

  /* Fornecedores que podem ficar recolhidos (`comDecisao` = Set de convite_id com quantidade decidida, que ficam sempre visíveis): nenhum preço em nenhum item — mas só quando OUTRO fornecedor já deu preço
     (antes de qualquer resposta, todos estão "sem preço" e nenhum coluna pode sumir). `respDe(convite_id, item_id)`. */
  function convitesSemPreco(convites, itens, respDe, comDecisao) {
    const tem = {};
    convites.forEach((cv) => {
      tem[cv.id] = itens.some((it) => {
        const r = respDe(cv.id, it.id);
        return !!(r && window.CotacoesVarejoCalc.faixasOrdenadas(r.faixas).length);
      });
    });
    if (!convites.some((cv) => tem[cv.id])) return [];
    // quem já tem quantidade decidida nunca é recolhido: a coluna some, mas a quantidade continuaria somada sem como vê-la
    const decidido = comDecisao || new Set();
    return convites.filter((cv) => !tem[cv.id] && !decidido.has(cv.id)).map((cv) => cv.id);
  }

  /* Plano do botão "menor preço": para cada item COM preço (melhorDe devolve o convite vencedor), a quantidade pedida vai para esse fornecedor e as
     quantidades dos demais são zeradas. `soSemDecisao` = não mexe em item que já tem quantidade decidida. Item sem quantidade pedida (> 0) é pulado. */
  function planoMenorPreco(itens, opc) {
    const o = opc || {};
    const ids = (o.convites || []).map((cv) => cv.id);
    const plano = [];
    (itens || []).forEach((it) => {
      const qp = Number(it.quantidade_pedida);
      if (!(qp > 0)) return;
      if (o.soSemDecisao && Number(o.qtdCompradaDe(it)) > 0) return;
      const venc = o.melhorDe(it);
      if (!venc) return;
      plano.push({ itemId: it.id, conviteId: venc, qtd: qp, zerar: ids.filter((id) => id !== venc) });
    });
    return plano;
  }

  window.CVMapaCalc = { FILTROS, resumoCelula, itemPassa, convitesSemPreco, planoMenorPreco };
})();
