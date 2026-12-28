/* ============================================================
   cadastro-instaladores.jsx — Cadastros · Empresas Instaladoras
   Cadastro raso de empresas parceiras (mesma tabela parceiros_instaladores
   usada pela Homologação em RH Operacional) + colaboradores (pessoa
   física) de cada empresa. Não mexe em certificações/documentos —
   isso é RH Operacional → Homologação de Instaladores.
   ============================================================ */

/* Valor em R$ só para quem está em VpValores.PODEM (mesma regra de Clientes, Leads, Vendas e Metas). Trava de tela. */
function CIValor(v) {
  return window.VpValores.eu() ? window.OmiePagamentosStore.fmtMoeda(v) : window.VpValores.PLACEHOLDER_TXT;
}

/* status_master de dossier_obra (STATUS_FLOW em dossier-store.js) — usado
   só pra classificar cada obra vinculada nos 3 baldes da aba Obras. */
const CI_OBRA_CONCLUIDA = new Set(['Entregue', 'Manutenção preventiva']);

function CadastroInstaladoresPage({ setRoute, setSubsel }) {
  const [empresas, setEmpresas] = React.useState(null);
  const [selected, setSelected] = React.useState(null);
  const [colaboradores, setColaboradores] = React.useState([]);
  const [obras, setObras] = React.useState(null);
  const [showEmpresaModal, setShowEmpresaModal] = React.useState(false);
  const [editingEmpresa, setEditingEmpresa] = React.useState(null);
  const [showColaboradorModal, setShowColaboradorModal] = React.useState(false);
  const [editingColaborador, setEditingColaborador] = React.useState(null);
  const [search, setSearch] = React.useState('');
  const [estatisticas, setEstatisticas] = React.useState({});
  const [pagamentosPorEmpresa, setPagamentosPorEmpresa] = React.useState({});
  const [pagamentosPorObra, setPagamentosPorObra] = React.useState({});
  const [naoVinculados, setNaoVinculados] = React.useState(null);
  const [ultimoSync, setUltimoSync] = React.useState(null);
  const [docsPorEmpresa, setDocsPorEmpresa] = React.useState({});
  React.useEffect(() => {
    window.RHHomologacao.resumoDocumentosPorEmpresa().then(setDocsPorEmpresa).catch(() => setDocsPorEmpresa({}));
  }, []);
  const [sincronizando, setSincronizando] = React.useState(false);
  const [versao, setVersao] = React.useState(0);
  const [pessoaPlanilha, setPessoaPlanilha] = React.useState(null);

  const reloadEmpresas = React.useCallback(() => {
    window.RHHomologacao.listarMontadores().then(setEmpresas).catch(() => setEmpresas([]));
  }, []);
  React.useEffect(() => { reloadEmpresas(); }, [reloadEmpresas]);
  React.useEffect(() => {
    window.RHHomologacao.estatisticasTodasEmpresas().then(setEstatisticas).catch(() => setEstatisticas({}));
  }, []);

  const reloadPagamentos = React.useCallback(() => {
    window.OmiePagamentosStore?.resumoPorEmpresa().then(setPagamentosPorEmpresa).catch(() => setPagamentosPorEmpresa({}));
    window.OmiePagamentosStore?.ultimoSync().then(setUltimoSync).catch(() => setUltimoSync(null));
  }, []);
  React.useEffect(() => { reloadPagamentos(); }, [reloadPagamentos]);

  const sincronizarOmie = async () => {
    setSincronizando(true);
    try {
      const r = await window.OmiePagamentosStore.sincronizar();
      const falhas = (r.falhas || []).length;
      window.toast?.(`Pagamentos atualizados — ${r.titulos_gravados} título(s) do Omie.`
        + (falhas ? ` O Omie não respondeu para ${falhas} empresa(s) ou pessoa(s).` : ''), falhas ? 'warning' : 'success');
    } catch (e) {
      window.toast?.('Erro ao sincronizar com o Omie: ' + e.message, 'error');
    } finally {
      setSincronizando(false);
      reloadPagamentos(); // o que foi gravado aparece mesmo quando o Omie falha
      if (selected && obras) reloadPagamentosDaEmpresa(selected.id, obras);
      setVersao((v) => v + 1); // idem na planilha
    }
  };

  /* Empresa aberta agora: resposta que chegar de outra (clique rápido, rede lenta) é descartada. */
  const empresaAtual = React.useRef(null);

  const reloadColaboradores = React.useCallback(async (empresaId) => {
    const list = await window.RHHomologacao.listarColaboradoresPorEmpresa(empresaId);
    if (empresaAtual.current === empresaId) setColaboradores(list);
  }, []);

  const reloadObras = React.useCallback(async (empresaId) => {
    setObras(null);
    setNaoVinculados(null);
    const list = await window.RHHomologacao.listarHierarquiaClientesDoInstalador(empresaId);
    if (empresaAtual.current !== empresaId) return;
    setObras(list);
    reloadPagamentosDaEmpresa(empresaId, list);
  }, []);

  const reloadPagamentosDaEmpresa = (empresaId, list) => {
    const vale = (set) => (v) => { if (empresaAtual.current === empresaId) set(v); };
    const dossierIds = list.flatMap(({ obras: os }) => os.map((o) => o.id));
    window.OmiePagamentosStore?.resumoPorDossier(dossierIds).then(vale(setPagamentosPorObra)).catch(() => vale(setPagamentosPorObra)({}));
    window.OmiePagamentosStore?.naoVinculadosPorEmpresa(empresaId).then(vale(setNaoVinculados)).catch(() => vale(setNaoVinculados)(null));
  };

  const selectEmpresa = async (emp) => {
    empresaAtual.current = emp.id;
    setColaboradores([]); // nunca deixa a equipe da empresa anterior sob o título da nova
    setSelected(emp);
    if (window.VpRouter) window.VpRouter.navigate('cadastro-instaladores', emp.id);
    await Promise.all([reloadColaboradores(emp.id), reloadObras(emp.id)]);
  };

  /* Deep link direto (vindo da Central de Decisões — "Ver documento" de uma
     decisão de montador, tabela parceiros_instaladores — ou de um link
     compartilhado): essa página nunca recebia `subsel` de app.jsx, então o
     2º segmento da URL (/cadastro-instaladores/<id>) era escrito mas nunca
     lido — "Ver documento" abria a lista sem abrir a empresa certa. Lê a
     URL de verdade (não um snapshot de render) quando a lista termina de
     carregar, que é quando o `pushState` já aconteceu. */
  const [idUrl] = window.useRotaId('cadastro-instaladores');
  React.useEffect(() => {
    if (!empresas) return;
    if (idUrl === 'planilha') {
      if (selected) { setSelected(null); setColaboradores([]); setObras(null); }
      return;
    }
    // Voltar/Avançar do navegador: a URL sem id fecha a empresa aberta.
    if (!idUrl) {
      if (selected) { setSelected(null); setColaboradores([]); setObras(null); }
      return;
    }
    if (selected && selected.id === idUrl) return;
    const emp = empresas.find((e) => e.id === idUrl);
    if (emp) selectEmpresa(emp);
    else window.toast?.('Empresa instaladora não encontrada (pode ter sido excluída).', 'warning');
  }, [empresas, idUrl]);

  const abrirObra = (obraId) => {
    setSubsel && setSubsel(obraId);
    setRoute && setRoute('dossier-obra');
  };

  const excluirEmpresa = async (emp) => {
    if (!window.confirm(`Excluir a empresa "${emp.nome}"? Isso não pode ser desfeito.`)) return;
    try {
      await window.RHHomologacao.excluirMontador(emp.id);
      window.toast?.('Empresa excluída.', 'success');
      if (selected?.id === emp.id) { setSelected(null); setColaboradores([]); setObras(null); if (window.VpRouter) window.VpRouter.navigate('cadastro-instaladores', null); }
      reloadEmpresas();
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  const excluirColab = async (col) => {
    if (!window.confirm(`Excluir o colaborador "${col.nome_completo}"?`)) return;
    try {
      await window.RHHomologacao.excluirColaborador(col.id);
      window.toast?.('Colaborador excluído.', 'success');
      reloadColaboradores(selected.id);
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  const desvincularObra = async (obra) => {
    if (!window.confirm('Desvincular esta empresa deste equipamento/obra?')) return;
    try {
      await window.RHHomologacao.desvincularDaObra(selected.id, obra.id);
      window.toast?.('Vínculo removido.', 'success');
      reloadObras(selected.id);
    } catch (e) { window.toast?.('Erro: ' + e.message, 'error'); }
  };

  if (empresas === null) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const planilha = idUrl === 'planilha';
  const irPara = (id) => window.VpRouter && window.VpRouter.navigate('cadastro-instaladores', id);

  const filtered = empresas.filter((e) => {
    const q = search.toLowerCase();
    return !q || (e.nome || '').toLowerCase().includes(q) || (e.cnpj || '').includes(q);
  });

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule" />Cadastros · Empresas Instaladoras</div>
          <h1 className="page-head__title">Empresas Instaladoras</h1>
          <p className="page-head__sub">Cadastro completo dos parceiros de instalação — dados da empresa e colaboradores. Certificações e vencimento de documentos ficam em RH Operacional → Homologação de Instaladores.</p>
        </div>
        <div className="page-head__r">
          <div className="seg" role="group" aria-label="Modo de visualização">
            <button className={!planilha ? 'is-active' : ''} onClick={() => irPara(null)} aria-pressed={!planilha}><Icon.grid size={14} /> Cartões</button>
            <button className={planilha ? 'is-active' : ''} onClick={() => irPara('planilha')} aria-pressed={planilha}><Icon.list size={14} /> Planilha</button>
          </div>
          <div className="stack" style={{ alignItems: 'flex-end', gap: 4 }}>
            <Button variant="outline" icon="refresh" onClick={sincronizarOmie} disabled={sincronizando}>
              {sincronizando ? 'Sincronizando…' : 'Atualizar pagamentos (Omie)'}
            </Button>
            {ultimoSync?.concluido_em && (
              <span className="small muted">
                Última sinc.: {new Date(ultimoSync.concluido_em).toLocaleString('pt-BR')}
                {ultimoSync.erro ? ` · ⚠️ ${ultimoSync.erro}` : ''}
              </span>
            )}
          </div>
          <Button variant="primary" icon="plus" onClick={() => { setEditingEmpresa(null); setShowEmpresaModal(true); }}>Nova empresa</Button>
        </div>
      </div>

      {planilha ? (
        <window.InstaladoresPlanilha recarregar={versao} onEditarPessoa={setPessoaPlanilha} onAbrirEmpresa={irPara} />
      ) : (<React.Fragment>
      <input className="input" style={{ marginBottom: 14 }} placeholder="Buscar por nome ou CNPJ…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="small muted" style={{ marginBottom: 10 }}>{filtered.length} empresa(s) encontrada(s)</div>

      <div className="grid-3" style={{ gap: 20 }}>
        <Card title="Empresas Instaladoras" sub={`${empresas.length} registros`}>
          <div className="stack" style={{ gap: 12 }}>
            {filtered.length === 0 && (
              <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--fg3)', fontSize: 13 }}>
                Nenhuma empresa encontrada.
              </div>
            )}
            {filtered.map((e) => (
              <div key={e.id} style={{
                background: selected?.id === e.id ? "var(--vp-gray-50)" : "#fff",
                border: "1px solid " + (selected?.id === e.id ? "#000" : "var(--border)"),
                padding: 14,
                cursor: "pointer",
                position: "relative",
              }} onClick={() => selectEmpresa(e)}>
                <span style={{ position: "absolute", top: 0, left: 0, width: 24, height: 3, background: "var(--vp-yellow)" }} />
                <div className="row sb">
                  <div>
                    <div className="cell-main" style={{ fontSize: 14 }}>{e.nome}</div>
                    <div className="cell-sub">{e.id} · {e.cnpj || '—'}</div>
                  </div>
                  <div className="row gap-1">
                    <Button variant="ghost" size="sm" icon="edit" title="Editar" onClick={(ev) => { ev.stopPropagation(); setEditingEmpresa(e); setShowEmpresaModal(true); }} />
                    <Button variant="ghost" size="sm" icon="trash" title="Excluir" onClick={(ev) => { ev.stopPropagation(); excluirEmpresa(e); }} />
                  </div>
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg3)', marginTop: 6 }}>
                  {e.email || e.telefone || '—'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 8, display: 'flex', gap: 12, borderTop: '1px solid var(--border)', paddingTop: 6, flexWrap: 'wrap' }}>
                  <span>👥 Funcionários: <b>{estatisticas[e.id]?.funcionarios ?? 0}</b></span>
                  <span>🛗 Elevadores: <b>{estatisticas[e.id]?.elevadores ?? 0}</b></span>
                  {docsPorEmpresa[e.id] && docsPorEmpresa[e.id].vencido > 0 && (
                    <a href="/rh/rh-homologacao" title="Abrir a Homologação de Instaladores" onClick={(ev) => { ev.stopPropagation(); ev.preventDefault(); window.pcpIrParaUrl && window.pcpIrParaUrl('/rh/rh-homologacao'); }}
                      style={{ color: 'var(--vp-danger)', fontWeight: 600, textDecoration: 'none' }}>
                      ⚠ {docsPorEmpresa[e.id].vencido} doc(s) vencido(s)
                    </a>
                  )}
                  <span>
                    💰 Pagamentos: {pagamentosPorEmpresa[e.id] ? (
                      <b>{CIValor(pagamentosPorEmpresa[e.id].valorPago)} pago · {CIValor(pagamentosPorEmpresa[e.id].valorTotal)} previsto</b>
                    ) : <b>—</b>}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {selected ? (
          <Card title={`Colaboradores · ${selected.nome}`} sub={`${colaboradores.length} pessoa(s)`}
            action={<Button variant="outline" size="sm" icon="plus" onClick={() => { setEditingColaborador(null); setShowColaboradorModal(true); }}>Novo colaborador</Button>}>
            <div className="stack" style={{ gap: 8 }}>
              {colaboradores.length === 0 && (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--fg3)', fontSize: 13 }}>
                  Nenhum colaborador cadastrado.
                </div>
              )}
              {colaboradores.map((col) => (
                <div key={col.id} className="row sb" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 10 }}>
                  <div>
                    <div className="cell-main" style={{ fontSize: 13 }}>{col.nome_completo}</div>
                    <div className="cell-sub">{col.cpf || col.cnh || '—'}{col.status && col.status !== 'Ativo' ? ` · ${col.status}` : ''}</div>
                  </div>
                  <div className="row gap-1">
                    <Button variant="ghost" size="sm" icon="edit" onClick={() => { setEditingColaborador(col); setShowColaboradorModal(true); }} />
                    <Button variant="ghost" size="sm" icon="trash" title="Excluir" onClick={() => excluirColab(col)} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed var(--border)', color: 'var(--fg3)', fontSize: 13, padding: '60px 20px', textAlign: 'center' }}>
            Selecione uma empresa à esquerda pra ver/gerenciar os colaboradores.
          </div>
        )}

        {selected ? (
          <Card title="Clientes atendidos" sub={obras ? `${obras.length} cliente(s)` : 'Carregando…'}>
            <CIHierarquiaClientes clientes={obras} onAbrir={abrirObra} onDesvincular={desvincularObra} pagamentosPorObra={pagamentosPorObra} />
            {naoVinculados && naoVinculados.itens.length > 0 && (
              <div style={{ marginTop: 16, padding: 10, background: '#fff8e6', border: '1px solid #f0d787', borderRadius: 4, fontSize: 12 }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  ⚠️ {CIValor(naoVinculados.valorTotal)} no Omie pra este fornecedor sem obra vinculada aqui no sistema
                  {' '}(por isso a soma acima do card não bate com a soma das obras abaixo):
                </div>
                <div className="stack" style={{ gap: 2 }}>
                  {naoVinculados.itens.map((it) => (
                    <div key={it.texto} className="row sb" style={{ color: 'var(--fg3)' }}>
                      <span>{it.texto}</span>
                      <span>{CIValor(it.valorPago)} pago · {CIValor(it.valorTotal)} previsto</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed var(--border)', color: 'var(--fg3)', fontSize: 13, padding: '60px 20px', textAlign: 'center' }}>
            Selecione uma empresa pra ver quais clientes ela atendeu e o que montou em cada um.
          </div>
        )}
      </div>
      </React.Fragment>)}

      {pessoaPlanilha && (
        <ModalColaborador
          empresaId={pessoaPlanilha.empresa_id}
          initialData={pessoaPlanilha}
          isEdit
          onClose={() => setPessoaPlanilha(null)}
          onSaved={() => setVersao((v) => v + 1)}
        />
      )}

      {showEmpresaModal && (
        <ModalNovoMontador
          initialData={editingEmpresa}
          isEdit={!!editingEmpresa}
          onClose={() => setShowEmpresaModal(false)}
          onSaved={async () => {
            await reloadEmpresas();
            setVersao((v) => v + 1);
            if (selected && editingEmpresa && selected.id === editingEmpresa.id) {
              const full = await window.RHHomologacao.obterMontador(selected.id);
              setSelected(full);
            }
          }}
        />
      )}

      {showColaboradorModal && selected && (
        <ModalColaborador
          empresaId={selected.id}
          initialData={editingColaborador}
          isEdit={!!editingColaborador}
          onClose={() => setShowColaboradorModal(false)}
          onSaved={() => reloadColaboradores(selected.id)}
        />
      )}
    </div>
  );
}

const COL_ENDERECO_EMPTY = {
  endereco_logradouro: '', endereco_complemento: '', endereco_bairro: '',
  endereco_cep: '', endereco_cidade: '', endereco_estado: '',
};

function ModalColaborador({ empresaId, initialData, isEdit, onClose, onSaved }) {
  const [f, setF] = React.useState(() => ({
    nome_completo: '', cpf: '', rg: '', cnh: '', tipo_vinculo: '', status: 'Ativo', observacao: '',
    nacionalidade: '', estado_civil: '', profissao: '',
    ...COL_ENDERECO_EMPTY,
    ...(initialData || {}),
  }));
  const [saving, setSaving] = React.useState(false);
  const [temContato, setTemContato] = React.useState(false);
  React.useEffect(() => {
    window.InstaladoresPlanilhaStore.temCamposContato().then(setTemContato)
      .catch((e) => window.toast?.('Não foi possível conferir os campos de contato: ' + e.message, 'warning'));
  }, []);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const setField = (k) => (v) => set(k, v);

  const save = async () => {
    if (!f.nome_completo.trim()) return window.toast('Nome é obrigatório.', 'warning');
    const dados = { ...f, empresa_id: empresaId };
    if (temContato) {
      dados.email = (f.email || '').trim() || null;
      dados.whatsapp = (f.whatsapp || '').trim() || null;
      dados.funcao = f.funcao || window.InstaladoresPlanilhaCalc.funcaoDe(f);
      if (dados.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email)) return window.toast('E-mail inválido.', 'warning');
    }
    setSaving(true);
    try {
      await window.RHHomologacao.salvarColaborador(dados);
      window.toast(isEdit ? 'Colaborador atualizado!' : 'Colaborador criado!', 'success');
      onSaved?.();
      onClose();
    } catch (err) {
      window.toast('Erro: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const fld = (label, key, type = 'text', ph = '') => (
    <div className="stack" style={{ gap: 4 }}>
      <label className="up-eyebrow muted">{label}</label>
      <input className="input" type={type} value={f[key] || ''} onChange={(e) => set(key, e.target.value)} placeholder={ph} />
    </div>
  );

  return (
    <Modal title={isEdit ? `Editar colaborador · ${f.nome_completo}` : 'Novo Colaborador'} onClose={onClose} width={560}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant="primary" onClick={save} disabled={saving}>{saving ? 'Salvando…' : (isEdit ? 'Salvar alterações' : 'Criar colaborador')}</Button>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {fld('Nome completo *', 'nome_completo', 'text', 'Nome do colaborador')}
        <div className="grid-3" style={{ gap: 12 }}>
          {fld('CPF', 'cpf')}
          {fld('RG', 'rg')}
          {fld('CNH', 'cnh')}
        </div>
        <div className="grid-2" style={{ gap: 12 }}>
          {temContato
            ? <PIField label="Função"><PISelect value={f.funcao || window.InstaladoresPlanilhaCalc.funcaoDe(f) || ''} onChange={setField('funcao')} options={window.InstaladoresPlanilhaCalc.FUNCOES} /></PIField>
            : fld('Tipo de vínculo', 'tipo_vinculo', 'text', 'Proprietário ou Sócio = responsável legal')}
          <PIField label="Status"><PISelect value={f.status} onChange={setField('status')} options={['Ativo', 'Inativo', 'A_CONFIRMAR']} /></PIField>
        </div>
        {temContato && (
          <div className="grid-2" style={{ gap: 12 }}>
            {fld('E-mail', 'email', 'email')}
            {fld('WhatsApp', 'whatsapp', 'tel', '(11) 99999-9999')}
          </div>
        )}
        <div className="grid-3" style={{ gap: 12 }}>
          {fld('Nacionalidade', 'nacionalidade', 'text', 'brasileiro(a)')}
          {fld('Estado civil', 'estado_civil', 'text', 'casado(a)')}
          {fld('Profissão', 'profissao', 'text', 'empresário(a)')}
        </div>
        <div>
          <h4 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>Endereço</h4>
          <CadEnderecoFields form={f} set={setField} />
        </div>
        <div className="stack" style={{ gap: 4 }}>
          <label className="up-eyebrow muted">Observações</label>
          <textarea className="input" rows={2} value={f.observacao || ''} onChange={(e) => set('observacao', e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

/* Status de cada obra dentro da árvore do cliente. Quando dá pra saber o
   progresso real do Diário de Obra / Acompanhamento de Obra (flags
   datados que o Montador envia pelo link fixo, ponderados pelos pesos
   de "não commitar/AcompanhamentoObra.md",
   window.AcompanhamentoObraStore.resumoProgresso — trocado de
   InstalacaoChecklistStore em 04/09), usa ele — é mais fiel que o
   status_master genérico (ex.: dois equipamentos podem estar os dois
   com status_master="Instalação" mas um já com itens concluídos e o
   outro com zero, ver achado de 01/09). Sem link do diário gerado
   ainda (checklist.criado===false), cai pro status_master puro (mesma
   classificação de antes). */
function CIObraStatusBadge({ statusMaster, checklist, pagamento }) {
  const concluida = CI_OBRA_CONCLUIDA.has(statusMaster);
  if (checklist && checklist.criado) {
    if (checklist.pct >= 100) {
      /* "Obra Concluída" (Trilha B, 01/09) = instalação 100% E as
         parcelas do contrato que cobre este dossiê já estão 100% pagas —
         sem contrato vinculado ou com parcela pendente, fica no estado
         intermediário "Instalação concluída". */
      if (pagamento && pagamento.temContrato && pagamento.tudoPago) {
        return <span style={{ fontSize: 11, fontWeight: 600, color: '#00aa00' }}>🏁 Obra Concluída</span>;
      }
      if (pagamento && pagamento.temContrato && !pagamento.tudoPago) {
        return <span style={{ fontSize: 11, fontWeight: 600, color: '#cc7700' }}>Instalação concluída · pagamento pendente</span>;
      }
      return <span style={{ fontSize: 11, fontWeight: 600, color: '#00aa00' }}>Concluída · 100%</span>;
    }
    return <span style={{ fontSize: 11, fontWeight: 600, color: '#cc7700' }}>Instalando — {checklist.pct}%</span>;
  }
  if (statusMaster === 'Instalação') return <span style={{ fontSize: 11, fontWeight: 600, color: '#999' }}>Não iniciado</span>;
  const instalando = statusMaster === 'Instalação';
  const cor = concluida ? '#00aa00' : instalando ? '#cc7700' : '#999';
  const label = concluida ? 'Concluída' : instalando ? 'Instalando agora' : (statusMaster || '—');
  return <span style={{ fontSize: 11, fontWeight: 600, color: cor }}>{label}</span>;
}

function CIFmtData(iso) { return iso ? new Date(iso).toLocaleDateString('pt-BR') : '—'; }

/* Barra comparativa "dinheiro pago" (amarelo) × "progresso físico da
   obra" (traço preto) — pedido do usuário 04/09: dar uma cara de
   gráfico ao card, e deixar visualmente óbvio quando o pago passou do
   traço (pagou adiantado) ou o traço passou do amarelo (obra andou
   mais que o pagamento, marco batido pede atenção do supervisor). */
function CIBarraPagoProgresso({ pctPago, checklist }) {
  if (!checklist || !checklist.criado) return null;
  const pctObra = checklist.pct || 0;
  return (
    <div style={{ padding: '8px 10px 6px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--fg3)', marginBottom: 3, fontWeight: 600 }}>
        <span>💰 Pago {pctPago}%</span>
        <span>🏗️ Obra {pctObra}%</span>
      </div>
      <div style={{ position: 'relative', height: 8, background: '#eee', borderRadius: 4, overflow: 'visible' }}>
        <div style={{ position: 'absolute', inset: 0, width: Math.min(pctPago, 100) + '%', background: 'var(--vp-yellow, #f5c518)', borderRadius: 4 }} />
        <div title={`Progresso físico: ${pctObra}%`} style={{ position: 'absolute', top: -2, bottom: -2, left: `calc(${Math.min(pctObra, 100)}% - 1px)`, width: 2, background: '#333', borderRadius: 1 }} />
      </div>
    </div>
  );
}

/* Regra de negócio do usuário (04/09): todo contrato de instalação tem
   SEMPRE 4 parcelas — Entrada (sinal), 50%, 75%, 100% — mesmo que
   alguma ainda não tenha sido lançada no Omie. A tabela sempre mostra
   as 4 linhas; o que faltar aparece vazio/pendente, nunca some. Se por
   algum motivo houver mais de 4 títulos vinculados (raro), os extras
   aparecem depois com numeração genérica em vez de sumir dado real. */
const CI_PARCELA_LABELS = ['Entrada (sinal)', '2ª parcela', '3ª parcela', '4ª parcela'];

/* "Planilhinha" de parcelas do card de obra (04/09) — cada título do
   Omie vinculado a este dossier vira 1 linha, listrada de amarelo
   quando paga. Junto vem a barra comparativa e, quando faz sentido, um
   aviso: dinheiro à frente do progresso físico (alerta) ou obra bateu
   marco que o pagamento ainda não alcançou (sugestão — nunca some
   automaticamente: precisa do aval do supervisor). */
function CITabelaPagamentos({ pagamento, checklist }) {
  const fmt = CIValor;
  if (!pagamento) {
    return <div className="small muted" style={{ marginTop: 4 }}>Valor da instalação: — · Pago: —%</div>;
  }
  const parcelasReais = pagamento.parcelas || [];
  const totalLinhas = Math.max(CI_PARCELA_LABELS.length, parcelasReais.length);
  const linhas = Array.from({ length: totalLinhas }, (_, i) => parcelasReais[i] || null);
  const alerta = window.OmiePagamentosStore?.comparaPagoComProgresso(pagamento.pctPago, checklist);
  return (
    <div style={{ marginTop: 8, border: '1px solid var(--border)', borderRadius: 4, overflow: 'hidden', fontSize: 11 }} onClick={(ev) => ev.stopPropagation()}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', background: 'var(--vp-gray-50)', borderBottom: '1px solid var(--border)', fontWeight: 700 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icon.dollar size={12} /> Valor da instalação</span>
        <span>{fmt(pagamento.valorTotal)}</span>
      </div>
      <div>
        {linhas.map((p, i) => {
          /* Parcial = já tem baixa no Omie (valorPago > 0) mas o título
             ainda não fechou (pago === false, sobra valorAPagar) — antes
             disso existir (10/09), esse caso virava "—" como se nada
             tivesse sido pago; agora mostra o valor real já recebido. */
          const parcial = p && !p.pago && p.valorPago > 0;
          return (
            <div key={p?.chave || `vazia-${i}`} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '5px 10px',
              background: p?.pago ? '#fff8d6' : parcial ? '#fffbe0' : '#fff',
              borderBottom: i < linhas.length - 1 ? '1px solid var(--border)' : 'none',
              opacity: p ? 1 : 0.55,
            }}>
              <span style={{ flex: '0 0 90px', color: 'var(--fg3)' }}>{CI_PARCELA_LABELS[i] || `${i + 1}ª parcela`}</span>
              <span style={{ flex: '0 0 36px', textAlign: 'right', color: 'var(--fg3)' }}>{p ? `${p.pctDoValor}%` : '—'}</span>
              <span style={{ flex: '1', textAlign: 'right', fontWeight: 600 }}>{p ? fmt(p.valor) : '—'}</span>
              <span style={{ flex: '0 0 110px', textAlign: 'right', display: 'flex', alignItems: 'center', gap: 3, justifyContent: 'flex-end', color: (p?.pago || parcial) ? '#8a6d00' : 'var(--fg3)' }}>
                {!p && <><Icon.calendar size={10} /> não lançado</>}
                {p?.pago && <><Icon.check size={10} /> {CIFmtData(p.dataPagamento)}</>}
                {p && !p.pago && (parcial ? `${fmt(p.valorPago)} pago` : <><Icon.calendar size={10} /> —</>)}
              </span>
            </div>
          );
        })}
      </div>
      <CIBarraPagoProgresso pctPago={pagamento.pctPago} checklist={checklist} />
      {alerta && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px',
          background: alerta.tipo === 'alerta' ? '#fdecec' : '#eaf2ff',
          color: alerta.tipo === 'alerta' ? '#a33333' : '#224488',
          borderTop: '1px solid var(--border)', fontWeight: 600, fontSize: 11,
        }}>
          {alerta.tipo === 'alerta' ? <Icon.warning size={12} /> : <Icon.info size={12} />}
          {alerta.texto}
        </div>
      )}
    </div>
  );
}

/* Linha de marcos técnicos (Iniciou / Guias / Cabina / Portas / Elétrica /
   Entrega) — só aparece quando o cronograma já foi criado pra essa obra
   (checklist.criado), pra não poluir a lista com "—" repetido nas obras
   que ainda nem começaram. */
function CIMarcosTecnicos({ checklist }) {
  if (!checklist || !checklist.criado) return null;
  return (
    <div className="small muted" style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
      <span>Iniciou {CIFmtData(checklist.iniciadoEm)}</span>
      {checklist.marcos.map((m) => (
        <span key={m.id}>{m.label} {m.completo ? CIFmtData(m.dataConclusao) : '—'}</span>
      ))}
    </div>
  );
}

/* "Vida da Instaladora" — Empresa (já selecionada acima) -> Cliente ->
   Equipamentos. Uma empresa pode chegar a uma obra por 3 vínculos
   diferentes (principal, roster, por equipamento) — já vêm unidos e
   deduplicados por listarHierarquiaClientesDoInstalador. */
function CIHierarquiaClientes({ clientes, onAbrir, onDesvincular, pagamentosPorObra }) {
  if (clientes === null) return <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;
  if (clientes.length === 0) return <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--fg3)', fontSize: 13 }}>Nenhum cliente vinculado a esta empresa ainda.</div>;

  return (
    <div className="stack" style={{ gap: 16 }}>
      {clientes.map(({ cliente, obras }) => (
        <div key={cliente}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>🏢 {cliente} <span className="small muted">({obras.length})</span></div>
          <div className="stack" style={{ gap: 6, marginLeft: 12 }}>
            {obras.map((o) => (
              <div key={o.id} style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 10, cursor: 'pointer' }}
                onClick={() => onAbrir(o.id)}>
                <div className="row sb" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div className="cell-main" style={{ fontSize: 13 }}>{o.numero_serie ? `Nº ${o.numero_serie}` : (o.building_name || '—')}</div>
                    {o.numero_serie && <div className="cell-sub">{o.building_name}</div>}
                    {o.montador_responsavel_nome && <div className="cell-sub">👷 {o.montador_responsavel_nome}</div>}
                  </div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <Button variant="ghost" size="sm" icon="trash" title="Desvincular"
                      onClick={(ev) => { ev.stopPropagation(); onDesvincular?.(o); }} />
                    <Icon.chevRight size={14} />
                  </div>
                </div>
                <CIMarcosTecnicos checklist={o.checklist} />
                <CITabelaPagamentos pagamento={pagamentosPorObra?.[o.id]} checklist={o.checklist} />
                <div style={{ marginTop: 8 }}>
                  <CIObraStatusBadge statusMaster={o.status_master} checklist={o.checklist} pagamento={o.pagamento} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

window.CadastroInstaladoresPage = CadastroInstaladoresPage;
