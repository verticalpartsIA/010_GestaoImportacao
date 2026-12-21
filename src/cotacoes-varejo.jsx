/* ============================================================
   cotacoes-varejo.jsx — Suprimentos & Importação › Cotações de Varejo
   Lista de lotes + MAPA COMPARATIVO (produto × fornecedor). Pedido do usuário (16/10/2026): o comprador marca produtos na
   Importação Varejo e clica em "Pedir cotação"; aqui os fornecedores respondem (preço por faixa de quantidade, prazo e certificado),
   o comprador escolhe vencedor(es) e QUANTIDADE por item (pode comprar mais ou menos que o pedido, e dividir entre
   fornecedores) e só ao APROVAR a Requisição de Compra vai ao Omie, uma por fornecedor vencedor.
   URL: /logistica/cotacoes-varejo[/<id do lote>]. window.CotacoesVarejoPage
   ============================================================ */

function cvNum(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function cvFmtNum(v) { return cvNum(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 }); }
function cvFmtMoeda(v, moeda) {
  const m = window.CotacoesVarejoCalc && window.CotacoesVarejoCalc.simboloMoeda ? window.CotacoesVarejoCalc.simboloMoeda(moeda) : (moeda === 'BRL' ? 'R$' : (moeda === 'EUR' ? '€' : 'US$'));
  return m + ' ' + cvNum(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
}
function cvFmtData(iso) { if (!iso) return '—'; const d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }

const CV_STATUS_LOTE = {
  rascunho: { label: 'Rascunho', variant: 'neutral' },
  em_cotacao: { label: 'Em cotação', variant: 'warning' },
  aprovado: { label: 'Aprovado', variant: 'success' },
  cancelado: { label: 'Cancelado', variant: 'danger' },
};
const CV_STATUS_CONVITE = {
  rascunho: { label: 'não enviado', variant: 'neutral' },
  enviado: { label: 'aguardando', variant: 'warning' },
  visualizado: { label: 'abriu o link', variant: 'info' },
  respondido: { label: 'respondeu', variant: 'success' },
};

/* ---------- Lista de lotes ---------- */
function CVLista({ onAbrir, setRoute }) {
  const [lotes, setLotes] = React.useState(null);
  const [erro, setErro] = React.useState(null);
  const [busca, setBusca] = React.useState(''); // 23/10 (pedido do usuário)
  const ord = window.useOrdenacao();
  const [podeExcluir, setPodeExcluir] = React.useState(false);
  const [confirmar, setConfirmar] = React.useState(null);
  const [reaprov, setReaprov] = React.useState(null);
  React.useEffect(() => { window.PropostaStore?.temCapacidade?.('cotacoes-varejo', 'criar').then(setPodeExcluir).catch(() => setPodeExcluir(false)); }, []);
  /* Lixeira do lote: só rascunho ou em cotação (lote aprovado já gerou P.I.). Não apaga nada: o lote vira "cancelado" e sai da lista. */
  const excluirLote = (l) => setConfirmar({
    titulo: 'Excluir lote ' + l.numero, rotulo: 'Sim, excluir o lote',
    texto: 'Tem certeza que quer excluir o lote ' + l.numero + (l.titulo ? ' (' + l.titulo + ')' : '') + '? Ele sai da lista e os ' + l.qtdItens + ' produto(s) deixam de aparecer "em cotação". Os links já enviados aos fornecedores deixam de valer. Nada é enviado ao Omie.',
    acao: async () => { await window.CotacoesVarejoStore.cancelarLote(l.id); window.toast?.('Lote ' + l.numero + ' excluído.', 'success'); carregar(); },
  });
  const carregar = React.useCallback(() => {
    setErro(null);
    window.CotacoesVarejoStore.listarLotes().then(setLotes).catch((e) => { setErro(e.message || String(e)); setLotes([]); });
  }, []);
  React.useEffect(() => { carregar(); }, [carregar]);
  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule" />Suprimentos · Cotações de Varejo</div>
          <h1 className="page-head__title">Cotações de Varejo</h1>
          <p className="page-head__sub">Produtos que o comprador mandou cotar na Importação Varejo. Cada lote reúne vários fornecedores no mesmo mapa comparativo; só depois da aprovação a compra vai ao Omie.</p>
        </div>
        <div className="page-head__r">
          <Button variant="outline" icon="truck" onClick={() => setRoute && setRoute('compras')}>Ir para Importação Varejo</Button>
          <Button variant="outline" icon="refresh" onClick={carregar}>Atualizar</Button>
        </div>
      </div>
      {erro && <div className="alert danger" style={{ marginBottom: 16 }}><Icon.warning /><div><div className="alert__title">Erro ao consultar</div><div className="alert__sub">{erro}</div></div></div>}
      {lotes === null ? <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando lotes…</div> : (
        <Card>
          <div style={{ display: 'flex', gap: 8, margin: '0 0 12px', flexWrap: 'wrap' }}>
            <input className="input" placeholder="Buscar por nº do lote, descrição ou quem criou…" value={busca}
              onChange={(e) => setBusca(e.target.value)} style={{ minWidth: 280 }}/>
          </div>
          <div className="table-wrap table-wrap--sticky">
            <table className="t">
              <thead><tr>
                {ord.th('lote', 'Lote')}{ord.th('descricao', 'Descrição')}{ord.th('status', 'Status')}
                {ord.th('itens', 'Itens', { className: 'text-right' })}{ord.th('fornecedores', 'Fornecedores', { className: 'text-right' })}
                {ord.th('responderam', 'Responderam', { className: 'text-right' })}{ord.th('criadoPor', 'Criado por')}{ord.th('criadoEm', 'Criado em')}<th style={{ width: 44 }} aria-label="Excluir lote" />
              </tr></thead>
              <tbody>
                {(() => {
                  const termo = busca.trim().toLowerCase();
                  const filtrados = !termo ? lotes : lotes.filter((l) =>
                    [l.numero, l.titulo, l.criado_por_nome, l.criado_por].some((v) => (v || '').toString().toLowerCase().includes(termo)));
                  const linhas = ord.aplicar(filtrados, {
                    lote: (l) => l.numero, descricao: (l) => l.titulo,
                    status: (l) => (CV_STATUS_LOTE[l.status] || CV_STATUS_LOTE.rascunho).label,
                    itens: (l) => l.qtdItens, fornecedores: (l) => l.qtdFornecedores, responderam: (l) => l.qtdRespondidos,
                    criadoPor: (l) => l.criado_por_nome || l.criado_por,
                    criadoEm: (l) => (l.created_at ? new Date(l.created_at).getTime() : null),
                  });
                  if (lotes.length === 0) return <tr><td colSpan={9} style={{ textAlign: 'center', padding: 28, color: 'var(--fg3)' }}>Nenhum lote ainda. Na Importação Varejo, marque os produtos e clique em "Pedir cotação".</td></tr>;
                  if (linhas.length === 0) return <tr><td colSpan={9} style={{ textAlign: 'center', padding: 28, color: 'var(--fg3)' }}>Nenhum resultado para "{busca}".</td></tr>;
                  return linhas.map((l) => {
                    const st = CV_STATUS_LOTE[l.status] || CV_STATUS_LOTE.rascunho;
                    return (
                      <tr key={l.id} style={{ cursor: 'pointer' }} onClick={() => onAbrir(l.id)}>
                        <td className="mono"><b>{l.numero}</b></td>
                        <td>{l.titulo || '—'}</td>
                        <td><Badge variant={st.variant}>{st.label}</Badge></td>
                        <td className="text-right">{l.qtdItens}</td>
                        <td className="text-right">{l.qtdFornecedores}</td>
                        <td className="text-right">{l.qtdRespondidos}/{l.qtdFornecedores}</td>
                        <td>{l.criado_por_nome || l.criado_por || '—'}</td>
                        <td>{cvFmtData(l.created_at)}</td>
                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                          {podeExcluir && (
                            <button type="button" className="link-btn muted" title="Reaproveitar cotação: cria uma nova a partir desta" aria-label={'Reaproveitar a cotação ' + l.numero} onClick={() => setReaprov(l.id)} style={{ display: 'inline-flex', padding: 4 }}><Icon.copy /></button>
                          )}
                          {podeExcluir && ['rascunho', 'em_cotacao'].includes(l.status) && (
                            <button type="button" className="link-btn muted" title="Excluir lote" aria-label={'Excluir lote ' + l.numero} onClick={() => excluirLote(l)} style={{ display: 'inline-flex', padding: 4 }}><Icon.trash /></button>
                          )}
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {reaprov && <CVModalReaproveitar loteId={reaprov} onClose={() => setReaprov(null)} onCriado={(r) => { setReaprov(null); window.toast?.('Nova cotação ' + r.lote.numero + ' criada a partir de ' + r.de + '.', 'success'); onAbrir(r.lote.id); }} />}
      {confirmar && <CVModalConfirmar cfg={confirmar} onClose={() => setConfirmar(null)} />}
    </div>
  );
}

/* ---------- Célula do fornecedor no mapa ---------- */
function CVCelula({ resp, qtdRef, melhor, editavel, valorQtd, onQtd, onTudo }) {
  const C = window.CotacoesVarejoCalc;
  const faixas = resp ? C.faixasOrdenadas(resp.faixas) : [];
  const aplicada = resp ? C.precoNaQuantidade(resp.faixas, qtdRef) : null;
  return (
    <div style={{ padding: '4px 2px', background: melhor ? 'rgba(34,160,90,.10)' : undefined, borderRadius: 6 }}>
      {!resp || !faixas.length ? <div className="small muted">sem preço</div> : (
        <div className="small" style={{ lineHeight: 1.45 }}>
          {faixas.map((f) => (
            <div key={f.min} style={{ fontWeight: aplicada && aplicada.min === f.min ? 800 : 400 }}>
              {cvFmtMoeda(f.preco, resp._moeda)} <span className="muted">{f.min > 1 ? '≥ ' + cvFmtNum(f.min) : 'un.'}</span>
            </div>
          ))}
          <div className="muted">{resp.lead_time_dias ? resp.lead_time_dias + ' d' : '— d'}</div>
          {resp.historico && resp.historico.length > 0 && (
            <div className="muted" title={resp.historico.map((h) => 'Rodada ' + h.rodada + ': ' + (h.faixas || []).map((f) => cvFmtMoeda(f.preco, resp._moeda) + (f.min > 1 ? ' (≥' + f.min + ')' : '')).join(' · ')).join('\n')}>
              rodada {resp.rodada} · antes: {cvFmtMoeda(((resp.historico[resp.historico.length - 1].faixas || [])[0] || {}).preco, resp._moeda)}
            </div>
          )}
          {aplicada && aplicada.abaixoMin && <div style={{ color: 'var(--vp-amber-700, #b45309)' }}>⚠ vende a partir de {cvFmtNum(aplicada.min)}</div>}
          {(() => { const fo = C.faixasForaDeOrdem(resp.faixas); return fo ? <div style={{ color: '#b91c1c', fontWeight: 700 }} title={'O preço sobe de ' + fo.de.preco + ' (a partir de ' + fo.de.min + ') para ' + fo.para.preco + ' (a partir de ' + fo.para.min + '). Confirme com o fornecedor.'}>⚠ preço sobe com a quantidade{fo.tipo === 'salto' ? ' (×' + (fo.para.preco / fo.de.preco).toFixed(0) + ') — confira' : ''}</div> : null; })()}
        </div>
      )}
      {resp && Array.isArray(resp.fotos_fornecedor) && resp.fotos_fornecedor.length > 0 && (
        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap', margin: '4px 0' }} title="Fotos do produto enviadas pelo fornecedor">
          {resp.fotos_fornecedor.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="foto do fornecedor" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 4, border: '1px solid var(--border, #ccc)' }} /></a>)}
        </div>
      )}
      {resp && resp.tem_certificado && (
        <div className="small" style={{ margin: '4px 0', color: '#15803d' }}>✔ Fornecedor sinalizou que tem o certificado{resp.compromisso_certificado_em ? ' (compromisso aceito em ' + cvFmtData(resp.compromisso_certificado_em) + ')' : ' — sem o aceite do portal (declarado por e-mail ou anterior ao aceite)'}.</div>
      )}
      {resp && resp.certificado_url && (
        <div className="small" style={{ margin: '4px 0' }}>📎 <a href={resp.certificado_url} target="_blank" rel="noopener noreferrer" title="Certificado enviado pelo fornecedor">{resp.certificado_nome || 'certificado'}</a></div>
      )}
      {resp && resp.obs && (
        <div className="small" style={{ margin: '4px 0', padding: '4px 6px', background: 'rgba(246,192,0,.15)', borderLeft: '3px solid var(--vp-yellow, #f6c000)', borderRadius: 4, maxWidth: 210, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          <b>Obs. do fornecedor:</b> {resp.obs}
        </div>
      )}
      {editavel && (
        <div style={{ display: 'flex', gap: 4, alignItems: 'center', marginTop: 4 }}>
          <input className="input text-right" style={{ width: 82 }} type="number" min="0" step="any" placeholder="qtd" value={valorQtd ?? ''} onChange={(e) => onQtd(e.target.value)} />
          <button className="link-btn" title="Comprar a quantidade pedida deste fornecedor" onClick={onTudo}>★</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Modal: aprovar o vencedor e pedir a P.I. ---------- */
function CVModalAprovar({ resumo, cambio, ptaxEm, onClose, onConfirmar, enviando }) {
  const nomes = Object.keys(resumo.porConvite);
  return (
    <Modal title="Aprovar o vencedor e pedir a P.I." onClose={onClose} width={720}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={enviando}>Voltar</Button>
        <Button variant="primary" icon="send" onClick={onConfirmar} disabled={enviando || !(cambio > 0)} title={cambio > 0 ? '' : 'Sem a PTAX do dia não dá para aprovar'}>{enviando ? 'Enviando…' : 'Confirmar — é o martelo'}</Button>
      </>}>
      <div className="stack" style={{ gap: 12 }}>
        <p className="small">Será criada <b>1 P.I. em rascunho por fornecedor vencedor</b> (em Gestão Importação › P.I.), com os itens, quantidades e preços decididos abaixo, e enviaremos ao fornecedor, na tratativa, o <b>pedido de Proforma Invoice</b> em português, inglês e chinês. Os itens passam a constar como "Comprado" na Importação Varejo. <b>Nada vai ao Omie.</b> Depois de aprovado, quantidades e fornecedor ainda podem ser ajustados pelo botão "Ajustar pedido aprovado" (enquanto as P.I. forem rascunho).</p>
        {cambio > 0
          ? <p className="small"><b>Dólar usado: PTAX de compra (Banco Central) R$ {Number(cambio).toFixed(4).replace('.', ',')}</b>{ptaxEm ? ' · cotação de ' + cvFmtData(ptaxEm) : ''}. Ela é buscada de novo no momento em que você confirma.</p>
          : <div className="alert warning"><Icon.warning /><div><div className="alert__title">PTAX indisponível agora</div><div className="alert__sub">Não consegui buscar a PTAX no Banco Central. Sem ela a aprovação fica bloqueada — tente de novo em instantes.</div></div></div>}
        {nomes.map((cid) => {
          const g = resumo.porConvite[cid];
          return (
            <div key={cid}>
              <div style={{ fontWeight: 800, marginBottom: 4 }}>{g.nome} <span className="muted small">— {cvFmtMoeda(g.totalOriginal, g.moeda)}{g.totalBRL != null ? ' ≈ ' + cvFmtMoeda(g.totalBRL, 'BRL') : ''}</span></div>
              <div className="table-wrap"><table className="t">
                <thead><tr><th>Código</th><th>Descrição</th><th className="text-right">Qtd.</th><th className="text-right">Preço</th></tr></thead>
                <tbody>{g.itens.map((i) => <tr key={i.item_id}><td className="mono">{i.codigo}</td><td>{i.descricao}</td><td className="text-right">{cvFmtNum(i.quantidade)}</td><td className="text-right">{cvFmtMoeda(i.preco, g.moeda)}</td></tr>)}</tbody>
              </table></div>
            </div>
          );
        })}
        <p className="small" style={{ textAlign: 'right', fontWeight: 800 }}>Total do lote: {resumo.totalBRL != null ? cvFmtMoeda(resumo.totalBRL, 'BRL') : 'PTAX indisponível'}</p>
      </div>
    </Modal>
  );
}

/* ---------- Modal: conferir e aplicar o ajuste do pedido já aprovado ---------- */
function CVModalAjuste({ info, convites, onClose, onAplicar, aplicando }) {
  const { plano } = info;
  const nome = (cid) => { const cv = convites.find((x) => x.id === cid); return cv ? cv.fornecedor_nome : cid; };
  const [reenviar, setReenviar] = React.useState({});
  const afetados = plano.alterados.concat(plano.novos);
  React.useEffect(() => { const m = {}; afetados.forEach((cid) => { m[cid] = true; }); setReenviar(m); }, []);
  const mudou = plano.alterados.length + plano.novos.length + plano.removidos.length;
  const linha = (titulo, ids, cor) => ids.length ? <div key={titulo}><b style={{ color: cor }}>{titulo}:</b> {ids.map(nome).join(', ')}</div> : null;
  return (
    <Modal title="Ajustar o pedido já aprovado" onClose={onClose} width={680}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={aplicando}>Voltar</Button>
        <Button variant="primary" icon="check" onClick={() => onAplicar(Object.keys(reenviar).filter((k) => reenviar[k]))} disabled={aplicando || !mudou}>{aplicando ? 'Aplicando…' : 'Aplicar ajustes'}</Button>
      </>}>
      <div className="stack" style={{ gap: 10 }}>
        {!mudou && !plano.bloqueados.length && <p className="small">Nada mudou em relação às P.I. já criadas.</p>}
        {mudou > 0 && <div className="small stack" style={{ gap: 4 }}>
          {linha('P.I. em rascunho que serão ATUALIZADAS (itens/quantidades/preços)', plano.alterados, 'var(--vp-amber-700,#b45309)')}
          {linha('Fornecedores NOVOS (será criada P.I. em rascunho)', plano.novos, 'var(--vp-success,#15803d)')}
          {linha('Fornecedores que SAÍRAM (a P.I. em rascunho será EXCLUÍDA)', plano.removidos, 'var(--vp-danger,#b91c1c)')}
        </div>}
        {plano.bloqueados.length > 0 && <div className="alert warning"><Icon.warning /><div><div className="alert__title">Não serão mexidos pelo sistema</div>
          <div className="alert__sub">{plano.bloqueados.map((b) => <div key={b.convite_id}><b>{nome(b.convite_id)}:</b> {b.motivo}</div>)}</div></div></div>}
        <p className="small">O "Comprado" da Importação Varejo é acertado junto; quando não der para achar a linha antiga com certeza, o sistema avisa e você ajusta lá. <b>Nada vai ao Omie.</b></p>
        {afetados.length > 0 && <div style={{ border: '1px solid var(--border, #e5e7eb)', borderRadius: 8, padding: '8px 10px' }}>
          <div className="small"><b>Avisar o fornecedor:</b> reenviar o pedido de Proforma (em inglês, dizendo que substitui o anterior) — <b>isto manda e-mail de verdade</b>.</div>
          {afetados.map((cid) => <label key={cid} className="small" style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4, cursor: 'pointer' }}><input type="checkbox" checked={!!reenviar[cid]} onChange={(e) => setReenviar((p) => ({ ...p, [cid]: e.target.checked }))} /> {nome(cid)}{plano.novos.includes(cid) ? ' (pedido novo)' : ' (pedido atualizado)'}</label>)}
        </div>}
        {plano.removidos.length > 0 && <p className="small muted">Fornecedor que saiu do pedido não recebe aviso automático: avise na tratativa dele (RFQ Importação).</p>}
      </div>
    </Modal>
  );
}

/* ---------- Modal: pedir a cotação aos fornecedores convidados (e-mail / WhatsApp / link) ---------- */
function CVModalPedirCotacao({ convites, forn, onClose, onEmail, onZap, onLink, onTodosEmail, enviandoTodos, cc, onCc }) {
  const pendentes = convites.filter((cv) => cv.status === 'rascunho' && cv.email);
  return (
    <Modal title="Pedir cotação ao fornecedor" onClose={onClose} width={640}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Fechar</Button>
        <Button variant="primary" icon="send" onClick={onTodosEmail} disabled={!pendentes.length || enviandoTodos}>
          {enviandoTodos ? 'Enviando…' : 'Enviar por e-mail a todos que ainda não receberam (' + pendentes.length + ')'}
        </Button>
      </>}>
      <div className="stack" style={{ gap: 10 }}>
        {window.EmailCcInput && <window.EmailCcInput value={cc} onChange={onCc} />}
        <p className="small">Cada fornecedor recebe um link próprio para informar preço por faixa de quantidade, prazo e quantidade mínima. Ele nunca vê os preços dos outros. Nada vai ao Omie nesta etapa.</p>
        {convites.map((cv) => {
          const s = CV_STATUS_CONVITE[cv.status] || CV_STATUS_CONVITE.rascunho;
          const f = forn.find((x) => x.id === cv.fornecedor_id);
          return (
            <div key={cv.id} style={{ border: '1px solid var(--border, #e5e7eb)', borderRadius: 8, padding: '8px 10px' }}>
              <div style={{ fontWeight: 800 }}>{cv.fornecedor_nome} <Badge variant={s.variant}>{s.label}</Badge></div>
              <div className="small muted">{cv.email || 'sem e-mail no cadastro'}{f && f.telefone ? ' · ' + f.telefone : ''}</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                <Button variant="outline" size="sm" onClick={() => onEmail(cv)} disabled={!cv.email} title={cv.email ? '' : 'Complete o e-mail em Cadastros › Fornecedores'}>E-mail</Button>
                <Button variant="outline" size="sm" onClick={() => onZap(cv)} disabled={!(f && f.telefone)}>WhatsApp</Button>
                <Button variant="outline" size="sm" onClick={() => onLink(cv)}>Copiar link</Button>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

/* ---------- Modal de confirmação própria (window.confirm é bloqueado em alguns navegadores embutidos e some sem avisar) ---------- */
function CVModalConfirmar({ cfg, onClose }) {
  const [rodando, setRodando] = React.useState(false);
  const ok = async () => { setRodando(true); try { await cfg.acao(); onClose(); } catch (e) { window.toast?.(String((e && e.message) || e), 'error'); setRodando(false); } };
  return (
    <Modal title={cfg.titulo} onClose={onClose} width={460}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={rodando}>Voltar</Button>
        <Button variant="primary" onClick={ok} disabled={rodando}>{rodando ? 'Aguarde…' : cfg.rotulo}</Button>
      </>}>
      <p className="small">{cfg.texto}</p>
    </Modal>
  );
}

/* ---------- Mover produto para outro lote em rascunho (ou para um lote novo) ---------- */
function CVModalMover({ item, loteAtualId, onClose, onFeito }) {
  const S = window.CotacoesVarejoStore;
  const [lotes, setLotes] = React.useState(null);
  const [destino, setDestino] = React.useState('');       // '' = ainda não escolheu · '__novo' = lote novo
  const [titulo, setTitulo] = React.useState('');
  const [rodando, setRodando] = React.useState(false);
  React.useEffect(() => { S.listarLotes().then((ls) => setLotes(ls.filter((l) => l.status === 'rascunho' && l.id !== loteAtualId))).catch(() => setLotes([])); }, []);
  const ok = async () => {
    setRodando(true);
    try { const r = await S.moverItem(item.id, destino === '__novo' ? null : destino, destino === '__novo' ? titulo : null); onFeito(r); }
    catch (e) { window.toast?.(String((e && e.message) || e), 'error'); setRodando(false); }
  };
  return (
    <Modal title={'Mover ' + item.codigo + ' para outro lote'} onClose={onClose} width={480}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={rodando}>Voltar</Button>
        <Button variant="primary" onClick={ok} disabled={rodando || !destino}>{rodando ? 'Movendo…' : 'Mover produto'}</Button>
      </>}>
      <p className="small">O produto sai deste lote e entra no escolhido (só lotes ainda em rascunho). Se o produto já estiver lá, a quantidade é somada. As respostas de fornecedor não se perdem, mas este produto deixa de contar neste lote.</p>
      {lotes == null ? <p className="small muted">Carregando lotes…</p> : (
        <label className="small" style={{ display: 'block', marginTop: 8 }}>Lote de destino
          <select className="input" style={{ width: '100%', marginTop: 4 }} value={destino} onChange={(e) => setDestino(e.target.value)}>
            <option value="">— escolha —</option>
            {lotes.map((l) => <option key={l.id} value={l.id}>{l.numero}{l.titulo ? ' · ' + l.titulo : ''} ({l.qtdItens} produto(s))</option>)}
            <option value="__novo">+ Novo lote</option>
          </select>
        </label>
      )}
      {destino === '__novo' && (
        <label className="small" style={{ display: 'block', marginTop: 8 }}>Nome do novo lote (opcional)
          <input className="input" style={{ width: '100%', marginTop: 4 }} maxLength={80} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Guilherme - Corrimãos" />
        </label>
      )}
    </Modal>
  );
}

/* ---------- Reaproveitar cotação: cria um lote NOVO a partir de um existente (itens marcáveis + mesmos fornecedores) ---------- */
function CVModalReaproveitar({ loteId, onClose, onCriado }) {
  const S = window.CotacoesVarejoStore;
  const [dados, setDados] = React.useState(null);
  const [erro, setErro] = React.useState(null);
  const [esc, setEsc] = React.useState({});      // { itemId: { incluir, quantidade } }
  const [titulo, setTitulo] = React.useState('');
  const [forn, setForn] = React.useState(true);
  const [rodando, setRodando] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    S.obterLote(loteId).then((d) => {
      if (!vivo) return; setDados(d);
      const m = {}; d.itens.forEach((i) => { m[i.id] = { incluir: true, quantidade: String(i.quantidade_pedida ?? '') }; }); setEsc(m);
      setTitulo(d.lote.titulo ? d.lote.titulo + ' (nova)' : '');
    }).catch((e) => vivo && setErro(String((e && e.message) || e)));
    return () => { vivo = false; };
  }, [loteId]);
  const itens = dados ? dados.itens.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0)) : [];
  const marcados = itens.filter((i) => esc[i.id] && esc[i.id].incluir);
  const nForn = dados ? (dados.convites || []).filter((c) => c.fornecedor_id).length : 0;
  const setE = (id, campo, v) => setEsc((p) => ({ ...p, [id]: { ...p[id], [campo]: v } }));
  const todos = (v) => setEsc((p) => { const n = {}; Object.keys(p).forEach((k) => { n[k] = { ...p[k], incluir: v }; }); return n; });
  const criar = async () => {
    setRodando(true);
    try { const r = await S.reaproveitarLote(loteId, { titulo, escolhas: esc, copiarFornecedores: forn }); onCriado(r); }
    catch (e) { window.toast?.(String((e && e.message) || e), 'error'); setRodando(false); }
  };
  return (
    <Modal title={'Reaproveitar a cotação ' + (dados ? dados.lote.numero : '')} onClose={onClose} width={760}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={rodando}>Voltar</Button>
        <Button variant="primary" icon="check" onClick={criar} disabled={rodando || !dados || !marcados.length}>{rodando ? 'Criando…' : 'Criar nova cotação com ' + marcados.length + ' produto(s)'}</Button>
      </>}>
      {erro && <div className="small" style={{ color: 'var(--vp-danger)' }}>{erro}</div>}
      {!dados && !erro && <div className="small muted">Carregando os produtos…</div>}
      {dados && <>
        <p className="small" style={{ marginTop: 0 }}>Nasce uma cotação <b>nova</b>, com o próximo número da sequência, em <b>rascunho</b> (nada é enviado). A original não muda. Preços e respostas antigos não vão: o fornecedor cota de novo. Depois de criada, você ainda pode tirar produtos e acrescentar outros.</p>
        <label className="small" style={{ display: 'block' }}>Nome da nova cotação (opcional)
          <input className="input" style={{ width: '100%', marginTop: 4 }} maxLength={80} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <div style={{ margin: '10px 0 6px', display: 'flex', gap: 12, alignItems: 'center' }}>
          <b className="small">Produtos ({marcados.length} de {itens.length})</b>
          <button type="button" className="link-btn small" onClick={() => todos(true)}>marcar todos</button>
          <button type="button" className="link-btn small" onClick={() => todos(false)}>desmarcar todos</button>
        </div>
        <div style={{ maxHeight: 320, overflow: 'auto', border: '1px solid var(--border,#e5e5e0)', borderRadius: 8 }}>
          <table className="table" style={{ width: '100%' }}>
            <thead><tr><th></th><th>Código</th><th>Descrição</th><th className="text-right">Quantidade</th></tr></thead>
            <tbody>
              {itens.map((i) => {
                const e = esc[i.id] || { incluir: true, quantidade: '' };
                return (
                  <tr key={i.id} style={e.incluir ? undefined : { opacity: 0.45 }}>
                    <td><input type="checkbox" checked={!!e.incluir} aria-label={'Incluir ' + i.codigo} onChange={(ev) => setE(i.id, 'incluir', ev.target.checked)} /></td>
                    <td className="mono">{i.codigo}</td>
                    <td className="small">{i.descricao || '—'}{i.medida > 0 && <span className="muted"> · cada {i.medida} {i.medida_unidade || 'm'}</span>}</td>
                    <td className="text-right"><input className="input text-right" style={{ width: 90 }} type="number" min="0" step="any" disabled={!e.incluir} value={e.quantidade} aria-label={'Quantidade de ' + i.codigo} onChange={(ev) => setE(i.id, 'quantidade', ev.target.value)} /> <span className="small muted">{i.unidade || ''}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <input type="checkbox" checked={forn && nForn > 0} disabled={!nForn} onChange={(e) => setForn(e.target.checked)} />
          Convidar os mesmos fornecedores ({nForn}) — com link novo, sem enviar nada agora
        </label>
      </>}
    </Modal>
  );
}

/* ---------- Renomear o lote (título livre, até 80 letras) ---------- */
function CVModalRenomear({ lote, onClose, onFeito }) {
  const S = window.CotacoesVarejoStore;
  const [titulo, setTitulo] = React.useState(lote.titulo || '');
  const [rodando, setRodando] = React.useState(false);
  const ok = async () => { setRodando(true); try { await S.renomearLote(lote.id, titulo); onFeito(); } catch (e) { window.toast?.(String((e && e.message) || e), 'error'); setRodando(false); } };
  return (
    <Modal title={'Renomear o lote ' + lote.numero} onClose={onClose} width={440}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={rodando}>Voltar</Button>
        <Button variant="primary" onClick={ok} disabled={rodando}>{rodando ? 'Salvando…' : 'Salvar nome'}</Button>
      </>}>
      <label className="small" style={{ display: 'block' }}>Nome do lote
        <input className="input" style={{ width: '100%', marginTop: 4 }} maxLength={80} autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !rodando) ok(); }} placeholder="Ex.: Guilherme - Corrimãos" />
      </label>
      <p className="small muted" style={{ marginTop: 8 }}>O número ({lote.numero}) não muda. Em branco, o lote fica sem nome.</p>
    </Modal>
  );
}

/* ---------- NPS: mini-gráfico (barras por critério + evolução da nota geral) ---------- */
function NpsMini({ resumo, linhas }) {
  const S = window.CotacoesVarejoStore;
  if (!resumo) return <div className="small muted">Sem avaliações ainda.</div>;
  const f1 = (v) => (v == null ? '—' : Number(v).toFixed(1).replace('.', ','));
  const serie = (linhas || []).map((l) => Number(l.nota_geral)).filter((n) => Number.isFinite(n)).slice(-12);
  const W = 120, H = 28;
  const pts = serie.map((n, i) => (serie.length === 1 ? W / 2 : (i * W) / (serie.length - 1)).toFixed(1) + ',' + (H - 3 - (n / 5) * (H - 6)).toFixed(1)).join(' ');
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div style={{ fontWeight: 800 }}>★ {f1(resumo.geral)} <span className="small muted" style={{ fontWeight: 400 }}>({resumo.avaliacoes} avaliação(ões))</span></div>
      {S.NPS_CRITERIOS.map(([k, rot]) => (
        <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
          <span style={{ width: 62 }}>{rot}</span>
          <span style={{ flex: 1, height: 6, background: '#eee', borderRadius: 3, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: ((Number(resumo[k]) || 0) / 5 * 100) + '%', background: 'var(--vp-yellow, #f6c000)' }} /></span>
          <span style={{ width: 24, textAlign: 'right' }}>{f1(resumo[k])}</span>
        </div>
      ))}
      {serie.length > 1 && <svg width={W} height={H} style={{ marginTop: 2 }} aria-label="Evolução da nota geral"><polyline points={pts} fill="none" stroke="#111" strokeWidth="1.5" /></svg>}
    </div>
  );
}

function CVModalNPS({ lote, convite, onClose, onSalvo }) {
  const S = window.CotacoesVarejoStore;
  const [notas, setNotas] = React.useState({});
  const [coment, setComent] = React.useState('');
  const [hist, setHist] = React.useState([]);
  const [salvando, setSalvando] = React.useState(false);
  React.useEffect(() => { S.avaliacoesDoFornecedor(convite.fornecedor_id, convite.fornecedor_nome).then(setHist); }, [convite.id]);
  const resumo = hist.length ? (() => { const r = { avaliacoes: hist.length }; S.NPS_CRITERIOS.forEach(([k]) => { const v = hist.map((h) => h['nota_' + k]).filter((n) => n != null); r[k] = v.length ? v.reduce((a, b) => a + Number(b), 0) / v.length : null; }); return r; })() : null;
  const salvar = async () => {
    setSalvando(true);
    try { await S.avaliarFornecedor({ lote, convite, notas, comentario: coment }); window.toast?.('Avaliação registrada.', 'success'); onSalvo && onSalvo(); onClose(); }
    catch (e) { window.toast?.(String(e.message || e), 'error'); setSalvando(false); }
  };
  return (
    <Modal title={'Avaliar ' + convite.fornecedor_nome} onClose={onClose} width={640}
      footer={<><Button variant="ghost" onClick={onClose}>Fechar</Button><Button variant="primary" onClick={salvar} disabled={salvando || notas.geral == null}>{salvando ? 'Salvando…' : 'Registrar avaliação'}</Button></>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 190px', gap: 18 }}>
        <div className="stack" style={{ gap: 10 }}>
          <p className="small">Nota de 0 a 5 em cada critério (a geral é obrigatória). Fica no histórico do fornecedor e aparece quando você for convidá-lo em cotações futuras.</p>
          {S.NPS_CRITERIOS.map(([k, rot]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 82, fontWeight: k === 'geral' ? 800 : 400 }}>{rot}{k === 'geral' ? ' *' : ''}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0, 1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => setNotas((p) => ({ ...p, [k]: p[k] === n ? null : n }))} className={'btn btn--sm ' + (notas[k] === n ? 'btn--primary' : 'btn--outline')} style={{ minWidth: 34 }}>{n}</button>)}
              </div>
            </div>
          ))}
          <textarea className="input" rows={3} placeholder="Comentário (opcional) — o que foi bom ou ruim nesta cotação" value={coment} onChange={(e) => setComent(e.target.value)} />
        </div>
        <div>
          <div className="small muted" style={{ marginBottom: 6 }}>Histórico deste fornecedor</div>
          <NpsMini resumo={resumo} linhas={hist} />
        </div>
      </div>
    </Modal>
  );
}

/* ---------- Descrição técnica do produto para o fornecedor ---------- */
function CVModalDescricao({ item, onClose, onSalvo }) {
  const S = window.CotacoesVarejoStore;
  const [d, setD] = React.useState({ aplicacao: '', equipamento: '', tensao: '', potencia: '', medidas: '', material: '', observacao: '', texto_pt: '', texto_en: '' });
  const [perguntas, setPerguntas] = React.useState([]);
  const [fontes, setFontes] = React.useState([]);
  const [bruta, setBruta] = React.useState('');
  const [ficha, setFicha] = React.useState('');
  const [web, setWeb] = React.useState(false);
  const [ia, setIa] = React.useState(false);
  const [gerando, setGerando] = React.useState(false);
  const [salvando, setSalvando] = React.useState(false);
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }));
  React.useEffect(() => { S.obterDescricao(item.codigo).then((g) => { if (g) { const n = {}; Object.keys(g).forEach((k) => { if (g[k] != null) n[k] = g[k]; }); setD((p) => ({ ...p, ...n })); } }); }, [item.id]);
  const sugerir = async () => {
    setGerando(true);
    try {
      const r = await S.sugerirDescricaoIA({ ...d, codigo: item.codigo, descricao: item.descricao, ficha, web });
      setBruta(''); setPerguntas(r.perguntas); setFontes(r.fontes || []);
      if (r.texto_pt || r.texto_en) {
        // Texto novo SUBSTITUI os dois (idioma que não veio fica vazio): manter a tradução antiga ao lado do texto novo deixaria idiomas incoerentes (ex.: 220 V × 380 V).
        setD((p) => ({ ...p, texto_pt: r.texto_pt, texto_en: r.texto_en })); setIa(true);
        if (!(r.texto_pt && r.texto_en)) window.toast?.('A IA não escreveu os dois idiomas. O que falta ficou vazio — peça de novo ou preencha à mão antes de salvar.', 'warning');
      }
      else window.toast?.('A IA não escreveu o texto: precisa de mais dados (veja as perguntas). Cole a ficha técnica do fabricante e tente de novo.', 'warning');
    }
    catch (e) { setBruta(e.bruto || ''); window.toast?.(String(e.message || e), 'error'); }
    finally { setGerando(false); }
  };
  const salvar = async () => {
    setSalvando(true);
    try {
      await S.salvarDescricao(item.codigo, { ...d, gerado_por_ia: ia });
      await S.atualizarItem(item.id, { obs_vp: S.montarObsVP(d) || null });
      window.toast?.('Descrição salva e enviada ao lote (e guardada para os próximos).', 'success'); onSalvo && onSalvo(); onClose();
    } catch (e) { window.toast?.(String(e.message || e), 'error'); setSalvando(false); }
  };
  const campo = (k, rot, ph) => <label className="small" style={{ display: 'block' }}>{rot}<input className="input" style={{ width: '100%' }} placeholder={ph} value={d[k] || ''} onChange={(e) => set(k, e.target.value)} /></label>;
  const texto = (k, rot) => <label className="small" style={{ display: 'block' }}>{rot}<textarea className="input" rows={4} style={{ width: '100%' }} value={d[k] || ''} onChange={(e) => set(k, e.target.value)} /></label>;
  return (
    <Modal title={'Descrição para o fornecedor — ' + item.codigo} onClose={onClose} width={820}
      footer={<><Button variant="ghost" onClick={onClose}>Fechar</Button><Button variant="primary" onClick={salvar} disabled={salvando || !(d.texto_pt || d.texto_en)}>{salvando ? 'Salvando…' : 'Salvar descrição'}</Button></>}>
      <div className="stack" style={{ gap: 10 }}>
        <p className="small">Nossa descrição no Omie: <b>{item.descricao || '—'}</b>. Conte ao fornecedor onde a peça é usada e o que importa; a IA monta o texto em inglês (e em português, para nós). Você revisa antes de salvar — o que o fornecedor lê é o texto final.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {campo('aplicacao', 'Onde é aplicada', 'ex.: roldana do carro, porta de cabine…')}
          {campo('equipamento', 'Tipo de equipamento', 'elevador, escada rolante, esteira…')}
          {campo('tensao', 'Tensão', 'ex.: 220 VAC')}
          {campo('potencia', 'Potência', 'ex.: 0,75 kW')}
          {campo('medidas', 'Medidas', 'ex.: Ø 160 × 20 mm, furo 12 mm')}
          {campo('material', 'Material / acabamento', 'ex.: aço 304, nylon…')}
        </div>
        {campo('observacao', 'Observação nossa', 'qualquer detalhe que ajude o fornecedor a entender')}
        <label className="small" style={{ display: 'block' }}>Ficha técnica / texto do fabricante (cole aqui — é a melhor fonte para a IA)<textarea className="input" rows={5} style={{ width: '100%' }} placeholder="Cole o catálogo, a página do fabricante ou a descrição do fornecedor. A IA usa isto como base e não inventa além disso." value={ficha} onChange={(e) => setFicha(e.target.value)} /></label>
        <label className="small" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} /> Tentar pesquisar na internet (só funciona se a IA da VPS tiver acesso à web; ela diz se não tiver)</label>
        <div><Button variant="outline" icon="send" onClick={sugerir} disabled={gerando}>{gerando ? 'A IA está escrevendo…' : 'Sugerir com IA'}</Button> <span className="small muted">usa o Copiloto da VPS (20 perguntas por hora por pessoa)</span></div>
        {bruta && <div className="alert warning"><div><div className="alert__title">O que a IA respondeu</div><div className="alert__sub" style={{ whiteSpace: 'pre-wrap' }}>{bruta}</div></div></div>}
        {fontes.length > 0 && <div className="small">Fontes usadas pela IA: {fontes.map((f, i) => <span key={i}>{i ? ' · ' : ''}{/^https?:\/\//.test(f) ? <a href={f} target="_blank" rel="noopener noreferrer">{f}</a> : f}</span>)}</div>}
        {perguntas.length > 0 && <div className="alert warning"><div><div className="alert__title">A IA precisa saber</div><div className="alert__sub">{perguntas.map((q, i) => <div key={i}>• {q}</div>)} Responda nos campos acima (ou cole a ficha) e peça a sugestão de novo.</div></div></div>}
        {texto('texto_en', 'English (o fornecedor lê primeiro)')}
        {texto('texto_pt', 'Português (nosso)')}
      </div>
    </Modal>
  );
}

/* ---------- Detalhe do lote: mapa comparativo ---------- */
function CVDetalhe({ loteId, onVoltar, setRoute }) {
  const C = window.CotacoesVarejoCalc; const S = window.CotacoesVarejoStore;
  const [dados, setDados] = React.useState(null);
  const [erro, setErro] = React.useState(null);
  const [qtd, setQtd] = React.useState({});            // 'item|convite' -> texto
  const [ptax, setPtax] = React.useState(null);        // { valor, timestamp } — PTAX de compra mais recente (Banco Central)
  const [ptaxErro, setPtaxErro] = React.useState(null);
  const [forn, setForn] = React.useState([]);
  const [novoForn, setNovoForn] = React.useState('');
  const [podeGerenciar, setPodeGerenciar] = React.useState(false);
  const [perguntando, setPerguntando] = React.useState(null);   // { marcadas, limpar } — janela de pergunta por item
  const [salvando, setSalvando] = React.useState(false);
  const [aprovando, setAprovando] = React.useState(false);
  const [modalAprovar, setModalAprovar] = React.useState(false);
  const [ajustando, setAjustando] = React.useState(false);       // lote aprovado em modo de ajuste (quantidade / fornecedor por item)
  const [infoAjuste, setInfoAjuste] = React.useState(null);      // plano do ajuste aguardando conferência
  const [aplicandoAj, setAplicandoAj] = React.useState(false);
  const [confirmar, setConfirmar] = React.useState(null);   // { titulo, texto, rotulo, acao }
  const [modalPedir, setModalPedir] = React.useState(false);
  const [enviandoTodos, setEnviandoTodos] = React.useState(false);
  const [cc, setCc] = React.useState(() => (window.EmailEnvioHelper ? window.EmailEnvioHelper.ccSalvo() : ''));
  const ccOk = () => { const ruim = window.EmailEnvioHelper ? window.EmailEnvioHelper.ccInvalidos(cc) : []; if (ruim.length) { window.toast?.('Corrija o(s) e-mail(s) em cópia: ' + ruim.join(', '), 'warning'); return false; } return true; };
  const [sujo, setSujo] = React.useState(false);
  const [descItem, setDescItem] = React.useState(null);        // item cuja descrição p/ fornecedor está aberta
  const [npsConvite, setNpsConvite] = React.useState(null);    // convite sendo avaliado
  const [npsMap, setNpsMap] = React.useState({});
  const [busca, setBusca] = React.useState('');
  const [limite, setLimite] = React.useState(50);
  const [filtro, setFiltro] = React.useState('todos');   // filtro rápido do mapa (CVMapaCalc.FILTROS)
  const snapFiltro = React.useRef(null);   // lista congelada do filtro: a linha não some enquanto o comprador digita a quantidade
  const ordMapa = window.useOrdenacao();   // ordenar o mapa clicando no título da coluna (antes de qualquer return)
  const [substituir, setSubstituir] = React.useState(null);   // convite que está sendo substituído
  const [subForn, setSubForn] = React.useState('');
  const [subMotivo, setSubMotivo] = React.useState('');
  const [moverIt, setMoverIt] = React.useState(null);          // item que está sendo movido para outro lote
  const [renomeando, setRenomeando] = React.useState(false);
  const [reaproveitando, setReaproveitando] = React.useState(false);
  const fotosTentadas = React.useRef(false);

  React.useEffect(() => { window.PropostaStore?.temCapacidade?.('cotacoes-varejo', 'criar').then(setPodeGerenciar).catch(() => setPodeGerenciar(false)); }, []);
  React.useEffect(() => { S.fornecedoresCadastrados().then(setForn).catch(() => setForn([])); }, []);

  const [origens, setOrigens] = React.useState({});   // item do lote → pedidos de vendedores que o originaram (Solicitações de Compra)
  const [meusItens, setMeusItens] = React.useState(() => new Set());   // itens cuja quantidade o usuário pode editar (vendedor: só os que pediu; a regra é do banco)
  const carregar = React.useCallback(async () => {
    try {
      S.itensEditaveis(loteId).then((ids) => setMeusItens(new Set(ids))).catch(() => setMeusItens(new Set()));
      const d = await S.obterLote(loteId);
      if (d && window.SolicitacoesCompraStore) window.SolicitacoesCompraStore.origemDosItens(d.itens).then(setOrigens).catch(() => {});
      if (!d) { setErro('Lote não encontrado.'); return; }
      setDados(d);
      const m = {}; d.decisoes.forEach((x) => { m[x.item_id + '|' + x.convite_id] = String(x.quantidade); });
      setQtd(m); setSujo(false);
      return d;
    } catch (e) { setErro(e.message || String(e)); }
  }, [loteId]);
  React.useEffect(() => { carregar(); }, [carregar]);

  // Dólar do mapa = SEMPRE a PTAX de compra mais recente do Banco Central (Gelson, 29/11/2026). Nada de valor digitado ou congelado.
  const buscarPtax = React.useCallback(async () => {
    if (!window.CambioAPI) { setPtaxErro('módulo de câmbio não carregou'); return null; }
    try {
      const r = await window.CambioAPI.buscarUsdBrl();
      setPtax(r); setPtaxErro(null);
      S.registrarCambioDia(r.valor, r.timestamp);   // a resposta do fornecedor herda o dólar do dia (trigger no banco)
      return r;
    } catch (e) { setPtaxErro((e && e.message) || String(e)); return null; }
  }, []);
  React.useEffect(() => { if (dados) buscarPtax(); }, [dados && dados.lote.id]);

  // Perguntas por item aos fornecedores. A tabela só existe depois da migration 20261221100000: se a leitura falhar, o mapa fica sem selo
  // e sem barra (decisão escrita: recurso ainda desligado, não erro de gravação) e o motivo vai para o console.
  const [perguntas, setPerguntas] = React.useState([]);
  const carregarPerguntas = React.useCallback(() => {
    window.CVPerguntasStore.listarDoLote(loteId).then(setPerguntas).catch((e) => { console.warn('[perguntas] indisponível:', e && e.message); setPerguntas([]); });
  }, [loteId]);
  React.useEffect(() => { carregarPerguntas(); }, [carregarPerguntas]);
  const carregarNps = React.useCallback(() => { S.npsDosFornecedores().then(setNpsMap).catch(() => {}); }, []);
  React.useEffect(() => { carregarNps(); }, [carregarNps]);
  // 11/11/2026 (Gelson): a descrição técnica NÃO entra mais sozinha no item; o operador digita à mão
  // (o botão "descrição em inglês" continua guardando a descrição por produto, mas só quando ele pede).

  // Fotos: procura no banco / traz da Ficha Técnica uma vez por abertura.
  React.useEffect(() => {
    if (!dados || fotosTentadas.current) return;
    if (dados.itens.some((i) => i.foto_url == null || i.foto_url2 == null)) { fotosTentadas.current = true; S.resolverFotos(dados.lote.id, dados.itens).then(() => carregar()).catch(() => {}); }
  }, [dados && dados.lote.id]);

  if (erro) return <div className="page fade-in"><div className="alert danger"><Icon.warning /><div><div className="alert__title">Erro</div><div className="alert__sub">{erro}</div></div></div><Button variant="outline" onClick={onVoltar}>← Voltar</Button></div>;
  if (!dados) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando lote…</div>;

  const { lote, itens, convites, respostasMap } = dados;
  const aberto = lote.status === 'rascunho' || lote.status === 'em_cotacao';
  const editavel = podeGerenciar && aberto;
  const editaDecisao = editavel || (podeGerenciar && lote.status === 'aprovado' && ajustando);
  const st = CV_STATUS_LOTE[lote.status] || CV_STATUS_LOTE.rascunho;
  const respDe = (cid, iid) => { const r = respostasMap[cid + '|' + iid]; const cv = convites.find((x) => x.id === cid); return r ? { ...r, _moeda: cv && cv.moeda } : null; };

  const decisoesAtuais = [];
  Object.keys(qtd).forEach((k) => { const [item_id, convite_id] = k.split('|'); if (cvNum(qtd[k]) > 0) decisoesAtuais.push({ item_id, convite_id, quantidade: cvNum(qtd[k]) }); });
  const cambioNum = ptax ? cvNum(ptax.valor) : 0;
  const calc = C.consolidarPorFornecedor(itens, decisoesAtuais, respostasMap, convites, cambioNum);
  const resumoModal = { totalBRL: calc.totalBRL, porConvite: {} };
  Object.keys(calc.porConvite).forEach((cid) => { const cv = convites.find((x) => x.id === cid); resumoModal.porConvite[cid] = { ...calc.porConvite[cid], nome: cv.fornecedor_nome, moeda: cv.moeda }; });

  const setQ = (iid, cid, v) => { setQtd((p) => ({ ...p, [iid + '|' + cid]: v })); setSujo(true); };
  const salvar = async (silencioso) => {
    setSalvando(true);
    try {
      await S.salvarDecisoes(lote.id, decisoesAtuais, { pedidoAprovado: ajustando });
      if (!silencioso) window.toast?.('Decisões salvas.', 'success');
      await carregar();
    } catch (e) { window.toast?.('Erro ao salvar: ' + (e.message || e), 'error'); throw e; }
    finally { setSalvando(false); }
  };

  const convidar = async () => {
    const f = forn.find((x) => x.id === novoForn); if (!f) return;
    try { await S.convidarFornecedor(lote.id, f); setNovoForn(''); await carregar(); } catch (e) { window.toast?.(e.message || String(e), 'error'); }
  };
  const semQtd = itens.filter((i) => !(cvNum(i.quantidade_pedida) > 0));
  const travaQtd = () => {
    if (!semQtd.length) return false;
    window.toast?.('Informe a quantidade de ' + semQtd.length + ' produto(s) antes de pedir a cotação (' + semQtd.slice(0, 3).map((i) => i.codigo).join(', ') + (semQtd.length > 3 ? '…' : '') + '). O fornecedor precisa saber quanto queremos.', 'warning');
    return true;
  };
  const enviarEmailDireto = async (cv) => {
    if (travaQtd() || !ccOk()) return;
    try {
      const r = await S.enviarPorEmail(lote, cv, { cc });
      if (r.semEmail) { window.toast?.('Este fornecedor não tem e-mail no cadastro. Use "Link" ou "WhatsApp", ou complete o cadastro.', 'warning'); return; }
      if (r.enviouDireto) window.toast?.('E-mail enviado para ' + cv.email + '.', 'success');
      else { window.toast?.('Não consegui enviar direto — abrindo seu programa de e-mail.', 'warning'); window.open(r.mailto, '_blank'); }
      await carregar();
    } catch (e) { window.toast?.('Erro ao enviar: ' + (e.message || e), 'error'); }
  };
  const enviarTodosEmailDireto = async () => {
    if (travaQtd() || !ccOk()) return;
    setEnviandoTodos(true);
    let ok = 0, falha = 0;
    try {
      for (const cv of convites.filter((x) => x.status === 'rascunho' && x.email)) {
        try { const r = await S.enviarPorEmail(lote, cv, { cc }); if (r.enviouDireto) ok++; else falha++; } catch (e) { falha++; }
      }
      window.toast?.(ok + ' e-mail(s) enviado(s)' + (falha ? ' · ' + falha + ' não saiu(ram) — use "Copiar link" ou WhatsApp nesses.' : '.'), falha ? 'warning' : 'success');
      await carregar();
    } finally { setEnviandoTodos(false); }
  };
  const copiarLinkDireto = async (cv) => {
    if (travaQtd()) return;
    const link = S.portalUrl(cv.token);
    try { await navigator.clipboard.writeText(link); window.toast?.('Link copiado.', 'success'); } catch (e) { window.prompt('Copie o link:', link); }
    try { await S.marcarEnviado({ ...cv, lote_id: lote.id }, 'link'); await carregar(); } catch (e) {}
  };
  const zapDireto = async (cv) => {
    if (travaQtd()) return;
    const f = forn.find((x) => x.id === cv.fornecedor_id); const tel = f && f.telefone;
    if (!tel) { window.toast?.('Sem telefone no cadastro deste fornecedor.', 'warning'); return; }
    window.open(S.whatsAppHref(tel, lote, cv), '_blank');
    try { await S.marcarEnviado({ ...cv, lote_id: lote.id }, 'whatsapp', tel); await carregar(); } catch (e) {}
  };
  /* Lote em rascunho = ainda aceita produtos. O 1º envio (e-mail, WhatsApp ou "Copiar link", que também registra envio) fecha o lote, então pergunta antes. */
  const fecharAntes = (acao, validar) => {
    if (validar && validar()) return;
    if (lote.status !== 'rascunho') return acao();
    setConfirmar({
      titulo: 'Enviar a cotação e fechar o lote', rotulo: 'Enviar e fechar o lote',
      texto: 'Ao enviar a cotação aos fornecedores, o lote ' + lote.numero + ' fecha e não aceita mais produtos. Quer mesmo fechar o lote agora?',
      acao: async () => { await acao(); },
    });
  };
  const enviarEmail = (cv) => fecharAntes(() => enviarEmailDireto(cv), () => (semQtd.length > 0 && travaQtd()) || false);
  const enviarTodosEmail = () => fecharAntes(() => enviarTodosEmailDireto(), () => (semQtd.length > 0 && travaQtd()) || false);
  const copiarLink = (cv) => fecharAntes(() => copiarLinkDireto(cv), () => (semQtd.length > 0 && travaQtd()) || false);
  const zap = (cv) => fecharAntes(() => zapDireto(cv), () => (semQtd.length > 0 && travaQtd()) || false);
  const rodada = async (cv) => { try { await S.novaRodada(cv); window.toast?.('Nova rodada aberta — reenvie o link ao fornecedor.', 'success'); await carregar(); } catch (e) { window.toast?.(String(e.message || e), 'error'); } };
  const tirar = (cv) => setConfirmar({
    titulo: 'Remover fornecedor do lote', rotulo: 'Remover fornecedor',
    texto: 'Remover ' + cv.fornecedor_nome + ' deste lote? Ele sai do mapa e as quantidades que você digitou para ele são zeradas. O link que ele recebeu deixa de funcionar. O que ele respondeu e as conversas continuam guardados em "Fornecedores removidos" — nada é apagado. Para trocar por outro, use "Substituir".',
    acao: async () => {
      await S.removerConvite(cv.id, 'Removido pelo comprador');
      setQtd((p) => { const n = {}; Object.keys(p).forEach((k) => { if (k.split('|')[1] !== cv.id) n[k] = p[k]; }); return n; });
      window.toast?.(cv.fornecedor_nome + ' removido do lote.', 'success');
      await carregar();
    },
  });
  const cancelarLoteConfirmado = () => setConfirmar({
    titulo: 'Cancelar este lote', rotulo: 'Cancelar o lote',
    texto: 'Cancelar o lote ' + lote.numero + '? Ele sai da lista e os produtos deixam de aparecer "em cotação". Nada é enviado ao Omie.',
    acao: async () => { await S.cancelarLote(lote.id); window.toast?.('Lote ' + lote.numero + ' cancelado.', 'success'); onVoltar(); },
  });
  const trocarFoto = async (item, file) => {
    if (!file) return;
    try { const url = await S.enviarFoto(item.codigo, file); await S.atualizarItem(item.id, { foto_url: url }); await carregar(); window.toast?.('Foto salva no banco de fotos (' + item.codigo + ').', 'success'); }
    catch (e) { window.toast?.('Erro ao salvar a foto: ' + (e.message || e), 'error'); }
  };
  const addFotosManuais = async (item, files) => {
    let atual = item;
    try {
      for (const f of Array.from(files || [])) {
        if ((atual.fotos_manuais || []).length >= S.MAX_FOTOS_MANUAIS) { window.toast?.('Máximo de ' + S.MAX_FOTOS_MANUAIS + ' fotos manuais — as demais foram ignoradas.', 'warning'); break; }
        atual = { ...atual, fotos_manuais: await S.adicionarFotoManual(atual, f) };
      }
      await carregar();
    } catch (e) { window.toast?.('Erro ao enviar a foto: ' + (e.message || e), 'error'); await carregar(); }
  };
  const tirarFotoManual = async (item, url) => {
    if (!window.confirm('Remover esta foto?')) return;
    try { await S.removerFotoManual(item, url); await carregar(); } catch (e) { window.toast?.('Erro: ' + (e.message || e), 'error'); }
  };
  /* Tira a foto do banco SÓ deste item do lote (o banco de fotos do produto fica intacto). '' = removida de propósito: o resolvedor não a traz de volta. */
  const tirarFotoBanco = async (item, campo) => {
    if (!window.confirm('Remover esta foto do produto ' + item.codigo + ' neste lote?')) return;
    try { await S.atualizarItem(item.id, { [campo]: '' }); await carregar(); } catch (e) { window.toast?.('Erro: ' + (e.message || e), 'error'); }
  };
  // Vendedor (sem alçada de comprador) altera só a quantidade dos itens que ele pediu; o banco confere de novo.
  const ajustarMinhaQtd = async (item, valor) => {
    try {
      const r = await S.ajustarQuantidade(item.id, valor); await carregar();
      window.toast?.('Quantidade de ' + item.codigo + ' salva.' + (r && r.lote_status === 'em_cotacao' ? ' O lote já está em cotação: o comprador foi avisado.' : ''), r && r.lote_status === 'em_cotacao' ? 'warning' : 'success');
    } catch (e) { window.toast?.(String(e.message || e), 'error'); await carregar(); }
  };
  const editarItem = async (item, campo, valor) => { try { await S.atualizarItem(item.id, { [campo]: valor, ...(campo === 'medida' && valor != null && !item.medida_unidade ? { medida_unidade: 'm' } : {}) }); await carregar(); if (campo === 'quantidade_pedida') window.toast?.('Quantidade de ' + item.codigo + ' salva.', 'success'); if (campo === 'medida') window.toast?.('Medida de ' + item.codigo + ' salva.', 'success'); } catch (e) { window.toast?.(String(e.message || e), 'error'); } };
  // Lote em rascunho: o produto que veio de um pedido de vendedor VOLTA à fila de Solicitações (não fica "alocado" para sempre).
  const tirarItem = (item) => {
    const doVendedor = (origens[item.id] || []).length > 0 && lote.status === 'rascunho';
    setConfirmar({
      titulo: doVendedor ? 'Devolver produto à solicitação' : 'Tirar produto do lote', rotulo: doVendedor ? 'Devolver à solicitação' : 'Tirar produto',
      texto: doVendedor
        ? 'Tirar ' + item.codigo + ' deste lote e devolvê-lo à fila de Solicitações? O pedido do vendedor volta a "não alocado" (aba Pedidos › Solicitações) e pode ser alocado em outro lote.'
        : 'Tirar ' + item.codigo + ' deste lote? Ele sai do mapa e da cotação; as respostas já dadas pelos fornecedores ficam guardadas no histórico.',
      acao: async () => { if (lote.status === 'rascunho') await S.devolverItem(item.id); else await S.removerItem(item.id); await carregar(); },
    });
  };

  /* Baixar o pedido para dupla conferência (Excel / PDF): o que está nas células do mapa agora (inclusive o ainda não salvo). */
  const baixarPedido = async (formato) => {
    try {
      const linhas = C.linhasDoPedido(itens, decisoesAtuais, respostasMap, convites);
      if (!linhas.length) { window.toast?.('Ainda não há quantidades decididas para baixar.', 'warning'); return; }
      if (sujo) window.toast?.('Atenção: o arquivo inclui quantidades que você ainda não salvou.', 'warning');
      const comLinha = new Set(linhas.map((l) => l.fornecedor + '|' + l.moeda));
      const semPedido = (convites || []).filter((c) => c.status === 'respondido' && !c.removido_em && !comLinha.has((c.fornecedor_nome || '') + '|' + String(c.moeda || 'USD').toUpperCase()))
        .map((c) => {
          const moeda = String(c.moeda || 'USD').toUpperCase();
          const ls = (itens || []).map((it) => {
            const r = respostasMap && respostasMap[c.id + '|' + it.id]; if (!r) return null;
            const q = Number(it.quantidade_pedida) || 0; const pf = C.precoNaQuantidade(r.faixas, q > 0 ? q : 1); const preco = pf ? pf.preco : 0;
            return { fornecedor: c.fornecedor_nome || '', moeda, codigo: it.codigo, descricao: it.descricao || '', unidade: it.unidade || '', medida: Number(it.medida) > 0 ? Number(it.medida) : null, medida_unidade: Number(it.medida) > 0 ? (it.medida_unidade || 'm') : '', quantidade: q, preco, total: preco * q,
              prazo: r.lead_time_dias != null ? r.lead_time_dias : null, exige_certificado: !!it.exige_certificado, tem_certificado: !!(r.tem_certificado || r.certificado_url), semPreco: !pf };
          }).filter(Boolean);
          return { fornecedor: c.fornecedor_nome || '', moeda, linhas: ls };
        });
      if (formato === 'xlsx') await window.CotacoesVarejoExport.baixarExcel(lote, linhas, semPedido); else window.CotacoesVarejoExport.baixarPDF(lote, linhas, semPedido);
    } catch (e) { window.toast?.('Não consegui gerar o arquivo: ' + ((e && e.message) || e), 'error'); }
  };

  /* Ajuste do pedido aprovado: salva as decisões, compara com as P.I. rascunho e mostra o que vai mudar antes de aplicar. */
  const revisarAjuste = async () => {
    setAplicandoAj(true);
    try {
      await salvar(true);
      const p = await buscarPtax();
      if (!p) throw new Error('PTAX do dia indisponível no Banco Central — tente de novo em instantes.');
      const d = await S.obterLote(lote.id);
      const info = await S.planejarAjuste(d, p);
      setInfoAjuste({ ...info, dados: d, ptax: p });
    } catch (e) { window.toast?.('Erro ao conferir o ajuste: ' + (e.message || e), 'error'); }
    finally { setAplicandoAj(false); }
  };
  const aplicarAjuste = async (reenviarIds) => {
    setAplicandoAj(true);
    try {
      const res = await S.aplicarAjuste(infoAjuste.dados, infoAjuste.ptax);
      const avisos = res.avisos.slice();
      if (reenviarIds && reenviarIds.length) {
        const d2 = await S.obterLote(lote.id);
        for (const cid of reenviarIds) {
          const novo = res.plano.novos.includes(cid);
          try { await S.reenviarProforma(d2, cid, { ajuste: novo ? 'novo' : 'atualizado' }); }
          catch (e) { avisos.push('Proforma de ' + ((convites.find((x) => x.id === cid) || {}).fornecedor_nome || cid) + ' não saiu: ' + ((e && e.message) || e) + ' — use "Reenviar pedido de Proforma" na aba P.I.'); }
        }
      }
      if (avisos.length) window.toast?.('Ajustes aplicados, com avisos: ' + avisos.join(' | '), 'warning');
      else window.toast?.('Pedido ajustado: ' + res.feitos.alterados.length + ' P.I. atualizada(s), ' + res.feitos.novos.length + ' nova(s), ' + res.feitos.removidos.length + ' excluída(s).', 'success');
      setInfoAjuste(null); setAjustando(false); await carregar();
    } catch (e) { window.toast?.('Erro ao aplicar o ajuste: ' + (e.message || e), 'error'); }
    finally { setAplicandoAj(false); }
  };

  const aprovar = async () => {
    setAprovando(true);
    try {
      await salvar(true);
      const p = await buscarPtax();   // PTAX do momento da aprovação
      if (!p) throw new Error('PTAX do dia indisponível no Banco Central — tente de novo em instantes.');
      const d = await S.obterLote(lote.id);
      const res = await S.aprovarLote(d, p);
      if (res.erros.length) window.toast?.('Atenção: ' + res.erros.join(' | ') + (res.completo ? '' : ' — corrija e aprove de novo; o que já foi criado não se repete.'), 'warning');
      else window.toast?.('Lote aprovado. P.I. em rascunho criada(s): ' + res.requisicoes.map((r) => r.pi_numero).join(', ') + '. Acompanhe a Proforma na RFQ Importação.', 'success');
      setModalAprovar(false); await carregar();
    } catch (e) { window.toast?.('Erro ao aprovar: ' + (e.message || e), 'error'); }
    finally { setAprovando(false); }
  };

  const fornecedoresLivres = forn.filter((f) => !convites.some((c) => c.fornecedor_id === f.id));
  const termo = busca.trim().toLowerCase();
  const itensBusca = termo ? itens.filter((i) => ((i.codigo || '') + ' ' + (i.descricao || '')).toLowerCase().includes(termo)) : itens;
  // Quantidade de referência do item (a comprada, senão a pedida) — a mesma usada para escolher o preço da faixa.
  const qtdCompradaDe = (it) => decisoesAtuais.filter((d) => d.item_id === it.id).reduce((a, d) => a + d.quantidade, 0);
  const qtdRefDe = (it) => { const c = qtdCompradaDe(it); return c > 0 ? c : cvNum(it.quantidade_pedida); };
  const gettersMapa = {
    codigo: (it) => it.codigo, descricao: (it) => it.descricao,
    qtd: (it) => cvNum(it.quantidade_pedida), comprar: (it) => qtdCompradaDe(it),
  };
  convites.forEach((cv) => {
    gettersMapa['f:' + cv.id] = (it) => {
      const r = respDe(cv.id, it.id);
      const a = r ? C.precoNaQuantidade(r.faixas, qtdRefDe(it)) : null;
      return a && a.preco > 0 ? a.preco : null;   // sem preço vai sempre ao fim
    };
  });
  // Total da linha (preço × quantidade): decidido em negrito; sem decisão, prévia = menor preço × qtd. pedida (cinza).
  const moedaPorConvite = {}; convites.forEach((cv) => { moedaPorConvite[cv.id] = cv.moeda; });
  const totalLinhaDe = (it) => {
    const ri = {}; convites.forEach((cv) => { ri[cv.id] = respDe(cv.id, it.id); });
    return C.totalDaLinha(it, decisoesAtuais.filter((d) => d.item_id === it.id), ri, moedaPorConvite, cambioNum);
  };
  const totaisLinha = {}; itens.forEach((it) => { totaisLinha[it.id] = totalLinhaDe(it); });
  gettersMapa.total = (it) => C.valorOrdenavel(totaisLinha[it.id], cambioNum);
  const previaLote = {}; let previaBRL = 0; let previaBRLok = true; let previaItens = 0;
  itens.forEach((it) => {
    const t = totaisLinha[it.id]; if (!t || t.tipo !== 'previa') return;
    previaItens++; previaLote[t.moeda] = (previaLote[t.moeda] || 0) + t.subtotal;
    const brl = C.paraReais(t.subtotal, t.moeda, cambioNum); if (brl == null) previaBRLok = false; else previaBRL += brl;
  });
  const nomeConvite = (cid) => { const cv = convites.find((x) => x.id === cid); return cv ? cv.fornecedor_nome : '—'; };
  // ★ comprar tudo deste fornecedor: preenche a qtd. pedida nas linhas em que ele deu preço; não mexe em item já decidido com outro.
  const comprarTudoDe = (cv) => {
    const alvo = []; let jaComOutro = 0;
    itens.forEach((it) => {
      const qp = cvNum(it.quantidade_pedida); if (!(qp > 0)) return;
      const r = respDe(cv.id, it.id); if (!r || !C.precoNaQuantidade(r.faixas, qp)) return;
      if (decisoesAtuais.some((d) => d.item_id === it.id && d.convite_id !== cv.id)) { jaComOutro++; return; }
      alvo.push(it);
    });
    if (!alvo.length) { window.toast?.(cv.fornecedor_nome + ' não tem preço em nenhum item livre deste lote.', 'warning'); return; }
    setConfirmar({
      titulo: 'Comprar tudo de ' + cv.fornecedor_nome + '?',
      texto: 'Preencher a quantidade pedida de ' + alvo.length + ' item(ns) com ' + cv.fornecedor_nome + '.'
        + (jaComOutro ? ' ' + jaComOutro + ' item(ns) já decidido(s) com outro fornecedor ficam como estão.' : '')
        + ' Nada é gravado até você clicar em "Salvar decisões".',
      rotulo: 'Preencher ' + alvo.length + ' item(ns)',
      acao: async () => {
        setQtd((p) => { const n = { ...p }; alvo.forEach((it) => { n[it.id + '|' + cv.id] = String(it.quantidade_pedida); }); return n; });
        setSujo(true);
      },
    });
  };
  const melhorDe = (it) => { const ri = {}; convites.forEach((cv) => { ri[cv.id] = respDe(cv.id, it.id); }); return C.melhorConvite(ri, qtdRefDe(it), { moedas: moedaPorConvite, cambio: cambioNum }); };
  // Menor preço: a quantidade pedida vai para o fornecedor mais barato (mesma regra do verde da tela) e as dos demais são zeradas. Nada é gravado até "Salvar decisões".
  const aplicarPlanoMenor = (plano) => {
    setQtd((p) => {
      const n = { ...p };
      plano.forEach((x) => { x.zerar.forEach((cid) => { delete n[x.itemId + '|' + cid]; }); n[x.itemId + '|' + x.conviteId] = String(x.qtd); });
      return n;
    });
    setSujo(true);
  };
  const planoMenor = (lista, soSemDecisao) => window.CVMapaCalc.planoMenorPreco(lista, { convites, melhorDe, qtdCompradaDe, soSemDecisao });
  const escolherMenorPreco = (it) => {
    const pl = planoMenor([it], false);
    if (!pl.length) { window.toast?.('Nenhum fornecedor deu preço para ' + it.codigo + ', ou o item está sem quantidade pedida.', 'warning'); return; }
    const venc = nomeConvite(pl[0].conviteId);
    if (qtdCompradaDe(it) > 0) {
      setConfirmar({ titulo: 'Trocar a decisão de ' + it.codigo + '?', texto: 'O item já tem quantidade decidida. Ela será trocada pela quantidade pedida (' + cvFmtNum(pl[0].qtd) + ') com o menor preço: ' + venc + '. Nada é gravado até você clicar em "Salvar decisões".', rotulo: 'Trocar para ' + venc, acao: async () => aplicarPlanoMenor(pl) });
    } else aplicarPlanoMenor(pl);
  };
  // Barra lateral: a quantidade pedida vai para ESTE fornecedor e as dos demais do item são zeradas. Nada é gravado até "Salvar decisões".
  const escolherFornecedor = (it, cv) => {
    const qp = cvNum(it.quantidade_pedida);
    if (!(qp > 0)) { window.toast?.(it.codigo + ' está sem quantidade pedida.', 'warning'); return; }
    const plano = [{ itemId: it.id, conviteId: cv.id, qtd: qp, zerar: convites.filter((c) => c.id !== cv.id).map((c) => c.id) }];
    const jaTemOutro = decisoesAtuais.some((d) => d.item_id === it.id && d.convite_id !== cv.id);
    if (jaTemOutro) setConfirmar({ titulo: 'Trocar a decisão de ' + it.codigo + '?', texto: 'O item já tem quantidade com outro fornecedor. Ela será trocada pela quantidade pedida (' + cvFmtNum(qp) + ') com ' + cv.fornecedor_nome + '. Nada é gravado até você clicar em "Salvar decisões".', rotulo: 'Trocar para ' + cv.fornecedor_nome, acao: async () => aplicarPlanoMenor(plano) });
    else aplicarPlanoMenor(plano);
  };
  const menorPrecoEmTodos = () => {
    const pl = planoMenor(itens, true);
    if (!pl.length) { window.toast?.('Não há item sem decisão com preço e quantidade pedida.', 'warning'); return; }
    setConfirmar({ titulo: 'Menor preço em todos os itens sem decisão?', texto: 'A quantidade pedida de ' + pl.length + ' item(ns) vai para o fornecedor mais barato de cada um. Itens já decididos ficam como estão. Nada é gravado até você clicar em "Salvar decisões".', rotulo: 'Preencher ' + pl.length + ' item(ns)', acao: async () => aplicarPlanoMenor(pl) });
  };
  // O filtro vale para a foto das decisões SALVAS (o `dados` carregado): digitar uma quantidade não tira a linha da tela no meio da digitação.
  let idsFiltro = null;
  if (filtro !== 'todos') {
    const sn = snapFiltro.current;
    if (sn && sn.filtro === filtro && sn.dados === dados) idsFiltro = sn.ids;
    else {
      idsFiltro = new Set(itens.filter((it) => window.CVMapaCalc.itemPassa(filtro, { comprada: qtdCompradaDe(it), qtdRef: qtdRefDe(it), resps: convites.map((cv) => respDe(cv.id, it.id)), cambio: cambioNum })).map((it) => it.id));
      snapFiltro.current = { filtro, dados, ids: idsFiltro };
    }
  }
  const itensPorFiltro = idsFiltro ? itensBusca.filter((it) => idsFiltro.has(it.id)) : itensBusca;
  const itensFiltrados = ordMapa.aplicar(itensPorFiltro, gettersMapa);
  const itensVisiveis = itensFiltrados.slice(0, limite);
  // Título de coluna ordenável: ⇅ esmaecido quando inativa, ▲/▼ quando ativa (o ciclo de clique é o do useOrdenacao).
  const cvTh = (chave, rotulo, props) => {
    const p = props || {}; const ativo = ordMapa.ord.chave === chave;
    return (
      <th key={p.key} className={p.className} title={p.title || 'Clique para ordenar'} aria-sort={ativo ? (ordMapa.ord.dir === 1 ? 'ascending' : 'descending') : 'none'}
        style={{ cursor: 'pointer', userSelect: 'none', ...(p.style || {}) }} onClick={() => ordMapa.alternar(chave)}>
        {rotulo}<span className="cv-sort" style={{ marginLeft: 5, opacity: ativo ? 1 : .35, color: ativo ? 'var(--vp-yellow,#f6c000)' : undefined }}>{ativo ? (ordMapa.ord.dir === 1 ? '▲' : '▼') : '⇅'}</span>
      </th>
    );
  };
  const chaveNps = (cv) => npsMap[cv.fornecedor_id] || npsMap[String(cv.fornecedor_nome || '').toLowerCase()] || null;
  const abrirSubstituir = (cv) => { setSubstituir(cv); setSubForn(''); setSubMotivo(''); };
  const confirmarSubstituir = async () => {
    const f = forn.find((x) => x.id === subForn); if (!f || !substituir) return;
    try {
      await S.substituirConvite(lote.id, substituir, f, subMotivo.trim() || null);
      setQtd((p) => { const n = {}; Object.keys(p).forEach((k) => { if (k.split('|')[1] !== substituir.id) n[k] = p[k]; }); return n; });
      window.toast?.(substituir.fornecedor_nome + ' substituído por ' + (f.nome_fantasia || f.razao_social) + '. Envie a cotação ao novo fornecedor.', 'success');
      setSubstituir(null); await carregar();
    } catch (e) { window.toast?.(String(e.message || e), 'error'); }
  };

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule" />Suprimentos · Cotações de Varejo</div>
          <h1 className="page-head__title">{lote.numero} <Badge variant={st.variant}>{st.label}</Badge></h1>
          <p className="page-head__sub">{lote.titulo ? lote.titulo + ' · ' : ''}{editavel && <button type="button" className="link-btn" title="Renomear o lote" onClick={() => setRenomeando(true)}>✎ {lote.titulo ? 'renomear' : 'dar um nome ao lote'}</button>}{editavel ? ' · ' : ''}Criado por {lote.criado_por_nome || lote.criado_por || '—'} em {cvFmtData(lote.created_at)}. Em cada célula digite a quantidade que vai comprar daquele fornecedor (pode dividir, e pode ser mais ou menos que o pedido).</p>
        </div>
        <div className="page-head__r">
          <Button variant="outline" onClick={onVoltar}>← Lotes</Button>
          {podeGerenciar && !ajustando && <Button variant="outline" icon="copy" onClick={() => setReaproveitando(true)} title="Cria uma cotação nova (número seguinte) a partir desta, podendo tirar ou acrescentar produtos">Reaproveitar cotação</Button>}
          {editavel && sujo && <Button variant="outline" icon="check" onClick={() => salvar(false)} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar decisões'}</Button>}
          {decisoesAtuais.length > 0 && <Button variant="outline" onClick={() => baixarPedido('xlsx')} title="Planilha com o pedido por fornecedor, para conferir item a item">Baixar Excel</Button>}
          {decisoesAtuais.length > 0 && <Button variant="outline" onClick={() => baixarPedido('pdf')} title="PDF do pedido por fornecedor, para imprimir e conferir">Baixar PDF</Button>}
          {podeGerenciar && lote.status === 'aprovado' && !ajustando && <Button variant="outline" icon="edit" onClick={() => setAjustando(true)} title="Mudar quantidades ou trocar o fornecedor de um item mesmo depois de aprovado">Ajustar pedido aprovado</Button>}
          {ajustando && <Button variant="primary" icon="check" onClick={revisarAjuste} disabled={aplicandoAj || salvando}>{aplicandoAj ? 'Conferindo…' : 'Revisar e aplicar ajustes'}</Button>}
          {ajustando && <Button variant="ghost" onClick={() => { setAjustando(false); carregar(); }} disabled={aplicandoAj}>Cancelar ajuste</Button>}
          {editavel && <Button variant={convites.some((c) => c.status !== 'rascunho') ? 'outline' : 'primary'} icon="send" onClick={() => { if (!travaQtd()) setModalPedir(true); }} disabled={!convites.length} title={convites.length ? '' : 'Convide ao menos um fornecedor abaixo'}>Pedir cotação ao fornecedor</Button>}
          {editavel && <Button variant={convites.some((c) => c.status !== 'rascunho') ? 'primary' : 'outline'} icon="check" onClick={() => setModalAprovar(true)} disabled={!decisoesAtuais.length} title={decisoesAtuais.length ? '' : 'Só depois que os fornecedores responderem e você digitar as quantidades a comprar'}>Aprovar vencedor e pedir P.I.</Button>}
          {editavel && <Button variant="ghost" onClick={cancelarLoteConfirmado}>Cancelar lote</Button>}
        </div>
      </div>

      {lote.status === 'aprovado' && (
        <div className="alert success" style={{ marginBottom: 16 }}><Icon.check /><div><div className="alert__title">Lote aprovado em {cvFmtData(lote.aprovado_em)}</div>
          <div className="alert__sub">{(lote.requisicoes || []).filter((r) => !r.cancelado).map((r) => r.pi_numero ? r.fornecedor + ' → P.I. em rascunho ' + r.pi_numero + ' (' + r.itens + ' itens' + (r.proforma_desatualizada ? ', Proforma desatualizada — reenvie' : r.proforma === 'enviada' ? ', Proforma pedida' : r.proforma ? ', Proforma: ver tratativa' : '') + ')' : r.fornecedor + ' → requisição ' + r.req_omie + ' (' + r.itens + ' itens)').join(' · ') || '—'}</div></div></div>
      )}

      <Card title="Fornecedores convidados" sub="Só fornecedores já cadastrados em Cadastros › Fornecedores. Cada um recebe um link próprio e nunca vê os preços dos outros.">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div className="small" style={{ flexBasis: '100%' }}>
            {ptax
              ? <><b>Dólar usado nas contas: PTAX de compra (Banco Central) R$ {Number(ptax.valor).toFixed(4).replace('.', ',')}</b>{ptax.timestamp ? ' · cotação de ' + cvFmtData(ptax.timestamp) : ''}</>
              : <span style={{ color: 'var(--vp-amber-700, #b45309)' }}><b>PTAX indisponível agora</b>{ptaxErro ? ' (' + ptaxErro + ')' : ''} — totais em R$ não calculados. <button type="button" className="link-btn" onClick={buscarPtax}>tentar de novo</button></span>}
            {lote.cambio_usd_brl && <div className="muted">Dólar quando a cotação foi enviada: R$ {Number(lote.cambio_usd_brl).toFixed(4).replace('.', ',')}{lote.cambio_cotacao_em ? ' (' + cvFmtData(lote.cambio_cotacao_em) + ')' : ''}{ptax && Number(lote.cambio_usd_brl) > 0 ? ' · PTAX de hoje ' + ((ptax.valor / Number(lote.cambio_usd_brl) - 1) * 100 >= 0 ? '+' : '') + ((ptax.valor / Number(lote.cambio_usd_brl) - 1) * 100).toFixed(1).replace('.', ',') + '%' : ''} — só referência, não entra nas contas.</div>}
          </div>
          {convites.length === 0 && <span className="small muted">Nenhum fornecedor convidado ainda.</span>}
          {convites.map((cv) => {
            const s = CV_STATUS_CONVITE[cv.status] || CV_STATUS_CONVITE.rascunho;
            return (
              <div key={cv.id} style={{ border: '1px solid var(--border, #e5e7eb)', borderRadius: 8, padding: '8px 10px', minWidth: 230 }}>
                <div style={{ fontWeight: 800 }}>{cv.fornecedor_nome} <Badge variant={s.variant}>{s.label}</Badge></div>
                <div className="small muted">{cv.moeda} · rodada {cv.rodada}{cv.respondido_em ? ' · respondeu ' + cvFmtData(cv.respondido_em) : ''}</div>
                {(() => { const n = chaveNps(cv); return <div className="small" style={{ cursor: 'pointer' }} onClick={() => setNpsConvite(cv)} title="Ver e registrar a avaliação (NPS) deste fornecedor">{n ? '★ ' + Number(n.geral).toFixed(1).replace('.', ',') + ' · ' + n.avaliacoes + ' aval.' : 'sem avaliação'} <span style={{ color: 'var(--vp-info, #1d6fd1)' }}>{(cv.status === 'respondido' || lote.status === 'aprovado') ? '· avaliar' : '· ver'}</span></div>; })()}
                {(() => {
                  const rs = (dados.respostas || []).filter((r) => r.convite_id === cv.id && r.cambio_resposta).sort((a, b) => String(b.cambio_resposta_em).localeCompare(String(a.cambio_resposta_em)));
                  if (!rs.length) return null;
                  const base = Number(lote.cambio_usd_brl) || 0; const d = base > 0 ? (Number(rs[0].cambio_resposta) / base - 1) * 100 : null;
                  return <div className="small muted" title="Dólar do dia em que o fornecedor respondeu, comparado ao dólar fixado na cotação">Dólar na resposta: R$ {Number(rs[0].cambio_resposta).toFixed(4).replace('.', ',')}{d != null ? ' (' + (d >= 0 ? '+' : '') + d.toFixed(1).replace('.', ',') + '% vs. cotação)' : ''}</div>;
                })()}
                {editavel && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <button className="link-btn" onClick={() => enviarEmail(cv)}>E-mail</button>
                    <button className="link-btn" onClick={() => zap(cv)}>WhatsApp</button>
                    <button className="link-btn" onClick={() => copiarLink(cv)}>Link</button>
                    {cv.status === 'respondido' && <button className="link-btn" onClick={() => rodada(cv)} title="Pede ao fornecedor que atualize os preços (2ª rodada de negociação)">Nova rodada</button>}
                    <Button variant="outline" size="sm" onClick={() => abrirSubstituir(cv)} title="Troca este fornecedor por outro cadastrado; o antigo fica no histórico">Substituir</Button>
                    <Button variant="outline" size="sm" onClick={() => tirar(cv)} title="Tira este fornecedor do lote (para trocar por outro ou desistir de cotar com ele)">Remover fornecedor</Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {editavel && window.EmailCcInput && <div style={{ marginTop: 12, maxWidth: 520 }}><window.EmailCcInput value={cc} onChange={setCc} /></div>}
        {editavel && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12, flexWrap: 'wrap' }}>
            <select className="input" style={{ minWidth: 260 }} value={novoForn} onChange={(e) => setNovoForn(e.target.value)}>
              <option value="">Convidar fornecedor cadastrado…</option>
              {fornecedoresLivres.map((f) => { const n = npsMap[f.id]; return <option key={f.id} value={f.id}>{f.nome_fantasia || f.razao_social}{n ? ' ★' + Number(n.geral).toFixed(1).replace('.', ',') : ''}{f.email ? '' : ' (sem e-mail)'}</option>; })}
            </select>
            <Button variant="outline" size="sm" onClick={convidar} disabled={!novoForn}>Convidar</Button>
            <button className="link-btn" onClick={() => { if (setRoute) { setRoute('cadastro-fornecedores'); return; } try { window.VpRouter.navigate('cadastro-fornecedores'); window.dispatchEvent(new PopStateEvent('popstate')); } catch (e) { window.location.href = '/cadastros/cadastro-fornecedores'; } }} title="Fornecedor novo precisa existir no cadastro antes de entrar no lote">+ Cadastrar novo fornecedor</button>
          </div>
        )}
      </Card>

      {semQtd.length > 0 && editavel && (
        <div className="alert warning" style={{ marginTop: 12 }}><Icon.warning /><div><div className="alert__title">{semQtd.length} produto(s) sem quantidade</div><div className="alert__sub">Estes itens não tinham sugestão de compra. Preencha a coluna "Qtd. pedida" (campo amarelo) antes de enviar a cotação.</div></div></div>
      )}
      {(dados.convitesRemovidos || []).length > 0 && (
        <>
          <div style={{ height: 12 }} />
          <Card title="Fornecedores removidos ou substituídos (histórico)" sub="Ficam guardados: respostas, preços e conversas não se perdem. O link que receberam deixou de funcionar.">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {dados.convitesRemovidos.map((cv) => {
                const nResp = (dados.respostas || []).filter((r) => r.convite_id === cv.id).length;
                const novo = dados.convites.find((x) => x.substitui_convite_id === cv.id);
                return (
                  <div key={cv.id} style={{ border: '1px dashed var(--border, #cbd5e1)', borderRadius: 8, padding: '8px 10px', minWidth: 230, opacity: .85 }}>
                    <div style={{ fontWeight: 800 }}>{cv.fornecedor_nome} <Badge variant="neutral">removido</Badge></div>
                    <div className="small muted">{cvFmtData(cv.removido_em)}{cv.removido_por ? ' · ' + cv.removido_por : ''}</div>
                    <div className="small">{cv.removido_motivo || '—'}{novo ? ' → substituído por ' + novo.fornecedor_nome : ''}</div>
                    <div className="small muted">{nResp} resposta(s) guardada(s){cv.respondido_em ? ' · respondeu ' + cvFmtData(cv.respondido_em) : ''}</div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      <div style={{ height: 12 }} />
      <Card title="Mapa comparativo" sub={convites.length ? 'Verde = menor preço para a quantidade em questão. ★ = comprar a quantidade pedida deste fornecedor. "detalhes" abre faixas de preço, fotos e observações.' : 'Convide fornecedores acima para montar o comparativo.'}>
        <window.CVMapaCompacto ctx={{
          convites, itens, itensVisiveis, itensFiltrados, totalItens: itens.length, editavel, editaDecisao, lote, aberto, meusItens, origens, qtd, calc, cambioNum, totaisLinha,
          respDe, qtdCompradaDe, qtdRefDe, melhorDe, nomeConvite, S, previaItens, previaLote, previaBRL, previaBRLok,
          busca, setBusca: (v) => { setBusca(v); setLimite(50); }, filtro, setFiltro: (v) => { setFiltro(v); setLimite(50); }, maisLinhas: () => setLimite((l) => l + 50),
          podePerguntar: podeGerenciar && (lote.status === 'em_cotacao' || lote.status === 'aprovado'),
          perguntas,
          resolverPergunta: async (p) => { try { await window.CVPerguntasStore.resolver(p.id); window.toast?.('Pergunta de ' + p.item_codigo + ' marcada como resolvida.', 'success'); carregarPerguntas(); } catch (e) { window.toast?.(e.message || String(e), 'error'); } },
          abrirPergunta: (marcadas, limpar) => setPerguntando({ marcadas, limpar }),
          cvTh, comprarTudoDe, escolherMenorPreco, escolherFornecedor, menorPrecoEmTodos, setQ, setDescItem, setMoverIt, tirarItem, trocarFoto, addFotosManuais, tirarFotoManual, tirarFotoBanco, editarItem, ajustarMinhaQtd,
        }} />
      </Card>

      {infoAjuste && <CVModalAjuste info={infoAjuste} convites={convites} onClose={() => setInfoAjuste(null)} onAplicar={aplicarAjuste} aplicando={aplicandoAj} />}
      {modalPedir && <CVModalPedirCotacao convites={convites} forn={forn} onClose={() => setModalPedir(false)} onEmail={enviarEmail} onZap={zap} onLink={copiarLink} onTodosEmail={enviarTodosEmail} enviandoTodos={enviandoTodos} cc={cc} onCc={setCc} />}
      {confirmar && <CVModalConfirmar cfg={confirmar} onClose={() => setConfirmar(null)} />}
      {moverIt && <CVModalMover item={moverIt} loteAtualId={lote.id} onClose={() => setMoverIt(null)}
        onFeito={(r) => { const cod = moverIt.codigo; setMoverIt(null); window.toast?.(cod + ' foi para o lote ' + (r && r.numero) + (r && r.somado ? ' (quantidade somada)' : '') + '.', 'success'); carregar(); }} />}
      {reaproveitando && <CVModalReaproveitar loteId={lote.id} onClose={() => setReaproveitando(false)} onCriado={(r) => { setReaproveitando(false); window.toast?.('Nova cotação ' + r.lote.numero + ' criada a partir de ' + r.de + '.', 'success'); window.history.pushState({}, '', '/gestao-importacao/rfq-importacao/' + r.lote.id + '/comparar'); window.dispatchEvent(new PopStateEvent('popstate')); }} />}
      {perguntando && <window.CVModalPerguntar lote={lote} convites={convites} itens={itens} marcadas={perguntando.marcadas} respDe={respDe} onClose={() => setPerguntando(null)}
        onEnviado={(okIds) => { if (okIds.length) { perguntando.limpar(okIds); carregarPerguntas(); } }} />}
      {renomeando && <CVModalRenomear lote={lote} onClose={() => setRenomeando(false)} onFeito={() => { setRenomeando(false); window.toast?.('Lote renomeado.', 'success'); carregar(); }} />}
      {descItem && <CVModalDescricao item={descItem} onClose={() => setDescItem(null)} onSalvo={carregar} />}
      {npsConvite && <CVModalNPS lote={lote} convite={npsConvite} onClose={() => setNpsConvite(null)} onSalvo={carregarNps} />}
      {substituir && (
        <Modal title={'Substituir ' + substituir.fornecedor_nome} onClose={() => setSubstituir(null)} width={480}
          footer={<><Button variant="ghost" onClick={() => setSubstituir(null)}>Voltar</Button><Button variant="primary" onClick={confirmarSubstituir} disabled={!subForn}>Substituir</Button></>}>
          <div className="stack" style={{ gap: 10 }}>
            <p className="small">O novo fornecedor recebe um link próprio e entra no mapa. {substituir.fornecedor_nome} sai do mapa, mas o que ele respondeu e as conversas ficam guardados no histórico.</p>
            <select className="input" value={subForn} onChange={(e) => setSubForn(e.target.value)}>
              <option value="">Escolha o novo fornecedor cadastrado…</option>
              {fornecedoresLivres.map((f) => <option key={f.id} value={f.id}>{f.nome_fantasia || f.razao_social}{f.email ? '' : ' (sem e-mail)'}</option>)}
            </select>
            <input className="input" placeholder="Motivo (opcional) — ex.: preço alto, não respondeu" value={subMotivo} onChange={(e) => setSubMotivo(e.target.value)} />
          </div>
        </Modal>
      )}
      {modalAprovar && <CVModalAprovar resumo={resumoModal} cambio={cambioNum} ptaxEm={ptax && ptax.timestamp} enviando={aprovando} onClose={() => setModalAprovar(false)} onConfirmar={aprovar} />}
    </div>
  );
}

/* O lote agora vive na RFQ Importação (abas Fornecedores e tratativas · Comparar e escolher vencedor · P.I.).
   O link antigo /logistica/cotacoes-varejo/<lote> continua valendo e leva para lá. */
function CotacoesVarejoPage({ setRoute }) {
  const [loteId] = window.useRotaId('cotacoes-varejo');
  React.useEffect(() => {
    if (!loteId) return;
    try { window.history.replaceState({}, '', '/gestao-importacao/rfq-importacao/' + loteId + '/comparar'); window.dispatchEvent(new PopStateEvent('popstate')); }
    catch (e) { window.location.href = '/gestao-importacao/rfq-importacao/' + loteId + '/comparar'; }
  }, [loteId]);
  if (loteId) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Abrindo o lote na RFQ Importação…</div>;
  return <CVLista onAbrir={(id) => { window.history.pushState({}, '', '/gestao-importacao/rfq-importacao/' + id + '/comparar'); window.dispatchEvent(new PopStateEvent('popstate')); }} setRoute={setRoute} />;
}

Object.assign(window, { CotacoesVarejoPage, CVDetalhe, NpsMini });
