/* Contrato do Instalador assinado fora do sistema (vpsistema#93): botão do cabeçalho, janela de envio e
   seção do painel. Validação em contrato-instalador-externo-calc.js; gravação no banco. */

function ciHoje() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const CIE_MODALIDADES = [['instalacao', 'Instalação'], ['remocao', 'Remoção'], ['remocao_adequacao', 'Remoção e adequação']];

function ModalContratoExterno({ onClose, onFeito }) {
  const C = window.CIExternoCalc;
  const [op, setOp] = React.useState(null);
  const [f, setF] = React.useState({ parceiroId: '', dossierIds: [], numero: '', numeroMexido: false, modalidade: 'instalacao', objeto: '', objetoMexido: false,
    valor: '', dataAssinatura: '', observacoes: '', parcelas: [{ descricao: '', valor: '', paga: false, pagaEm: '' }] });
  const [arquivo, setArquivo] = React.useState(null);
  const [enviando, setEnviando] = React.useState(false);
  const [erro, setErro] = React.useState('');

  React.useEffect(() => {
    let vivo = true;
    window.CIExternoStore.opcoes().then((o) => { if (vivo) setOp(o); }).catch((e) => { if (vivo) setErro(e.message || String(e)); });
    return () => { vivo = false; };
  }, []);

  /* Número e objeto acompanham o Dossiê até a pessoa escrever por cima. */
  const atualizar = (patch) => setF((ant) => {
    const n = { ...ant, ...patch };
    const parc = (op && op.parceiros.find((p) => p.id === n.parceiroId)) || null;
    if (!n.numeroMexido) n.numero = C.numeroSugerido(n.dossierIds[0], op ? op.numeros : []);
    if (!n.objetoMexido) n.objeto = n.dossierIds.length ? n.dossierIds.length + '× ' + (((op && op.dossies.find((d) => d.id === n.dossierIds[0])) || {}).equip_type || 'Elevador') + ' · ' + (CIE_MODALIDADES.find((m) => m[0] === n.modalidade) || ['', ''])[1] + (parc ? ' — ' + parc.nome : '') : '';
    return n;
  });
  const parcela = (i, patch) => atualizar({ parcelas: f.parcelas.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const pend = C.pendencias(f, arquivo, ciHoje());

  const enviar = async () => {
    if (pend.length || enviando) return;
    setEnviando(true); setErro('');
    try {
      const base = window.CI.buildContract(window.CI.defaultState());
      const par = op.parceiros.find((p) => p.id === f.parceiroId) || {};
      await window.CIExternoStore.importar({
        numero: f.numero.trim(), parceiro_id: f.parceiroId, dossier_ids: f.dossierIds, modalidade: f.modalidade, objeto: f.objeto.trim(),
        valor_total: C.numero(f.valor), data_assinatura: f.dataAssinatura, observacoes: f.observacoes,
        parcelas: f.parcelas.map((p) => ({ descricao: p.descricao, valor: C.numero(p.valor), paga_em: p.paga ? p.pagaEm : '' })),
        /* Partes, para a notificação de rescisão (o contrato em si é o PDF). */
        doc: { titulo: 'Contrato assinado fora do sistema', contratante: base.contratante, contratada: { razao: par.nome, cnpj: par.cnpj || '' }, clauses: [] },
      }, arquivo);
      onFeito();
    } catch (e) { setErro(e.message || String(e)); setEnviando(false); }
  };

  const campo = (rotulo, filho) => (<div className="ci-field" style={{ marginTop: 10 }}><label>{rotulo}</label>{filho}</div>);

  return (
    <div className="ci-modal-backdrop">
      <div className="ci-modal" style={{ maxWidth: 720, width: '94vw' }}>
        <div className="ci-modal-head">
          <div><h2>Subir Contrato Externo</h2><p>Contrato já assinado fora do sistema. Entra como Assinado; nada é enviado a ninguém.</p></div>
          <button className="ci-modal-x" onClick={onClose} disabled={enviando}>✕</button>
        </div>
        <div className="ci-modal-body" style={{ maxHeight: '70vh', overflow: 'auto' }}>
          {!op && !erro && <p className="ci-legal-note">Carregando…</p>}
          {op && (
            <>
              {campo('Empresa instaladora *', (
                <select className="ci-input" aria-label="Empresa instaladora" value={f.parceiroId} onChange={(e) => atualizar({ parceiroId: e.target.value })}>
                  <option value="">Escolha…</option>
                  {op.parceiros.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.cnpj ? ' — ' + p.cnpj : ''}</option>)}
                </select>
              ))}
              {campo('Dossiê / obra *', (
                <>
                  <select className="ci-input" aria-label="Dossiê" value="" onChange={(e) => e.target.value && atualizar({ dossierIds: f.dossierIds.concat(e.target.value) })}>
                    <option value="">Adicionar Dossiê…</option>
                    {op.dossies.filter((d) => !f.dossierIds.includes(d.id)).map((d) => <option key={d.id} value={d.id}>{d.id} — {d.client_name} · {d.building_name}</option>)}
                  </select>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {f.dossierIds.map((id) => <button key={id} type="button" className="ci-mini-btn" onClick={() => atualizar({ dossierIds: f.dossierIds.filter((x) => x !== id) })}>{id} ✕</button>)}
                  </div>
                </>
              ))}
              {campo('Tipo de serviço *', (
                <select className="ci-input" aria-label="Tipo de serviço" value={f.modalidade} onChange={(e) => atualizar({ modalidade: e.target.value })}>
                  {CIE_MODALIDADES.map((m) => <option key={m[0]} value={m[0]}>{m[1]}</option>)}
                </select>
              ))}
              {campo('Número do contrato *', <input className="ci-input" aria-label="Número do contrato" value={f.numero} onChange={(e) => atualizar({ numero: e.target.value.toUpperCase(), numeroMexido: true })} placeholder="VPNI-DOS-M001" />)}
              {campo('Objeto *', <input className="ci-input" aria-label="Objeto" value={f.objeto} onChange={(e) => atualizar({ objeto: e.target.value, objetoMexido: true })} />)}
              {campo('Valor do contrato (R$) *', <input className="ci-input" aria-label="Valor do contrato" value={f.valor} onChange={(e) => atualizar({ valor: e.target.value })} inputMode="decimal" placeholder="0,00" />)}
              {campo('Data da assinatura *', <input type="date" className="ci-input" aria-label="Data da assinatura" max={ciHoje()} value={f.dataAssinatura} onChange={(e) => atualizar({ dataAssinatura: e.target.value })} />)}
              {campo('Parcelas * (somam o valor do contrato)', (
                <>
                  {f.parcelas.map((p, i) => (
                    <div key={i} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, alignItems: 'center' }}>
                      <input className="ci-input" style={{ flex: 2, minWidth: 160 }} aria-label={'Parcela ' + (i + 1) + ': descrição'} placeholder={'Descrição da parcela ' + (i + 1)} value={p.descricao} onChange={(e) => parcela(i, { descricao: e.target.value })} />
                      <input className="ci-input" style={{ width: 120 }} aria-label={'Parcela ' + (i + 1) + ': valor'} placeholder="Valor" inputMode="decimal" value={p.valor} onChange={(e) => parcela(i, { valor: e.target.value })} />
                      <label style={{ display: 'flex', gap: 4, fontWeight: 400 }}><input type="checkbox" checked={p.paga} onChange={(e) => parcela(i, { paga: e.target.checked })} />Já paga</label>
                      {p.paga && <input type="date" className="ci-input" style={{ width: 160 }} aria-label={'Parcela ' + (i + 1) + ': data do pagamento'} max={ciHoje()} value={p.pagaEm} onChange={(e) => parcela(i, { pagaEm: e.target.value })} />}
                      {f.parcelas.length > 1 && <button type="button" className="ci-mini-btn" onClick={() => atualizar({ parcelas: f.parcelas.filter((_, j) => j !== i) })}>✕</button>}
                    </div>
                  ))}
                  <button type="button" className="ci-mini-btn" onClick={() => atualizar({ parcelas: f.parcelas.concat({ descricao: '', valor: '', paga: false, pagaEm: '' }) })}>+ Parcela</button>
                </>
              ))}
              {campo('PDF assinado * (até 15 MB)', <input type="file" accept="application/pdf,.pdf" aria-label="PDF assinado" onChange={(e) => setArquivo(e.target.files[0] || null)} />)}
              {campo('Observações jurídicas', <textarea className="ci-input" rows={2} aria-label="Observações jurídicas" value={f.observacoes} onChange={(e) => atualizar({ observacoes: e.target.value })} placeholder="Plataforma de assinatura, aditivos, ressalvas…" />)}
              {pend.length > 0 && <p className="ci-legal-note">Falta: {pend[0]}{pend.length > 1 ? ' (e mais ' + (pend.length - 1) + ')' : ''}</p>}
            </>
          )}
          {erro && <div className="ci-legal-note" style={{ color: '#b00020' }}>{erro}</div>}
        </div>
        <div className="ci-modal-foot">
          <button className="ci-btn ci-btn--ghost" onClick={onClose} disabled={enviando}>Cancelar</button>
          <button className="ci-btn ci-btn--primary" onClick={enviar} disabled={!op || pend.length > 0 || enviando}>{enviando ? 'Enviando…' : 'Salvar como assinado'}</button>
        </div>
      </div>
    </div>
  );
}

function CIExternoBotao({ onFeito }) {
  const [pode, setPode] = React.useState(false);
  const [aberto, setAberto] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    if (window.CIExternoStore) window.CIExternoStore.podeImportar().then((ok) => { if (vivo) setPode(ok); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  if (!pode) return null;
  return (
    <>
      <button className="ci-tab" onClick={() => setAberto(true)}>⬆ Subir Contrato Externo</button>
      {aberto && <ModalContratoExterno onClose={() => setAberto(false)} onFeito={() => { setAberto(false); window.toast?.('Contrato externo salvo como assinado.', 'success'); onFeito && onFeito(); }} />}
    </>
  );
}

/* Seção do painel para contrato de origem externa. */
function CIExternoSection({ rec, onRefresh }) {
  const [reg, setReg] = React.useState(null);
  const [pode, setPode] = React.useState(false);
  const [erro, setErro] = React.useState('');
  React.useEffect(() => {
    let vivo = true;
    window.CIExternoStore.obter(rec.id).then((r) => { if (vivo) setReg(r); }).catch((e) => { if (vivo) setErro(e.message || String(e)); });
    window.CIExternoStore.podeImportar().then((ok) => { if (vivo) setPode(ok); }).catch(() => {});
    return () => { vivo = false; };
  }, [rec.id, rec.status]);
  const fazer = async (fn) => { setErro(''); try { await fn(); } catch (e) { setErro(e.message || String(e)); } };
  const cancelar = () => {
    const motivo = window.prompt('CANCELAR a importação de ' + rec.numero_documento + '?\n\nUse quando o contrato foi subido por engano. O PDF fica guardado, as parcelas saem e o nº de série é liberado.\n\nMotivo (ao menos 10 letras):');
    if (motivo == null) return;
    fazer(async () => { await window.CIExternoStore.cancelar(rec.id, motivo); onRefresh && onRefresh(); });
  };
  const cancelada = rec.audit && rec.audit.cancelamento_importacao;
  return (
    <div className="ci-drawer-sec">
      <h3 className="ci-drawer-sec-title">Contrato assinado fora do sistema</h3>
      {reg && (
        <div className="ci-audit-rows">
          <CIAuditRow k="Arquivo" v={reg.arquivo.nome} />
          <CIAuditRow k="Subido por" v={reg.importado_por + ' em ' + window.CIStore.fmtDateTime(reg.importado_em)} />
          <CIAuditRow k="Hash SHA-256" v={reg.arquivo.sha256} />
          {reg.observacoes && <CIAuditRow k="Observações" v={reg.observacoes} />}
        </div>
      )}
      {cancelada && <p className="ci-legal-note">Importação cancelada por {cancelada.por}: {cancelada.motivo}</p>}
      <div className="ci-drawer-actions" style={{ marginTop: 8 }}>
        <button type="button" className="ci-btn ci-btn--ghost" onClick={() => fazer(() => window.CIExternoStore.abrir(rec.id))}>Visualizar PDF</button>
        <button type="button" className="ci-btn ci-btn--ghost" onClick={() => fazer(() => window.CIExternoStore.baixar(rec.id, rec.numero_documento))}>⬇ Baixar contrato</button>
        {window.CIRescisaoBotao && <window.CIRescisaoBotao rec={rec} onRefresh={onRefresh} />}
        {pode && rec.status === 'assinado' && <button type="button" className="ci-btn ci-btn--danger" onClick={cancelar}>Cancelar importação</button>}
      </div>
      {erro && <div className="ci-legal-note" style={{ color: '#b00020' }}>{erro}</div>}
    </div>
  );
}

window.CIExternoBotao = CIExternoBotao;
window.CIExternoSection = CIExternoSection;
