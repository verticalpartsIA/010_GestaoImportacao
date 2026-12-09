/* ============================================================
   solicitacoes-produto.jsx — Gerenciador de solicitações de produto
   Fluxo: Comercial (preenche) → Engenharia (completa) → Ficha Técnica
   ============================================================ */

/* Cores dos selos de status (texto branco por cima, então todas escuras). Fonte única para a lista e o detalhe. */
const SP_STATUS_CORES = {
  novo: 'var(--vp-info)',
  em_analise: 'var(--vp-warning-ink)',
  aguardando_desenho: 'var(--fg2)',
  pronto: 'var(--vp-success)',
  convertido_em_ficha: 'var(--vp-black)',
};

function SolicitacoesProdutoPage({ solicitacaoId, setRoute, setSubsel }) {
  const [view, setView] = React.useState(solicitacaoId ? 'detalhe' : 'lista');
  const [solicitacoes, setSolicitacoes] = React.useState([]);
  const [atual, setAtual] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [filtroStatus, setFiltroStatus] = React.useState('');
  const [filtroTipo, setFiltroTipo] = React.useState('');
  /* Alçada — Configurações › Administração › Engenharia › Solicitações de
     Produto › Criar. Sem linha em alcadas_capacidade = não pode (Admin
     sempre pode, via temCapacidade). Só trava o botão de criar; ver/abrir
     detalhe continua livre (fluxo de análise da Engenharia não muda). */
  const [podeCriar, setPodeCriar] = React.useState(false);
  const [podeExcluir, setPodeExcluir] = React.useState(false);
  const [solicitacaoExcluir, setSolicitacaoExcluir] = React.useState(null);

  const user = window.__VP_USER || { email: 'desconhecido', nome: 'Usuário' };

  React.useEffect(() => {
    if (!window.PropostaStore) return;
    window.PropostaStore.temCapacidade('solicitacoes-produto', 'criar').then(setPodeCriar).catch(() => {});
    window.PropostaStore.temCapacidade('solicitacoes-produto', 'excluir').then(setPodeExcluir).catch(() => {});
  }, []);

  React.useEffect(() => {
    if (!window.SolicitacoesProdutoStore) {
      console.error('[SolicitacoesProduto] Store não carregada');
      return;
    }

    if (solicitacaoId) {
      _carregarDetalhe(solicitacaoId);
    } else {
      // Voltar do navegador tira o id da URL: a tela também precisa sair do detalhe (achado de 8.3.8).
      setView((v) => (v === 'detalhe' ? 'lista' : v));
      setAtual(null);
      _carregarLista();
    }
  }, [solicitacaoId]);

  async function _carregarLista(novos = {}) {
    setLoading(true);
    try {
      // `novos` traz o valor que acabou de ser escolhido: o estado (setFiltro…) só atualiza no próximo render,
      // então ler filtroStatus/filtroTipo aqui aplicava o filtro da escolha ANTERIOR (achado de 8.3.8).
      const status = novos.status !== undefined ? novos.status : filtroStatus;
      const tipo = novos.tipo !== undefined ? novos.tipo : filtroTipo;
      const filtros = {};
      if (status) filtros.status = status;
      if (tipo) filtros.tipo_equipamento = tipo;

      const dados = await window.SolicitacoesProdutoStore.listar(filtros);
      setSolicitacoes(dados);
    } catch (e) {
      console.error('[SolicitacoesProduto] Erro ao carregar lista:', e);
    }
    setLoading(false);
  }

  async function _carregarDetalhe(id) {
    setLoading(true);
    try {
      const dados = await window.SolicitacoesProdutoStore.obter(id);
      setAtual(dados);
      setView('detalhe');
    } catch (e) {
      console.error('[SolicitacoesProduto] Erro ao carregar detalhe:', e);
    }
    setLoading(false);
  }

  function _voltarParaLista() {
    if (window.VpRouter) {
      window.VpRouter.navigate('solicitacoes-produto', null);
    }
    setView('lista');
    setAtual(null);
    _carregarLista();
  }

  function _abrirDetalhe(id) {
    if (window.VpRouter) {
      window.VpRouter.navigate('solicitacoes-produto', id);
    }
    _carregarDetalhe(id);
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={styles.titleSection}>
          <div style={styles.breadcrumb}>ENGENHARIA · SOLICITAÇÕES DE PRODUTO</div>
          <div style={styles.title}>SOLICITAÇÕES DE PRODUTO</div>
          <div style={styles.subtitle}>
            Produtos novos solicitados pelo comercial que precisam análise e documentação da engenharia
          </div>
        </div>
      </div>

      {view === 'lista' ? (
        <ListaView
          solicitacoes={solicitacoes}
          loading={loading}
          podeCriar={podeCriar}
          filtroStatus={filtroStatus}
          filtroTipo={filtroTipo}
          onFiltroStatusChange={(s) => {
            setFiltroStatus(s);
            _carregarLista({ status: s });
          }}
          onFiltroTipoChange={(t) => {
            setFiltroTipo(t);
            _carregarLista({ tipo: t });
          }}
          onNovaClick={() => setView('nova')}
          onAbrirClick={_abrirDetalhe}
          podeExcluir={podeExcluir}
          onExcluirClick={setSolicitacaoExcluir}
          user={user}
        />
      ) : view === 'nova' ? (
        <NovaView
          onSalvar={async (dados) => {
            try {
              const result = await window.SolicitacoesProdutoStore.criar(dados);
              _voltarParaLista();
            } catch (e) {
              alert('Erro ao criar solicitação: ' + e.message);
            }
          }}
          onCancelar={_voltarParaLista}
          user={user}
        />
      ) : (
        <DetalheComAbas
          setRoute={setRoute}
          setSubsel={setSubsel}
          solicitacao={atual}
          loading={loading}
          onVoltar={_voltarParaLista}
          onAtualizar={(dados) => {
            window.SolicitacoesProdutoStore.atualizar(atual.id, dados)
              .then(() => _carregarDetalhe(atual.id))
              .catch((e) => alert('Erro ao atualizar: ' + e.message));
          }}
          user={user}
        />
      )}

      {solicitacaoExcluir && (
        <ModalExcluirSolicitacao
          solicitacao={solicitacaoExcluir}
          onClose={() => setSolicitacaoExcluir(null)}
          onExcluida={() => {
            setSolicitacaoExcluir(null);
            _carregarLista();
          }}
        />
      )}
    </div>
  );
}

/* ---------- MODAL: Excluir Solicitação ----------
   Soft-delete (SolicitacoesProdutoStore.excluir → excluido_em/excluido_por).
   Exige o checkbox de ciência marcado antes de liberar o botão de
   confirmação — ninguém exclui em 1 clique só, mesmo padrão de "certeza
   explícita" pedido pelo usuário. */
function ModalExcluirSolicitacao({ solicitacao, onClose, onExcluida }) {
  const [ciente, setCiente] = React.useState(false);
  const [excluindo, setExcluindo] = React.useState(false);
  const [erro, setErro] = React.useState('');

  const jaVirouFicha = solicitacao.status === 'convertido_em_ficha';

  async function confirmar() {
    if (!ciente || excluindo) return;
    setExcluindo(true);
    setErro('');
    try {
      await window.SolicitacoesProdutoStore.excluir(solicitacao.id);
      onExcluida();
    } catch (e) {
      setErro('Erro ao excluir: ' + (e.message || e));
      setExcluindo(false);
    }
  }

  return (
    <div style={styles.modalShroud} onClick={excluindo ? undefined : onClose}>
      <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalTitle}>Excluir solicitação?</div>

        <div style={styles.modalInfo}>
          <div style={{ fontWeight: 700 }}>{solicitacao.numero_solicitacao}</div>
          <div style={{ color: 'var(--fg2)', marginTop: '4px' }}>
            {solicitacao.cliente_nome ? solicitacao.cliente_nome + ' · ' : ''}
            {solicitacao.categoria_sku || '—'} · {solicitacao.status.replace(/_/g, ' ').toUpperCase()}
          </div>
        </div>

        {jaVirouFicha && (
          <div style={styles.modalWarn}>
            Esta solicitação já foi convertida em Ficha Técnica. A ficha não é apagada e continua
            acessível normalmente — só esta solicitação sai da lista.
          </div>
        )}

        <div style={styles.modalText}>
          A solicitação sai da lista de Solicitações de Produto. O registro fica guardado no banco
          (com data e autor da exclusão) e pode ser recuperado pelo suporte, se necessário.
        </div>

        <label style={styles.modalCheckboxRow}>
          <input
            type="checkbox"
            checked={ciente}
            onChange={(e) => setCiente(e.target.checked)}
            style={{ marginTop: '2px' }}
          />
          <span>Estou ciente e tenho certeza de que quero excluir esta solicitação.</span>
        </label>

        {erro && <div style={styles.erro}>{erro}</div>}

        <div style={styles.modalActions}>
          <button style={styles.btnSecondary} onClick={onClose} disabled={excluindo}>
            CANCELAR
          </button>
          <button
            style={{ ...styles.btnDanger, ...((!ciente || excluindo) ? { opacity: 0.5, cursor: 'not-allowed' } : {}) }}
            onClick={confirmar}
            disabled={!ciente || excluindo}
          >
            {excluindo ? 'EXCLUINDO…' : 'SIM, EXCLUIR'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* Indicador de etapas (Recebido → Engenharia → Importação → Cadastro). Verde = feito (✓ no Cadastro), amarelo = a próxima,
   cinza = depois dela, tracejado = sem como saber (eventos ilegíveis). Regra em SolProdTimeline.etapasDoCiclo. */
/* Aba do detalhe na URL: /engenharia/solicitacoes-produto/<id>[/chat]. Lê da URL a cada render (não duplica em estado):
   Voltar/Avançar do navegador e link direto funcionam; "informações" deixa a URL limpa. */
function useAbaDaSolicitacao(id) {
  const [, setN] = React.useState(0);
  React.useEffect(() => {
    const R = window.VpRouter;
    const re = () => setN((n) => n + 1);
    const unsub = R && R.subscribe ? R.subscribe(re) : null;
    window.addEventListener('vp:navigate', re);
    return () => { if (unsub) unsub(); window.removeEventListener('vp:navigate', re); };
  }, []);
  const loc = (window.VpRouter && window.VpRouter.parseLocation && window.VpRouter.parseLocation()) || {};
  const aba = loc.route === 'solicitacoes-produto' && String(loc.id) === String(id) && loc.tab === 'chat' ? 'chat' : 'info';
  const ir = (nova) => {
    if (window.VpRouter) window.VpRouter.navigate('solicitacoes-produto', id, nova === 'chat' ? 'chat' : null);
    setN((n) => n + 1);
  };
  return [aba, ir];
}

/* Detalhe com abas Informações | Chat. O detalhe de antes (DetalheView) segue intacto na aba Informações. */
function DetalheComAbas(props) {
  const { solicitacao, loading, onVoltar, onAtualizar } = props;
  const [aba, irAba] = useAbaDaSolicitacao(solicitacao && solicitacao.id);
  if (loading || !solicitacao) return <DetalheView {...props} />;
  const Faixa = window.SolPendenciaFaixa;
  const tabBtn = (id, label) => (
    <button onClick={() => irAba(id)} aria-selected={aba === id} role="tab"
      style={{ padding: '8px 16px', border: 'none', borderBottom: aba === id ? '3px solid var(--vp-yellow)' : '3px solid transparent', background: 'none', fontWeight: aba === id ? 700 : 500, cursor: 'pointer', color: 'var(--fg1)' }}>
      {label}
    </button>
  );
  return (
    <div>
      {Faixa && aba === 'info' && <div style={{ marginBottom: 10 }}><Faixa sol={solicitacao} /></div>}
      <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: 12 }}>
        {tabBtn('info', '📋 Informações')}
        {tabBtn('chat', '💬 Chat' + (solicitacao.pendente_com ? ' ⏳' : ''))}
      </div>
      {aba === 'chat' && window.SolChat
        ? <window.SolChat sol={solicitacao} onVoltar={onVoltar} onMudou={() => onAtualizar({})} />
        : <DetalheView {...props} />}
    </div>
  );
}

function SolEtapas({ etapas }) {
  const cor = { feito: 'var(--vp-success)', atual: 'var(--vp-yellow)', pendente: 'var(--border)', desconhecido: 'transparent' };
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', padding: '2px 0 6px' }} aria-label="Etapas da solicitação">
      {etapas.map((e, i) => (
        <React.Fragment key={e.chave}>
          {i > 0 && <div style={{ width: 56, height: 4, marginTop: 9, background: etapas[i - 1].estado === 'feito' && e.estado === 'feito' ? 'var(--vp-success)' : 'var(--border)' }} />}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 70 }} title={e.estado === 'desconhecido' ? 'Sem permissão para ler os registros' : e.label + ' — ' + ({ feito: 'concluído', atual: 'próxima etapa', pendente: 'ainda não chegou' }[e.estado])}>
            <div style={{ width: 22, height: 22, borderRadius: '50%', background: cor[e.estado], border: e.estado === 'desconhecido' ? '2px dashed var(--border)' : '2px solid ' + (e.estado === 'feito' ? 'var(--vp-success)' : e.estado === 'atual' ? 'var(--vp-yellow)' : 'var(--border)'), color: '#fff', fontSize: 13, fontWeight: 700, lineHeight: '18px', textAlign: 'center' }}>
              {e.estado === 'feito' && e.chave === 'cadastro' ? '✓' : ''}
            </div>
            <div style={{ fontSize: 11, marginTop: 3, color: e.estado === 'feito' ? 'var(--fg1)' : 'var(--fg2)', fontWeight: e.estado === 'atual' ? 700 : 500 }}>{e.label}</div>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

function ListaView({ solicitacoes: todas, loading, podeCriar, filtroStatus, filtroTipo, onFiltroStatusChange, onFiltroTipoChange, onNovaClick, onAbrirClick, podeExcluir, onExcluirClick, user }) {
  const statusCores = SP_STATUS_CORES;
  const [soPendentes, setSoPendentes] = React.useState(false);
  const solicitacoes = soPendentes ? todas.filter((s) => s.pendente_com) : todas;
  // eventos de cada solicitação (para o indicador de etapas); null = não consegui ler (ex.: sem sessão)
  const [eventosPorSol, setEventosPorSol] = React.useState(null);
  const idsChave = solicitacoes.map((s) => s.id).join(',');
  React.useEffect(() => {
    let vivo = true;
    if (!idsChave) { setEventosPorSol({}); return undefined; }
    window.SolicitacoesProdutoStore.listarEventosDeVarias(idsChave.split(',').map(Number))
      .then((m) => { if (vivo) setEventosPorSol(m); })
      .catch((e) => { console.warn('[Solicitações] eventos indisponíveis:', e); if (vivo) setEventosPorSol(null); });
    return () => { vivo = false; };
  }, [idsChave]);

  const tiposLabel = {
    elevador: 'Elevador',
    escada_rolante: 'Escada Rolante',
    esteira: 'Esteira',
  };

  return (
    <div style={styles.viewContainer}>
      <div style={styles.toolbar}>
        <button
          onClick={onNovaClick}
          disabled={!podeCriar}
          style={{ ...styles.btnPrimary, ...(podeCriar ? {} : { opacity: 0.5, cursor: 'not-allowed' }) }}
          title={podeCriar ? undefined : 'Sem permissão para criar — peça liberação em Configurações → Administração'}
        >
          + NOVA SOLICITAÇÃO
        </button>
      </div>

      <div style={styles.filtros}>
        <div style={styles.filtroGrupo}>
          <label style={styles.filtroLabel}>Status</label>
          <select
            value={filtroStatus}
            onChange={(e) => onFiltroStatusChange(e.target.value)}
            style={styles.filtroSelect}
          >
            <option value="">Todos</option>
            {window.SolicitacoesProdutoStore.STATUS_LIST.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ').toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div style={styles.filtroGrupo}>
          <label style={styles.filtroLabel}>Tipo</label>
          <select
            value={filtroTipo}
            onChange={(e) => onFiltroTipoChange(e.target.value)}
            style={styles.filtroSelect}
          >
            <option value="">Todos</option>
            {window.SolicitacoesProdutoStore.TIPOS.map((t) => (
              <option key={t} value={t}>
                {tiposLabel[t]}
              </option>
            ))}
          </select>
        </div>

        <div style={styles.filtroGrupo}>
          <label style={styles.filtroLabel}>Pendência</label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input type="checkbox" checked={soPendentes} onChange={(e) => setSoPendentes(e.target.checked)} />
            Só devolvidas, pendentes de resposta ({todas.filter((s) => s.pendente_com).length})
          </label>
        </div>

        <div style={styles.statsGrupo}>
          <div style={styles.stat}>
            <div style={styles.statNumero}>{solicitacoes.length}</div>
            <div style={styles.statLabel}>TOTAL</div>
          </div>
          {window.SolicitacoesProdutoStore.STATUS_LIST.map((status) => {
            const count = solicitacoes.filter((s) => s.status === status).length;
            return (
              <div key={status} style={styles.stat}>
                <div style={{ ...styles.statNumero, color: statusCores[status] }}>{count}</div>
                <div style={styles.statLabel}>{status.replace(/_/g, ' ').toUpperCase()}</div>
              </div>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div style={styles.loadingContainer}>⏳ Carregando…</div>
      ) : solicitacoes.length === 0 ? (
        <div style={styles.emptyState}>
          <div style={styles.emptyIcon}>📋</div>
          <div style={styles.emptyTitle}>Nenhuma solicitação</div>
          <div style={styles.emptyText}>Não há solicitações de produto com os filtros aplicados</div>
        </div>
      ) : (
        <div style={styles.tabelaContainer}>
          <table className="tab-cruz" style={styles.tabela}>
            <thead>
              <tr style={styles.theadTr}>
                <th style={styles.th}>SOLICITAÇÃO</th>
                <th style={styles.th}>TIPO</th>
                <th style={styles.th}>CÓDIGO</th>
                <th style={styles.th}>CLIENTE</th>
                <th style={styles.th}>SOLICITANTE</th>
                <th style={styles.th}>STATUS</th>
                <th style={styles.th}>DATA</th>
                <th style={styles.th}>AÇÕES</th>
              </tr>
            </thead>
            <tbody>
              {solicitacoes.map((sol) => (
                <React.Fragment key={sol.id}>
                <tr style={{ ...styles.tbodyTr, borderBottom: 'none' }}>
                  <td style={{ ...styles.td, fontWeight: 600 }}>{sol.numero_solicitacao}</td>
                  <td style={styles.td}>{tiposLabel[sol.tipo_equipamento]}</td>
                  <td style={styles.td}>{sol.categoria_sku || '—'}</td>
                  <td style={styles.td}>{sol.cliente_nome}</td>
                  <td style={styles.td}>{sol.solicitante_nome}</td>
                  <td style={styles.td}>
                    <div style={{ ...styles.badge, background: statusCores[sol.status] }}>
                      {sol.status.replace(/_/g, ' ').toUpperCase()}
                    </div>
                    {sol.pendente_com && window.SolPendenciaFaixa && <div style={{ marginTop: 4 }}><window.SolPendenciaFaixa sol={sol} compacta /></div>}
                  </td>
                  <td style={styles.td}>{new Date(sol.data_criacao).toLocaleDateString('pt-BR')}</td>
                  <td style={styles.td}>
                    <div style={styles.acoesCell}>
                      <button
                        onClick={() => onAbrirClick(sol.id)}
                        style={styles.btnLink}
                      >
                        ABRIR
                      </button>
                      {podeExcluir && (
                        <button
                          onClick={() => onExcluirClick(sol)}
                          style={styles.btnIconTrash}
                          title="Excluir solicitação"
                          aria-label="Excluir solicitação"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                <tr style={styles.tbodyTr}>
                  <td colSpan={8} style={{ ...styles.td, paddingTop: 0 }}>
                    <SolEtapas etapas={window.SolProdTimeline.etapasDoCiclo(sol, eventosPorSol ? (eventosPorSol[sol.id] || []) : null)} />
                  </td>
                </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const SP_FOTOS = ['Foto principal', 'Foto das laterais do produto', 'Foto do verso do produto'];

function NovaView({ onSalvar, onCancelar, user }) {
  const S = window.SolicitacoesProdutoStore;
  const [form, setForm] = React.useState({
    tipo_cadastro: 'pecas',
    tipo_equipamento: 'elevador',
    categoria_sku: '',
    solicitante_nome: user.nome || 'Usuário',
    solicitante_email: user.email || '',
    avisar_email: '', // quem da Engenharia será avisado(a) — obrigatório
    descricao_inicial: '',
    observacoes_comercial: '',
    fornecedor_contato: '',
    link_produto: '',
    foiPedidoCliente: false,
    cliente_nome: '',
    cliente_industria: '',
    cliente_contato: '',
    dc: {},
    anexos: [],
  });

  const [erros, setErros] = React.useState({});
  const [enviandoAnexo, setEnviandoAnexo] = React.useState(false);
  // Todos os anexos desta solicitação nova caem na mesma pasta temporária —
  // a solicitação ainda não tem id (só existe depois do insert).
  const pastaTempRef = React.useRef(S._pastaTemp());

  const [prefixos, setPrefixos] = React.useState((S.CATEGORIAS_SKU || []).map((c) => ({ prefixo: c.valor, qtd: 0, geracao: true, descricao: c.label.split('—')[1] ? c.label.split('—')[1].trim() : '' })));
  React.useEffect(() => {
    let vivo = true;
    S.listarPrefixosCodigo().then((l) => { if (vivo && l.length) setPrefixos(l); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  const prefixoEscolhido = prefixos.find((p) => p.prefixo === form.categoria_sku);
  const pecas = form.tipo_cadastro === 'pecas';
  const dc = form.dc;
  const setDc = (k, v) => setForm((s) => ({ ...s, dc: { ...s.dc, [k]: v } }));
  const familias = pecas ? S.FAMILIAS_PECAS : S.FAMILIAS_INSUMO;

  function _validar() {
    const novosErros = {};
    if (!form.descricao_inicial) novosErros.descricao_inicial = 'Explique o que você precisa';
    if (!window.SolProdTimeline.escolhaValida(window.SolProdTimeline.ENGENHARIA, form.avisar_email)) novosErros.avisar_email = 'Escolha quem da Engenharia deve ser avisado(a)';
    setErros(novosErros);
    return Object.keys(novosErros).length === 0;
  }

  async function _salvar() {
    if (!_validar()) return;
    await onSalvar(form);
  }

  async function _enviarArquivos(files, slot) {
    setEnviandoAnexo(true);
    try {
      for (const file of files) {
        const anexo = await S.uploadAnexo(file, pastaTempRef.current);
        if (slot) anexo.slot = slot;
        setForm((s) => ({ ...s, anexos: [...s.anexos, anexo] }));
      }
    } catch (err) {
      alert('Erro ao enviar anexo: ' + (err.message || err));
    } finally {
      setEnviandoAnexo(false);
    }
  }

  async function _onAnexoChange(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length) await _enviarArquivos(files, null);
  }

  async function _onFotoChange(slot, e) {
    const file = (e.target.files || [])[0];
    e.target.value = '';
    if (!file) return;
    const antigo = form.anexos.find((a) => a.slot === slot);
    if (antigo) _removerAnexo(form.anexos.indexOf(antigo));
    await _enviarArquivos([file], slot);
  }

  function _removerAnexo(idx) {
    const anexo = form.anexos[idx];
    if (anexo && anexo.path) S.removerAnexo(anexo.path).catch(() => {});
    setForm((s) => ({ ...s, anexos: s.anexos.filter((_, i) => i !== idx) }));
  }

  function campoTexto(chave, rotulo, extra = {}) {
    return (
      <div style={styles.formGroup}>
        <label style={styles.label}>{rotulo} <span style={styles.opc}>(opcional)</span></label>
        {extra.ajuda && <div style={styles.ajuda}>{extra.ajuda}</div>}
        <input
          type={extra.numero ? 'number' : 'text'}
          min={extra.numero ? 0 : undefined}
          value={dc[chave] || ''}
          onChange={(e) => setDc(chave, e.target.value)}
          style={styles.input}
          placeholder={extra.placeholder}
        />
      </div>
    );
  }

  function campoLista(chave, rotulo, opcoes, ajuda) {
    return (
      <div style={styles.formGroup}>
        <label style={styles.label}>{rotulo} <span style={styles.opc}>(opcional)</span></label>
        {ajuda && <div style={styles.ajuda}>{ajuda}</div>}
        <select value={dc[chave] || ''} onChange={(e) => setDc(chave, e.target.value)} style={styles.input}>
          <option value="">Selecione…</option>
          {opcoes.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>
    );
  }

  return (
    <div style={styles.viewContainer}>
      <div style={styles.formContainer}>
        <div style={styles.formTitle}>NOVA SOLICITAÇÃO DE PRODUTO</div>
        <div style={{ fontSize: '12px', color: 'var(--fg2)', marginBottom: '16px' }}>
          Aqui entram os produtos que <b>ainda não fornecemos</b>. Só <b>Tipo</b> e <b>O que você precisa</b> são obrigatórios — todo o resto é opcional (inclusive o código, o site de referência e o Part Number),
          mas quanto mais você informar (site de referência, fotos, marca, modelo, contato do cliente), mais fácil é para a Engenharia e a Compra.
          Dados fiscais, NCM e código são preenchidos depois pelo setor responsável.
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>Tipo de cadastro *</label>
          <div style={styles.segRow}>
            {S.TIPOS_CADASTRO.map((t) => (
              <label key={t.valor} style={{ ...styles.segOpt, ...(form.tipo_cadastro === t.valor ? styles.segOptOn : {}) }}>
                <input
                  type="radio"
                  name="tipo_cadastro"
                  checked={form.tipo_cadastro === t.valor}
                  onChange={() => setForm((s) => ({ ...s, tipo_cadastro: t.valor, dc: { ...s.dc, familia: '' } }))}
                  style={{ marginRight: '8px' }}
                />
                <b>{t.label}</b>
                <div style={styles.ajuda}>{t.ajuda}</div>
              </label>
            ))}
          </div>
        </div>

        <div style={styles.formRow}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Tipo de Equipamento *</label>
            <select
              value={form.tipo_equipamento}
              onChange={(e) => setForm({ ...form, tipo_equipamento: e.target.value })}
              style={styles.input}
            >
              <option value="elevador">Elevador</option>
              <option value="escada_rolante">Escada Rolante</option>
              <option value="esteira">Esteira</option>
            </select>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Código <span style={styles.opc}>(opcional)</span></label>
            <div style={styles.ajuda}>Só o prefixo (ex.: VPER). O número é gerado na publicação: o próximo livre no Omie.</div>
            <select
              value={form.categoria_sku}
              onChange={(e) => setForm({ ...form, categoria_sku: e.target.value })}
              style={styles.input}
            >
              <option value="">Ainda não sei</option>
              {prefixos.map((p) => (
                <option key={p.prefixo} value={p.prefixo}>
                  {p.prefixo}{p.descricao ? ' — ' + p.descricao : ''}{p.qtd ? ' (' + p.qtd + ' ativos)' : ''}
                </option>
              ))}
            </select>
            {prefixoEscolhido && !prefixoEscolhido.geracao && (
              <div style={styles.ajuda}>Este prefixo ainda não tem geração automática: a Engenharia informa o código completo na Ficha Técnica.</div>
            )}
          </div>
        </div>

        <div style={styles.secaoTitulo}>Cabeçalho do produto</div>

        <div style={styles.formGroup}>
          <label style={styles.label}>O que você precisa? *</label>
          <textarea
            value={form.descricao_inicial}
            onChange={(e) => setForm({ ...form, descricao_inicial: e.target.value })}
            style={{ ...styles.textarea, borderColor: erros.descricao_inicial ? 'var(--vp-danger)' : '' }}
            placeholder="Explique com suas palavras o que é o produto e pra que serve — não precisa ser técnico, a Engenharia completa os detalhes depois."
          />
          {erros.descricao_inicial && <div style={styles.erro}>{erros.descricao_inicial}</div>}
        </div>

        {campoTexto('descricao_comercial', 'Descrição (nome comercial)', { ajuda: 'Nome comercial conforme sairá na nota' })}
        {pecas && campoTexto('referencia', 'Referência', { ajuda: 'Qual equipamento o produto pode ser utilizado' })}

        <div style={styles.formRow}>
          {pecas && campoTexto('marca', 'Marca do produto')}
          {campoTexto('modelo', 'Modelo / Part Number')}
        </div>
        <div style={styles.formRow}>
          {campoLista('unidade', 'Unidade de medida', S.UNIDADES)}
          {campoLista('familia', 'Família do produto (sugerida)', familias)}
        </div>

        <div style={styles.secaoTitulo}>Aplicação do produto</div>
        <div style={styles.formGroup}>
          <label style={styles.label}>Função / Finalidade <span style={styles.opc}>(opcional)</span></label>
          <textarea value={dc.funcao || ''} onChange={(e) => setDc('funcao', e.target.value)} style={styles.textarea} />
        </div>
        {campoTexto('material', 'Material de composição')}

        <div style={styles.secaoTitulo}>Referências e contatos</div>
        <div style={styles.formRow}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Site de referência da peça (opcional)</label>
            <div style={styles.ajuda}>Link do fabricante, catálogo, marketplace… ajuda muito a Compra a achar a peça.</div>
            <input
              type="text"
              value={form.link_produto}
              onChange={(e) => setForm({ ...form, link_produto: e.target.value })}
              style={styles.input}
              placeholder="https://…"
            />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Contato do fornecedor (opcional)</label>
            <div style={styles.ajuda}>Nome, telefone, e-mail — o que você já tiver</div>
            <input
              type="text"
              value={form.fornecedor_contato}
              onChange={(e) => setForm({ ...form, fornecedor_contato: e.target.value })}
              style={styles.input}
            />
          </div>
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>Observações / detalhes adicionais (opcional)</label>
          <textarea
            value={form.observacoes_comercial}
            onChange={(e) => setForm({ ...form, observacoes_comercial: e.target.value })}
            style={styles.textarea}
            placeholder="Qualquer informação a mais que possa ajudar"
          />
        </div>
        {pecas && campoTexto('serie', 'Nº de série / ID TAG do equipamento')}

        <div style={styles.secaoTitulo}>Dados complementares</div>
        <div style={styles.formRow}>
          {campoLista('compra', 'Local de compra do produto', S.LOCAIS_COMPRA)}
          {campoTexto('leadtime', 'Lead time (dias)', { ajuda: 'Dias para o material chegar na VP', numero: true })}
        </div>
        <div style={styles.formGroup}>
          <label style={styles.label}>Característica <span style={styles.opc}>(opcional)</span></label>
          <textarea value={dc.caracteristica || ''} onChange={(e) => setDc('caracteristica', e.target.value)} style={styles.textarea} />
        </div>
        <div style={styles.formRow}>
          {campoTexto('part_number', 'Part Number')}
          {campoTexto('cor', 'Cor')}
        </div>
        {campoLista('aplicacao', 'Aplicação', S.APLICACOES)}

        <div style={styles.secaoTitulo}>Fotos do produto</div>
        <div style={{ fontSize: '12px', color: 'var(--fg2)', marginBottom: '10px' }}>
          Opcional, mas a foto principal ajuda muito a identificar a peça.
        </div>
        <div style={styles.fotosGrid}>
          {SP_FOTOS.map((nome, i) => {
            const a = form.anexos.find((x) => x.slot === nome);
            return (
              <div key={nome}>
                <label style={styles.label}>{i + 1}. {nome}</label>
                <input type="file" accept="image/*" disabled={enviandoAnexo} onChange={(e) => _onFotoChange(nome, e)} />
                {a && (
                  <div>
                    <img src={a.url} alt={nome} style={styles.fotoPrev} />
                    <button type="button" onClick={() => _removerAnexo(form.anexos.indexOf(a))} style={{ border: 'none', background: 'none', color: 'var(--vp-danger)', cursor: 'pointer', fontSize: '12px' }}>remover</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ ...styles.formGroup, marginTop: '20px' }}>
          <label style={styles.label}>Outras imagens ou PDFs do produto (opcional)</label>
          <input type="file" accept="image/*,.pdf" multiple onChange={_onAnexoChange} disabled={enviandoAnexo}/>
          {enviandoAnexo && <div style={{ fontSize: '12px', color: 'var(--fg2)', marginTop: '6px' }}>Enviando…</div>}
          {form.anexos.filter((a) => !a.slot).length > 0 && (
            <div style={{ marginTop: '8px' }}>
              {form.anexos.map((a, idx) => a.slot ? null : (
                <div key={a.path} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', padding: '4px 0' }}>
                  <span>{a.tipo === 'imagem' ? '🖼️' : '📄'}</span>
                  <a href={a.url} target="_blank" style={{ color: 'var(--vp-info)' }}>{a.nome}</a>
                  <button type="button" onClick={() => _removerAnexo(idx)} style={{ border: 'none', background: 'none', color: 'var(--vp-danger)', cursor: 'pointer' }}>remover</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={styles.formGroup}>
          <label style={{ ...styles.label, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.foiPedidoCliente}
              onChange={(e) => setForm({ ...form, foiPedidoCliente: e.target.checked })}
            />
            Foi um pedido de um cliente específico?
          </label>
        </div>

        {form.foiPedidoCliente && (
          <div style={{ padding: '12px', background: 'var(--vp-gray-50)', borderRadius: '4px', marginBottom: '16px' }}>
            <div style={styles.formRow}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Cliente (opcional)</label>
                <input
                  type="text"
                  value={form.cliente_nome}
                  onChange={(e) => setForm({ ...form, cliente_nome: e.target.value })}
                  style={styles.input}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Indústria (opcional)</label>
                <input
                  type="text"
                  value={form.cliente_industria}
                  onChange={(e) => setForm({ ...form, cliente_industria: e.target.value })}
                  style={styles.input}
                />
              </div>
            </div>
            <div style={styles.formRow}>
              <div style={styles.formGroup}>
                <label style={styles.label}>WhatsApp do cliente (opcional)</label>
                <div style={styles.ajuda}>A Engenharia pode chamar o cliente para entender melhor a aplicação.</div>
                <input
                  type="text"
                  value={dc.cliente_whatsapp || ''}
                  onChange={(e) => setDc('cliente_whatsapp', e.target.value)}
                  style={styles.input}
                  placeholder="(DDD) 9 0000-0000"
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Outro contato do cliente (opcional)</label>
                <div style={styles.ajuda}>E-mail, telefone fixo…</div>
                <input
                  type="text"
                  value={form.cliente_contato}
                  onChange={(e) => setForm({ ...form, cliente_contato: e.target.value })}
                  style={styles.input}
                />
              </div>
            </div>
          </div>
        )}

        <div style={styles.secaoTitulo}>Validação comercial — responsável pela solicitação</div>
        <div style={styles.formRow}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Solicitante *</label>
            <input
              type="text"
              value={form.solicitante_nome}
              onChange={(e) => setForm({ ...form, solicitante_nome: e.target.value })}
              style={styles.input}
            />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>E-mail *</label>
            <input
              type="email"
              value={form.solicitante_email}
              onChange={(e) => setForm({ ...form, solicitante_email: e.target.value })}
              style={styles.input}
            />
          </div>
        </div>
        {campoLista('estoque_min', 'Sugestão de estoque mínimo', S.ESTOQUE_MIN)}
        {dc.estoque_min && (
          <div style={styles.formGroup}>
            <label style={styles.label}>Justifique a sugestão de estoque mínimo <span style={styles.opc}>(opcional)</span></label>
            <textarea value={dc.estoque_min_justif || ''} onChange={(e) => setDc('estoque_min_justif', e.target.value)} style={styles.textarea} />
          </div>
        )}

        <div style={styles.secaoTitulo}>Quem da Engenharia deve ser avisado(a)?</div>
        <div style={styles.formGroup}>
          <label style={styles.label}>Avisar por WhatsApp *</label>
          <div style={styles.ajuda}>A pessoa escolhida recebe a mensagem de que há uma Ficha Técnica a criar. Quem criar a ficha pode ser outra pessoa da Engenharia.</div>
          <select
            value={form.avisar_email}
            onChange={(e) => setForm({ ...form, avisar_email: e.target.value })}
            style={{ ...styles.input, ...(erros.avisar_email ? { borderColor: 'var(--vp-danger)' } : {}) }}
          >
            <option value="">Escolha uma pessoa…</option>
            {window.SolProdTimeline.ENGENHARIA.map((p) => <option key={p.email} value={p.email}>{p.nome}</option>)}
          </select>
          {erros.avisar_email && <div style={{ color: 'var(--vp-danger)', fontSize: 12, marginTop: 4 }}>{erros.avisar_email}</div>}
        </div>

        <div style={styles.formActions}>
          <button onClick={onCancelar} style={styles.btnSecondary}>
            CANCELAR
          </button>
          <button onClick={_salvar} style={styles.btnPrimary} disabled={enviandoAnexo}>
            ENVIAR PARA ENGENHARIA
          </button>
        </div>
      </div>
    </div>
  );
}

/* Linha do tempo REAL da solicitação: cada linha vem de `solicitacao_produto_eventos` (gravada no momento do fato, com o
   usuário logado como autor). "Foi avisado" e "executou" são pessoas diferentes e aparecem separados. */
function SolLinhaDoTempo({ solicitacao, irParaFicha }) {
  const [eventos, setEventos] = React.useState(null);
  const [erro, setErro] = React.useState('');
  React.useEffect(() => {
    let vivo = true;
    setErro('');
    window.SolicitacoesProdutoStore.listarEventos(solicitacao.id)
      .then((l) => { if (vivo) setEventos(window.SolProdTimeline.ordenar(l)); })
      .catch((e) => { if (vivo) { setEventos([]); setErro(e.message || String(e)); } });
    return () => { vivo = false; };
  }, [solicitacao.id, solicitacao.status, solicitacao.data_atualizacao]);

  const fmt = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <div style={{ ...styles.detalheSection, marginTop: 16 }}>
      <div style={styles.detalheSectionTitle}>LINHA DO TEMPO</div>
      {eventos === null && <div style={styles.detalheText}>⏳ Carregando…</div>}
      {erro && <div style={{ color: 'var(--vp-danger)', fontSize: 12 }}>Não consegui ler a linha do tempo: {erro}</div>}
      {eventos && !erro && eventos.length === 0 && <div style={styles.detalheText}>Nenhum registro ainda.</div>}
      {eventos && eventos.map((ev) => (
        <div key={ev.id} style={{ display: 'flex', gap: 12, padding: '6px 0', borderBottom: '1px solid var(--border)', alignItems: 'baseline' }}>
          <div style={{ minWidth: 130, fontSize: 12, fontWeight: 600, color: 'var(--fg2)' }}>{fmt(ev.criado_em)}</div>
          <div style={{ fontSize: 13 }}>
            {window.SolProdTimeline.frase(ev)}
            {ev.tipo === 'ficha_criada' && solicitacao.ficha_tecnica_id && (
              <> — <button onClick={() => irParaFicha(solicitacao.ficha_tecnica_id)} style={styles.btnLink}>abrir ficha</button></>
            )}
            {ev.detalhe && ev.detalhe.origem === 'reconstruido' && (
              <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--fg2)' }} title="Registro anterior à linha do tempo, reconstruído dos dados que já existiam">(reconstruído)</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function DetalheView({ solicitacao, loading, onVoltar, onAtualizar, user, setRoute, setSubsel }) {
  // Navegação padrão do projeto (setSubsel + setRoute vindos do App), sem PopStateEvent manual.
  const irParaFicha = (fichaId) => {
    if (setSubsel && setRoute) { setSubsel(fichaId); setRoute('ficha-tecnica'); return; }
    if (window.VpRouter) { window.VpRouter.navigate('ficha-tecnica', fichaId); window.dispatchEvent(new PopStateEvent('popstate')); }
  };
  if (loading || !solicitacao) {
    return <div style={styles.loadingContainer}>⏳ Carregando…</div>;
  }

  const [edicao, setEdicao] = React.useState(false);
  const [form, setForm] = React.useState({
    especificacoes_completas: solicitacao.especificacoes_completas || {},
    desenho_url: solicitacao.desenho_url || '',
    complementos_descobertos: solicitacao.complementos_descobertos || '',
  });

  const statusCores = SP_STATUS_CORES;

  async function _iniciarAnalise() {
    if (!confirm('Iniciar análise desta solicitação?')) return;
    try {
      await window.SolicitacoesProdutoStore.iniciarAnalise(solicitacao.id);
      onAtualizar({});
      alert('Análise iniciada!');
    } catch (e) {
      alert('Erro: ' + e.message);
    }
  }

  async function _salvarAnalise() {
    try {
      await window.SolicitacoesProdutoStore.marcarPronto(
        solicitacao.id,
        form.especificacoes_completas,
        form.desenho_url,
        form.complementos_descobertos
      );
      onAtualizar({});
      setEdicao(false);
      alert('Análise salva e marcada como pronta!');
    } catch (e) {
      alert('Erro: ' + e.message);
    }
  }

  async function _converterEmFicha() {
    if (!window.FT || !window.FTStore) {
      alert('Módulo de Ficha Técnica não está carregado. Recarregue a página e tente novamente.');
      return;
    }
    if (!confirm('Converter esta solicitação em uma nova Ficha Técnica?')) return;
    try {
      const state = window.FT.freshState();
      state.identificacao.nomeProduto = solicitacao.cliente_nome
        ? `${solicitacao.tipo_equipamento} — ${solicitacao.cliente_nome}`
        : solicitacao.tipo_equipamento;
      state.identificacao.descricaoComercial = solicitacao.descricao_inicial || '';
      // Antes só nome e descrições passavam e a Engenharia redigitava o resto (auditoria de 11/10). Agora também:
      // categoria (tipo de equipamento), especificações levantadas (entram na descrição técnica, que é pública na ficha —
      // por isso contato do fornecedor, link do produto e dados do cliente NÃO são copiados) e a imagem anexada → foto/desenho.
      state.identificacao.categoriaProduto = solicitacao.tipo_equipamento || '';
      const specs = solicitacao.especificacoes_completas;
      const linhasSpec = (specs && typeof specs === 'object' && !Array.isArray(specs))
        ? Object.entries(specs).filter(([, v]) => v != null && String(v).trim() !== '').map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
        : [];
      state.identificacao.descricaoTecnica = [solicitacao.complementos_descobertos || '', linhasSpec.length ? 'Especificações:\n' + linhasSpec.join('\n') : '']
        .filter(Boolean).join('\n\n');

      const copiarImagem = async (url, slot) => {
        try {
          const blob = await (await fetch(url)).blob();
          if (!/^image\//.test(blob.type)) return false;
          const dataURL = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
          const { path } = await window.FTImg.compressAndUpload(dataURL, { fichaId: state.__id, tipo: slot, nomeProduto: state.identificacao.nomeProduto });
          state.midia[slot] = path;
          return true;
        } catch (e) { console.warn('[Solicitação→Ficha] imagem não copiada', slot, e); return false; }
      };
      let semImagem = false;
      if (window.FTImg) {
        const imgAnexo = (solicitacao.anexos || []).find((a) => a && a.tipo === 'imagem' && a.url);
        if (imgAnexo && !(await copiarImagem(imgAnexo.url, 'foto'))) semImagem = true;
        if (solicitacao.desenho_url && !(await copiarImagem(solicitacao.desenho_url, 'desenho'))) semImagem = true;
      }

      const rec = await window.FTStore.createDraft(state);
      await window.SolicitacoesProdutoStore.converterEmFicha(solicitacao.id, rec.id);
      onAtualizar({});
      const familia = solicitacao.categoria_sku ? ` Prefixo do código: ${solicitacao.categoria_sku} — na publicação o sistema usa o próximo número livre no Omie (ou informe o Código do Produto completo).` : '';
      alert('Ficha técnica criada!' + familia + (semImagem ? '\nA imagem anexada não pôde ser copiada — anexe a foto na ficha.' : '') + '\nQuando terminar a ficha, escolha na própria edição quem da Importação deve ser avisado(a).\nAbrindo editor…');
      irParaFicha(rec.id);
    } catch (e) {
      alert('Erro ao converter em ficha técnica: ' + e.message);
    }
  }

  return (
    <div style={styles.viewContainer}>
      <div style={styles.detalheHeader}>
        <div>
          <div style={styles.detalheNum}>{solicitacao.numero_solicitacao}</div>
          <div style={{ ...styles.badge, background: statusCores[solicitacao.status], marginTop: 8 }}>
            {solicitacao.status.replace(/_/g, ' ').toUpperCase()}
          </div>
        </div>
        <button onClick={onVoltar} style={styles.btnSecondary}>
          ← VOLTAR
        </button>
      </div>

      <div style={styles.detalheGrid}>
        <div style={styles.detalheSection}>
          <div style={styles.detalheSectionTitle}>INFORMAÇÕES COMERCIAIS</div>
          {solicitacao.cliente_nome && (
            <div style={styles.detalheRow}>
              <div style={styles.detalheLabel}>Cliente:</div>
              <div style={styles.detalheValue}>
                {solicitacao.cliente_nome}
                {solicitacao.cliente_industria ? ` (${solicitacao.cliente_industria})` : ''}
              </div>
            </div>
          )}
          {solicitacao.cliente_contato && (
            <div style={styles.detalheRow}>
              <div style={styles.detalheLabel}>Contato do cliente:</div>
              <div style={styles.detalheValue}>{solicitacao.cliente_contato}</div>
            </div>
          )}
          {solicitacao.fornecedor_contato && (
            <div style={styles.detalheRow}>
              <div style={styles.detalheLabel}>Contato do fornecedor:</div>
              <div style={styles.detalheValue}>{solicitacao.fornecedor_contato}</div>
            </div>
          )}
          {solicitacao.link_produto && (
            <div style={styles.detalheRow}>
              <div style={styles.detalheLabel}>Site de referência:</div>
              <div style={styles.detalheValue}>
                <a href={solicitacao.link_produto} target="_blank" style={styles.btnLink}>{solicitacao.link_produto}</a>
              </div>
            </div>
          )}
          {(() => {
            const d = solicitacao.dados_cadastro || {};
            const ROT = [['descricao_comercial', 'Descrição comercial'], ['referencia', 'Referência'], ['marca', 'Marca'], ['modelo', 'Modelo / Part Number'],
              ['part_number', 'Part Number'], ['unidade', 'Unidade'], ['familia', 'Família sugerida'], ['funcao', 'Função / Finalidade'], ['material', 'Material'],
              ['serie', 'Nº de série / ID TAG'], ['compra', 'Local de compra'], ['leadtime', 'Lead time (dias)'], ['caracteristica', 'Característica'],
              ['cor', 'Cor'], ['aplicacao', 'Aplicação'], ['estoque_min', 'Estoque mínimo sugerido'], ['estoque_min_justif', 'Justificativa do estoque']];
            const wa = String(d.cliente_whatsapp || '').replace(/\D/g, '');
            return (
              <>
                {solicitacao.tipo_cadastro && (
                  <div style={styles.detalheRow}>
                    <div style={styles.detalheLabel}>Tipo de cadastro:</div>
                    <div style={styles.detalheValue}>{solicitacao.tipo_cadastro === 'insumo' ? 'Insumo, consumo, matéria-prima ou ativo' : 'Peças e equipamentos'}</div>
                  </div>
                )}
                {d.cliente_whatsapp && (
                  <div style={styles.detalheRow}>
                    <div style={styles.detalheLabel}>WhatsApp do cliente:</div>
                    <div style={styles.detalheValue}>
                      {wa.length >= 10
                        ? <a href={'https://wa.me/' + (wa.length <= 11 ? '55' + wa : wa)} target="_blank" style={styles.btnLink}>{d.cliente_whatsapp}</a>
                        : d.cliente_whatsapp}
                    </div>
                  </div>
                )}
                {ROT.filter(([k]) => d[k]).map(([k, r]) => (
                  <div key={k} style={styles.detalheRow}>
                    <div style={styles.detalheLabel}>{r}:</div>
                    <div style={styles.detalheValue}>{d[k]}</div>
                  </div>
                ))}
              </>
            );
          })()}
          <div style={styles.detalheRow}>
            <div style={styles.detalheLabel}>Solicitante:</div>
            <div style={styles.detalheValue}>{solicitacao.solicitante_nome} ({solicitacao.solicitante_email})</div>
          </div>
          <div style={styles.detalheRow}>
            <div style={styles.detalheLabel}>Tipo:</div>
            <div style={styles.detalheValue}>{solicitacao.tipo_equipamento}</div>
          </div>
          <div style={styles.detalheRow}>
            <div style={styles.detalheLabel}>Código (prefixo):</div>
            <div style={styles.detalheValue}>{solicitacao.categoria_sku || '—'}</div>
          </div>
          <div style={styles.detalheRow}>
            <div style={styles.detalheLabel}>Data:</div>
            <div style={styles.detalheValue}>{new Date(solicitacao.data_criacao).toLocaleString('pt-BR')}</div>
          </div>
        </div>

        <div style={styles.detalheSection}>
          <div style={styles.detalheSectionTitle}>DESCRIÇÃO INICIAL</div>
          <div style={styles.detalheText}>{solicitacao.descricao_inicial}</div>
          {solicitacao.observacoes_comercial && (
            <>
              <div style={styles.detalheSectionTitle}>OBSERVAÇÕES</div>
              <div style={styles.detalheText}>{solicitacao.observacoes_comercial}</div>
            </>
          )}
          {(solicitacao.anexos || []).length > 0 && (
            <>
              <div style={styles.detalheSectionTitle}>ANEXOS</div>
              {solicitacao.anexos.map((a) => (
                <div key={a.path || a.url} style={{ padding: '4px 0' }}>
                  <a href={a.url} target="_blank" style={styles.btnLink}>
                    {a.tipo === 'imagem' ? '🖼️' : '📄'} {a.nome}
                  </a>
                </div>
              ))}
            </>
          )}
        </div>

        {solicitacao.status !== 'novo' && (
          <div style={styles.detalheSection}>
            <div style={styles.detalheSectionTitle}>ANÁLISE DE ENGENHARIA</div>
            <div style={styles.detalheRow}>
              <div style={styles.detalheLabel}>Engenheiro:</div>
              <div style={styles.detalheValue}>{solicitacao.engenheiro_responsavel || '—'}</div>
            </div>
            <div style={styles.detalheRow}>
              <div style={styles.detalheLabel}>Iniciada em:</div>
              <div style={styles.detalheValue}>
                {solicitacao.data_inicio_analise ? new Date(solicitacao.data_inicio_analise).toLocaleString('pt-BR') : '—'}
              </div>
            </div>
            {solicitacao.complementos_descobertos && (
              <>
                <div style={styles.detalheSectionTitle}>COMPLEMENTOS DESCOBERTOS</div>
                <div style={styles.detalheText}>{solicitacao.complementos_descobertos}</div>
              </>
            )}
            {solicitacao.desenho_url && (
              <>
                <div style={styles.detalheSectionTitle}>DESENHO</div>
                <a href={solicitacao.desenho_url} target="_blank" style={styles.btnLink}>
                  VER DESENHO
                </a>
              </>
            )}
          </div>
        )}
      </div>

      {window.NcmValidationCard && (solicitacao.ficha_tecnica_id
        ? <window.NcmValidationCard fichaId={solicitacao.ficha_tecnica_id} solicitacao={solicitacao} onMudou={() => onAtualizar && onAtualizar({})} />
        : <div style={{ margin: '8px 0', padding: '8px 12px', border: '1px dashed #9ca3af', borderRadius: 4, fontSize: 12, color: '#374151' }}>⚪ O NCM é definido na Ficha Técnica; a Importação o valida lá.</div>)}

      <SolLinhaDoTempo solicitacao={solicitacao} irParaFicha={irParaFicha} />

      {solicitacao.status === 'novo' && (
        <div style={styles.formActions}>
          <button onClick={_iniciarAnalise} style={styles.btnPrimary}>
            INICIAR ANÁLISE
          </button>
        </div>
      )}

      {solicitacao.status === 'em_analise' && !edicao && (
        <div style={styles.formActions}>
          <button onClick={() => setEdicao(true)} style={styles.btnPrimary}>
            EDITAR ANÁLISE
          </button>
        </div>
      )}

      {solicitacao.status === 'pronto' && (
        <div style={styles.formActions}>
          <button onClick={_converterEmFicha} style={styles.btnPrimary}>
            CONVERTER EM FICHA TÉCNICA
          </button>
        </div>
      )}

      {solicitacao.status === 'convertido_em_ficha' && solicitacao.ficha_tecnica_id && (
        <div style={styles.formActions}>
          <button
            onClick={() => irParaFicha(solicitacao.ficha_tecnica_id)}
            style={styles.btnPrimary}
          >
            ABRIR FICHA TÉCNICA
          </button>
        </div>
      )}

      {edicao && (
        <div style={styles.formContainer}>
          <div style={styles.formTitle}>EDITAR ANÁLISE</div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Complementos Descobertos</label>
            <textarea
              value={form.complementos_descobertos}
              onChange={(e) => setForm({ ...form, complementos_descobertos: e.target.value })}
              style={styles.textarea}
              placeholder="O que faltava e foi descoberto"
            />
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>URL do Desenho</label>
            <input
              type="text"
              value={form.desenho_url}
              onChange={(e) => setForm({ ...form, desenho_url: e.target.value })}
              style={styles.input}
              placeholder="https://..."
            />
          </div>

          <div style={styles.formActions}>
            <button onClick={() => setEdicao(false)} style={styles.btnSecondary}>
              CANCELAR
            </button>
            <button onClick={_salvarAnalise} style={styles.btnPrimary}>
              SALVAR E MARCAR COMO PRONTO
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { padding: '20px', maxWidth: '1400px', margin: '0 auto', fontFamily: 'sans-serif' },
  header: { marginBottom: '30px' },
  breadcrumb: { fontSize: '11px', color: 'var(--fg2)', fontWeight: 600, textTransform: 'uppercase', marginBottom: '8px' },
  title: { fontSize: '28px', fontWeight: 700, marginBottom: '8px' },
  subtitle: { fontSize: '13px', color: 'var(--fg2)', lineHeight: 1.5 },
  viewContainer: { background: 'var(--bg)', borderRadius: '8px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },

  titleSection: { borderBottom: 'none' },
  toolbar: { display: 'flex', gap: '12px', marginBottom: '20px', justifyContent: 'space-between', alignItems: 'center' },

  btnPrimary: { padding: '10px 20px', background: 'var(--vp-yellow)', color: 'var(--vp-black)', border: 'none', borderRadius: '4px', fontWeight: 600, cursor: 'pointer', fontSize: '12px' },
  btnSecondary: { padding: '10px 20px', background: 'var(--border)', color: 'var(--fg1)', border: 'none', borderRadius: '4px', fontWeight: 600, cursor: 'pointer', fontSize: '12px' },
  btnLink: { color: 'var(--vp-info)', textDecoration: 'none', fontWeight: 600, cursor: 'pointer', fontSize: '12px', background: 'none', border: 'none', padding: 0 },
  btnDanger: { padding: '10px 20px', background: 'var(--vp-danger)', color: 'var(--vp-white)', border: 'none', borderRadius: '4px', fontWeight: 600, cursor: 'pointer', fontSize: '12px' },
  acoesCell: { display: 'flex', gap: '10px', alignItems: 'center' },
  btnIconTrash: { background: 'none', border: 'none', cursor: 'pointer', fontSize: '15px', padding: '2px 4px', lineHeight: 1 },

  modalShroud: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modalBox: { background: 'var(--bg)', borderRadius: '8px', width: '460px', maxWidth: '92vw', padding: '22px', boxShadow: '0 10px 40px rgba(0,0,0,0.25)' },
  modalTitle: { fontSize: '16px', fontWeight: 700, marginBottom: '14px' },
  modalInfo: { background: 'var(--vp-gray-50)', border: '1px solid var(--border)', borderRadius: '4px', padding: '10px 12px', marginBottom: '14px', fontSize: '12px' },
  modalWarn: { background: 'var(--vp-warning-tint)', border: '1px solid var(--vp-warning)', borderRadius: '4px', padding: '10px 12px', marginBottom: '14px', fontSize: '12px', color: 'var(--vp-warning-ink)' },
  modalText: { fontSize: '13px', color: 'var(--fg2)', lineHeight: 1.5, marginBottom: '14px' },
  modalCheckboxRow: { display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', marginBottom: '18px', cursor: 'pointer' },
  modalActions: { display: 'flex', gap: '10px', justifyContent: 'flex-end' },

  filtros: { display: 'flex', gap: '16px', marginBottom: '20px', alignItems: 'flex-end', flexWrap: 'wrap' },
  filtroGrupo: { display: 'flex', flexDirection: 'column', gap: '6px' },
  filtroLabel: { fontSize: '11px', fontWeight: 600, color: 'var(--fg2)', textTransform: 'uppercase' },
  filtroSelect: { padding: '8px 12px', border: '1px solid var(--border-strong)', borderRadius: '4px', fontSize: '12px' },

  statsGrupo: { display: 'flex', gap: '16px', marginLeft: 'auto' },
  stat: { textAlign: 'center' },
  statNumero: { fontSize: '18px', fontWeight: 700 },
  statLabel: { fontSize: '10px', color: 'var(--fg2)', fontWeight: 600, marginTop: '4px' },

  loadingContainer: { textAlign: 'center', padding: '40px', fontSize: '14px', color: 'var(--fg2)' },
  emptyState: { textAlign: 'center', padding: '40px' },
  emptyIcon: { fontSize: '40px', marginBottom: '12px' },
  emptyTitle: { fontSize: '16px', fontWeight: 700, marginBottom: '6px' },
  emptyText: { fontSize: '13px', color: 'var(--fg2)' },

  tabelaContainer: { overflowX: 'auto', marginTop: '20px' },
  tabela: { width: '100%', borderCollapse: 'collapse', fontSize: '12px' },
  theadTr: { background: 'var(--vp-gray-50)', borderBottom: '2px solid var(--border)' },
  th: { padding: '12px', textAlign: 'left', fontWeight: 600, color: 'var(--fg2)', textTransform: 'uppercase', fontSize: '10px' },
  tbodyTr: { borderBottom: '1px solid var(--border)', '&:hover': { background: 'var(--vp-gray-50)' } },
  td: { padding: '12px', verticalAlign: 'top' },
  badge: { display: 'inline-block', padding: '4px 8px', borderRadius: '4px', color: 'var(--vp-white)', fontSize: '10px', fontWeight: 600 },

  formContainer: { background: 'var(--vp-gray-50)', padding: '20px', borderRadius: '8px', marginTop: '20px' },
  formTitle: { fontSize: '16px', fontWeight: 700, marginBottom: '20px' },
  formGroup: { marginBottom: '20px' },
  formRow: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' },
  label: { display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--fg1)', marginBottom: '6px' },
  input: { width: '100%', padding: '8px 12px', border: '1px solid var(--border-strong)', borderRadius: '4px', fontSize: '13px', fontFamily: 'monospace' },
  textarea: { width: '100%', padding: '8px 12px', border: '1px solid var(--border-strong)', borderRadius: '4px', fontSize: '13px', minHeight: '80px', fontFamily: 'monospace', resize: 'vertical' },
  opc: { fontWeight: 400, color: 'var(--fg2)' },
  ajuda: { fontSize: '11px', color: 'var(--fg2)', fontWeight: 400, marginBottom: '4px' },
  secaoTitulo: { fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--fg1)', borderBottom: '1px solid var(--border)', paddingBottom: '6px', margin: '8px 0 14px' },
  segRow: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
  segOpt: { flex: '1 1 240px', border: '1px solid var(--border-strong)', borderRadius: '6px', padding: '10px 12px', cursor: 'pointer', fontSize: '13px' },
  segOptOn: { borderColor: 'var(--vp-yellow)', background: 'var(--vp-warning-tint)' },
  fotosGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' },
  fotoPrev: { width: '100%', height: '110px', objectFit: 'cover', borderRadius: '6px', marginTop: '6px', border: '1px solid var(--border)' },
  erro: { fontSize: '11px', color: 'var(--vp-danger)', marginTop: '4px' },
  formActions: { display: 'flex', gap: '12px', marginTop: '20px', justifyContent: 'flex-end' },

  detalheHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '30px', borderBottom: '1px solid var(--border)', paddingBottom: '20px' },
  detalheNum: { fontSize: '20px', fontWeight: 700 },
  detalheGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' },
  detalheSection: { background: 'var(--vp-gray-50)', padding: '16px', borderRadius: '8px' },
  detalheSectionTitle: { fontSize: '12px', fontWeight: 700, color: 'var(--fg1)', textTransform: 'uppercase', marginBottom: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '8px' },
  detalheRow: { display: 'grid', gridTemplateColumns: '120px 1fr', gap: '12px', marginBottom: '12px', fontSize: '12px' },
  detalheLabel: { fontWeight: 600, color: 'var(--fg2)' },
  detalheValue: { color: 'var(--fg1)' },
  detalheText: { fontSize: '12px', color: 'var(--fg1)', lineHeight: 1.6, whiteSpace: 'pre-wrap', wordWrap: 'break-word' },
};
