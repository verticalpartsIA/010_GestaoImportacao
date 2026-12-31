/* CRM › Análise: peças do visual de vidro (tema claro e escuro, números do topo, minilinha, cascata e anel).
   Estilos em styles/analise-vidro.css. docs/modulos/02_crm.md, 2.5.12. */
const AV_CHAVE_TEMA = 'analise-tema';

/* Tema da tela (escuro é o padrão); fica guardado neste navegador. */
function useAnaliseTema() {
  const [claro, setClaro] = React.useState(() => { try { return localStorage.getItem(AV_CHAVE_TEMA) === 'claro'; } catch (e) { return false; } });
  const alternar = React.useCallback(() => setClaro((c) => {
    try { localStorage.setItem(AV_CHAVE_TEMA, c ? 'escuro' : 'claro'); } catch (e) { /* navegador sem armazenamento: vale só nesta visita */ }
    return !c;
  }), []);
  return [claro, alternar];
}

function AVTema({ claro, onAlternar }) {
  const rotulo = claro ? 'Mudar para tela escura' : 'Mudar para tela clara';
  return (
    <span className="av-tema">
      <span>Tela {claro ? 'clara' : 'escura'}</span>
      <button type="button" className="av-tg" onClick={onAlternar} aria-label={rotulo} title={rotulo} aria-pressed={claro}>
        <span className="av-tg__k" aria-hidden="true"><span className="av-tg__s"/><span className="av-tg__m"/></span>
      </button>
    </span>
  );
}

/* Minilinha: só desenha; os números ficam no cartão. */
function AVSpark({ valores, cor = 'var(--av-acc)' }) {
  const v = (valores || []).map((x) => Number(x) || 0);
  if (v.length < 2) return null;
  const max = Math.max(...v), min = Math.min(...v), amp = max - min || 1;
  const pts = v.map((x, i) => `${(i / (v.length - 1) * 220).toFixed(1)},${(32 - (x - min) / amp * 28).toFixed(1)}`).join(' ');
  return <svg viewBox="0 0 220 36" width="100%" height="36" aria-hidden="true"><polyline fill="none" stroke={cor} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={pts}/></svg>;
}

function AVKpi({ rotulo, valor, sub, cor, serie, selo, corSerie }) {
  return (
    <div className="av-vidro av-kpi">
      <div className="av-kpi__rot">{rotulo}</div>
      <div className="av-kpi__val" style={cor ? { color: cor } : null}>{valor}</div>
      {sub ? <div className="av-kpi__sub">{sub}</div> : null}
      {serie ? <AVSpark valores={serie} cor={corSerie || cor}/> : null}
      {selo || null}
    </div>
  );
}

/* Valor curto para o cartão: 39,11 mi, 845 mil ou 1.234. */
function avCurto(n) {
  const v = Number(n) || 0, a = Math.abs(v), s = v < 0 ? '−' : '';
  if (a >= 1e6) return s + (a / 1e6).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' mi';
  if (a >= 1e4) return s + Math.round(a / 1e3).toLocaleString('pt-BR') + ' mil';
  return s + Math.round(a).toLocaleString('pt-BR');
}

/* Variação em % contra a base; sem base, nada. */
function AVVar({ atual, anterior, texto, inverter }) {
  if (!anterior) return null;
  const p = (atual - anterior) / Math.abs(anterior) * 100;
  const bom = inverter ? p < 0 : p > 0;
  return <span className={bom ? 'av-up' : 'av-down'}>{(p > 0 ? '+' : '') + p.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% {texto}</span>;
}

/* Cascata: passos [{ rotulo, valor, total }]. Total desenha do zero; os outros sobem ou descem do acumulado. */
function AVCascata({ passos, titulo }) {
  const L = 80 * passos.length + 40, A = 300, base = 250;
  let run = 0, maxAbs = 1;
  passos.forEach((p) => { run = p.total ? p.valor : run + p.valor; maxAbs = Math.max(maxAbs, Math.abs(run), Math.abs(p.valor)); });
  const k = 200 / maxAbs;
  run = 0;
  return (
    <svg viewBox={`0 0 ${L} ${A}`} width="100%" style={{ maxHeight: 340 }} role="img" aria-label={titulo}>
      <line x1="20" x2={L - 10} y1={base} y2={base} className="av-linha"/>
      {passos.map((p, i) => {
        const x = 30 + i * 80;
        let topo, alt;
        if (p.total) { alt = Math.abs(p.valor) * k; topo = p.valor >= 0 ? base - alt : base; run = p.valor; }
        else { const de = run, ate = run + p.valor; topo = base - Math.max(de, ate) * k; alt = Math.abs(p.valor) * k; run = ate; }
        const cor = p.total ? 'var(--av-acc)' : (p.valor < 0 ? 'var(--av-warn)' : 'var(--av-ok)');
        const r = avCurto(p.valor).replace(' mi', '');
        return (
          <g key={i}>
            <rect x={x} y={topo} width="56" height={Math.max(1, alt)} rx="5" fill={cor}><title>{`${p.rotulo}: R$ ${Number(p.valor).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`}</title></rect>
            <text x={x + 28} y={topo - 8} textAnchor="middle" fontSize="12" fontWeight="700" className="av-txt">{(p.total || p.valor < 0 ? '' : '+') + r}</text>
            <text x={x + 28} y={base + 18} textAnchor="middle" fontSize="11" className="av-txt3">{p.rotulo}</text>
          </g>
        );
      })}
    </svg>
  );
}

function AVAnel({ pct, cor, rotulo }) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <svg viewBox="0 0 42 42" width="80" height="80" aria-hidden="true">
        <circle cx="21" cy="21" r="15.9" fill="none" className="av-linha" strokeWidth="5" style={{ stroke: 'var(--av-fill)' }}/>
        <circle cx="21" cy="21" r="15.9" fill="none" stroke={cor} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${p} ${100 - p}`} strokeDashoffset="25"/>
      </svg>
      <div><div className="av-anel-txt">{(Number(pct) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</div><div style={{ fontSize: 13, color: 'var(--av-fg3)' }}>{rotulo}</div></div>
    </div>
  );
}

Object.assign(window, { useAnaliseTema, AVTema, AVSpark, AVKpi, AVVar, AVCascata, AVAnel, avCurto });
