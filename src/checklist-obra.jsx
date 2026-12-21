/* ============================================================
   checklist-obra.jsx — checklist de obra personalizável (módulo 9)
   - ChecklistsObraPage: modelos (/engenharia/checklists-obra[/<id>|/novo])
   - ChecklistObraFerramentas e ChecklistAplicaModal: usados na aba
     Acompanhamento de Obra do Dossiê.
   Regras em checklist-obra-calc.js; gravação em checklist-obra-store.js.
   ============================================================ */
const CKL_ITEM_VAZIO = () => ({ texto: '', peso: '1' });

function ChecklistModeloEditor({ modelo, podeEditar, onSalvo, onFechar }) {
  const C = window.ChecklistObraCalc;
  const [nome, setNome] = React.useState(modelo.nome || '');
  const [ativo, setAtivo] = React.useState(modelo.ativo !== false);
  const [itens, setItens] = React.useState(modelo.itens && modelo.itens.length ? modelo.itens : [CKL_ITEM_VAZIO()]);
  const [erros, setErros] = React.useState([]);
  const [salvando, setSalvando] = React.useState(false);
  const setItem = (i, k, v) => setItens((l) => l.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const total = itens.reduce((a, it) => a + (C.pesoNumero(it.peso) || 0), 0);

  const salvar = async () => {
    const e = C.validarModelo({ nome, itens });
    setErros(e);
    if (e.length) return;
    setSalvando(true);
    try {
      const id = await window.ChecklistObraStore.salvarModelo({ id: modelo.id, nome, ativo, itens });
      window.toast?.('Modelo salvo.', 'success');
      onSalvo(id);
    } catch (err) { setErros([err.message]); }
    finally { setSalvando(false); }
  };

  return (
    <Card title={modelo.id ? 'Editar modelo' : 'Novo modelo'} action={<Button variant="ghost" size="sm" onClick={onFechar}>Voltar à lista</Button>}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="stack" style={{ gap: 4 }}>
          <label className="up-eyebrow muted">Nome do modelo</label>
          <input className="input" value={nome} disabled={!podeEditar || salvando} onChange={(e) => setNome(e.target.value)} placeholder="ex.: Troca de quadro de comando" />
        </div>
        <label className="row gap-1 small"><input type="checkbox" checked={ativo} disabled={!podeEditar || salvando} onChange={(e) => setAtivo(e.target.checked)} /> Modelo ativo (aparece para escolher nas obras)</label>
        <div className="small muted">Tarefas ({itens.length}). O peso define quanto cada uma vale no percentual; o sistema faz a conta, não precisa somar 100.</div>
        {itens.map((it, i) => (
          <div key={i} className="row gap-1" style={{ alignItems: 'center' }}>
            <span className="small muted" style={{ width: 26 }}>{i + 1}.</span>
            <input className="input" style={{ flex: 1 }} aria-label={`Tarefa ${i + 1}`} value={it.texto} disabled={!podeEditar || salvando} onChange={(e) => setItem(i, 'texto', e.target.value)} />
            <input className="input" style={{ width: 70 }} aria-label={`Peso da tarefa ${i + 1}`} inputMode="decimal" value={it.peso} disabled={!podeEditar || salvando} onChange={(e) => setItem(i, 'peso', e.target.value)} />
            <span className="small muted" style={{ width: 44, textAlign: 'right' }}>{total > 0 ? Math.round(((C.pesoNumero(it.peso) || 0) * 100) / total) + '%' : '—'}</span>
            {podeEditar && (<>
              <Button variant="ghost" size="sm" aria-label="Subir" disabled={salvando || i === 0} onClick={() => setItens((l) => C.mover(l, i, -1))}>↑</Button>
              <Button variant="ghost" size="sm" aria-label="Descer" disabled={salvando || i === itens.length - 1} onClick={() => setItens((l) => C.mover(l, i, 1))}>↓</Button>
              <Button variant="ghost" size="sm" aria-label="Retirar tarefa" disabled={salvando} onClick={() => setItens((l) => l.filter((_, j) => j !== i))}>✕</Button>
            </>)}
          </div>
        ))}
        {erros.length > 0 && <div role="alert" style={{ color: 'var(--vp-danger)', fontSize: 13 }}>{erros.map((e, i) => <div key={i}>{e}</div>)}</div>}
        {podeEditar && (
          <div className="row sb">
            <Button variant="outline" size="sm" disabled={salvando} onClick={() => setItens((l) => [...l, CKL_ITEM_VAZIO()])}>+ Tarefa</Button>
            <Button variant="primary" disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar modelo'}</Button>
          </div>
        )}
        {modelo.id && <div className="small muted">Mudar o modelo não altera as obras que já receberam este checklist.</div>}
      </div>
    </Card>
  );
}

function ChecklistsObraPage() {
  const [aberto, setAberto] = window.useRotaId('checklists-obra'); // id do modelo ou "novo" (Art. 22)
  const [modelos, setModelos] = React.useState(null);
  const [erro, setErro] = React.useState('');
  const [podeEditar, setPodeEditar] = React.useState(false);
  const [copia, setCopia] = React.useState(null);

  const carregar = React.useCallback(() => {
    window.ChecklistObraStore.listarModelos()
      .then((l) => { setModelos(l); setErro(''); })
      .catch((e) => { setModelos([]); setErro('Não consegui carregar os modelos: ' + e.message); });
  }, []);
  React.useEffect(() => { carregar(); window.ChecklistObraStore.podeMontar().then(setPodeEditar); }, [carregar]);

  const atual = aberto === 'novo' ? (copia || { nome: '', ativo: true, itens: [] }) : (modelos || []).find((m) => m.id === aberto);
  const abrirNovo = (base) => { setCopia(base || null); setAberto('novo'); };

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Obras &amp; Instalação · Checklist</div>
          <h1 className="page-head__title">Modelos de Checklist</h1>
          <p className="page-head__sub">O checklist que o montador responde. Escolha o modelo na aba Acompanhamento de Obra do Dossiê.</p>
        </div>
        {podeEditar && !aberto && <Button variant="primary" onClick={() => abrirNovo()}>+ Novo modelo</Button>}
      </div>
      {erro && <div role="alert" style={{ color: 'var(--vp-danger)', marginBottom: 12 }}>{erro}</div>}
      {modelos === null && <div className="muted">Carregando…</div>}
      {modelos !== null && aberto && !atual && <div className="muted">Modelo não encontrado. <Button variant="ghost" size="sm" onClick={() => setAberto(null)}>Voltar à lista</Button></div>}
      {modelos !== null && aberto && atual && (
        <ChecklistModeloEditor key={aberto + (copia ? copia.nome : '')} modelo={atual} podeEditar={podeEditar}
          onFechar={() => setAberto(null)} onSalvo={() => { carregar(); setAberto(null); }} />
      )}
      {modelos !== null && !aberto && (
        <Card>
          {modelos.length === 0 && !erro && <div className="muted">Nenhum modelo cadastrado.</div>}
          {modelos.map((m) => (
            <div key={m.id} className="row sb" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <b>{m.nome}</b>{!m.ativo && <span className="small muted"> · desativado</span>}
                <div className="small muted">{m.itens.length} tarefa(s)</div>
              </div>
              <div className="row gap-1">
                {podeEditar && <Button variant="ghost" size="sm" onClick={() => abrirNovo({ nome: m.nome + ' (cópia)', ativo: true, itens: m.itens.map((i) => ({ ...i })) })}>Copiar</Button>}
                <Button variant="outline" size="sm" onClick={() => setAberto(m.id)}>{podeEditar ? 'Editar' : 'Ver'}</Button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

/* Seleção única: o operador marca só o que vai ser feito na obra. */
function ChecklistObraSelecao({ modelos, qtdElevadores, temLista, busy, onConfirmar }) {
  const [modeloId, setModeloId] = React.useState('');
  const [marcadas, setMarcadas] = React.useState({});
  const modelo = modelos.find((m) => m.id === modeloId);
  const ordens = Object.keys(marcadas).filter((k) => marcadas[k]).map(Number);
  return (
    <div>
      <div className="row gap-1" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <label className="small" htmlFor="ckl-modelo">Modelo de checklist</label>
        <select id="ckl-modelo" className="input" style={{ width: 320 }} value={modeloId} disabled={busy}
          onChange={(e) => { setModeloId(e.target.value); setMarcadas({}); }}>
          <option value="">— escolha —</option>
          {modelos.filter((m) => m.ativo).map((m) => <option key={m.id} value={m.id}>{m.nome} ({m.itens.length})</option>)}
        </select>
      </div>
      {modelo && (
        <div style={{ marginTop: 10 }}>
          <div className="row sb" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
            <b className="small">Marque o que vai ser feito nesta obra</b>
            <div className="row gap-1">
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => setMarcadas(Object.fromEntries(modelo.itens.map((i) => [i.ordem, true])))}>Marcar todas</Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => setMarcadas({})}>Limpar</Button>
            </div>
          </div>
          {modelo.itens.map((i) => (
            <label key={i.ordem} className="row gap-1 small" style={{ padding: '3px 0', alignItems: 'center' }}>
              <input type="checkbox" checked={!!marcadas[i.ordem]} disabled={busy} onChange={(e) => setMarcadas((m) => ({ ...m, [i.ordem]: e.target.checked }))} />
              {i.texto}
            </label>
          ))}
          <div style={{ marginTop: 10 }}>
            <Button variant="primary" size="sm" disabled={busy || !ordens.length} onClick={() => onConfirmar(modeloId, ordens, temLista)}>
              Confirmar checklist da obra ({ordens.length} de {modelo.itens.length})
            </Button>
            {qtdElevadores > 1 && <span className="small muted" style={{ marginLeft: 8 }}>A mesma seleção vale para os {qtdElevadores} elevadores, um checklist para cada.</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/* Barra da obra: seleção do checklist (só sem envios), elevador sem checklist e tarefa extra. */
function ChecklistObraFerramentas({ dossierId, temLista, iniciada, modelos, grupos, semLista, qtdElevadores, onMudou }) {
  const [nova, setNova] = React.useState({ texto: '', peso: '1', motivo: '', equipamentoId: '' });
  const [incluindo, setIncluindo] = React.useState(false);
  const [trocando, setTrocando] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const executar = async (fn, ok) => {
    setBusy(true);
    try { await fn(); window.toast?.(ok, 'success'); onMudou(); return true; }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); return false; }
    finally { setBusy(false); }
  };
  const confirmar = async (modeloId, ordens, troca) => {
    if (troca && !window.confirm('Trocar o checklist desta obra? A lista atual, ainda sem envios, é substituída.')) return;
    if (await executar(() => window.ChecklistObraStore.aplicarModelo(dossierId, modeloId, ordens), 'Checklist da obra definido.')) setTrocando(false);
  };
  const incluir = async () => {
    if (!nova.texto.trim()) return window.toast?.('Escreva a tarefa.', 'warning');
    const ok = await executar(() => window.ChecklistObraStore.incluirTarefa(dossierId, nova.texto.trim(), nova.peso, nova.motivo, nova.equipamentoId), 'Tarefa incluída.');
    if (ok) { setNova({ texto: '', peso: '1', motivo: '', equipamentoId: '' }); setIncluindo(false); }
  };

  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10, marginBottom: 14 }}>
      {iniciada ? (
        <div className="small muted">Obra já iniciada: o checklist não é trocado. Dá para marcar "Não se aplica" no que não foi feito e incluir tarefas, sempre com motivo.</div>
      ) : !temLista || trocando ? (
        <ChecklistObraSelecao modelos={modelos} qtdElevadores={qtdElevadores} temLista={temLista} busy={busy} onConfirmar={confirmar} />
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setTrocando(true)}>Trocar o checklist (ainda sem envios)</Button>
      )}
      {semLista.map((e) => (
        <div key={e.id} className="row gap-1 small" style={{ marginTop: 8, alignItems: 'center', color: 'var(--vp-warning-ink)' }}>
          <span>{e.rotulo} está sem checklist.</span>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => executar(() => window.ChecklistObraStore.incluirEquipamento(dossierId, e.id), 'Checklist criado para o equipamento.')}>Dar a mesma seleção</Button>
        </div>
      ))}
      {temLista && !incluindo && <div style={{ marginTop: 8 }}><Button variant="ghost" size="sm" onClick={() => setIncluindo(true)}>+ Incluir tarefa só nesta obra</Button></div>}
      {incluindo && (
        <div className="row gap-1" style={{ marginTop: 8, flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: 1, minWidth: 220 }} aria-label="Nova tarefa" placeholder="Nova tarefa" value={nova.texto} onChange={(e) => setNova({ ...nova, texto: e.target.value })} />
          <input className="input" style={{ width: 70 }} aria-label="Peso da nova tarefa" inputMode="decimal" value={nova.peso} onChange={(e) => setNova({ ...nova, peso: e.target.value })} />
          {grupos.length > 1 && (
            <select className="input" style={{ width: 240 }} aria-label="Elevador da nova tarefa" value={nova.equipamentoId} onChange={(e) => setNova({ ...nova, equipamentoId: e.target.value })}>
              <option value="">Todos os elevadores</option>
              {grupos.filter((g) => g.id).map((g) => <option key={g.id} value={g.id}>{g.rotulo}</option>)}
            </select>
          )}
          {iniciada && <input className="input" style={{ flex: 1, minWidth: 180 }} aria-label="Motivo da inclusão" placeholder="Motivo" value={nova.motivo} onChange={(e) => setNova({ ...nova, motivo: e.target.value })} />}
          <Button variant="primary" size="sm" disabled={busy} onClick={incluir}>Incluir</Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => setIncluindo(false)}>Cancelar</Button>
        </div>
      )}
    </div>
  );
}

/* Um checklist por equipamento, com o ID no cabeçalho e o percentual de cada um; o que não se aplica fica recolhido.
   Com um equipamento só, já vem aberto; lista sem equipamento (antiga) não tem cabeçalho. */
function ChecklistGrupos({ grupos, renderLinha }) {
  const [abertos, setAbertos] = React.useState({});
  const [comNa, setComNa] = React.useState({});
  if (!grupos.length || (grupos.length === 1 && !grupos[0].id)) return (grupos[0]?.linhas || []).map(renderLinha);
  return grupos.map((g) => {
    const aplicaveis = g.linhas.filter((s) => s.aplica !== false);
    const fora = g.linhas.length - aplicaveis.length;
    const aberto = abertos[g.id] ?? grupos.length === 1;
    return (
      <div key={g.id || 'obra'} style={{ border: '1px solid var(--border)', borderRadius: 8, marginBottom: 8 }}>
        <button type="button" aria-expanded={aberto} onClick={() => setAbertos((a) => ({ ...a, [g.id]: !aberto }))}
          style={{ width: '100%', display: 'flex', justifyContent: 'space-between', gap: 8, background: 'none', border: 'none', padding: 12, cursor: 'pointer', font: 'inherit', color: 'inherit', textAlign: 'left' }}>
          <b>{aberto ? '▾' : '▸'} {g.rotulo}</b>
          <span className="small muted">{aplicaveis.filter((s) => s.flegado).length}/{aplicaveis.length} · {window.AcompanhamentoObraStore.resumoProgresso(g.linhas).pct}%</span>
        </button>
        {aberto && (
          <div style={{ padding: '0 10px 10px' }}>
            {(comNa[g.id] ? g.linhas : aplicaveis).map(renderLinha)}
            {fora > 0 && <Button variant="ghost" size="sm" onClick={() => setComNa((c) => ({ ...c, [g.id]: !c[g.id] }))}>{comNa[g.id] ? 'Esconder' : 'Mostrar'} {fora} que não se aplica(m)</Button>}
          </div>
        )}
      </div>
    );
  });
}

/* Confirmação de "Aplica / Não se aplica": mostra o percentual antes e depois. */
function ChecklistAplicaModal({ dossierId, linha, statusRows, iniciada, variosElevadores, onClose, onMudou }) {
  const [motivo, setMotivo] = React.useState('');
  const [todos, setTodos] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [erro, setErro] = React.useState('');
  const resumo = window.AcompanhamentoObraStore.resumoProgresso;
  const passaAValer = linha.aplica === false;
  const antes = resumo(statusRows).pct;
  const depois = window.ChecklistObraCalc.percentualDepois(statusRows, linha.item_id, passaAValer, resumo, todos);

  const confirmar = async () => {
    setErro('');
    if (iniciada && motivo.trim().length < 5) return setErro('A obra já começou: informe o motivo (pelo menos 5 letras).');
    setBusy(true);
    try {
      await window.ChecklistObraStore.definirAplica(dossierId, linha.item_id, passaAValer, motivo.trim(), todos);
      onMudou(); onClose();
    } catch (e) { setErro(e.message); setBusy(false); }
  };

  return (
    <Modal title={passaAValer ? 'Voltar a aplicar a tarefa' : 'Marcar como "Não se aplica"'} onClose={onClose} width={520}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button>
        <Button variant="primary" onClick={confirmar} disabled={busy}>{busy ? 'Gravando…' : 'Confirmar'}</Button>
      </>}>
      <div className="stack" style={{ gap: 10 }}>
        <b>{linha.acompanhamento_obra_itens?.texto}</b>
        {variosElevadores && <label className="row gap-1 small"><input type="checkbox" checked={todos} disabled={busy} onChange={(e) => setTodos(e.target.checked)} /> Em todos os elevadores</label>}
        <div>Progresso da obra: <b>{antes}%</b> → <b>{depois}%</b></div>
        {antes < 50 && depois >= 50 && <div role="alert" style={{ color: 'var(--vp-warning-ink)', fontSize: 13 }}>Atenção: a obra passa de 50% e isso libera a parcela de metade da execução do Contrato do Instalador.</div>}
        <input className="input" aria-label="Motivo" placeholder={iniciada ? 'Motivo (obrigatório)' : 'Motivo (opcional)'} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        {erro && <div role="alert" style={{ color: 'var(--vp-danger)', fontSize: 13 }}>{erro}</div>}
      </div>
    </Modal>
  );
}

Object.assign(window, { ChecklistsObraPage, ChecklistObraFerramentas, ChecklistGrupos, ChecklistAplicaModal });
