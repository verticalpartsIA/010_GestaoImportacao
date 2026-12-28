/* CRM › Leads — topo e filtros comuns às três visões, e a visão "Fila". Lista e Kanban: crm-leads-visoes.jsx.
   Cálculo em crm-leads-trilha-calc.js, leitura em crm-leads-trilha-store.js, estilo em styles/crm-leads-fila.css. */

/* Valor de proposta só para a gestão, até o lead ter dono identificado (leads.owner é texto livre). */
function CLRegistrarEnvio({ linha, hoje, onFechar, onFeito }) {
  const [propostaId, setPropostaId] = React.useState(linha.proposta.id);
  const [canal, setCanal] = React.useState("");
  const [data, setData] = React.useState(hoje);
  const [gravando, setGravando] = React.useState(false);
  const [erro, setErro] = React.useState(null);

  const gravar = async () => {
    setGravando(true); setErro(null);
    try {
      await window.CrmLeadsEnvio.registrar({ propostaId, canal, data, hoje });
      window.toast("Envio registrado.", "success");
      onFeito();
    } catch (e) {
      setErro(e.message || String(e));
      setGravando(false);
    }
  };

  return (
    <Modal title="Registrar envio" width={480} onClose={gravando ? undefined : onFechar}
      footer={<>
        <Button variant="ghost" onClick={onFechar} disabled={gravando}>Cancelar</Button>
        <Button variant="primary" onClick={gravar} disabled={gravando}>{gravando ? "Registrando…" : "Registrar envio"}</Button>
      </>}>
      <div className="clf-form">
        <p>{linha.lead.building}. Nada é enviado ao cliente: isto só registra um envio que <b>você já fez</b>. A proposta passa a "Enviada" e fica travada para edição.</p>
        {linha.rascunhos.length > 1 && (
          <label>Qual versão foi enviada?
            <select className="input" value={propostaId} onChange={(e) => setPropostaId(e.target.value)}>
              {linha.rascunhos.map((p) => <option key={p.id} value={p.id}>Proposta {p.numero}{window.VpValores.eu() ? " · " + fmtBRL(Number(p.valor_total)) : ""}</option>)}
            </select>
          </label>
        )}
        <label>Por onde foi enviada?
          <select className="input" value={canal} onChange={(e) => setCanal(e.target.value)}>
            <option value="">Escolha…</option>
            {window.CrmLeadsEnvio.CANAIS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label>Data do envio
          <input className="input" type="date" max={hoje} value={data} onChange={(e) => setData(e.target.value)}/>
        </label>
        {erro && <p role="alert" className="clf-alerta">{erro}</p>}
      </div>
    </Modal>
  );
}

function CLTrilha({ t, curta }) {
  const C = window.CrmLeadsTrilhaCalc;
  return (
    <ol className={"clf-trilha" + (curta ? " clf-trilha--curta" : "") + " clf-trilha--" + t.grupo} aria-label={t.feitos + " de 8 passos feitos"}>
      {C.PASSOS.map((p, i) => (
        <li key={p} title={curta ? p : undefined} className={i < t.feitos ? "feito" : i === t.feitos && t.grupo !== "revisar" && t.grupo !== "encerrado" ? "prox" : ""}><span>{p}</span></li>
      ))}
    </ol>
  );
}

function CLValor({ t, verValor }) {
  /* Sem permissão o valor da proposta nem é lido: ter proposta já pede o borrado. */
  const temPreco = !!(t.valor || (!verValor && t.proposta));
  return <b className="clf-preco">{!temPreco ? "sem preço" : verValor ? fmtBRL(t.valor) : <window.VpValores.Oculto/>}</b>;
}

function CLParado({ t }) {
  if (t.grupo === "fechado") return <span className="clf-ok">fechado</span>;
  if (t.diasParado == null) return null;
  return <span className={t.diasParado > 60 ? "clf-alerta" : "clf-parado"}>parado há {t.diasParado} {t.diasParado === 1 ? "dia" : "dias"}</span>;
}

/* O botão do próximo passo e, em "Enviar proposta", o "Registrar envio". */
function CLAcoes({ t, ctx }) {
  const g = window.CrmLeadsTrilhaCalc.GRUPOS.find((x) => x.id === t.grupo);
  const semDestino = (t.grupo === "fornecedor" && !t.formularioId) || ((t.grupo === "preco" || t.grupo === "proposta") && !t.precificacaoId && !t.cotacao);
  return (
    <div className="clf-acoes">
      <button type="button" className={"clf-acao" + (t.grupo === "enviar" ? " clf-acao--forte" : "")} disabled={semDestino}
        onClick={(e) => { e.stopPropagation(); ctx.agir(t); }}>{g.acao}</button>
      {ctx.gestao && t.grupo === "enviar" && t.rascunhos.length > 0 && (
        <button type="button" className="clf-acao" onClick={(e) => { e.stopPropagation(); ctx.registrar(t); }}>Registrar envio</button>
      )}
    </div>
  );
}

function CLPainel({ visao, leads, todosOsLeads, filtro, setRoute, setSubsel, onExcluir, onLinhas }) {
  const [dados, setDados] = React.useState(null);
  const [erro, setErro] = React.useState(null);
  const [grupo, setGrupo] = React.useState("todos");
  const [registrar, setRegistrar] = React.useState(null);

  const carregar = () => {
    setErro(null);
    window.CrmLeadsTrilhaStore.carregar().then(setDados).catch((e) => setErro(e.message || String(e)));
  };
  React.useEffect(() => { carregar(); }, []);
  /* Entrega à página o que está na tela, para o Exportar. */
  const paraExportar = React.useRef({ linhas: [], verValorDe: () => false });
  React.useEffect(() => { if (onLinhas) onLinhas(paraExportar.current); });

  if (erro) {
    return (
      <div className="card" role="alert">
        <p style={{ marginTop: 0 }}>Não foi possível montar os leads: {erro}</p>
        <Button variant="outline" onClick={carregar}>Tentar de novo</Button>
      </div>
    );
  }
  if (!dados) return <div className="clf-vazio">Montando os leads…</div>;

  const C = window.CrmLeadsTrilhaCalc;
  const gestao = dados.acesso === "gestao";
  const verValor = window.VpValores.eu();
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const linhas = C.montar(leads, dados, hoje, todosOsLeads);
  const visiveis = grupo === "todos" ? linhas : linhas.filter((t) => t.grupo === grupo);
  const reais = (v) => (verValor ? fmtBRL(v) : <window.VpValores.Oculto/>);
  const verValorDe = () => verValor;
  paraExportar.current = { linhas: visiveis, verValorDe };

  const aEnviar = linhas.filter((t) => t.grupo === "enviar");
  const soma = (l) => l.reduce((a, t) => a + (t.valor || 0), 0);
  const fechados = linhas.filter((t) => t.grupo === "fechado");
  const semDono = linhas.filter((t) => !t.lead.owner && t.grupo !== "fechado").length;
  const manchete = aEnviar.length === 0
    ? "Nenhuma proposta esperando envio"
    : reais(soma(aEnviar));
  const legenda = aEnviar.length === 0 ? "Abaixo, o próximo passo de cada lead."
    : "em " + aEnviar.length + (aEnviar.length === 1 ? " proposta montada" : " propostas montadas") + " sem registro de envio ao cliente.";

  const ir = (rota, subsel) => { setSubsel(subsel); setRoute(rota); };
  const agir = (t) => {
    if (t.grupo === "contato" || t.grupo === "encerrado") return ir("lead-detail", t.lead);
    if (t.grupo === "fornecedor") return ir("formulario-elevador", t.formularioId);
    if (t.grupo === "preco" || t.grupo === "proposta") return ir("precificacao", t.precificacaoId);
    if (t.grupo === "contrato" || t.grupo === "fechado") return ir("contrato-venda-equipamentos", null);
    return ir("proposta-editor", { __editId: t.proposta.id });
  };

  const ctx = { gestao, verValor, verValorDe, agir, registrar: setRegistrar, abrir: (l) => ir("lead-detail", l), onExcluir };

  return (
    <div className="clf">
      {registrar && (
        <CLRegistrarEnvio linha={registrar} hoje={hoje} onFechar={() => setRegistrar(null)}
          onFeito={() => { setRegistrar(null); carregar(); }}/>
      )}
      <div className="clf-topo">
        <div className="clf-topo__linha">
          <div>
            <div className="clf-manchete">{manchete}</div>
            <div className="clf-legenda">{legenda}</div>
          </div>
          <div className="clf-numeros">
            <div><b>{reais(soma(fechados))}</b><span>{"fechado · " + fechados.length + (fechados.length === 1 ? " lead" : " leads")}</span></div>
            <div><b>{linhas.length}</b><span>{linhas.length === 1 ? "lead" : "leads"}</span></div>
            <div><b>{semDono}</b><span>sem responsável</span></div>
          </div>
        </div>
        <div className="clf-filtros" role="group" aria-label="Filtrar pelo próximo passo">
          {[{ id: "todos", nome: "Todos" }].concat(C.GRUPOS).map((g) => {
            const n = g.id === "todos" ? linhas.length : linhas.filter((t) => t.grupo === g.id).length;
            if (!n && g.id !== "todos" && grupo !== g.id) return null;
            return (
              <button key={g.id} type="button" aria-pressed={grupo === g.id} onClick={() => setGrupo(g.id)}>
                <b>{n}</b><span>{g.nome}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visiveis.length === 0 && <div className="clf-vazio">Nenhum lead encontrado.</div>}
      {visao === "lista" && visiveis.length > 0 && <window.CRMLeadsLista linhas={visiveis} ctx={ctx} chave={grupo + "|" + filtro}/>}
      {visao === "kanban" && visiveis.length > 0 && <window.CRMLeadsKanban linhas={visiveis} ctx={ctx}/>}
      {visao === "fila" && visiveis.map((t) => {
        const l = t.lead;
        return (
          <article key={l.id} className={"clf-cartao clf-cartao--" + t.grupo}>
            <div className="clf-nome">
              <button type="button" className="clf-titulo" onClick={() => ctx.abrir(l)}>{l.building || l.contact || l.id}</button>
              <div className="clf-sub">
                {t.cotacao ? "Cotação " + t.cotacao : "Lead de " + fmtDate(l.date)} · {l.origin || "sem origem"} · {l.owner || <b className="clf-alerta">sem responsável</b>}
              </div>
              <CLNotas t={t}/>
            </div>
            <CLTrilha t={t}/>
            <div className="clf-passo">{t.feitos === 8 ? "Os 8 passos concluídos" : "Próximo: " + C.PASSOS[t.feitos] + " · " + t.feitos + " de 8 feitos"}</div>
            <div className="clf-valor"><CLValor t={t} verValor={ctx.verValorDe(t)}/><CLParado t={t}/></div>
            <CLAcoes t={t} ctx={ctx}/>
          </article>
        );
      })}
    </div>
  );
}

function CLNotas({ t }) {
  return (
    <>
      {t.viaCliente && <div className="clf-nota">Cotação ligada pelo cliente, não pelo lead.</div>}
      {t.ambiguo && <div className="clf-nota">Há cotação do cliente sem lead definido (cliente com mais de um lead).</div>}
      {t.versoes > 1 && <div className="clf-nota">{t.versoes} versões de proposta.</div>}
      {t.divergeStatus && <div className="clf-nota">Contrato assinado, mas o status ainda é "{t.lead.status}".</div>}
    </>
  );
}

Object.assign(window, { CRMLeadsPainel: CLPainel, CLTrilha, CLValor, CLParado, CLAcoes, CLNotas });
