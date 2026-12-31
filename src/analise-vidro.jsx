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


/* Barras deitadas: itens [{ rotulo, valor, cor?, dica?: [[nome, valor]] }]. Com valor negativo, o zero fica no meio.
   Crescem ao abrir; com o mouse ou Tab, a barra acende e a caixinha mostra os detalhes. */
function AVBarrasH({ itens, titulo, fmt = avCurto, corPos = 'var(--av-ok)', corNeg = 'var(--av-warn)' }) {
  const [foco, setFoco] = React.useState(null);
  const temNeg = itens.some((i) => i.valor < 0);
  const max = Math.max(1, ...itens.map((i) => Math.abs(i.valor)));
  const L = 640, esq = 190, dir = 70, h = 34, A = itens.length * h + 8;
  const zero = temNeg ? esq + (L - esq - dir) / 2 : esq;
  const larg = temNeg ? (L - esq - dir) / 2 : (L - esq - dir);
  const f = foco != null ? itens[foco] : null;
  return (
    <div className="av-graf">
      <svg viewBox={`0 0 ${L} ${A}`} width="100%" role="img" aria-label={titulo} className={foco != null ? 'av-foco' : ''} onMouseLeave={() => setFoco(null)}>
        {temNeg ? <line x1={zero} x2={zero} y1="0" y2={A} className="av-linha"/> : null}
        {itens.map((it, i) => {
          const w = Math.abs(it.valor) / max * larg, y = 6 + i * h;
          const x = it.valor < 0 ? zero - w : zero;
          const cor = it.cor || (it.valor < 0 ? corNeg : corPos);
          return (
            <g key={i} className={foco === i ? 'av-ativo' : ''}>
              <text x={esq - 10} y={y + 17} textAnchor="end" fontSize="12" className="av-txt">{it.rotulo.length > 28 ? it.rotulo.slice(0, 27) + '…' : it.rotulo}</text>
              <rect className="av-b av-bh" x={x} y={y} width={Math.max(1, w)} height={h - 12} rx="5" fill={cor}
                style={{ animationDelay: (i * 0.06) + 's', transformOrigin: it.valor < 0 ? '100% 50%' : '0% 50%' }}/>
              <text x={it.valor < 0 ? x - 6 : x + w + 6} y={y + 17} textAnchor={it.valor < 0 ? 'end' : 'start'} fontSize="12" fontWeight="700" className="av-txt">{fmt(it.valor)}</text>
            </g>
          );
        })}
        {itens.map((it, i) => (
          <rect key={'a' + i} className="av-alvo" x="0" y={2 + i * h} width={L} height={h} tabIndex="0" aria-label={`${it.rotulo}: ${fmt(it.valor)}`}
            onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onBlur={() => setFoco(null)}/>
        ))}
      </svg>
      {f ? <AVDica x={(zero + (f.valor < 0 ? -1 : 1) * Math.abs(f.valor) / max * larg / 2) / L * 100} y={(6 + foco * h) / A * 100} titulo={f.rotulo}
        linhas={f.dica || [['R$', Number(f.valor).toLocaleString('pt-BR', { maximumFractionDigits: 0 })]]}/> : null}
    </div>
  );
}

/* Medidor em meio círculo, de 0 a 100%. O ponteiro gira até o valor ao abrir. */
function AVMedidor({ pct, rotulo, sub }) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const txt = useContagem(Number(pct) || 0, 1200);
  const ang = -90 + p * 1.8;
  const cor = (Number(pct) || 0) <= 0 ? 'var(--av-warn)' : p < 15 ? 'var(--av-acc)' : 'var(--av-ok)';
  return (
    <div style={{ textAlign: 'center' }}>
      <svg viewBox="0 0 220 130" width="100%" style={{ maxWidth: 300 }} role="img" aria-label={`${rotulo}: ${(Number(pct) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}>
        <path d="M20 115 A90 90 0 0 1 200 115" fill="none" stroke="var(--av-fill)" strokeWidth="16" strokeLinecap="round"/>
        <path className="av-anel-arco" pathLength="100" d="M20 115 A90 90 0 0 1 200 115" fill="none" stroke={cor} strokeWidth="16" strokeLinecap="round" strokeDasharray={`${p} 100`}/>
        <g className="av-ponteiro" style={{ transform: `rotate(${ang}deg)` }}>
          <line x1="110" y1="115" x2="110" y2="40" stroke="var(--av-fg)" strokeWidth="3" strokeLinecap="round"/>
        </g>
        <circle cx="110" cy="115" r="7" fill="var(--av-fg)"/>
      </svg>
      <div className="av-anel-txt">{txt.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</div>
      <div style={{ fontSize: 13, color: 'var(--av-fg2)', marginTop: 4 }}>{rotulo}</div>
      {sub ? <div style={{ fontSize: 12, color: 'var(--av-fg3)', marginTop: 2 }}>{sub}</div> : null}
    </div>
  );
}

/* Colunas por mês: series [{ nome, cor, valores }], rotulos dos meses. Aceita negativo (zero no meio). */
function AVColunas({ series, rotulos, titulo }) {
  const [foco, setFoco] = React.useState(null);
  const L = 760, A = 240, esq = 60, base = 24, topo = 12;
  const todos = series.flatMap((s) => s.valores);
  const max = Math.max(0, ...todos), min = Math.min(0, ...todos), amp = (max - min) || 1;
  const y = (v) => topo + (max - v) / amp * (A - base - topo);
  const passo = (L - esq) / Math.max(1, rotulos.length);
  const larg = Math.min(18, (passo - 12) / series.length);
  const escala = Math.max(Math.abs(max), Math.abs(min)) >= 1e6 ? [1e6, 'mi'] : [1e3, 'mil'];
  return (
    <div>
      <div className="av-legenda" style={{ marginBottom: 6 }}>{series.map((s) => <span key={s.nome}><i style={{ background: s.cor }}/>{s.nome}</span>)}</div>
      <div className="av-graf">
        <svg viewBox={`0 0 ${L} ${A}`} width="100%" role="img" aria-label={titulo} className={foco != null ? 'av-foco' : ''} onMouseLeave={() => setFoco(null)}>
          {[max, (max + min) / 2, min].map((v, i) => (
            <g key={i}><line x1={esq} x2={L} y1={y(v)} y2={y(v)} className="av-linha" strokeOpacity={v === 0 ? 1 : 0.5}/>
              <text x={esq - 6} y={y(v) + 4} textAnchor="end" fontSize="11" className="av-txt3">{(v / escala[0]).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} {escala[1]}</text></g>
          ))}
          {min < 0 ? <line x1={esq} x2={L} y1={y(0)} y2={y(0)} className="av-linha"/> : null}
          {rotulos.map((r, i) => {
            const x0 = esq + i * passo + (passo - larg * series.length - 2 * (series.length - 1)) / 2;
            return (
              <g key={r} className={foco === i ? 'av-ativo' : ''}>
                {foco === i ? <rect x={esq + i * passo + 2} y="2" width={passo - 4} height={A - base} rx="8" fill="currentColor" fillOpacity="0.06"/> : null}
                {series.map((s, k) => {
                  const v = s.valores[i] || 0;
                  return <rect key={s.nome} className={'av-b' + (v < 0 ? ' av-b--baixo' : '')} x={x0 + k * (larg + 2)} y={v < 0 ? y(0) : y(v)} width={larg}
                    height={Math.max(v ? 1 : 0, Math.abs(y(v) - y(0)))} rx="3" fill={s.cor} style={{ animationDelay: (i * 0.05 + k * 0.04) + 's' }}/>;
                })}
                <text x={esq + i * passo + passo / 2} y={A - 6} textAnchor="middle" fontSize="11" className={foco === i ? 'av-txt' : 'av-txt3'} fontWeight={foco === i ? 700 : 400}>{r}</text>
              </g>
            );
          })}
          {rotulos.map((r, i) => (
            <rect key={'a' + r} className="av-alvo" x={esq + i * passo} y="0" width={passo} height={A} tabIndex="0"
              aria-label={`${r}: ` + series.map((s) => `${s.nome} R$ ${Number(s.valores[i] || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`).join(', ')}
              onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onBlur={() => setFoco(null)}/>
          ))}
        </svg>
        {foco != null ? <AVDica x={(esq + foco * passo + passo / 2) / L * 100} y={y(Math.max(0, ...series.map((s) => s.valores[foco] || 0))) / A * 100} titulo={rotulos[foco]}
          linhas={series.map((s) => [s.nome, 'R$ ' + Number(s.valores[foco] || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 }), s.cor])}/> : null}
      </div>
    </div>
  );
}

/* Faixa de calor: linhas [{ rotulo, valores }] com valores de 0 a 1 (peso do mês). Mais forte, mais vendas. */
function AVCalor({ linhas, colunas, titulo }) {
  const [foco, setFoco] = React.useState(null);
  const max = Math.max(0.0001, ...linhas.flatMap((l) => l.valores));
  return (
    <div className="av-graf" role="img" aria-label={titulo} onMouseLeave={() => setFoco(null)}>
      <div style={{ display: 'grid', gridTemplateColumns: `110px repeat(${colunas.length}, minmax(0, 1fr))`, gap: 4, alignItems: 'center' }}>
        <span/>{colunas.map((c) => <span key={c} style={{ fontSize: 11, color: 'var(--av-fg3)', textAlign: 'center' }}>{c}</span>)}
        {linhas.map((l, li) => (
          <React.Fragment key={l.rotulo}>
            <span style={{ fontSize: 12, color: 'var(--av-fg2)', fontWeight: l.forte ? 700 : 400 }}>{l.rotulo}</span>
            {l.valores.map((v, ci) => {
              const ativo = foco && foco[0] === li && foco[1] === ci;
              return <span key={ci} className="av-calor" tabIndex="0" aria-label={`${l.rotulo}, ${colunas[ci]}: ${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}
                onMouseEnter={() => setFoco([li, ci])} onFocus={() => setFoco([li, ci])} onBlur={() => setFoco(null)}
                style={{ background: `rgba(245,196,0,${(0.08 + v / max * 0.85).toFixed(2)})`, animationDelay: (ci * 0.04 + li * 0.08) + 's', outline: ativo ? '2px solid var(--av-fg)' : 'none' }}/>;
            })}
          </React.Fragment>
        ))}
      </div>
      {foco ? <AVDica x={(110 / 8 + (foco[1] + 0.5) / colunas.length * 86)} y={(foco[0] + 1) / (linhas.length + 1) * 100}
        titulo={`${colunas[foco[1]]} · ${linhas[foco[0]].rotulo}`} linhas={[['Peso no ano', (linhas[foco[0]].valores[foco[1]] * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%']]}/> : null}
    </div>
  );
}

/* Rosto: foto do cadastro de colaboradores ou as iniciais. */
function AVRosto({ nome, foto, tam = 44 }) {
  const ini = (nome || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return <span className="av-rosto" style={{ width: tam, height: tam, fontSize: tam * 0.36 }}>{foto ? <img src={foto} alt="" referrerPolicy="no-referrer"/> : ini}</span>;
}

Object.assign(window, { AVBarrasH, AVMedidor, AVColunas, AVCalor, AVRosto, useAnaliseTema, useContagem, avMenosMovimento, AVDica, AVTema, AVSpark, AVKpi, AVVar, AVCascata, AVAnel, avCurto });
