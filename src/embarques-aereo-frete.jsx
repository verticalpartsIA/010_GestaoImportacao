/* ============================================================
   embarques-aereo-frete.jsx — Embarques Aéreo (7.12) · aba "Frete aéreo"
   Cotação SIMPLIFICADA: a equipe cota no site da transportadora (DHL,
   FedEx…) e o sistema só REGISTRA e COMPARA. Sem limite de quatro, sem
   e-mail, sem cálculo. Uma única cotação fica como "Contratada" e ela
   preenche transportadora, valor e moeda do embarque ao salvar.
   Regra pura em EmbAereoCalc; arquivos em EmbarquesAereoStore.
   window.EAFreteCotacoes
   ============================================================ */

function EAFreteCotacoes({ cotacoes, onChange, embarqueId, courier, valorPagoRs, onValorPagoRs }) {
  const C = window.EmbAereoCalc;
  const S = window.EmbarquesAereoStore;
  const [todos, setTodos] = React.useState(false);
  const [lista, setLista] = React.useState([]);
  const [erroCadastro, setErroCadastro] = React.useState('');
  const [subindo, setSubindo] = React.useState(null);

  React.useEffect(() => {
    let vivo = true;
    S.listarTransportadoras(todos)
      .then((l) => { if (vivo) { setLista(l || []); setErroCadastro(''); } })
      .catch((e) => { if (vivo) { setLista([]); setErroCadastro(e.message); } });
    return () => { vivo = false; };
  }, [todos]);

  const itens = Array.isArray(cotacoes) ? cotacoes : [];
  const menores = C.menoresPorMoeda(itens);
  const escolhida = C.contratada(itens);
  const nomeDe = (f) => f.nome_fantasia || f.razao_social || '';

  const atualizar = (id, patch) => onChange(itens.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  /* Digitar o nome de uma transportadora do cadastro vincula o fornecedor (o cadastro então não deixa excluí-la). */
  const mudarNome = (c, texto) => {
    const t = texto.trim().toLowerCase();
    const f = lista.find((x) => nomeDe(x).trim().toLowerCase() === t);
    atualizar(c.id, { transportadora: texto, fornecedor_id: f ? f.id : null });
  };
  const nova = () => onChange([...itens, C.novaCotacao(C.hojeISO())]);
  const remover = (c) => {
    if (c.contratada && !window.confirm('Esta é a cotação contratada. Remover mesmo assim?')) return;
    onChange(itens.filter((x) => x.id !== c.id));
  };
  const anexar = async (c, file) => {
    if (!file) return;
    setSubindo(c.id);
    try {
      const a = await S.uploadAnexoCotacao(embarqueId, c.id, file);
      atualizar(c.id, { anexos: [...(c.anexos || []), a] });
      window.toast?.('Arquivo enviado. Ele fica na cotação quando você salvar o embarque.', 'success');
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSubindo(null); }
  };

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row sb" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <b>Cotações de frete aéreo</b>
          <div className="small muted">A cotação é feita no site da transportadora; aqui você registra e compara. Marque a que foi <b>contratada</b>.</div>
        </div>
        <Button variant="primary" size="sm" icon="plus" onClick={nova}>Nova cotação</Button>
      </div>

      {erroCadastro && <div style={{ padding: '8px 12px', borderRadius: 6, background: '#fee2e2', color: '#991b1b', fontSize: 12 }}>⚠ Não consegui ler o Cadastro de Fornecedores: {erroCadastro}. Você ainda pode digitar o nome da transportadora.</div>}
      <label className="small" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)}/>
        mostrar todos os fornecedores (não só a categoria "Transportador")
      </label>
      <datalist id="ea-transportadoras">{lista.map((f) => <option key={f.id} value={nomeDe(f)}/>)}</datalist>

      {itens.length === 0 && (
        <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--fg3)', fontSize: 13, border: '1px dashed var(--border)', borderRadius: 6 }}>
          Nenhuma cotação registrada. Clique em "Nova cotação".
        </div>
      )}

      {itens.map((c, i) => (
        <div key={c.id} style={{ border: c.contratada ? '2px solid var(--vp-yellow, #f5c400)' : '1px solid var(--border)', background: c.contratada ? 'var(--vp-yellow-50, #fffbea)' : '#fff', borderRadius: 6, padding: 12 }}>
          <div className="row sb" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            <div className="row gap-2" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <b className="small">Cotação {i + 1}</b>
              {c.contratada && <span className="badge">✔ Contratada</span>}
              {menores[c.moeda] === c.id && <span className="badge">menor valor em {c.moeda}</span>}
            </div>
            <div className="row gap-1">
              <Button variant={c.contratada ? 'primary' : 'outline'} size="sm" onClick={() => onChange(C.marcarContratada(itens, c.id))}>{c.contratada ? 'Contratada (desmarcar)' : 'Marcar como contratada'}</Button>
              <Button variant="ghost" size="sm" icon="trash" title="Remover cotação" onClick={() => remover(c)}/>
            </div>
          </div>
          <div className="grid-3" style={{ gap: 10 }}>
            <PIField label="Transportadora">
              <input className="input" list="ea-transportadoras" value={c.transportadora || ''} onChange={(e) => mudarNome(c, e.target.value)} placeholder="Ex.: DHL, FedEx"/>
              {c.transportadora && !c.fornecedor_id && <div className="small" style={{ color: '#92400e', marginTop: 2 }}>Não está no cadastro. Cadastre em Cadastros › Fornecedores (categoria Transportador) para vincular.</div>}
            </PIField>
            <PIField label="Data da cotação"><PIInput type="date" value={c.data_cotacao} onChange={(v) => atualizar(c.id, { data_cotacao: v })}/></PIField>
            <PIField label="ETA estimado"><PIInput type="date" value={c.eta} onChange={(v) => atualizar(c.id, { eta: v })}/></PIField>
            <PIField label="Valor cotado"><PIInput value={c.valor} onChange={(v) => atualizar(c.id, { valor: v })} placeholder="0,00"/></PIField>
            <PIField label="Moeda"><PISelect value={c.moeda} onChange={(v) => atualizar(c.id, { moeda: v || 'USD' })} options={C.MOEDAS}/></PIField>
            <PIField label="Anexo da cotação (opcional)">
              {embarqueId ? (
                <input type="file" className="input" disabled={subindo === c.id} onChange={(e) => { anexar(c, e.target.files && e.target.files[0]); e.target.value = ''; }}/>
              ) : <div className="small muted">Salve o embarque para anexar arquivos.</div>}
            </PIField>
          </div>
          <div style={{ marginTop: 8 }}>
            <PIField label="Observações e condições do serviço">
              <textarea className="input" rows={2} value={c.observacao || ''} onChange={(e) => atualizar(c.id, { observacao: e.target.value })}/>
            </PIField>
          </div>
          {(c.anexos || []).length > 0 && (
            <div className="small" style={{ marginTop: 8 }}>
              {(c.anexos || []).map((a, k) => (
                <span key={k} style={{ marginRight: 12 }}>
                  📎 <a href={a.url} target="_blank" rel="noreferrer">{a.nome}</a>{' '}
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => atualizar(c.id, { anexos: c.anexos.filter((_, j) => j !== k) })} title="Tirar da cotação">×</button>
                </span>
              ))}
            </div>
          )}
        </div>
      ))}

      {escolhida && (
        <div className="small" style={{ background: 'var(--vp-gray-50)', borderRadius: 6, padding: 10 }}>
          🏆 Contratada: <b>{escolhida.transportadora || '(sem nome)'}</b> · {C.fmtMoeda(escolhida.valor, escolhida.moeda)}. Ao salvar, esses dados passam para o embarque.
        </div>
      )}

      {courier && (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <PIField label="Valor pago à transportadora (R$) — frete + tributos já calculados por ela">
            <PIInput value={valorPagoRs} onChange={onValorPagoRs} placeholder="0,00"/>
          </PIField>
          <div className="small muted" style={{ marginTop: 4 }}>No courier a transportadora entrega na Vertical já com os tributos calculados. O sistema não calcula imposto: só registra o que foi pago.</div>
        </div>
      )}
    </div>
  );
}

window.EAFreteCotacoes = EAFreteCotacoes;
