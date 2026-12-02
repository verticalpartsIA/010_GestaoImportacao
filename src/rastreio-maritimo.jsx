/* ============================================================
   rastreio-maritimo.jsx — Rastreio Marítimo e Mapa de navios (ImportacaoRastreamento, RastreamentoMapa, EmbarqueMapaModal, ShipMap)
   Movido de src/logistica.jsx em 30/11/2026 (cópia fiel, sem mudar comportamento; Art. 21 da Constituição). Scripts clássicos
   compartilham o escopo global: os identificadores (EI_*, rt*, ei*) continuam únicos no projeto.
   ============================================================ */

/* ---------- IMPORTAÇÃO · MAPA DE NAVIOS ====================== */
/* ---------- Rastreamento de navios (pente fino 06/10/2026) ----------
   - ETA vencida (previsão passou e o navio não chegou) e ETA adiada (maior que a original) são "atrasos"; o filtro "Atrasados" pega os dois.
   - Mapa real (Leaflet) com todos os navios, rota marítima (eiRouteWaypoints) e portos; sem origem/destino NÃO inventa rota.
   - Detalhe com armador (line ou sealine), BL/container, última leitura, status do rastreio e últimos eventos.
   - A sincronização automática (ais-sync) roda 1x/dia; passou de 26h sem leitura = aviso na tela.
   - Exporta CSV. Data de hoje no fuso de Brasília. Só leitura (o único efeito é o botão Atualizar chamar ais-sync). */
const rtHojeBrasilia = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
const rtHoras = (iso) => iso ? (Date.now() - new Date(iso).getTime()) / 3.6e6 : Infinity;
function rtEta(s, hoje) {
  const encerrado = s.status === 'Entregue' || !!s.chegada_confirmada_em;
  const vencidaDias = !encerrado && s.eta && s.eta < hoje ? diffDiasISO(hoje, s.eta) : 0;
  const orig = s.eta_original || s.etaOriginal;
  const adiadaDias = orig && s.eta && s.eta > orig ? diffDiasISO(s.eta, orig) : 0;
  return { encerrado, vencidaDias, adiadaDias, atrasado: vencidaDias > 0 || adiadaDias > 0 };
}
const rtSituacaoEta = (r) => r.encerrado ? 'Chegou' : r.vencidaDias ? `ETA vencida há ${r.vencidaDias} dia(s)` : r.adiadaDias ? `ETA adiada em ${r.adiadaDias} dia(s)` : 'No prazo';
const rtArmador = (s) => s.line || s.sealine || '—';
// Posição REAL = última consulta à Sinay deu certo (status diferente de ERROR/RATE_LIMITED) e tem menos de 72h. Senão a função ais-sync
// está SIMULANDO a posição (avanço de ~2%/dia, velocidade e rumo sorteados): nunca apresentar isso como dado real.
const rtPosicaoReal = (s) => s.tracking_provider === 'sinay' && !['ERROR', 'RATE_LIMITED'].includes(String(s.tracking_status || '').toUpperCase()) && rtHoras(s.tracking_updated_at) <= 72;
const rtChegou = (s) => !!s.chegada_confirmada_em || s.status === 'Entregue';
const rtStatusEfetivo = (s) => s.chegada_confirmada_em ? 'Entregue' : s.status;
const rtDataBR = (iso) => iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
// Último evento REAL (isActual) vindo da Sinay — a única "posição" confiável quando o rastreio está parado.
const rtUltimoEvento = (s) => {
  const ev = Array.isArray(s.tracking_events) ? s.tracking_events.find(e => e.isActual) : null;
  return ev ? `${ev.description || 'Evento'}${ev.location ? ' em ' + ev.location : ''} (${rtDataBR(ev.date)})` : null;
};
// Traduz o erro bruto gravado pelo ais-sync em uma frase para quem usa o sistema.
function rtExplicaErro(txt) {
  const s = String(txt || '');
  if (!s) return '';
  if (/expired|4003|403/i.test(s)) return 'A chave da Sinay expirou — avise a TI para renovar (secret SINAY_API_KEY no Supabase).';
  if (/401|invalid|unauthor/i.test(s)) return 'A chave da Sinay foi recusada — avise a TI para conferir a chave.';
  if (/402|credit|quota|saldo/i.test(s)) return 'Os créditos da Sinay acabaram — avise a TI/Financeiro.';
  if (/429|limite|rate/i.test(s)) return 'A Sinay limitou as consultas — o sistema tenta de novo na próxima rodada.';
  if (/SINAY_API_KEY/i.test(s)) return 'A chave da Sinay não está configurada no Supabase — avise a TI.';
  return s;
}
// true quando a janela é estreita (celular): o mapa e a lista passam a ficar um embaixo do outro.
function useRtEstreito(px = 900) {
  const [e, setE] = React.useState(() => window.innerWidth < px);
  React.useEffect(() => { const f = () => setE(window.innerWidth < px); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [px]);
  return e;
}
const rtDoc = (s) => s.bl || s.container_number || null;
const rtSemRota = (s) => !(eiPortCoords(s.origin || s.from) && eiPortCoords(s.destination || s.to));

function RastreamentoMapa({ ships, activeId, onSelect }) {
  const elRef = React.useRef(null);
  const mapRef = React.useRef(null);
  const grpRef = React.useRef(null);
  const tileRef = React.useRef(null);
  const [estilo, setEstilo] = React.useState("claro");
  const chave = ships.map(s => s.id).join(",");

  React.useEffect(() => {
    if (!window.L || !elRef.current) return undefined;
    const map = window.L.map(elRef.current, { zoomControl: true, worldCopyJump: true });
    mapRef.current = map;
    grpRef.current = window.L.layerGroup().addTo(map);
    map.setView([-5, -20], 2);
    const t = setTimeout(() => map.invalidateSize(), 150);
    return () => { clearTimeout(t); map.remove(); mapRef.current = null; };
  }, []);

  React.useEffect(() => {
    const map = mapRef.current; if (!map || !window.L) return;
    const cfg = EI_MAP_STYLES.find(s => s.key === estilo) || EI_MAP_STYLES[0];
    if (tileRef.current) map.removeLayer(tileRef.current);
    tileRef.current = window.L.tileLayer(cfg.url, { attribution: cfg.attribution, subdomains: cfg.subdomains || "abc", maxZoom: 19 }).addTo(map);
    tileRef.current.bringToBack();
  }, [estilo]);

  React.useEffect(() => {
    const map = mapRef.current, grp = grpRef.current; if (!map || !grp || !window.L) return;
    grp.clearLayers();
    ships.forEach(s => {
      const ativo = s.id === activeId;
      const origem = eiPortCoords(s.origin || s.from), destino = eiPortCoords(s.destination || s.to);
      if (origem && destino) {
        window.L.polyline(eiRouteWaypoints(origem, destino), { color: ativo ? "#000" : "#64748b", weight: ativo ? 3 : 1.5, opacity: ativo ? 0.9 : 0.6, dashArray: "1 8", lineCap: "round", smoothFactor: 2 }).addTo(grp);
        const porto = (p, cor, nome) => window.L.marker(p, { icon: window.L.divIcon({ className: "", html: `<div style="width:10px;height:10px;border-radius:50%;background:${cor};border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.3)"></div>`, iconSize: [10, 10], iconAnchor: [5, 5] }) }).addTo(grp).bindTooltip(nome);
        porto(origem, "#334155", s.origin || s.from || "Origem"); porto(destino, "#dc2626", s.destination || s.to || "Destino");
      }
      const chegou = rtChegou(s) && destino;
      const pos = chegou ? destino : (s.lat != null && s.lng != null ? [s.lat, s.lng] : null);
      if (pos) {
        const tam = ativo ? 30 : 22, estimada = !chegou && !rtPosicaoReal(s);
        const icone = window.L.divIcon({ className: "", html: `<div style="font-size:${tam - 2}px;line-height:1;${ativo ? "background:var(--vp-yellow,#facc15);border-radius:50%;padding:2px;" : ""}${estimada ? "opacity:.55;" : ""}filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))">🚢</div>`, iconSize: [tam, tam], iconAnchor: [tam / 2, tam / 2] });
        window.L.marker(pos, { icon: icone, zIndexOffset: ativo ? 2000 : 1000 }).addTo(grp).bindTooltip((s.vessel || s.id) + (chegou ? ' — chegou' : estimada ? ' — ' + (rtUltimoEvento(s) || 'sem leitura real') + ' · rastreio parado' : '')).on("click", () => onSelect && onSelect(s.id));
      }
    });
  }, [ships, activeId]);

  React.useEffect(() => {
    const map = mapRef.current; if (!map || !window.L) return;
    const pts = ships.filter(s => s.lat != null && s.lng != null).map(s => [s.lat, s.lng]);
    ships.forEach(s => { const o = eiPortCoords(s.origin || s.from), d = eiPortCoords(s.destination || s.to); if (o && d) { pts.push(o); pts.push(d); } });
    if (pts.length > 1) map.fitBounds(window.L.latLngBounds(pts), { padding: [40, 40], maxZoom: 5 });
    else if (pts.length === 1) map.setView(pts[0], 4);
  }, [chave]);

  if (!window.L) return <div style={{ padding: 24, color: "var(--fg3)", fontSize: 13 }}>O mapa não carregou (biblioteca Leaflet indisponível). A lista ao lado continua funcionando.</div>;
  return (
    <div style={{ position: "relative", height: "100%" }}>
      <div ref={elRef} style={{ position: "absolute", inset: 0 }}/>
      <select value={estilo} onChange={(e) => setEstilo(e.target.value)} title="Estilo do mapa" style={{ position: "absolute", top: 10, right: 10, zIndex: 500, padding: "4px 8px", fontSize: 12 }}>
        {EI_MAP_STYLES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
      </select>
    </div>
  );
}

function ImportacaoRastreamento({ setRoute, setSubsel }) {
  const estreito = useRtEstreito();
  const [embarques, setEmbarques] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [active, setActive] = React.useState(null);
  const [syncing, setSyncing] = React.useState(false);
  const [grande, setGrande] = React.useState(false);
  const [filterStatus, setFilterStatus] = React.useState("Todos");
  const [filterEta, setFilterEta] = React.useState("Todos");
  const statusOptions = ["Todos", "Em trânsito", "Aguardando liberação", "Entregue"];
  const etaOptions = ["Todos", "Próximos 7 dias", "Próximos 30 dias", "Atrasados"];

  /* Bug real (varredura de URLs, 09/10): a rota "importacao-rastreamento" recebe
     `setSubsel` de app.jsx, mas não está em nenhum dos 3 mecanismos de deep-link
     (SYNC_PASSTHROUGH_ROUTES/WRAPPED_ID_KEY/ASYNC_FETCH_ROUTES) — escrever via
     `setSubsel` funcionaria, mas ler uma URL recebida (link direto, Voltar/
     Avançar) nunca restaurava o navio selecionado (resolveIncomingLocation cai
     sempre em subsel:null pra rota não registrada). Lê/escreve o 2º segmento
     direto pelo VpRouter, sem depender de subsel, mesmo padrão já usado nas
     telas "zero-props".*/
  React.useEffect(() => {
    if (!embarques.length) return;
    const loc = window.VpRouter && window.VpRouter.parseLocation();
    const idUrl = loc && loc.route === 'importacao-rastreamento' ? loc.id : null;
    if (!idUrl) return;
    const emb = embarques.find((e) => String(e.id) === String(idUrl));
    if (emb) setActive(emb.id);
  }, [embarques]);
  const abrirNavio = (id) => { setActive(id); if (window.VpRouter) window.VpRouter.navigate('importacao-rastreamento', id); };

  const load = React.useCallback(() => {
    return window.__VP_SB.sb.from('embarques').select('*').eq('teste', false).order('eta')
      .then(({ data }) => { setEmbarques(data || []); setLoading(false); });
  }, []);
  React.useEffect(() => { load(); }, [load]);

  // Realtime (28/09): a posição do navio (lat/lng/heading/speed) e o status
  // atualizam sozinhos no mapa e na lista quando o cron ais-sync grava —
  // sem isto só via "Atualizar" manual.
  React.useEffect(() => {
    const sb = window.__VP_SB?.sb;
    if (!sb) return;
    const canal = sb.channel('embarques-rastreamento')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'embarques' }, () => load())
      .subscribe();
    return () => sb.removeChannel(canal);
  }, [load]);

  const onSync = async () => { setSyncing(true); await runAisSync(); await load(); setSyncing(false); };

  if (loading) return <div style={{ textAlign:'center', padding:'60px 0', color:'var(--fg3)', fontSize:13 }}>Carregando…</div>;

  const hoje = rtHojeBrasilia();
  const comPosicao = embarques.filter(e => e.lat !== null && e.lat !== undefined);
  const ships = comPosicao
    .filter(e => filterStatus === "Todos" || rtStatusEfetivo(e) === filterStatus)
    .filter(e => {
      if (filterEta === "Todos") return true;
      if (filterEta === "Atrasados") return rtEta(e, hoje).atrasado;
      if (!e.eta) return false;
      const dias = diffDiasISO(e.eta, hoje);
      if (filterEta === "Próximos 7 dias") return dias >= 0 && dias <= 7;
      if (filterEta === "Próximos 30 dias") return dias >= 0 && dias <= 30;
      return true;
    });
  const ativos = ships.filter(s => !rtChegou(s));
  const entregues = ships.filter(rtChegou);
  const noMapa = filterStatus === "Entregue" ? ships : ativos;
  const activeId = (active && ships.some(s => s.id === active)) ? active : ((ativos[0] || ships[0]) && (ativos[0] || ships[0]).id) || null;
  const activeShip = ships.find(s => s.id === activeId);
  const lastSync = comPosicao.filter(e => !rtChegou(e)).map(s => s.last_ais_sync).filter(Boolean).sort().pop();
  const horasSync = rtHoras(lastSync);
  const nAtrasados = comPosicao.filter(e => rtEta(e, hoje).atrasado).length;
  const estimadas = comPosicao.filter(e => !rtChegou(e) && !rtPosicaoReal(e));
  const ultimaReal = comPosicao.filter(e => !rtChegou(e)).map(e => e.tracking_updated_at).filter(Boolean).sort().pop();

  const exportar = () => {
    const cel = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const linhas = [['Embarque', 'Navio', 'Armador', 'BL', 'Container', 'Origem', 'Destino', 'Status', 'ETA', 'ETA original', 'Situação do ETA', 'Progresso %', 'Posição', 'Latitude', 'Longitude', 'Velocidade (kn)', 'Rumo', 'Última leitura real', 'Última tentativa do robô', 'Status do rastreio', 'Motivo do erro', 'Dias de atraso do ETA', 'Chegada confirmada']]
      .concat(ships.map(s => [s.id, s.vessel || '', rtArmador(s) === '—' ? '' : rtArmador(s), s.bl || '', s.container_number || '', s.origin || s.from || '', s.destination || s.to || '', s.status || '',
        s.eta ? fmtDate(s.eta) : '', (s.eta_original || s.etaOriginal) ? fmtDate(s.eta_original || s.etaOriginal) : '', rtSituacaoEta(rtEta(s, hoje)), rtChegou(s) ? 100 : Math.round((s.position || 0) * 100), rtChegou(s) ? 'chegou' : rtPosicaoReal(s) ? 'real' : 'desatualizada (rastreio parado)', s.lat ?? '', s.lng ?? '', rtPosicaoReal(s) ? (s.speed ?? '') : '', rtPosicaoReal(s) ? (s.heading ?? '') : '',
        s.tracking_updated_at ? new Date(s.tracking_updated_at).toLocaleString('pt-BR') : '', s.last_ais_sync ? new Date(s.last_ais_sync).toLocaleString('pt-BR') : '', s.tracking_status || '',
        rtChegou(s) ? '' : rtExplicaErro(s.tracking_erro), rtEta(s, hoje).vencidaDias || rtEta(s, hoje).adiadaDias || '', s.chegada_confirmada_em ? rtDataBR(s.chegada_confirmada_em) : '']));
    const texto = '﻿' + linhas.map(l => l.map(cel).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `rastreamento-navios-${hoje}.csv`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const detalheEta = activeShip ? rtEta(activeShip, hoje) : null;
  const eventos = activeShip && Array.isArray(activeShip.tracking_events) ? activeShip.tracking_events.slice(0, 3) : [];

  return (
    <div className="page fade-in" style={{ paddingBottom: 32 }}>
      {grande && activeShip ? <EmbarqueMapaModal embarque={activeShip} onClose={() => setGrande(false)}/> : null}
      <div className="row" style={{ marginBottom: 14 }}>
        <Button variant="ghost" size="sm" icon="chevLeft" onClick={() => setRoute("importacao")}>Voltar para Importação</Button>
      </div>
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Logística · Rastreamento</div>
          <h1 className="page-head__title">Mapa Marítimo</h1>
          <p className="page-head__sub">{ativos.length} navio{ativos.length !== 1 ? 's' : ''} em trânsito{entregues.length ? ` · ${entregues.length} entregue${entregues.length !== 1 ? 's' : ''}` : ''}{nAtrasados ? ` · ${nAtrasados} com ETA atrasada` : ''} · {ultimaReal ? `última leitura real em ${rtDataBR(ultimaReal)}` : 'nenhuma leitura real ainda'}{lastSync ? ` · robô tentou ${window.__VP_SB.timeAgo(lastSync)}` : ''}</p>
        </div>
        <div className="page-head__r">
          <Button variant="outline" icon="refresh" onClick={onSync} disabled={syncing}>{syncing ? 'Atualizando…' : 'Atualizar'}</Button>
          <Button variant="outline" icon="download" onClick={exportar} disabled={!ships.length} title="Baixa a lista que está na tela em planilha CSV">Exportar relatório</Button>
        </div>
      </div>

      {estimadas.length ? (
        <div style={{ padding: 10, marginBottom: 12, border: '1px solid var(--vp-danger, #c0392b)', borderRadius: 8, fontSize: 12 }}>
          <b>⚠ Rastreio parado em {estimadas.length} navio(s)</b> — a consulta à Sinay/Safecube está falhando{ultimaReal ? ` (última leitura real em ${rtDataBR(ultimaReal)})` : ''}. O mapa mostra a <b>última posição conhecida</b>, que não acompanha o navio; confira no site do armador. O motivo do erro está no detalhe de cada embarque (peça à TI para verificar a chave da Sinay).
        </div>
      ) : null}
      {horasSync > 26 ? (
        <div style={{ padding: 10, marginBottom: 12, border: '1px solid var(--vp-warning)', borderRadius: 8, fontSize: 12 }}>
          <b>⚠ Posições desatualizadas</b> — {lastSync ? `última sincronização há ${Math.round(horasSync)} h` : 'nenhuma sincronização ainda'}. A automática roda uma vez por dia (06:00 UTC); clique em "Atualizar".
        </div>
      ) : null}

      <div className="tbar" style={{ marginBottom: 16 }}>
        <div className="seg">
          {statusOptions.map(s => (
            <button key={s} className={filterStatus === s ? "is-active" : ""} onClick={() => setFilterStatus(s)}>{s}</button>
          ))}
        </div>
        <div className="seg">
          {etaOptions.map(s => (
            <button key={s} className={filterEta === s ? "is-active" : ""} onClick={() => setFilterEta(s)}>{s === "Atrasados" ? `Atrasados (${nAtrasados})` : s}</button>
          ))}
        </div>
      </div>

      <div className="grid-2" style={{ gap: 20, gridTemplateColumns: estreito ? "minmax(0, 1fr)" : "1fr 360px" }}>
        <Card sharp={false} padding="0">
          <div style={{ height: estreito ? 380 : 600 }}>
            <RastreamentoMapa ships={noMapa} activeId={activeId} onSelect={abrirNavio}/>
          </div>
        </Card>

        <div className="stack">
          {[['Navios em trânsito', ativos, ativos.length + ' ativos'], ['Entregues', entregues, entregues.length + ' entregue' + (entregues.length !== 1 ? 's' : '')]].filter(([, l], i) => i === 0 || l.length).map(([titulo, lista, subt]) => (
          <Card key={titulo} title={titulo} sub={subt}>
            <div className="stack" style={{ gap: 8 }}>
              {lista.length === 0 ? <div className="small muted">Nenhum navio neste filtro.</div> : null}
              {lista.map((s) => {
                const r = rtEta(s, hoje), sel = activeId === s.id, doc = rtDoc(s), chegou = rtChegou(s), real = rtPosicaoReal(s);
                return (
                  <div key={s.id}
                    onClick={() => abrirNavio(s.id)}
                    style={{
                      padding: 12,
                      background: sel ? "var(--vp-black)" : "var(--bg)",
                      color: sel ? "var(--bg)" : "var(--fg1)",
                      border: "1px solid " + (sel ? "var(--vp-black)" : "var(--border)"),
                      cursor: "pointer",
                      position: "relative",
                    }}>
                    {sel ? <span style={{ position: "absolute", top: 0, left: 0, width: 4, height: "100%", background: "var(--vp-yellow)" }}/> : null}
                    <div className="row sb">
                      <div className="cell-main" style={{ color: "inherit", fontSize: 13 }}>{s.vessel}</div>
                      <span className="mono small" style={{ color: sel ? "var(--vp-yellow)" : "var(--fg3)" }} title={chegou ? 'Chegada confirmada' : real ? 'Percurso' : 'Sem leitura real: percurso desconhecido'}>{chegou ? '100%' : real ? Math.round(s.position * 100) + '%' : '—'}</span>
                    </div>
                    <div className="cell-sub" style={{ marginTop: 4 }}>{rtArmador(s)} · {doc ? (s.bl ? `BL ${s.bl}` : `Cont. ${s.container_number}`) : 'sem BL/container'}</div>
                    <div className="progress" style={{ marginTop: 8, background: sel ? "var(--vp-gray-900)" : "var(--vp-gray-200)" }}>
                      <span style={{ width: (chegou ? 100 : real ? s.position * 100 : 0) + "%", opacity: 1 }}/>
                    </div>
                    <div className="row sb mono small" style={{ marginTop: 8, color: sel ? "rgba(255,255,255,.7)" : "var(--fg3)" }}>
                      <span>{real && !chegou ? (s.speed != null ? `${s.speed} kn · rumo ${s.heading}°` : 'posição real') : chegou ? '' : (rtUltimoEvento(s) || 'sem leitura real')}</span>
                      <span>ETA {fmtDate(s.eta)}</span>
                    </div>
                    {chegou ? <div style={{ marginTop: 6, fontSize: 11, fontWeight: 500, color: sel ? 'var(--vp-yellow)' : 'var(--vp-success-ink, #1a7f37)' }}>✓ Chegada confirmada{s.chegada_confirmada_em ? ' em ' + rtDataBR(s.chegada_confirmada_em) : ''}</div> : null}
                    {!chegou && (s.eta_original || s.etaOriginal) && (s.eta_original || s.etaOriginal) !== s.eta ? <div style={{ marginTop: 4, fontSize: 10, opacity: .75 }}>ETA original {fmtDate(s.eta_original || s.etaOriginal)}{r.adiadaDias ? ` · adiada ${r.adiadaDias}d` : ''}</div> : null}
                    {r.atrasado && !chegou ? <div style={{ marginTop: 6, fontSize: 11, fontWeight: 500, color: r.vencidaDias ? "#ff6b6b" : "var(--vp-warning-ink, #b45309)" }}>{r.vencidaDias ? '⚠ ' : ''}{rtSituacaoEta(r)}</div> : null}
                    {rtSemRota(s) ? <div style={{ marginTop: 4, fontSize: 10, opacity: .7 }}>sem origem/destino: rota não desenhada</div> : null}
                  </div>
                );
              })}
            </div>
          </Card>
          ))}

          {activeShip ? (
            <Card title="Detalhe" sub={activeShip.id} sharp>
              <KvBlock label="Navio" value={activeShip.vessel || '—'}/>
              <KvBlock label="Armador" value={rtArmador(activeShip)}/>
              <KvBlock label="BL / Container" value={[activeShip.bl, activeShip.container_number].filter(Boolean).join(' · ') || 'não informado'}/>
              <KvBlock label="Cliente / embarque" value={activeShip.client || '—'}/>
              <KvBlock label="Fornecedor" value={activeShip.supplier || '—'}/>
              <KvBlock label="Conteúdo" value={`${activeShip.containers || '—'}× ${activeShip.type || activeShip.container_type || '—'}`}/>
              <KvBlock label="Trajeto" value={rtSemRota(activeShip) ? `${activeShip.from || activeShip.origin || '—'} → ${activeShip.to || activeShip.destination || '—'} (não informado)` : `${activeShip.from || activeShip.origin} → ${activeShip.to || activeShip.destination}`}/>
              <KvBlock label="ETA" value={fmtDateLong(activeShip.eta)}/>
              {(activeShip.eta_original && activeShip.eta_original !== activeShip.eta) ? <KvBlock label="ETA original" value={fmtDateLong(activeShip.eta_original)}/> : null}
              <KvBlock label="Situação do ETA" value={rtSituacaoEta(detalheEta)}/>
              <KvBlock label="Posição" value={rtChegou(activeShip) ? 'chegou (confirmado)' : rtPosicaoReal(activeShip) ? (activeShip.speed != null ? `real · ${activeShip.speed} kn · rumo ${activeShip.heading}°` : 'real (sem velocidade/rumo)') : `DESATUALIZADA — ${rtUltimoEvento(activeShip) ? 'último evento real: ' + rtUltimoEvento(activeShip) : 'sem leitura real'}`}/>
              <KvBlock label="Status do rastreio" value={rtChegou(activeShip) ? `encerrado — chegada confirmada${activeShip.chegada_confirmada_em ? ' em ' + rtDataBR(activeShip.chegada_confirmada_em) : ''}` : String(activeShip.tracking_status || '').toUpperCase() === 'ERROR' ? `erro na consulta à Sinay (última leitura real em ${rtDataBR(activeShip.tracking_updated_at)})` : (activeShip.tracking_status || (activeShip.tracking_provider ? '—' : 'sem rastreio configurado'))}/>
              {activeShip.tracking_erro && !rtChegou(activeShip) ? <KvBlock label="Motivo do erro" value={activeShip.tracking_erro}/> : null}
              <KvBlock label="Última leitura real" value={activeShip.tracking_updated_at ? `${rtDataBR(activeShip.tracking_updated_at)} (${window.__VP_SB.timeAgo(activeShip.tracking_updated_at)})${rtHoras(activeShip.tracking_updated_at) > 72 && !rtChegou(activeShip) ? ' ⚠' : ''}` : 'nenhuma'}/>
              {!rtChegou(activeShip) ? <KvBlock label="Última tentativa do robô" value={activeShip.last_ais_sync ? `${window.__VP_SB.timeAgo(activeShip.last_ais_sync)}${rtHoras(activeShip.last_ais_sync) > 26 ? ' ⚠' : ''}` : 'aguardando 1ª sync'}/> : null}
              {eventos.length ? (
                <div style={{ marginTop: 8 }}>
                  <div className="up-eyebrow muted" style={{ marginBottom: 4 }}>Últimos eventos</div>
                  {eventos.map((ev, i) => <div key={i} className="small" style={{ marginBottom: 4 }}><span className="mono">{evDateTime(ev.date)}</span> · {ev.description || '—'}{ev.location ? ` (${ev.location})` : ''}</div>)}
                </div>
              ) : null}
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <Button variant="outline" size="sm" icon="globe" style={{ flex: 1 }} onClick={() => setGrande(true)}>Mapa grande</Button>
                <Button variant="primary" size="sm" iconRight="arrowRight" style={{ flex: 1 }} onClick={() => { setSubsel?.(activeShip); setRoute("importacao-detail"); }}>Abrir embarque</Button>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ---------- Portos conhecidos (espelho client-side do PORTS da edge
   function ais-sync — só pra desenhar origem/destino no mapa real). ------ */
const EI_PORTS = {
  shanghai: [31.2, 121.5], xangai: [31.2, 121.5], shangai: [31.2, 121.5],
  ningbo: [29.8, 121.5], qingdao: [36.0, 120.4],
  hamburg: [53.55, 9.99], hamburgo: [53.55, 9.99],
  santos: [-23.95, -46.3], itaguai: [-22.86, -43.75], "itaguaí": [-22.86, -43.75],
};
function eiPortCoords(nome) {
  if (!nome) return null;
  const k = nome.toLowerCase();
  for (const p in EI_PORTS) if (k.includes(p)) return EI_PORTS[p];
  return null;
}

/* ---------- Waypoints de rota marítima real (não em linha reta!) ---------
   Uma reta lat/lng entre Xangai e Santos corta direto o continente africano
   — navio não anda em terra seca. Os pontos abaixo seguem corredores de
   navegação reais (Estreito de Malaca → Oceano Índico → Cabo da Boa
   Esperança → Atlântico Sul), permanecendo sempre sobre água. */
function eiRouteWaypoints(origin, destino) {
  if (!origin || !destino) return [origin, destino].filter(Boolean);
  const isAsia = (p) => p[1] > 90;
  const isBrasil = (p) => p[0] < 5 && p[1] < -30;
  const isEuropa = (p) => p[0] > 40 && p[1] > -15 && p[1] < 35;

  if ((isAsia(origin) && isBrasil(destino)) || (isBrasil(origin) && isAsia(destino))) {
    const asia = isAsia(origin) ? origin : destino;
    const brasil = isBrasil(origin) ? origin : destino;
    // Estreito de Malaca → Índico → Cabo da Boa Esperança → Atlântico Sul.
    const chain = [asia, [1.3, 103.8], [-6, 78], [-34.8, 20], [-25, -8], brasil];
    return isAsia(origin) ? chain : chain.slice().reverse();
  }
  if ((isEuropa(origin) && isBrasil(destino)) || (isBrasil(origin) && isEuropa(destino))) {
    const europa = isEuropa(origin) ? origin : destino;
    const brasil = isBrasil(origin) ? origin : destino;
    const chain = [europa, [43, -10], [15, -22], brasil];
    return isEuropa(origin) ? chain : chain.slice().reverse();
  }
  return [origin, destino];
}

/* ---------- Formata datetime de evento real da Sinay (ISO completo ou
   só data) no padrão "AAAA-MM-DD HH:mm" que o Safecube usa. ------------- */
function evDateTime(v) {
  if (!v) return "—";
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v).slice(0, 16).replace("T", " ");
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------- Modal grande: mapa real (Leaflet) com trocador de estilo
   Claro/Escuro/Ruas/Satélite — engenharia reversa do "Ver mapa" do
   Safecube/Sinay (fornecedor da nossa API de rastreio). ------------------ */
const EI_MAP_STYLES = [
  { key: "claro", label: "Claro",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri — Esri, HERE, Garmin, FAO, NOAA, USGS", tms: false, routeColor: "#334155" },
  { key: "escuro", label: "Escuro",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri — Esri, HERE, Garmin, FAO, NOAA, USGS", tms: false, routeColor: "#e5e7eb" },
  { key: "ruas", label: "Ruas",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap contributors", subdomains: "abc", routeColor: "#1d4ed8" },
  { key: "satelite", label: "Satélite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics", routeColor: "#facc15" },
];

function EmbarqueMapaModal({ embarque: e, onClose }) {
  const mapElRef = React.useRef(null);
  const shellRef = React.useRef(null);
  const mapRef = React.useRef(null);
  const layerRef = React.useRef(null);
  const routeRef = React.useRef(null);
  const [styleKey, setStyleKey] = React.useState("escuro");
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [fullscreen, setFullscreen] = React.useState(false);

  React.useEffect(() => {
    const fn = (ev) => { if (ev.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [onClose]);

  // Cria o mapa uma única vez.
  React.useEffect(() => {
    if (!window.L || !mapElRef.current || mapRef.current) return;
    const map = window.L.map(mapElRef.current, { zoomControl: true, attributionControl: true });
    mapRef.current = map;

    const origin = eiPortCoords(e.origin || e.from);
    const destino = eiPortCoords(e.destination || e.to);
    const chegou = rtChegou(e), real = rtPosicaoReal(e);
    const atual = chegou && destino ? destino : ((e.lat != null && e.lng != null) ? [e.lat, e.lng] : null);
    const rota = eiRouteWaypoints(origin, destino);
    const pontos = [...rota, atual].filter(Boolean);

    const shipIcon = window.L.divIcon({
      className: "", html: `<div style="font-size:20px;line-height:1;${!chegou && !real ? 'opacity:.55;' : ''}filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))">🚢</div>`,
      iconSize: [22, 22], iconAnchor: [11, 11],
    });
    const portIcon = (cor) => window.L.divIcon({
      className: "", html: `<div style="width:12px;height:12px;border-radius:50%;background:${cor};border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.3)"></div>`,
      iconSize: [12, 12], iconAnchor: [6, 6],
    });

    if (origin) window.L.marker(origin, { icon: portIcon("#334155") }).addTo(map).bindTooltip(e.origin || e.from || "Origem");
    if (destino) window.L.marker(destino, { icon: portIcon("#dc2626") }).addTo(map).bindTooltip(e.destination || e.to || "Destino");
    if (atual) window.L.marker(atual, { icon: shipIcon, zIndexOffset: 1000 }).addTo(map).bindTooltip((e.vessel || "Navio") + (chegou ? " — chegou" : real ? "" : " — última posição conhecida (rastreio parado)"), { permanent: false });

    if (pontos.length >= 2) map.fitBounds(window.L.latLngBounds(pontos), { padding: [60, 60] });
    else if (pontos.length === 1) map.setView(pontos[0], 4);
    else map.setView([10, 30], 2);

    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Troca de tile layer + cor da rota conforme o estilo escolhido.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.L) return;
    const cfg = EI_MAP_STYLES.find((s) => s.key === styleKey) || EI_MAP_STYLES[0];

    if (layerRef.current) map.removeLayer(layerRef.current);
    layerRef.current = window.L.tileLayer(cfg.url, {
      attribution: cfg.attribution, subdomains: cfg.subdomains || "abc", maxZoom: 19,
    }).addTo(map);
    layerRef.current.bringToBack();

    if (routeRef.current) map.removeLayer(routeRef.current);
    const origin = eiPortCoords(e.origin || e.from);
    const destino = eiPortCoords(e.destination || e.to);
    if (origin && destino) {
      routeRef.current = window.L.polyline(eiRouteWaypoints(origin, destino), {
        color: cfg.routeColor, weight: 2, opacity: 0.85, dashArray: "1 8", lineCap: "round", smoothFactor: 2,
      }).addTo(map);
    }
  }, [styleKey]);

  // Reflow do mapa quando o modal terminou de animar/redimensionar.
  React.useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 120);
    return () => clearTimeout(t);
  }, [fullscreen]);

  const toggleFullscreen = () => {
    const el = shellRef.current;
    if (!el) return;
    if (!document.fullscreenElement) { el.requestFullscreen?.(); setFullscreen(true); }
    else { document.exitFullscreen?.(); setFullscreen(false); }
  };
  React.useEffect(() => {
    const fn = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fn);
    return () => document.removeEventListener("fullscreenchange", fn);
  }, []);

  return (
    <div className="modal-shroud" onClick={onClose}>
      <div ref={shellRef} onClick={(ev) => ev.stopPropagation()}
        style={{
          width: "min(1180px, 94vw)", height: "min(760px, 90vh)",
          background: "var(--vp-gray-900)", display: "flex", flexDirection: "column",
          overflow: "hidden", boxShadow: "0 24px 64px rgba(0,0,0,.45)",
        }}>
        <div className="row sb" style={{ padding: "14px 18px", background: "var(--vp-black)", flex: "0 0 auto" }}>
          <div>
            <div className="up-eyebrow" style={{ color: "var(--vp-gray-300)" }}>{e.id} · {e.line || e.sealine}</div>
            <div style={{ color: "var(--vp-white)", fontWeight: 600, fontSize: 15 }}>{e.vessel || "Rastreamento marítimo"}</div>
            <div style={{ fontSize: 11, marginTop: 2, color: rtChegou(e) ? "var(--vp-success-tint)" : rtPosicaoReal(e) ? "var(--vp-gray-300)" : "var(--vp-yellow)" }}>
              {rtChegou(e) ? `✓ Chegada confirmada${e.chegada_confirmada_em ? " em " + rtDataBR(e.chegada_confirmada_em) : ""}` : rtPosicaoReal(e) ? `Posição real · leitura ${rtDataBR(e.tracking_updated_at)}` : `⚠ Rastreio parado — última posição conhecida${rtUltimoEvento(e) ? ": " + rtUltimoEvento(e) : ""}`}
            </div>
          </div>
          <div className="row gap-2">
            <span className="mono small" style={{ color: "var(--vp-gray-300)" }}>
              {(e.origin || e.from || "—")} → {(e.destination || e.to || "—")}
            </span>
            <button onClick={onClose} title="Fechar"
              style={{ border: "none", background: "rgba(255,255,255,.08)", color: "var(--vp-white)", width: 30, height: 30, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon.x size={16}/>
            </button>
          </div>
        </div>

        <div style={{ position: "relative", flex: "1 1 auto", minHeight: 0 }}>
          <div ref={mapElRef} style={{ position: "absolute", inset: 0 }}/>

          <div style={{ position: "absolute", top: 12, right: 12, zIndex: 400 }}>
            <button onClick={() => setPickerOpen((o) => !o)} title="Estilo do mapa"
              style={{ width: 34, height: 34, border: "none", background: "var(--vp-black)", color: "var(--vp-white)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(0,0,0,.4)" }}>
              <Icon.layers size={16}/>
            </button>
            {pickerOpen ? (
              <div style={{ marginTop: 6, background: "var(--vp-black)", boxShadow: "0 8px 24px rgba(0,0,0,.5)", minWidth: 120, overflow: "hidden" }}>
                {EI_MAP_STYLES.map((s) => (
                  <div key={s.key} onClick={() => { setStyleKey(s.key); setPickerOpen(false); }}
                    style={{
                      padding: "9px 14px", fontSize: 13, cursor: "pointer", color: "var(--vp-white)",
                      background: styleKey === s.key ? "var(--vp-gray-700)" : "transparent",
                    }}>
                    {s.label}
                  </div>
                ))}
              </div>
            ) : null}
            <button onClick={toggleFullscreen} title={fullscreen ? "Sair da tela cheia" : "Tela cheia"}
              style={{ marginTop: 6, width: 34, height: 34, border: "none", background: "var(--vp-black)", color: "var(--vp-white)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(0,0,0,.4)" }}>
              <Icon.expand size={15}/>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Ship map (simplified world-map SVG) ============= */
function ShipMap({ mainShip, ships = [], onClick, active }) {
  // Project lat/lng → x/y inside a fake map area.
  // Map covers lat -50..50, lng -100..150 (China + Brazil corridor)
  const project = (lat, lng) => {
    const minLng = -75, maxLng = 130;
    const minLat = -40, maxLat = 50;
    const x = ((lng - minLng) / (maxLng - minLng)) * 100;
    const y = ((maxLat - lat) / (maxLat - minLat)) * 100;
    return { x: Math.max(2, Math.min(98, x)), y: Math.max(4, Math.min(96, y)) };
  };

  const portShanghai = project(31.2, 121.5);
  const portSantos = project(-23.95, -46.3);
  const portItaguai = project(-22.86, -43.75);
  const portNingbo = project(29.8, 121.5);
  const portQingdao = project(36.0, 120.4);

  const allShips = ships.length ? ships : (mainShip ? [mainShip] : []);

  return (
    <>
      <div className="map-grid"/>
      {/* Landmasses (very simplified) */}
      {/* Asia */}
      <div className="map-landmass" style={{ left: "62%", top: "8%", width: "32%", height: "44%", clipPath: "polygon(10% 0, 80% 0, 100% 30%, 95% 60%, 80% 100%, 30% 100%, 0 70%, 0 20%)" }}/>
      {/* Indonesia / SEA islands */}
      <div className="map-landmass" style={{ left: "70%", top: "52%", width: "20%", height: "8%", opacity: .6 }}/>
      <div className="map-landmass" style={{ left: "78%", top: "55%", width: "8%", height: "6%", opacity: .6 }}/>
      {/* Africa */}
      <div className="map-landmass" style={{ left: "38%", top: "20%", width: "22%", height: "55%", clipPath: "polygon(0 0, 70% 0, 100% 20%, 90% 60%, 70% 100%, 30% 100%, 0 60%)" }}/>
      {/* South America */}
      <div className="map-landmass" style={{ left: "8%", top: "30%", width: "20%", height: "55%", clipPath: "polygon(35% 0, 80% 5%, 100% 30%, 80% 60%, 60% 100%, 20% 95%, 0 60%, 10% 20%)" }}/>
      {/* Australia */}
      <div className="map-landmass" style={{ left: "78%", top: "62%", width: "16%", height: "12%", opacity: .8 }}/>

      {/* Ports */}
      <div className="map-port" style={{ left: portShanghai.x + "%", top: portShanghai.y + "%" }}>
        <span className="map-port__label">Shanghai</span>
      </div>
      <div className="map-port" style={{ left: portNingbo.x + "%", top: portNingbo.y + "%" }}>
        <span className="map-port__label">Ningbo</span>
      </div>
      <div className="map-port" style={{ left: portQingdao.x + "%", top: portQingdao.y + "%" }}>
        <span className="map-port__label">Qingdao</span>
      </div>
      <div className="map-port" style={{ left: portSantos.x + "%", top: portSantos.y + "%" }}>
        <span className="map-port__label">Santos</span>
      </div>
      <div className="map-port" style={{ left: portItaguai.x + "%", top: portItaguai.y + "%" }}>
        <span className="map-port__label">Itaguaí</span>
      </div>

      {/* Routes for all ships */}
      {allShips.map((s) => {
        const from = s.from || s.origin || "";
        const to   = s.to   || s.destination || "";
        const start = from.startsWith("Shanghai") || from.startsWith("Xangai") ? portShanghai
                    : from.startsWith("Ningbo") ? portNingbo
                    : from.startsWith("Qingdao") ? portQingdao
                    : portShanghai;
        const end = to.startsWith("Itaguaí") || to.startsWith("Itaguai") ? portItaguai : portSantos;
        const cur = project(s.lat, s.lng);
        return (
          <RouteAndShip key={s.id} start={start} end={end} cur={cur} ship={s}
            isActive={active ? active === s.id : true}
            onClick={() => onClick?.(s)}/>
        );
      })}

      {/* Legend */}
      <div className="map-legend">
        <div className="row gap-3"><span className="sw" style={{ background: "var(--vp-yellow)", borderRadius: "50%" }}/><span>Navio ativo</span></div>
        <div className="row gap-3"><span className="sw" style={{ background: "var(--vp-yellow)", transform: "rotate(45deg)", border: "2px solid var(--vp-black)" }}/><span>Porto</span></div>
        <div className="row gap-3"><span className="sw" style={{ background: "linear-gradient(to right, var(--vp-yellow) 50%, transparent 50%) 0 / 8px 100%" }}/><span>Rota</span></div>
        <div style={{ marginTop: 8, fontSize: 9, color: "rgba(255,255,255,.6)", fontFamily: "var(--font-mono)" }}>Rastreamento AIS</div>
      </div>

      {/* Info card */}
      {mainShip ? (
        <div className="map-info">
          <h4>{mainShip.vessel}</h4>
          <dl>
            <dt>BL</dt><dd>{mainShip.bl}</dd>
            <dt>Linha</dt><dd>{mainShip.line}</dd>
            <dt>Velocidade</dt><dd>{mainShip.speed} kn</dd>
            <dt>Rumo</dt><dd>{mainShip.heading}°</dd>
            <dt>Lat/Lng</dt><dd>{mainShip.lat}, {mainShip.lng}</dd>
            <dt>ETA</dt><dd style={{ color: (mainShip.etaOriginal || mainShip.eta_original) && mainShip.eta !== (mainShip.etaOriginal || mainShip.eta_original) ? "var(--vp-danger)" : "var(--fg1)" }}>{fmtDate(mainShip.eta)}</dd>
          </dl>
        </div>
      ) : null}
    </>
  );
}

function RouteAndShip({ start, end, cur, ship, isActive, onClick }) {
  // distance & angle for route line
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  return (
    <>
      <div className="map-route" style={{
        left: start.x + "%",
        top: start.y + "%",
        width: length + "%",
        transform: `rotate(${angle}deg)`,
        opacity: isActive ? 1 : .35,
      }}/>
      <div className={"map-ship" + (isActive ? " is-active" : "")} style={{ left: cur.x + "%", top: cur.y + "%" }} onClick={onClick}>
        {isActive ? <div className="map-ship__pulse"/> : null}
        <div className="map-ship__icon">
          <Icon.ship size={14} color="var(--vp-black)"/>
        </div>
        <div className="map-ship__label">{(ship.vessel || 'Navio a definir').replace("MV ", "")}</div>
      </div>
    </>
  );
}


Object.assign(window, { ImportacaoRastreamento });
