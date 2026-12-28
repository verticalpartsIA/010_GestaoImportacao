/* ============================================================
   crm.jsx — CRM: Canais, Conversão, Automação, Análise
   (Leads/Kanban ficam em comercial.jsx — este arquivo carrega DEPOIS
   dele no index.html e reaproveita comercialSb/LEAD_STATUSES expostos
   de lá, e Badge/Button/Icon/KPI/Card/StatusBadge/fmtBRL de primitives.jsx)

   Escopo decidido pelo usuário em 26/09/2026: só e-mail e WhatsApp em
   Canais (SMS/Web Push/mídias sociais ficam de fora); Conversão mostra
   origem dos leads (sem editor de landing page); Automação documenta a
   regra "Convertido -> Cliente" (não é motor de disparo em massa);
   Análise é o funil próprio do CRM (sem os relatórios de SEO/Ads/GEO
   que o RD Station Marketing tem).
   ============================================================ */

/* Leads ativos (sem os excluídos), lidos em páginas de 1000 (.range) — o PostgREST corta em 1000 linhas por consulta e,
   sem paginar, acima disso a lista truncaria em silêncio (issue #1203). Devolve { leads, erro, recarregar, atualizarLead }:
   leads === null = carregando; erro = texto quando a leitura falhou (leads fica [] — a tela mostra o erro + "Tentar de
   novo" em vez de fingir que não há leads); atualizarLead(id, patch) altera uma linha no estado local, sem recarregar. */
const LEADS_PAGINA = 1000;
function useLeadsBase() {
  const [estado, setEstado] = React.useState({ leads: null, erro: null });
  const [tentativa, setTentativa] = React.useState(0);
  React.useEffect(() => {
    let alive = true;
    setEstado({ leads: null, erro: null });
    const sb = comercialSb();
    if (!sb) { setEstado({ leads: [], erro: 'Banco de dados indisponível — recarregue a página.' }); return; }
    (async () => {
      let todos = [];
      for (let de = 0; ; de += LEADS_PAGINA) {
        // order por data e id: desempate estável, senão a paginação poderia repetir/perder linhas.
        const { data, error } = await sb.from('leads').select('*').is('excluido_em', null)
          .order('date', { ascending: false }).order('id').range(de, de + LEADS_PAGINA - 1);
        if (error) throw error;
        todos = todos.concat(data || []);
        if (!data || data.length < LEADS_PAGINA) break;
      }
      if (alive) setEstado({ leads: todos, erro: null });
    })().catch((e) => {
      if (!alive) return;
      const msg = (e && e.message) || String(e);
      setEstado({ leads: [], erro: msg });
      window.toast('Erro ao carregar leads: ' + msg, 'error');
    });
    return () => { alive = false; };
  }, [tentativa]);
  const recarregar = React.useCallback(() => setTentativa((t) => t + 1), []);
  const atualizarLead = React.useCallback((id, patch) => {
    setEstado((prev) => ({ ...prev, leads: (prev.leads || []).map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  }, []);
  return { leads: estado.leads, erro: estado.erro, recarregar, atualizarLead };
}

function CRMPageHead({ eyebrow, title, sub }) {
  return (
    <div className="page-head">
      <div className="page-head__l">
        <div className="page-head__eyebrow"><span className="vp-rule"/>{eyebrow}</div>
        <h1 className="page-head__title">{title}</h1>
        {sub ? <p className="page-head__sub">{sub}</p> : null}
      </div>
    </div>
  );
}

function CRMErro({ eyebrow, title, erro, onRetry }) {
  return (
    <div className="page fade-in">
      <CRMPageHead eyebrow={eyebrow} title={title}/>
      <Card title="Não foi possível carregar os leads">
        <p style={{ fontSize: 13, color: "var(--fg2)", margin: "0 0 12px" }}>{erro}</p>
        <Button variant="outline" size="sm" icon="refresh" onClick={onRetry}>Tentar de novo</Button>
      </Card>
    </div>
  );
}

function CRMBarra({ valor, total }) {
  return (
    <div style={{ width: 120, height: 6, background: "var(--bg2)", borderRadius: 3, overflow: "hidden" }}>
      <div style={{ width: (total ? (valor / total) * 100 : 0) + "%", height: "100%", background: "var(--vp-yellow)" }}/>
    </div>
  );
}

/* ---------- CANAIS ---------- */
function CRMCanaisPage({ setRoute, setSubsel }) {
  const { leads, erro, recarregar } = useLeadsBase();
  if (leads === null) {
    return <div className="page fade-in"><CRMPageHead eyebrow="CRM · Canais" title="Canais"/>
      <div style={{ textAlign: "center", padding: "60px 0", color: "var(--fg3)", fontSize: 13 }}>Carregando…</div></div>;
  }
  if (erro) return <CRMErro eyebrow="CRM · Canais" title="Canais" erro={erro} onRetry={recarregar}/>;
  const comContato = leads.filter((l) => l.phone || l.email);
  return (
    <div className="page fade-in">
      <CRMPageHead eyebrow="CRM · Canais" title="Canais" sub="WhatsApp e e-mail de cada lead — disparo rápido, sem sair do CRM."/>
      <Card title="Como funciona" style={{ marginBottom: 20 }}>
        <p style={{ fontSize: 13, color: "var(--fg2)", margin: 0 }}>
          O e-mail trocado com um lead já vinculado a uma cotação aparece automaticamente na Central de E-mails (Inbox) e no histórico do Lead — não duplicamos essa caixa aqui.
          O WhatsApp abre direto pelo número cadastrado, na conversa real do WhatsApp Web/App.
        </p>
      </Card>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Lead</th><th>Contato</th><th>Telefone</th><th>E-mail</th><th>Origem</th><th></th></tr></thead>
          <tbody>
            {comContato.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: "center", padding: "48px 0", color: "var(--fg3)", fontSize: 13 }}>Nenhum lead com telefone ou e-mail cadastrado ainda.</td></tr>
            ) : comContato.map((l) => {
              const link = window.waLink(l.phone, l.contact); // helper único, exposto por comercial.jsx
              return (
                <tr key={l.id} onClick={() => { setSubsel(l); setRoute("lead-detail"); }} style={{ cursor: "pointer" }}>
                  <td><div className="cell-main">{l.building}</div><div className="cell-sub">{l.id}</div></td>
                  <td>{l.contact || "—"}</td>
                  <td className="mono">{l.phone || "—"}</td>
                  <td className="mono">{l.email || "—"}</td>
                  <td><Badge variant="outline">{l.origin}</Badge></td>
                  <td>
                    {link ? (
                      <Button variant="outline" size="sm" icon="message" onClick={(ev) => { ev.stopPropagation(); window.open(link, "_blank", "noopener"); }}>WhatsApp</Button>
                    ) : <span style={{ color: "var(--fg3)", fontSize: 12 }}>Sem telefone</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- CONVERSÃO (Origem dos Leads) ---------- */
/* Preservada ao pé da letra da antiga CRMConversaoPage (26/09/2026) — só mudou de nome, pois a Fase 6B
   (issue #1556) passou a chamar "Conversão" de aba "Origem dos Leads", dentro da tela CRM › Propostas &
   Conversão (ver CRMConversaoPage, abaixo, e o painel novo em src/crm-propostas.jsx). */
function CRMOrigemLeadsPanel({ setRoute, setSubsel }) {
  const { leads, erro, recarregar } = useLeadsBase();
  if (leads === null) {
    return <div style={{ textAlign: "center", padding: "60px 0", color: "var(--fg3)", fontSize: 13 }}>Carregando…</div>;
  }
  if (erro) {
    /* Sem o <div className="page fade-in">/CRMPageHead de CRMErro: aqui já está dentro do painel de
       CRMConversaoPage, que tem seu próprio cabeçalho — repetir criaria 2 títulos na mesma tela. */
    return (
      <Card title="Não foi possível carregar os leads">
        <p style={{ fontSize: 13, color: "var(--fg2)", margin: "0 0 12px" }}>{erro}</p>
        <Button variant="outline" size="sm" icon="refresh" onClick={recarregar}>Tentar de novo</Button>
      </Card>
    );
  }
  const total = leads.length;
  const porOrigem = {};
  leads.forEach((l) => { const o = l.origin || "Não informado"; porOrigem[o] = (porOrigem[o] || 0) + 1; });
  const linhas = Object.entries(porOrigem).sort((a, b) => b[1] - a[1]);

  return (
    <React.Fragment>
      <p className="page-head__sub" style={{ margin: "0 0 16px" }}>{total + " leads capturados · de onde eles vieram"}</p>
      <div className="grid-2" style={{ marginBottom: 20, alignItems: "start" }}>
        <Card title="Fontes de captura">
          {linhas.length === 0 ? (
            <div style={{ color: "var(--fg3)", fontSize: 13, padding: "16px 0" }}>Nenhum lead cadastrado ainda.</div>
          ) : linhas.map(([origem, qtd]) => (
            <div key={origem} className="row sb" style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <span style={{ fontSize: 13 }}>{origem}</span>
              <div className="row gap-2">
                <CRMBarra valor={qtd} total={total}/>
                <b style={{ fontSize: 13, width: 24, textAlign: "right" }}>{qtd}</b>
              </div>
            </div>
          ))}
        </Card>
        <Card title="Captura automática do site">
          <p style={{ fontSize: 13, color: "var(--fg2)" }}>
            O formulário de contato de <b>verticalparts.com.br</b> já envia leads direto pra cá, via Edge Function <code>capturar-lead-verticalparts</code>.
          </p>
          <p style={{ fontSize: 12, color: "var(--fg3)" }}>
            Falta só configurar a ação de Webhook no Elementor (wp-admin) apontando pra:
          </p>
          <div className="mono" style={{ fontSize: 11, background: "var(--bg2)", padding: 8, borderRadius: 6, wordBreak: "break-all" }}>
            https://jxtqwzmpgofwctqajewt.supabase.co/functions/v1/capturar-lead-verticalparts
          </div>
        </Card>
      </div>
    </React.Fragment>
  );
}

/* Casa nova da tela (Fase 6B, issue #1556): "CRM › Propostas & Conversão" — rota preservada
   (`/crm/crm-conversao`, id `crm-conversao`, para não quebrar link/favorito), com 2 abas:
   "Propostas & SLA" (painel novo, src/crm-propostas.jsx — propostas emitidas Omie+Hub, conversão,
   SLA e tratativas; só para quem o banco libera) e "Origem dos Leads" (acima, preservada). Quem não
   tem acesso ao painel de propostas nem vê a aba — só um aviso discreto + Origem dos Leads normal. */
function CRMConversaoPage({ setRoute, setSubsel }) {
  const [modo, setModo] = React.useState('carregando'); // 'carregando' | 'gestao' | 'vendedor' | null
  React.useEffect(() => {
    let vivo = true;
    (window.CrmMetasStore ? window.CrmMetasStore.acesso() : Promise.resolve(null))
      .then((m) => { if (vivo) setModo(m || null); })
      .catch(() => { if (vivo) setModo(null); });
    return () => { vivo = false; };
  }, []);
  const [aba, setAba] = window.useRouteTab('crm-conversao', 'leads', ['leads', 'propostas', 'lead-cliente']);
  const temAcesso = modo === 'gestao' || modo === 'vendedor';
  /* Quem tem acesso e ainda não escolheu aba (link/favorito antigo, 2º segmento vazio) abre direto em
     "Propostas & SLA" — só uma vez, assim que o acesso resolve; se a pessoa já estava numa aba
     explícita (inclusive "leads"), essa escolha é respeitada. Troca pelo `setAba` do próprio
     `useRouteTab` (nunca `VpRouter.navigate` direto): `navigate()` só reescreve a URL — quem decide o
     estado React da aba é o `setTabState` de dentro do hook, que só `setAba` aciona (ver router.js,
     o comentário de `vp:navigate` em rota-pcp.js explica por quê). */
  React.useEffect(() => {
    if (!temAcesso) return;
    const loc = window.VpRouter && window.VpRouter.parseLocation();
    if (loc && loc.route === 'crm-conversao' && !loc.id) setAba('propostas');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo]);

  /* "Lead → Cliente" (27/12/2026): era a tela Automação (/crm/crm-automacao), que virou a tela Metas
     (docs/modulos/02_crm.md, 2.7). Mesmo comportamento de antes, agora como aba; vale para todos. */
  const abas = [{ key: 'leads', label: 'Origem dos Leads' }, { key: 'lead-cliente', label: 'Lead → Cliente' }];
  if (temAcesso) abas.unshift({ key: 'propostas', label: 'Propostas & SLA' });
  const painelAtivo = temAcesso && aba === 'propostas' ? 'propostas' : aba === 'lead-cliente' ? 'lead-cliente' : 'leads';

  return (
    <div className="page fade-in">
      <CRMPageHead eyebrow="CRM · Propostas & Conversão" title="Propostas & Conversão"/>
      {modo === null ? (
        <div className="cp-aviso-restrito">O painel de Propostas & SLA é restrito à gestão e aos vendedores cadastrados — aqui você só vê a Origem dos Leads.</div>
      ) : null}
      <Tabs tabs={abas} active={painelAtivo} onChange={setAba}/>
      <div style={{ marginTop: 16 }}>
        {painelAtivo === 'propostas'
          ? <window.CRMPropostasPanel modo={modo}/>
          : painelAtivo === 'lead-cliente'
          ? <CRMLeadClientePanel/>
          : <CRMOrigemLeadsPanel setRoute={setRoute} setSubsel={setSubsel}/>}
      </div>
    </div>
  );
}

/* ---------- LEAD → CLIENTE (aba de Propostas & Conversão; antes a tela Automação) ---------- */
function CRMLeadClientePanel() {
  const { leads, erro, recarregar, atualizarLead } = useLeadsBase();
  const [corrigindo, setCorrigindo] = React.useState(null);

  if (leads === null) return <div style={{ textAlign: "center", padding: "60px 0", color: "var(--fg3)", fontSize: 13 }}>Carregando…</div>;
  if (erro) return (
    <Card title="Não foi possível carregar os leads">
      <p style={{ fontSize: 13, color: "var(--fg2)", margin: "0 0 12px" }}>{erro}</p>
      <Button variant="outline" size="sm" icon="refresh" onClick={recarregar}>Tentar de novo</Button>
    </Card>
  );

  const convertidos = leads.filter((l) => l.status === "Convertido");

  const corrigir = async (lead) => {
    if (!window.CadastrosClientesStore) return window.toast("Módulo de clientes indisponível.", "error");
    setCorrigindo(lead.id);
    try {
      const clienteId = await window.CadastrosClientesStore.criarOuVincularDeLead(lead);
      if (clienteId) { window.toast("Cliente vinculado.", "success"); atualizarLead(lead.id, { cliente_id: clienteId }); }
      else window.toast("Não foi possível vincular (lead sem prédio/contato).", "warning");
    } catch (e) {
      window.toast("Erro: " + e.message, "error");
    } finally {
      setCorrigindo(null);
    }
  };

  return (
    <React.Fragment>
      <Card title="Regra ativa: Lead convertido → Cliente" style={{ marginBottom: 20 }}>
        <p style={{ fontSize: 13, color: "var(--fg2)", margin: 0 }}>
          Sempre que um lead vira <b>"Convertido"</b> — seja porque uma Proposta foi assinada, seja porque alguém mudou o status manualmente (edição ou arrastando no Kanban) —
          o sistema garante que existe um registro correspondente em <b>Cadastros → Clientes</b>, vinculando o lead a ele (<code>leads.cliente_id</code>). Não cria duplicado se já existir.
        </p>
      </Card>
      <Card title={"Leads convertidos (" + convertidos.length + ")"}>
        {convertidos.length === 0 ? (
          <div style={{ color: "var(--fg3)", fontSize: 13, padding: "16px 0" }}>Nenhum lead convertido ainda.</div>
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Lead</th><th>Contato</th><th>Vínculo com Cliente</th><th></th></tr></thead>
              <tbody>
                {convertidos.map((l) => (
                  <tr key={l.id}>
                    <td><div className="cell-main">{l.building}</div><div className="cell-sub">{l.id}</div></td>
                    <td>{l.contact || "—"}</td>
                    <td>{l.cliente_id ? <Badge variant="success" dot>Vinculado</Badge> : <Badge variant="warning" dot>Sem vínculo</Badge>}</td>
                    <td>
                      {!l.cliente_id && (
                        <Button variant="outline" size="sm" disabled={corrigindo === l.id} onClick={() => corrigir(l)}>
                          {corrigindo === l.id ? "Vinculando…" : "Vincular agora"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </React.Fragment>
  );
}

/* ---------- ANÁLISE ---------- */
function CRMAnalisePage({ setRoute, setSubsel }) {
  const { leads, erro, recarregar } = useLeadsBase();
  if (leads === null) {
    return <div className="page fade-in"><CRMPageHead eyebrow="CRM · Análise" title="Análise"/>
      <div style={{ textAlign: "center", padding: "60px 0", color: "var(--fg3)", fontSize: 13 }}>Carregando…</div></div>;
  }
  if (erro) return <CRMErro eyebrow="CRM · Análise" title="Análise" erro={erro} onRetry={recarregar}/>;
  const total = leads.length;
  const porStatus = {};
  LEAD_STATUSES.forEach((s) => { porStatus[s] = 0; });
  leads.forEach((l) => { porStatus[l.status] = (porStatus[l.status] || 0) + 1; });
  // Status fora de LEAD_STATUSES (dado antigo): sem esta linha o funil somaria menos que o total (o Kanban também tem "Outros").
  const outros = leads.filter((l) => !LEAD_STATUSES.includes(l.status)).length;
  const convertidos = porStatus["Convertido"] || 0;
  const taxaConversao = total ? Math.round((convertidos / total) * 100) : 0;

  const porOwner = {};
  leads.forEach((l) => { const o = l.owner || "Sem responsável"; porOwner[o] = (porOwner[o] || 0) + 1; });

  return (
    <div className="page fade-in">
      <CRMPageHead eyebrow="CRM · Análise" title="Análise" sub="Funil de leads — não é analytics de marketing digital (SEO, Ads, etc.)."/>
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <KPI label="Total de leads" value={total} sub="ativos" icon="flag"/>
        <KPI label="Convertidos" value={convertidos} sub="viraram cliente" icon="check"/>
        <KPI label="Taxa de conversão" value={taxaConversao + "%"} sub="do total" icon="trending"/>
        <KPI label="Sem retorno" value={porStatus["Sem retorno"] || 0} sub="perdidos" icon="x"/>
      </div>
      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card title="Funil por status">
          {LEAD_STATUSES.map((s) => (
            <div key={s} className="row sb" style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <StatusBadge status={s}/>
              <div className="row gap-2">
                <CRMBarra valor={porStatus[s]} total={total}/>
                <b style={{ fontSize: 13, width: 24, textAlign: "right" }}>{porStatus[s]}</b>
              </div>
            </div>
          ))}
          {outros > 0 ? (
            <div className="row sb" style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <Badge variant="neutral">Outros (status antigo)</Badge>
              <div className="row gap-2">
                <CRMBarra valor={outros} total={total}/>
                <b style={{ fontSize: 13, width: 24, textAlign: "right" }}>{outros}</b>
              </div>
            </div>
          ) : null}
        </Card>
        <Card title="Por responsável">
          {Object.entries(porOwner).sort((a, b) => b[1] - a[1]).map(([owner, qtd]) => (
            <div key={owner} className="row sb" style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <span style={{ fontSize: 13 }}>{owner}</span>
              <b style={{ fontSize: 13 }}>{qtd}</b>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

Object.assign(window, { CRMCanaisPage, CRMConversaoPage, CRMLeadClientePanel, CRMAnalisePage });
