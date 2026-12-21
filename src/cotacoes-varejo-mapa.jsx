/* ============================================================
   cotacoes-varejo-mapa.jsx — MAPA COMPARATIVO compacto (RFQ Importação › Comparar). window.CVMapaCompacto
   Só apresentação: recebe tudo pronto de CVDetalhe (cotacoes-varejo.jsx) em `ctx`. Não calcula preço, não grava nada por conta própria.
   Desenho aprovado em 29/11/2026 (docs/superpowers/specs/2026-11-29-comparar-compacto-prototipo.html): linha compacta,
   colunas do produto e totais fixas, detalhes sob demanda, filtros e fornecedor sem preço recolhido.
   Usa as funções globais de cotacoes-varejo.jsx (cvFmtMoeda, cvFmtNum, cvNum, CVCelula) — este arquivo carrega DEPOIS dele.
   ============================================================ */

const CVM_W = { foto: 56, cod: 84, desc: 270, qtd: 96, forn: 150, cert: 64, comprar: 110, total: 170 };
const CVM_FORN_COMPACTA = 225;   // linha compacta: preço/prazo e quantidade/★/ícones lado a lado
function cvmLerCompacta() { try { return localStorage.getItem('cvm_linhas') !== 'confortavel'; } catch (e) { return true; } }
const CVM_L = { foto: 0, cod: CVM_W.foto, desc: CVM_W.foto + CVM_W.cod, qtd: CVM_W.foto + CVM_W.cod + CVM_W.desc };

function CVMFotoPrincipal({ it }) {
  const todas = [it.foto_url, it.foto_url2].concat(it.fotos_manuais || []).filter(Boolean);
  if (!todas.length) return <div className="cvm-semfoto" title="Sem foto — abra os detalhes para incluir">sem foto</div>;
  return (
    <a href={todas[0]} target="_blank" rel="noopener noreferrer" className="cvm-foto" title={todas.length + ' foto(s) — clique para ampliar'}>
      <img src={todas[0]} alt={it.codigo} />
      {todas.length > 1 && <i>{todas.length}</i>}
    </a>
  );
}

/* Unidades de CONTAGEM da quantidade (o que está em iv_cotacao_itens.unidade; vem do Omie na criação do lote). A medida de cada peça tem a sua própria lista. */
const CVM_UNID_CONTAGEM = [['UN', 'un'], ['PC', 'pç'], ['PAR', 'par'], ['KIT', 'kit'], ['JG', 'jg'], ['CJ', 'cj'], ['CX', 'cx'], ['PCT', 'pct'], ['ROL', 'rol']];
function cvUnidRotulo(u) { const k = String(u || '').toUpperCase(); const h = CVM_UNID_CONTAGEM.find((x) => x[0] === k); return h ? h[1] : (u || ''); }   // função (não const): a barra lateral usa em outro arquivo
function CVMCelula({ resp, qtdRef, melhor, editavel, valorQtd, onQtd, onTudo }) {
  const M = window.CVMapaCalc;
  const r = M.resumoCelula(resp, qtdRef);
  if (!r.temPreco) {
    return (
      <div className="cvm-cell cvm-sem">
        <span className="cvm-none" title="Este fornecedor não deu preço para o item">—</span>
        {editavel && <input className="input text-right cvm-q" type="number" min="0" step="any" placeholder="qtd" value={valorQtd ?? ''} onChange={(e) => onQtd(e.target.value)} title="Sem preço: só digite se for decidir mesmo assim" />}
      </div>
    );
  }
  const avisoTxt = [r.abaixoMin ? 'Vende a partir de ' + cvFmtNum(r.min) + ' un.' : null, r.foraDeOrdem ? 'O preço sobe com a quantidade (de ' + r.foraDeOrdem.de.preco + ' para ' + r.foraDeOrdem.para.preco + '). Confirme com o fornecedor.' : null].filter(Boolean).join('\n');
  return (
    <div className={'cvm-cell' + (melhor ? ' cvm-best' : '')}>
      <div className="cvm-p"><b>{cvFmtMoeda(r.preco, resp._moeda)}</b>{melhor && <em className="cvm-menor" title="Menor preço para a quantidade em questão">menor</em>} <span>{r.prazo ? r.prazo + ' d' : '— d'}{r.nFaixas > 1 ? ' · ' + r.nFaixas + ' faixas' : ''}</span></div>
      <div className="cvm-r">
        {editavel && <><input className="input text-right cvm-q" type="number" min="0" step="any" placeholder="qtd" value={valorQtd ?? ''} onChange={(e) => onQtd(e.target.value)} />
          <button type="button" className="cvm-star" title="Comprar a quantidade pedida deste fornecedor" onClick={onTudo}>★</button></>}
        {r.obs && <span className="cvm-ic" title={'Obs. do fornecedor: ' + r.obs}>💬</span>}
        {r.nFotos > 0 && <span className="cvm-ic" title={r.nFotos + ' foto(s) do fornecedor — veja em "detalhes"'}>📷</span>}
        {r.temCertificado && <span className="cvm-ic" style={{ color: r.compromissoEm ? '#15803d' : '#b45309', fontWeight: 700 }} title={r.compromissoEm ? 'Fornecedor sinalizou que TEM o certificado (compromisso aceito em ' + new Date(r.compromissoEm).toLocaleDateString('pt-BR') + '). Cobrar o envio após a aprovação e o pagamento inicial.' : 'Certificado declarado sem o aceite do portal (por e-mail ou anterior ao aceite). Cobrar o envio após a aprovação e o pagamento inicial.'}>{r.compromissoEm ? '✔ cert.' : '✔ cert.*'}</span>}
        {r.certificado && <a className="cvm-ic" href={resp.certificado_url} target="_blank" rel="noopener noreferrer" title={'Certificado: ' + (resp.certificado_nome || 'abrir')}>📎</a>}
        {r.rodada > 1 && <span className="cvm-ic cvm-rod" title={'Rodada ' + r.rodada + ' de negociação'}>R{r.rodada}</span>}
        {r.aviso && <span className="cvm-ic cvm-warn" title={avisoTxt}>⚠</span>}
      </div>
    </div>
  );
}

function CVMDetalhes({ it, ctx, colSpan }) {
  const { convites, respDe, editavel, S, qtdRefDe, melhorDe, lote } = ctx;
  const mel = melhorDe(it);
  const fotosManuais = it.fotos_manuais || [];
  const btnX = { position: 'absolute', top: -6, right: -6, zIndex: 1, width: 18, height: 18, borderRadius: 9, border: 0, background: '#c00', color: '#fff', fontSize: 11, lineHeight: '18px', cursor: 'pointer', padding: 0 };
  return (
    <tr className="cvm-det"><td colSpan={colSpan}>
      <div className="cvm-det__grid">
        <div className="cvm-det__prod">
          <div className="small" style={{ fontWeight: 800, marginBottom: 6 }}>{it.codigo} — fotos e observação</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            {[['foto_url', it.foto_url], ['foto_url2', it.foto_url2]].filter((x) => x[1]).map(([campo, u]) => (
              <span key={campo} style={{ position: 'relative' }}>
                {editavel && <button type="button" title="Remover esta foto do produto neste lote" style={btnX} onClick={() => ctx.tirarFotoBanco(it, campo)}>×</button>}
                <a href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt={it.codigo} style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border,#ccc)' }} /></a>
              </span>
            ))}
            {fotosManuais.map((u) => (
              <span key={u} style={{ position: 'relative' }}>
                {editavel && <button type="button" title="Remover esta foto" style={btnX} onClick={() => ctx.tirarFotoManual(it, u)}>×</button>}
                <a href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt={it.codigo + ' (manual)'} style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 6, border: '2px solid var(--vp-yellow,#f6c000)' }} /></a>
              </span>
            ))}
          </div>
          {editavel && (
            <div className="small" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
              <label style={{ cursor: 'pointer', color: 'var(--vp-info,#1d6fd1)' }} title="Trocar a foto principal (fica no banco de fotos, nomeada pelo código)">
                {it.foto_url ? 'trocar foto principal' : '+ foto principal'}
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => { ctx.trocarFoto(it, e.target.files && e.target.files[0]); e.target.value = ''; }} />
              </label>
              {fotosManuais.length < S.MAX_FOTOS_MANUAIS && (
                <label style={{ cursor: 'pointer', color: 'var(--vp-info,#1d6fd1)' }} title={'Até ' + S.MAX_FOTOS_MANUAIS + ' fotos manuais por produto (o fornecedor vê junto com as do banco)'}>
                  + foto manual ({fotosManuais.length}/{S.MAX_FOTOS_MANUAIS})
                  <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={(e) => { ctx.addFotosManuais(it, e.target.files); e.target.value = ''; }} />
                </label>
              )}
            </div>
          )}
          {editavel
            ? <textarea key={it.obs_vp || ''} className="input" rows={3} style={{ width: '100%', fontSize: 12, resize: 'vertical', boxSizing: 'border-box' }} placeholder="Obs. VerticalParts (o fornecedor lê no portal)" defaultValue={it.obs_vp || ''}
                onBlur={(e) => { if ((e.target.value || '') !== (it.obs_vp || '')) ctx.editarItem(it, 'obs_vp', e.target.value || null); }} />
            : (it.obs_vp ? <div className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{it.obs_vp}</div> : null)}
          {editavel && <div style={{ marginTop: 6 }}><label className="small" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer' }} title="O fornecedor só consegue enviar o preço deste item anexando o certificado"><input type="checkbox" checked={!!it.exige_certificado} onChange={(e) => ctx.editarItem(it, 'exige_certificado', e.target.checked)} /> Exigir certificado</label></div>}
          {!editavel && it.exige_certificado && <div className="small" style={{ color: 'var(--vp-amber-700,#b45309)', marginTop: 6 }}>📎 Exige certificado</div>}
        </div>
        <div className="cvm-det__forn">
          {convites.map((cv) => (
            <div key={cv.id} className="cvm-det__card">
              <div className="small" style={{ fontWeight: 800, marginBottom: 2 }}>{cv.fornecedor_nome} <span className="muted">· {cv.moeda}</span></div>
              <CVCelula resp={respDe(cv.id, it.id)} qtdRef={qtdRefDe(it)} melhor={mel === cv.id} editavel={false} />
            </div>
          ))}
        </div>
      </div>
    </td></tr>
  );
}

function CVMapaCompacto({ ctx }) {
  const M = window.CVMapaCalc; const C = window.CotacoesVarejoCalc;
  const { convites, itensVisiveis, itensFiltrados, totalItens, editavel, editaDecisao, lote, aberto, meusItens, origens, qtd, calc, cambioNum, totaisLinha } = ctx;
  const [abertos, setAbertos] = React.useState(() => new Set());
  const [menu, setMenu] = React.useState(null);
  const [recolher, setRecolher] = React.useState(true);
  const [marcadas, setMarcadas] = React.useState(() => new Set());   // pares 'item|fornecedor' marcados para perguntar (só da sessão)
  const perguntar = !!ctx.podePerguntar;
  const [drawerId, setDrawerId] = React.useState(null);   // item aberto na barra lateral (estado de tela, não vai para a URL)
  const fecharDrawer = React.useCallback(() => setDrawerId(null), []);
  const perguntasPorCel = React.useMemo(() => C.perguntasPorCelula(ctx.perguntas || []), [ctx.perguntas]);
  const temSelo = perguntasPorCel.size > 0;
  const alternarPerg = (chaves) => setMarcadas((m) => C.alternarChaves(m, chaves));
  const [compacta, setCompacta] = React.useState(cvmLerCompacta);
  const trocarLinhas = () => setCompacta((c) => { const n = !c; try { localStorage.setItem('cvm_linhas', n ? 'compacta' : 'confortavel'); } catch (e) { /* sem armazenamento: vale só nesta tela */ } return n; });
  const wf = compacta ? CVM_FORN_COMPACTA : CVM_W.forn;
  const alternar = (id) => setAbertos((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const comDecisao = new Set(Object.keys(qtd).filter((k) => cvNum(qtd[k]) > 0).map((k) => k.split('|')[1]));
  const recolhiveis = M.convitesSemPreco(convites, ctx.itens, ctx.respDe, comDecisao);
  const semPreco = recolher ? recolhiveis : [];
  const cols = convites.filter((cv) => !semPreco.includes(cv.id));
  const nCols = 4 + cols.length + 3;
  const larg = CVM_W.foto + CVM_W.cod + CVM_W.desc + CVM_W.qtd + cols.length * wf + CVM_W.cert + CVM_W.comprar + CVM_W.total;
  const sl = (k, extra) => ({ left: CVM_L[k], ...(extra || {}) });

  return (
    <>
      <style>{[
        '.cvm{table-layout:fixed;border-collapse:separate;border-spacing:0}',
        '.cvm thead th{position:sticky;top:0;z-index:3;background:#111;color:#fff;border-bottom:3px solid var(--vp-yellow,#f6c000);padding:10px 8px;vertical-align:bottom;white-space:normal;overflow-wrap:anywhere;line-height:1.25;font-size:12px;letter-spacing:.02em}',
        '.cvm thead th:hover{background:#222}',
        '.cvm .cv-moeda{display:inline-block;margin-top:4px;padding:1px 7px;border-radius:10px;background:var(--vp-yellow,#f6c000);color:#111;font-size:10px;font-weight:700}',
        '.cvm tbody td{padding:6px 8px;vertical-align:middle;height:64px;border-bottom:1px solid var(--border,#e5e7eb);background:var(--surface,#fff);overflow-wrap:anywhere}',
        '.cvm tbody tr:hover td{background:#fffbe6}',
        '.cvm .cvm-s{position:sticky;z-index:2}',
        '.cvm thead th.cvm-s{z-index:6}',
        '.cvm .cvm-edge-l{border-right:2px solid var(--border,#cfd3d8)}',
        '.cvm .cvm-edge-r{border-left:2px solid var(--border,#cfd3d8)}',
        '.cvm-foto{display:block;width:40px;height:40px;position:relative}.cvm-foto img{width:40px;height:40px;object-fit:cover;border-radius:5px}',
        '.cvm-foto i{position:absolute;right:-6px;bottom:-6px;background:var(--vp-yellow,#f6c000);color:#111;border-radius:8px;font-style:normal;font-size:10px;font-weight:700;padding:0 5px}',
        '.cvm-semfoto{width:40px;height:40px;border:1px dashed var(--border,#ccc);border-radius:5px;display:grid;place-items:center;font-size:9px;color:var(--fg3)}',
        '.cvm-desc{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:600;line-height:1.3}',
        '.cvm-acoes{display:flex;gap:6px;align-items:center;margin-top:2px;position:relative}',
        '.cvm-menu{position:absolute;left:0;top:22px;z-index:20;background:#fff;border:1px solid var(--border,#ccc);border-radius:6px;box-shadow:0 6px 18px rgba(0,0,0,.15);min-width:220px;padding:4px}',
        '.cvm-menu button{display:block;width:100%;text-align:left;background:none;border:0;padding:6px 8px;font-size:12px;cursor:pointer;border-radius:4px}.cvm-menu button:hover{background:#fffbe6}',
        '.cvm-cell{display:flex;flex-direction:column;gap:3px;padding:3px 5px;border-radius:6px}',
        '.cvm-best{background:rgba(34,160,90,.13)}',
        '.cvm-p b{font-size:13px}.cvm-p span{color:var(--fg3);font-size:11px}',
        '.cvm-r{display:flex;gap:4px;align-items:center}',
        '.cvm-q{width:62px;padding:3px 6px}',
        '.cvm-star{border:0;background:none;cursor:pointer;font-size:14px;padding:0 2px}',
        '.cvm-ic{font-size:11px;cursor:help;text-decoration:none}.cvm-warn{color:#b45309;font-weight:700}.cvm-rod{background:#eef;border-radius:8px;padding:0 4px;font-weight:700}',
        '.cvm-none{color:#bbb;text-align:center}',
        '.cvm-det td{height:auto!important;background:#fffdf0!important;padding:12px 16px!important}',
        '.cvm-det__grid{display:grid;grid-template-columns:minmax(240px,300px) 1fr;gap:16px;align-items:start;position:sticky;left:12px;max-width:calc(100vw - 420px)}',
        '.cvm-det__forn{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}',
        '.cvm-det__card{border:1px solid var(--border,#e5e7eb);border-radius:6px;padding:6px 8px;background:#fff}',
        '.cvm tfoot td{padding:10px 8px;background:#fff7d6;border-top:3px solid #111;vertical-align:top}',
        '/* Colunas fixas SEMPRE opacas: o app tem listra/hover translúcidos (styles/app.css) que deixavam o conteúdo dos fornecedores aparecer por baixo nas linhas pares */',
        'table.t.cvm tbody td.cvm-s{background:var(--vp-white,#fff)}',
        'table.t.cvm tbody tr:nth-child(even) td.cvm-s{background:color-mix(in srgb,var(--vp-gray-50) 55%,var(--vp-white,#fff))}',
        'table.t.cvm tbody tr:hover td.cvm-s{background:color-mix(in srgb,var(--vp-yellow) 16%,var(--vp-gray-50))}',
        '.cvm-menor{font-style:normal;font-size:9px;font-weight:800;text-transform:uppercase;background:#15803d;color:#fff;border-radius:8px;padding:0 5px;margin-left:4px}',
        '.cvm-c tbody td{height:44px;padding:3px 8px}',
        '.cvm-c .cvm-foto,.cvm-c .cvm-foto img,.cvm-c .cvm-semfoto{width:32px;height:32px}',
        '.cvm-c .cvm-desc{-webkit-line-clamp:1}',
        '.cvm-c .cvm-cell{flex-direction:row;align-items:center;justify-content:space-between;gap:6px}',
        '.cvm-c .cvm-acoes{margin-top:0}',
        '.cvm tbody td.cvm-tdp{position:relative;padding-left:24px}.cvm-pchk{position:absolute;left:5px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:center;gap:3px}',
        '.cvm-chip{border:1px solid var(--border,#e5e7eb);background:var(--surface,#fff);border-radius:16px;padding:3px 10px;cursor:pointer;font-size:12px}.cvm-chip.on{background:#111;color:#fff;border-color:#111}',
      ].join('')}</style>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
        <input className="input" style={{ minWidth: 280 }} placeholder="Buscar produto por código ou descrição…" value={ctx.busca} onChange={(e) => ctx.setBusca(e.target.value)} />
        {M.FILTROS.map((f) => <button key={f.id} type="button" className={'cvm-chip' + (ctx.filtro === f.id ? ' on' : '')} title={f.dica || undefined} onClick={() => ctx.setFiltro(f.id)}>{f.rotulo}</button>)}
        <button type="button" className="cvm-chip" onClick={trocarLinhas} title="Alterna a altura das linhas da tabela">Linhas: {compacta ? 'compactas' : 'confortáveis'}</button>
        {editaDecisao && <button type="button" className="cvm-chip" onClick={ctx.menorPrecoEmTodos} title="Preenche a quantidade pedida no fornecedor mais barato de cada item ainda sem decisão">Menor preço nos sem decisão</button>}
        <span className="small muted">{itensFiltrados.length === totalItens ? totalItens + ' produto(s)' : itensFiltrados.length + ' de ' + totalItens + ' produto(s)'}</span>
      </div>
      {recolhiveis.length > 0 && (
        <label className="small muted" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginBottom: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={recolher} onChange={(e) => setRecolher(e.target.checked)} />
          recolher fornecedores que ainda não deram preço em nenhum item
          {recolher && semPreco.length > 0 && <> — recolhido(s): {semPreco.map((id) => ctx.nomeConvite(id)).join(', ')}</>}
        </label>
      )}

      {drawerId && (() => { const itD = (ctx.itens || []).find((x) => x.id === drawerId); return itD ? <CVMDrawerItem it={itD} ctx={ctx} onClose={fecharDrawer} /> : null; })()}
      <CVMBarraPendencias perguntas={ctx.perguntas || []} nomeConvite={ctx.nomeConvite} convites={convites} itens={ctx.itens} respDe={ctx.respDe} podeAgir={perguntar && !!ctx.abrirPergunta}
        onResponder={(p) => ctx.abrirPergunta(new Set([C.chaveSel(p.item_id, p.convite_id)]), () => {})} onResolver={ctx.resolverPergunta} />
      <div className="table-wrap" style={{ overflow: 'auto', maxHeight: '75vh' }}>
        <table className={'t cvm' + (compacta ? ' cvm-c' : '')} style={{ width: larg }}>
          <colgroup>
            <col style={{ width: CVM_W.foto }} /><col style={{ width: CVM_W.cod }} /><col style={{ width: CVM_W.desc }} /><col style={{ width: CVM_W.qtd }} />
            {cols.map((cv) => <col key={cv.id} style={{ width: wf }} />)}
            <col style={{ width: CVM_W.cert }} /><col style={{ width: CVM_W.comprar }} /><col style={{ width: CVM_W.total }} />
          </colgroup>
          <thead>
            <tr>
              <th className="cvm-s" style={sl('foto')}>Foto</th>
              {ctx.cvTh('codigo', 'Código', { className: 'cvm-s', style: sl('cod') })}
              {ctx.cvTh('descricao', 'Descrição', { className: 'cvm-s', style: sl('desc') })}
              {ctx.cvTh('qtd', 'Qtd. pedida', { className: 'cvm-s cvm-edge-l text-right', style: sl('qtd') })}
              {cols.map((cv) => ctx.cvTh('f:' + cv.id, <><span style={{ fontWeight: 700 }}>{cv.fornecedor_nome}</span><div><span className="cv-moeda">{cv.moeda}</span></div>{perguntar && <div><CVMCheck rotulo="perguntar" dica={'Marca ' + cv.fornecedor_nome + ' em todos os itens da lista em que ele deu preço'} ariaLabel={'Perguntar a ' + cv.fornecedor_nome + ' em todos os itens'} estado={C.estadoMarcaTodos(C.chavesDoConvite(cv, itensFiltrados, ctx.respDe), marcadas)} desabilitado={!C.chavesDoConvite(cv, itensFiltrados, ctx.respDe).length} onChange={() => alternarPerg(C.chavesDoConvite(cv, itensFiltrados, ctx.respDe))} /></div>}{editaDecisao && <div><button type="button" className="link-btn" style={{ fontSize: 11 }} title={'Preencher a quantidade pedida com ' + cv.fornecedor_nome + ' em todos os itens em que ele deu preço'} onClick={(e) => { e.stopPropagation(); ctx.comprarTudoDe(cv); }}>★ comprar tudo</button></div>}</>, { key: cv.id, title: cv.fornecedor_nome + ' — clique para ordenar pelo menor preço' }))}
              <th className="text-center" title="Marque (em detalhes) se o item exige certificado">Cert.</th>
              {ctx.cvTh('comprar', 'Comprar', { className: 'cvm-s cvm-edge-r text-right', style: { right: CVM_W.total } })}
              {ctx.cvTh('total', 'Total', { className: 'cvm-s text-right', style: { right: 0 }, title: 'Preço unitário × quantidade. Em cinza: prévia (menor preço × qtd. pedida), ainda não decidido. Clique para ordenar.' })}
            </tr>
          </thead>
          <tbody>
            {itensVisiveis.map((it) => {
              const comprada = ctx.qtdCompradaDe(it);
              const qtdRef = ctx.qtdRefDe(it);
              const mel = ctx.melhorDe(it);
              const dif = comprada - cvNum(it.quantidade_pedida);
              const t = totaisLinha[it.id];
              const podeQtd = editavel || (aberto && meusItens.has(it.id));
              const aberta = abertos.has(it.id);
              return (
                <React.Fragment key={it.id}>
                  <tr>
                    <td className="cvm-s" style={sl('foto')}><CVMFotoPrincipal it={it} /></td>
                    <td className="cvm-s mono" style={sl('cod')}>{it.codigo}</td>
                    <td className="cvm-s" style={sl('desc')}>
                      <div className="cvm-desc" title={it.descricao || ''}>{it.descricao || '—'}</div>
                      <div className="cvm-acoes" onMouseLeave={() => setMenu(null)}>
                        <button type="button" className="link-btn small" aria-label={'Abrir painel de ' + it.codigo} title="Resumo do item: fornecedores lado a lado, prazo, observações e quantidade" onClick={() => setDrawerId(it.id)}>painel ▸</button>
                        <button type="button" className="link-btn small" onClick={() => alternar(it.id)}>detalhes {aberta ? '▴' : '▾'}</button>
                        {perguntar && <CVMCheck rotulo="todos" dica="Marca todos os fornecedores que deram preço neste item" ariaLabel={'Perguntar a todos sobre ' + it.codigo} estado={C.estadoMarcaTodos(C.chavesDoItem(it, convites, ctx.respDe), marcadas)} desabilitado={!C.chavesDoItem(it, convites, ctx.respDe).length} onChange={() => alternarPerg(C.chavesDoItem(it, convites, ctx.respDe))} />}
                        {(origens[it.id] || []).length > 0 && <span className="small" style={{ color: 'var(--vp-info,#1d6fd1)', fontWeight: 700 }} title={origens[it.id].map((o) => 'Pedido de ' + o.vendedor + ' (' + o.numero + ', ' + o.quantidade + ')').join(' · ')}>👤</span>}
                        {it.obs_vp && <span className="small" title={'Obs. VP: ' + it.obs_vp}>📝</span>}
                        {editavel && <button type="button" className="link-btn small" title="Mais ações" aria-label={'Mais ações de ' + it.codigo} onClick={() => setMenu(menu === it.id ? null : it.id)}>⋯</button>}
                        {menu === it.id && (
                          <div className="cvm-menu">
                            <button type="button" onClick={() => { setMenu(null); ctx.setDescItem(it); }}>{it.obs_vp ? '✎ Descrição em inglês' : '+ Descrição em inglês (com IA)'}</button>
                            {lote.status === 'rascunho' && <button type="button" onClick={() => { setMenu(null); ctx.setMoverIt(it); }}>↪ Mover para outro lote</button>}
                            <button type="button" onClick={() => { setMenu(null); ctx.tirarItem(it); }}>🗑 {(origens[it.id] || []).length > 0 && lote.status === 'rascunho' ? 'Devolver à solicitação' : 'Remover do lote'}</button>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="cvm-s cvm-edge-l text-right" style={sl('qtd')}>
                      {podeQtd
                        ? <input className="input text-right" style={{ width: 80, ...(cvNum(it.quantidade_pedida) > 0 ? {} : { borderColor: '#d97706', background: '#fffbeb' }) }} placeholder="a definir" title={cvNum(it.quantidade_pedida) > 0 ? (editavel ? '' : 'Produto que você pediu: você pode alterar a quantidade') : 'Sem sugestão de compra: informe a quantidade que queremos cotar'} type="number" min="1" step="any" defaultValue={cvNum(it.quantidade_pedida) > 0 ? it.quantidade_pedida : ''}
                            onBlur={(e) => { const v = cvNum(e.target.value); if (v > 0 && v !== cvNum(it.quantidade_pedida)) { if (editavel) ctx.editarItem(it, 'quantidade_pedida', v); else ctx.ajustarMinhaQtd(it, v); } }} />
                        : cvFmtNum(it.quantidade_pedida)}
                      {(editavel || it.unidade) && (
                        editavel
                          ? <select className="input" style={{ width: 62, marginLeft: 4 }} aria-label={'Unidade da quantidade de ' + it.codigo} title="Unidade da quantidade: un, peça, caixa…" value={it.unidade || ''} onChange={(e) => ctx.editarItem(it, 'unidade', e.target.value || null)}>
                              <option value="">—</option>
                              {(CVM_UNID_CONTAGEM.some((u) => u[0] === String(it.unidade || '').toUpperCase()) || !it.unidade ? CVM_UNID_CONTAGEM : CVM_UNID_CONTAGEM.concat([[it.unidade, it.unidade]])).map((u) => <option key={u[0]} value={u[0] === String(it.unidade || '').toUpperCase() ? it.unidade : u[0]}>{u[1]}</option>)}
                            </select>
                          : <span className="small"> {cvUnidRotulo(it.unidade)}</span>
                      )}
                      {(editavel || cvNum(it.medida) > 0) && (
                        <div className="small" style={{ marginTop: 4, whiteSpace: 'nowrap' }} title="Só para peça com tamanho (ex.: 8 peças de 4 m cada). O fornecedor cota o preço de UMA peça.">
                          {editavel
                            ? <>cada <input className="input text-right" style={{ width: 56 }} placeholder="medida" type="number" min="0" step="any" defaultValue={it.medida ?? ''} aria-label={'Medida de cada peça de ' + it.codigo}
                                onBlur={(e) => { const v = e.target.value === '' ? null : cvNum(e.target.value); if (v !== null && !(v > 0)) return; if (v !== (it.medida == null ? null : cvNum(it.medida))) ctx.editarItem(it, 'medida', v); }} />
                              {cvNum(it.medida) > 0 && <>{' '}<select className="input" style={{ width: 58 }} aria-label={'Unidade da medida de ' + it.codigo} value={it.medida_unidade || 'm'} onChange={(e) => ctx.editarItem(it, 'medida_unidade', e.target.value)}>
                                {['m', 'cm', 'mm', 'pol', 'kg', 'g', 'L', 'mL'].map((u) => <option key={u} value={u}>{u}</option>)}
                              </select></>}</>
                            : <>cada {cvFmtNum(it.medida)} {it.medida_unidade || 'm'}</>}
                          {cvNum(it.medida) > 0 && cvNum(it.quantidade_pedida) > 0 && <div style={{ color: '#92400e' }}>= {window.CotacoesVarejoCalc.totalMedido(it.quantidade_pedida, it.medida, it.medida_unidade)} no total</div>}
                        </div>
                      )}
                    </td>
                    {cols.map((cv) => (
                      <td key={cv.id} className={perguntar || temSelo ? 'cvm-tdp' : undefined}>
                        {(perguntar || temSelo) && (() => { const ch = C.chaveSel(it.id, cv.id); const pode = C.celulaPodePerguntar(ctx.respDe(cv.id, it.id)); return <span className="cvm-pchk">{perguntar && <CVMCheck estado={marcadas.has(ch) ? 'todos' : 'nenhum'} desabilitado={!pode} dica={pode ? '' : 'Fornecedor não cotou este item'} ariaLabel={'Perguntar a ' + cv.fornecedor_nome + ' sobre ' + it.codigo} onChange={() => alternarPerg([ch])} />}<CVMSelo abertas={perguntasPorCel.get(ch)} fornecedor={cv.fornecedor_nome} codigo={it.codigo} /></span>; })()}
                        <CVMCelula resp={ctx.respDe(cv.id, it.id)} qtdRef={qtdRef} melhor={mel === cv.id} editavel={editaDecisao}
                          valorQtd={qtd[it.id + '|' + cv.id]} onQtd={(v) => ctx.setQ(it.id, cv.id, v)} onTudo={() => ctx.setQ(it.id, cv.id, String(it.quantidade_pedida))} />
                      </td>
                    ))}
                    <td className="text-center">{it.exige_certificado ? <span className="small" style={{ color: 'var(--vp-amber-700,#b45309)' }} title="Exige certificado">📎</span> : <span className="small muted">—</span>}</td>
                    <td className="cvm-s cvm-edge-r text-right" style={{ right: CVM_W.total, whiteSpace: 'nowrap' }}>
                      <b>{cvFmtNum(comprada)}</b>
                      {editaDecisao && <button type="button" className="cvm-star" style={{ marginLeft: 6 }} disabled={!mel} title={mel ? 'Menor preço: ' + ctx.nomeConvite(mel) + ' — preenche a quantidade pedida e zera os outros' : 'Ninguém deu preço para este item'} onClick={() => ctx.escolherMenorPreco(it)}>🏷</button>}
                      {comprada > 0 && dif !== 0 && <div className="small" style={{ color: dif > 0 ? 'var(--vp-success,#15803d)' : 'var(--vp-amber-700,#b45309)' }}>{dif > 0 ? '+' : ''}{cvFmtNum(dif)} vs pedido</div>}
                    </td>
                    <td className="cvm-s text-right" style={{ right: 0, whiteSpace: 'nowrap' }}>
                      <CVMTotal t={t} cambioNum={cambioNum} nomeConvite={ctx.nomeConvite} />
                    </td>
                  </tr>
                  {aberta && <CVMDetalhes it={it} ctx={ctx} colSpan={nCols} />}
                </React.Fragment>
              );
            })}
          </tbody>
          {convites.length > 0 && (
            <tfoot>
              <tr>
                <td className="cvm-s" colSpan={4} style={{ ...sl('foto'), fontWeight: 800, textTransform: 'uppercase', fontSize: 12 }}>Total por fornecedor</td>
                {cols.map((cv) => { const g = calc.porConvite[cv.id]; return <td key={cv.id}>{g ? <><b>{cvFmtMoeda(g.totalOriginal, cv.moeda)}</b>{g.totalBRL != null && cv.moeda !== 'BRL' && <div className="small muted">≈ {cvFmtMoeda(g.totalBRL, 'BRL')}</div>}</> : <span className="muted">—</span>}</td>; })}
                <td />
                <td className="cvm-s text-right" style={{ right: CVM_W.total }}><b>{calc.totalBRL != null ? cvFmtMoeda(calc.totalBRL, 'BRL') : (cambioNum > 0 ? '—' : 'PTAX indisponível')}</b></td>
                <td className="cvm-s text-right" style={{ right: 0 }}>
                  <div className="small" style={{ fontWeight: 800, textTransform: 'uppercase', fontSize: 11 }}>Total decidido</div>
                  <b>{calc.totalBRL != null ? cvFmtMoeda(calc.totalBRL, 'BRL') : (cambioNum > 0 ? '—' : 'PTAX indisponível')}</b>
                  {ctx.previaItens > 0 && (
                    <div className="small" style={{ color: 'var(--fg3)', fontStyle: 'italic', marginTop: 6 }} title="Soma, nos itens ainda não decididos, do menor preço × qtd. pedida">
                      prévia ({ctx.previaItens} sem decisão):
                      {Object.keys(ctx.previaLote).map((m) => <div key={m}>{cvFmtMoeda(ctx.previaLote[m], m)}</div>)}
                      {ctx.previaBRLok && cambioNum > 0 && <div>≈ {cvFmtMoeda(ctx.previaBRL, 'BRL')}</div>}
                    </div>
                  )}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {perguntar && <CVMBarraPerguntas marcadas={marcadas} itens={ctx.itens} onLimpar={() => setMarcadas(new Set())} onPerguntar={ctx.abrirPergunta ? () => ctx.abrirPergunta(marcadas, (okIds) => setMarcadas((m) => new Set(Array.from(m).filter((k) => !okIds.includes(String(k).split('|')[1]))))) : undefined} />}
      {itensFiltrados.length > itensVisiveis.length && (
        <div style={{ textAlign: 'center', marginTop: 8 }}><Button variant="outline" size="sm" onClick={ctx.maisLinhas}>Mostrar mais 50 ({itensFiltrados.length - itensVisiveis.length} restantes)</Button></div>
      )}
    </>
  );
}

/* Total da linha em 1–2 linhas; o detalhe por fornecedor vai na dica (title). */
function CVMTotal({ t, cambioNum, nomeConvite }) {
  const C = window.CotacoesVarejoCalc;
  if (!t) return <span className="muted">—</span>;
  if (t.tipo === 'previa') {
    const brl = C.paraReais(t.subtotal, t.moeda, cambioNum);
    return (
      <div className="small" style={{ color: 'var(--fg3)', fontStyle: 'italic' }} title={'Prévia: ainda não decidido. ' + cvFmtNum(t.qtd) + ' × ' + cvFmtMoeda(t.preco, t.moeda) + ' (menor preço — ' + nomeConvite(t.convite_id) + ')'}>
        <div>{cvFmtMoeda(t.subtotal, t.moeda)}</div>
        <div>prévia{brl != null && t.moeda !== 'BRL' ? ' · ≈ ' + cvFmtMoeda(brl, 'BRL') : ''}</div>
      </div>
    );
  }
  let brlTot = 0; let brlOk = true;
  t.linhas.forEach((l) => { const b = C.paraReais(l.subtotal, l.moeda, cambioNum); if (b == null) brlOk = false; else brlTot += b; });
  const dica = t.linhas.map((l) => (l.semPreco ? '⚠ sem preço — ' : cvFmtNum(l.qtd) + ' × ' + cvFmtMoeda(l.preco, l.moeda) + ' — ') + nomeConvite(l.convite_id)).join('\n');
  return (
    <div title={dica}>
      {Object.keys(t.porMoeda).map((m) => <div key={m}><b>{cvFmtMoeda(t.porMoeda[m], m)}</b></div>)}
      {t.linhas.some((l) => l.semPreco) && <div className="small" style={{ color: '#b91c1c' }}>⚠ sem preço</div>}
      {brlOk && !t.linhas.every((l) => l.moeda === 'BRL') && <div className="small muted">≈ {cvFmtMoeda(brlTot, 'BRL')}</div>}
    </div>
  );
}

Object.assign(window, { CVMapaCompacto });
