/* ============================================================
   obra-manual.jsx — janela "Nova obra (cadastro manual)" (módulo 9, 9.1.10)
   Cadastra dossiê + equipamentos sem Lead nem Proposta (obras anteriores ao hub).
   Regras em obra-manual-calc.js; gravação em obra-manual-store.js.
   ============================================================ */
const OM_EQ_VAZIO = () => ({ serie: '', descricao: '', codigoOmie: '', proposta: '', instaladorId: '' });

function ObraManualModal({ onClose, onCriada }) {
  const C = window.ObraManualCalc;
  const S = window.ObraManualStore;
  const flow = (window.__DOSSIER && window.__DOSSIER.STATUS_FLOW) || [];

  const [form, setForm] = React.useState({
    clienteId: '', obra: '', tipoEquip: 'elevador', status: 'Contrato assinado', numeroCotacao: '',
    logradouro: '', numero: '', complemento: '', bairro: '', cep: '', cidade: '', uf: '',
    equipamentos: [OM_EQ_VAZIO()],
  });
  const [cliente, setCliente] = React.useState(null);
  const [busca, setBusca] = React.useState('');
  const [sugestoes, setSugestoes] = React.useState([]);
  const [instaladores, setInstaladores] = React.useState([]);
  const [erros, setErros] = React.useState([]);
  const [avisos, setAvisos] = React.useState([]);
  const [avisosVistos, setAvisosVistos] = React.useState(false);
  const [salvando, setSalvando] = React.useState(false);
  const [gravado, setGravado] = React.useState(null); // dossiê já gravado, faltando equipamentos

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setAvisosVistos(false); };
  const setEq = (i, k, v) => { setForm((f) => ({ ...f, equipamentos: f.equipamentos.map((e, j) => (j === i ? { ...e, [k]: v } : e)) })); setAvisosVistos(false); };

  React.useEffect(() => { S.listarInstaladores().then(setInstaladores); }, []);
  React.useEffect(() => {
    if (cliente || busca.trim().length < 2) { setSugestoes([]); return undefined; }
    let vivo = true;
    const t = setTimeout(() => {
      S.buscarClientes(busca).then((r) => { if (vivo) setSugestoes(r); })
        .catch((e) => { if (vivo) { setSugestoes([]); setErros(['Não consegui buscar os clientes: ' + e.message]); } });
    }, 300);
    return () => { vivo = false; clearTimeout(t); };
  }, [busca, cliente]);

  const escolher = (c) => {
    setCliente(c); setBusca('');
    setForm((f) => ({ ...f, clienteId: c.id, cidade: f.cidade || (c.cidade || ''), uf: f.uf || (c.estado || '') }));
    setSugestoes([]);
  };
  const trocarCliente = () => { setCliente(null); setForm((f) => ({ ...f, clienteId: '' })); };
  const nomeCliente = (c) => c.razao_social + (c.nome_fantasia && c.nome_fantasia !== c.razao_social ? ' — ' + c.nome_fantasia : '');

  const gravar = async () => {
    setErros([]);
    try {
      if (gravado) {
        setSalvando(true);
        await S.gravarEquipamentos(gravado.id, form);
        concluir(gravado);
        return;
      }
      const e = C.validar(form, flow);
      if (e.length) { setErros(e); return; }
      setSalvando(true);
      if (!avisosVistos) {
        const av = await S.checarDuplicidade(form);
        setAvisos(av);
        if (av.length) { setAvisosVistos(true); setSalvando(false); return; }
      }
      const d = await S.gravarDossie(form, cliente.razao_social);
      setGravado(d);
      await S.gravarEquipamentos(d.id, form);
      concluir(d);
    } catch (err) {
      setErros([err.message]);
    } finally {
      setSalvando(false);
    }
  };
  const concluir = (d) => {
    window.toast?.('Obra cadastrada' + (d.codigoObra ? ' — código ' + d.codigoObra : '') + '.', 'success');
    onCriada && onCriada(d);
    onClose();
  };

  const campo = (rotulo, el, extra) => (
    <div className="stack" style={{ gap: 4, ...(extra || {}) }}>
      <label className="up-eyebrow muted">{rotulo}</label>{el}
    </div>
  );
  const bloqueado = !!gravado;
  const avisoCot = C.avisoCotacao(form.numeroCotacao);

  return (
    <Modal title="Nova obra (cadastro manual)" onClose={onClose} width={900}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={salvando}>Cancelar</Button>
        <Button variant="primary" onClick={gravar} disabled={salvando}>
          {salvando ? 'Gravando…' : gravado ? 'Tentar gravar os equipamentos de novo' : avisosVistos ? 'Gravar mesmo assim' : 'Gravar obra'}
        </Button>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p className="small muted" style={{ margin: 0 }}>
          Para obras que nasceram antes do hub, sem Lead nem Proposta. O cliente precisa estar em Cadastros Mestres. Vistoriador fica "Á definir" (quem despacha escolhe o técnico).
        </p>

        <div>
          <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>Cliente</div>
          {cliente ? (
            <div className="row sb" style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10 }}>
              <div><b>{nomeCliente(cliente)}</b><div className="small muted">{cliente.cnpj || cliente.cpf || 'sem documento'} · {cliente.cidade || '—'}{cliente.estado ? '/' + cliente.estado : ''}</div></div>
              {!bloqueado && <Button variant="ghost" size="sm" onClick={trocarCliente}>Trocar</Button>}
            </div>
          ) : (
            <div style={{ position: 'relative' }}>
              <input className="input" placeholder="Buscar cliente por razão social, nome fantasia ou CNPJ…" value={busca} onChange={(e) => setBusca(e.target.value)} />
              {sugestoes.length > 0 && (
                <div style={{ border: '1px solid var(--border)', borderRadius: 6, marginTop: 4, maxHeight: 220, overflowY: 'auto', background: 'var(--bg)' }}>
                  {sugestoes.map((c) => (
                    <div key={c.id} onClick={() => escolher(c)} style={{ padding: '8px 10px', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}>
                      <b>{nomeCliente(c)}</b><div className="small muted">{c.cnpj || c.cpf || 'sem documento'} · {c.cidade || '—'}{c.estado ? '/' + c.estado : ''}</div>
                    </div>
                  ))}
                </div>
              )}
              {busca.trim().length >= 2 && sugestoes.length === 0 && (
                <div className="small muted" style={{ marginTop: 4 }}>Nenhum cliente ativo encontrado. Cadastre antes em Cadastros Mestres › Clientes.</div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12 }}>
          {campo('Nome da obra', <input className="input" value={form.obra} disabled={bloqueado} onChange={(e) => set('obra', e.target.value)} placeholder="ex.: Aeroporto de Curitiba - Modernização de 9 elevadores" />)}
          {campo('Tipo de equipamento', <select className="input" value={form.tipoEquip} disabled={bloqueado} onChange={(e) => set('tipoEquip', e.target.value)}>
            {C.TIPOS_EQUIP.map((t) => <option key={t} value={t} style={{ textTransform: 'capitalize' }}>{t}</option>)}
          </select>)}
          {campo('Status da obra', <select className="input" value={form.status} disabled={bloqueado} onChange={(e) => set('status', e.target.value)}>
            {flow.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>)}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.4fr 1.4fr', gap: 12 }}>
          {campo('Logradouro', <input className="input" value={form.logradouro} disabled={bloqueado} onChange={(e) => set('logradouro', e.target.value)} />)}
          {campo('Número', <input className="input" value={form.numero} disabled={bloqueado} onChange={(e) => set('numero', e.target.value)} />)}
          {campo('Complemento', <input className="input" value={form.complemento} disabled={bloqueado} onChange={(e) => set('complemento', e.target.value)} />)}
          {campo('Bairro', <input className="input" value={form.bairro} disabled={bloqueado} onChange={(e) => set('bairro', e.target.value)} />)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 0.6fr 1fr', gap: 12 }}>
          {campo('CEP', <input className="input" value={form.cep} disabled={bloqueado} onChange={(e) => set('cep', e.target.value)} placeholder="00000-000" />)}
          {campo('Cidade', <input className="input" value={form.cidade} disabled={bloqueado} onChange={(e) => set('cidade', e.target.value)} />)}
          {campo('UF', <input className="input" maxLength={2} value={form.uf} disabled={bloqueado} onChange={(e) => set('uf', e.target.value.toUpperCase())} />)}
          {campo('Nº da cotação (opcional)', <input className="input" inputMode="numeric" value={form.numeroCotacao} disabled={bloqueado} onChange={(e) => set('numeroCotacao', e.target.value)} />)}
        </div>
        {avisoCot && <div className="small" style={{ background: 'var(--vp-yellow-soft, #fff7d6)', border: '1px solid var(--vp-yellow, #f5c400)', borderRadius: 6, padding: 8 }}>⚠ {avisoCot}</div>}

        <div>
          <div className="up-eyebrow muted" style={{ marginBottom: 6 }}>Equipamentos ({form.equipamentos.length})</div>
          {form.equipamentos.map((e, i) => (
            <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10, marginBottom: 8 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2.2fr 1.4fr 1fr', gap: 10 }}>
                {campo('Nº de série', <input className="input" value={e.serie} disabled={bloqueado} onChange={(ev) => setEq(i, 'serie', ev.target.value)} placeholder="ex.: 500.0394" />)}
                {campo('Descrição', <input className="input" value={e.descricao} disabled={bloqueado} onChange={(ev) => setEq(i, 'descricao', ev.target.value)} placeholder="ex.: Elevador de Passageiros – 600 – 3 – MRL" />)}
                {campo('Código do Omie', <input className="input" value={e.codigoOmie} disabled={bloqueado} onChange={(ev) => setEq(i, 'codigoOmie', ev.target.value)} />)}
                {campo('Proposta', <input className="input" value={e.proposta} disabled={bloqueado} onChange={(ev) => setEq(i, 'proposta', ev.target.value)} />)}
              </div>
              <div className="row sb" style={{ marginTop: 8, gap: 10 }}>
                <div style={{ flex: 1 }}>
                  {campo('Instalador', <select className="input" value={e.instaladorId} disabled={bloqueado} onChange={(ev) => setEq(i, 'instaladorId', ev.target.value)}>
                    <option value="">— nenhum —</option>
                    {instaladores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>)}
                </div>
                {!bloqueado && form.equipamentos.length > 1 && (
                  <Button variant="ghost" size="sm" icon="trash" onClick={() => setForm((f) => ({ ...f, equipamentos: f.equipamentos.filter((_, j) => j !== i) }))}>Remover</Button>
                )}
              </div>
            </div>
          ))}
          {!bloqueado && (
            <div className="row" style={{ gap: 8 }}>
              <Button variant="outline" size="sm" icon="plus" onClick={() => setForm((f) => ({ ...f, equipamentos: [...f.equipamentos, OM_EQ_VAZIO()] }))}>+ Adicionar equipamento</Button>
              <Button variant="ghost" size="sm" onClick={() => setForm((f) => { const ult = f.equipamentos[f.equipamentos.length - 1] || OM_EQ_VAZIO(); return { ...f, equipamentos: [...f.equipamentos, { ...ult, serie: '' }] }; })}>Duplicar o último (sem série)</Button>
            </div>
          )}
        </div>

        {avisos.length > 0 && (
          <div style={{ background: 'var(--vp-yellow-soft, #fff7d6)', border: '1px solid var(--vp-yellow, #f5c400)', borderRadius: 6, padding: 10 }}>
            <b>Confira antes de gravar:</b>
            <ul style={{ margin: '6px 0 0 18px' }}>{avisos.map((a, i) => <li key={i} className="small">{a}</li>)}</ul>
            <div className="small muted" style={{ marginTop: 6 }}>Se estiver certo, clique em "Gravar mesmo assim".</div>
          </div>
        )}
        {erros.length > 0 && (
          <div role="alert" style={{ background: 'var(--vp-danger-soft, #fde8e8)', border: '1px solid var(--vp-danger, #d33)', borderRadius: 6, padding: 10 }}>
            <ul style={{ margin: '0 0 0 18px' }}>{erros.map((e, i) => <li key={i} className="small">{e}</li>)}</ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
window.ObraManualModal = ObraManualModal;
