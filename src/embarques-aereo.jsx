/* ============================================================
   embarques-aereo.jsx — Gestão Importação · Embarques Aéreo (7.12)
   Tela NOVA e independente do marítimo (tabela própria embarques_aereos;
   nenhum arquivo do marítimo foi alterado). Dois regimes:
     • Formal  — as sete abas do marítimo, sem contêiner nem free time;
     • Courier — fluxo curto (sem Aduaneiro e sem Faturamento): a
                 transportadora entrega direto na Vertical.
   Regra pura: EmbAereoCalc. Dados: EmbarquesAereoStore. Cotações: EAFreteCotacoes.
   Spec: docs/modulos/07_suprimentos_importacao.md §7.12.
   ============================================================ */

const EA_STATUS_CONFERENCIA = ['Não se aplica', 'Aguardando conferência', 'Em conferência', 'Concluída — liberada', 'Concluída — com exigência'];
const EA_NF_STATUS = ['Autorizada', 'Cancelada', 'Denegada'];
const EA_ABAS_INFO = {
  identificacao: { label: 'Identificação', icon: 'fileText' },
  pagamentos: { label: 'Pagamentos', icon: 'dollar' },
  frete: { label: 'Frete aéreo', icon: 'send' },
  embarque: { label: 'Embarque', icon: 'globe' },
  aduaneiro: { label: 'Aduaneiro', icon: 'shield' },
  faturamento: { label: 'Faturamento', icon: 'fileSearch' },
  entrega: { label: 'Entrega', icon: 'package' },
};

const EA_VAZIO = {
  nome: '', regime: '', status_etapa: '', numero_cotacao: '',
  cotacoes_frete: [], transportadora: '', transportadora_id: null, valor_frete: '', moeda_frete: 'USD', valor_pago_rs: '',
  awb: '', companhia_aerea: '', numero_voo: '', aeroporto_origem: '', aeroporto_destino: '', data_carregamento: '',
  etd_original: '', etd_atual: '', eta_original: '', eta_atual: '', historico_etd: [], historico_eta: [], presenca_carga: '',
  peso_bruto_kg: '', volume_m3: '', volumes: '',
  ref_despachante: '', duimp: '', data_registro_duimp: '', canal_parametrizacao: '', custos_estimativa_rs: '',
  status_conferencia: '', data_conferencia: '', motivo_exigencia: '',
  empresa_desembaraco_id: null, valor_faturamento_rs: '', valor_numerario_rs: '', notas_fiscais: [], obs_financeiras: '',
  data_limite_entrega: '', local_entrega: '', data_entrega: '', observacoes: '', arquivado: false,
};

function EAAviso({ msgs, tom }) {
  if (!msgs || !msgs.length) return null;
  const cores = tom === 'erro' ? { bg: '#fee2e2', fg: '#991b1b' } : { bg: '#fef3c7', fg: '#92400e' };
  return <div style={{ padding: '8px 12px', borderRadius: 6, background: cores.bg, color: cores.fg, fontSize: 12 }}>{msgs.map((m, i) => <div key={i}>{tom === 'erro' ? '✕' : '⚠'} {m}</div>)}</div>;
}

/* ---------- P.I. vinculadas (a tela de P.I. não muda: o vínculo mora aqui) ---------- */
function EAPIs({ pis, selecionadas, onChange, mapaAereo, embarqueId }) {
  const C = window.EmbAereoCalc;
  const [busca, setBusca] = React.useState('');
  const porId = Object.fromEntries((pis || []).map((p) => [p.id, p]));
  const escolhidas = selecionadas.map((id) => porId[id]).filter(Boolean);
  const q = busca.trim().toLowerCase();
  const candidatas = (pis || []).filter((p) => !selecionadas.includes(p.id) && !/cancel/i.test(p.status || '')
    && (!q || String(p.numero_pi || '').toLowerCase().includes(q) || String(p.fornecedor || '').toLowerCase().includes(q))).slice(0, 8);
  const avisos = C.avisosVinculo(escolhidas, mapaAereo, embarqueId);
  const nota = (p) => {
    if (p.embarque_id) return ' · já em embarque marítimo';
    if (mapaAereo[p.id] && mapaAereo[p.id] !== embarqueId) return ' · já em outro embarque aéreo';
    return '';
  };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <label className="up-eyebrow muted">P.I. vinculadas (em regra, uma por embarque)</label>
      {escolhidas.length === 0 && <p className="small muted">Nenhuma P.I. vinculada. Busque abaixo pelo número ou pelo fornecedor.</p>}
      {escolhidas.map((p) => (
        <div key={p.id} className="row sb" style={{ border: '1px solid var(--border)', borderRadius: 6, padding: '8px 10px', alignItems: 'center' }}>
          <div className="small"><b>P.I. {p.numero_pi}</b>{p.fornecedor ? ' — ' + p.fornecedor : ''} · {C.fmtMoeda(p.valor_total, p.moeda || 'USD')} <span className="muted">· {p.status || 'sem status'}</span></div>
          <Button variant="ghost" size="sm" icon="x" title="Desvincular" onClick={() => onChange(selecionadas.filter((id) => id !== p.id))}/>
        </div>
      ))}
      <input className="input" placeholder="Buscar P.I. por número ou fornecedor…" value={busca} onChange={(e) => setBusca(e.target.value)}/>
      {candidatas.length === 0 && q && <div className="small muted">Nenhuma P.I. encontrada para "{busca}".</div>}
      {candidatas.map((p) => (
        <div key={p.id} className="row sb" style={{ border: '1px dashed var(--border)', borderRadius: 6, padding: '6px 10px', alignItems: 'center' }}>
          <div className="small">P.I. {p.numero_pi}{p.fornecedor ? ' — ' + p.fornecedor : ''} · {C.fmtMoeda(p.valor_total, p.moeda || 'USD')}<span className="muted">{nota(p)}</span></div>
          <Button variant="outline" size="sm" icon="plus" onClick={() => { onChange([...selecionadas, p.id]); setBusca(''); }}>Vincular</Button>
        </div>
      ))}
      <EAAviso msgs={avisos}/>
    </div>
  );
}

function EAPagamentos({ escolhidas }) {
  const C = window.EmbAereoCalc;
  if (!escolhidas.length) return <Card title="Pagamentos"><p className="small muted" style={{ textAlign: 'center', padding: '20px 0' }}>Nenhuma P.I. vinculada. Os pagamentos aparecem aqui assim que você vincular uma P.I. na aba Identificação.</p></Card>;
  const moedas = {};
  escolhidas.forEach((p) => { const m = p.moeda || 'USD'; moedas[m] = (moedas[m] || 0) + (Number(p.valor_total) || 0); });
  return (
    <Card title="Pagamentos" sub="Vêm das P.I. vinculadas — edite pela tela de P.I.">
      {Object.keys(moedas).length > 1 && <EAAviso msgs={['As P.I. vinculadas estão em moedas diferentes (' + Object.keys(moedas).map((m) => C.fmtMoeda(moedas[m], m)).join(' + ') + '). Os valores abaixo não são somados.']}/>}
      <div className="stack" style={{ gap: 8, marginTop: 8 }}>
        {escolhidas.map((pi) => {
          const total = Number(pi.valor_total) || 0;
          const quitado = window.PIStore ? window.PIStore.calcValorQuitado(pi) : null;
          const pct = total && quitado != null ? Math.round((quitado / total) * 1000) / 10 : null;
          const falta = quitado != null ? Math.max(0, total - quitado) : null;
          return (
            <div key={pi.id} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10 }}>
              <div className="row sb"><b className="small">P.I. {pi.numero_pi}{pi.fornecedor ? ' — ' + pi.fornecedor : ''}</b><span className="small">{C.fmtMoeda(total, pi.moeda || 'USD')}</span></div>
              {quitado != null && total > 0 && (
                <div className="small" style={{ marginTop: 6 }}>Pago: <b>{C.fmtMoeda(quitado, pi.moeda || 'USD')}</b> ({pct.toLocaleString('pt-BR')}%) · Falta pagar: <b style={{ color: falta > 0.005 ? '#b45309' : '#15803d' }}>{C.fmtMoeda(falta, pi.moeda || 'USD')}</b></div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ---------- Histórico de ETD/ETA (a mudança vai para cá ao salvar) ---------- */
function EAHistorico({ titulo, hist, atual, original }) {
  const C = window.EmbAereoCalc;
  const mudou = original && atual && original !== atual;
  return (
    <div>
      {(hist || []).length > 0 && (
        <table className="t" style={{ marginTop: 6 }}>
          <thead><tr><th>{titulo} anterior</th><th>Novo {titulo}</th><th>Comunicação</th><th>Registrado por</th></tr></thead>
          <tbody>{hist.map((h, i) => <tr key={i}><td>{C.fmtData(h.data_anterior)}</td><td>{C.fmtData(h.nova_data)}</td><td>{C.fmtData(h.data_comunicacao)}</td><td>{h.por || '—'}</td></tr>)}</tbody>
        </table>
      )}
      {mudou && <div className="small" style={{ color: '#92400e', marginTop: 4 }}>O {titulo} atual é diferente do original. Ao salvar, a mudança entra no histórico.</div>}
    </div>
  );
}

/* ---------- Formulário ---------- */
function EmbarqueAereoForm({ initialData, isEdit, regimeInicial, pis, mapaAereo, piIdsIniciais, onSubmit, onCancel, saving, erro }) {
  const C = window.EmbAereoCalc;
  const S = window.EmbarquesAereoStore;
  const [form, setForm] = React.useState(() => {
    const f = { ...EA_VAZIO, ...(initialData || {}) };
    if (!initialData) { f.regime = regimeInicial; f.status_etapa = C.etapaPadrao(regimeInicial); }
    f.cotacoes_frete = C.normalizarCotacoes(f.cotacoes_frete);
    return f;
  });
  const [piIds, setPiIds] = React.useState(piIdsIniciais || []);
  const [tab, setTab] = window.useRouteTab('embarques-aereo', 'identificacao', C.TODAS_ABAS);
  const [erros, setErros] = React.useState([]);
  const [empresas, setEmpresas] = React.useState([]);
  const [erroEmpresas, setErroEmpresas] = React.useState('');
  const regime = form.regime;
  const courier = regime === 'courier';
  const abas = C.abasDoRegime(regime);
  const abaAtiva = C.abaValida(regime, tab);
  const set = (campo) => (v) => setForm((f) => ({ ...f, [campo]: v }));
  const escolhidas = piIds.map((id) => (pis || []).find((p) => p.id === id)).filter(Boolean);
  const alertaLimite = C.alertaLimiteCourier(regime, escolhidas);
  const { avisos } = C.validar(form);

  React.useEffect(() => {
    if (regime !== 'formal') return undefined;
    let vivo = true;
    S.listarTransportadoras(true).then((l) => { if (vivo) { setEmpresas(l || []); setErroEmpresas(''); } }).catch((e) => { if (vivo) setErroEmpresas(e.message); });
    return () => { vivo = false; };
  }, [regime]);

  /* ETD/ETA: ao preencher a data atual com a original vazia, a original acompanha (a 1ª data é a original). */
  const setData = (atual, original) => (v) => setForm((f) => ({ ...f, [atual]: v, [original]: f[original] || v }));

  const trocarRegime = (r) => setForm((f) => ({ ...f, regime: r, status_etapa: C.ajustarEtapa(r, f.status_etapa) }));

  const enviar = () => {
    const v = C.validar(form);
    setErros(v.erros);
    if (v.erros.length) return;
    const por = (window.__VP_USER || {}).email || '';
    const hoje = C.hojeISO();
    const R = window.RolagensCalc;
    const ini = initialData || {};
    /* Mudança de data em embarque já salvo vai para o histórico (só se havia data antes e agora é outra). */
    const hEta = R ? R.registrarMudancaEta(form.historico_eta, ini.eta_atual, form.eta_atual, { data_comunicacao: hoje, por }) : form.historico_eta;
    const hEtd = R ? R.registrarMudancaEta(form.historico_etd, ini.etd_atual, form.etd_atual, { data_comunicacao: hoje, por }) : form.historico_etd;
    onSubmit({ ...form, historico_eta: hEta, historico_etd: hEtd }, piIds);
  };

  const nfs = Array.isArray(form.notas_fiscais) ? form.notas_fiscais : [];
  const setNf = (i, patch) => set('notas_fiscais')(nfs.map((n, k) => (k === i ? { ...n, ...patch } : n)));

  return (
    <Card title={isEdit ? 'Editar embarque ' + (form.nome || '') : 'Novo embarque aéreo — ' + C.rotuloRegime(regime)}>
      <Tabs tabs={abas.map((k) => ({ key: k, label: EA_ABAS_INFO[k].label, icon: EA_ABAS_INFO[k].icon }))} active={abaAtiva} onChange={setTab}/>

      {abaAtiva === 'identificacao' && (
        <div className="stack" style={{ gap: 14, marginTop: 14 }}>
          <div style={{ background: 'var(--vp-gray-50)', borderRadius: 6, padding: 12 }}>
            <label className="up-eyebrow muted">Nome do embarque (destaque)</label>
            <input className="input" style={{ fontSize: 16, fontWeight: 700 }} value={form.nome} onChange={(e) => set('nome')(e.target.value)} placeholder="Ex.: Peças urgentes — DHL"/>
          </div>
          <div className="grid-3" style={{ gap: 10 }}>
            <PIField label="Regime">
              <select className="input" value={form.regime} onChange={(e) => trocarRegime(e.target.value)}>
                {C.REGIMES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </PIField>
            <PIField label="Etapa">
              <select className="input" value={form.status_etapa} onChange={(e) => set('status_etapa')(e.target.value)}>
                {C.etapasDoRegime(regime).map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
            </PIField>
            <PIField label="Nº da cotação (só equipamento)"><PIInput value={form.numero_cotacao} onChange={set('numero_cotacao')} placeholder="Peças de reposição: deixe em branco"/></PIField>
          </div>
          {isEdit && <p className="small muted">Trocar o regime muda as abas e as etapas. O que já foi preenchido não é apagado.</p>}
          <EAPIs pis={pis} selecionadas={piIds} onChange={setPiIds} mapaAereo={mapaAereo} embarqueId={initialData ? initialData.id : null}/>
          {alertaLimite && <EAAviso msgs={[alertaLimite.msg]}/>}
        </div>
      )}

      {abaAtiva === 'pagamentos' && <div style={{ marginTop: 14 }}><EAPagamentos escolhidas={escolhidas}/></div>}

      {abaAtiva === 'frete' && (
        <div style={{ marginTop: 14 }}>
          <window.EAFreteCotacoes cotacoes={form.cotacoes_frete} onChange={set('cotacoes_frete')} embarqueId={initialData ? initialData.id : null}
            courier={courier} valorPagoRs={form.valor_pago_rs} onValorPagoRs={set('valor_pago_rs')}/>
        </div>
      )}

      {abaAtiva === 'embarque' && (
        <div className="stack" style={{ gap: 16, marginTop: 14 }}>
          <div className="grid-3" style={{ gap: 10 }}>
            <PIField label="AWB (Air Waybill)"><PIInput value={form.awb} onChange={set('awb')} placeholder="Ex.: 123-45678901"/></PIField>
            {!courier && <PIField label="Companhia aérea"><PIInput value={form.companhia_aerea} onChange={set('companhia_aerea')}/></PIField>}
            {!courier && <PIField label="Nº do voo"><PIInput value={form.numero_voo} onChange={set('numero_voo')}/></PIField>}
            {!courier && <PIField label="Aeroporto de origem (IATA)"><PIInput value={form.aeroporto_origem} onChange={(v) => set('aeroporto_origem')(C.normalizarIata(v))} placeholder="Ex.: PVG"/></PIField>}
            {!courier && <PIField label="Aeroporto de destino (IATA)"><PIInput value={form.aeroporto_destino} onChange={(v) => set('aeroporto_destino')(C.normalizarIata(v))} placeholder="Ex.: GRU"/></PIField>}
            {!courier && <PIField label="Data de carregamento (prontidão da carga)"><PIInput type="date" value={form.data_carregamento} onChange={set('data_carregamento')}/></PIField>}
          </div>
          <div className="grid-3" style={{ gap: 10 }}>
            {!courier && <PIField label="ETD original"><PIInput type="date" value={form.etd_original} onChange={set('etd_original')}/></PIField>}
            {!courier && <PIField label="ETD atual"><PIInput type="date" value={form.etd_atual} onChange={setData('etd_atual', 'etd_original')}/></PIField>}
            {!courier && <div/>}
            <PIField label="ETA original"><PIInput type="date" value={form.eta_original} onChange={set('eta_original')}/></PIField>
            <PIField label="ETA atual"><PIInput type="date" value={form.eta_atual} onChange={setData('eta_atual', 'eta_original')}/></PIField>
            {!courier && <PIField label="Presença de carga (chegada real)"><PIInput type="date" value={form.presenca_carga} onChange={set('presenca_carga')}/></PIField>}
          </div>
          {!courier && <EAHistorico titulo="ETD" hist={form.historico_etd} atual={form.etd_atual} original={(initialData || {}).etd_atual}/>}
          <EAHistorico titulo="ETA" hist={form.historico_eta} atual={form.eta_atual} original={(initialData || {}).eta_atual}/>
          <div className="grid-3" style={{ gap: 10 }}>
            <PIField label="Peso bruto (kg)"><PIInput value={form.peso_bruto_kg} onChange={set('peso_bruto_kg')} placeholder="0,000"/></PIField>
            <PIField label="Cubagem (m³)"><PIInput value={form.volume_m3} onChange={set('volume_m3')} placeholder="0,0000"/></PIField>
            <PIField label="Nº de volumes"><PIInput value={form.volumes} onChange={set('volumes')}/></PIField>
          </div>
          <div className="small muted">Peso, cubagem e volumes são os que você informa no site da transportadora. O sistema não calcula peso cubado nem taxável.</div>
        </div>
      )}

      {abaAtiva === 'aduaneiro' && !courier && (
        <div className="stack" style={{ gap: 14, marginTop: 14 }}>
          <div className="grid-3" style={{ gap: 10 }}>
            <PIField label="Ref. despachante"><PIInput value={form.ref_despachante} onChange={set('ref_despachante')}/></PIField>
            <PIField label="DUIMP"><PIInput value={form.duimp} onChange={set('duimp')}/></PIField>
            <PIField label="Data registro DUIMP"><PIInput type="date" value={form.data_registro_duimp} onChange={set('data_registro_duimp')}/></PIField>
            <PIField label="Canal parametrização"><PISelect value={form.canal_parametrizacao} onChange={set('canal_parametrizacao')} options={C.CANAIS}/></PIField>
            <PIField label="Custos/estimativa (R$)"><PIInput value={form.custos_estimativa_rs} onChange={set('custos_estimativa_rs')} placeholder="0,00"/></PIField>
            <PIField label="Status da conferência"><PISelect value={form.status_conferencia} onChange={set('status_conferencia')} options={EA_STATUS_CONFERENCIA}/></PIField>
            <PIField label="Data da conferência"><PIInput type="date" value={form.data_conferencia} onChange={set('data_conferencia')}/></PIField>
          </div>
          <PIField label="Motivo / exigência"><textarea className="input" rows={2} value={form.motivo_exigencia || ''} onChange={(e) => set('motivo_exigencia')(e.target.value)}/></PIField>
        </div>
      )}

      {abaAtiva === 'faturamento' && !courier && (
        <div className="stack" style={{ gap: 14, marginTop: 14 }}>
          {erroEmpresas && <EAAviso msgs={['Não consegui ler o Cadastro de Fornecedores: ' + erroEmpresas]}/>}
          <div className="grid-3" style={{ gap: 10 }}>
            <PIField label="Empresa de desembaraço">
              <select className="input" value={form.empresa_desembaraco_id || ''} onChange={(e) => set('empresa_desembaraco_id')(e.target.value || null)}>
                <option value="">— Selecione —</option>
                {empresas.map((f) => <option key={f.id} value={f.id}>{f.nome_fantasia || f.razao_social}</option>)}
              </select>
            </PIField>
            <PIField label="Valor do faturamento (R$)"><PIInput value={form.valor_faturamento_rs} onChange={set('valor_faturamento_rs')} placeholder="0,00"/></PIField>
            <PIField label="Valor do numerário (R$)"><PIInput value={form.valor_numerario_rs} onChange={set('valor_numerario_rs')} placeholder="0,00"/></PIField>
          </div>
          <div>
            <div className="row sb" style={{ marginBottom: 6 }}>
              <label className="up-eyebrow muted">Notas fiscais</label>
              <Button variant="outline" size="sm" icon="plus" onClick={() => set('notas_fiscais')([...nfs, { numero: '', chave: '', data_emissao: '', cliente: '', valor: '', status: 'Autorizada' }])}>Adicionar NF-e</Button>
            </div>
            {nfs.length === 0 && <p className="small muted">Nenhuma nota fiscal.</p>}
            {nfs.map((n, i) => (
              <div key={i} className="grid-3" style={{ gap: 8, border: '1px solid var(--border)', borderRadius: 6, padding: 8, marginBottom: 6 }}>
                <PIField label="Número"><PIInput value={n.numero} onChange={(v) => setNf(i, { numero: v })}/></PIField>
                <PIField label="Chave de acesso"><PIInput value={n.chave} onChange={(v) => setNf(i, { chave: v })}/></PIField>
                <PIField label="Data de emissão"><PIInput type="date" value={n.data_emissao} onChange={(v) => setNf(i, { data_emissao: v })}/></PIField>
                <PIField label="Cliente/destinatário"><PIInput value={n.cliente} onChange={(v) => setNf(i, { cliente: v })}/></PIField>
                <PIField label="Valor"><PIInput value={n.valor} onChange={(v) => setNf(i, { valor: v })}/></PIField>
                <PIField label="Status"><div className="row gap-1"><PISelect value={n.status} onChange={(v) => setNf(i, { status: v })} options={EA_NF_STATUS}/><Button variant="ghost" size="sm" icon="trash" title="Remover NF" onClick={() => set('notas_fiscais')(nfs.filter((_, k) => k !== i))}/></div></PIField>
              </div>
            ))}
          </div>
          <PIField label="Observações financeiras"><textarea className="input" rows={2} value={form.obs_financeiras || ''} onChange={(e) => set('obs_financeiras')(e.target.value)}/></PIField>
        </div>
      )}

      {abaAtiva === 'entrega' && (
        <div className="stack" style={{ gap: 14, marginTop: 14 }}>
          {courier && <p className="small muted">No courier a transportadora entrega direto na Vertical. Registre aqui a data em que chegou.</p>}
          <div className="grid-3" style={{ gap: 10 }}>
            {!courier && <PIField label="Data limite de entrega"><PIInput type="date" value={form.data_limite_entrega} onChange={set('data_limite_entrega')}/></PIField>}
            <PIField label="Local de entrega"><PIInput value={form.local_entrega} onChange={set('local_entrega')}/></PIField>
            <PIField label="Data de entrega"><PIInput type="date" value={form.data_entrega} onChange={set('data_entrega')}/></PIField>
          </div>
          <PIField label="Observações gerais"><textarea className="input" rows={3} value={form.observacoes || ''} onChange={(e) => set('observacoes')(e.target.value)}/></PIField>
        </div>
      )}

      <div className="stack" style={{ gap: 8, marginTop: 16 }}>
        <EAAviso msgs={avisos}/>
        <EAAviso msgs={erros} tom="erro"/>
        {erro && <EAAviso msgs={[erro]} tom="erro"/>}
        <div className="row gap-2" style={{ justifyContent: 'flex-end' }}>
          <Button variant="outline" onClick={onCancel}>Cancelar</Button>
          <Button variant="primary" onClick={enviar} disabled={saving}>{saving ? 'Salvando…' : (isEdit ? 'Salvar alterações' : 'Criar embarque')}</Button>
        </div>
      </div>
    </Card>
  );
}

/* ---------- Card da lista (de relance: AWB, transportadora, ETA e etapa) ---------- */
function EACard({ e, numerosPI, onEdit, onDelete, onArchive, ativo }) {
  const C = window.EmbAereoCalc;
  return (
    <div aria-current={ativo ? 'true' : undefined} style={{ background: ativo ? 'var(--vp-yellow-50, #fffbea)' : '#fff', border: ativo ? '2px solid var(--vp-yellow, #f5c400)' : '1px solid var(--border)', borderRadius: 6, padding: 14 }}>
      {ativo && <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>✎ Em edição no formulário acima</div>}
      <div className="row sb" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{e.nome}</div>
          <div className="row gap-2" style={{ flexWrap: 'wrap', margin: '4px 0' }}>
            <span className="badge">{C.rotuloRegime(e.regime)}</span>
            <StatusBadge status={e.status_etapa}/>
            {e.arquivado && <span className="badge">Arquivado</span>}
          </div>
          <div className="cell-sub mono">
            AWB: {e.awb || '—'} · Transportadora: {e.transportadora || '—'} · ETA: {C.fmtData(e.eta_atual || e.eta_original)}
          </div>
          <div className="small muted" style={{ marginTop: 4 }}>
            P.I.: {numerosPI.length ? numerosPI.join(', ') : '—'}
            {e.valor_frete != null && <span> · Frete: {C.fmtMoeda(e.valor_frete, e.moeda_frete)}</span>}
          </div>
        </div>
        <div className="row gap-1">
          <Button variant="ghost" size="sm" icon="edit" title="Editar" onClick={onEdit}/>
          {C.ehFinal(e.regime, e.status_etapa) && <Button variant="ghost" size="sm" icon="archive" title={e.arquivado ? 'Desarquivar' : 'Arquivar'} onClick={() => onArchive(!e.arquivado)}/>}
          <Button variant="ghost" size="sm" icon="trash" title="Excluir" onClick={onDelete}/>
        </div>
      </div>
    </div>
  );
}

/* ---------- Página ---------- */
function EmbarquesAereoPage() {
  const C = window.EmbAereoCalc;
  const S = window.EmbarquesAereoStore;
  const [items, setItems] = React.useState(null);
  const [pis, setPis] = React.useState([]);
  const [vinculos, setVinculos] = React.useState({ porEmbarque: {}, porPI: {} });
  const [erroCarga, setErroCarga] = React.useState('');
  const [showForm, setShowForm] = React.useState(false);
  const [editing, setEditing] = React.useState(null);
  const [regimeNovo, setRegimeNovo] = React.useState('formal');
  const [erroForm, setErroForm] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [filtroRegime, setFiltroRegime] = React.useState('Todos');
  const [filtroEtapa, setFiltroEtapa] = React.useState('Todas');
  const [showArchived, setShowArchived] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const formRef = React.useRef(null);
  React.useEffect(() => { if (showForm && formRef.current) formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [showForm, editing]);

  const reload = React.useCallback(async () => {
    try {
      const embs = await S.listarTodas();
      const [lista, vinc] = await Promise.all([S.listarPIs(), S.listarVinculos(embs.map((x) => x.id))]);
      setItems(embs); setPis(lista); setVinculos(S.indexarVinculos(vinc)); setErroCarga('');
    } catch (e) { setItems((atual) => atual || []); setErroCarga(e.message); }
  }, []);
  React.useEffect(() => { reload(); }, [reload]);

  const abrirNovo = (regime) => { setEditing(null); setRegimeNovo(regime); setErroForm(''); setShowForm(true); };
  const fechar = () => { setShowForm(false); setEditing(null); setErroForm(''); window.VpRouter.navigate('embarques-aereo'); };

  const salvar = async (form, piIds) => {
    setSaving(true); setErroForm('');
    try {
      if (editing) await S.atualizar(editing.id, form, piIds); else await S.criar(form, piIds);
      window.toast?.(editing ? 'Embarque atualizado.' : 'Embarque criado.', 'success');
      fechar(); reload();
    } catch (e) { setErroForm(e.message); window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSaving(false); }
  };
  const excluir = async (e) => {
    if (!window.confirm('Excluir o embarque "' + (e.nome || 'sem nome') + '"? Ele sai da lista; as P.I. vinculadas continuam protegidas.')) return;
    try { await S.excluir(e.id); window.toast?.('Embarque excluído.', 'success'); reload(); }
    catch (err) { window.toast?.('Erro: ' + err.message, 'error'); }
  };
  const arquivar = async (e, v) => {
    try { await S.arquivar(e.id, v); reload(); } catch (err) { window.toast?.('Erro: ' + err.message, 'error'); }
  };

  if (!C || !S) return <div style={{ padding: 40, color: '#991b1b' }}>Embarques Aéreo não carregou (EmbAereoCalc/EmbarquesAereoStore ausentes). Recarregue a página.</div>;
  if (items === null) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const numerosPI = (e) => (vinculos.porEmbarque[e.id] || []).map((id) => (pis.find((p) => p.id === id) || {}).numero_pi).filter(Boolean);
  const etapasFiltro = filtroRegime === 'Todos' ? Array.from(new Set(C.REGIMES.flatMap((r) => C.etapasDoRegime(r.id)))) : C.etapasDoRegime(filtroRegime);
  const q = search.trim().toLowerCase();
  const filtrados = items.filter((e) => {
    if (!showArchived && e.arquivado) return false;
    if (filtroRegime !== 'Todos' && e.regime !== filtroRegime) return false;
    if (filtroEtapa !== 'Todas' && e.status_etapa !== filtroEtapa) return false;
    if (!q) return true;
    return [e.nome, e.awb, e.transportadora, numerosPI(e).join(' ')].some((t) => String(t || '').toLowerCase().includes(q));
  });

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Importação · Gestão Importação</div>
          <h1 className="page-head__title">Embarques Aéreo</h1>
          <p className="page-head__sub">Importação aérea, Formal ou Courier: P.I., cotação de frete, AWB e acompanhamento até a entrega.</p>
        </div>
        <div className="page-head__r">
          <Button variant="outline" icon="plus" onClick={() => abrirNovo('courier')}>Novo — Courier</Button>
          <Button variant="primary" icon="plus" onClick={() => abrirNovo('formal')}>Novo — Formal</Button>
        </div>
      </div>

      {erroCarga && <div style={{ marginBottom: 12 }}><EAAviso tom="erro" msgs={['Não consegui carregar os embarques aéreos: ' + erroCarga]}/></div>}

      {showForm && (
        <div ref={formRef} style={{ marginBottom: 20, scrollMarginTop: 16 }}>
          <EmbarqueAereoForm key={editing ? editing.id : 'novo-' + regimeNovo} initialData={editing} isEdit={!!editing} regimeInicial={regimeNovo} pis={pis} mapaAereo={vinculos.porPI}
            piIdsIniciais={editing ? (vinculos.porEmbarque[editing.id] || []) : []} saving={saving} erro={erroForm} onSubmit={salvar} onCancel={fechar}/>
        </div>
      )}

      <div className="row gap-2" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        <input className="input" style={{ flex: 1, minWidth: 220 }} placeholder="Buscar por nome, AWB, transportadora ou P.I.…" value={search} onChange={(e) => setSearch(e.target.value)}/>
        <select className="input" style={{ width: 150 }} value={filtroRegime} onChange={(e) => { setFiltroRegime(e.target.value); setFiltroEtapa('Todas'); }}>
          <option value="Todos">Todos os regimes</option>
          {C.REGIMES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        <select className="input" style={{ width: 170 }} value={filtroEtapa} onChange={(e) => setFiltroEtapa(e.target.value)}>
          <option value="Todas">Todas as etapas</option>
          {etapasFiltro.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <Button variant={showArchived ? 'primary' : 'outline'} size="sm" onClick={() => setShowArchived((v) => !v)}>{showArchived ? 'Ocultar arquivados' : 'Mostrar arquivados'}</Button>
      </div>

      <div className="small muted" style={{ marginBottom: 10 }}>{filtrados.length} embarque(s) encontrado(s)</div>
      {filtrados.length === 0 && !erroCarga && (
        <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--fg3)', fontSize: 13, border: '1px dashed var(--border)', borderRadius: 6 }}>Nenhum embarque aéreo encontrado. Use "Novo — Formal" ou "Novo — Courier".</div>
      )}
      <div className="stack" style={{ gap: 10 }}>
        {filtrados.map((e) => (
          <EACard key={e.id} e={e} numerosPI={numerosPI(e)} ativo={showForm && editing?.id === e.id}
            onEdit={() => { setEditing(e); setErroForm(''); setShowForm(true); }} onDelete={() => excluir(e)} onArchive={(v) => arquivar(e, v)}/>
        ))}
      </div>
    </div>
  );
}

window.EmbarquesAereoPage = EmbarquesAereoPage;
