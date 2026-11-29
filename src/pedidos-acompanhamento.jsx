/* ============================================================
   pedidos-acompanhamento.jsx — Pedidos (acompanhamento de status)
   Nacional/Importação. Diferente do "Pedido a Fornecedor" já existente
   em Cotações a Fornecedor (esse é envio de RFQ, não pedido confirmado).
   ============================================================ */

const PED_SETORES = ['Nacional', 'Importação'];
const PED_STATUS = ['Aberto', 'Em andamento', 'Recebido', 'Cancelado'];

function pedFmtDate(d) { return d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '—'; }
function pedFmtMoeda(v, moeda) { return (v == null || v === '') ? '—' : `${moeda || 'BRL'} ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`; }

const PED_EMPTY = {
  numero_pedido: '', setor: 'Nacional', fornecedor: '', descricao: '', status: 'Aberto',
  data_pedido: '', data_prevista: '', data_recebimento: '', valor_total: '', moeda: 'BRL', observacoes: '',
};

function PedidoForm({ initialData, isEdit, onSubmit, onCancel, saving }) {
  const [form, setForm] = React.useState(() => (initialData ? { ...PED_EMPTY, ...initialData } : PED_EMPTY));
  const set = (field) => (v) => setForm((f) => ({ ...f, [field]: v }));

  return (
    <Card title={isEdit ? `Editar pedido ${form.numero_pedido || ''}` : 'Novo pedido'}>
      <div className="grid-3" style={{ gap: 10 }}>
        <PIField label="Nº do pedido"><PIInput value={form.numero_pedido} onChange={set('numero_pedido')}/></PIField>
        <PIField label="Setor"><PISelect value={form.setor} onChange={set('setor')} options={PED_SETORES}/></PIField>
        <PIField label="Status"><PISelect value={form.status} onChange={set('status')} options={PED_STATUS}/></PIField>
        <PIField label="Fornecedor" span={2}>
          <PIInput value={form.fornecedor} onChange={set('fornecedor')} list="dl-fornecedores-pedidos"/>
          <CadFornecedorDatalist id="dl-fornecedores-pedidos"/>
        </PIField>
        <PIField label="Valor total"><PIInput type="number" value={form.valor_total} onChange={set('valor_total')}/></PIField>
        <PIField label="Moeda"><PISelect value={form.moeda} onChange={set('moeda')} options={['BRL', 'USD', 'EUR', 'CNY', 'GBP']}/></PIField>
        <PIField label="Data do pedido"><PIInput type="date" value={form.data_pedido} onChange={set('data_pedido')}/></PIField>
        <PIField label="Data prevista"><PIInput type="date" value={form.data_prevista} onChange={set('data_prevista')}/></PIField>
        <PIField label="Data de recebimento"><PIInput type="date" value={form.data_recebimento} onChange={set('data_recebimento')}/></PIField>
      </div>
      <div style={{ marginTop: 12 }}>
        <label className="up-eyebrow muted">Descrição</label>
        <input className="input" value={form.descricao} onChange={(e) => set('descricao')(e.target.value)} placeholder="O que está sendo pedido"/>
      </div>
      <div style={{ marginTop: 12 }}>
        <label className="up-eyebrow muted">Observações</label>
        <textarea className="input" rows={2} value={form.observacoes} onChange={(e) => set('observacoes')(e.target.value)}/>
      </div>
      <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button variant="primary" onClick={() => onSubmit(form)} disabled={saving}>{saving ? 'Salvando…' : (isEdit ? 'Salvar alterações' : 'Criar pedido')}</Button>
      </div>
    </Card>
  );
}

/* 29/11/2026 (decisão do Gelson, T03): a tela LÊ os Pedidos de Compra do Omie (cópias do PCP e da Importação Varejo, unidas por nº do pedido).
   O cadastro manual (0 registros) saiu da tela; formulário, store e tabela ficam, e voltar é trocar esta constante para true. */
const PEDIDOS_MANUAL_NA_TELA = false;
const PED_SITUACOES = { pendente: ['Pendente', 'warning'], parcial: ['Parcial', 'info'], recebido: ['Recebido', 'success'] };

function PedidosAcompanhamentoPage({ setRoute }) {
  const [items, setItems] = React.useState(PEDIDOS_MANUAL_NA_TELA ? null : []);   // cadastro manual (só com a constante ligada)
  const [omie, setOmie] = React.useState(null);                                    // pedidos do Omie; null = carregando
  const [erro, setErro] = React.useState(null);
  const [showForm, setShowForm] = React.useState(false);
  const [editing, setEditing] = React.useState(null);
  /* 'Solicitacoes' = pedidos dos vendedores para o comprador alocar em cotação (nov/2026); Nacional/Importação = pedidos de compra do Omie. */
  const [tab, setTab] = window.useRouteTab('pedidos-acompanhamento', 'Solicitacoes', ['Solicitacoes', 'Nacional', 'Importação']);
  const [search, setSearch] = React.useState('');
  const [filterStatus, setFilterStatus] = React.useState('Todos');
  const [saving, setSaving] = React.useState(false);

  const reload = React.useCallback(() => { if (PEDIDOS_MANUAL_NA_TELA) window.PedidosAcompanhamentoStore.listarTodos().then(setItems).catch(() => setItems([])); }, []);
  React.useEffect(() => { reload(); }, [reload]);
  React.useEffect(() => { window.PedidosAcompanhamentoStore.listarOmie().then((p) => { setOmie(p); setErro(null); }).catch((e) => { setErro((e && e.message) || String(e)); setOmie([]); }); }, []);

  const salvar = async (form) => {
    setSaving(true);
    try {
      /* `editing` também carrega { setor } pré-preenchido pra um pedido NOVO
         (sem id) — só é edição de verdade quando tem id. */
      if (editing && editing.id) await window.PedidosAcompanhamentoStore.atualizar(editing.id, form);
      else await window.PedidosAcompanhamentoStore.criar(form);
      window.toast?.(editing ? 'Pedido atualizado.' : 'Pedido criado.', 'success');
      setShowForm(false); setEditing(null); reload();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
    finally { setSaving(false); }
  };

  const excluir = async (p) => {
    if (!window.confirm(`Excluir o pedido "${p.numero_pedido || p.descricao || 'sem número'}"?`)) return;
    try { await window.PedidosAcompanhamentoStore.remover(p.id); window.toast?.('Pedido excluído.', 'success'); reload(); }
    catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  const emSolicitacoes = tab === 'Solicitacoes';
  if (items === null || omie === null) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const doSetor = omie.filter((p) => p.setor === tab);
  const filtered = doSetor.filter((p) => {
    const q = search.toLowerCase();
    const matchSearch = !q || String(p.numero || '').toLowerCase().includes(q) || (p.fornecedorNome || '').toLowerCase().includes(q) || String(p.fornecedorCod || '').includes(q) || p.itens.some((i) => (i.codigo || '').toLowerCase().includes(q));
    const matchStatus = filterStatus === 'Todos' || p.situacao === filterStatus;
    return matchSearch && matchStatus;
  });
  const nomeFornecedor = (p) => p.fornecedorNome || (p.fornecedorCod ? 'Fornecedor Omie nº ' + p.fornecedorCod : '—');

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Importação · Suprimentos</div>
          <h1 className="page-head__title">Pedidos</h1>
          <p className="page-head__sub">Pedidos de compra lidos do Omie (PCP e Importação Varejo), separados em Nacional e Importação, e as solicitações dos vendedores.</p>
        </div>
        <div className="page-head__r">
          {PEDIDOS_MANUAL_NA_TELA && !emSolicitacoes && <Button variant="primary" icon="plus" onClick={() => { setEditing({ setor: tab }); setShowForm(true); }}>Novo pedido</Button>}
        </div>
      </div>

      {PEDIDOS_MANUAL_NA_TELA && showForm && !emSolicitacoes && (
        <div style={{ marginBottom: 20 }}>
          <PedidoForm initialData={editing && editing.id ? editing : { ...PED_EMPTY, setor: tab }} isEdit={!!(editing && editing.id)} saving={saving}
            onSubmit={salvar} onCancel={() => { setShowForm(false); setEditing(null); }}/>
        </div>
      )}

      <Tabs tabs={[
        { key: 'Solicitacoes', label: 'Solicitações' },
        { key: 'Nacional', label: 'Nacional', count: omie.filter((p) => p.setor === 'Nacional').length },
        { key: 'Importação', label: 'Importação', count: omie.filter((p) => p.setor === 'Importação').length },
      ]} active={tab} onChange={setTab}/>

      {emSolicitacoes && <window.SolicitacoesCompraTab setRoute={setRoute}/>}
      <div style={{ display: emSolicitacoes ? 'none' : undefined }}>
      {erro && <div className="alert danger" style={{ margin: '14px 0' }}><Icon.warning /><div><div className="alert__title">Não consegui ler os pedidos do Omie</div><div className="alert__sub">{erro}</div></div></div>}
      <div className="small muted" style={{ margin: '10px 0' }}>Nacional × Importação vem do cadastro do fornecedor no Omie (exterior ou não). Quando esse dado não existe, o pedido fica em Nacional com o selo "não classificado".</div>
      <div className="row gap-2" style={{ margin: '14px 0' }}>
        <input className="input" style={{ flex: 1 }} placeholder="Buscar por nº, fornecedor ou código do produto…" value={search} onChange={(e) => setSearch(e.target.value)}/>
        <select className="input" style={{ width: 180 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="Todos">Todas as situações</option>
          {Object.keys(PED_SITUACOES).map((k) => <option key={k} value={k}>{PED_SITUACOES[k][0]}</option>)}
        </select>
      </div>

      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Nº pedido</th><th>Fornecedor</th><th>Itens</th><th>Situação</th><th>Data pedido</th><th>Previsão</th><th>Valor</th><th>Origem</th></tr></thead>
          <tbody>
            {filtered.length === 0 && !erro && <tr><td colSpan={99} style={{ textAlign: 'center', padding: '48px 0', color: 'var(--fg3)', fontSize: 13 }}>Nenhum pedido encontrado.</td></tr>}
            {filtered.map((p) => {
              const sit = PED_SITUACOES[p.situacao] || PED_SITUACOES.pendente;
              return (
                <tr key={p.numero}>
                  <td className="mono">{p.numero}</td>
                  <td>{nomeFornecedor(p)}{!p.classificado && <span className="small muted" title="O Omie não informa se este fornecedor é do exterior (cadastro ainda não sincronizado)"> · não classificado</span>}</td>
                  <td title={p.itens.map((i) => i.codigo + ' × ' + i.qtde).join('\n')}>{p.itens.length}</td>
                  <td><Badge variant={sit[1]}>{sit[0]}</Badge></td>
                  <td>{pedFmtDate(p.dataPedido)}</td>
                  <td>{pedFmtDate(p.previsao)}</td>
                  <td>{p.valorTotal == null ? '—' : pedFmtMoeda(p.valorTotal, 'BRL')}</td>
                  <td className="small muted">{p.origens.join(' + ')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </div>
    </div>
  );
}

window.PedidosAcompanhamentoPage = PedidosAcompanhamentoPage;
