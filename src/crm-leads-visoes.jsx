/* CRM › Leads — visões "Lista" (/crm/leads/lista) e "Kanban" (/crm/leads/kanban).
   Recebem as linhas já calculadas e filtradas por crm-leads-fila.jsx. */

function CLLista({ linhas, ctx, chave }) {
  const [pagina, setPagina] = React.useState(0);
  const [porPagina, setPorPagina] = React.useState(15);
  React.useEffect(() => { setPagina(0); }, [chave, porPagina]);
  const paginas = Math.max(1, Math.ceil(linhas.length / porPagina));
  const atual = Math.min(pagina, paginas - 1);
  const daPagina = linhas.slice(atual * porPagina, (atual + 1) * porPagina);
  const C = window.CrmLeadsTrilhaCalc;

  return (
    <>
      <div className="table-wrap clf-lista">
        <table className="t">
          <thead><tr>
            <th>Lead / Prédio</th><th>Contato</th><th>Origem · Status</th><th>Resp.</th>
            <th>Próximo passo</th><th className="text-right">Valor</th>
            <th></th>
          </tr></thead>
          <tbody>
            {daPagina.map((t) => {
              const l = t.lead;
              return (
                <tr key={l.id} onClick={() => ctx.abrir(l)}>
                  <td data-rotulo="Lead">
                    <div className="cell-main">{l.building}</div>
                    <div className="cell-sub">{t.cotacao ? "Cotação " + t.cotacao : "Lead de " + fmtDate(l.date)} · {l.id}</div>
                    {l.cliente_omie && l.cliente_omie.omie_cadastrado_desde && <div className="cell-sub">No Omie desde {isoParaDataBR(l.cliente_omie.omie_cadastrado_desde)}</div>}
                    <window.CLNotas t={t}/>
                  </td>
                  <td data-rotulo="Contato">
                    <div className="cell-main">{l.contact}</div>
                    <div className="cell-sub">{[l.role, l.phone].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td data-rotulo="Origem · Status"><Badge variant="outline">{l.origin || "—"}</Badge> <StatusBadge status={l.status}/></td>
                  <td data-rotulo="Resp.">{l.owner || <b className="clf-alerta">sem responsável</b>}</td>
                  <td data-rotulo="Próximo passo" className="clf-celpasso">
                    <b>{C.GRUPOS.find((g) => g.id === t.grupo).nome}</b>
                    <window.CLTrilha t={t} curta/>
                    {(l.next_action || l.next) && <div className="clf-nota">Anotado: {l.next_action || l.next}</div>}
                  </td>
                  <td data-rotulo="Valor"><div className="clf-valor"><window.CLValor t={t} verValor={ctx.verValorDe(t)}/><window.CLParado t={t}/></div></td>
                  <td>
                    <div className="clf-linha-acoes">
                      <window.CLAcoes t={t} ctx={ctx}/>
                      <Button variant="ghost" size="sm" icon="trash" title="Excluir lead" aria-label="Excluir lead"
                        onClick={(e) => { e.stopPropagation(); ctx.onExcluir(l); }}/>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="row sb clf-paginas">
        <span>Exibindo <b>{daPagina.length}</b> de <b>{linhas.length}</b> leads</span>
        <div className="row gap-2">
          <select className="input" style={{ width: 130, height: 28, fontSize: 12 }} value={porPagina} aria-label="Leads por página"
            onChange={(e) => setPorPagina(Number(e.target.value))}>
            {[10, 15, 25, 50].map((n) => <option key={n} value={n}>{n} por página</option>)}
          </select>
          <Button variant="ghost" size="sm" icon="chevLeft" aria-label="Página anterior" disabled={atual === 0} onClick={() => setPagina(atual - 1)}/>
          <span className="mono">Pág. {atual + 1} / {paginas}</span>
          <Button variant="ghost" size="sm" icon="chevRight" aria-label="Próxima página" disabled={atual >= paginas - 1} onClick={() => setPagina(atual + 1)}/>
        </div>
      </div>
    </>
  );
}

/* Colunas = próximo passo (calculado). Por isso não se arrasta: o cartão muda de coluna quando o passo é feito. */
function CLKanban({ linhas, ctx }) {
  const C = window.CrmLeadsTrilhaCalc;
  const colunas = C.GRUPOS.map((g) => ({ g, itens: linhas.filter((t) => t.grupo === g.id) })).filter((c) => c.itens.length);
  return (
    <div className="clf-kanban">
      {colunas.map(({ g, itens }) => (
        <section key={g.id} className="clf-coluna" aria-label={g.nome}>
          <header>
            <b>{g.nome}</b><span>{itens.length}</span>
            {itens.some((t) => t.valor || t.proposta) && <em>{ctx.verValor ? fmtBRL(itens.reduce((a, t) => a + (t.valor || 0), 0)) : <window.VpValores.Oculto/>}</em>}
          </header>
          {itens.map((t) => {
            const l = t.lead;
            return (
              <article key={l.id} className="clf-ficha">
                <button type="button" className="clf-titulo" onClick={() => ctx.abrir(l)}>{l.building || l.contact || l.id}</button>
                <div className="clf-sub">{t.cotacao ? "Cotação " + t.cotacao + " · " : ""}{l.owner || <b className="clf-alerta">sem responsável</b>}</div>
                <window.CLTrilha t={t} curta/>
                <div className="clf-valor"><window.CLValor t={t} verValor={ctx.verValorDe(t)}/><window.CLParado t={t}/></div>
                <window.CLAcoes t={t} ctx={ctx}/>
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}

Object.assign(window, { CRMLeadsLista: CLLista, CRMLeadsKanban: CLKanban });
