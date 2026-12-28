/* Rescisão unilateral do Contrato do Instalador (vpsistema#86): botão ao lado do Distrato,
   janela de emissão e seção do painel. Regras em contrato-instalador-rescisao-calc.js. */

function ciHojeISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/* PDF de texto corrido (A4, margens de 20 mm). */
function ciBaixarNotificacao(numero, texto) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  let y = 20;
  for (const linha of pdf.splitTextToSize(String(texto), 170)) {
    if (y > 280) { pdf.addPage(); y = 20; }
    pdf.text(linha, 20, y);
    y += 5.2;
  }
  pdf.save('Notificacao-rescisao-' + numero + '.pdf');
}

function ModalRescisaoUnilateral({ rec, onClose, onFeito }) {
  const Calc = window.CIRescisaoCalc;
  const [dados, setDados] = React.useState(null);   // { contrato, opcoes, val }
  const [motivoId, setMotivoId] = React.useState('');
  const [descricao, setDescricao] = React.useState('');
  const [refs, setRefs] = React.useState([]);
  const [texto, setTexto] = React.useState('');
  const [editado, setEditado] = React.useState(false);
  const [mao, setMao] = React.useState({ ref: '', texto: '' });   // contrato externo: cláusula digitada
  const [ciente, setCiente] = React.useState(false);
  const [enviando, setEnviando] = React.useState(false);
  const [erro, setErro] = React.useState('');
  const [padrao, setPadrao] = React.useState(null);

  React.useEffect(() => {
    let vivo = true;
    window.ContratoPadraoStore.copiaParaContratoNovo('rescisao')
      .then((p) => { if (vivo) setPadrao(p); })
      .catch((e) => { if (vivo) setErro(e.message || String(e)); });
    return () => { vivo = false; };
  }, []);

  React.useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const contrato = rec.doc ? rec : await window.CIStore.getById(rec.id);
        const { parcelas, recibos } = await window.CIRescisaoStore.lerPagamentos(rec.id);
        const opcoes = Calc.opcoesDeClausulas(contrato && contrato.doc);
        if (vivo) setDados({ contrato, opcoes, parcelas, recibos, val: Calc.valores(contrato, parcelas, opcoes, recibos) });
      } catch (e) { if (vivo) setErro('Não foi possível ler o contrato: ' + (e.message || e)); }
    })();
    return () => { vivo = false; };
  }, [rec.id]);

  /* A minuta acompanha os campos até a pessoa mexer no texto. */
  React.useEffect(() => {
    if (!dados || !padrao || editado || !motivoId) return;
    setTexto(Calc.minuta({ contrato: dados.contrato, doc: dados.contrato.doc, motivoId, descricao, refs, opcoes: dados.opcoes, val: dados.val, data: ciHojeISO(), padrao }));
  }, [dados, padrao, motivoId, descricao, refs, editado]);

  const escolherMotivo = (id) => { setMotivoId(id); setRefs(Calc.clausulasSugeridas(dados.opcoes, id)); };
  const marcar = (ref) => setRefs((l) => l.includes(ref) ? l.filter((x) => x !== ref) : l.concat(ref));
  const semClausulas = !!dados && !((dados.contrato.doc || {}).clauses || []).length;
  /* Contrato sem cláusulas no sistema (externo): a cláusula é a que a pessoa digitar. */
  const digitar = (m) => {
    setMao(m);
    const ref = m.ref.trim(), txt = m.texto.trim();
    const op = ref && txt ? [{ ref, texto: txt, clausula: 'digitada' }] : [];
    /* a multa é lida do texto da cláusula: recalcula junto */
    setDados((d) => ({ ...d, opcoes: op, val: Calc.valores(d.contrato, d.parcelas, op, d.recibos) })); setRefs(op.map((o) => o.ref));
  };
  const pode = !!dados && !!motivoId && descricao.trim().length >= 10 && refs.length > 0 && texto.trim().length >= 200 && ciente && !enviando;

  const confirmar = async () => {
    if (!pode) return;
    setEnviando(true); setErro('');
    try {
      const clausulas = dados.opcoes.filter((o) => refs.includes(o.ref)).map((o) => ({ ref: o.ref, texto: o.texto }));
      await window.CIRescisaoStore.rescindir({ contratoId: rec.id, motivoId, descricao: descricao.trim(), clausulas, texto, valores: dados.val });
      onFeito();
    } catch (e) { setErro(e.message || String(e)); setEnviando(false); }
  };

  return (
    <div className="ci-modal-backdrop">
      <div className="ci-modal" style={{ maxWidth: 720, width: '94vw' }}>
        <div className="ci-modal-head">
          <div><h2>Gerar Rescisão Unilateral</h2><p>{rec.numero_documento} — {rec.contratada_nome}</p></div>
          <button className="ci-modal-x" onClick={onClose} disabled={enviando}>✕</button>
        </div>
        <div className="ci-modal-body" style={{ maxHeight: '70vh', overflow: 'auto' }}>
          <div className="ci-cond-alert"><span className="ci-cond-dot"></span>
            <span>A rescisão <b>vale na hora</b>, sem assinatura do instalador, e <b>não pode ser desfeita</b>: as parcelas pendentes são canceladas (as pagas ficam), a obra fica livre para outro instalador e o Diego é avisado. O sistema não envia a notificação nem cobra a multa.</span>
          </div>
          {!dados && !erro && <p className="ci-legal-note">Lendo o contrato…</p>}
          {dados && (
            <>
              <div className="ci-field" style={{ marginTop: 10 }}>
                <label>Motivo</label>
                <select className="ci-input" value={motivoId} onChange={(e) => escolherMotivo(e.target.value)}>
                  <option value="">Escolha…</option>
                  {Calc.MOTIVOS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
              </div>
              <div className="ci-field" style={{ marginTop: 10 }}>
                <label>O que aconteceu (mínimo 10 letras)</label>
                <textarea className="ci-input" rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Datas, faltas, avisos já feitos…" />
              </div>
              <div className="ci-field" style={{ marginTop: 10 }}>
                <label>Cláusulas deste contrato que fundamentam ({refs.length} marcada{refs.length === 1 ? '' : 's'})</label>
                <div style={{ maxHeight: 180, overflow: 'auto', border: '1px solid #ddd', borderRadius: 8, padding: 8 }}>
                  {semClausulas && (
                    <>
                      <p className="ci-legal-note">As cláusulas deste contrato não estão no sistema. Digite a cláusula que fundamenta, como está no PDF.</p>
                      <input className="ci-input" aria-label="Número da cláusula" placeholder="Número (ex.: 9.1)" value={mao.ref} onChange={(e) => digitar({ ...mao, ref: e.target.value })} />
                      <textarea className="ci-input" rows={3} aria-label="Texto da cláusula" placeholder="Texto da cláusula" value={mao.texto} onChange={(e) => digitar({ ...mao, texto: e.target.value })} />
                    </>
                  )}
                  {(semClausulas ? [] : dados.opcoes).map((o) => (
                    <label key={o.ref} style={{ display: 'flex', gap: 8, fontWeight: 400, marginBottom: 6 }}>
                      <input type="checkbox" checked={refs.includes(o.ref)} onChange={() => marcar(o.ref)} />
                      <span><b>{o.ref}</b> — {o.texto.length > 160 ? o.texto.slice(0, 160) + '…' : o.texto}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="ci-field" style={{ marginTop: 10 }}>
                <label>Texto da Notificação Extrajudicial (minuta sugerida — o Jurídico confere e ajusta)</label>
                <textarea className="ci-input" rows={14} value={texto} onChange={(e) => { setTexto(e.target.value); setEditado(true); }} placeholder="Escolha o motivo para montar a minuta." />
                {editado && <button type="button" className="ci-mini-btn" onClick={() => setEditado(false)}>Refazer a minuta com os campos acima (perde os ajustes)</button>}
              </div>
              <label style={{ display: 'flex', gap: 8, marginTop: 10, fontWeight: 400 }}>
                <input type="checkbox" checked={ciente} onChange={(e) => setCiente(e.target.checked)} />
                Conferi o texto e sei que a rescisão vale agora e não se desfaz.
              </label>
            </>
          )}
          {erro && <div className="ci-legal-note" style={{ color: '#b00020' }}>{erro}</div>}
        </div>
        <div className="ci-modal-foot">
          <button className="ci-btn ci-btn--ghost" onClick={onClose} disabled={enviando}>Cancelar</button>
          <button className="ci-btn ci-btn--danger" onClick={confirmar} disabled={!pode}>{enviando ? 'Rescindindo…' : 'Rescindir o contrato'}</button>
        </div>
      </div>
    </div>
  );
}

function useCiPodeRescindir() {
  const [pode, setPode] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    window.PropostaStore.temCapacidade('contrato-instalador', 'rescindir').then((ok) => { if (vivo) setPode(!!ok); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  return pode;
}

/* Botão que fica ao lado de "Gerar Distrato". Só em contrato assinado. */
function CIRescisaoBotao({ rec, onRefresh }) {
  const pode = useCiPodeRescindir();
  const [aberto, setAberto] = React.useState(false);
  if (!pode || rec.status !== 'assinado' || !window.CIRescisaoStore) return null;
  return (
    <>
      <button type="button" className="ci-btn ci-btn--ghost" onClick={() => setAberto(true)}>Gerar Rescisão Unilateral</button>
      {aberto && <ModalRescisaoUnilateral rec={rec} onClose={() => setAberto(false)} onFeito={() => { setAberto(false); onRefresh && onRefresh(); }} />}
    </>
  );
}

/* Contrato rescindido: a notificação (PDF) e o registro do envio. */
function CIRescisaoSection({ rec }) {
  const pode = useCiPodeRescindir();
  const [r, setR] = React.useState(undefined);
  const [data, setData] = React.useState(ciHojeISO());
  const [canal, setCanal] = React.useState('email');
  const [obs, setObs] = React.useState('');
  const [salvando, setSalvando] = React.useState(false);
  const [erro, setErro] = React.useState('');

  React.useEffect(() => {
    if (rec.status !== 'rescindido') return undefined;
    let vivo = true;
    window.CIRescisaoStore.obterPorContrato(rec.id)
      .then((x) => { if (vivo) setR(x); })
      .catch((e) => { if (vivo) { setR(null); setErro(e.message || String(e)); } });
    return () => { vivo = false; };
  }, [rec.id, rec.status]);

  if (rec.status !== 'rescindido' || r === undefined) return null;
  const Calc = window.CIRescisaoCalc;
  const nomeCanal = (id) => (window.CIRescisaoStore.CANAIS.find((c) => c[0] === id) || [id, id])[1];

  const registrar = async () => {
    setSalvando(true); setErro('');
    try { const res = await window.CIRescisaoStore.registrarEnvio(r.id, data, canal, obs); setR(res.rec); setObs(''); }
    catch (e) { setErro(e.message || String(e)); }
    setSalvando(false);
  };

  return (
    <div className="ci-drawer-sec">
      <h3 className="ci-drawer-sec-title">Rescisão unilateral</h3>
      {r && (
        <>
          <div className="ci-audit-rows">
            <CIAuditRow k="Motivo" v={r.motivo} />
            <CIAuditRow k="Vale desde" v={Calc.dataBR(r.data_eficacia)} />
            <CIAuditRow k="Emitida por" v={r.criado_por} />
            <CIAuditRow k="Parcelas canceladas" v={String((r.parcelas_removidas || []).length)} />
            {(r.envios || []).map((e, i) => <CIAuditRow key={i} k="Enviada" v={Calc.dataBR(e.data) + ' · ' + nomeCanal(e.canal) + ' · ' + e.por + (e.obs ? ' — ' + e.obs : '')} />)}
          </div>
          {!(r.envios || []).length && <div className="ci-cond-alert"><span className="ci-cond-dot"></span><span><b>Notificação ainda não enviada.</b> Baixe o PDF, envie ao instalador e registre aqui.</span></div>}
          <div className="ci-drawer-actions" style={{ marginTop: 8 }}>
            <button type="button" className="ci-btn ci-btn--ghost" onClick={() => ciBaixarNotificacao(r.numero_documento, r.texto)}>⬇ Baixar notificação</button>
          </div>
          {pode && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              <input type="date" className="ci-input" style={{ width: 160 }} aria-label="Data do envio" value={data} max={ciHojeISO()} onChange={(e) => setData(e.target.value)} />
              <select className="ci-input" style={{ width: 160 }} aria-label="Canal do envio" value={canal} onChange={(e) => setCanal(e.target.value)}>
                {window.CIRescisaoStore.CANAIS.map((c) => <option key={c[0]} value={c[0]}>{c[1]}</option>)}
              </select>
              <input className="ci-input" style={{ flex: 1, minWidth: 160 }} placeholder="Observação (opcional)" value={obs} onChange={(e) => setObs(e.target.value)} />
              <button type="button" className="ci-btn ci-btn--primary" onClick={registrar} disabled={salvando}>{salvando ? 'Registrando…' : 'Registrar envio'}</button>
            </div>
          )}
        </>
      )}
      {erro && <div className="ci-legal-note" style={{ color: '#b00020' }}>{erro}</div>}
    </div>
  );
}

window.CIRescisaoBotao = CIRescisaoBotao;
window.CIRescisaoSection = CIRescisaoSection;
