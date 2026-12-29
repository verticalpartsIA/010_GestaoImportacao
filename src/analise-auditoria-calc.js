/* CRM › Análise › Auditoria HUB × Omie: regras puras. Só aponta; nada é corrigido. docs/modulos/02_crm.md, 2.5.12.
   Datas em "AAAA-MM-DD". */
(function (root) {
  const num = (v) => Number(v) || 0;
  const centavos = (n) => Math.round(n * 100) / 100;
  const somaDias = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const br = (d) => (d ? d.split('-').reverse().join('/') : '—');
  const dia = (v) => (v ? String(v).slice(0, 10) : null);

  /* 1. Parcela em aberto para montador em obra cujo Diário de Obra não está completo.
     `diario` = linhas de acompanhamento_obra_status. `completa(linhas)` é a regra da tela do Diário
     (AcompanhamentoObraStore.resumoProgresso). */
  function montadores(pagamentos, diario, dossies, parceiros, completa) {
    const porDossie = new Map();
    let semObra = 0, qtdSemObra = 0;
    for (const p of pagamentos) {
      if (p.pago || p.fonte !== 'empresa' || num(p.valor_a_pagar) <= 0) continue;
      if (!p.dossier_id) { semObra += num(p.valor_a_pagar); qtdSemObra += 1; continue; }
      const x = porDossie.get(p.dossier_id) || { dossier: p.dossier_id, valor: 0, parcelas: 0, vencimento: null, empresas: new Set() };
      x.valor += num(p.valor_a_pagar); x.parcelas += 1;
      const venc = dia(p.data_previsao) || dia(p.data_vencimento);
      if (venc && (!x.vencimento || venc < x.vencimento)) x.vencimento = venc;
      x.empresas.add(parceiros.get(p.empresa_id) || 'Empresa não identificada');
      porDossie.set(p.dossier_id, x);
    }
    const linhas = [];
    for (const x of porDossie.values()) {
      const todas = diario.filter((i) => i.dossier_id === x.dossier);
      const itens = todas.filter((i) => i.aplica !== false); // "não se aplica" sai da conta
      const feitos = itens.filter((i) => i.flegado).length;
      if (itens.length && completa(todas)) continue;
      const ultimo = itens.filter((i) => i.flegado).map((i) => dia(i.flegado_em)).filter(Boolean).sort().pop() || null;
      linhas.push({ ...x, empresas: [...x.empresas].join(', '), valor: centavos(x.valor), feitos, itens: itens.length, ultimo, obra: (dossies.get(x.dossier) || {}).client_name || x.dossier });
    }
    linhas.sort((a, b) => b.valor - a.valor);
    return { linhas, total: centavos(linhas.reduce((s, l) => s + l.valor, 0)), semObra: centavos(semObra), qtdSemObra };
  }

  const nomeBase = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ').replace(/\b(LTDA|EIRELI|ME|EPP|SA|S A)\b/g, ' ').replace(/\s+/g, ' ').trim();

  /* 2. Cliente com obra no HUB e título vencido no Omie. Liga pelo código do Omie; sem ele, pelo nome (marcado). */
  function vencidosComObra(vencidos, dossies, codigoDoCliente) {
    const clientes = new Map();
    for (const v of vencidos) {
      const k = v.codigo_cliente || v.cliente;
      const x = clientes.get(k) || { codigo: v.codigo_cliente, cliente: v.cliente, valor: 0, desde: v.vencimento, titulos: 0 };
      x.valor += num(v.valor); x.titulos += 1;
      if (v.vencimento < x.desde) x.desde = v.vencimento;
      clientes.set(k, x);
    }
    const obras = [...dossies.values()];
    const linhas = [];
    for (const c of clientes.values()) {
      let ligadas = obras.filter((d) => d.cliente_id && c.codigo && codigoDoCliente.get(d.cliente_id) === Number(c.codigo));
      const porCodigo = ligadas.length > 0;
      if (!porCodigo) {
        const nome = nomeBase(c.cliente);
        ligadas = nome.length < 8 ? [] : obras.filter((d) => { const n = nomeBase(d.client_name); return n === nome || (n.length >= 8 && (n.startsWith(nome) || nome.startsWith(n))); });
      }
      if (!ligadas.length) continue;
      linhas.push({ ...c, valor: centavos(c.valor), porNome: !porCodigo, situacao: [...new Set(ligadas.map((d) => d.status_master))].join(', ') });
    }
    linhas.sort((a, b) => b.valor - a.valor);
    return { linhas, total: centavos(linhas.reduce((s, l) => s + l.valor, 0)), obrasSemCliente: obras.filter((d) => !d.cliente_id).length, obras: obras.length };
  }

  /* 3. Embarques cuja etapa não combina com as datas. */
  function embarques(lista, hoje) {
    const linhas = [];
    for (const e of lista) {
      if (e.arquivado || e.data_entrega) continue;
      const etd = dia(e.etd_atual), eta = dia(e.eta_atual) || dia(e.eta_santos), etapa = e.status_etapa || '';
      const motivos = [];
      if (etd && eta && eta < etd) motivos.push(`chegada (${br(eta)}) anterior à saída (${br(etd)})`);
      if (['Pagamento', 'Produção'].includes(etapa)) {
        if (eta && eta <= somaDias(hoje, 7)) motivos.push(`chegada prevista para ${br(eta)} e ainda em ${etapa}`);
        if (!etd && !eta) motivos.push('sem data de saída nem de chegada');
      }
      if (etapa === 'Embarque' && eta && eta < hoje && !e.presenca_carga) motivos.push(`chegada prevista para ${br(eta)} passou sem presença de carga`);
      if (etapa === 'Desembaraço' && !e.di) motivos.push('em desembaraço sem declaração de importação');
      if (motivos.length) linhas.push({ nome: e.nome_embarque, etapa, motivos: motivos.join('; ') });
    }
    return linhas.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR', { numeric: true }));
  }

  /* 4. Obra em instalação ou já entregue sem a entrega do equipamento marcada. */
  const EM_INSTALACAO = ['Instalação'];
  const JA_ENTREGUE = ['DataBook', 'Entregue', 'Manutenção preventiva'];
  function entregas(dossies) {
    const conta = (estados) => {
      const todas = [...dossies.values()].filter((d) => estados.includes(d.status_master));
      return { total: todas.length, sem: todas.filter((d) => !d.equipamento_entregue) };
    };
    return { instalacao: conta(EM_INSTALACAO), entregue: conta(JA_ENTREGUE) };
  }

  /* Pontos do cálculo que dependem de acerto no Omie. */
  function pontosOmie({ dre, notas, lancamentos, ano }) {
    const doAno = (d) => String(d).startsWith(String(ano) + '-');
    const inutilizadas = notas.filter((n) => n.inutilizada && n.tipo_nf === '1' && doAno(n.data));
    const trocados = lancamentos.filter((l) => l.categoria === '1.04.01' && l.natureza === 'P' && l.situacao !== 'Previsto' && doAno(l.data));
    return {
      semCusto: dre.semCusto,
      semLinha: dre.semLinha,
      inutilizadas: { qtd: inutilizadas.length, valor: centavos(inutilizadas.reduce((s, n) => s + num(n.valor), 0)) },
      pagoComoAdiantamentoDeCliente: { qtd: trocados.length, valor: centavos(trocados.reduce((s, l) => s + Math.abs(num(l.valor)), 0)) },
    };
  }

  const api = { montadores, vencidosComObra, embarques, entregas, pontosOmie, nomeBase };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AnaliseAuditoriaCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
