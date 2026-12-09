/* ============================================================
   ncm-validation-card.jsx — card do Gate de Validação de NCM
   (Engenharia & Produto, PC-13). Mostra o estado salvo do NCM da ficha
   (🟢 validado · 🟡 pendente · 🔴 revisão · ⚪ sem NCM) e, só para quem tem a
   alçada ncm-validacao.validar, os botões "Validar" e "Solicitar revisão".
   A decisão é gravada pela função ncm_decidir (o banco confere a alçada).
   Regras puras: window.NcmValidacao. Dados: window.NcmValidacaoStore.
   Exporta window.NcmValidationCard.
   ============================================================ */
(function () {
  'use strict';
  const N = () => window.NcmValidacao;
  const S = () => window.NcmValidacaoStore;
  const COR = {
    verde: { bg: '#ecfdf5', borda: '#10b981', txt: '#065f46' },
    amarelo: { bg: '#fffbeb', borda: '#FBB039', txt: '#92400e' },
    vermelho: { bg: '#fef2f2', borda: '#ef4444', txt: '#991b1b' },
    cinza: { bg: '#f3f4f6', borda: '#9ca3af', txt: '#374151' },
  };
  const ROTULO_EVENTO = {
    proposto: 'NCM proposto', validado: 'NCM validado', revisao_solicitada: 'Revisão solicitada', corrigido: 'NCM corrigido',
    sla_lembrete: 'Lembrete de prazo', sla_atraso: 'Prazo atrasado', sla_escalonado: 'Escalonado ao gestor', carga_historica: 'Carga histórica (já publicada no Omie)',
  };
  const fmt = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

  function NcmValidationCard({ fichaId, ncmAtual, solicitacao, onMudou }) {
    const [reg, setReg] = React.useState(null);
    const [pode, setPode] = React.useState(false);
    const [erro, setErro] = React.useState('');
    const [ocupado, setOcupado] = React.useState(false);
    const [modal, setModal] = React.useState(false);
    const [motivo, setMotivo] = React.useState('');
    const [dest, setDest] = React.useState('');
    const [hist, setHist] = React.useState(null);

    const carregar = React.useCallback(async () => {
      if (!fichaId) { setReg(null); return; }
      try { setErro(''); setReg(await S().obter(fichaId)); } catch (e) { setErro(e.message || 'Não consegui ler o status do NCM.'); }
    }, [fichaId]);
    React.useEffect(() => { carregar(); }, [carregar, ncmAtual]);
    React.useEffect(() => { let vivo = true; S().podeValidar().then((p) => { if (vivo) setPode(p); }); return () => { vivo = false; }; }, []);

    if (!fichaId) {
      return <div style={{ margin: '8px 0', padding: '8px 12px', border: '1px dashed #9ca3af', borderRadius: 4, fontSize: 12, color: '#374151' }}>
        ⚪ Salve a ficha para o NCM poder ser validado pela Importação.</div>;
    }
    if (erro) return <div style={{ margin: '8px 0', padding: '8px 12px', border: '1px solid #ef4444', borderRadius: 4, fontSize: 12, color: '#991b1b' }}>
      Não foi possível conferir o NCM: {erro}</div>;
    if (!reg) return null;

    const est = N().estadoDe(reg);
    const c = COR[est.cor];
    const acoes = N().acoesPermitidas(reg, pode);
    const alteradoNaTela = ncmAtual != null && String(ncmAtual).trim() !== String(reg.ncm_recomendado || '').trim();

    const decidir = async (acao, mot) => {
      setOcupado(true);
      try {
        if (acao === 'validar') await S().decidir(fichaId, acao, mot);
        else await S().solicitarRevisao(fichaId, dest, mot);
        window.toast?.(acao === 'validar' ? 'NCM validado.' : 'Revisão solicitada.', 'success');
        setModal(false); setMotivo(''); setHist(null);
        await carregar();
        if (onMudou) onMudou();
      } catch (e) { window.toast?.(e.message || 'Não foi possível registrar.', 'error'); }
      finally { setOcupado(false); }
    };
    const abrirRevisao = async () => {
      setDest(N().revisorPadrao(''));
      setModal(true);
      const autor = await S().autorDaFicha(fichaId); /* o autor da ficha vem marcado, se estiver na lista */
      setDest(N().revisorPadrao(autor));
    };
    const verHist = async () => {
      if (hist) { setHist(null); return; }
      try { setHist(await S().historico(fichaId)); } catch (e) { window.toast?.(e.message, 'error'); }
    };

    return (
      <div role="status" data-testid="ncm-card" data-estado={est.chave}
        style={{ margin: '8px 0', padding: '10px 12px', background: c.bg, border: '1px solid ' + c.borda, borderRadius: 4, fontSize: 12, color: c.txt }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <b>{est.emoji} {est.rotulo}</b>
          {reg.ncm_recomendado ? <span style={{ fontFamily: 'Courier New, monospace', fontWeight: 700 }}>{reg.ncm_recomendado}</span> : null}
          {/* a Solicitação só espelha o status da ficha: com solicitação de origem, ficha validada = NCM herdado */}
          {N().seloHerdado(reg, solicitacao ? { ncm_status: reg.ncm_status } : null) ? <span title="Ficha criada a partir de uma Solicitação cujo NCM já estava validado">✔ herdado da Solicitação</span> : null}
          {est.chave === 'validado' && reg.ncm_data_validacao ? <span>em {fmt(reg.ncm_data_validacao)}</span> : null}
          <span style={{ flex: 1 }} />
          {acoes.validar && <Button size="sm" variant="primary" disabled={ocupado} onClick={() => decidir('validar')}>Validar NCM</Button>}
          {acoes.solicitarRevisao && <Button size="sm" disabled={ocupado} onClick={abrirRevisao}>Solicitar revisão</Button>}
          <button type="button" className="btn btn--ghost btn--sm" onClick={verHist}>{hist ? 'Ocultar histórico' : 'Histórico'}</button>
        </div>
        {reg.ncm_status === 'Revisao_Solicitada' && reg.ncm_motivo_revisao ? <div style={{ marginTop: 6 }}><b>Motivo:</b> {reg.ncm_motivo_revisao}</div> : null}
        {est.chave === 'sem_ncm' && reg.ncm_status === 'Revisao_Solicitada' ? <div style={{ marginTop: 6 }}><b>🔴 Revisão solicitada</b></div> : null}
        {est.chave === 'sem_ncm' ? <div style={{ marginTop: 6 }}>Esta ficha ainda não tem NCM. Preencha o NCM e salve para a Importação poder validar.</div> : null}
        {alteradoNaTela ? <div style={{ marginTop: 6 }}>⚠ O NCM digitado é diferente do salvo. Ao salvar, o status volta para “pendente” e a Importação é avisada.</div> : null}
        {hist ? (
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {hist.length === 0 ? <li>Sem eventos.</li> : hist.map((h) => (
              <li key={h.id}>{fmt(h.data_evento)} — {ROTULO_EVENTO[h.tipo_evento] || h.tipo_evento}{h.detalhes && h.detalhes.motivo ? ': ' + h.detalhes.motivo : ''}</li>
            ))}
          </ul>
        ) : null}
        {modal ? (
          <Modal title="Solicitar revisão do NCM" width={460} onClose={() => !ocupado && setModal(false)}
            footer={<>
              <Button onClick={() => setModal(false)} disabled={ocupado}>Cancelar</Button>
              <Button variant="primary" disabled={ocupado || !dest || !N().motivoRevisaoValido(motivo)} onClick={() => decidir('solicitar_revisao', motivo)}>Solicitar revisão</Button>
            </>}>
            <label style={{ display: 'block', marginBottom: 8 }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Quem recebe a revisão</span>
              <select aria-label="Quem recebe a revisão" style={{ width: '100%' }} value={dest} onChange={(e) => setDest(e.target.value)}>
                {N().REVISORES.map((r) => <option key={r.email} value={r.email}>{r.nome}</option>)}
              </select>
            </label>
            <p style={{ marginTop: 0 }}>Explique o que precisa mudar (mínimo {N().MOTIVO_MIN} letras). Quem você escolheu é avisado.</p>
            <textarea style={{ width: '100%', minHeight: 90 }} value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus />
          </Modal>
        ) : null}
      </div>
    );
  }

  window.NcmValidationCard = NcmValidationCard;
}());
