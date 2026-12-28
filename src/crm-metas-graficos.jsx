/* CRM › Vendas e Metas — gráficos interativos (usados por crm-metas.jsx; estilos em styles/crm-metas.css). */
var CM_AMARELO = '#F5C400';
const cmParado = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* Número que corre até o valor novo. */
function CMConta({ valor, formato }) {
  const [v, setV] = React.useState(0);
  const atual = React.useRef(0);
  React.useEffect(() => {
    if (cmParado()) { atual.current = valor; setV(valor); return undefined; }
    const de = atual.current, inicio = performance.now();
    let id;
    const passo = (t) => {
      const p = Math.min(1, (t - inicio) / 700);
      atual.current = de + (valor - de) * (1 - Math.pow(1 - p, 3));
      setV(atual.current);
      if (p < 1) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [valor]);
  return <React.Fragment>{formato(v)}</React.Fragment>;
}

/* Ondas em movimento; perto do mouse elas crescem. `nivel` é a altura da água (0 a 1). */
function CMOndas({ nivel }) {
  const ref = React.useRef(null);
  const mouse = React.useRef({ x: -999, forca: 0, alvo: 0 });
  const altura = React.useRef(0);
  const meta = React.useRef(nivel);
  meta.current = nivel;
  React.useEffect(() => {
    const c = ref.current;
    if (!c || !c.getContext) return undefined;
    const pai = c.parentElement, g = c.getContext('2d');
    const mover = (e) => { mouse.current.x = e.clientX - c.getBoundingClientRect().left; mouse.current.alvo = 1; };
    const sair = () => { mouse.current.alvo = 0; };
    pai.addEventListener('mousemove', mover);
    pai.addEventListener('mouseleave', sair);
    let id;
    const desenhar = (t) => {
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.clearRect(0, 0, w, h);
      const m = mouse.current;
      m.forca += (m.alvo - m.forca) * 0.06;
      altura.current += (meta.current - altura.current) * 0.04;
      [[0.12, 0.014, 0.0016, 5], [0.18, 0.02, -0.0023, 7], [0.3, 0.011, 0.0012, 4]].forEach(([alfa, k, vel, amp], n) => {
        const base = h - 12 - altura.current * (h * 0.32) + n * 6;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w + 6; x += 6) {
          const perto = Math.exp(-Math.pow((x - m.x) / 90, 2)) * m.forca;
          g.lineTo(x, base + Math.sin(x * k + t * vel) * (amp + perto * 20) - perto * 14);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fillStyle = `rgba(245,196,0,${alfa})`;
        g.fill();
      });
      if (!cmParado()) id = requestAnimationFrame(desenhar);
    };
    id = requestAnimationFrame(desenhar);
    return () => { cancelAnimationFrame(id); pai.removeEventListener('mousemove', mover); pai.removeEventListener('mouseleave', sair); };
  }, []);
  return <canvas ref={ref} aria-hidden="true"/>;
}

function CMRosto({ nome, foto, tam, onClick }) {
  const iniciais = (nome || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <button type="button" className="cm-rosto" title={'Ver só ' + nome} aria-label={'Ver só ' + nome} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <span style={{ width: tam, height: tam, fontSize: tam * 0.34 }}>{foto ? <img src={foto} alt="" referrerPolicy="no-referrer"/> : iniciais}</span>
    </button>
  );
}

/* Caixa que acompanha o mouse. */
function CMDica({ dica }) {
  if (!dica) return null;
  const esquerda = dica.x > window.innerWidth - 300;
  /* Perto do pé da janela a caixa abre para cima, senão fica cortada. */
  const acima = dica.y > window.innerHeight / 2;
  return (
    <div style={{ position: 'fixed', zIndex: 2000, pointerEvents: 'none', top: acima ? undefined : dica.y + 14, bottom: acima ? window.innerHeight - dica.y + 14 : undefined, left: esquerda ? undefined : dica.x + 14,
      right: esquerda ? window.innerWidth - dica.x + 14 : undefined, maxWidth: 280, background: '#111', color: '#fff', padding: '8px 10px', fontSize: 12, lineHeight: 1.5 }}>
      {dica.linhas.map((l, i) => <div key={i} style={i ? null : { color: CM_AMARELO, fontWeight: 700 }}>{l}</div>)}
    </div>
  );
}

/* Acumulado do período (issue #1550: generalizado de "mês" para qualquer [de, ate] escolhido no
   seletor de calendário — `pontos` vem de `CrmMetasCalc.agruparSerie`, 1 ponto por dia/semana/mês
   conforme `granularidade`). Passar o mouse mostra o ponto; clicar só filtra a tela quando a
   granularidade é diária (período curto) — num range agrupado por semana/mês não há como filtrar
   "o dia", por isso `onDia` some e o cursor deixa de ser crosshair. */
function CMCurva({ pontos, granularidade, diaSel, onDia }) {
  const [sobre, setSobre] = React.useState(null);
  const [dica, setDica] = React.useState(null);
  const W = 760, H = 260, L = 56, B = 24;
  const n = pontos.length || 1;
  const temRitmo = pontos.some((p) => p.esperado > 0);
  const topo = Math.max(1, ...pontos.map((p) => Math.max(p.total, p.esperado))) * 1.08;
  const x = (i) => L + (i * (W - L - 12)) / n;
  const y = (v) => H - B - (v / topo) * (H - B - 14);
  const todos = [{ x: 0, total: 0, esperado: 0 }].concat(pontos);
  /* Controle horizontal: a curva é suave sem passar do valor real. */
  const caminho = todos.map((p, i) => {
    if (!i) return `M${x(p.x)},${y(p.total)}`;
    const a = todos[i - 1], meio = (x(a.x) + x(p.x)) / 2;
    return `C${meio},${y(a.total)} ${meio},${y(p.total)} ${x(p.x)},${y(p.total)}`;
  }).join('');
  const caminhoRitmo = temRitmo ? todos.map((p, i) => (i ? 'L' : 'M') + x(p.x) + ',' + y(p.esperado)).join('') : '';
  const fim = pontos[pontos.length - 1] || { x: 0, total: 0 };
  const clicavel = granularidade === 'dia' && typeof onDia === 'function';
  const doPonto = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round((((e.clientX - r.left) * W) / r.width - L) / ((W - L - 12) / n));
    return pontos[Math.max(1, Math.min(n, i)) - 1];
  };
  const mover = (e) => {
    const p = doPonto(e);
    if (!p) return;
    const idx = pontos.indexOf(p);
    const antes = idx > 0 ? pontos[idx - 1].total : 0;
    setSobre(p);
    setDica({ x: e.clientX, y: e.clientY, linhas: [p.rotulo, 'No período: ' + window.VpValores.fmt(p.total - antes), 'Acumulado: ' + window.VpValores.fmt(p.total)]
      .concat(temRitmo ? ['Ritmo da meta: ' + window.VpValores.fmt(p.esperado)] : [], clicavel ? ['Clique para ver só este dia'] : []) });
  };
  const selecionado = diaSel ? pontos.find((p) => p.diario && p.iso === diaSel) : null;
  const marcado = sobre || selecionado;
  /* Com muitos pontos (range longo), só rotula uma amostra no eixo X pra não empilhar texto. */
  const passo = Math.max(1, Math.ceil(n / 10));
  const fonte = granularidade === 'semana' ? 10 : 11;
  return (
    <React.Fragment>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Vendido acumulado no período" style={{ cursor: clicavel ? 'crosshair' : 'default' }}
        onMouseMove={mover} onMouseLeave={() => { setSobre(null); setDica(null); }}
        onClick={clicavel ? (e) => { const p = doPonto(e); if (p) onDia(p.iso); } : undefined}>
        <defs><linearGradient id="cm-grad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={CM_AMARELO} stopOpacity=".55"/><stop offset="1" stopColor={CM_AMARELO} stopOpacity="0"/></linearGradient></defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - 12} y1={y(topo * f)} y2={y(topo * f)} stroke="var(--border)"/>
            <text x="0" y={y(topo * f) + 4} fontSize="11" fill="var(--fg3)">{window.VpValores.eu() ? Math.round((topo * f) / 1000).toLocaleString('pt-BR') + ' mil' : '••'}</text>
          </g>
        ))}
        <path key={'a' + caminho} className="cm-area" d={`${caminho}L${x(fim.x)},${y(0)}L${x(0)},${y(0)}Z`} fill="url(#cm-grad)"/>
        {temRitmo ? <path key={'r' + caminhoRitmo} d={caminhoRitmo} fill="none" stroke="var(--fg1)" strokeWidth="1.5" strokeDasharray="6 5"/> : null}
        <path key={'l' + caminho} className="cm-traco" pathLength="1" d={caminho} fill="none" stroke={CM_AMARELO} strokeWidth="3.5"/>
        {marcado ? (
          <g>
            <line x1={x(marcado.x)} x2={x(marcado.x)} y1={14} y2={y(0)} stroke="var(--fg2)" strokeDasharray="3 3"/>
            <circle cx={x(marcado.x)} cy={y(marcado.total)} r="7" fill={CM_AMARELO} stroke="var(--fg1)" strokeWidth="2.5"/>
          </g>
        ) : <circle cx={x(fim.x)} cy={y(fim.total)} r="5" fill="var(--fg1)"/>}
        {pontos.filter((p, i) => i % passo === 0 || i === n - 1).map((p) => (
          <text key={p.x} x={x(p.x) - p.rotulo.length * 2.6} y={H - 6} fontSize={fonte} fill="var(--fg3)">{p.rotulo}</text>
        ))}
      </svg>
      <div style={{ fontSize: 12, color: 'var(--fg2)' }}>Amarelo: vendido acumulado{temRitmo ? ' · tracejado: ritmo da meta (dias úteis)' : ''}</div>
      <CMDica dica={dica}/>
    </React.Fragment>
  );
}

/* `dicaLinhas`: transparência das famílias reais do Omie que compõem o grupo (issue #1539) — não muda o
   cálculo do arco/percentual, só mostra ao passar o mouse o que entrou ali. A dica vai por `createPortal`
   pra `document.body`: `.cm-rosca:hover` aplica `transform` (styles/crm-metas.css), e `position: fixed`
   dentro de um ancestral com `transform` passa a valer relativo a ELE, não à tela — a dica apareceria
   grudada no botão em vez de seguir o mouse. */
function CMRosca({ nome, real, meta, parte, ativo, onClick, dicaLinhas }) {
  const c = 2 * Math.PI * 42;
  /* Sem meta, o arco mostra a participação da família no vendido. */
  const p = meta > 0 ? Math.round((real / meta) * 100) : Math.round(parte * 100);
  const [arco, setArco] = React.useState(0);
  const [dica, setDica] = React.useState(null);
  React.useEffect(() => { const id = setTimeout(() => setArco(Math.min(p, 100)), 60); return () => clearTimeout(id); }, [p]);
  return (
    <button type="button" className={'cm-rosca' + (ativo ? ' is-on' : '')} onClick={onClick} aria-pressed={ativo}
      onMouseMove={dicaLinhas ? (e) => setDica({ x: e.clientX, y: e.clientY, linhas: dicaLinhas }) : undefined}
      onMouseLeave={dicaLinhas ? () => setDica(null) : undefined}>
      <svg width="112" height="112" aria-hidden="true">
        <circle cx="56" cy="56" r="42" fill="none" stroke="var(--border)" strokeWidth="12"/>
        <circle className="cm-arco" cx="56" cy="56" r="42" fill="none" stroke={meta > 0 ? CM_AMARELO : '#b8962a'} strokeWidth="12" strokeDasharray={`${(c * arco) / 100} ${c}`} transform="rotate(-90 56 56)"/>
        <text x="56" y="62" textAnchor="middle" fontSize="20" fontWeight="800" fill="var(--fg1)">{p}%</text>
      </svg>
      <b>{nome}</b>
      <span style={{ color: 'var(--fg3)', fontSize: 12, textAlign: 'center' }}>{window.VpValores.fmt(real)}{meta > 0 ? ' de ' + window.VpValores.fmt(meta) : ' · do total'}</span>
      {dicaLinhas ? ReactDOM.createPortal(<CMDica dica={dica}/>, document.body) : null}
    </button>
  );
}

function CMLinhas({ itens, max, onClick, ativo }) {
  const [cresce, setCresce] = React.useState(false);
  React.useEffect(() => { const id = setTimeout(() => setCresce(true), 60); return () => clearTimeout(id); }, []);
  const [dica, setDica] = React.useState(null);
  if (!itens.length) return <div style={{ color: 'var(--fg3)', fontSize: 13, padding: '12px 0' }}>Nenhuma venda no período.</div>;
  return (
    <React.Fragment>
      {itens.map((r, i) => (
        <div key={r.id} className={'cm-linha' + (onClick ? ' cm-linha--clica' : '') + (ativo !== undefined && String(ativo) === String(r.id) ? ' is-on' : '')}
          onClick={onClick ? () => onClick(r) : undefined} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}
          onKeyDown={onClick ? (e) => { if (e.key === 'Enter') onClick(r); } : undefined}
          onMouseMove={r.dica ? (e) => setDica({ x: e.clientX, y: e.clientY, linhas: r.dica() }) : undefined} onMouseLeave={() => setDica(null)}>
          <b style={{ width: 28, fontSize: 13 }}>{(r.pos || i + 1) + 'º'}</b>
          {r.foto}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row sb" style={{ fontSize: 13, gap: 8 }}><span>{r.nome}</span><b style={{ whiteSpace: 'nowrap' }}>{window.VpValores.fmt(r.valor)}</b></div>
            <div className="cm-barra"><div style={{ width: cresce && max > 0 ? `${Math.max(0, (r.valor / max) * 100)}%` : 0 }}/></div>
            <small style={{ color: 'var(--fg3)' }}>{r.sub}</small>
          </div>
        </div>
      ))}
      <CMDica dica={dica}/>
    </React.Fragment>
  );
}

function CMPodio({ itens, ativo, onClick }) {
  const ordem = [1, 0, 2].filter((i) => itens[i]);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, margin: '18px 0 10px' }}>
      {ordem.map((i) => {
        const v = itens[i];
        const sel = String(ativo) === String(v.id);
        return (
          <div key={v.id} onClick={() => onClick(v)} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 12, textAlign: 'center', cursor: 'pointer', opacity: ativo && !sel ? 0.45 : 1, transition: 'opacity .3s' }}>
            {v.foto}
            <b>{v.nome}</b>
            <span>{window.VpValores.fmt(v.valor)}</span>
            <small style={{ color: 'var(--fg3)' }}>{v.sub}</small>
            <div className="cm-degrau" style={{ height: [72, 52, 38][i], background: i === 0 ? CM_AMARELO : '#111', color: i === 0 ? '#000' : CM_AMARELO, animationDelay: [0.3, 0.15, 0][i] + 's' }}>{i + 1}º</div>
          </div>
        );
      })}
    </div>
  );
}

/* Todos os produtos vendidos num estado, do maior para o menor valor. */
function CMProdutosUF({ uf, vendas, itens, cli, periodoRotulo, onClose, onFiltrar }) {
  const C = window.CrmMetasCalc;
  const venda = new Map(vendas.map((v) => [Number(v.codigo_pedido), v]));
  const doEstado = itens.filter((i) => venda.has(Number(i.codigo_pedido)));
  const lista = C.ranking(doEstado, (i) => i.codigo, (i) => i.quantidade);
  const linhas = lista.map((r) => ({
    id: r.chave, nome: r.ref.descricao || r.chave, valor: r.valor, sub: r.chave + ' · ' + r.extra.toLocaleString('pt-BR') + ' un.',
    dica: () => {
      const das = doEstado.filter((i) => i.codigo === r.chave).map((i) => venda.get(Number(i.codigo_pedido)));
      const nomes = [...new Set(das.map((v) => cli.get(Number(v.codigo_cliente))?.nome).filter(Boolean))];
      return [r.chave, r.ref.descricao, window.VpValores.fmt(r.valor, { decimals: 2 }) + ' · ' + r.extra.toLocaleString('pt-BR') + ' un.',
        'Preço médio ' + window.VpValores.fmt(r.extra ? r.valor / r.extra : 0, { decimals: 2 }),
        C.compras(das) + ' venda(s) para: ' + nomes.slice(0, 4).join(', ') + (nomes.length > 4 ? ' e mais ' + (nomes.length - 4) : '')];
    },
  }));
  return (
    <Modal title={'Produtos vendidos em ' + uf + ' ' + (periodoRotulo || 'no mês')} width={720} onClose={onClose}
      footer={<Button variant="primary" onClick={onFiltrar}>Ver a tela inteira só de {uf}</Button>}>
      <div style={{ fontSize: 13, color: 'var(--fg2)', marginBottom: 8 }}>{lista.length} produto(s) · {window.VpValores.fmt(C.soma(vendas))} · {C.compras(vendas)} venda(s)</div>
      <CMLinhas itens={linhas} max={lista[0]?.valor || 0}/>
    </Modal>
  );
}

function CMMapa({ porUF, itens, cli, sel, onFiltrar, periodoDo, periodoRotulo }) {
  const geo = window.BRASIL_UF;
  const C = window.CrmMetasCalc;
  const [dica, setDica] = React.useState(null);
  const [aberto, setAberto] = React.useState(null);
  const max = porUF.length ? porUF[0].valor : 0;
  const total = C.soma(porUF, (r) => r.valor);
  const estado = Object.fromEntries(porUF.map((r) => [r.chave, r]));
  const mostrar = (e, uf) => {
    const r = estado[uf];
    setDica({ x: e.clientX, y: e.clientY, linhas: r ? [
      uf,
      window.VpValores.fmt(r.valor) + ' (' + Math.round((r.valor / total) * 100) + '% ' + (periodoDo || 'do mês') + ')',
      C.compras(r.vendas) + ' venda(s) · ' + new Set(r.vendas.map((v) => v.codigo_cliente)).size + ' cliente(s)',
      'Clique para ver os produtos',
    ] : [uf, 'Sem venda ' + (periodoRotulo || 'no mês')] });
  };
  const abrir = (uf) => { if (estado[uf]) { setDica(null); setAberto(uf); } };
  return (
    <div style={{ display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg viewBox={`0 0 ${geo.largura} ${geo.altura}`} style={{ width: '100%', maxWidth: 440, overflow: 'visible' }} aria-label="Vendas por estado">
        {Object.entries(geo.paths).map(([uf, d]) => (
          <path key={uf} d={d} data-uf={uf} stroke={sel === uf ? 'var(--fg1)' : '#777'} strokeWidth={sel === uf ? 2.5 : 0.6}
            className={'cm-uf' + (estado[uf] ? ' cm-uf--clica' : '')}
            fill={estado[uf]?.valor > 0 ? CM_AMARELO : 'var(--border)'} fillOpacity={estado[uf]?.valor > 0 ? (sel && sel !== uf ? 0.2 : 0.25 + 0.75 * Math.sqrt(estado[uf].valor / max)) : 1}
            tabIndex={estado[uf] ? 0 : undefined} role={estado[uf] ? 'button' : undefined} aria-label={estado[uf] ? uf + ': ' + window.VpValores.fmt(estado[uf].valor) : undefined}
            onMouseMove={(e) => mostrar(e, uf)} onMouseLeave={() => setDica(null)} onClick={() => abrir(uf)}
            onKeyDown={(e) => { if (e.key === 'Enter') abrir(uf); }}/>
        ))}
      </svg>
      <div style={{ flex: 1, minWidth: 240 }}>
        <div style={{ fontSize: 12, color: 'var(--fg3)' }}>Clique num estado, no mapa ou na lista, para ver os produtos vendidos.</div>
        <CMLinhas max={max} ativo={sel} onClick={(r) => abrir(r.id)}
          itens={porUF.slice(0, 8).map((r) => ({ id: r.chave, nome: r.chave, valor: r.valor, sub: C.compras(r.vendas) + ' compra(s)' }))}/>
      </div>
      <CMDica dica={dica}/>
      {aberto && estado[aberto] ? <CMProdutosUF uf={aberto} vendas={estado[aberto].vendas} itens={itens} cli={cli} periodoRotulo={periodoRotulo} onClose={() => setAberto(null)}
        onFiltrar={() => { onFiltrar(aberto); setAberto(null); }}/> : null}
    </div>
  );
}

Object.assign(window, { CMConta, CMOndas, CMRosto, CMDica, CMCurva, CMRosca, CMLinhas, CMPodio, CMProdutosUF, CMMapa });
