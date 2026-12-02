/* ============================================================
   embarques-logistica.jsx — Importação · lista de embarques, Detalhe do embarque e Novo embarque (ImportacaoPage, ImportacaoDetail, ModalNovoEmbarque)
   Movido de src/logistica.jsx em 30/11/2026 (cópia fiel, sem mudar comportamento; Art. 21 da Constituição). Scripts clássicos
   compartilham o escopo global: os identificadores (EI_*, rt*, ei*) continuam únicos no projeto.
   ============================================================ */

/* ---------- Armadores suportados pela Sinay/Safecube Container Tracking API
   (código SCAC = parâmetro "sealine" da API) — lista das principais linhas
   globais citadas na doc; a API cobre 170+, isso aqui é só o que o time usa. */
const EI_SEALINES = [
  { code: 'MAEU', name: 'Maersk' },
  { code: 'MSCU', name: 'MSC' },
  { code: 'CMDU', name: 'CMA CGM' },
  { code: 'HLCU', name: 'Hapag-Lloyd' },
  { code: 'COSU', name: 'COSCO' },
  { code: 'EGLV', name: 'Evergreen' },
  { code: 'ONEY', name: 'ONE (Ocean Network Express)' },
  { code: 'YMLU', name: 'Yang Ming' },
  { code: 'HDMU', name: 'HMM' },
  { code: 'ZIMU', name: 'ZIM' },
  { code: 'PABV', name: 'Pan Ocean' },
  { code: 'WHLC', name: 'Wan Hai' },
];
function eiSealineName(code) { return (EI_SEALINES.find(s => s.code === code) || {}).name || code || ''; }

/* ---------- Timeline padrão (9 fases do workflow de importação) ---------- */
function buildMilestones(status, etd, eta) {
  const phases = [
    "Produção concluída",
    "Embarcado (gate-in / load)",
    "Saiu do porto de origem",
    "Em trânsito marítimo",
    "Chegada prevista (ETA)",
    "Atracação",
    "Desembaraço aduaneiro",
    "Transporte nacional",
    "Entregue na obra",
  ];
  // índice da fase "atual" conforme o status escolhido
  const curIdx = status === "Entregue" ? 9
    : status === "Aguardando liberação" ? 6   // desembaraço em andamento
    : 3;                                        // Em trânsito → fase marítima
  return phases.map((label, i) => ({
    label,
    date: i === 0 ? (etd || "—") : i === 4 ? (eta || "—") : "—",
    state: i < curIdx ? "done" : i === curIdx ? "current" : "future",
  }));
}

/* ---------- Diferença em dias entre 2 datas ISO (yyyy-mm-dd) ---------- */
function diffDiasISO(a, b) {
  if (!a || !b) return 0;
  const da = new Date(a + 'T00:00:00');
  const db = new Date(b + 'T00:00:00');
  return Math.round((da - db) / 86400000);
}

/* 11/09 — achado real: quando uma Edge Function responde com status de
   erro (4xx/5xx), o cliente supabase-js devolve um `error` com mensagem
   SEMPRE genérica ("Edge Function returned a non-2xx status code") —
   o JSON de erro de verdade que a função manda (ex.: "Falha ao enviar
   e-mail via SMTP", "Nenhum destinatário válido") fica escondido dentro
   de `error.context` (a Response crua), e o toast mostrava só a
   mensagem genérica, inútil pro usuário entender o que deu errado. Esta
   função lê o corpo real quando existe. */
async function extrairErroFuncao(error) {
  if (!error) return 'Erro desconhecido';
  try {
    if (error.context && typeof error.context.json === 'function') {
      const body = await error.context.clone().json();
      if (body && body.error) return body.error + (body.detail ? ' — ' + body.detail : '');
    }
  } catch (e) { /* corpo não era JSON — segue pro fallback abaixo */ }
  return error.message || String(error);
}
/* 11/09 — confirmado via teste real (arquivo aleatório, não suposição):
   2.5MB passa, 3.5MB estoura WORKER_RESOURCE_LIMIT na Edge Function
   send-email (denomailer construindo o MIME do anexo). Espelha o mesmo
   limite fixado lá — avisa aqui ANTES de tentar enviar. */
const MAX_ANEXO_TOTAL = 2.5 * 1024 * 1024;
const EMAIL_VALIDO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validarEmails(destinatariosStr) {
  const lista = String(destinatariosStr || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!lista.length) return 'Digite ao menos um e-mail de destino.';
  const invalido = lista.find((e) => !EMAIL_VALIDO_RE.test(e));
  if (invalido) return `"${invalido}" não parece um e-mail válido (formato esperado: nome@dominio.com).`;
  return null;
}

/* ---------- Sincronização AIS (Edge Function ais-sync) ---------- */
async function runAisSync() {
  const { data, error } = await window.__VP_SB.sb.functions.invoke('ais-sync');
  if (error) { window.toast('Falha na sincronização AIS: ' + (error.message || error), 'error'); return null; }
  const reais = (data && data.real) || 0;
  if (reais > 0) window.toast(`Posições atualizadas: ${reais} navio(s) com leitura real.`, 'success');
  else {
    let motivo = '';
    try { const r = await window.__VP_SB.sb.from('embarques').select('tracking_erro').eq('teste', false).neq('status', 'Entregue').not('tracking_erro', 'is', null).limit(1); motivo = rtExplicaErro(r.data && r.data[0] && r.data[0].tracking_erro); } catch (e) { /* sem motivo */ }
    window.toast('Nenhuma leitura real obtida. ' + (motivo || 'A consulta de rastreio está com erro (veja o motivo no detalhe do embarque).'), 'error');
  }
  return data;
}

/* ---------- Documentos do embarque (checklist persistente) ---------- */
// Aceita tanto o formato antigo (strings "BL ✓") quanto o novo ({nome, pronto}).
function normDocs(docs) {
  return (docs || []).map(d =>
    typeof d === "string"
      ? { nome: d.replace(/\s*✓\s*$/, "").trim() || d, pronto: d.includes("✓") }
      : { nome: d.nome, pronto: !!d.pronto });
}

function DocsCard({ docs, onChange }) {
  const [novo, setNovo] = React.useState("");
  const list = normDocs(docs);
  const prontos = list.filter(d => d.pronto).length;

  const toggle = (i) => onChange(list.map((d, idx) => idx === i ? { ...d, pronto: !d.pronto } : d));
  const remove = (i) => onChange(list.filter((_, idx) => idx !== i));
  const add = () => { const n = novo.trim(); if (!n) return; onChange([...list, { nome: n, pronto: false }]); setNovo(""); };

  return (
    <Card title="Documentos" sub={`${prontos}/${list.length} prontos`}>
      <div className="grid-3" style={{ gap: 10 }}>
        {list.map((d, i) => (
          <div key={i} onClick={() => toggle(i)} title="Clique para alternar pronto/pendente"
            style={{ padding: 12, background: d.pronto ? "var(--vp-success-tint)" : "var(--vp-gray-50)", border: "1px solid " + (d.pronto ? "var(--vp-success)" : "var(--border)"), display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
            <Icon.fileText size={18} color={d.pronto ? "var(--vp-success)" : "var(--fg3)"}/>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500 }}>{d.nome}</div>
              <div className="up-eyebrow" style={{ fontSize: 9, color: d.pronto ? "var(--vp-success-ink)" : "var(--fg3)" }}>{d.pronto ? "✓ pronto" : "pendente"}</div>
            </div>
            <button title="Remover" onClick={(ev) => { ev.stopPropagation(); remove(i); }}
              style={{ border: "none", background: "transparent", cursor: "pointer", color: "var(--fg3)", padding: 2, lineHeight: 1 }}>
              <Icon.x size={12}/>
            </button>
          </div>
        ))}
        {list.length === 0 ? <div className="muted small" style={{ gridColumn: "1/-1" }}>Nenhum documento. Adicione abaixo.</div> : null}
      </div>
      <div className="row gap-2" style={{ marginTop: 12 }}>
        <input className="input" value={novo} onChange={(e) => setNovo(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") add(); }}
          placeholder="Novo documento (ex.: Certificado de Origem)" style={{ flex: 1 }}/>
        <Button variant="outline" size="sm" icon="plus" onClick={add}>Adicionar</Button>
      </div>
    </Card>
  );
}

/* ---------- MODAL: Novo Embarque ---------- */
function ModalNovoEmbarque({ onClose, onSaved, prefill }) {
  const [f, setF] = React.useState({
    client: prefill?.client || '', supplier: prefill?.supplier || '', vessel:'', imo:'', sealine:'',
    bl:'', invoiceNumber: prefill?.invoiceNumber || '',
    invoiceValue: prefill?.invoiceValue || '', invoiceCurrency: prefill?.invoiceCurrency || 'USD',
    containerNumber:'', seal:'', containers:'1', type:'40HC', freight:'FCL',
    from:'Xangai, CN', to:'Santos, BR',
    etd:'', eta:'', status:'Em trânsito', obraId:'',
  });
  const [saving, setSaving] = React.useState(false);
  const [obras, setObras] = React.useState([]);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  React.useEffect(() => {
    window.__VP_SB.sb.from('dossier_obra').select('id,client_name,building_name,city,state')
      .then(({ data }) => setObras(data || []));
  }, []);

  const save = async () => {
    if (!f.client.trim()) return window.toast('Cliente é obrigatório.', 'warning');
    if (!f.eta) return window.toast('ETA é obrigatória.', 'warning');
    setSaving(true);
    /* Portão único (auditoria 12/10): o embarque nasce em `embarques_importacao` (fonte da verdade, Gestão Importação)
       e `embarques` fica só como espelho de rastreio (origem_embarque_importacao_id). Antes esta tela inseria direto em
       `embarques`, sem origem — embarque órfão, fora da Gestão Importação e sem vínculo com P.I./cotação. */
    let origemId = null;
    if (window.EmbarquesImportacaoStore?.criar) {
      try {
        const ei = await window.EmbarquesImportacaoStore.criar({
          nome_embarque: f.client, numero_cotacao: prefill?.numeroCotacao ?? null,
          navio: f.vessel, awb_bl: f.bl, sealine: f.sealine,
          porto_origem: f.from, porto_destino: f.to, etd_original: f.etd, etd_atual: f.etd, eta_santos: f.eta,
          containers: f.containerNumber ? [{ numero: f.containerNumber, tipo_tamanho: f.type }] : [],
        }, []);
        origemId = ei?.id || null;
      } catch (e) { console.warn('[ModalNovoEmbarque] não criou em embarques_importacao', e); }
    }
    if (origemId) {
      const { data: espelho } = await window.__VP_SB.sb.from('embarques').select('id').eq('origem_embarque_importacao_id', origemId).maybeSingle();
      if (espelho) { // o store já espelhou (tinha BL/container): só completa os campos desta tela
        setSaving(false);
        await window.__VP_SB.sb.from('embarques').update({
          supplier: f.supplier || null, project_id: f.obraId || null, imo: f.imo || null,
          invoice_number: f.invoiceNumber || null, invoice_value: f.invoiceValue ? parseFloat(f.invoiceValue) : null,
          invoice_currency: f.invoiceCurrency || 'USD', seal: f.seal || null, freight_condition: f.freight,
          cotacao_fornecedor_id: prefill?.cotacaoFornecedorId || null,
        }).eq('id', espelho.id);
        window.toast('Embarque criado!', 'success'); onSaved?.(); onClose();
        if (f.status !== 'Entregue') runAisSync();
        return;
      }
    }
    const id = 'EM-' + Date.now().toString().slice(-6);
    const { error } = await window.__VP_SB.sb.from('embarques').insert({
      id,
      origem_embarque_importacao_id: origemId,
      client: f.client, supplier: f.supplier || null,
      project_id: f.obraId || null,
      cotacao_fornecedor_id: prefill?.cotacaoFornecedorId || null,
      numero_cotacao: prefill?.numeroCotacao != null ? prefill.numeroCotacao : null,
      vessel: f.vessel || null, imo: f.imo || null,
      line: f.sealine ? eiSealineName(f.sealine) : null, sealine: f.sealine || null,
      bl: f.bl || null,
      invoice_number: f.invoiceNumber || null,
      invoice_value: f.invoiceValue ? parseFloat(f.invoiceValue) : null,
      invoice_currency: f.invoiceCurrency || 'USD',
      container_number: f.containerNumber || null, seal: f.seal || null,
      freight_condition: f.freight,
      origin: f.from, destination: f.to,
      etd: f.etd || null, eta: f.eta, eta_original: f.eta,
      status: f.status, containers: parseInt(f.containers) || 1,
      container_type: f.type, position: 0,
      lat: null, lng: null, speed: null, heading: null, channel: null,
      di_number: null, di_date: null,
      siscomex_status: f.status === "Entregue" ? "Desembaraçado"
        : f.status === "Aguardando liberação" ? "Em conferência aduaneira"
        : "Aguardando chegada do navio",
      milestones: buildMilestones(f.status, f.etd, f.eta), docs: [],
    });
    setSaving(false);
    if (error) return window.toast('Erro: ' + error.message, 'error');
    window.toast('Embarque criado!', 'success');
    onSaved?.(); onClose();
    // Posiciona o navio no mapa imediatamente (sem esperar o próximo sync manual).
    if (f.status !== 'Entregue') runAisSync();
  };

  const fld = (label, key, type='text', ph='', opts=null) => (
    <div className="stack" style={{ gap:4 }}>
      <label className="up-eyebrow muted">{label}</label>
      {opts
        ? <select className="input" value={f[key]} onChange={e => set(key, e.target.value)}>
            {opts.map(o => <option key={o}>{o}</option>)}
          </select>
        : <input className="input" type={type} value={f[key]} onChange={e => set(key, e.target.value)} placeholder={ph}/>
      }
    </div>
  );

  const sectionLabel = (t) => (
    <div className="up-eyebrow muted" style={{ fontSize:9, letterSpacing:'.08em', marginTop:4 }}>{t}</div>
  );

  return (
    <Modal title="Novo Embarque" onClose={onClose} width={600}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={save} disabled={saving}>{saving ? 'Salvando…' : 'Criar Embarque'}</Button>
      </>}>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        {sectionLabel('Projeto & Fornecedor')}
        <div className="grid-2" style={{ gap:12 }}>
          {fld('Cliente *', 'client', 'text', 'Condomínio Ed. Itacolomi…')}
          {fld('Fornecedor', 'supplier', 'text', 'Ex.: Tianjin Control Systems')}
        </div>
        <div className="stack" style={{ gap:4 }}>
          <label className="up-eyebrow muted">Obra (Dossiê) — vincula cidade/UF p/ transporte nacional</label>
          <select className="input" value={f.obraId} onChange={e => set('obraId', e.target.value)}>
            <option value="">— Sem vínculo —</option>
            {obras.map(o => (
              <option key={o.id} value={o.id}>{o.building_name} · {o.client_name} ({o.city || '—'}/{o.state || '—'})</option>
            ))}
          </select>
        </div>

        {sectionLabel('Invoice')}
        <div className="grid-3" style={{ gap:12 }}>
          {fld('Nº Invoice', 'invoiceNumber', 'text', 'HSL-2026-0418')}
          {fld('Valor', 'invoiceValue', 'number', '128400')}
          {fld('Moeda', 'invoiceCurrency', 'text', '', ['USD','EUR','CNY','BRL'])}
        </div>

        {sectionLabel('Navio & BL')}
        <div className="grid-3" style={{ gap:12 }}>
          {fld('Nome do navio', 'vessel', 'text', 'MSC ISABELLA')}
          {fld('IMO', 'imo', 'text', '9839430')}
          <div className="stack" style={{ gap:4 }}>
            <label className="up-eyebrow muted">Armador (SCAC) — p/ rastreio automático</label>
            <select className="input" value={f.sealine} onChange={e => set('sealine', e.target.value)}>
              <option value="">— Selecione —</option>
              {EI_SEALINES.map(s => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}
            </select>
          </div>
        </div>
        {fld('BL (Bill of Lading)', 'bl', 'text', 'Ex.: COSU6789012345')}

        {sectionLabel('Container')}
        <div className="grid-2" style={{ gap:12 }}>
          {fld('Nº do Container', 'containerNumber', 'text', 'MSCU9382821')}
          {fld('Lacre (seal)', 'seal', 'text', 'SH4471092')}
        </div>
        <div className="grid-3" style={{ gap:12 }}>
          {fld('Qtd. containers', 'containers', 'number', '1')}
          {fld('Tipo', 'type', 'text', '', ['20GP','40GP','40HC','20RF'])}
          {fld('Condição', 'freight', 'text', '', ['FCL','LCL'])}
        </div>

        {sectionLabel('Rota & Datas')}
        <div className="grid-2" style={{ gap:12 }}>
          {fld('Origem', 'from', 'text', 'Xangai, CN')}
          {fld('Destino', 'to', 'text', 'Santos, BR')}
        </div>
        <div className="grid-3" style={{ gap:12 }}>
          {fld('ETD (saída)', 'etd', 'date')}
          {fld('ETA (chegada) *', 'eta', 'date')}
          {fld('Status', 'status', 'text', '', ['Em trânsito','Aguardando liberação','Entregue'])}
        </div>
      </div>
    </Modal>
  );
}

/* ---------- IMPORTAÇÃO listing ---------- */
function ImportacaoPage({ setRoute, setSubsel }) {
  const [embarques, setEmbarques] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = window.useRouteTab('importacao', 'embarques', ['embarques', 'documentos', 'aduana']);
  const [filter, setFilter] = React.useState("Todos");
  const [filterPorto, setFilterPorto] = React.useState("Todos");
  const [filterLinha, setFilterLinha] = React.useState("Todas");
  const [showEmbarque, setShowEmbarque] = React.useState(null); // null | {} (branco) | prefill
  const [aguardando, setAguardando] = React.useState([]);
  const [busca, setBusca] = React.useState(''); // 23/10 (pedido do usuário)
  const filterOptions = ["Todos", "Em trânsito", "Aguardando liberação", "Entregue"];
  const ordAguardando = window.useOrdenacao();
  const ordEmbarques = window.useOrdenacao();
  const ordDocumentos = window.useOrdenacao();
  const ordAduana = window.useOrdenacao();

  const reloadEmbarques = () => {
    setLoading(true);
    window.__VP_SB.sb.from('embarques').select('*').eq('teste', false).order('eta')
      .then(({ data }) => { setEmbarques(data || []); setLoading(false); });
    if (window.CotacaoElevadorFornecedorStore?.listarComprasAguardandoEmbarque) {
      window.CotacaoElevadorFornecedorStore.listarComprasAguardandoEmbarque()
        .then(setAguardando).catch(() => setAguardando([]));
    }
  };
  React.useEffect(() => { reloadEmbarques(); }, []);

  // Realtime (28/09): o cron ais-sync grava posição/status sem ninguém com a
  // tela aberta — sem isto, só via reload manual/F5 pra ver a mudança.
  React.useEffect(() => {
    const sb = window.__VP_SB?.sb;
    if (!sb) return;
    const canal = sb.channel('embarques-lista')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'embarques' }, reloadEmbarques)
      .subscribe();
    return () => sb.removeChannel(canal);
  }, []);

  if (loading) return <div style={{ textAlign:'center', padding:'60px 0', color:'var(--fg3)', fontSize:13 }}>Carregando…</div>;

  const termoBusca = busca.trim().toLowerCase();
  const rows = embarques
    .filter(e => filter === "Todos" || e.status === filter)
    .filter(e => filterPorto === "Todos" || (e.origin || e.from) === filterPorto || (e.destination || e.to) === filterPorto)
    .filter(e => filterLinha === "Todas" || e.line === filterLinha)
    .filter(e => !termoBusca || [e.id, e.client, e.vessel, e.bl, e.line].some((v) => (v || '').toString().toLowerCase().includes(termoBusca)));
  const portosDisponiveis = ["Todos", ...new Set(embarques.flatMap(e => [e.origin || e.from, e.destination || e.to]).filter(Boolean))];
  const linhasDisponiveis = ["Todas", ...new Set(embarques.map(e => e.line).filter(Boolean))];
  const rowsOrdenadas = ordEmbarques.aplicar(rows, {
    embarque: (e) => e.id, cliente: (e) => e.client, navio: (e) => e.vessel, bl: (e) => e.bl,
    rota: (e) => `${e.from || e.origin || ''} ${e.to || e.destination || ''}`,
    eta: (e) => (e.eta ? new Date(e.eta).getTime() : null),
    progresso: (e) => e.position, aduana: (e) => e.channel, status: (e) => e.status,
  });
  const documentosOrdenados = ordDocumentos.aplicar(embarques, {
    embarque: (e) => e.id, invoice: (e) => e.invoice_number, bl: (e) => e.bl, docs: (e) => (e.docs || []).length,
  });
  const aduanaOrdenada = ordAduana.aplicar(embarques, {
    embarque: (e) => e.id, canal: (e) => e.channel, siscomex: (e) => e.siscomex_status, di: (e) => e.di_number,
  });
  const aguardandoOrdenado = ordAguardando.aplicar(aguardando, {
    cotacao: (a) => a.numeroCotacao, fornecedor: (a) => a.fornecedor, cliente: (a) => a.clienteNome,
    fob: (a) => (a.fobUsd != null ? Number(a.fobUsd) : null),
  });

  // KPIs derivados
  const emTransito = embarques.filter(e => e.status === "Em trânsito");
  const ativos = embarques.filter(e => e.status !== "Entregue");
  const alertasEta = embarques.filter(e => {
    const orig = e.eta_original || e.etaOriginal;
    return orig && e.eta && e.eta > orig;   // ETA atual atrasada vs. original (ISO compara como string)
  });
  const valorTransito = ativos.reduce((s, e) => s + (e.invoice_value || 0), 0);

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Logística · Rastreio Marítimo</div>
          <h1 className="page-head__title">Rastreio Marítimo</h1>
          <p className="page-head__sub">Embarques em trânsito + rastreamento marítimo por AIS</p>
        </div>
        <div className="page-head__r">
          <Button variant="outline" icon="mail" onClick={() => setRoute("inbox")}>Inbox</Button>
          <Button variant="outline" icon="globe" onClick={() => setRoute("importacao-rastreamento")}>Mapa de navios</Button>
          <Button variant="primary" icon="plus" onClick={() => setShowEmbarque({})}>Novo embarque</Button>
        </div>
      </div>

      {aguardando.length > 0 && (
        <div className="card" style={{ marginBottom: 20, padding: 0 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 16px', borderBottom:'1px solid var(--border)' }}>
            <div style={{ fontWeight:700, fontSize:13 }}>Compras aguardando embarque <span style={{ color:'var(--fg3)' }}>({aguardando.length})</span></div>
            <span className="muted small">Compra confirmada no fornecedor · ainda sem embarque na Importação</span>
          </div>
          <div className="table-wrap table-wrap--sticky">
            <table className="t">
              <thead><tr>
                {ordAguardando.th('cotacao', 'Cotação')}{ordAguardando.th('fornecedor', 'Fornecedor')}
                {ordAguardando.th('cliente', 'Cliente')}{ordAguardando.th('fob', 'FOB (USD)')}<th></th>
              </tr></thead>
              <tbody>
                {aguardandoOrdenado.map((a) => (
                  <tr key={a.cotacaoFornecedorId}>
                    <td><div className="cell-main">{a.numeroCotacao != null ? window.MasterIdEngine.etapaId('cotacao', a.numeroCotacao) : (a.numeroDocumento || '—')}</div><div className="cell-sub">{a.numeroDocumento}</div></td>
                    <td>{a.fornecedor || '—'}</td>
                    <td>{a.clienteNome || '—'}</td>
                    <td className="cell-num">{a.fobUsd ? fmtUSD(a.fobUsd) : '—'}</td>
                    <td style={{ textAlign:'right' }}>
                      <Button variant="primary" size="sm" icon="plus" onClick={() => setShowEmbarque({
                        cotacaoFornecedorId: a.cotacaoFornecedorId, numeroCotacao: a.numeroCotacao,
                        client: a.clienteNome || '', supplier: a.fornecedor || '',
                        invoiceValue: a.fobUsd ? String(a.fobUsd) : '', invoiceCurrency: 'USD',
                      })}>Criar embarque</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid-4" style={{ marginBottom: 20 }}>
        <KPI label="Em trânsito" value={emTransito.length} sub="navios ativos" icon="ship"/>
        <KPI label="Aguard. liberação" value={embarques.filter(e => e.status === "Aguardando liberação").length} sub="aduana" icon="package"/>
        <KPI label="Alertas ETA" value={alertasEta.length} sub={alertasEta.length ? "embarques atrasados" : "no prazo"} icon="warning"/>
        <KPI label="Valor em trânsito" value={fmtUSD(valorTransito)} sub="invoices ativas" icon="dollar"/>
      </div>

      <Tabs tabs={[
        { key: "embarques", label: "Embarques", icon: "ship", count: embarques.length },
        { key: "documentos", label: "Documentos & BL", icon: "fileText" },
        { key: "aduana", label: "Aduana", icon: "shield" },
      ]} active={tab} onChange={setTab}/>

      {tab === "embarques" && <>
        <div className="tbar" style={{ marginTop: 20 }}>
          <div className="seg">
            {filterOptions.map(s => (
              <button key={s} className={filter === s ? "is-active" : ""} onClick={() => setFilter(s)}>{s}</button>
            ))}
          </div>
          <div className="spacer"/>
          <select className="input" style={{ width: 160 }} value={filterPorto} onChange={(e) => setFilterPorto(e.target.value)}>
            {portosDisponiveis.map(p => <option key={p} value={p}>{p === "Todos" ? "Porto: Todos" : p}</option>)}
          </select>
          <select className="input" style={{ width: 160 }} value={filterLinha} onChange={(e) => setFilterLinha(e.target.value)}>
            {linhasDisponiveis.map(l => <option key={l} value={l}>{l === "Todas" ? "Linha: Todas" : l}</option>)}
          </select>
          <input className="input" placeholder="Buscar embarque, cliente, navio, BL ou linha…" value={busca}
            onChange={(e) => setBusca(e.target.value)} style={{ minWidth: 240 }}/>
        </div>

        <div className="table-wrap table-wrap--sticky">
          <table className="t">
            <thead><tr>
              {ordEmbarques.th('embarque', 'Embarque')}
              {ordEmbarques.th('navio', 'Navio / BL')}
              {ordEmbarques.th('rota', 'Rota')}
              {ordEmbarques.th('eta', 'ETA')}
              {ordEmbarques.th('progresso', 'Progresso')}
              {ordEmbarques.th('aduana', 'Aduana')}
              {ordEmbarques.th('status', 'Status')}
              <th></th>
            </tr></thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={99} style={{ textAlign:'center', padding:'48px 0', color:'var(--fg3)', fontSize:13 }}>
                  Nenhum registro {embarques.length ? 'com esse filtro' : 'cadastrado'}.
                </td></tr>
              )}
              {rowsOrdenadas.map((e) => (
                <tr key={e.id} onClick={() => { setSubsel(e); setRoute("importacao-detail"); }}>
                  <td>
                    <div className="cell-main">{e.id}</div>
                    <div className="cell-sub">{e.client}</div>
                  </td>
                  <td>
                    <div className="cell-main">{e.vessel}</div>
                    <div className="cell-sub">BL {e.bl} · {e.line}</div>
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                      <span>{(e.from || e.origin || "—").split(" ")[0]}</span>
                      <Icon.arrowRight size={12} color="var(--vp-yellow)"/>
                      <span>{(e.to || e.destination || "—").split(" ")[0]}</span>
                    </div>
                    <div className="cell-sub">{e.containers}× {e.type || e.container_type}</div>
                  </td>
                  <td>
                    <div className="cell-num">{fmtDate(e.eta)}</div>
                    {(e.etaOriginal || e.eta_original) && e.eta !== (e.etaOriginal || e.eta_original) ? <div className="cell-sub" style={{ color: "var(--vp-danger)" }}>antes: {fmtDate(e.etaOriginal || e.eta_original)}</div> : null}
                  </td>
                  <td style={{ width: 160 }}>
                    <div className="progress" style={{ marginBottom: 4 }}>
                      <span style={{ width: (rtChegou(e) ? 100 : (e.position || 0) * 100) + "%" }}/>
                    </div>
                    <div className="cell-sub mono">{rtChegou(e) ? 100 : Math.round((e.position || 0) * 100)}%</div>
                  </td>
                  <td>
                    {e.channel ? <Badge variant={e.channel === "Verde" ? "success" : e.channel === "Amarelo" ? "warning" : "danger"} dot>{e.channel}</Badge> : <span className="muted">—</span>}
                  </td>
                  <td><StatusBadge status={e.status}/></td>
                  <td><Button variant="ghost" size="sm" icon="chevRight" title="Abrir" aria-label="Abrir">Abrir</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}

      {tab === "documentos" && (
        <div className="table-wrap table-wrap--sticky" style={{ marginTop: 20 }}>
          <table className="t">
            <thead><tr>
              {ordDocumentos.th('embarque', 'Embarque')}{ordDocumentos.th('invoice', 'Nº Invoice')}
              {ordDocumentos.th('bl', 'BL')}{ordDocumentos.th('docs', 'Documentos anexados')}<th></th>
            </tr></thead>
            <tbody>
              {embarques.length === 0 && (
                <tr><td colSpan={99} style={{ textAlign:'center', padding:'48px 0', color:'var(--fg3)', fontSize:13 }}>Nenhum embarque cadastrado.</td></tr>
              )}
              {documentosOrdenados.map((e) => (
                <tr key={e.id} onClick={() => { setSubsel(e); setRoute("importacao-detail"); }}>
                  <td><div className="cell-main">{e.id}</div><div className="cell-sub">{e.client}</div></td>
                  <td className="mono">{e.invoice_number || '—'}</td>
                  <td className="mono">{e.bl || '—'}</td>
                  <td>{(e.docs || []).length} documento{(e.docs || []).length === 1 ? '' : 's'}</td>
                  <td><Button variant="ghost" size="sm" icon="chevRight" title="Abrir" aria-label="Abrir">Abrir</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "aduana" && (
        <div className="table-wrap table-wrap--sticky" style={{ marginTop: 20 }}>
          <table className="t">
            <thead><tr>
              {ordAduana.th('embarque', 'Embarque')}{ordAduana.th('canal', 'Canal')}
              {ordAduana.th('siscomex', 'Status Siscomex')}{ordAduana.th('di', 'DI')}<th></th>
            </tr></thead>
            <tbody>
              {embarques.length === 0 && (
                <tr><td colSpan={99} style={{ textAlign:'center', padding:'48px 0', color:'var(--fg3)', fontSize:13 }}>Nenhum embarque cadastrado.</td></tr>
              )}
              {aduanaOrdenada.map((e) => (
                <tr key={e.id} onClick={() => { setSubsel(e); setRoute("importacao-detail"); }}>
                  <td><div className="cell-main">{e.id}</div><div className="cell-sub">{e.client}</div></td>
                  <td>{e.channel ? <Badge variant={e.channel === "Verde" ? "success" : e.channel === "Amarelo" ? "warning" : "danger"} dot>{e.channel}</Badge> : <span className="muted">—</span>}</td>
                  <td>{e.siscomex_status || '—'}</td>
                  <td className="mono">{e.di_number || '—'}</td>
                  <td><Button variant="ghost" size="sm" icon="chevRight" title="Abrir" aria-label="Abrir">Abrir</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showEmbarque && <ModalNovoEmbarque prefill={showEmbarque} onClose={() => setShowEmbarque(null)} onSaved={reloadEmbarques}/>}
    </div>
  );
}

/* ---------- IMPORTAÇÃO detail ---------- */
function ImportacaoDetail({ embarque, setRoute }) {
  const [e, setE] = React.useState(embarque);
  const [syncing, setSyncing] = React.useState(false);
  const [reportando, setReportando] = React.useState(false);
  const [mapaAberto, setMapaAberto] = React.useState(false);
  const [mostrarTodosEventos, setMostrarTodosEventos] = React.useState(false);
  React.useEffect(() => { setE(embarque); }, [embarque]);

  // Realtime (28/09): status/posição/docs atualizam sozinhos nesta tela
  // quando o cron ais-sync (ou outra aba) grava — sem isto, `e` ficava
  // congelado no snapshot passado por `subsel` na navegação.
  React.useEffect(() => {
    const sb = window.__VP_SB?.sb;
    if (!sb || !embarque?.id) return;
    const canal = sb.channel('embarque-detail-' + embarque.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'embarques', filter: `id=eq.${embarque.id}` },
        (payload) => { if (payload.new) setE(payload.new); })
      .subscribe();
    return () => sb.removeChannel(canal);
  }, [embarque?.id]);

  const refresh = async () => {
    setSyncing(true);
    await runAisSync();
    const { data } = await window.__VP_SB.sb.from('embarques').select('*').eq('id', embarque.id).single();
    if (data) setE(data);
    setSyncing(false);
  };

  const onDocsChange = async (newDocs) => {
    setE(prev => ({ ...prev, docs: newDocs }));
    const { error } = await window.__VP_SB.sb.from('embarques').update({ docs: newDocs }).eq('id', embarque.id);
    if (error) window.toast('Erro ao salvar documentos: ' + error.message, 'error');
  };

  const reportarChegada = async () => {
    if (e.chegada_confirmada_em) return;
    if (!window.confirm(`Confirmar chegada do navio ${e.vessel || e.id} no Brasil?\n\nIsso cria tarefas para Engenharia e Instalação prepararem o recebimento de "${e.client}".`)) return;
    setReportando(true);
    const now = new Date().toISOString();
    const dueTime = now.slice(0, 16).replace('T', ' ');
    const [{ error: errEmb }, { error: errEng }, { error: errInst }] = await Promise.all([
      window.__VP_SB.sb.from('embarques').update({ chegada_confirmada_em: now }).eq('id', e.id),
      window.__VP_SB.sb.from('tarefas').insert({
        title: `Chegada confirmada: preparar recebimento — ${e.client} (${e.id})`,
        module: 'Engenharia', priority: 'alta', due_time: dueTime, role: 'admin', done: false,
      }),
      window.__VP_SB.sb.from('tarefas').insert({
        title: `Chegada confirmada: agendar instalação — ${e.client} (${e.id})`,
        module: 'Instalação', priority: 'alta', due_time: dueTime, role: 'admin', done: false,
      }),
    ]);
    setReportando(false);
    const err = errEmb || errEng || errInst;
    if (err) return window.toast('Erro ao reportar chegada: ' + err.message, 'error');
    setE(prev => ({ ...prev, chegada_confirmada_em: now }));
    window.toast('Chegada reportada — tarefas criadas para Engenharia e Instalação.', 'success');
  };

  if (!e) {
    return <EmptyStateRedirect
      icon="ship"
      title="Nenhum embarque selecionado"
      message="Escolha um embarque na listagem para acompanhar a linha do tempo, posição do navio e documentos."
      ctaLabel="Ir para Importação"
      onCta={() => setRoute("importacao")}/>;
  }
  return (
    <div className="page fade-in">
      <div className="row" style={{ marginBottom: 14 }}>
        <Button variant="ghost" size="sm" icon="chevLeft" onClick={() => setRoute("importacao")}>Voltar para Importação</Button>
      </div>
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>{e.id} · {e.line}</div>
          <h1 className="page-head__title">{e.vessel}</h1>
          <p className="page-head__sub">BL {e.bl} · {e.containers}× container {e.type || e.container_type} · {e.client}</p>
          <div className="row gap-3" style={{ marginTop: 4 }}>
            <StatusBadge status={e.status}/>
            {e.channel ? <Badge variant={e.channel === "Verde" ? "success" : "warning"} dot>Canal {e.channel}</Badge> : null}
            <span className="muted small">{e.last_ais_sync ? `AIS atualizado ${window.__VP_SB.timeAgo(e.last_ais_sync)}` : "AIS: aguardando 1ª sincronização"}</span>
          </div>
        </div>
        <div className="page-head__r">
          <Button variant="outline" icon="globe" onClick={() => setMapaAberto(true)}>Ver mapa</Button>
          <Button variant="outline" icon="mail" disabled title="Em desenvolvimento — ainda não envia e-mail ao fornecedor">Email fornecedor</Button>
          <Button variant="primary" icon="package" onClick={reportarChegada} disabled={reportando || !!e.chegada_confirmada_em}>
            {e.chegada_confirmada_em ? "Chegada confirmada ✓" : reportando ? "Reportando…" : "Reportar chegada"}
          </Button>
        </div>
      </div>

      <div className="split--wide split">
        <div className="stack">
          {(e.tracking_events || []).length > 0 ? (
            <Card title="Linha Do Tempo De Eventos" sub={`Rastreio Sinay/Safecube · ${(e.origin || e.from || "—")} → ${(e.destination || e.to || "—")}`}
              action={<Button variant="outline" size="sm" icon="globe" onClick={() => setMapaAberto(true)}>Ver mapa</Button>}>
              <div className="table-wrap">
                <table className="t">
                  <thead><tr>
                    <th>Data</th><th>Descrição</th><th>Localização</th><th>Navio</th>
                  </tr></thead>
                  <tbody>
                    {(mostrarTodosEventos ? e.tracking_events : e.tracking_events.slice(0, 3)).map((ev, i) => (
                      <tr key={i}>
                        <td className="mono small">{evDateTime(ev.date)}</td>
                        <td>{ev.description || "—"}</td>
                        <td>{ev.location || "—"}</td>
                        <td>{ev.vessel || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {e.tracking_events.length > 3 ? (
                <div style={{ textAlign: "center", marginTop: 10 }}>
                  <Button variant="ghost" size="sm" onClick={() => setMostrarTodosEventos((v) => !v)}>
                    {mostrarTodosEventos ? "Mostrar menos" : `Mostrar mais (${e.tracking_events.length - 3})`}
                  </Button>
                </div>
              ) : null}
            </Card>
          ) : (
            <Card title="Linha do tempo do embarque" sub={(e.from || e.origin || "—") + " → " + (e.to || e.destination || "—")}>
              <div className="timeline">
                {(e.milestones || []).map((m, i) => (
                  <div key={i} className={"timeline__row " + m.state}>
                    <div className="timeline__node"/>
                    <div>
                      <div className="timeline__title">{m.label}</div>
                      {m.note ? <div className="timeline__sub" style={{ color: "var(--vp-warning-ink)" }}>{m.note}</div> : null}
                    </div>
                    <div className="timeline__meta">{m.date}</div>
                    {i < (e.milestones || []).length - 1 ? <div className="timeline__rail"/> : null}
                  </div>
                ))}
              </div>
              <p className="small muted" style={{ marginTop: 10 }}>
                Linha do tempo genérica — vira eventos reais (Container Arrival, Gate-In etc.) assim que a Sinay/Safecube sincronizar este embarque.
              </p>
            </Card>
          )}

          {(() => {
            const chegou = rtChegou(e), real = rtPosicaoReal(e), etaR = rtEta(e, rtHojeBrasilia());
            const sub = (e.tracking_provider === 'sinay' ? 'Rastreio Sinay/Safecube · ' : 'Sem rastreio configurado · ') + (chegou ? 'chegada confirmada' : real ? 'leitura real ' + window.__VP_SB.timeAgo(e.tracking_updated_at) : 'rastreio parado');
            return (
              <Card title="Posição atual do navio" sub={sub}
                action={<Button variant="ghost" size="sm" icon="refresh" onClick={refresh} disabled={syncing}>{syncing ? "Atualizando…" : "Atualizar"}</Button>}>
                {!chegou && !real && e.tracking_provider === 'sinay' ? (
                  <div style={{ padding: 8, marginBottom: 10, border: '1px solid var(--vp-warning)', borderRadius: 8, fontSize: 12 }}>
                    <b>⚠ Rastreio parado.</b> O mapa mostra a última posição conhecida{rtUltimoEvento(e) ? ` (${rtUltimoEvento(e)})` : ''}, que não acompanha o navio.
                    {e.tracking_erro ? <div style={{ marginTop: 4 }}>{rtExplicaErro(e.tracking_erro)} <span style={{ color: 'var(--fg3)' }}>({e.tracking_erro})</span></div> : null}
                  </div>
                ) : null}
                <div className="map-frame" style={{ height: 360, position: 'relative' }}>
                  <RastreamentoMapa ships={[e]} activeId={e.id}/>
                </div>
                <div className="grid-4" style={{ marginTop: 14 }}>
                  <KvBlock label="Situação" value={chegou ? `chegou${e.chegada_confirmada_em ? ' · confirmado em ' + rtDataBR(e.chegada_confirmada_em) : ''}` : real ? 'posição real' : 'desatualizada (rastreio parado)'}/>
                  <KvBlock label="Último evento real" value={rtUltimoEvento(e) || '—'}/>
                  <KvBlock label="Última leitura real" value={e.tracking_updated_at ? `${rtDataBR(e.tracking_updated_at)} (${window.__VP_SB.timeAgo(e.tracking_updated_at)})` : 'nenhuma'}/>
                  {!chegou ? <KvBlock label="Última tentativa do robô" value={e.last_ais_sync ? window.__VP_SB.timeAgo(e.last_ais_sync) : 'aguardando 1ª sync'}/> : <KvBlock label="Status do rastreio" value="encerrado — navio chegou"/>}
                </div>
                <div className="grid-4" style={{ marginTop: 10 }}>
                  <KvBlock label="ETA atual" value={fmtDateLong(e.eta)}/>
                  {e.eta_original && e.eta_original !== e.eta ? <KvBlock label="ETA original" value={fmtDateLong(e.eta_original)}/> : <KvBlock label="ETA original" value="igual ao atual"/>}
                  <KvBlock label="Situação do ETA" value={rtSituacaoEta(etaR)}/>
                  {real && !chegou && e.speed != null ? <KvBlock label="Velocidade / rumo" value={`${e.speed} kn · ${e.heading}°`} mono/> : <KvBlock label="Posição (lat/lng)" value={e.lat != null ? `${e.lat}° / ${e.lng}°` : '—'} mono/>}
                </div>
                {e.tracking_provider !== 'sinay'
                  ? ((e.bl || e.container_number) && e.sealine
                    ? <p className="small muted" style={{ marginTop: 10 }}>Ainda não sincronizado com a Sinay — clique "Atualizar" ou aguarde a sincronização diária.</p>
                    : <p className="small muted" style={{ marginTop: 10 }}>Preencha BL/Container + Armador (SCAC) para habilitar rastreio real via Sinay/Safecube.</p>)
                  : null}
              </Card>
            );
          })()}

          <DocsCard docs={e.docs} onChange={onDocsChange}/>
        </div>

        <div className="stack">
          <Card title="Navio & Container" sharp>
            <KvBlock label="Navio" value={e.vessel}/>
            <KvBlock label="IMO" value={e.imo} mono/>
            <KvBlock label="Armador / Linha" value={e.line ? `${e.line}${e.sealine ? ' (' + e.sealine + ')' : ''}` : (e.sealine || '—')}/>
            <KvBlock label="BL" value={e.bl} mono/>
            <KvBlock label="Nº Container" value={(Array.isArray(e.containers_lista) && e.containers_lista.length > 1)
              ? e.containers_lista.map((x) => [x.numero || 's/ nº', x.tipo_tamanho].filter(Boolean).join(' · ')).join(' | ')
              : e.container_number} mono/>
            <KvBlock label="Lacre" value={e.seal} mono/>
            <KvBlock label="Carga" value={`${e.containers}× ${e.type || e.container_type}${e.freight_condition ? " · " + e.freight_condition : ""}`}/>
            <KvBlock label="Rota" value={`${e.from || e.origin} → ${e.to || e.destination}`}/>
          </Card>

          <Card title="Invoice & Fornecedor" sharp>
            <KvBlock label="Fornecedor" value={e.supplier}/>
            <KvBlock label="Nº Invoice" value={e.invoice_number} mono/>
            <KvBlock label="Valor" value={e.invoice_value != null ? (e.invoice_currency === "BRL" ? fmtBRL(e.invoice_value) : fmtUSD(e.invoice_value)) : "—"} mono/>
            <KvBlock label="Moeda" value={e.invoice_currency}/>
          </Card>

          <Card title="Aduana" sharp>
            <div className="row sb" style={{ marginBottom: 12 }}>
              <span className="up-eyebrow muted">Canal de parametrização</span>
              {e.channel
                ? <Badge variant={e.channel === "Verde" ? "success" : e.channel === "Amarelo" ? "warning" : "danger"} dot>{e.channel}</Badge>
                : <span className="muted">—</span>}
            </div>
            <KvBlock label="Nº DI / DUIMP" value={e.di_number || "—"} mono/>
            <KvBlock label="Registro DI" value={fmtDateLong(e.di_date)}/>
            <KvBlock label="Siscomex" value={e.siscomex_status || "—"}/>
            {e.channel === "Vermelho" ? (
              <div className="alert danger" style={{ marginTop: 8 }}><Icon.warning/><div><div className="alert__title">Canal vermelho</div><div className="alert__sub">Conferência documental + inspeção física</div></div></div>
            ) : e.channel === "Amarelo" ? (
              <div className="alert warning" style={{ marginTop: 8 }}><Icon.warning/><div><div className="alert__title">Canal amarelo</div><div className="alert__sub">Conferência documental</div></div></div>
            ) : e.channel === "Verde" ? (
              <div className="alert success" style={{ marginTop: 8 }}><Icon.check/><div><div className="alert__title">Canal verde</div><div className="alert__sub">Desembaraço automático previsto</div></div></div>
            ) : null}
          </Card>

          <Card title="Datas" sharp>
            <KvBlock label="ETD" value={fmtDateLong(e.etd)}/>
            <KvBlock label="ETA original" value={fmtDateLong(e.etaOriginal || e.eta_original)}/>
            <KvBlock label="ETA atualizada" value={fmtDateLong(e.eta)}/>
            {(e.etaOriginal || e.eta_original) && e.eta !== (e.etaOriginal || e.eta_original) ? (() => {
              const dias = diffDiasISO(e.eta, e.etaOriginal || e.eta_original);
              return (
                <div className="alert danger" style={{ marginTop: 8 }}>
                  <Icon.warning/>
                  <div>
                    <div className="alert__title">Atraso detectado</div>
                    <div className="alert__sub mono">Diferença: {dias > 0 ? "+" : ""}{dias} dia{Math.abs(dias) !== 1 ? "s" : ""}</div>
                    <div className="alert__sub">Pode impactar o cronograma de instalação — avise Engenharia/Instalação.</div>
                  </div>
                </div>
              );
            })() : null}
          </Card>

          <Card title="Trigger Financeiro" sharp>
            <div className="up-eyebrow muted">Gatilho de pagamento</div>
            <p className="small muted" style={{ marginTop: 4 }}>
              Ainda não existe gatilho financeiro automático ligado a embarques — o módulo de Gatilhos hoje cobre só a etapa comercial (formulário, precificação, proposta, fornecedor).
            </p>
            {e.invoice_value != null ? (
              <div style={{ marginTop: 10 }}>
                <div className="up-eyebrow muted">Valor da invoice (referência)</div>
                <div className="cell-money mono" style={{ fontSize: 16, fontWeight: 700 }}>
                  {e.invoice_currency === "BRL" ? fmtBRL(e.invoice_value) : fmtUSD(e.invoice_value)}
                </div>
              </div>
            ) : null}
            <Button variant="outline" size="sm" iconRight="arrowRight" style={{ width: "100%", marginTop: 10 }} onClick={() => setRoute("financeiro")}>Ver no Financeiro</Button>
          </Card>
        </div>
      </div>

      {mapaAberto ? <EmbarqueMapaModal embarque={e} onClose={() => setMapaAberto(false)}/> : null}
    </div>
  );
}


Object.assign(window, { ImportacaoPage, ImportacaoDetail });
