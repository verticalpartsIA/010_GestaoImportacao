/* ============================================================
   pcp-pedido-sla.js — SLA do pedido de venda no fluxo PCP (03/10/2026).
   Marcos: entrada no Omie (etapa 20) → OP criada → produção concluída → NF emitida → despacho.
   Prazos (decisão do usuário): OP em até 1 dia útil da entrada; produção até a previsão do pedido;
   NF em até 1 dia útil após a produção; despacho em até 1 dia útil após a NF.
   Pedido marcado como "histórico" (já entregue antes do sistema) não tem SLA.
   Funções puras; datas como 'AAAA-MM-DD' (fuso local, sem new Date('aaaa-mm-dd')).
   Dia útil = segunda a sexta (feriados não considerados).
   ============================================================ */
(function () {
  // BEGIN CALC — copiado para supabase/functions/alerta-pcp-prazos/index.ts; src/alerta-pcp-paridade.test.js confere que seguem idênticos
  const dia = (s) => (s ? String(s).slice(0, 10) : null);
  const paraData = (s) => { const [a, m, d] = dia(s).split('-').map(Number); return new Date(a, m - 1, d); };
  const iso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

  // Soma n dias úteis (n>=0).
  function somarDiasUteis(s, n) {
    const dt = paraData(s);
    let falta = n;
    while (falta > 0) { dt.setDate(dt.getDate() + 1); const w = dt.getDay(); if (w !== 0 && w !== 6) falta--; }
    return iso(dt);
  }

  // Resultado de uma etapa: { limite, feito, estado } — estado: 'ok' | 'ok_atraso' | 'andamento' | 'atrasada' | 'aguardando'
  function etapa(inicio, limite, feito, hoje) {
    if (!inicio || !limite) return { limite: null, feito: dia(feito), estado: 'aguardando' };
    const f = dia(feito);
    if (f) return { limite, feito: f, estado: f <= limite ? 'ok' : 'ok_atraso' };
    return { limite, feito: null, estado: hoje > limite ? 'atrasada' : 'andamento' };
  }

  // p: { entrada_em, opCriadaEm, producaoPrazo, producaoFeita, nfEm, despachoEm, historico }
  function calcular(p, hoje) {
    if (p.historico) return { historico: true, etapas: null, atrasado: false };
    const entrada = dia(p.entrada_em);
    const op = etapa(entrada, entrada ? somarDiasUteis(entrada, 1) : null, p.opCriadaEm, hoje);
    const prod = etapa(dia(p.opCriadaEm), dia(p.producaoPrazo), p.producaoFeita, hoje);
    const prodFeita = dia(p.producaoFeita);
    const nf = etapa(prodFeita, prodFeita ? somarDiasUteis(prodFeita, 1) : null, p.nfEm, hoje);
    const nfEm = dia(p.nfEm);
    const desp = etapa(nfEm, nfEm ? somarDiasUteis(nfEm, 1) : null, p.despachoEm, hoje);
    const etapas = { op, producao: prod, nf, despacho: desp };
    const atrasado = Object.values(etapas).some(e => e.estado === 'atrasada');
    return { historico: false, etapas, atrasado };
  }

  // END CALC
  // O mesmo número pode ter mais de um registro no Omie, cada um com a sua ordem. Vale a que ainda está aberta: o faturamento é só depois da fabricação (01/01/2027).
  function ordemDoPedido(maes) {
    const l = (maes || []).filter((m) => m && m.status !== 'cancelada');
    return l.find((m) => m.status !== 'concluida') || l[0] || null;
  }
  // Situação do pedido para o Fiscal. Só fica "aguardando" com as duas coisas: fabricação toda pronta no hub E o pedido em Faturar (50) no Omie, ou além.
  // Registro em proposta (00/10) não conta. Número dividido: basta uma parte em Faturar, porque a fabricação de todas já acabou.
  function situacaoNf(regs, mae) {
    const fat = regs.filter((r) => r.faturado);
    if (regs.length && fat.length === regs.length) return 'emitida';
    if (fat.length) return 'parcial';
    if (!mae || mae.status !== 'concluida') return 'producao';
    return regs.some((r) => ['50', '60', '70'].includes(String(r.etapa))) ? 'aguardando' : 'falta_omie';
  }
  window.PcpPedidoSLA = { somarDiasUteis, etapa, calcular, ordemDoPedido, situacaoNf };
}());
