/* ============================================================
   dossier-obra.jsx — Tela central do Dossier da Obra
   Mostra: histórico, documentos, responsáveis, pendências, próximas ações
   ============================================================ */

const DOSSIER_STATUS_COLOR = {
  'Lead qualificado': 'var(--fg3)',
  'Dossier criado': 'var(--vp-info)',
  'Análise técnica': 'var(--vp-info)',
  'Precificação': 'var(--vp-warning)',
  'Proposta enviada': 'var(--vp-warning)',
  'Contrato assinado': 'var(--vp-success)',
  'Importação': 'var(--vp-info)',
  'Homologação instalador': 'var(--vp-warning)',
  'Instalação': 'var(--vp-warning-ink)',
  'DataBook': 'var(--vp-success)',
  'Entregue': 'var(--vp-success)',
  'Manutenção preventiva': 'var(--vp-info)',
};

/* Nº da obra exibido: VPOB-<cotação> quando há cotação; senão o id interno (obra legada). Fonte única do cálculo neste arquivo. */
function dossierObraNo(o) {
  // Código oficial da obra = o gravado (dossier_obra.codigo_obra, base da ART); o cálculo antigo só como contingência.
  if (o.codigo_obra) return o.codigo_obra;
  return o.numero_cotacao != null ? window.MasterIdEngine.etapaId('obra', o.numero_cotacao) : o.id;
}

/* ---------- Status de Obras — visão consolidada de todos os Dossiês ---------- */
function ObrasStatusPage({ setRoute, setSubsel }) {
  const [obras, setObras] = React.useState([]);
  const [equipPorObra, setEquipPorObra] = React.useState({}); // dossier_id -> [numero_serie,...]
  const [loading, setLoading] = React.useState(true);
  // Filtro e busca vivem na URL (?status=…&q=…): F5 e link direto reabrem a lista filtrada.
  const [statusFiltro, setStatusFiltro] = window.useQueryParam('status', 'Todos');
  const [busca, setBusca] = window.useQueryParam('q', '');
  /* 21/12/2026 (9.1.10): "Nova obra (cadastro manual)" — janela aberta por ?nova=1; só com a alçada status-obras.cadastrar_manual. */
  const [nova, setNova] = window.useQueryParam('nova', '');
  const [podeCadastrar, setPodeCadastrar] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    if (window.ObraManualStore) window.ObraManualStore.podeCadastrar().then((ok) => { if (vivo) setPodeCadastrar(!!ok); });
    return () => { vivo = false; };
  }, []);
  const statusFlow = (window.__DOSSIER && window.__DOSSIER.STATUS_FLOW) || [];
  const statuses = ['Todos', ...statusFlow];

  const reload = () => {
    setLoading(true);
    Promise.all([
      window.__DOSSIER.listar(),
      window.__VP_SB.sb.from('equipamentos_obra').select('dossier_id, numero_serie'),
    ])
      .then(([data, eqRes]) => {
        setObras(data || []);
        const map = {};
        (eqRes.data || []).forEach((e) => {
          if (!e.numero_serie) return;
          (map[e.dossier_id] = map[e.dossier_id] || []).push(e.numero_serie);
        });
        setEquipPorObra(map);
      })
      .catch((e) => window.toast('Erro ao carregar obras: ' + e.message, 'error'))
      .finally(() => setLoading(false));
  };
  React.useEffect(() => { reload(); }, []);

  if (loading) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const q = busca.trim().toLowerCase();
  const rows = obras.filter((o) => {
    if (statusFiltro !== 'Todos' && o.status_master !== statusFiltro) return false;
    if (!q) return true;
    const obraNo = dossierObraNo(o);
    const seriais = (equipPorObra[o.id] || []).join(' ');
    const alvo = [o.client_name, o.building_name, o.id, obraNo, o.parceiros_instaladores?.nome, seriais]
      .filter(Boolean).join(' ').toLowerCase();
    return alvo.includes(q);
  });
  const abrirDossier = (o) => { setSubsel && setSubsel(o.id); setRoute('dossier-obra'); };

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Obras & Instalação · Dossiês de Obras</div>
          <h1 className="page-head__title">Dossiês de Obras</h1>
          <p className="page-head__sub">Visão consolidada de todas as obras em andamento — onde cada uma está parada e quem é o responsável.</p>
        </div>
        {podeCadastrar && (
          <div className="page-head__r">
            <Button variant="primary" icon="plus" onClick={() => setNova("1")}>Nova obra (manual)</Button>
          </div>
        )}
      </div>
      {nova === '1' && podeCadastrar && window.ObraManualModal && (
        <window.ObraManualModal onClose={() => setNova('')} onCriada={() => reload()} />
      )}

      <input className="input" style={{ marginBottom: 12 }}
        placeholder="Buscar por cliente, instalador, obra, nº de série…"
        value={busca} onChange={(e) => setBusca(e.target.value)} />

      <div className="tbar">
        <div className="seg" style={{ flexWrap: 'wrap' }}>
          {statuses.map((s) => (
            <button key={s} className={statusFiltro === s ? 'is-active' : ''} onClick={() => setStatusFiltro(s)}>{s}</button>
          ))}
        </div>
      </div>

      <div className="table-wrap">
        <table className="t tab-cruz">
          <thead><tr>
            <th>Obra Nº</th>
            <th>Prédio / Obra</th>
            <th>Cliente</th>
            <th>Equipamento</th>
            <th>Local</th>
            <th>Status</th>
            <th>Criado em</th>
            <th></th>
          </tr></thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={99} style={{ textAlign: 'center', padding: '48px 0', color: 'var(--fg3)', fontSize: 13 }}>
                Nenhuma obra encontrada.
              </td></tr>
            )}
            {rows.map((o) => (
              <tr key={o.id} onClick={() => abrirDossier(o)} style={{ cursor: 'pointer' }}>
                <td><span className="mono" style={{ fontSize: 11, color: 'var(--fg3)' }}>{dossierObraNo(o)}</span></td>
                <td className="cell-main">{o.building_name || '—'}</td>
                <td>{o.client_name || '—'}</td>
                <td style={{ textTransform: 'capitalize' }}>{o.equip_type || '—'}</td>
                <td>{o.city && o.state ? `${o.city}, ${o.state}` : '—'}</td>
                <td>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    fontSize: 12, fontWeight: 600, color: DOSSIER_STATUS_COLOR[o.status_master] || 'var(--fg2)',
                  }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: DOSSIER_STATUS_COLOR[o.status_master] || 'var(--fg2)' }}/>
                    {o.status_master || '—'}
                  </span>
                </td>
                <td>{o.created_at ? new Date(o.created_at).toLocaleDateString('pt-BR') : '—'}</td>
                <td><Button variant="ghost" size="sm" icon="chevRight" title="Abrir" aria-label="Abrir">Abrir</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const DOSSIER_TAB_LABEL = {
  'visao-geral': 'Visão Geral', documentos: 'Documentos', instalacao: 'Instalação',
  equipamentos: 'Equipamentos', 'cronograma-instalacao': 'Cronograma de Instalação',
  'acompanhamento-obra': 'Acompanhamento de Obra',
  pendencias: 'Pendências', responsaveis: 'Responsáveis', historico: 'Histórico',
};

/* Endereço completo da obra (19/10/2026): alimenta o Mapa de Obras (posição exata).
   O CEP preenche rua/bairro/cidade/UF só nos campos vazios; o número é sempre digitado. */
function DossierEnderecoModal({ dossier, onClose, onSalvo }) {
  const [f, setF] = React.useState({
    cep: dossier.endereco_cep || '', logradouro: dossier.endereco_logradouro || '', numero: dossier.endereco_numero || '',
    complemento: dossier.endereco_complemento || '', bairro: dossier.endereco_bairro || '',
    cidade: (dossier.city || '').trim(), uf: (dossier.state || '').trim(),
  });
  const [buscando, setBuscando] = React.useState(false);
  const [salvando, setSalvando] = React.useState(false);
  const [erro, setErro] = React.useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const buscarCep = async () => {
    setErro(null);
    if (!window.EnderecoAPI) { setErro('Consulta de CEP indisponível.'); return; }
    setBuscando(true);
    try {
      const r = await window.EnderecoAPI.buscarCEP(f.cep);
      setF((x) => ({
        ...x,
        cep: r.cep || x.cep,
        logradouro: x.logradouro || r.logradouro || '',
        bairro: x.bairro || r.bairro || '',
        cidade: x.cidade || r.cidade || '',
        uf: x.uf || r.estado || '',
      }));
    } catch (e) { setErro(e.message || 'CEP não encontrado.'); }
    finally { setBuscando(false); }
  };

  const salvar = async () => {
    setErro(null); setSalvando(true);
    try {
      await window.__DOSSIER.atualizarEndereco(dossier.id, f);
      window.toast && window.toast('Endereço da obra salvo. O Mapa de Obras vai localizar o ponto exato.', 'success');
      onSalvo();
    } catch (e) { setErro(e.message || String(e)); }
    finally { setSalvando(false); }
  };

  const campo = { width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13, boxSizing: 'border-box' };
  const rot = { fontSize: 11, fontWeight: 600, color: 'var(--fg2)', marginBottom: 4, display: 'block' };
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'var(--bg, #fff)', borderRadius: 8, padding: 24, width: 'min(560px, 100%)', maxHeight: '90vh', overflow: 'auto' }}>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Endereço da obra</div>
        <div style={{ fontSize: 12, color: 'var(--fg3)', marginBottom: 16 }}>Onde o equipamento será instalado (não o endereço da sede do cliente). Usado pelo Mapa de Obras.</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end', marginBottom: 12 }}>
          <label><span style={rot}>CEP</span><input style={campo} value={f.cep} onChange={set('cep')} placeholder="00000-000" inputMode="numeric"/></label>
          <button type="button" className="btn btn--outline" onClick={buscarCep} disabled={buscando}>{buscando ? 'Buscando…' : 'Buscar CEP'}</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: 8, marginBottom: 12 }}>
          <label><span style={rot}>Rua / Avenida</span><input style={campo} value={f.logradouro} onChange={set('logradouro')}/></label>
          <label><span style={rot}>Número</span><input style={campo} value={f.numero} onChange={set('numero')}/></label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
          <label><span style={rot}>Complemento</span><input style={campo} value={f.complemento} onChange={set('complemento')} placeholder="Bloco, torre…"/></label>
          <label><span style={rot}>Bairro</span><input style={campo} value={f.bairro} onChange={set('bairro')}/></label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: 8, marginBottom: 12 }}>
          <label><span style={rot}>Cidade</span><input style={campo} value={f.cidade} onChange={set('cidade')}/></label>
          <label><span style={rot}>UF</span><input style={campo} value={f.uf} onChange={set('uf')} maxLength={2}/></label>
        </div>
        {erro && <div style={{ color: 'var(--vp-danger)', fontSize: 13, marginBottom: 12 }}>{erro}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn--outline" onClick={onClose} disabled={salvando}>Cancelar</button>
          <button type="button" className="btn btn--primary" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar endereço'}</button>
        </div>
      </div>
    </div>
  );
}

/* Pausa de obra (25/10/2026): "Pausada até dd/mm" + motivo. Enquanto vale, a Evolução dos Equipamentos para de
   cobrar previsão vencida/desatualizada e "sem Diário" desta obra; erro de dado continua. Máx. 60 dias, renovável. */
function dossierHojeISO(add) {
  const d = new Date(); d.setDate(d.getDate() + (add || 0));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function DossierPausaModal({ dossier, onClose, onSalvo }) {
  const vigente = !!dossier.pausada_ate && dossier.pausada_ate >= dossierHojeISO(0);
  const [ate, setAte] = React.useState(vigente ? dossier.pausada_ate : dossierHojeISO(14));
  const [motivo, setMotivo] = React.useState(vigente ? (dossier.pausa_motivo || '') : '');
  const [salvando, setSalvando] = React.useState(false);
  const [erro, setErro] = React.useState(null);
  const faltam = Math.max(0, 10 - motivo.trim().length);

  const salvar = async (cancelar) => {
    setErro(null); setSalvando(true);
    try {
      await window.__DOSSIER.pausarObra(dossier.id, cancelar ? null : ate, motivo);
      window.toast && window.toast(cancelar ? 'Pausa cancelada: a obra volta a ser cobrada.' : 'Obra pausada até ' + ate.split('-').reverse().join('/') + '.', 'success');
      onSalvo();
    } catch (e) { setErro(e.message || String(e)); }
    finally { setSalvando(false); }
  };

  const campo = { width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13, boxSizing: 'border-box' };
  const rot = { fontSize: 11, fontWeight: 600, color: 'var(--fg2)', marginBottom: 4, display: 'block' };
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: 'var(--bg, #fff)', borderRadius: 8, padding: 24, width: 'min(520px, 100%)', maxHeight: '90vh', overflow: 'auto' }}>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>{vigente ? 'Pausa da obra' : 'Pausar obra'}</div>
        <div style={{ fontSize: 12, color: 'var(--fg3)', marginBottom: 16 }}>
          Use quando a obra está parada de propósito (cliente pediu, falta liberação). Até a data, a Evolução dos Equipamentos não cobra previsão vencida nem Diário
          desta obra. Erros de dado (data no futuro, sem nº de série…) continuam sendo apontados. No máximo 60 dias; depois a obra volta a ser cobrada.
        </div>
        <label style={{ display: 'block', marginBottom: 12 }}>
          <span style={rot}>Pausada até</span>
          <input type="date" style={campo} value={ate} min={dossierHojeISO(0)} max={dossierHojeISO(60)} onChange={(e) => setAte(e.target.value)}/>
        </label>
        <label style={{ display: 'block', marginBottom: 12 }}>
          <span style={rot}>Motivo {faltam > 0 ? <span style={{ color: 'var(--vp-danger)' }}>(faltam {faltam} letras)</span> : <span style={{ color: 'var(--vp-success, #2e7d32)' }}>✓</span>}</span>
          <textarea style={{ ...campo, minHeight: 72 }} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: Cliente pediu para segurar até a liberação do elevador social"/>
        </label>
        {erro && <div style={{ color: 'var(--vp-danger)', fontSize: 13, marginBottom: 12 }}>{erro}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          {vigente && <button type="button" className="btn btn--outline" onClick={() => salvar(true)} disabled={salvando}>Cancelar pausa</button>}
          <button type="button" className="btn btn--outline" onClick={onClose} disabled={salvando}>Fechar</button>
          <button type="button" className="btn btn--primary" onClick={() => salvar(false)} disabled={salvando || faltam > 0 || !ate}>{salvando ? 'Salvando…' : (vigente ? 'Renovar pausa' : 'Pausar obra')}</button>
        </div>
      </div>
    </div>
  );
}

function DossierObraPage({ dossierId, setRoute, setSubsel }) {
  const [dossier, setDossier] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  /* Aba inicial vem da URL quando é deep link (ex.: .../dossier-obra/DOS-M034/documentos);
     senão cai no padrão. */
  const [activeTab, setActiveTab] = React.useState(() =>
    (window.VpRouter && window.VpRouter.parseLocation().tab) || 'visao-geral');
  const [modalOpen, setModalOpen] = React.useState(null);
  const [editandoEndereco, setEditandoEndereco] = React.useState(false);
  const [pausando, setPausando] = React.useState(false);
  const [podePausar, setPodePausar] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    const PS = window.PropostaStore;
    if (PS && PS.temCapacidade) PS.temCapacidade('mapa-obras', 'pausar').then((ok) => { if (vivo) setPodePausar(!!ok); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  React.useEffect(() => {
    carregarDossier();
  }, [dossierId]);

  /* Espelha a aba ativa no 3º segmento da URL — replace (não push) pra não
     lotar o histórico do navegador a cada clique de aba. Roda independente
     do efeito de sincronização de rota/subsel em app.jsx (que não reage a
     mudança de aba), então não há corrida entre os dois. */
  React.useEffect(() => {
    if (!window.VpRouter || !dossierId) return;
    window.VpRouter.navigate('dossier-obra', dossierId, activeTab, { replace: true });
  }, [dossierId, activeTab]);

  /* Título da aba do navegador some "· VP Gestão" genérico e mostra onde o
     usuário realmente está: nome da obra + aba ativa (app.jsx pula o título
     genérico pra esta rota — ver guard em app.jsx). */
  React.useEffect(() => {
    const nomeObra = (dossier && (dossier.client_name || dossier.building_name)) || 'Dossiê da Obra';
    document.title = `${nomeObra} · ${DOSSIER_TAB_LABEL[activeTab] || 'Visão Geral'}`;
  }, [dossier, activeTab]);

  const carregarDossier = async () => {
    /* Rota aberta sem id (ex.: /engenharia/dossier-obra): não há o que buscar.
       Sem esta guarda, `obter(null)` fazia GET dossier_obra?id=eq.null (HTTP
       406) e mostrava toast de erro antes do "Dossier não encontrado". */
    if (!dossierId) {
      setDossier(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await window.__DOSSIER.obter(dossierId);
      setDossier(data);
    } catch (e) {
      window.toast('Erro ao carregar Dossier: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 32, textAlign: 'center' }}>⏳ Carregando...</div>;
  }

  if (!dossier) {
    return <div style={{ padding: 32, textAlign: 'center' }}>❌ Dossier não encontrado</div>;
  }

  const statusColor = (status) => DOSSIER_STATUS_COLOR[status] || 'var(--fg2)';

  const indicePossivel = window.__DOSSIER.STATUS_FLOW.indexOf(dossier.status_master);
  const progressoPct = ((indicePossivel + 1) / window.__DOSSIER.STATUS_FLOW.length) * 100;

  return (
    <div style={{ padding: '24px' }}>
      {editandoEndereco && (
        <DossierEnderecoModal dossier={dossier} onClose={() => setEditandoEndereco(false)}
          onSalvo={() => { setEditandoEndereco(false); carregarDossier(); }}/>
      )}
      {pausando && (
        <DossierPausaModal dossier={dossier} onClose={() => setPausando(false)}
          onSalvo={() => { setPausando(false); carregarDossier(); }}/>
      )}
      {/* ---- HEADER DO DOSSIER ---- */}
      <div style={{
        background: 'var(--vp-info)',
        color: 'white',
        padding: '32px',
        borderRadius: '8px',
        marginBottom: '32px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 32, fontWeight: 700, marginBottom: 8 }}>{dossier.building_name}</div>
            {dossier.numero_cotacao != null && (
              <div className="mono" style={{ fontSize: 12, opacity: 0.85, marginBottom: 6 }}>
                Obra Nº {dossierObraNo(dossier)}
              </div>
            )}
            <div style={{ fontSize: 14, opacity: 0.9 }}>
              Cliente: <b>{dossier.client_name}</b>
            </div>
            <div style={{ fontSize: 14, opacity: 0.9, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span>
                {(window.MapaObrasCalc && window.MapaObrasCalc.enderecoTexto(dossier)) || 'Endereço da obra não informado'}
                {dossier.equip_type && ` · ${dossier.equip_type}`}
              </span>
              <button type="button" onClick={() => setEditandoEndereco(true)}
                style={{ background: 'rgba(255,255,255,0.18)', color: 'white', border: '1px solid rgba(255,255,255,0.5)', borderRadius: 12, padding: '2px 10px', fontSize: 12, cursor: 'pointer' }}>
                {dossier.endereco_logradouro ? 'Editar endereço' : 'Informar endereço'}
              </button>
              {dossier.pausada_ate && dossier.pausada_ate >= dossierHojeISO(0) && (
                <span title={dossier.pausa_motivo || ''} style={{ background: 'rgba(255,255,255,0.9)', color: '#7a5200', borderRadius: 12, padding: '2px 10px', fontSize: 12, fontWeight: 600 }}>
                  ⏸ Pausada até {dossier.pausada_ate.split('-').reverse().join('/')}
                </span>
              )}
              {podePausar && (
                <button type="button" onClick={() => setPausando(true)}
                  style={{ background: 'rgba(255,255,255,0.18)', color: 'white', border: '1px solid rgba(255,255,255,0.5)', borderRadius: 12, padding: '2px 10px', fontSize: 12, cursor: 'pointer' }}>
                  {dossier.pausada_ate && dossier.pausada_ate >= dossierHojeISO(0) ? 'Ver / renovar pausa' : 'Pausar obra'}
                </button>
              )}
            </div>
            {dossier.propostaVinculada ? (
              <div style={{ fontSize: 12, opacity: 0.9, marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 6,
                background: 'rgba(255,255,255,0.15)', padding: '3px 10px', borderRadius: 12 }}>
                🔗 Vinculado à Proposta <b>{dossier.propostaVinculada.numero_documento}</b> ({dossier.propostaVinculada.status})
              </div>
            ) : (
              <div style={{ fontSize: 12, opacity: 0.75, marginTop: 6 }}>
                Sem Proposta correspondente no sistema (obra órfã)
              </div>
            )}
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12, opacity: 0.8 }}>Dossier ID</div>
            <div style={{ fontSize: 13, fontFamily: 'monospace', fontWeight: 600 }}>{dossier.id}</div>
            <div style={{ fontSize: 11, opacity: 0.8, marginTop: 8 }}>Criado em {new Date(dossier.created_at).toLocaleDateString('pt-BR')}</div>
          </div>
        </div>

        {/* ---- BARRA DE PROGRESSO ---- */}
        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: 12, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
            <span title="Posição do dossiê no fluxo de status. O avanço da instalação em campo está em Acompanhamento de Obra.">Etapa do dossiê no fluxo</span>
            <span style={{ fontWeight: 600 }}>{Math.round(progressoPct)}%</span>
          </div>
          <div style={{ background: 'rgba(255, 255, 255, 0.2)', height: 6, borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ background: 'var(--vp-yellow)', height: '100%', width: progressoPct + '%', transition: 'width 0.3s' }} />
          </div>
        </div>
      </div>

      {/* ---- STATUS MESTRE ---- */}
      <div style={{
        background: 'var(--vp-gray-100)',
        padding: '16px 20px',
        borderRadius: 'var(--r-lg)',
        marginBottom: '24px'
      }}>
        <div style={{ fontSize: 11, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 4 }}>Status Mestre</div>
        <div style={{ fontSize: 16, fontWeight: 600, color: statusColor(dossier.status_master), display: 'flex', alignItems: 'center', gap: 8 }}>
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: statusColor(dossier.status_master), flex: 'none' }} />
          {dossier.status_master}
        </div>
      </div>

      {/* ---- TABS ---- */}
      <div style={{
        display: 'flex',
        gap: '12px',
        borderBottom: '1px solid var(--border)',
        marginBottom: '24px',
        flexWrap: 'wrap'
      }}>
        {[
          { id: 'visao-geral', label: '📊 Visão Geral' },
          { id: 'documentos', label: '📄 Documentos' },
          { id: 'instalacao', label: '🛠️ Instalação' },
          { id: 'equipamentos', label: '🏢 Equipamentos' },
          { id: 'cronograma-instalacao', label: '🏗️ Cronograma de Instalação' },
          { id: 'acompanhamento-obra', label: '📔 Acompanhamento de Obra' },
          { id: 'pendencias', label: '⚠️ Pendências' },
          { id: 'responsaveis', label: '👥 Responsáveis' },
          { id: 'historico', label: '📜 Histórico' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '12px 16px',
              border: 'none',
              background: 'transparent',
              borderBottom: activeTab === tab.id ? '2px solid var(--vp-info)' : 'none',
              color: activeTab === tab.id ? 'var(--vp-info)' : 'var(--fg2)',
              fontWeight: activeTab === tab.id ? 600 : 400,
              cursor: 'pointer',
              fontSize: 13
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ---- CONTEÚDO DAS TABS ---- */}
      <div>
        {activeTab === 'visao-geral' && <TabVisaoGeral dossier={dossier} setModalOpen={setModalOpen} reload={carregarDossier} setRoute={setRoute} />}
        {activeTab === 'documentos' && <TabDocumentos dossier={dossier} reload={carregarDossier} />}
        {activeTab === 'instalacao' && <TabInstalacao dossier={dossier} reload={carregarDossier} />}
        {activeTab === 'equipamentos' && <TabEquipamentos dossier={dossier} setRoute={setRoute} setSubsel={setSubsel} />}
        {activeTab === 'cronograma-instalacao' && <TabCronogramaInstalacao dossier={dossier} />}
        {activeTab === 'acompanhamento-obra' && <TabAcompanhamentoObra dossier={dossier} />}
        {activeTab === 'pendencias' && <TabPendencias dossier={dossier} setModalOpen={setModalOpen} reload={carregarDossier} />}
        {activeTab === 'responsaveis' && <TabResponsaveis dossier={dossier} reload={carregarDossier} />}
        {activeTab === 'historico' && <TabHistorico dossier={dossier} />}
      </div>

      {/* ---- MODAIS ---- */}
      {modalOpen === 'adionar-pendencia' && (
        <ModalAdicionarPendencia
          dossierId={dossier.id}
          onClose={() => setModalOpen(null)}
          onSaved={() => { setModalOpen(null); carregarDossier(); }}
        />
      )}
      {modalOpen === 'analise-tecnica' && (
        <Modal title="Análise Técnica" onClose={() => setModalOpen(null)} width={900}>
          <AnaliseTecnicaWizard
            dossierId={dossier.id}
            dossier={dossier}
            onClose={() => setModalOpen(null)}
            onAprovada={() => { setModalOpen(null); carregarDossier(); }}
          />
        </Modal>
      )}
      {modalOpen === 'avancar-status' && (
        <ModalAvancarStatus
          dossier={dossier}
          onClose={() => setModalOpen(null)}
          onSaved={() => { setModalOpen(null); carregarDossier(); }}
        />
      )}
    </div>
  );
}

/* Vínculo manual obra -> Cadastro de Clientes — client_name é texto
   livre (veio da migração da planilha), sem ligação com a tabela
   clientes; raramente o nome bate sozinho, então o vínculo é manual. */
function ClienteVinculoField({ dossier, reload }) {
  const [clientes, setClientes] = React.useState(null);
  const [salvando, setSalvando] = React.useState(false);
  React.useEffect(() => { window.CadastrosClientesStore.listarTodos().then(setClientes).catch(() => setClientes([])); }, []);

  const salvar = async (clienteId) => {
    setSalvando(true);
    try { await window.__DOSSIER.vincularCliente(dossier.id, clienteId || null); await reload?.(); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSalvando(false); }
  };

  return (
    <div style={{ marginTop: 10 }}>
      <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Cliente (Cadastro)</label>
      <select className="input" style={{ maxWidth: 360 }} disabled={salvando || clientes === null}
        value={dossier.cliente_id || ''} onChange={(e) => salvar(e.target.value)}>
        <option value="">— nenhum vinculado —</option>
        {(clientes || []).map((c) => <option key={c.id} value={c.id}>{c.nome_fantasia || c.razao_social}</option>)}
      </select>
      <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 4 }}>
        Nome digitado na obra: "{dossier.client_name}" — vincule ao cadastro correto se o nome não bater sozinho.
      </div>
    </div>
  );
}

/* Card "Contrato Instalador" (01/09) — até aqui o Dossiê da Obra não tinha
   nenhuma referência ao contrato do instalador vinculado; quem estava na
   obra não via status de assinatura nem de pagamento das parcelas, só dava
   pra ver isso no painel de Jurídico (por número/CNPJ) ou no badge da
   listagem de Cadastros → Empresas Instaladoras. Busca direto por
   dossier_ids (mesmo vínculo que contrato-instalador-parcelas-store.js usa
   pra liberar parcela por evento de instalação). Sem contrato vinculado a
   esta obra, o card simplesmente não aparece — não é obrigatório todo
   dossiê ter um. */
function CardContratoInstalador({ dossier, setRoute }) {
  const [contratos, setContratos] = React.useState(null); // null = carregando

  React.useEffect(() => {
    let vivo = true;
    const c = window.__VP_SB && window.__VP_SB.sb;
    if (!c) { setContratos([]); return; }
    c.from('contratos_instalador').select('id, numero_documento, contratada_nome, status, valor_total')
      .contains('dossier_ids', [dossier.id])
      .then(async ({ data }) => {
        if (!vivo) return;
        const lista = data || [];
        if (!lista.length) { setContratos([]); return; }
        const comParcelas = await Promise.all(lista.map(async (ct) => {
          const parcelas = window.ContratoInstaladorParcelasStore
            ? await window.ContratoInstaladorParcelasStore.listarParcelas(ct.id) : [];
          return { ...ct, parcelasPagas: parcelas.filter((p) => p.status === 'paga').length, parcelasTotal: parcelas.length };
        }));
        if (vivo) setContratos(comParcelas);
      });
    return () => { vivo = false; };
  }, [dossier.id]);

  if (!contratos || contratos.length === 0) return null;

  return (
    <div style={{ background: 'var(--vp-gray-100)', border: '1px solid var(--border)', borderRadius: 6, padding: 16 }}>
      <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8 }}>Contrato Instalador</div>
      {contratos.map((ct) => {
        const st = (window.CIStore && window.CIStore.STATUS[ct.status]) || { label: ct.status };
        const valorFmt = ct.valor_total != null ? 'R$ ' + (window.CI ? window.CI.fmtMoeda(ct.valor_total) : ct.valor_total) : '—';
        return (
          <div key={ct.id} style={{ marginBottom: 10, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{ct.numero_documento} <span style={{ fontWeight: 400, color: 'var(--fg2)' }}>· {ct.contratada_nome}</span></div>
            <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 2 }}>
              {st.label} · {valorFmt}
              {ct.parcelasTotal > 0 && <> · {ct.parcelasPagas}/{ct.parcelasTotal} parcela(s) paga(s)</>}
            </div>
          </div>
        );
      })}
      <Button variant="outline" size="small" onClick={() => setRoute && setRoute('contrato-instalador')}>Abrir no Jurídico →</Button>
    </div>
  );
}

/* Handover (Entrega Final): a coluna `handover` (jsonb) mora na mesma linha de dossier_obra e é editada na tela
   "Entrega Final" (/engenharia/handover/<id>). Este card só LÊ e leva até lá, pra quem está no Dossiê enxergar o estado. */
function CardHandover({ dossier }) {
  const [h, setH] = React.useState(undefined); // undefined = carregando, null = sem handover
  React.useEffect(() => {
    let vivo = true;
    const c = window.__VP_SB && window.__VP_SB.sb;
    if (!c) { setH(null); return; }
    c.from('dossier_obra').select('handover').eq('id', dossier.id).maybeSingle()
      .then(({ data }) => { if (vivo) setH((data && data.handover) || null); });
    return () => { vivo = false; };
  }, [dossier.id]);
  if (h === undefined) return null;
  const estado = !h ? 'Aguardando handover' : h.escamax_transferido ? 'Transferido para a Escamax' : 'Handover registrado';
  const fmt = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : null; };
  const garantia = h && fmt(h.data_fim_garantia);
  const abrir = () => { if (window.pcpIrParaUrl) window.pcpIrParaUrl('/engenharia/handover/' + encodeURIComponent(dossier.id)); };
  return (
    <div style={{ background: 'var(--vp-gray-100)', border: '1px solid var(--border)', borderRadius: 6, padding: 16 }}>
      <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8 }}>Entrega Final (Handover)</div>
      <div style={{ fontSize: 13, fontWeight: 600 }}>{estado}</div>
      {garantia && <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 2 }}>Garantia até {garantia}</div>}
      <div style={{ marginTop: 10 }}>
        <Button variant="outline" size="small" onClick={abrir}>Abrir em Entrega Final →</Button>
      </div>
    </div>
  );
}

function TabVisaoGeral({ dossier, setModalOpen, reload, setRoute }) {
  const pendenciasAtivas = dossier.pendencias?.filter(p => !p.resolved_at) || [];
  const pendenciaBloqueante = pendenciasAtivas.some(p => p.bloqueante);
  const documentsCount = dossier.documentos?.length || 0;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      {/* CARDS DE STATUS */}
      <div style={{
        background: 'var(--vp-info-tint)',
        border: '1px solid var(--vp-info)',
        borderRadius: 6,
        padding: 16,
        gridColumn: '1 / -1'
      }}>
        <div style={{ fontSize: 12, color: 'var(--vp-info)', textTransform: 'uppercase', marginBottom: 8 }}>⚠️ Situação</div>
        <div style={{ fontSize: 14 }}>
          {pendenciaBloqueante ? (
            <><b style={{ color: 'var(--vp-danger)' }}>BLOQUEADO</b> — Pendência bloqueante resolvida</>
          ) : pendenciasAtivas.length > 0 ? (
            <><b style={{ color: 'var(--vp-warning-ink)' }}>{pendenciasAtivas.length} PENDÊNCIAS</b> — Aguardando ações</>
          ) : (
            <><b style={{ color: 'var(--vp-success)' }}>SEM BLOQUEIOS</b> — Próximo passo liberado</>
          )}
        </div>
        <ClienteVinculoField dossier={dossier} reload={reload} />
      </div>

      {/* ANÁLISE TÉCNICA */}
      <div style={{
        background: 'var(--vp-gray-100)',
        border: '1px solid var(--border)',
        borderRadius: 6,
        padding: 16
      }}>
        <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8 }}>Análise Técnica</div>
        {(() => {
          const at = dossier.analiseTecnica;
          const statusLabel = !at ? 'Não iniciada'
            : at.status === 'aprovada' ? 'Aprovada'
            : at.status === 'completa' ? 'Completa (aguardando aprovação)'
            : at.status === 'pendente_cliente' ? 'Pendente do cliente'
            : 'Rascunho';
          const statusColorAt = !at ? 'var(--fg3)' : at.status === 'aprovada' ? 'var(--vp-success)' : 'var(--vp-warning)';
          return (
            <>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: statusColorAt }}>{statusLabel}</div>
              <Button variant={at?.status === 'aprovada' ? 'outline' : 'primary'} size="small" onClick={() => setModalOpen('analise-tecnica')}>
                {!at ? 'Iniciar Análise Técnica' : at.status === 'aprovada' ? 'Ver Análise Técnica' : 'Continuar Análise Técnica'}
              </Button>
            </>
          );
        })()}
      </div>

      {/* PRÓXIMO PASSO */}
      <div style={{
        background: 'var(--vp-gray-100)',
        border: '1px solid var(--border)',
        borderRadius: 6,
        padding: 16
      }}>
        <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8 }}>Próximo Passo</div>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
          {dossier.status_master}
        </div>
        <Button variant="primary" size="small" onClick={() => setModalOpen('avancar-status')}>
          Avançar Etapa
        </Button>
      </div>

      {/* DOCUMENTOS */}
      <div style={{
        background: 'var(--vp-gray-100)',
        border: '1px solid var(--border)',
        borderRadius: 6,
        padding: 16
      }}>
        <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8 }}>Documentos</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--vp-info)', marginBottom: 8 }}>{documentsCount}</div>
        <Button variant="outline" size="small">
          Ver Documentos →
        </Button>
      </div>

      {/* RESPONSÁVEIS */}
      <div style={{
        background: 'var(--vp-gray-100)',
        border: '1px solid var(--border)',
        borderRadius: 6,
        padding: 16
      }}>
        <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8 }}>Responsáveis</div>
        <div style={{ fontSize: 13, lineHeight: 1.6 }}>
          {dossier.responsaveis && dossier.responsaveis.length > 0 ? (
            dossier.responsaveis.map(r => (
              <div key={r.id} style={{ marginBottom: 6 }}>
                <b>{r.etapa}</b>: {r.responsavel || '—'}
              </div>
            ))
          ) : (
            <div style={{ color: 'var(--fg3)' }}>Nenhum responsável atribuído</div>
          )}
        </div>
      </div>

      <CardContratoInstalador dossier={dossier} setRoute={setRoute} />
      <CardHandover dossier={dossier} />

      {/* PENDÊNCIAS */}
      <div style={{
        background: 'var(--vp-danger-tint)',
        border: '1px solid var(--vp-warning)',
        borderRadius: 6,
        padding: 16,
        gridColumn: '1 / -1'
      }}>
        <div style={{ fontSize: 12, color: 'var(--vp-warning-ink)', textTransform: 'uppercase', marginBottom: 8 }}>Pendências Ativas</div>
        {pendenciasAtivas.length > 0 ? (
          <div style={{ fontSize: 13 }}>
            {pendenciasAtivas.slice(0, 3).map(p => (
              <div key={p.id} style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 18 }}>{p.bloqueante ? '🔴' : '🟡'}</span>
                  <span>{p.descricao}</span>
                </div>
              </div>
            ))}
            {pendenciasAtivas.length > 3 && (
              <div style={{ color: 'var(--fg2)', marginTop: 8 }}>... +{pendenciasAtivas.length - 3} mais</div>
            )}
          </div>
        ) : (
          <div style={{ color: 'var(--fg3)' }}>Sem pendências bloqueantes</div>
        )}
        <Button variant="outline" size="small" style={{ marginTop: 12 }} onClick={() => setModalOpen?.('adionar-pendencia')}>
          + Adicionar Pendência
        </Button>
      </div>
    </div>
  );
}

/* Avançar Etapa — o botão existia como stub ("Fluxo de transição a
   implementar") desde antes; window.__DOSSIER.atualizarStatus() sempre
   funcionou, só faltava uma tela chamando ele pras etapas depois da
   Precificação (única que já tinha um caminho real, via aprovação da
   Análise Técnica). Sugere o próximo status da sequência por padrão, mas
   deixa escolher qualquer um — a obra real às vezes pula etapa formal
   (mesmo comportamento já assumido em gatilhos-engine.js). */
function ModalAvancarStatus({ dossier, onClose, onSaved }) {
  const FLOW = window.__DOSSIER.STATUS_FLOW;
  const indiceAtual = FLOW.indexOf(dossier.status_master);
  const sugestao = indiceAtual >= 0 && indiceAtual < FLOW.length - 1 ? FLOW[indiceAtual + 1] : dossier.status_master;
  const [novoStatus, setNovoStatus] = React.useState(sugestao);
  const [notas, setNotas] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const salvar = async () => {
    if (novoStatus === dossier.status_master) return window.toast?.('Escolha uma etapa diferente da atual.', 'warning');
    setSaving(true);
    try {
      await window.__DOSSIER.atualizarStatus(dossier.id, novoStatus, notas);
      window.toast?.(`Status atualizado para "${novoStatus}".`, 'success');
      onSaved();
    } catch (e) {
      window.toast?.('Erro: ' + e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Avançar Etapa" onClose={onClose} width={480}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Confirmar'}</Button>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 12, color: 'var(--fg2)' }}>
          Etapa atual: <b>{dossier.status_master}</b>
        </div>
        <div className="stack" style={{ gap: 4 }}>
          <label className="up-eyebrow muted">Nova etapa</label>
          <select className="input" value={novoStatus} onChange={(e) => setNovoStatus(e.target.value)}>
            {FLOW.map((s) => <option key={s} value={s}>{s}{s === sugestao ? ' (próxima)' : ''}</option>)}
          </select>
        </div>
        <div className="stack" style={{ gap: 4 }}>
          <label className="up-eyebrow muted">Observação (opcional)</label>
          <textarea className="input" rows={3} value={notas} onChange={(e) => setNotas(e.target.value)}
            placeholder="ex.: instalador iniciou a montagem em campo hoje"/>
        </div>
      </div>
    </Modal>
  );
}

/* Tipos de documento exigidos por obra. Alvará é condicional (opcional). */
const TIPOS_DOC_OBRA = [
  { tipo: 'ART', label: 'ART (CREA)', obrigatorio: true },
  { tipo: 'Termo de Vistoria', label: 'Termo de Vistoria', obrigatorio: true },
  { tipo: 'DataBook', label: 'DataBook (Ebook técnico)', obrigatorio: true },
  { tipo: 'Termo de Entrega', label: 'Termo de Entrega Final', obrigatorio: true },
  { tipo: 'Alvará', label: 'Alvará', obrigatorio: false },
  { tipo: 'Contrato Instalador', label: 'Contrato VerticalParts x Parceiro Instalador', obrigatorio: false },
  { tipo: 'NRs', label: 'NRs (NR-10/NR-35 do parceiro instalador)', obrigatorio: false },
  { tipo: 'ASO', label: 'ASO (Atestado de Saúde Ocupacional)', obrigatorio: false },
  { tipo: 'PCMSO/PGR', label: 'PCMSO/PGR', obrigatorio: false },
  { tipo: 'Cronograma', label: 'Cronograma de compra, importação e montagem', obrigatorio: false },
];

function TabDocumentos({ dossier, reload }) {
  const [uploading, setUploading] = React.useState(null);
  const docs = dossier.documentos || [];
  const byType = {};
  docs.forEach(d => { (byType[d.tipo] = byType[d.tipo] || []).push(d); });

  const upload = async (tipo, file) => {
    if (!file) return;
    /* Valor do custo real (23/08, Gelson) — só pedido pra ART hoje, onde
       existe custo de verdade associado. window.prompt é pragmático aqui;
       se algum dia isso precisar de mais campos junto, vira um modal. */
    let valor = null;
    if (tipo === 'ART') {
      const resp = window.prompt('Valor da ART (R$) — opcional, deixe em branco se não souber agora:');
      if (resp && resp.trim() && !isNaN(Number(resp.replace(',', '.')))) valor = Number(resp.replace(',', '.'));
    }
    setUploading(tipo);
    try {
      await window.__DOSSIER.anexarDocumento({ dossierId: dossier.id, tipo, file, valor });
      if (window.VPLog) window.VPLog.registrar({ modulo: 'Documentos', acao: 'Documento anexado — ' + tipo, alvo: dossier.building_name, alvo_id: dossier.id });
      window.toast(tipo + ' anexado.', 'success');
      await (reload && reload());
    } catch (e) {
      window.toast('Erro ao anexar: ' + (e.message || e), 'error');
    } finally {
      setUploading(null);
    }
  };

  const obrig = TIPOS_DOC_OBRA.filter(t => t.obrigatorio);
  const prontos = obrig.filter(t => (byType[t.tipo] || []).length > 0).length;
  const extras = Object.keys(byType).filter(t => !TIPOS_DOC_OBRA.some(x => x.tipo === t));
  const rowBox = { border: '1px solid var(--border)', borderRadius: 6, padding: 14, marginBottom: 10, display: 'flex', gap: 12, alignItems: 'flex-start' };
  const uploadBtn = { cursor: 'pointer', fontSize: 12, fontWeight: 600, color: 'var(--vp-info)', border: '1px solid var(--vp-info)', borderRadius: 4, padding: '6px 12px', whiteSpace: 'nowrap' };

  return (
    <div>
      <div style={{ background: 'var(--vp-gray-50)', border: '1px solid var(--border)', borderRadius: 6, padding: '12px 16px', marginBottom: 16, fontSize: 13, fontWeight: 600 }}>
        Checklist da obra — {prontos}/{obrig.length} documentos obrigatórios prontos
      </div>
      {TIPOS_DOC_OBRA.map(t => {
        const items = byType[t.tipo] || [];
        const pronto = items.length > 0;
        const mark = pronto ? '✓' : (t.obrigatorio ? '○' : '–');
        const markColor = pronto ? 'var(--vp-success)' : (t.obrigatorio ? 'var(--vp-warning-ink)' : 'var(--fg3)');
        return (
          <div key={t.tipo} style={rowBox}>
            <div style={{ fontSize: 18, color: markColor, fontWeight: 700, width: 20, textAlign: 'center' }}>{mark}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{t.label}{!t.obrigatorio && <span style={{ color: 'var(--fg3)', fontWeight: 400 }}> · opcional</span>}</div>
              {items.length === 0 ? (
                <div style={{ fontSize: 12, color: markColor, marginTop: 2 }}>{t.obrigatorio ? 'Pendente' : 'Não anexado (quando aplicável)'}</div>
              ) : items.map(d => (
                <div key={d.id} style={{ fontSize: 12, marginTop: 4 }}>
                  {d.arquivo_url
                    ? <a href={d.arquivo_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--vp-info)', fontWeight: 600 }}>⬇ {d.nome || t.label}</a>
                    : <span style={{ fontWeight: 600 }}>{d.nome || t.label}</span>}
                  <span style={{ color: 'var(--fg3)', marginLeft: 8 }}>v{d.versao} · {d.status}{d.data_criacao ? ' · ' + d.data_criacao : ''}</span>
                </div>
              ))}
            </div>
            <label style={{ ...uploadBtn, opacity: uploading === t.tipo ? 0.6 : 1 }}>
              {uploading === t.tipo ? 'Enviando…' : (items.length ? 'Nova versão' : 'Anexar')}
              <input type="file" style={{ display: 'none' }} disabled={uploading === t.tipo}
                onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; upload(t.tipo, f); }} />
            </label>
          </div>
        );
      })}
      {extras.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8 }}>Outros documentos vinculados</div>
          {extras.map(tipo => (byType[tipo] || []).map(d => (
            <div key={d.id} style={{ fontSize: 12, marginBottom: 6 }}>
              <b>{tipo}:</b> {d.arquivo_url ? <a href={d.arquivo_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--vp-info)' }}>{d.nome || tipo}</a> : (d.nome || tipo)} <span style={{ color: 'var(--fg3)' }}>· {d.status}</span>
            </div>
          )))}
        </div>
      )}

      <TermoEntregaPanel dossier={dossier} reload={reload}/>
    </div>
  );
}

/* ---- Termo de Entrega — assinatura digital ----
   Gera o link público (/termo-entrega/<token>) pro cliente assinar sozinho
   (self_service) ou pro supervisor + cliente assinarem juntos no mesmo
   celular (presencial). Ao concluir, o assinador (termo-entrega-store.js)
   já anexa o PDF em dossier_documentos com tipo:'Termo de Entrega', então
   o checklist acima marca ✓ sozinho — esse painel só cuida de gerar/copiar
   o link e mostrar o status atual. */
function TermoEntregaPanel({ dossier, reload }) {
  const [modo, setModo] = React.useState('self_service');
  const [gerando, setGerando] = React.useState(false);
  const [link, setLink] = React.useState(null);
  const termo = dossier.termo_entrega || null;

  const gerarLink = async () => {
    setGerando(true);
    try {
      const url = await window.TermoEntregaStore.gerarLink(dossier.id, modo);
      setLink(url);
      if (window.VPLog) window.VPLog.registrar({ modulo: 'Documentos', acao: 'Link do Termo de Entrega gerado — ' + modo, alvo: dossier.building_name, alvo_id: dossier.id });
      await (reload && reload());
    } catch (e) {
      window.toast?.('Erro ao gerar link: ' + (e.message || e), 'error');
    } finally {
      setGerando(false);
    }
  };

  const copiar = (url) => {
    navigator.clipboard?.writeText(url);
    window.toast?.('Link copiado.', 'success');
  };

  return (
    <div style={{ marginTop: 20, background: 'var(--vp-gray-50)', border: '1px solid var(--border)', borderRadius: 6, padding: 14 }}>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Termo de Entrega — assinatura digital</div>

      {termo?.status === 'concluido' ? (
        <div style={{ fontSize: 12.5, color: 'var(--vp-success)' }}>
          ✓ Assinado em {termo.concluido_em ? new Date(termo.concluido_em).toLocaleString('pt-BR') : '—'}
          {termo.assinaturas?.cliente && <span> · Cliente: {termo.assinaturas.cliente.nome}</span>}
          {termo.assinaturas?.supervisor && <span> · Supervisor: {termo.assinaturas.supervisor.nome}</span>}
        </div>
      ) : (
        <>
          {termo?.status === 'pendente' && (
            <div style={{ fontSize: 12, color: 'var(--vp-warning-ink)', marginBottom: 10 }}>
              Aguardando assinatura{termo.modo === 'presencial' ? ' (cliente + supervisor)' : ' do cliente'} —
              gerado em {termo.gerado_em ? new Date(termo.gerado_em).toLocaleString('pt-BR') : '—'}.
              {termo.assinaturas?.cliente && <span> Cliente já assinou.</span>}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select className="input" value={modo} onChange={(e) => setModo(e.target.value)} style={{ maxWidth: 260 }}>
              <option value="self_service">Self-service — cliente assina sozinho pelo link</option>
              <option value="presencial">Presencial — cliente + supervisor assinam juntos</option>
            </select>
            <Button variant="primary" size="sm" onClick={gerarLink} disabled={gerando}>
              {gerando ? 'Gerando…' : (termo ? 'Gerar novo link' : 'Gerar link')}
            </Button>
          </div>
          {dossier.termo_entrega_token && (
            <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
              <input className="input" readOnly value={link || window.TermoEntregaStore.publicUrl(dossier.termo_entrega_token)} style={{ flex: 1, fontSize: 12 }}/>
              <Button variant="outline" size="sm" onClick={() => copiar(link || window.TermoEntregaStore.publicUrl(dossier.termo_entrega_token))}>Copiar</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- Instalação (issue #9, Fase 1): checklist de obra pronta + vistorias ---------- */
/* ---- Equipamentos da Obra ----
   Pedido do usuário 19/08, a partir da planilha manual de Instalações do
   Mauricio: nº de série, ART, alvará (instalação/funcionamento) com datas
   reais, prazo, previsão × real, chegada de material — nada disso
   existia estruturado em lugar nenhum antes. parceiro_instalador_id
   sempre aponta pro cadastro único (Cadastros › Instaladores), nunca
   texto livre. */
const EO_STATUS_DOC = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'solicitada', label: 'Solicitada' },
  { value: 'em_processo', label: 'Em processo' },
  { value: 'assinada', label: 'Assinada' },
  { value: 'emitido', label: 'Emitido' },
  { value: 'vencida', label: 'Vencida' },
  { value: 'vencido', label: 'Vencido' },
  { value: 'nao_precisa', label: 'Não precisa' },
];

function EOField({ label, children }) {
  return (
    <div className="stack" style={{ gap: 4 }}>
      <label className="up-eyebrow muted" style={{ fontSize: 10 }}>{label}</label>
      {children}
    </div>
  );
}

function EquipamentoCard({ equip, parceiros, onSalvar, onExcluir }) {
  const [aberto, setAberto] = React.useState(false);
  const [f, setF] = React.useState(equip);
  const [salvando, setSalvando] = React.useState(false);
  const [montadores, setMontadores] = React.useState([]);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }));

  /* Montador Responsável é uma pessoa (parceiros_colaboradores) dentro da
     Empresa de Montagem escolhida — recarrega a lista sempre que a empresa
     muda e limpa a seleção anterior se ela não pertencer mais à empresa
     nova (evita ficar apontando pro colaborador da empresa trocada). */
  React.useEffect(() => {
    if (!f.parceiro_instalador_id || !window.RHHomologacao) { setMontadores([]); return; }
    let vivo = true;
    window.RHHomologacao.listarColaboradoresPorEmpresa(f.parceiro_instalador_id)
      .then((lista) => { if (vivo) setMontadores(lista); })
      .catch(() => { if (vivo) setMontadores([]); });
    return () => { vivo = false; };
  }, [f.parceiro_instalador_id]);

  React.useEffect(() => {
    if (f.montador_responsavel_id && montadores.length && !montadores.some((m) => m.id === f.montador_responsavel_id)) {
      setF((p) => ({ ...p, montador_responsavel_id: '' }));
    }
  }, [montadores, f.montador_responsavel_id]);

  const salvar = async () => {
    setSalvando(true);
    try { await onSalvar(equip.id, f); window.toast?.('Equipamento salvo.', 'success'); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSalvando(false); }
  };

  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 6, marginBottom: 8, background: 'var(--bg)' }}>
      <div className="row sb" style={{ padding: '10px 14px', cursor: 'pointer' }} onClick={() => setAberto((v) => !v)}>
        <div className="row gap-3" style={{ alignItems: 'center' }}>
          <Icon.chevRight size={12} style={{ transform: aberto ? 'rotate(90deg)' : 'none' }}/>
          <b style={{ fontSize: 13 }}>{equip.numero_serie || 'Sem nº de série'}</b>
          <span className="small muted">{equip.tipo || '—'}</span>
        </div>
        <Button variant="ghost" size="sm" icon="trash" onClick={(e) => { e.stopPropagation(); onExcluir(equip.id); }}/>
      </div>
      {aberto && (
        <div style={{ padding: '4px 14px 16px' }}>
          <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
            <EOField label="Nº de série"><input className="input" value={f.numero_serie || ''} onChange={set('numero_serie')}/></EOField>
            <EOField label="Tipo"><input className="input" value={f.tipo || ''} onChange={set('tipo')} placeholder="Elevador, Escada..."/></EOField>
            <EOField label="Descrição"><input className="input" value={f.descricao || ''} onChange={set('descricao')}/></EOField>
          </div>
          <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
            <EOField label="Empresa de montagem (Cadastros › Instaladores)">
              <select className="input" value={f.parceiro_instalador_id || ''} onChange={set('parceiro_instalador_id')}>
                <option value="">— nenhuma —</option>
                {parceiros.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.id})</option>)}
              </select>
            </EOField>
            <EOField label="Montador Responsável">
              <select className="input" value={f.montador_responsavel_id || ''} onChange={set('montador_responsavel_id')} disabled={!f.parceiro_instalador_id}>
                <option value="">{f.parceiro_instalador_id ? '— nenhum —' : 'Escolha a empresa primeiro'}</option>
                {montadores.map((m) => <option key={m.id} value={m.id}>{m.nome_completo}{m.cpf ? ` (${m.cpf})` : ''}</option>)}
              </select>
            </EOField>
            <EOField label="Vistoriador"><input className="input" value={f.vistoriador || ''} onChange={set('vistoriador')}/></EOField>
          </div>

          <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>ART</div>
          <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
            <EOField label="Status">
              <select className="input" value={f.art_status || 'pendente'} onChange={set('art_status')}>
                {EO_STATUS_DOC.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </EOField>
            <EOField label="Início do processo"><input className="input" type="date" value={f.art_data_inicio || ''} onChange={set('art_data_inicio')}/></EOField>
            <EOField label="Término"><input className="input" type="date" value={f.art_data_termino || ''} onChange={set('art_data_termino')}/></EOField>
          </div>

          <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>Alvará de Instalação</div>
          <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
            <EOField label="Status">
              <select className="input" value={f.alvara_instalacao_status || 'pendente'} onChange={set('alvara_instalacao_status')}>
                {EO_STATUS_DOC.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </EOField>
            <EOField label="Início do processo"><input className="input" type="date" value={f.alvara_instalacao_inicio || ''} onChange={set('alvara_instalacao_inicio')}/></EOField>
            <EOField label="Término"><input className="input" type="date" value={f.alvara_instalacao_termino || ''} onChange={set('alvara_instalacao_termino')}/></EOField>
          </div>

          <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>Alvará de Funcionamento</div>
          <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
            <EOField label="Status">
              <select className="input" value={f.alvara_funcionamento_status || 'pendente'} onChange={set('alvara_funcionamento_status')}>
                {EO_STATUS_DOC.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </EOField>
            <EOField label="Início do processo"><input className="input" type="date" value={f.alvara_funcionamento_inicio || ''} onChange={set('alvara_funcionamento_inicio')}/></EOField>
            <EOField label="Término"><input className="input" type="date" value={f.alvara_funcionamento_termino || ''} onChange={set('alvara_funcionamento_termino')}/></EOField>
          </div>

          <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>Prazo de instalação</div>
          <div className="grid-3" style={{ gap: 10, marginBottom: 12 }}>
            <EOField label="Prazo (dias)"><input className="input" type="number" value={f.prazo_instalacao_dias || ''} onChange={set('prazo_instalacao_dias')}/></EOField>
            <EOField label="Previsão início"><input className="input" type="date" value={f.previsao_inicio || ''} onChange={set('previsao_inicio')}/></EOField>
            <EOField label="Previsão término"><input className="input" type="date" value={f.previsao_termino || ''} onChange={set('previsao_termino')}/></EOField>
            <EOField label="Início real"><input className="input" type="date" value={f.data_real_inicio || ''} onChange={set('data_real_inicio')}/></EOField>
            <EOField label="Término real"><input className="input" type="date" value={f.data_real_termino || ''} onChange={set('data_real_termino')}/></EOField>
          </div>

          <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>Material</div>
          <div className="grid-2" style={{ gap: 10, marginBottom: 12 }}>
            <EOField label="Previsão de chegada"><input className="input" type="date" value={f.previsao_chegada_material || ''} onChange={set('previsao_chegada_material')}/></EOField>
            <EOField label="Chegada real"><input className="input" type="date" value={f.chegada_real_material || ''} onChange={set('chegada_real_material')}/></EOField>
          </div>

          <EOField label="Observações"><textarea className="input" rows={2} value={f.observacoes || ''} onChange={set('observacoes')} style={{ resize: 'vertical' }}/></EOField>

          <div style={{ marginTop: 12, textAlign: 'right' }}>
            <Button variant="primary" size="sm" icon="check" disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function TabEquipamentos({ dossier, setRoute, setSubsel }) {
  const [equipamentos, setEquipamentos] = React.useState(null);
  const [equipamentosCliente, setEquipamentosCliente] = React.useState(null);
  const [parceiros, setParceiros] = React.useState([]);

  const carregar = React.useCallback(() => {
    window.__DOSSIER.listarEquipamentos(dossier.id).then(setEquipamentos).catch((e) => { window.toast?.('Erro: ' + e.message, 'error'); setEquipamentos([]); });
    window.__DOSSIER.listarEquipamentosDoCliente(dossier.client_name, dossier.id).then(setEquipamentosCliente).catch(() => setEquipamentosCliente([]));
  }, [dossier.id, dossier.client_name]);
  React.useEffect(() => { carregar(); }, [carregar]);
  const abrirDossier = (id) => { setSubsel && setSubsel(id); setRoute && setRoute('dossier-obra'); };
  React.useEffect(() => {
    if (window.RHHomologacao) window.RHHomologacao.listarMontadores().then(setParceiros).catch(() => setParceiros([]));
  }, []);

  const adicionar = async () => {
    try {
      /* Herda o instalador vinculado à obra (Visão Geral) como padrão do
         equipamento novo — evita a divergência silenciosa entre os dois
         vínculos independentes. Continua 100% editável no card logo
         abaixo, pra obras que legitimamente têm mais de um instalador. */
      await window.__DOSSIER.criarEquipamento(dossier.id, {
        tipo: dossier.equip_type || '',
        parceiro_instalador_id: dossier.parceiro_instalador_id || null,
      });
      // Card do equipamento nasceu já com instalador — provoca a busca de pagamentos no Omie (04/09).
      window.OmiePagamentosStore?.dispararSyncSilencioso(dossier.parceiro_instalador_id);
      carregar();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  const salvar = async (id, campos) => {
    const { parceiros_instaladores, id: _id, dossier_id, criado_em, criado_por, atualizado_em, ...patch } = campos;
    // Select manda '' pra "— nenhuma —" — a coluna é FK, '' não é um id
    // válido (nem null), então o update falhava em silêncio pro usuário
    // (o toast de erro existe, mas passava despercebido).
    if (patch.parceiro_instalador_id === '') patch.parceiro_instalador_id = null;
    await window.__DOSSIER.atualizarEquipamento(id, patch);
    // Empresa conciliada com este equipamento — provoca a busca de pagamentos no Omie (04/09).
    if (patch.parceiro_instalador_id) window.OmiePagamentosStore?.dispararSyncSilencioso(patch.parceiro_instalador_id);
    carregar();
  };

  const excluir = async (id) => {
    if (!window.confirm('Excluir este equipamento da obra?')) return;
    try { await window.__DOSSIER.excluirEquipamento(id); carregar(); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  if (equipamentos === null) return <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  return (
    <div>
      <p className="small muted" style={{ marginTop: 0 }}>
        Um equipamento por linha — nº de série, ART, alvarás e prazos ficam aqui, cada um com seu próprio acompanhamento.
      </p>
      {equipamentos.length === 0 && (
        <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--fg3)', fontSize: 13, border: '1px dashed var(--border)', borderRadius: 6, marginBottom: 12 }}>
          Nenhum equipamento cadastrado nesta obra ainda.
        </div>
      )}
      {equipamentos.map((eq) => (
        <EquipamentoCard key={eq.id} equip={eq} parceiros={parceiros} onSalvar={salvar} onExcluir={excluir}/>
      ))}
      <Button variant="outline" size="sm" icon="plus" onClick={adicionar}>+ Adicionar equipamento</Button>

      {equipamentosCliente === null ? null : equipamentosCliente.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <div className="up-eyebrow muted" style={{ marginBottom: 8 }}>
            Outros equipamentos de {dossier.client_name} ({equipamentosCliente.length}) — conciliados e ainda por conciliar
          </div>
          {equipamentosCliente.map((eq) => (
            <div key={eq.id} className="row sb" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 10, marginBottom: 6 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{eq.numero_serie || eq.tipo || eq.id}</div>
                <div style={{ fontSize: 11, color: 'var(--fg3)' }}>{eq.dossier_building_name}</div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                {eq.parceiros_instaladores?.nome
                  ? <span style={{ fontSize: 11, color: 'var(--vp-success)', fontWeight: 600 }}>✓ {eq.parceiros_instaladores.nome}</span>
                  : <span style={{ fontSize: 11, color: 'var(--vp-warning-ink)', fontWeight: 600 }}>○ sem instalador ainda</span>}
                <Button variant="ghost" size="sm" icon="chevRight" onClick={() => abrirDossier(eq.dossier_id)}>Abrir</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* Cadastro de empresas que passaram pela obra — N pra N, sem exigir
   equipamento (pedido do usuário: "essa tela é o cadastro das empresas
   no cliente apenas isso... os equipamentos são vinculados na aba
   Equipamentos"). Tabela própria (dossier_obra_instaladores), separada
   de equipamentos_obra.parceiro_instalador_id. */
function EmpresasDaObraRoster({ dossierId, parceiros }) {
  const [roster, setRoster] = React.useState(null);
  const [adicionando, setAdicionando] = React.useState(false);
  const [empresaEscolhida, setEmpresaEscolhida] = React.useState('');
  const [salvando, setSalvando] = React.useState(false);

  const carregar = React.useCallback(() => {
    window.__DOSSIER.listarInstaladoresRoster(dossierId).then(setRoster).catch(() => setRoster([]));
  }, [dossierId]);
  React.useEffect(() => { carregar(); }, [carregar]);

  const adicionar = async () => {
    if (!empresaEscolhida) return;
    setSalvando(true);
    try {
      await window.__DOSSIER.vincularInstaladorRoster(dossierId, empresaEscolhida);
      setEmpresaEscolhida(''); setAdicionando(false); carregar();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSalvando(false); }
  };
  const remover = async (id) => {
    try { await window.__DOSSIER.removerInstaladorRoster(id); carregar(); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  if (roster === null) return <div style={{ fontSize: 12, color: 'var(--fg3)', marginBottom: 12 }}>Carregando…</div>;

  const jaVinculadas = new Set(roster.map((r) => r.parceiro_instalador_id));

  return (
    <div style={{ marginBottom: 16 }}>
      <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>Empresas vinculadas à obra</div>
      {roster.length === 0 && <div style={{ fontSize: 12, color: 'var(--fg3)' }}>Nenhuma empresa vinculada ainda.</div>}
      {roster.map((r) => (
        <div key={r.id} className="row sb" style={{ fontSize: 13, marginBottom: 4, alignItems: 'center' }}>
          <div>🏢 <b>{r.parceiros_instaladores?.nome || r.parceiro_instalador_id}</b></div>
          <Button variant="ghost" size="sm" icon="trash" title="Remover" aria-label="Remover" onClick={() => remover(r.id)} />
        </div>
      ))}

      {!adicionando ? (
        <Button variant="ghost" size="sm" icon="plus" onClick={() => setAdicionando(true)} style={{ marginTop: 6 }}>+ Vincular empresa</Button>
      ) : (
        <div style={{ marginTop: 8, padding: 10, border: '1px solid var(--border)', borderRadius: 6, display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 220 }}>
            <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4, fontSize: 10 }}>Empresa</label>
            <select className="input" value={empresaEscolhida} onChange={(e) => setEmpresaEscolhida(e.target.value)}>
              <option value="">— selecione —</option>
              {parceiros.filter((p) => !jaVinculadas.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </div>
          <Button variant="primary" size="sm" onClick={adicionar} disabled={salvando || !empresaEscolhida}>{salvando ? 'Salvando…' : 'Vincular'}</Button>
          <Button variant="ghost" size="sm" onClick={() => setAdicionando(false)}>Cancelar</Button>
        </div>
      )}
      <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 6 }}>Aqui é só o cadastro de quem passou pela obra. Pra dizer qual empresa montou qual equipamento, use a aba Equipamentos.</div>
    </div>
  );
}

/* Agrupamento por equipamento — informativo, mostra quem monta cada
   equipamento (aba Equipamentos é quem edita isso). */
function InstaladorasDaObraPanel({ equipamentos }) {
  const grupos = {};
  let semInstalador = 0;
  equipamentos.forEach((eq) => {
    const emp = eq.parceiros_instaladores;
    if (!emp?.id) { semInstalador += 1; return; }
    if (!grupos[emp.id]) grupos[emp.id] = { nome: emp.nome, equipamentos: [] };
    grupos[emp.id].equipamentos.push(eq.tipo || eq.descricao || eq.id);
  });
  const lista = Object.entries(grupos);

  if (equipamentos.length === 0) {
    return <div style={{ fontSize: 12, color: 'var(--fg3)', marginBottom: 12 }}>Nenhum equipamento cadastrado ainda — cadastre na aba Equipamentos pra ver quem monta cada um.</div>;
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>Quem monta cada equipamento</div>
      {lista.length === 0 && <div style={{ fontSize: 12, color: 'var(--fg3)' }}>Nenhum equipamento tem instalador vinculado ainda.</div>}
      {lista.map(([empId, g]) => (
        <div key={empId} style={{ fontSize: 13, marginBottom: 4 }}>
          🏢 <b>{g.nome}</b> — {g.equipamentos.length} equipamento{g.equipamentos.length !== 1 ? 's' : ''}
        </div>
      ))}
      {semInstalador > 0 && <div style={{ fontSize: 12, color: 'var(--vp-warning-ink)', marginTop: 4 }}>⚠ {semInstalador} equipamento{semInstalador !== 1 ? 's' : ''} sem instalador vinculado.</div>}
    </div>
  );
}

function TabInstalacao({ dossier, reload }) {
  const [checklist, setChecklist] = React.useState(null);
  const [parceiros, setParceiros] = React.useState([]);
  const [equipamentos, setEquipamentos] = React.useState([]);
  const [busy, setBusy] = React.useState(false);
  const [recebidoPor, setRecebidoPor] = React.useState('');
  const [qtdPessoas, setQtdPessoas] = React.useState('');
  const [valorAndaimeMunck, setValorAndaimeMunck] = React.useState('');

  const carregar = React.useCallback(async () => {
    try {
      const ck = await window.InstalacaoObraStore.obterChecklistObraPronta(dossier.id);
      setChecklist(ck);
      setRecebidoPor(ck.dossier.equipamento_recebido_por || '');
      setQtdPessoas(ck.dossier.equipamento_qtd_pessoas_recebimento != null ? String(ck.dossier.equipamento_qtd_pessoas_recebimento) : '');
    } catch (e) { window.toast?.('Erro ao carregar checklist: ' + e.message, 'error'); }
    try {
      const eqs = await window.__DOSSIER.listarEquipamentos(dossier.id);
      setEquipamentos(eqs);
    } catch (e) { setEquipamentos([]); }
    if (window.RHHomologacao) {
      window.RHHomologacao.listarMontadores().then(setParceiros).catch(() => setParceiros([]));
    }
  }, [dossier.id]);
  React.useEffect(() => { carregar(); }, [carregar]);

  const acao = async (fn) => {
    setBusy(true);
    try { await fn(); await carregar(); await (reload && reload()); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setBusy(false); }
  };

  if (!checklist) return <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const store = window.InstalacaoObraStore;

  return (
    <div>
      <div style={{
        background: checklist.pronta ? 'var(--vp-success-tint)' : 'var(--vp-warning-tint)',
        border: `1px solid ${checklist.pronta ? 'var(--vp-success)' : 'var(--vp-warning)'}`,
        borderRadius: 6, padding: '12px 16px', marginBottom: 16, fontSize: 13, fontWeight: 700,
        color: checklist.pronta ? 'var(--vp-success-ink)' : 'var(--vp-warning-ink)',
      }}>
        {checklist.pronta ? '✓ Obra pronta para instalação' : '○ Obra ainda não está pronta para instalação'}
      </div>

      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8, fontWeight: 600 }}>Checklist de obra pronta</div>
        {checklist.itens.map((item) => (
          <div key={item.chave} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', border: '1px solid var(--border)', borderRadius: 6, padding: 12, marginBottom: 8 }}>
            <div style={{ fontSize: 18, color: item.ok ? 'var(--vp-success)' : 'var(--vp-warning-ink)', fontWeight: 700, width: 20, textAlign: 'center' }}>{item.ok ? '✓' : '○'}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</div>
              <div style={{ fontSize: 12, color: 'var(--fg3)', marginTop: 2 }}>{item.detalhe}</div>
            </div>
          </div>
        ))}

        {!checklist.dossier.equipamento_entregue && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'flex-end' }}>
            <div>
              <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Recebido por (nome dos responsáveis)</label>
              <input className="input" style={{ width: 240 }} value={recebidoPor} onChange={(e) => setRecebidoPor(e.target.value)} placeholder="ex.: João Silva, Maria Souza"/>
            </div>
            <div>
              <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Qtd. de pessoas na recepção</label>
              <input className="input" type="number" min="0" style={{ width: 140 }} value={qtdPessoas} onChange={(e) => setQtdPessoas(e.target.value)} placeholder="mín. 2"/>
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => acao(() => store.marcarEquipamentoEntregue(dossier.id, !checklist.dossier.equipamento_entregue, { recebidoPor, qtdPessoas }))}>
            {checklist.dossier.equipamento_entregue ? 'Desmarcar equipamento entregue' : 'Marcar equipamento entregue'}
          </Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => acao(() => store.marcarAndaimeMunck(dossier.id, { necessario: !checklist.dossier.andaime_munck_necessario }))}>
            {checklist.dossier.andaime_munck_necessario ? 'Andaime/munck: não aplicável' : 'Andaime/munck necessário'}
          </Button>
          {checklist.dossier.andaime_munck_necessario && !checklist.dossier.andaime_munck_providenciado && (
            <>
              <input className="input" type="number" min="0" step="0.01" style={{ width: 140 }}
                value={valorAndaimeMunck} onChange={(e) => setValorAndaimeMunck(e.target.value)}
                placeholder="Valor (R$)" title="Valor da locação — se ficar em branco, entra sem custo registrado"/>
              <Button variant="outline" size="sm" disabled={busy}
                onClick={() => acao(() => store.marcarAndaimeMunck(dossier.id, { providenciado: true, valor: valorAndaimeMunck }))}>
                Marcar andaime/munck providenciado
              </Button>
            </>
          )}
          {checklist.dossier.andaime_munck_necessario && checklist.dossier.andaime_munck_providenciado && (
            <Button variant="outline" size="sm" disabled={busy} onClick={() => acao(() => store.marcarAndaimeMunck(dossier.id, { providenciado: false }))}>
              Desmarcar providenciado {checklist.dossier.andaime_munck_valor != null ? `(R$ ${Number(checklist.dossier.andaime_munck_valor).toLocaleString('pt-BR')})` : '(sem valor informado)'}
            </Button>
          )}
        </div>

        <div style={{ marginTop: 12 }}>
          <EmpresasDaObraRoster dossierId={dossier.id} parceiros={parceiros} />
          <InstaladorasDaObraPanel equipamentos={equipamentos} />
          <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Parceiro instalador (vínculo principal da obra)</label>
          <select className="input" style={{ maxWidth: 360 }} disabled={busy} value={dossier.parceiro_instalador_id || ''}
            onChange={(e) => acao(() => store.vincularParceiroInstalador(dossier.id, e.target.value || null))}>
            <option value="">— nenhum vinculado —</option>
            {parceiros.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 4 }}>
            Pra vincular uma empresa diferente num equipamento específico (obra com mais de uma instaladora), use a aba Equipamentos.
          </div>
        </div>
      </div>

      <div>
        <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 8, fontWeight: 600 }}>Vistorias</div>
        <VistoriasObras obraId={dossier.id} obra={{ nome: dossier.building_name }} embedded onChanged={carregar}/>
      </div>
    </div>
  );
}

/* Cronograma de Instalação (15/08) — checklist de execução, "camaleão"
   por tipo de equipamento (pedido do usuário: template muda conforme
   elevador/escada/esteira). Ordem de conclusão livre — corte civil e
   elétrica podem rodar em paralelo na obra real, a semana é só
   agrupamento visual. */
function TabCronogramaInstalacao({ dossier }) {
  const store = window.InstalacaoChecklistStore;
  const [itens, setItens] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [linkPublico, setLinkPublico] = React.useState(null);
  const [linkInterno, setLinkInterno] = React.useState(null);
  const [showAddTemplate, setShowAddTemplate] = React.useState(false);

  const carregar = React.useCallback(() => {
    store.listarPorDossier(dossier.id).then(setItens).catch(() => setItens([]));
  }, [dossier.id]);
  React.useEffect(() => { carregar(); }, [carregar]);

  const criar = async () => {
    setBusy(true);
    try {
      await store.criarChecklistDossier(dossier.id, dossier.equip_type);
      window.toast?.('Cronograma criado.', 'success');
      carregar();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setBusy(false); }
  };

  const marcar = async (item, novoStatus) => {
    setBusy(true);
    try { await store.marcarItem(item.id, { status: novoStatus }); carregar(); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setBusy(false); }
  };

  const gerarLink = async () => {
    try {
      const url = await store.gerarLinkPublico(dossier.id);
      setLinkPublico(url);
      try { await navigator.clipboard.writeText(url); window.toast?.('Link copiado — já é público, qualquer um com o link vê o status.', 'success'); }
      catch (e) { window.toast?.('Link gerado (copie manualmente abaixo).', 'success'); }
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  const gerarLinkI = async () => {
    try {
      const url = await store.gerarLinkInterno(dossier.id);
      setLinkInterno(url);
      try { await navigator.clipboard.writeText(url); window.toast?.('Link interno copiado — permite anotar em reunião.', 'success'); }
      catch (e) { window.toast?.('Link gerado (copie manualmente abaixo).', 'success'); }
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  if (itens === null) return <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  if (itens.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '48px 20px' }}>
        <p style={{ fontSize: 13, color: 'var(--fg3)', marginBottom: 16 }}>
          Nenhum cronograma de instalação criado ainda pra esta obra ({store.normalizarTipoEquipamento(dossier.equip_type)}).
        </p>
        <Button variant="primary" onClick={criar} disabled={busy}>{busy ? 'Criando…' : 'Criar Cronograma de Instalação'}</Button>
      </div>
    );
  }

  const total = itens.length;
  const concluidos = itens.filter((i) => i.status === 'concluido').length;
  const pct = Math.round((concluidos / total) * 100);
  const semanas = [...new Set(itens.map((i) => i.semana))].sort((a, b) => a - b);

  return (
    <div>
      <div style={{ background: 'var(--vp-gray-900)', color: 'var(--bg)', borderRadius: 8, padding: '16px 20px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--vp-gray-300)' }}>Progresso</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{concluidos} / {total} · {pct}%</div>
        </div>
        <div className="row gap-2">
          <Button variant="outline" size="sm" onClick={gerarLink}>🔗 Link público (Cliente)</Button>
          <Button variant="outline" size="sm" onClick={gerarLinkI}>🔒 Link interno (VerticalParts)</Button>
          <Button variant="ghost" size="sm" onClick={() => setShowAddTemplate((v) => !v)}>+ Adicionar item ao template</Button>
        </div>
      </div>

      {linkPublico && (
        <div style={{ background: 'var(--vp-info-tint)', border: '1px solid var(--vp-info)', borderRadius: 6, padding: 10, marginBottom: 8, fontSize: 12, wordBreak: 'break-all' }}>
          Link público — Cliente (copiado): <a href={linkPublico} target="_blank" rel="noopener noreferrer">{linkPublico}</a>
        </div>
      )}
      {linkInterno && (
        <div style={{ background: 'var(--vp-warning-tint)', border: '1px solid var(--vp-warning-ink)', borderRadius: 6, padding: 10, marginBottom: 16, fontSize: 12, wordBreak: 'break-all' }}>
          Link interno — VerticalParts, permite anotar (copiado): <a href={linkInterno} target="_blank" rel="noopener noreferrer">{linkInterno}</a>
        </div>
      )}

      {showAddTemplate && (
        <FormAdicionarItemTemplate onSaved={() => setShowAddTemplate(false)} equipTypePadrao={store.normalizarTipoEquipamento(dossier.equip_type)}/>
      )}

      {semanas.map((sem) => (
        <div key={sem} style={{ marginBottom: 20 }}>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 11, textTransform: 'uppercase', color: store.semanaCor(sem), fontWeight: 700 }}>Semana {sem}</div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{store.semanaTitulo(sem)}</div>
          </div>
          {itens.filter((i) => i.semana === sem).map((item) => (
            <div key={item.id} style={{
              border: '1px solid ' + (item.status === 'concluido' ? 'var(--vp-success)' : item.status === 'nao_aplicavel' ? 'var(--border-strong)' : 'var(--border)'),
              background: item.status === 'concluido' ? 'var(--vp-success-tint)' : item.status === 'nao_aplicavel' ? 'var(--vp-gray-50)' : 'var(--bg)',
              borderRadius: 6, padding: 12, marginBottom: 8, opacity: item.status === 'nao_aplicavel' ? 0.6 : 1,
            }}>
              <div className="row sb" style={{ alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{item.etapa}</div>
                  {item.servicos && item.servicos.length > 0 && (
                    <ul style={{ margin: '6px 0', paddingLeft: 18, fontSize: 12, color: 'var(--fg2)' }}>
                      {item.servicos.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  )}
                  {item.resultado_esperado && (
                    <div style={{ fontSize: 12, color: 'var(--vp-success-ink)', marginTop: 4 }}>✓ {item.resultado_esperado}</div>
                  )}
                  {item.status === 'concluido' && (
                    <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 6 }}>
                      Concluído por {item.concluido_por || '—'} em {item.concluido_em ? new Date(item.concluido_em).toLocaleString('pt-BR') : '—'}
                    </div>
                  )}
                </div>
                <div className="row gap-1" style={{ flexShrink: 0 }}>
                  {item.status !== 'concluido' && (
                    <Button variant="primary" size="sm" disabled={busy} onClick={() => marcar(item, 'concluido')}>✓ Concluir</Button>
                  )}
                  {item.status === 'concluido' && (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => marcar(item, 'pendente')}>Desmarcar</Button>
                  )}
                  {item.status === 'pendente' && (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => marcar(item, 'nao_aplicavel')}>N/A</Button>
                  )}
                  {item.status === 'nao_aplicavel' && (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => marcar(item, 'pendente')}>Reativar</Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* "Camaleão": qualquer usuário pode adicionar item de template pra
   elevador, escada ou esteira — mesmo espírito da biblioteca
   compartilhada de categorias/campos da Ficha Técnica. Item entra no
   template geral, não neste dossiê (esta obra já tem seu snapshot). */
function FormAdicionarItemTemplate({ onSaved, equipTypePadrao }) {
  const [tipo, setTipo] = React.useState(equipTypePadrao || 'elevador');
  const [semana, setSemana] = React.useState(1);
  const [etapa, setEtapa] = React.useState('');
  const [servicos, setServicos] = React.useState('');
  const [resultado, setResultado] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const salvar = async () => {
    if (!etapa.trim()) return window.toast?.('Informe o nome da etapa.', 'warning');
    setSaving(true);
    try {
      await window.InstalacaoChecklistStore.adicionarItemTemplate({
        tipoEquipamento: tipo, semana, etapa,
        servicos: servicos.split('\n').map((s) => s.trim()).filter(Boolean),
        resultadoEsperado: resultado,
      });
      window.toast?.('Item adicionado ao template — vale só pra próximos cronogramas criados.', 'success');
      setEtapa(''); setServicos(''); setResultado('');
      onSaved();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ border: '1px dashed var(--fg3)', borderRadius: 6, padding: 14, marginBottom: 18, background: 'var(--vp-gray-50)' }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10 }}>Novo item de template (elevador / escada / esteira)</div>
      <div className="grid-3" style={{ gap: 10, marginBottom: 10 }}>
        <div>
          <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Tipo de equipamento</label>
          <select className="input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="elevador">Elevador</option>
            <option value="escada">Escada rolante</option>
            <option value="esteira">Esteira rolante</option>
          </select>
        </div>
        <div>
          <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Semana</label>
          <input className="input" type="number" min="1" value={semana} onChange={(e) => setSemana(e.target.value)}/>
        </div>
        <div>
          <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Etapa</label>
          <input className="input" value={etapa} onChange={(e) => setEtapa(e.target.value)} placeholder="ex.: Instalação dos degraus"/>
        </div>
      </div>
      <div style={{ marginBottom: 10 }}>
        <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Serviços (um por linha)</label>
        <textarea className="input" rows={3} value={servicos} onChange={(e) => setServicos(e.target.value)}
          placeholder={'Fixação da estrutura\nAlinhamento e nivelamento'}/>
      </div>
      <div style={{ marginBottom: 10 }}>
        <label className="up-eyebrow muted" style={{ display: 'block', marginBottom: 4 }}>Resultado esperado</label>
        <input className="input" value={resultado} onChange={(e) => setResultado(e.target.value)}/>
      </div>
      <Button variant="primary" size="sm" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Adicionar ao template'}</Button>
    </div>
  );
}

/* Diário de Obra (Acompanhamento de Obra) — visão interna. Diferente do
   Cronograma de Instalação acima: aqui quem preenche é o Montador, por
   um link FIXO gerado uma vez (mandado no contrato); cada envio dele
   vira uma linha datada em "lançamentos" (a linha do tempo real da
   obra). O operador só pode DESFLEGAR (nunca flegar) — gated pela
   alçada instalacao.editar_status_obra. */
function TabAcompanhamentoObra({ dossier }) {
  const store = window.AcompanhamentoObraStore;
  const [estado, setEstado] = React.useState(null);
  const [link, setLink] = React.useState(null);
  const [podeEditar, setPodeEditar] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [selecionados, setSelecionados] = React.useState({});
  const [fotos, setFotos] = React.useState({});
  const [observacoes, setObservacoes] = React.useState({});
  const [datas, setDatas] = React.useState({});
  const [podeMontar, setPodeMontar] = React.useState(false);
  const [modelos, setModelos] = React.useState([]);
  const [mudarAplica, setMudarAplica] = React.useState(null); // linha em confirmação de "Aplica / Não se aplica"

  React.useEffect(() => {
    window.ChecklistObraStore?.podeMontar().then((pode) => {
      setPodeMontar(pode);
      if (!pode) return;
      window.ChecklistObraStore.listarModelos().then(setModelos).catch((e) => window.toast?.('Erro ao carregar os modelos de checklist: ' + e.message, 'error'));
    });
  }, [dossier.id]);

  const carregar = React.useCallback(() => {
    Promise.all([store.obterEstadoDossier(dossier.id), store.obterLink(dossier.id)])
      .then(([e, l]) => { setEstado(e); setLink(l); })
      .catch(() => setEstado({ status: [], lancamentos: [] }));
  }, [dossier.id]);
  React.useEffect(() => { carregar(); }, [carregar]);
  React.useEffect(() => {
    window.PropostaStore?.temCapacidade('instalacao', 'editar_status_obra').then(setPodeEditar).catch(() => setPodeEditar(false));
  }, []);

  const gerarLink = async () => {
    setBusy(true);
    try {
      /* Quem monta checklist marca as tarefas antes do 1º link; o link nunca nasce por cima de uma lista já definida. */
      const temLista = (estado?.status || []).length > 0;
      if (!link && !temLista && podeMontar) { window.toast?.('Marque as tarefas da obra e confirme o checklist antes de gerar o link.', 'warning'); return; }
      const l = await store.criarOuObterLink(dossier.id, window.__VP_USER?.email, dossier.equip_type || 'elevador', { semListaPadrao: temLista });
      const url = window.location.origin + '/diario-obra/' + l.token;
      const numsEquip = (estado?.equipamentos || []).map((e) => e.numero_serie).filter(Boolean).join(' + ');
      setLink(l);
      try {
        await navigator.clipboard.writeText(url);
        window.toast?.('Link copiado' + (numsEquip ? ` — Equipamento ${numsEquip}` : '') + ' — envie pro Montador (WhatsApp/contrato).', 'success');
      } catch (e) { window.toast?.('Link gerado (copie manualmente abaixo).', 'success'); }
      carregar();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setBusy(false); }
  };

  const desflegar = async (itemId) => {
    if (!window.confirm('Desflegar esta atividade? O link do Montador vai refletir isso na hora.')) return;
    setBusy(true);
    try {
      await store.desflegarItem(dossier.id, itemId, window.__VP_USER?.email);
      window.toast?.('Atividade desflegada.', 'success');
      carregar();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setBusy(false); }
  };

  const corrigirConclusao = async (itemId, data) => {
    if (!data) return;
    if (!window.confirm('Corrigir o dia em que esta etapa foi concluída para ' + data.split('-').reverse().join('/') + '? A data de envio não muda.')) return;
    setBusy(true);
    try {
      await store.corrigirConcluidoEm(dossier.id, itemId, data, window.__VP_USER?.email);
      window.toast?.('Data de conclusão corrigida.', 'success');
      carregar();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setBusy(false); }
  };

  const toggleSelecionar = (itemId) => {
    setSelecionados((p) => { const n = { ...p }; if (n[itemId]) delete n[itemId]; else n[itemId] = true; return n; });
  };

  const onFotos = (itemId, fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const previews = files.map((f) => ({ file: f, preview: URL.createObjectURL(f) }));
    setFotos((p) => ({ ...p, [itemId]: [...(p[itemId] || []), ...previews] }));
  };

  const onObservacao = (itemId, texto) => {
    setObservacoes((p) => ({ ...p, [itemId]: texto }));
  };

  /* Pedido do usuário 04/09: operador com a alçada também pode flegar
     (não só desflegar) — pro caso do Montador esquecer de enviar algo
     que já foi feito em campo. Mesma exigência de foto por item; a
     origem fica registrada (acompanhamento_obra_status.flegado_por). */
  const flegarSelecionados = async () => {
    const ids = Object.keys(selecionados);
    if (!ids.length) return;
    const semFoto = ids.find((id) => !(fotos[id] || []).length);
    if (semFoto) return window.toast?.('Toda atividade marcada precisa de ao menos 1 foto.', 'warning');
    setBusy(true);
    try {
      const itensHoje = [];
      for (const itemId of ids) {
        const urls = [];
        for (const f of fotos[itemId]) urls.push(await store.uploadFoto(dossier.id, itemId, f.file));
        itensHoje.push({ item_id: itemId, fotos: urls, concluido_em: datas[itemId] || store.hojeSP(), observacao: (observacoes[itemId] || '').trim() || null });
      }
      await store.flegarItensOperador(dossier.id, itensHoje, window.__VP_USER?.email);
      window.toast?.('Atividade(s) flegada(s).', 'success');
      setSelecionados({}); setFotos({}); setObservacoes({}); setDatas({});
      carregar();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setBusy(false); }
  };

  if (estado === null) return <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const linkUrl = link ? window.location.origin + '/diario-obra/' + link.token : null;
  const resumo = store.resumoProgresso(estado.status);
  const statusOrdenado = [...estado.status].sort((a, b) => (a.acompanhamento_obra_itens?.ordem || 0) - (b.acompanhamento_obra_itens?.ordem || 0));
  const qtdSelecionados = Object.keys(selecionados).length;
  const aplicaveis = statusOrdenado.filter((s) => s.aplica !== false);
  const iniciada = estado.status.some((s) => s.flegado) || estado.lancamentos.length > 0;
  const calc = window.ChecklistObraCalc;
  const grupos = calc.agruparPorEquipamento(statusOrdenado, estado.equipamentos);
  const nomeDaTarefa = (itemId) => {
    const g = grupos.find((x) => x.linhas.some((s) => s.item_id === itemId));
    const texto = g?.linhas.find((s) => s.item_id === itemId)?.acompanhamento_obra_itens?.texto || itemId;
    return g?.id ? `${g.rotulo}: ${texto}` : texto;
  };

  return (
    <div>
      {(estado.equipamentos || []).length > 0 && !grupos.some((g) => g.id) && (
        <div style={{ marginBottom: 12, display: 'inline-block', background: 'var(--vp-success-tint)', color: 'var(--vp-success-ink)', fontWeight: 800, fontSize: 13, padding: '5px 12px', borderRadius: 6 }}>
          Nº do Equipamento: {estado.equipamentos.map((e) => e.numero_serie || '—').join(' + ')}
        </div>
      )}
      <div style={{ background: 'var(--vp-gray-900)', color: 'var(--bg)', borderRadius: 8, padding: '16px 20px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--vp-gray-300)' }}>Progresso ponderado</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{resumo.pct}%</div>
          <div style={{ fontSize: 11, color: 'var(--vp-gray-300)', marginTop: 2 }}>
            {resumo.marcos.map((m) => `${m.label}${m.completo ? ' ✓' : ''}`).join(' · ')}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={gerarLink} disabled={busy}>
          {link ? '🔗 Copiar link do Montador' : '🔗 Gerar link do Diário de Obra'}
        </Button>
      </div>

      {linkUrl && (
        <div style={{ background: 'var(--vp-info-tint)', border: '1px solid var(--vp-info)', borderRadius: 6, padding: 10, marginBottom: 18, fontSize: 12, wordBreak: 'break-all' }}>
          Link fixo do Montador (mande junto com o contrato): <a href={linkUrl} target="_blank" rel="noopener noreferrer">{linkUrl}</a>
        </div>
      )}

      {podeMontar && (
        <window.ChecklistObraFerramentas dossierId={dossier.id} temLista={statusOrdenado.length > 0} iniciada={iniciada}
          modelos={modelos} grupos={grupos} semLista={calc.semChecklist(statusOrdenado, estado.equipamentos)}
          qtdElevadores={(estado.equipamentos || []).length} onMudou={carregar} />
      )}
      {mudarAplica && (
        <window.ChecklistAplicaModal dossierId={dossier.id} linha={mudarAplica} statusRows={estado.status} iniciada={iniciada} variosElevadores={grupos.length > 1}
          onClose={() => setMudarAplica(null)} onMudou={carregar} />
      )}

      {!link && (
        <div style={{ textAlign: 'center', padding: '32px 20px', color: 'var(--fg3)', fontSize: 13 }}>
          Ainda não foi gerado o link do Diário de Obra pra esta obra.
        </div>
      )}
      {link && statusOrdenado.length === 0 && (
        <div role="alert" style={{ textAlign: 'center', padding: '16px', color: 'var(--vp-warning-ink)', fontSize: 13 }}>
          Este link está sem tarefas. {podeMontar ? 'Escolha um modelo acima, marque as tarefas e confirme.' : 'Peça a quem monta checklists para definir as tarefas.'}
        </div>
      )}

      {(link || statusOrdenado.length > 0) && (
        <>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Checklist ({aplicaveis.filter((s) => s.flegado).length}/{aplicaveis.length})</div>
          {podeEditar && (
            <div style={{ fontSize: 12, color: 'var(--fg3)', marginBottom: 10 }}>
              Você tem alçada pra flegar atividades direto por aqui (ex.: o Montador esqueceu de enviar) — marque, anexe a foto e envie.
            </div>
          )}
          <div style={{ marginBottom: 24 }}>
            <window.ChecklistGrupos grupos={grupos} renderLinha={(s) => {
              const item = s.acompanhamento_obra_itens || {};
              const selecionado = !!selecionados[item.id];
              const fotosItem = fotos[item.id] || [];
              const naoSeAplica = s.aplica === false;
              return (
                <div key={s.id} style={{
                  border: '1px solid ' + (s.flegado ? 'var(--vp-success)' : selecionado ? 'var(--vp-info)' : 'var(--border)'),
                  background: s.flegado ? 'var(--vp-success-tint)' : selecionado ? 'var(--vp-info-tint)' : 'var(--bg)',
                  borderRadius: 6, padding: 10, marginBottom: 6, opacity: naoSeAplica ? 0.6 : 1,
                }}>
                  <div className="row sb" style={{ alignItems: 'flex-start' }}>
                    <div style={{ flex: 1, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      {!s.flegado && !naoSeAplica && podeEditar && (
                        <input type="checkbox" checked={selecionado} disabled={busy}
                          onChange={() => toggleSelecionar(item.id)} style={{ marginTop: 3, width: 16, height: 16 }} />
                      )}
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{naoSeAplica ? '⊘' : s.flegado ? '✅' : '⬜'} {item.texto} <span style={{ fontWeight: 400, color: 'var(--fg3)' }}>({item.dossier_id ? 'peso ' + item.peso : item.peso + '%'})</span></div>
                        {naoSeAplica && (
                          <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 4 }}>
                            Não se aplica{s.na_motivo ? ' — ' + s.na_motivo : ''}{s.na_por ? ` · por ${s.na_por}` : ''}
                          </div>
                        )}
                        {s.flegado && (
                          <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 4 }}>
                            Flegado em {s.flegado_em ? new Date(s.flegado_em).toLocaleString('pt-BR') : '—'}
                            {s.flegado_por ? ` · por ${s.flegado_por}` : ' · pelo Montador'}
                          </div>
                        )}
                        {s.flegado && (
                          <div style={{ fontSize: 11, color: 'var(--fg2)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>Concluído em:</span>
                            {podeEditar ? (
                              <input type="date" value={s.concluido_em || ''} disabled={busy} max={s.flegado_em ? store.diaSP(s.flegado_em) : store.hojeSP()}
                                onChange={(e) => corrigirConclusao(item.id, e.target.value)}
                                title="Dia real em que a etapa foi concluída em campo. A data de envio não muda." style={{ fontSize: 12, padding: '2px 4px' }} />
                            ) : (
                              <b>{s.concluido_em ? s.concluido_em.split('-').reverse().join('/') : 'não informado (vale a data de envio)'}</b>
                            )}
                            {podeEditar && !s.concluido_em && <span style={{ color: 'var(--fg3)' }}>não informado — vale a data de envio</span>}
                          </div>
                        )}
                        {s.desflegado_em && !s.flegado && (
                          <div style={{ fontSize: 11, color: 'var(--vp-warning-ink)', marginTop: 4 }}>
                            Desflegado por {s.desflegado_por || '—'} em {new Date(s.desflegado_em).toLocaleString('pt-BR')}
                          </div>
                        )}
                        {s.fotos && s.fotos.length > 0 && (
                          <div className="row gap-1" style={{ marginTop: 6, flexWrap: 'wrap' }}>
                            {s.fotos.map((url, i) => (
                              <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                                <img src={url} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--border)' }} />
                              </a>
                            ))}
                          </div>
                        )}
                        {s.flegado && s.observacao && (
                          <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 6 }}>📝 {s.observacao}</div>
                        )}
                        {!s.flegado && !naoSeAplica && selecionado && (
                          <div style={{ marginTop: 8 }}>
                            <label style={{ display: 'block', fontSize: 11, color: 'var(--fg2)', marginBottom: 6 }}>
                              Dia em que concluiu{' '}
                              <input type="date" value={datas[item.id] || store.hojeSP()} max={store.hojeSP()} disabled={busy}
                                onChange={(e) => setDatas((p) => ({ ...p, [item.id]: e.target.value }))} style={{ fontSize: 12, padding: '2px 4px' }} />
                            </label>
                            <label style={{ fontSize: 11, color: 'var(--vp-info)', border: '1px solid var(--vp-info)', borderRadius: 6, padding: '4px 8px', display: 'inline-block', cursor: 'pointer' }}>
                              📷 {fotosItem.length > 0 ? `${fotosItem.length} foto(s) anexada(s)` : 'Anexar foto (obrigatório)'}
                              <input type="file" accept="image/*" multiple hidden disabled={busy}
                                onChange={(e) => onFotos(item.id, e.target.files)} />
                            </label>
                            {fotosItem.length > 0 && (
                              <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                                {fotosItem.map((f, i) => <img key={i} src={f.preview} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 4 }} />)}
                              </div>
                            )}
                            <textarea
                              value={observacoes[item.id] || ''}
                              onChange={(e) => onObservacao(item.id, e.target.value)}
                              disabled={busy}
                              placeholder="Observação (opcional) — descreva se teve alguma dificuldade nessa tarefa"
                              rows={2}
                              style={{ marginTop: 8, width: '100%', fontSize: 12, padding: 6, border: '1px solid var(--border)', borderRadius: 6, resize: 'vertical', boxSizing: 'border-box' }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                    {s.flegado && podeEditar && (
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => desflegar(item.id)}>Desflegar</Button>
                    )}
                    {!s.flegado && podeMontar && (
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => setMudarAplica(s)}>{naoSeAplica ? 'Voltar a aplicar' : 'Não se aplica'}</Button>
                    )}
                  </div>
                </div>
              );
            }} />
          </div>

          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Linha do tempo ({estado.lancamentos.length} envio{estado.lancamentos.length === 1 ? '' : 's'})</div>
          {estado.lancamentos.length === 0 && (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--fg3)', fontSize: 13 }}>Nenhum envio registrado ainda.</div>
          )}
          {estado.lancamentos.map((l) => (
            <div key={l.id} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10, marginBottom: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{new Date(l.data + 'T00:00:00').toLocaleDateString('pt-BR')} <span style={{ fontWeight: 400, color: 'var(--fg3)' }}>· enviado {new Date(l.enviado_em).toLocaleTimeString('pt-BR')}</span></div>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12 }}>
                {(l.itens || []).map((it, i) => (
                  <li key={i}>
                    {nomeDaTarefa(it.item_id)}
                    {it.observacao && <span style={{ color: 'var(--fg2)' }}> — 📝 {it.observacao}</span>}
                  </li>
                ))}
              </ul>
              {l.observacao && <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 4 }}>{l.observacao}</div>}
            </div>
          ))}
        </>
      )}

      {podeEditar && qtdSelecionados > 0 && (
        <div style={{ position: 'sticky', bottom: 0, background: 'var(--bg)', borderTop: '1px solid var(--border)', padding: 12, marginTop: 16 }}>
          <Button variant="primary" onClick={flegarSelecionados} disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Enviando…' : `Flegar selecionado(s) (${qtdSelecionados})`}
          </Button>
        </div>
      )}
    </div>
  );
}

function TabPendencias({ dossier, setModalOpen, reload }) {
  const pendencias = dossier.pendencias || [];
  const ativas = pendencias.filter(p => !p.resolved_at);
  const resolvidas = pendencias.filter(p => p.resolved_at);

  const resolver = async (id) => {
    try {
      await window.__DOSSIER.resolverPendencia(id);
      window.toast('Pendência resolvida', 'success');
      reload?.();
    } catch (e) {
      window.toast('Erro: ' + e.message, 'error');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Button variant="primary" size="small" onClick={() => setModalOpen?.('adionar-pendencia')}>
          + Adicionar Pendência
        </Button>
      </div>
      <div style={{ marginBottom: 32 }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>🟡 Pendências Ativas ({ativas.length})</div>
        {ativas.length > 0 ? (
          ativas.map(p => (
            <div key={p.id} style={{
              background: p.bloqueante ? 'var(--vp-danger-tint)' : 'var(--vp-warning-tint)',
              border: `1px solid ${p.bloqueante ? 'var(--vp-danger)' : 'var(--vp-warning)'}`,
              borderRadius: 6,
              padding: 12,
              marginBottom: 8
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{p.descricao}</div>
                  <div style={{ fontSize: 11, color: 'var(--fg2)' }}>
                    Tipo: <b>{p.tipo}</b> {p.etapa && `· Etapa: ${p.etapa}`}
                  </div>
                </div>
                <Button variant="outline" size="small" onClick={() => resolver(p.id)}>
                  Resolver
                </Button>
              </div>
            </div>
          ))
        ) : (
          <div style={{ color: 'var(--fg3)', textAlign: 'center', padding: 16 }}>Sem pendências ativas</div>
        )}
      </div>

      {resolvidas.length > 0 && (
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>✅ Pendências Resolvidas ({resolvidas.length})</div>
          {resolvidas.map(p => (
            <div key={p.id} style={{
              background: 'var(--vp-success-tint)',
              border: '1px solid var(--vp-success)',
              borderRadius: 6,
              padding: 12,
              marginBottom: 8,
              opacity: 0.7
            }}>
              <div style={{ fontSize: 13, marginBottom: 4 }}>{p.descricao}</div>
              <div style={{ fontSize: 11, color: 'var(--fg2)' }}>
                Resolvido em {new Date(p.resolved_at).toLocaleDateString('pt-BR')} por {p.resolved_by}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TabResponsaveis({ dossier, reload }) {
  const responsaveis = dossier.responsaveis || [];
  const etapas = ['comercial', 'engenharia', 'financeiro', 'juridico', 'rh', 'instalacao'];
  const [editando, setEditando] = React.useState(null);

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {etapas.map(etapa => {
          const resp = responsaveis.find(r => r.etapa === etapa);
          return (
            <div key={etapa} style={{
              background: 'var(--vp-gray-100)',
              border: '1px solid var(--border)',
              borderRadius: 6,
              padding: 16
            }}>
              <div style={{ fontSize: 12, color: 'var(--fg2)', textTransform: 'uppercase', marginBottom: 12 }}>
                {etapa}
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
                {resp?.responsavel || '—'}
              </div>
              {resp?.notes && (
                <div style={{ fontSize: 12, color: 'var(--fg2)', marginBottom: 12 }}>
                  {resp.notes}
                </div>
              )}
              <Button variant="outline" size="small" onClick={() => setEditando(etapa)}>
                {resp ? 'Alterar' : 'Atribuir'}
              </Button>
            </div>
          );
        })}
      </div>
      {editando && (
        <ModalAtribuirResponsavel
          dossierId={dossier.id}
          etapa={editando}
          respAtual={responsaveis.find(r => r.etapa === editando)}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); reload?.(); }}
        />
      )}
    </div>
  );
}

function ModalAtribuirResponsavel({ dossierId, etapa, respAtual, onClose, onSaved }) {
  const [responsavel, setResponsavel] = React.useState(respAtual?.responsavel || '');
  const [notas, setNotas] = React.useState(respAtual?.notes || '');

  const save = async () => {
    if (!responsavel.trim()) return window.toast('Informe o nome do responsável', 'warning');
    try {
      await window.__DOSSIER.atribuirResponsavel(dossierId, etapa, responsavel.trim(), notas.trim());
      window.toast('Responsável atribuído', 'success');
      onSaved?.();
    } catch (e) {
      window.toast('Erro: ' + e.message, 'error');
    }
  };

  return (
    <Modal title={`Atribuir responsável · ${etapa}`} onClose={onClose} width={440}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={save}>Salvar</Button>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label className="up-eyebrow muted">Responsável *</label>
        <input className="input" value={responsavel} onChange={e => setResponsavel(e.target.value)} placeholder="Nome da pessoa"/>
        <label className="up-eyebrow muted">Notas</label>
        <textarea className="input" rows={2} value={notas} onChange={e => setNotas(e.target.value)} placeholder="Opcional"/>
      </div>
    </Modal>
  );
}

function TabHistorico({ dossier }) {
  const historico = dossier.historico || [];

  return (
    <div style={{ maxWidth: 600 }}>
      {historico.length > 0 ? (
        <div style={{ position: 'relative', paddingLeft: 32 }}>
          {historico.map((h, i) => (
            <div key={h.id} style={{
              position: 'relative',
              paddingBottom: 24,
              borderLeft: i === historico.length - 1 ? 'none' : '2px solid var(--border)'
            }}>
              <div style={{
                position: 'absolute',
                left: -38,
                top: 2,
                width: 12,
                height: 12,
                background: 'var(--vp-info)',
                borderRadius: '50%',
                border: '3px solid white'
              }} />
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                {h.status_from} → {h.status_to}
              </div>
              <div style={{ fontSize: 11, color: 'var(--fg2)', marginBottom: 4 }}>
                Por: <b>{h.actor}</b>
              </div>
              <div style={{ fontSize: 11, color: 'var(--fg3)' }}>
                {new Date(h.created_at).toLocaleDateString('pt-BR')} · {new Date(h.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </div>
              {h.notes && (
                <div style={{ fontSize: 12, marginTop: 8, padding: 8, background: 'var(--vp-gray-100)', borderRadius: 4 }}>
                  {h.notes}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ color: 'var(--fg3)', textAlign: 'center', padding: 32 }}>
          Sem histórico de transições
        </div>
      )}
    </div>
  );
}

function ModalAdicionarPendencia({ dossierId, onClose, onSaved }) {
  const [f, setF] = React.useState({
    tipo: 'cliente',
    descricao: '',
    etapa: '',
    bloqueante: false
  });

  const save = async () => {
    if (!f.descricao.trim()) return window.toast('Descrição é obrigatória', 'warning');
    try {
      await window.__DOSSIER.adicionarPendencia(dossierId, f.tipo, f.descricao, f.etapa || null, f.bloqueante);
      window.toast('Pendência adicionada', 'success');
      onSaved?.();
    } catch (e) {
      window.toast('Erro: ' + e.message, 'error');
    }
  };

  return (
    <Modal title="Adicionar Pendência" onClose={onClose} width={500}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={save}>Adicionar</Button>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label className="up-eyebrow muted">Tipo *</label>
        <select className="input" value={f.tipo} onChange={e => setF(p => ({ ...p, tipo: e.target.value }))}>
          <option>cliente</option>
          <option>interno</option>
          <option>externo</option>
        </select>

        <label className="up-eyebrow muted">Descrição *</label>
        <textarea className="input" rows={3} value={f.descricao} onChange={e => setF(p => ({ ...p, descricao: e.target.value }))} placeholder="O que está pendente?" />

        <label className="up-eyebrow muted">Etapa (opcional)</label>
        <select className="input" value={f.etapa} onChange={e => setF(p => ({ ...p, etapa: e.target.value }))}>
          <option value="">Sem etapa específica</option>
          <option value="comercial">Comercial</option>
          <option value="engenharia">Engenharia</option>
          <option value="financeiro">Financeiro</option>
          <option value="juridico">Jurídico</option>
          <option value="rh">RH</option>
          <option value="instalacao">Instalação</option>
        </select>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={f.bloqueante} onChange={e => setF(p => ({ ...p, bloqueante: e.target.checked }))} />
          <span>Esta pendência bloqueia o fluxo?</span>
        </label>
      </div>
    </Modal>
  );
}

function statusBg(status) {
  const bgs = {
    'rascunho': 'var(--vp-gray-100)',
    'aprovado': 'var(--vp-success-tint)',
    'enviado': 'var(--vp-info-tint)',
    'assinado': 'var(--vp-success-tint)',
    'vencido': 'var(--vp-danger-tint)'
  };
  return bgs[status] || 'var(--vp-gray-100)';
}

function statusColor(status) {
  const colors = {
    'rascunho': 'var(--fg3)',
    'aprovado': 'var(--vp-success)',
    'enviado': 'var(--vp-info)',
    'assinado': 'var(--vp-success)',
    'vencido': 'var(--vp-danger)'
  };
  return colors[status] || 'var(--fg2)';
}
