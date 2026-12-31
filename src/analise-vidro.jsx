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

/* Quem pediu menos movimento no computador não vê animação. */
function avMenosMovimento() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}

/* Número que sobe do zero até o valor ao abrir (e ao mudar). */
function useContagem(alvo, ms = 900) {
  const n = Number(alvo) || 0;
  const [v, setV] = React.useState(() => (avMenosMovimento() ? n : 0));
  const de = React.useRef(avMenosMovimento() ? n : 0);
  React.useEffect(() => {
    if (avMenosMovimento()) { setV(n); de.current = n; return undefined; }
    const ini = de.current, t0 = performance.now();
    let id;
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      const atual = ini + (n - ini) * e;
      setV(atual); de.current = atual;
      if (p < 1) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [n, ms]);
  return v;
}

/* Caixinha de vidro que segue o ponto em foco; x e y em % da área do gráfico. */
function AVDica({ x, y, titulo, linhas }) {
  return (
    <div className="av-dica" role="status" style={{ left: Math.max(12, Math.min(88, x)) + '%', top: Math.max(0, y) + '%' }}>
      <div className="av-dica__t">{titulo}</div>
      {linhas.map(([nome, valor, cor], i) => (
        <div className="av-dica__l" key={i}><span>{cor ? <i style={{ background: cor }}/> : null}{nome}</span><b>{valor}</b></div>
      ))}
    </div>
  );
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

/* Minilinha: desenha-se ao abrir; com o mouse, mostra o mês e o valor. */
function AVSpark({ valores, cor = 'var(--av-acc)', rotulos }) {
  const [foco, setFoco] = React.useState(null);
  const v = (valores || []).map((x) => Number(x) || 0);
  if (v.length < 2) return null;
  const max = Math.max(...v), min = Math.min(...v), amp = max - min || 1;
  const xy = v.map((x, i) => [i / (v.length - 1) * 220, 32 - (x - min) / amp * 28]);
  const pts = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const mover = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setFoco(Math.max(0, Math.min(v.length - 1, Math.round((e.clientX - r.left) / r.width * (v.length - 1)))));
  };
  return (
    <div className="av-graf">
      <svg className="av-spark" viewBox="0 0 220 36" width="100%" height="36" onMouseMove={mover} onMouseLeave={() => setFoco(null)} aria-hidden="true">
        <polyline pathLength="1" fill="none" stroke={cor} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={pts}/>
        {foco != null ? <React.Fragment>
          <line x1={xy[foco][0]} x2={xy[foco][0]} y1="0" y2="36" className="av-linha" strokeDasharray="2 3"/>
          <circle cx={xy[foco][0]} cy={xy[foco][1]} r="4" fill={cor} stroke="var(--av-bg)" strokeWidth="1.5"/>
        </React.Fragment> : null}
      </svg>
      {foco != null ? <AVDica x={xy[foco][0] / 2.2} y={xy[foco][1] / 36 * 100} titulo={rotulos ? rotulos[foco] : `Mês ${foco + 1}`} linhas={[['R$', v[foco].toLocaleString('pt-BR', { maximumFractionDigits: 0 })]]}/> : null}
    </div>
  );
}

/* valor numérico sobe do zero ao abrir; texto aparece como está. */
function AVKpi({ rotulo, valor, sub, cor, serie, selo, corSerie, rotulos }) {
  const anim = useContagem(typeof valor === 'number' ? valor : 0);
  return (
    <div className="av-vidro av-kpi">
      <div className="av-kpi__rot">{rotulo}</div>
      <div className="av-kpi__val" style={cor ? { color: cor } : null} title={typeof valor === 'number' ? 'R$ ' + valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : undefined}>{typeof valor === 'number' ? avCurto(anim) : valor}</div>
      {sub ? <div className="av-kpi__sub">{sub}</div> : null}
      {serie ? <AVSpark valores={serie} cor={corSerie || cor} rotulos={rotulos}/> : null}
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

/* Cascata: passos [{ rotulo, valor, total }]. Total desenha do zero; os outros sobem ou descem do acumulado.
   As barras crescem ao abrir; com o mouse (ou o teclado), a barra em foco acende e mostra valor e % da primeira. */
function AVCascata({ passos, titulo }) {
  const [foco, setFoco] = React.useState(null);
  const L = 80 * passos.length + 40, A = 300, base = 250;
  let run = 0, maxAbs = 1;
  passos.forEach((p) => { run = p.total ? p.valor : run + p.valor; maxAbs = Math.max(maxAbs, Math.abs(run), Math.abs(p.valor)); });
  const k = 200 / maxAbs;
  const ref = Math.abs(passos[0] ? passos[0].valor : 0);
  run = 0;
  const barras = passos.map((p, i) => {
    const x = 30 + i * 80;
    let topo, alt;
    if (p.total) { alt = Math.abs(p.valor) * k; topo = p.valor >= 0 ? base - alt : base; run = p.valor; }
    else { const de = run, ate = run + p.valor; topo = base - Math.max(de, ate) * k; alt = Math.abs(p.valor) * k; run = ate; }
    return { p, x, topo, alt, acum: run };
  });
  const brl = (n) => 'R$ ' + Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const f = foco != null ? barras[foco] : null;
  return (
    <div className="av-graf">
      <svg viewBox={`0 0 ${L} ${A}`} width="100%" style={{ maxHeight: 340 }} role="img" aria-label={titulo} className={foco != null ? 'av-foco' : ''} onMouseLeave={() => setFoco(null)}>
        <line x1="20" x2={L - 10} y1={base} y2={base} className="av-linha"/>
        {barras.map(({ p, x, topo, alt }, i) => {
          const cor = p.total ? 'var(--av-acc)' : (p.valor < 0 ? 'var(--av-warn)' : 'var(--av-ok)');
          const r = avCurto(p.valor).replace(' mi', '');
          return (
            <g key={i} className={foco === i ? 'av-ativo' : ''}>
              <rect className={'av-b' + (!p.total && p.valor < 0 ? ' av-b--baixo' : '')} x={x} y={topo} width="56" height={Math.max(1, alt)} rx="5" fill={cor} style={{ animationDelay: (i * 0.07) + 's' }}/>
              <text x={x + 28} y={topo - 8} textAnchor="middle" fontSize="12" fontWeight="700" className="av-txt">{(p.total || p.valor < 0 ? '' : '+') + r}</text>
              <text x={x + 28} y={base + 18} textAnchor="middle" fontSize="11" className="av-txt3">{p.rotulo}</text>
            </g>
          );
        })}
        {barras.map(({ p, x }, i) => (
          <rect key={'a' + i} className="av-alvo" x={x - 12} y="0" width="80" height={A} tabIndex="0" aria-label={`${p.rotulo}: ${brl(p.valor)}`}
            onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onBlur={() => setFoco(null)}/>
        ))}
      </svg>
      {f ? <AVDica x={(f.x + 28) / L * 100} y={f.topo / A * 100} titulo={f.p.rotulo} linhas={[
        [f.p.total ? 'Resultado' : (f.p.valor < 0 ? 'Sai' : 'Entra'), brl(f.p.valor)],
        ...(ref && foco > 0 ? [['% da ' + passos[0].rotulo.toLowerCase(), (Math.abs(f.p.valor) / ref * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%']] : []),
        ...(!f.p.total ? [['Acumulado', brl(f.acum)]] : []),
      ]}/> : null}
    </div>
  );
}

function AVAnel({ pct, cor, rotulo }) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const txt = useContagem(Number(pct) || 0, 1200);
  return (
    <div className="av-anel" style={{ display: 'flex', alignItems: 'center', gap: 14, color: cor }} title={`${rotulo}: ${(Number(pct) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da receita líquida`}>
      <svg viewBox="0 0 42 42" width="80" height="80" aria-hidden="true">
        <circle cx="21" cy="21" r="15.9" fill="none" className="av-linha" strokeWidth="5" style={{ stroke: 'var(--av-fill)' }}/>
        <circle className="av-anel-arco" pathLength="100" cx="21" cy="21" r="15.9" fill="none" stroke={cor} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${p} ${100 - p}`} strokeDashoffset="25"/>
      </svg>
      <div><div className="av-anel-txt" style={{ color: 'var(--av-fg)' }}>{txt.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</div><div style={{ fontSize: 13, color: 'var(--av-fg3)' }}>{rotulo}</div></div>
    </div>
  );
}

Object.assign(window, { useAnaliseTema, useContagem, avMenosMovimento, AVDica, AVTema, AVSpark, AVKpi, AVVar, AVCascata, AVAnel, avCurto });
