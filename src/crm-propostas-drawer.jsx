/* CRM › Propostas & Conversão — gaveta lateral "Tratar Proposta" (Fase 6B, issue #1556).
   Arquivo à parte (Art. 21): crm-propostas.jsx fica só com a tela, isto aqui é só a gaveta.
   Usa CrmPropostasStore.listarHistorico/registrarTratativa (Fase 6A, já prontos) — nunca grava no Omie.
   `onSalvo(patchLocal)` devolve o patch pro pai atualizar a lista sem recarregar tudo. */
function cpBR(iso) { return iso ? iso.split('-').reverse().join('/') : ''; }
function cpDataHora(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* Badge do status do funil (mesma linguagem visual da lista, ver crm-propostas.jsx). */
function CPStatusBadge({ status }) {
  const M = { aberta: ['info', 'Aberta'], convertida: ['success', 'Convertida'], perdida: ['danger', 'Perdida'], cancelada: ['neutral', 'Cancelada'] };
  const [v, t] = M[status] || ['neutral', status];
  return <Badge variant={v}>{t}</Badge>;
}

function CPHistoricoItem({ h }) {
  const C = window.CrmPropostasCalc;
  return (
    <div className="cp-hist-item">
      <div className="cp-hist-item__topo">
        <b>{h.acao}</b>
        <span>{cpDataHora(h.criado_em)}</span>
      </div>
      <div className="cp-hist-item__meta">
        {h.status_anterior ? (C.STATUS_TRATATIVA[h.status_anterior] || h.status_anterior) + ' → ' : ''}
        {C.STATUS_TRATATIVA[h.status_novo] || h.status_novo}
        {h.motivo_perda ? ' · ' + (C.MOTIVOS_PERDA[h.motivo_perda] || h.motivo_perda) : ''}
        {h.proximo_contato ? ' · próximo contato ' + cpBR(h.proximo_contato) : ''}
        {h.autor_email ? ' · ' + h.autor_email : ''}
      </div>
      {h.observacao ? <div className="cp-hist-item__obs">{h.observacao}</div> : null}
    </div>
  );
}

function CPDrawerTratar({ rec, onClose, onSalvo }) {
  const C = window.CrmPropostasCalc;
  const [historico, setHistorico] = React.useState(null); // null = carregando
  const [erroHistorico, setErroHistorico] = React.useState(null);
  const [statusEstagio, setStatusEstagio] = React.useState('em_negociacao');
  const [proximoContato, setProximoContato] = React.useState('');
  const [observacao, setObservacao] = React.useState('');
  const [perdendo, setPerdendo] = React.useState(false);
  const [motivoPerda, setMotivoPerda] = React.useState('');
  const [salvando, setSalvando] = React.useState(false);

  React.useEffect(() => {
    let vivo = true;
    setHistorico(null);
    setErroHistorico(null);
    window.CrmPropostasStore.listarHistorico(rec.origem, rec.chaveProposta)
      .then((h) => { if (vivo) setHistorico(h); })
      .catch((e) => { if (vivo) { setHistorico([]); setErroHistorico(e.message); } });
    return () => { vivo = false; };
  }, [rec.origem, rec.chaveProposta]);

  React.useEffect(() => {
    const onEsc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gravar = async (statusTratativa, opts) => {
    opts = opts || {};
    if (statusTratativa === 'perdida' && !motivoPerda) { window.toast?.('Informe o motivo para encerrar como Perdida.', 'error'); return; }
    setSalvando(true);
    try {
      const patch = {
        origem: rec.origem, chaveProposta: rec.chaveProposta, statusTratativa,
        motivoPerda: statusTratativa === 'perdida' ? motivoPerda : null,
        observacao: opts.observacao !== undefined ? opts.observacao : observacao,
        proximoContato: opts.manterProximoContato ? (proximoContato || null) : (opts.proximoContato !== undefined ? opts.proximoContato : (proximoContato || null)),
        statusAnterior: rec.statusFunil,
      };
      await window.CrmPropostasStore.registrarTratativa(patch);
      window.toast?.(
        statusTratativa === 'perdida' ? 'Proposta encerrada como Perdida.'
        : statusTratativa === 'ganha' ? 'Proposta marcada como Ganha.'
        : statusTratativa === 'aberta' ? 'Proposta reaberta.'
        : 'Follow-up registrado.'
      );
      onSalvo({ statusTratativa, motivoPerda: patch.motivoPerda, observacao: patch.observacao, proximoContato: patch.proximoContato });
      setObservacao('');
      setMotivoPerda('');
      setPerdendo(false);
      window.CrmPropostasStore.listarHistorico(rec.origem, rec.chaveProposta).then(setHistorico).catch(() => {});
    } catch (e) { window.toast?.('Não foi possível salvar: ' + e.message, 'error'); }
    setSalvando(false);
  };

  const aberta = rec.statusFunil === 'aberta';
  const perdida = rec.statusFunil === 'perdida';
  const slaRotulo = rec.slaFollowup
    ? ({ no_prazo: 'No prazo', atencao: 'Atenção', estourado: 'Estourado' })[rec.slaFollowup.status] + ' · ' + rec.slaFollowup.diasUteis + ' dia(s) útil(eis) em aberto'
    : null;

  return (
    <div className="cp-drawer-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="cp-drawer" role="dialog" aria-label="Tratar proposta">
        <div className="cp-drawer-head">
          <div>
            <div className="cp-drawer-head__eyebrow">{rec.origem === 'omie' ? 'Omie' : 'Hub'}</div>
            <h2>{rec.numeroDocumento || rec.chaveProposta}</h2>
            <div className="cp-drawer-head__sub">{rec.clienteNome || 'Cliente não identificado'}</div>
          </div>
          <button type="button" className="cp-drawer-x" onClick={onClose} aria-label="Fechar">×</button>
        </div>
        <div className="cp-drawer-body">
          <div className="cp-drawer-sec">
            <div className="cp-resumo">
              <div><span>Status</span><CPStatusBadge status={rec.statusFunil}/></div>
              <div><span>Valor</span><b>{fmtBRL(rec.valorTotal, { decimals: 2 })}</b></div>
              <div><span>Vendedor</span><b>{rec.vendedorNome || '—'}</b></div>
              <div><span>Emissão</span><b>{cpBR(rec.dataEmissao)}</b></div>
              {slaRotulo ? <div><span>SLA de follow-up</span><b className={'cp-sla cp-sla--' + rec.slaFollowup.status}>{slaRotulo}</b></div> : null}
              {rec.slaEmissao ? <div><span>SLA de emissão</span><b className={'cp-sla cp-sla--' + rec.slaEmissao.status}>{rec.slaEmissao.diasUteis} dia(s) útil(eis)</b></div> : null}
              {perdida && rec.motivoPerda ? <div><span>Motivo da perda</span><b>{C.MOTIVOS_PERDA[rec.motivoPerda] || rec.motivoPerda}</b></div> : null}
            </div>
          </div>

          {aberta ? (
            <div className="cp-drawer-sec">
              <div className="cp-drawer-sec-title">Registrar follow-up</div>
              <label className="cp-campo">Estágio
                <select value={statusEstagio} onChange={(e) => setStatusEstagio(e.target.value)}>
                  <option value="em_negociacao">Em negociação</option>
                  <option value="aguardando_cliente">Aguardando cliente</option>
                  <option value="sem_resposta">Sem resposta</option>
                </select>
              </label>
              <label className="cp-campo">Próximo contato (opcional)
                <input type="date" value={proximoContato} onChange={(e) => setProximoContato(e.target.value)}/>
              </label>
              <label className="cp-campo">Observação
                <textarea rows={3} value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="O que foi combinado, resumo da ligação…"/>
              </label>
              <Button variant="primary" disabled={salvando} onClick={() => gravar(statusEstagio)}>{salvando ? 'Salvando…' : 'Salvar follow-up'}</Button>

              <div className="cp-drawer-sec-title" style={{ marginTop: 20 }}>Encerrar proposta</div>
              {!perdendo ? (
                <div className="row" style={{ gap: 8 }}>
                  <Button variant="danger" disabled={salvando} onClick={() => setPerdendo(true)}>Encerrar como Perdida</Button>
                  <Button variant="outline" disabled={salvando} onClick={() => gravar('ganha')}>Marcar como Ganha</Button>
                </div>
              ) : (
                <div className="cp-perder">
                  <label className="cp-campo">Motivo da perda (obrigatório)
                    <select value={motivoPerda} onChange={(e) => setMotivoPerda(e.target.value)}>
                      <option value="">— selecione —</option>
                      {Object.entries(C.MOTIVOS_PERDA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </label>
                  <div className="row" style={{ gap: 8 }}>
                    <Button variant="danger" disabled={salvando || !motivoPerda} onClick={() => gravar('perdida')}>{salvando ? 'Salvando…' : 'Confirmar — Perdida'}</Button>
                    <Button variant="outline" disabled={salvando} onClick={() => setPerdendo(false)}>Cancelar</Button>
                  </div>
                </div>
              )}
            </div>
          ) : perdida ? (
            <div className="cp-drawer-sec">
              <div className="cp-drawer-sec-title">Reabrir</div>
              <p className="cp-drawer-texto">O cliente voltou a negociar? Reabrir volta a proposta para a fila de tratamento.</p>
              <Button variant="primary" disabled={salvando} onClick={() => gravar('aberta', { observacao: '', proximoContato: null })}>{salvando ? 'Reabrindo…' : 'Reabrir proposta'}</Button>
            </div>
          ) : null}

          <div className="cp-drawer-sec">
            <div className="cp-drawer-sec-title">Histórico</div>
            {historico === null ? <p className="cp-drawer-texto">Carregando…</p>
              : erroHistorico ? <p className="cp-drawer-texto">Não foi possível carregar o histórico: {erroHistorico}</p>
              : historico.length === 0 ? <p className="cp-drawer-texto">Nenhuma tratativa registrada ainda — esta proposta ainda não foi tratada.</p>
              : historico.map((h) => <CPHistoricoItem key={h.id} h={h}/>)}
          </div>
        </div>
      </div>
    </div>
  );
}
window.CPDrawerTratar = CPDrawerTratar;
