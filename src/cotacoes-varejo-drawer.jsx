/* ============================================================
   cotacoes-varejo-drawer.jsx — BARRA LATERAL DO ITEM no mapa comparativo (RFQ Importação › Comparar). window.CVMDrawerItem
   Resumo do item: melhor preço e prazo, um cartão por fornecedor (do mais barato ao mais caro; empate técnico < 2% desempata pelo menor prazo),
   observação do fornecedor em destaque, quantidade por fornecedor e as perguntas daquele item.
   Aproveita a ideia da Andreia (UX, 22/12/2026) adaptada ao mapa: a decisão é a QUANTIDADE por fornecedor (pode dividir), editada pelos mesmos
   controles do mapa (ctx.setQ, ctx.escolherFornecedor); nada é gravado até "Salvar decisões". Não escolhe nada sozinha.
   Só apresentação: a ordem mora em CotacoesVarejoCalc.ordenarCotacoesDoItem (testada). Usa cvFmtMoeda/cvFmtNum/cvNum de cotacoes-varejo.jsx.
   ============================================================ */
function CVMDrawerItem({ it, ctx, onClose }) {
  const C = window.CotacoesVarejoCalc; const M = window.CVMapaCalc; const SELO = window.CVM_SELO;
  const fechar = React.useRef(null);
  React.useEffect(() => {
    if (fechar.current) fechar.current.focus();
    const tecla = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [onClose]);

  const { convites, respDe, qtd, editaDecisao, cambioNum } = ctx;
  const qtdRef = ctx.qtdRefDe(it);
  const pedida = cvNum(it.quantidade_pedida);
  const cards = []; const semPreco = [];
  convites.forEach((cv) => {
    const resp = respDe(cv.id, it.id); const r = M.resumoCelula(resp, qtdRef);
    if (r.temPreco) cards.push({ convite_id: cv.id, moeda: cv.moeda, preco: r.preco, prazo: r.prazo, cv, resp, r });
    else semPreco.push(cv);
  });
  const ord = C.ordenarCotacoesDoItem(cards, cambioNum);
  const perguntasDoItem = (ctx.perguntas || []).filter((p) => p.item_id === it.id && !p.resolvido_em);
  const pode = (cv) => ctx.podePerguntar && ctx.abrirPergunta && C.celulaPodePerguntar(respDe(cv.id, it.id));

  return (
    <>
      <style>{[
        '.cvm-dw-fundo{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:400}',
        '.cvm-dw{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);background:#fff;box-shadow:-4px 0 16px rgba(0,0,0,.2);z-index:401;display:flex;flex-direction:column;animation:cvmDwIn .2s ease-out}',
        '@keyframes cvmDwIn{from{transform:translateX(100%)}to{transform:translateX(0)}}',
        '.cvm-dw__cab{padding:14px 16px;border-bottom:1px solid var(--border,#e5e7eb);display:flex;gap:10px;align-items:flex-start;justify-content:space-between}',
        '.cvm-dw__corpo{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:14px 16px}',
        '.cvm-dw__rod{padding:10px 16px;border-top:1px solid var(--border,#e5e7eb);background:#fafafa}',
        '.cvm-dw__res{background:#fff7d6;border-left:4px solid var(--vp-yellow,#f6c000);padding:8px 10px;border-radius:4px;margin-bottom:12px;font-size:13px;line-height:1.5}',
        '.cvm-dw__card{border:1px solid var(--border,#d9dde3);border-radius:8px;padding:10px 12px;margin-bottom:10px}',
        '.cvm-dw__card--menor{border:2px solid #15803d;background:#f0fff4}',
        '.cvm-dw__card--dec{box-shadow:0 0 0 2px var(--vp-yellow,#f6c000)}',
        '.cvm-dw__obs{margin-top:6px;padding:6px 8px;background:#fffbeb;border-left:3px solid #f59e0b;font-size:12px;white-space:pre-wrap}',
        '.cvm-dw__tag{display:inline-block;font-size:10px;font-weight:800;text-transform:uppercase;border-radius:8px;padding:1px 7px;margin-left:6px;color:#fff;background:#15803d}',
        '.cvm-dw__tag--prazo{background:#1d6fd1}.cvm-dw__tag--emp{background:#b45309}',
      ].join('')}</style>
      <div className="cvm-dw-fundo" onClick={onClose} />
      <aside className="cvm-dw" role="dialog" aria-label={'Painel do item ' + it.codigo}>
        <div className="cvm-dw__cab">
          <div>
            <div className="mono" style={{ fontWeight: 800, fontSize: 15 }}>{it.codigo}</div>
            <div className="small">{it.descricao || '—'}</div>
            <div className="small muted">Qtd. pedida: {cvFmtNum(pedida)} {cvUnidRotulo(it.unidade)}{cvNum(it.medida) > 0 ? ' · cada ' + cvFmtNum(it.medida) + ' ' + (it.medida_unidade || 'm') : ''}</div>
          </div>
          <button ref={fechar} type="button" className="link-btn" aria-label="Fechar painel" onClick={onClose} style={{ fontSize: 18 }}>✕</button>
        </div>
        <div className="cvm-dw__corpo">
          <div className="cvm-dw__res">
            {ord.melhorPreco
              ? <>
                  <div><b>Menor preço:</b> {ctx.nomeConvite(ord.melhorPreco.convite_id)} — {cvFmtMoeda(ord.melhorPreco.preco, ord.melhorPreco.moeda)}</div>
                  {ord.melhorPrazo && <div><b>Menor prazo:</b> {ctx.nomeConvite(ord.melhorPrazo.convite_id)} — {ord.melhorPrazo.prazo} dias</div>}
                  {ord.empate && <div style={{ color: '#b45309' }}><b>Empate técnico</b> (diferença abaixo de {C.TOLERANCIA_EMPATE_PCT}%): veja o prazo antes de decidir.</div>}
                </>
              : <div>Nenhum fornecedor deu preço para este item ainda.</div>}
            <div className="muted">{cards.length} de {convites.length} fornecedor(es) com preço</div>
          </div>

          {ord.ordem.map((l) => {
            const cv = l.cv; const r = l.r; const k = it.id + '|' + cv.id; const dec = cvNum(qtd[k]);
            const menor = ord.melhorPreco && ord.melhorPreco.convite_id === l.convite_id;
            const prazoMelhor = ord.melhorPrazo && ord.melhorPrazo.convite_id === l.convite_id;
            return (
              <div key={cv.id} className={'cvm-dw__card' + (menor ? ' cvm-dw__card--menor' : '') + (dec > 0 ? ' cvm-dw__card--dec' : '')}>
                <div style={{ fontWeight: 800 }}>
                  {cv.fornecedor_nome} <span className="muted small">· {cv.moeda}</span>
                  {menor && <span className="cvm-dw__tag">menor preço</span>}
                  {prazoMelhor && <span className="cvm-dw__tag cvm-dw__tag--prazo">menor prazo</span>}
                  {l.empate && !menor && <span className="cvm-dw__tag cvm-dw__tag--emp">empate</span>}
                </div>
                <div style={{ fontSize: 15, marginTop: 2 }}>
                  <b>{cvFmtMoeda(r.preco, cv.moeda)}</b> <span className="muted small">× {cvFmtNum(qtdRef)} = {cvFmtMoeda(r.preco * qtdRef, cv.moeda)}</span>
                </div>
                <div className="small">⏱ {r.prazo ? r.prazo + ' dias' : 'prazo não informado'}{r.nFaixas > 1 ? ' · ' + r.nFaixas + ' faixas de preço' : ''}{r.rodada > 1 ? ' · rodada ' + r.rodada : ''}</div>
                {r.aviso && <div className="small" style={{ color: '#b45309' }}>⚠ {r.abaixoMin ? 'Vende a partir de ' + cvFmtNum(r.min) + ' un.' : 'O preço sobe com a quantidade (confira as faixas em "detalhes").'}</div>}
                {it.exige_certificado && <div className="small" title="Item que exige certificado">📎 Certificado: {r.temCertificado ? (r.compromissoEm ? 'o fornecedor tem (compromisso aceito)' : 'declarado por e-mail') : 'ainda não confirmado'}{r.certificado ? ' · arquivo anexado' : ''}</div>}
                {r.obs && <div className="cvm-dw__obs"><b>Obs. do fornecedor:</b> {r.obs}</div>}
                {editaDecisao && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                    <label className="small">Quantidade a comprar:{' '}
                      <input className="input text-right" style={{ width: 90 }} type="number" min="0" step="any" aria-label={'Quantidade de ' + it.codigo + ' com ' + cv.fornecedor_nome}
                        value={qtd[k] ?? ''} onChange={(e) => ctx.setQ(it.id, cv.id, e.target.value)} />
                    </label>
                    <button type="button" className="link-btn small" title="Preenche a quantidade pedida neste fornecedor" onClick={() => ctx.setQ(it.id, cv.id, String(it.quantidade_pedida))}>★ pedida</button>
                    <button type="button" className="link-btn small" title="Quantidade pedida só neste fornecedor; zera os outros do item" onClick={() => ctx.escolherFornecedor(it, cv)}>Escolher só este</button>
                  </div>
                )}
                {pode(cv) && <div style={{ marginTop: 6 }}><button type="button" className="link-btn small" onClick={() => ctx.abrirPergunta(new Set([C.chaveSel(it.id, cv.id)]), () => {})}>💬 Perguntar a este fornecedor sobre {it.codigo}</button></div>}
              </div>
            );
          })}

          {semPreco.length > 0 && <div className="small muted" style={{ marginBottom: 12 }}>Sem preço neste item: {semPreco.map((c) => c.fornecedor_nome).join(' · ')}</div>}

          {perguntasDoItem.length > 0 && (
            <div>
              <div className="small" style={{ fontWeight: 800, marginBottom: 4 }}>Perguntas deste item</div>
              {perguntasDoItem.map((p) => {
                const est = C.estadoSeloPergunta(p); const d = SELO[est];
                return (
                  <div key={p.id} className="small" style={{ borderLeft: '3px solid ' + d.cor, padding: '2px 8px', marginBottom: 6 }}>
                    <b>{p.fornecedor_nome}</b> — {p.texto}<div style={{ color: d.cor, fontWeight: 700 }}>{d.rotulo}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="cvm-dw__rod small muted">
          {editaDecisao ? 'As quantidades valem no mapa; salve com "Salvar decisões". Fotos e a observação da VerticalParts continuam em "detalhes".' : 'Somente leitura.'}
        </div>
      </aside>
    </>
  );
}
Object.assign(window, { CVMDrawerItem });
