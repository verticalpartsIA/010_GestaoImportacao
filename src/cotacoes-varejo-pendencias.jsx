/* ============================================================
   cotacoes-varejo-pendencias.jsx — selo 💬 da célula e barra de pendências das perguntas aos fornecedores (mapa comparativo).
   window.CVMSelo, window.CVMBarraPendencias. Só apresentação: a lógica (estado, prazo, ordem) mora em CotacoesVarejoCalc (testada).
   Spec: docs/modulos/07_suprimentos_importacao.md 7.10. Arquivo separado do mapa para o novo visual da Andreia poder reencaixar.
   ============================================================ */
const CVM_SELO = {
  aguardando: { cor: '#6b7280', rotulo: 'aguardando resposta' },
  respondido: { cor: '#15803d', rotulo: 'o fornecedor respondeu' },
  divergente: { cor: '#b91c1c', rotulo: 'resposta com preço diferente da cotação' },
};
const CVM_SLA_COR = { verde: '#15803d', amarelo: '#b45309', vermelho: '#b91c1c' };
const cvmDia = (iso) => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''; };

function CVMSelo({ abertas, fornecedor, codigo }) {
  const s = window.CotacoesVarejoCalc.seloDaCelula(abertas, Date.now());
  if (!s) return null;
  const d = CVM_SELO[s.estado];
  const dica = s.n + (s.n === 1 ? ' pergunta' : ' perguntas') + ' — ' + d.rotulo + (s.diasAguardando != null ? ' (sem resposta há ' + s.diasAguardando + ' d)' : '');
  return (
    <span role="img" aria-label={'Pergunta ' + d.rotulo + ': ' + fornecedor + ' sobre ' + codigo} title={dica}
      style={{ fontSize: 13, lineHeight: 1, cursor: 'help', color: d.cor, filter: s.estado === 'aguardando' ? 'grayscale(1)' : 'none' }}>
      <span style={{ borderBottom: '2px solid ' + d.cor }}>💬</span>{s.n > 1 ? <sub style={{ fontSize: 9, fontWeight: 700 }}>{s.n}</sub> : null}
    </span>
  );
}

/* Navega sem recarregar (mesmo caminho do Voltar do navegador: o roteador escuta o popstate). */
function cvmIrPara(url) { window.history.pushState({}, '', url); window.dispatchEvent(new PopStateEvent('popstate')); }

function CVMBarraPendencias({ perguntas, nomeConvite, convites, itens, respDe, podeAgir, onResponder, onResolver }) {
  const C = window.CotacoesVarejoCalc;
  const [aberta, setAberta] = React.useState(false);
  const [ocupada, setOcupada] = React.useState(null);   // id da pergunta com ação em andamento
  const agora = Date.now();
  const r = C.resumoPendencias(perguntas, agora);
  if (!r.enviadas) return null;
  const lista = C.listaPendencias(perguntas, agora);
  const s = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  const moedaDe = (cid) => ((convites || []).find((c) => c.id === cid) || {}).moeda || 'USD';
  const resolver = async (p) => { setOcupada(p.id); try { await onResolver(p); } finally { setOcupada(null); } };
  return (
    <div className="cvm-pend" style={{ border: '1px solid var(--border,#e5e7eb)', borderRadius: 6, padding: '8px 12px', marginBottom: 8, background: '#fafafa' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="small">📣 <b>{s(r.enviadas, 'pergunta enviada', 'perguntas enviadas')}</b> · {s(r.respondidas, 'respondida', 'respondidas')}
          {r.divergentes > 0 && <> (<b style={{ color: CVM_SELO.divergente.cor }}>{s(r.divergentes, 'com preço divergente', 'com preço divergente')}</b>)</>}
          {' · '}{r.aguardando > 0
            ? <b style={{ color: r.maisAntiga ? CVM_SLA_COR[r.maisAntiga.cor] : undefined }}>{r.aguardando} aguardando{r.maisAntiga ? ' há ' + s(r.maisAntiga.dias, 'dia', 'dias') : ''}{r.vermelhas > 0 ? ' ⚠️' : ''}</b>
            : '0 aguardando'}</span>
        <button type="button" className="link-btn small" onClick={() => setAberta((a) => !a)} aria-expanded={aberta}>{aberta ? 'Esconder pendências' : 'Ver pendências'}</button>
      </div>
      {aberta && (
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="t">
            <thead><tr><th>Item</th><th>Fornecedor</th><th>Pergunta</th><th>Enviada</th><th>Situação</th><th>Ações</th></tr></thead>
            <tbody>
              {lista.map((x) => {
                const p = x.pergunta; const d = CVM_SELO[x.estado];
                const item = (itens || []).find((i) => i.id === p.item_id);
                const resp = respDe && respDe(p.convite_id, p.item_id);
                const moeda = moedaDe(p.convite_id);
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.item_codigo}</td>
                    <td>{p.fornecedor_nome || nomeConvite(p.convite_id)}</td>
                    <td className="small" title={p.texto}>{String(p.texto || '').length > 90 ? p.texto.slice(0, 90) + '…' : p.texto}</td>
                    <td className="small">{cvmDia(p.enviado_em)}</td>
                    <td className="small">
                      <div style={{ color: x.estado === 'aguardando' ? CVM_SLA_COR[x.sla.cor] : d.cor, fontWeight: 700 }}>
                        {x.estado === 'aguardando' ? 'aguardando há ' + x.sla.dias + (x.sla.dias === 1 ? ' dia' : ' dias') + (x.sla.cor === 'vermelho' ? ' — cotação provavelmente vencida: reenviar ou descartar' : '') : d.rotulo}
                      </div>
                      {x.estado === 'divergente' && p.preco_na_pergunta != null && p.resposta_preco != null && <div>preço: {cvFmtMoeda(p.preco_na_pergunta, moeda)} → <b>{cvFmtMoeda(p.resposta_preco, moeda)}</b> (confira e aplique no Inbox)</div>}
                      {item && item.exige_certificado && <div title="Item que exige certificado">📎 Certificado: {resp && resp.tem_certificado ? 'o fornecedor diz que tem' : 'ainda não confirmado'}</div>}
                    </td>
                    <td className="small" style={{ whiteSpace: 'nowrap' }}>
                      <button type="button" className="link-btn small" onClick={() => cvmIrPara('/gestao-importacao/rfq-importacao/' + p.lote_id + '/' + p.convite_id)}>Abrir conversa</button>
                      {p.resposta_email_id && <> · <button type="button" className="link-btn small" title="Abre o e-mail no Inbox; lá o 'Extrair preço' aplica o preço com confirmação e guarda o histórico" onClick={() => cvmIrPara('/geral/inbox/' + p.resposta_email_id)}>Ver e-mail no Inbox</button></>}
                      {podeAgir && <> · <button type="button" className="link-btn small" onClick={() => onResponder(p)}>{C.acaoPrincipalPergunta(x.estado, x.sla.cor)}</button>
                        {' · '}<button type="button" className="link-btn small" disabled={ocupada === p.id} onClick={() => resolver(p)}>{ocupada === p.id ? 'Resolvendo…' : 'Marcar resolvido'}</button></>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
Object.assign(window, { CVMSelo, CVMBarraPendencias, CVM_SELO });
