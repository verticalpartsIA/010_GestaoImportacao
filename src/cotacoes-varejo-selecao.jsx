/* ============================================================
   cotacoes-varejo-selecao.jsx — checkbox produto × fornecedor e barra "Perguntar aos selecionados" do mapa comparativo
   (RFQ Importação › Comparar). window.CVMCheck, window.CVMBarraPerguntas
   Só apresentação: a lógica (chaves, "marcar todos", resumo) mora em CotacoesVarejoCalc (testada). Arquivo separado de propósito, para
   o mapa (cotacoes-varejo-mapa.jsx) poder ganhar visual novo sem refazer isto. Spec: docs/modulos/07_suprimentos_importacao.md 7.10.
   A seleção é da sessão (não vai para a URL nem para o banco); a janela de pergunta é da próxima etapa.
   ============================================================ */

/* estado: 'nenhum' | 'parcial' | 'todos'. parcial = traço no meio do quadrado. */
function CVMCheck({ estado, desabilitado, onChange, rotulo, dica, ariaLabel }) {
  const ref = React.useRef(null);
  React.useEffect(() => { if (ref.current) ref.current.indeterminate = estado === 'parcial'; }, [estado]);
  return (
    <label className={'cvm-chk' + (desabilitado ? ' cvm-chk--off' : '')} title={dica || ''} onClick={(e) => e.stopPropagation()}>
      <input ref={ref} type="checkbox" checked={estado === 'todos'} disabled={!!desabilitado} onChange={() => onChange && onChange()} aria-label={ariaLabel || rotulo || 'Perguntar'} />
      {rotulo ? <span>{rotulo}</span> : null}
    </label>
  );
}

function CVMBarraPerguntas({ marcadas, itens, onLimpar, onPerguntar }) {
  const C = window.CotacoesVarejoCalc;
  const r = C.resumoSelecao(marcadas, itens);
  if (!r.total) return null;
  const mostrados = r.porItem.slice(0, 4);
  const resto = r.porItem.length - mostrados.length;
  return (
    <div className="cvm-barra" role="region" aria-label="Seleção para perguntar aos fornecedores">
      <style>{[
        '.cvm-chk{display:inline-flex;align-items:center;gap:4px;font-size:11px;cursor:pointer;line-height:1}',
        '.cvm-chk input{margin:0;cursor:pointer}',
        '.cvm-chk--off{opacity:.4;cursor:not-allowed}.cvm-chk--off input{cursor:not-allowed}',
        '.cvm-barra{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:50;max-width:calc(100vw - 32px);display:flex;gap:14px;align-items:center;flex-wrap:wrap;background:#111;color:#fff;border-top:3px solid var(--vp-yellow,#f6c000);border-radius:8px;padding:10px 16px;box-shadow:0 8px 24px rgba(0,0,0,.3)}',
        '.cvm-barra b{color:var(--vp-yellow,#f6c000)}',
        '.cvm-barra__limpar{background:transparent;color:#fff;border:1px solid #888;border-radius:6px;padding:4px 10px;font-size:12px;cursor:pointer}.cvm-barra__limpar:hover{border-color:#fff}',
      ].join('')}</style>
      <span className="small">📣 <b>Seleção ativa:</b> {mostrados.map((x) => x.codigo + ' → ' + x.n + (x.n === 1 ? ' fornecedor' : ' fornecedores')).join(' · ')}{resto > 0 ? ' · +' + resto + (resto === 1 ? ' item' : ' itens') : ''}</span>
      <button type="button" className="cvm-barra__limpar" onClick={onLimpar}>Limpar seleção</button>
      {onPerguntar && <Button variant="primary" size="sm" onClick={onPerguntar}>Perguntar aos selecionados ({r.total})</Button>}
    </div>
  );
}

Object.assign(window, { CVMCheck, CVMBarraPerguntas });
