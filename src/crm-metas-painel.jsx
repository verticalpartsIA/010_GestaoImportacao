/* CRM › Metas (/crm/crm-automacao) — só para a gestão. docs/modulos/02_crm.md, seção 2.7.
   Regras puras em crm-metas-painel-calc.js (e crm-metas-calc.js para família e venda válida);
   leitura e gravação em crm-metas-painel-store.js. Abas pela URL: /executivo (padrão), /vendedores, /cadastro;
   ano e mês em ?ano=&mes=; vendedor aberto em ?vendedor=. */
const MP_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MP_IND = [
  { k: 'margem_pecas', nome: 'Margem bruta de peças', un: '%', principal: true },
  { k: 'devolucoes', nome: 'Devoluções reais', un: '%', menor: true, principal: true },
  { k: 'inadimplencia', nome: 'Inadimplência de terceiros', un: '%', menor: true, principal: true },
  { k: 'margem_contribuicao', nome: 'Margem de contribuição', un: '%' },
  { k: 'lucro_liquido', nome: 'Lucro líquido', un: 'R$' },
  { k: 'despesas_fixas', nome: 'Despesas fixas', un: 'R$', menor: true },
  { k: 'refaturamentos', nome: 'Refaturamentos', un: 'R$', menor: true },
  { k: 'clientes_novos', nome: 'Clientes novos', un: 'n' },
];
/* Pergunta 6 (2.7.10), resposta adotada até o Gelson decidir: clientes novos calculados a partir de 2026. */
const MP_CLIENTES_NOVOS_DESDE = '2026-01';
const mpHoje = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const mpPct = (x, casas = 1) => (x == null || !Number.isFinite(x) ? '—' : (x * 100).toFixed(casas).replace('.', ',') + '%');
/* window.VpValores.fmt() já borra sozinho quem não está em window.VpValores.PODEM (decisão do Gelson,
   28/12/2026) — só os indicadores em R$ (un === 'R$') passam por aqui; % e contagem seguem visíveis. */
const mpVal = (v, un) => (v == null ? 'não apurado' : un === '%' ? String(Number(v).toFixed(1)).replace('.', ',') + '%' : un === 'n' ? String(Math.round(v)) : window.VpValores.fmt(v));
const mpData = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '');
const mpChave = (ano, mes, tipo, chave) => ano + '|' + mes + '|' + tipo + '|' + (chave || '');

function MPSelo({ sit, pulsa }) {
  if (!sit) return null;
  return <span className={'mp-selo mp-f-' + sit.k + (pulsa && sit.k === 'exc' ? ' mp-selo--pulsa' : '')}>{sit.nome}</span>;
}

function MPLegenda() {
  const P = window.CrmMetasPainelCalc;
  return (
    <div className="mp-legenda" aria-label="Escala de cores">
      <span>Escala (realizado ÷ esperado):</span>
      {P.FAIXAS.map((f) => <span key={f.k} className={'mp-selo mp-f-' + f.k} title={f.texto}>{f.nome} · {f.texto}</span>)}
    </div>
  );
}

/* Gaveta "de onde vem este número": a lista que o compõe e a fórmula. */
function MPGaveta({ g, onClose }) {
  React.useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);
  if (!g) return null;
  return (
    <React.Fragment>
      <div className="mp-fundo" onClick={onClose}/>
      <aside className="mp-gaveta" role="dialog" aria-label={g.titulo}>
        <div className="mp-gaveta__cab">
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--fg2)' }}>De onde vem este número</div>
            <h3 style={{ margin: '4px 0 0' }}>{g.titulo}</h3>
          </div>
          <Button size="sm" onClick={onClose}>Fechar</Button>
        </div>
        <div className="mp-gaveta__corpo">
          {g.formula ? <div className="mp-formula">{g.formula.map((l, i) => <div key={i}>{l}</div>)}</div> : null}
          {g.aviso ? <p style={{ color: 'var(--fg2)' }}>{g.aviso}</p> : null}
          {g.linhas && g.linhas.length ? (
            <table className="mp-tabela">
              <thead><tr>{g.colunas.map((c, i) => <th key={i} className={i === g.colunas.length - 1 ? 'num' : ''}>{c}</th>)}</tr></thead>
              <tbody>{g.linhas.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} className={j === l.length - 1 ? 'num' : ''}>{c}</td>)}</tr>)}</tbody>
            </table>
          ) : g.linhas ? <p style={{ color: 'var(--fg2)' }}>Nenhum registro no período.</p> : null}
        </div>
      </aside>
    </React.Fragment>
  );
}

function MPCartao({ rotulo, valor, un, alvo, sit, pct, fonte, onClick, sub }) {
  const k = sit ? sit.k : 'n';
  return (
    <button type="button" className={'mp-card mp-f-' + k} onClick={onClick}>
      <div className="mp-card__rot">{rotulo}</div>
      <div className="mp-card__num">{mpVal(valor, un)}</div>
      <div className="mp-card__sub">Alvo: <b>{alvo == null ? 'sem alvo' : mpVal(alvo, un)}</b>{pct != null ? ' · ' + mpPct(pct, 0) + ' atingido' : ''}</div>
      {pct != null ? <div className="mp-prog"><div style={{ width: Math.min(100, Math.max(0, pct * 100)) + '%' }}/></div> : <div style={{ height: 8 }}/>}
      <MPSelo sit={sit} pulsa/>
      {sub ? <div className="mp-card__sub" style={{ marginTop: 6 }}>{sub}</div> : null}
      <div className="mp-card__fonte">{fonte}</div>
    </button>
  );
}

/* Gráfico do ano: meta (contorno) × realizado (barra na cor da faixa), acumulado contra a meta acumulada
   e projeção até dezembro (tracejada). Passar o mouse esmaece os outros meses; clicar escolhe o mês. */
function MPGraficoAno({ meses, mesSel, onMes, projecao, onDica }) {
  const [foco, setFoco] = React.useState(null);
  const W = 720, H = 260, M = { l: 54, r: 14, t: 14, b: 28 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  let acR = 0, acM = 0;
  const pts = meses.map((m) => { acR += m.real || 0; acM += m.meta || 0; return { ...m, acR, acM }; });
  const maxBar = Math.max(1, ...meses.map((m) => Math.max(m.real || 0, m.meta || 0)));
  const maxAc = Math.max(1, acM, acR, projecao || 0);
  const bw = iw / 12;
  const y = (v) => M.t + ih - (v / maxBar) * ih;
  const ya = (v) => M.t + ih - (v / maxAc) * ih;
  const ult = pts.filter((p) => p.passou).length;
  const linha = (campo, ate) => pts.slice(0, ate).map((p, i) => (i ? 'L' : 'M') + (M.l + bw * i + bw / 2).toFixed(1) + ' ' + ya(p[campo]).toFixed(1)).join(' ');
  return (
    <div className={'mp-grafico' + (foco != null ? ' is-foco' : '')} onMouseLeave={() => { setFoco(null); onDica(null); }}>
      <svg viewBox={'0 0 ' + W + ' ' + H} role="img" aria-label="Meta e realizado por mês">
        {[0, 0.5, 1].map((f) => <line key={f} x1={M.l} x2={W - M.r} y1={M.t + ih * (1 - f)} y2={M.t + ih * (1 - f)} stroke="var(--border)"/>)}
        {[0.5, 1].map((f) => <text key={f} x={M.l - 6} y={M.t + ih * (1 - f) + 4} fontSize="10" textAnchor="end" fill="var(--fg2)">{window.VpValores.eu() ? fmtBRL(maxBar * f).replace(/,\d+$/, '') : '••'}</text>)}
        {pts.map((p, i) => {
          const x = M.l + bw * i;
          const k = p.sit ? p.sit.k : 'n';
          return (
            <g key={i} className={'mp-col mp-f-' + k + (foco === i || mesSel === i + 1 ? ' is-on' : '')}
              onMouseEnter={(e) => { setFoco(i); onDica({ x: e.clientX, y: e.clientY, linhas: [MP_MESES[i] + ' · ' + (p.sit ? p.sit.nome : 'sem meta'), 'Meta: ' + (p.meta ? window.VpValores.fmt(p.meta) : 'sem meta'), 'Realizado: ' + window.VpValores.fmt(p.real || 0), p.meta ? 'Atingido: ' + mpPct((p.real || 0) / p.meta, 0) : ''].filter(Boolean) }); }}
              onMouseMove={(e) => onDica((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d))}
              onClick={() => onMes(i + 1)}>
              <rect x={x + 2} y={M.t} width={bw - 4} height={ih} fill="transparent"/>
              {p.meta ? <rect x={x + bw * 0.18} y={y(p.meta)} width={bw * 0.64} height={M.t + ih - y(p.meta)} fill="none" stroke="#9E9E9E" strokeDasharray="3 2"/> : null}
              <rect className="mp-real" style={{ animationDelay: i * 40 + 'ms' }} x={x + bw * 0.28} y={y(p.real || 0)} width={bw * 0.44} height={Math.max(0, M.t + ih - y(p.real || 0))}/>
              <text x={x + bw / 2} y={H - 10} fontSize="11" textAnchor="middle" fill={mesSel === i + 1 ? 'var(--fg)' : 'var(--fg2)'} fontWeight={mesSel === i + 1 ? 700 : 400}>{MP_MESES[i]}</text>
            </g>
          );
        })}
        <path d={linha('acM', 12)} fill="none" stroke="#9E9E9E" strokeWidth="1.5"/>
        {ult ? <path className="mp-traco" pathLength="1" d={linha('acR', ult)} fill="none" stroke="#111" strokeWidth="2.2"/> : null}
        {ult && projecao ? <path d={'M' + (M.l + bw * (ult - 1) + bw / 2) + ' ' + ya(pts[ult - 1].acR) + ' L' + (M.l + bw * 11 + bw / 2) + ' ' + ya(projecao)} fill="none" stroke="#111" strokeDasharray="5 4" strokeWidth="1.5"/> : null}
      </svg>
      <div className="mp-legenda" style={{ marginTop: 4 }}>
        <span>Barra colorida = realizado · contorno tracejado = meta · linha preta = acumulado · linha cinza = meta acumulada · tracejado preto = projeção até dezembro (ritmo, não funil)</span>
      </div>
    </div>
  );
}

/* Ritmo do mês: uma barra por dia útil contra o alvo diário; dias que não chegaram ficam tracejados. */
function MPRitmoDias({ dias, alvoDia, onDica }) {
  const P = window.CrmMetasPainelCalc;
  if (!dias.length) return null;
  const W = 720, H = 150, M = { l: 8, r: 8, t: 10, b: 20 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const max = Math.max(1, alvoDia || 0, ...dias.map((d) => d.valor)) * 1.1;
  const bw = iw / dias.length;
  const y = (v) => M.t + ih - (v / max) * ih;
  return (
    <div className="mp-grafico" onMouseLeave={() => onDica(null)}>
      <svg viewBox={'0 0 ' + W + ' ' + H} role="img" aria-label="Vendido por dia útil contra o alvo diário">
        {dias.map((d, i) => {
          const f = d.futuro ? null : alvoDia ? P.faixa(d.valor / alvoDia) : null;
          const x = M.l + bw * i;
          return (
            <g key={d.dia} className={'mp-col mp-f-' + (f ? f.k : 'n')}
              onMouseEnter={(e) => onDica({ x: e.clientX, y: e.clientY, linhas: [mpData(d.dia), d.futuro ? 'Ainda não chegou' : 'Vendido: ' + window.VpValores.fmt(d.valor), alvoDia ? 'Alvo do dia: ' + window.VpValores.fmt(alvoDia) : 'Sem alvo'] })}>
              {d.futuro
                ? <rect x={x + 2} y={y(alvoDia || 0)} width={Math.max(1, bw - 4)} height={M.t + ih - y(alvoDia || 0)} fill="none" stroke="#BDBDBD" strokeDasharray="3 2"/>
                : <rect className="mp-real" style={{ animationDelay: i * 25 + 'ms' }} x={x + 2} y={y(d.valor)} width={Math.max(1, bw - 4)} height={Math.max(0, M.t + ih - y(d.valor))}/>}
              <text x={x + bw / 2} y={H - 6} fontSize="9" textAnchor="middle" fill="var(--fg2)">{d.dia.slice(8, 10)}</text>
            </g>
          );
        })}
        {alvoDia ? <line x1={M.l} x2={W - M.r} y1={y(alvoDia)} y2={y(alvoDia)} stroke="#111" strokeDasharray="6 4"/> : null}
      </svg>
    </div>
  );
}

function MPLinhaBarra({ rotulo, real, meta, sit, onClick, extra }) {
  const pct = meta > 0 ? real / meta : null;
  return (
    <div className={'mp-linha mp-f-' + (sit ? sit.k : 'n')} onClick={onClick} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}>
      <div style={{ fontWeight: 600 }}>{rotulo}</div>
      <div>
        <div className="mp-prog"><div style={{ width: Math.min(100, (pct == null ? 0 : pct) * 100) + '%' }}/></div>
        <div style={{ fontSize: 11, color: 'var(--fg2)' }}>{window.VpValores.fmt(real)}{meta > 0 ? ' de ' + window.VpValores.fmt(meta) : ' · sem meta'}{extra ? ' · ' + extra : ''}</div>
      </div>
      <div style={{ textAlign: 'right' }}>{meta > 0 ? <MPSelo sit={sit}/> : <span style={{ fontSize: 11, color: 'var(--fg3)' }}>—</span>}</div>
    </div>
  );
}

/* Modal do motivo (obrigatório) antes de gravar. */
function MPMotivo({ titulo, resumo, onClose, onConfirmar }) {
  const [motivo, setMotivo] = React.useState('');
  const [gravando, setGravando] = React.useState(false);
  const ok = motivo.trim().length >= 5;
  return (
    <Modal title={titulo} onClose={onClose} width={520} footer={
      <React.Fragment>
        <Button onClick={onClose} disabled={gravando}>Cancelar</Button>
        <Button variant="primary" disabled={!ok || gravando} onClick={async () => { setGravando(true); try { await onConfirmar(motivo.trim()); } finally { setGravando(false); } }}>{gravando ? 'Gravando…' : 'Gravar'}</Button>
      </React.Fragment>
    }>
      {resumo}
      <label style={{ display: 'block', marginTop: 12, fontSize: 13 }}>Motivo da alteração (obrigatório)
        <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} style={{ width: '100%', marginTop: 6, font: 'inherit' }} placeholder="Ex.: revisão do planejamento do trimestre"/>
      </label>
    </Modal>
  );
}

function CRMMetasPainelPage() {
  const C = window.CrmMetasCalc;
  const P = window.CrmMetasPainelCalc;
  const hoje = mpHoje();
  const anoHoje = Number(hoje.slice(0, 4)), mesHoje = Number(hoje.slice(5, 7));
  const [aba, setAba] = window.useRouteTab('crm-automacao', 'executivo', ['executivo', 'vendedores', 'cadastro']);
  const [anoQ, setAnoQ] = window.useQueryParam('ano', String(anoHoje));
  const [mesQ, setMesQ] = window.useQueryParam('mes', String(mesHoje));
  const [vendQ, setVendQ] = window.useQueryParam('vendedor', '');
  const ano = Number(anoQ) || anoHoje;
  const mes = Math.min(12, Math.max(1, Number(mesQ) || mesHoje));
  const [estado, setEstado] = React.useState({ carregando: true });
  const [itens, setItens] = React.useState(null);
  const [gaveta, setGaveta] = React.useState(null);
  const [dica, setDica] = React.useState(null);
  const [abertos, setAbertos] = React.useState({});
  const [tentativa, setTentativa] = React.useState(0);
  const [janela, setJanela] = window.useQueryParam('propostas', P.JANELA_PADRAO);

  React.useEffect(() => {
    let vivo = true;
    setEstado({ carregando: true });
    (async () => {
      try {
        const modo = await window.CrmMetasStore.acesso();
        if (modo !== 'gestao') { if (vivo) setEstado({ semAcesso: true }); return; }
        const dados = await window.CrmMetasPainelStore.carregarAno(ano);
        if (vivo) setEstado({ dados });
      } catch (e) { if (vivo) setEstado({ erro: e.message }); }
    })();
    return () => { vivo = false; };
  }, [ano, tentativa]);

  const dados = estado.dados;
  const vendasMes = React.useMemo(() => {
    if (!dados) return [];
    const ini = P.inicioMes(ano, mes), fim = P.fimMes(ano, mes);
    return dados.vendas.filter((v) => v.data_venda >= ini && v.data_venda <= fim);
  }, [dados, ano, mes]);
  React.useEffect(() => {
    let vivo = true;
    if (!dados) return undefined;
    setItens(null);
    const ids = vendasMes.filter(P.valida).map((v) => v.codigo_pedido);
    window.CrmMetasPainelStore.carregarItens(ids)
      .then((l) => { if (vivo) setItens(l); })
      .catch((e) => { console.warn('[crm-metas-painel] itens:', e.message); if (vivo) setItens([]); });
    return () => { vivo = false; };
  }, [vendasMes]);

  const cabeca = (
    <div className="page-head">
      <div className="page-head__l">
        <div className="page-head__eyebrow"><span className="vp-rule"/>CRM · Metas</div>
        <h1 className="page-head__title">Metas</h1>
        <p className="page-head__sub">{dados && dados.atualizadoEm ? 'Dados de vendas lidos do Omie em ' + new Date(dados.atualizadoEm).toLocaleString('pt-BR') + ' · clique em qualquer número para ver de onde ele vem' : 'Meta da empresa, das famílias e dos vendedores, com o ritmo do mês.'}</p>
      </div>
    </div>
  );
  if (estado.carregando) return <div className="page">{cabeca}<Card><div style={{ padding: 24, color: 'var(--fg2)' }}>Carregando…</div></Card></div>;
  if (estado.semAcesso) return <div className="page">{cabeca}<Card><div style={{ padding: 24, color: 'var(--fg2)' }} data-testid="mp-restrito">A tela Metas é restrita à gestão. A sua meta continua aparecendo em CRM › Vendas.</div></Card></div>;
  if (estado.erro) return (
    <div className="page">{cabeca}<Card><div style={{ padding: 24 }}>
      <p style={{ color: 'var(--vp-danger, #B71C1C)' }}>Não foi possível carregar as metas: {estado.erro}</p>
      <Button onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</Button>
    </div></Card></div>
  );

  const { vendas, metas, vendedores, revisoes, fechamento, indicadores, rampa } = dados;
  /* Propostas abertas: só as do prazo escolhido entram na cobertura; as mais antigas aparecem contadas na origem do número. */
  const abertas = dados.propostas ? P.propostasNaJanela(dados.propostas, hoje, janela) : null;
  const propostas = abertas ? abertas.dentro : null;
  const metaDe = (a, m, tipo, chave) => {
    const r = metas.find((x) => x.ano === a && x.mes === m && x.tipo === tipo && x.chave === (chave || ''));
    return r ? Number(r.valor) || 0 : 0;
  };
  const vend = new Map(vendedores.map((v) => [String(v.codigo), v]));
  const nomeVend = (cod) => (cod === 'sem' ? 'Sem vendedor' : (vend.get(String(cod)) || {}).nome || 'Vendedor ' + cod);

  const realAno = P.porMes(vendas, ano);
  const fracMes = (m) => P.fracaoMes(ano, m, hoje);
  const sitMes = (m) => P.situacao({ realizado: realAno[m - 1], alvo: metaDe(ano, m, 'total', ''), fracEsperada: fracMes(m).frac });
  const meses = realAno.map((real, i) => ({ real, meta: metaDe(ano, i + 1, 'total', ''), sit: sitMes(i + 1), passou: fracMes(i + 1).passados > 0 }));
  const fr = fracMes(mes);
  const realMes = realAno[mes - 1];
  const metaMes = metaDe(ano, mes, 'total', '');
  const sitVendas = sitMes(mes);
  const projAno = P.projecaoAno(realAno.reduce((s, x) => s + x, 0), ano, hoje);
  const desafioMes = C.desafioDe(realMes, metaDe(ano, mes, 'desafio', ''), metaMes);
  const metaAno = meses.reduce((s, m) => s + m.meta, 0);
  const brl2 = (v) => window.VpValores.fmt(v, { decimals: 2 });
  const permutaMes = C.textoPermuta(vendasMes.filter(P.valida), brl2);
  const permutaAno = C.textoPermuta(vendas.filter((v) => P.valida(v) && v.data_venda.slice(0, 4) === String(ano)), brl2);
  /* Venda a empresa do grupo não conta para a meta: a tela diz quanto ficou de fora. */
  const grupoMes = C.soma(vendasMes.filter((v) => C.valida(v) && v.grupo));
  const totalProposta = C.totalPorProposta(vendas);
  const agreg = P.agregar(vendasMes, itens || [], (i) => i.grupo);
  const fechado = (m) => !!(fechamento || []).find((f) => f.mes === m);
  const indDe = (m, k) => (indicadores || []).find((x) => x.mes === m && x.indicador === k) || null;
  const abertasTotal = (propostas || []).reduce((s, o) => s + (Number(o.valor_total) || 0), 0);
  const ritmo = P.ritmoMes(metaMes, realMes, fr);
  const cob = propostas ? P.cobertura(abertasTotal, metaMes, realMes) : null;
  const nomeMes = MP_MESES[mes - 1] + '/' + ano;
  const listaVendas = (lista) => lista.filter(P.valida).sort((a, b) => (a.data_venda < b.data_venda ? -1 : 1))
    .map((v) => [mpData(v.data_venda), (v.numero_pedido || v.codigo_pedido) + (C.seloPagamento(v, totalProposta.get(v.numero_pedido)) ? ' · ' + C.seloPagamento(v, totalProposta.get(v.numero_pedido)) : ''), nomeVend(v.vendedor_codigo == null ? 'sem' : v.vendedor_codigo), window.VpValores.fmt(Number(v.valor_total) || 0)]);

  const abrirVendasMes = () => setGaveta({
    titulo: 'Vendas de ' + nomeMes,
    formula: ['Realizado = soma das vendas válidas do mês = ' + window.VpValores.fmt(realMes),
      permutaMes ? 'Neste total: ' + permutaMes + '.' : '',
      grupoMes ? 'Fora da meta: ' + brl2(grupoMes) + ' vendidos a empresas do grupo.' : '',
      'Alvo = meta da empresa no mês = ' + (metaMes ? window.VpValores.fmt(metaMes) : 'sem meta'),
      metaMes ? '% atingido = Realizado ÷ Alvo = ' + mpPct(realMes / metaMes) : '',
      fr.emAndamento && metaMes ? 'Esperado até hoje = Alvo × ' + fr.passados + ' ÷ ' + fr.du + ' dias úteis = ' + window.VpValores.fmt(metaMes * fr.frac) : '',
      'Venda válida: fora das etapas de proposta (00 e 10), não cancelada, não devolvida, não pendente, fora das empresas do grupo e contada uma vez só (o pedido que apenas entrega uma venda não soma).'].filter(Boolean),
    colunas: ['Data', 'Pedido', 'Vendedor', 'Valor'], linhas: listaVendas(vendasMes),
  });
  const abrirIndicador = (ind, m) => {
    const r = indicadores ? indDe(m, ind.k) : null;
    setGaveta({
      titulo: ind.nome + ' · ' + MP_MESES[m - 1] + '/' + ano,
      formula: [ind.menor ? '% atingido = Alvo ÷ Realizado (menor é melhor)' : '% atingido = Realizado ÷ Alvo',
        'Lançamento manual, com fonte e data do dado (o hub ainda não apura este número sozinho).'],
      aviso: indicadores == null ? 'O lançamento manual ainda não está ligado: falta aplicar a atualização do banco desta tela.'
        : !r ? 'Sem lançamento neste mês: "não apurado".' : null,
      colunas: ['Campo', 'Valor'],
      linhas: r ? [['Alvo', mpVal(r.alvo, ind.un)], ['Realizado', mpVal(r.realizado, ind.un)], ['Fonte', r.fonte || '—'], ['Data do dado', mpData(r.data_dado) || '—'], ['Lançado por', r.atualizado_por || '—']] : null,
    });
  };
  const alfab = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
  const ativos = vendedores.filter((v) => vendas.some((x) => String(x.vendedor_codigo) === String(v.codigo) && x.data_venda >= (ano - 1) + '-01-01')
    || metas.some((m) => m.tipo === 'vendedor' && m.chave === String(v.codigo))).sort(alfab);
  /* Vendedor novo, sem venda nem meta: também precisa poder receber a primeira meta e a rampa (issue #1539). */
  const codsAtivos = new Set(ativos.map((v) => v.codigo));
  const outros = vendedores.filter((v) => !codsAtivos.has(v.codigo)).sort(alfab);

  const barraTopo = (
    <div className="mp-barra-topo">
      <div className="seg" style={{ display: 'inline-flex' }}>
        {[['executivo', 'Executivo'], ['vendedores', 'Vendedores'], ['cadastro', 'Cadastro']].map(([k, n]) => (
          <button key={k} className={aba === k ? 'is-active' : ''} onClick={() => setAba(k)}>{n}</button>
        ))}
      </div>
      <label style={{ fontSize: 13 }}>Ano <select value={ano} onChange={(e) => setAnoQ(e.target.value)} aria-label="Ano">
        {[anoHoje - 1, anoHoje, anoHoje + 1].map((a) => <option key={a} value={a}>{a}</option>)}
      </select></label>
      <label style={{ fontSize: 13 }}>Mês <select value={mes} onChange={(e) => setMesQ(e.target.value)} aria-label="Mês">
        {MP_MESES.map((n, i) => <option key={n} value={i + 1}>{n}{fechado(i + 1) ? ' (fechado)' : ''}</option>)}
      </select></label>
      <label style={{ fontSize: 13 }}>Propostas abertas <CMJanelaPropostas valor={janela} onChange={setJanela}/></label>
      {fr.emAndamento ? <span style={{ fontSize: 12, color: 'var(--fg2)' }}>mês em andamento: {fr.passados} de {fr.du} dias úteis</span> : null}
    </div>
  );

  /* ---------------- Executivo ---------------- */
  const executivo = () => {
    const principais = MP_IND.filter((i) => i.principal);
    const famRows = C.GRUPOS.map((g) => {
      const real = agreg.porFamilia.get(g) || 0;
      const meta = metaDe(ano, mes, 'familia', g);
      return { g, real, meta, sit: P.situacao({ realizado: real, alvo: meta, fracEsperada: fr.frac }) };
    });
    const conc = P.concentracao(agreg.porVendedor, agreg.total);
    const novos = P.clientesNovos(vendas, ano, mes, MP_CLIENTES_NOVOS_DESDE);
    const diasMes = [];
    for (let d = P.inicioMes(ano, mes); d <= P.fimMes(ano, mes); d = C.mais(d, 1)) {
      if (P.diasUteis(d, d)) diasMes.push({ dia: d, futuro: d > hoje, valor: vendasMes.filter((v) => P.valida(v) && v.data_venda === d).reduce((s, v) => s + (Number(v.valor_total) || 0), 0) });
    }
    return (
      <React.Fragment>
        <MPLegenda/>
        <div className="mp-cards">
          <MPCartao rotulo={'Vendas · ' + nomeMes} valor={realMes} un="R$" alvo={metaMes || null} sit={sitVendas}
            pct={P.pctAtingido(realMes, metaMes)} fonte={'Omie · crm_vendas' + (dados.atualizadoEm ? ' · ' + new Date(dados.atualizadoEm).toLocaleDateString('pt-BR') : '')}
            sub={[desafioMes ? 'desafio: ' + mpPct(desafioMes.pct) + ' de ' + window.VpValores.fmt(desafioMes.valor) : '', fr.emAndamento && metaMes ? 'esperado até hoje: ' + window.VpValores.fmt(metaMes * fr.frac) : '', permutaMes, grupoMes ? 'fora da meta: ' + window.VpValores.fmt(grupoMes) + ' a empresas do grupo' : ''].filter(Boolean).join(' · ') || null} onClick={abrirVendasMes}/>
          {principais.map((ind) => {
            const r = indicadores ? indDe(mes, ind.k) : null;
            const real = r ? r.realizado : null;
            const alvo = r ? r.alvo : null;
            const sit = real == null ? { k: 'n', nome: 'Não apurado' } : P.situacao({ realizado: Number(real), alvo: alvo == null ? null : Number(alvo), menorMelhor: !!ind.menor });
            return <MPCartao key={ind.k} rotulo={ind.nome} valor={real == null ? null : Number(real)} un={ind.un} alvo={alvo == null ? null : Number(alvo)}
              sit={sit} pct={real == null ? null : P.pctAtingido(Number(real), Number(alvo), ind.menor)}
              fonte={r && r.fonte ? 'Lançamento manual · ' + r.fonte + (r.data_dado ? ' · ' + mpData(r.data_dado) : '') : 'Lançamento manual'} onClick={() => abrirIndicador(ind, mes)}/>;
          })}
        </div>
        <Card title={'Meta × realizado em ' + ano} sub={'meta do ano: ' + (metaAno ? window.VpValores.fmt(metaAno) : 'sem meta') + ' · projeção até dezembro: ' + (projAno ? window.VpValores.fmt(projAno) : '—') + ' (ritmo, não funil) · clique num mês' + (permutaAno ? ' · ' + permutaAno : '')} style={{ marginBottom: 16 }}>
          <MPGraficoAno meses={meses} mesSel={mes} onMes={(m) => setMesQ(String(m))} projecao={projAno} onDica={setDica}/>
        </Card>
        <Card title={'Ritmo do mês · ' + nomeMes} sub="alvo diário = meta do mês ÷ dias úteis" style={{ marginBottom: 16 }}>
          <div className={'mp-ritmo mp-f-' + sitVendas.k}>
            <div className="mp-mini"><span>Alvo por dia útil</span><b>{ritmo.alvoDia == null ? 'sem meta' : window.VpValores.fmt(ritmo.alvoDia)}</b><small>{fr.du} dias úteis no mês</small></div>
            <div className="mp-mini"><span>Deveria ter até hoje</span><b>{ritmo.esperado == null ? '—' : window.VpValores.fmt(ritmo.esperado)}</b><small>{fr.passados} dias úteis passados</small></div>
            <div className="mp-mini"><span>Tem</span><b>{window.VpValores.fmt(realMes)}</b><small>{ritmo.desvio == null ? '' : (ritmo.desvio >= 0 ? '+' : '−') + window.VpValores.fmt(Math.abs(ritmo.desvio)) + ' contra o esperado'}</small></div>
            <div className="mp-mini"><span>Precisa por dia útil</span><b>{ritmo.precisaDia == null ? (ritmo.falta === 0 ? 'meta batida' : '—') : window.VpValores.fmt(ritmo.precisaDia)}</b><small>{fr.restantes} dias úteis restantes</small></div>
            <div className={'mp-mini mp-f-' + (cob ? cob.k : 'n')} style={{ cursor: 'pointer' }} onClick={() => setGaveta({
              titulo: 'Cobertura do que falta · ' + nomeMes,
              formula: ['Cobertura = propostas abertas ÷ (meta − realizado)', 'Não é probabilidade e não entra na projeção.', 'Faixas: abaixo de 1x Não cobre · 1x a 1,5x Apertada · 1,5x a 2x Justa · 2x a 3x Boa · 3x ou mais Folgada.'],
              aviso: propostas == null ? 'As propostas abertas não puderam ser lidas.' : 'Propostas abertas do Omie (etapa 00) já lidas pelo hub, agrupadas por número' + (abertas.dias ? ', emitidas nos últimos ' + abertas.dias + ' dias. Mais antigas, fora da cobertura: ' + abertas.fora.length + ' · ' + window.VpValores.fmt(abertas.valorFora) + ' (troque o prazo no topo da tela)' : ', de qualquer data') + '. Propostas feitas só no hub e as de empresas do grupo ficam de fora.',
              colunas: ['Emissão', 'Proposta', 'Vendedor', 'Valor'],
              linhas: (propostas || []).map((o) => [mpData(o.data_emissao), o.numero_pedido, nomeVend(o.vendedor_codigo == null ? 'sem' : o.vendedor_codigo), window.VpValores.fmt(Number(o.valor_total) || 0)]),
            })}><span>Cobertura do que falta</span><b>{cob ? (cob.x == null ? cob.nome : cob.x.toFixed(1).replace('.', ',') + 'x') : 'não apurado'}</b><small>{cob && cob.x != null ? <MPSelo sit={cob}/> : (propostas ? window.VpValores.fmt(abertasTotal) + ' em propostas abertas' : '')}</small></div>
          </div>
          {diasMes.length ? <MPRitmoDias dias={diasMes} alvoDia={ritmo.alvoDia} onDica={setDica}/> : null}
        </Card>
        <div className="mp-grid2">
          <Card title={'Meta por família · ' + nomeMes} sub={itens == null ? 'carregando os itens…' : 'clique numa família'}>
            {famRows.map((r) => <MPLinhaBarra key={r.g} rotulo={r.g} real={r.real} meta={r.meta} sit={r.sit}
              onClick={() => setGaveta({
                titulo: r.g + ' · ' + nomeMes,
                formula: ['Realizado = soma dos itens da família nas vendas válidas do mês = ' + window.VpValores.fmt(r.real), 'Meta da família = ' + (r.meta ? window.VpValores.fmt(r.meta) : 'sem meta'), r.meta ? '% atingido = ' + mpPct(r.real / r.meta) : ''].filter(Boolean),
                colunas: ['Vendedor', 'Valor'],
                linhas: [...agreg.porVendFam.entries()].filter(([k]) => k.endsWith('|' + r.g)).sort((a, b) => b[1] - a[1]).map(([k, v]) => [nomeVend(k.split('|')[0]), window.VpValores.fmt(v)]),
              })}/>)}
          </Card>
          <Card title={'Concentração das vendas · ' + nomeMes} sub="participação no total vendido">
            {conc ? [['1º vendedor', conc.primeiro], ['3 primeiros', conc.tres], ['Demais (inclui sem vendedor)', conc.demais]].map(([n, x]) => (
              <div key={n} className="mp-linha mp-f-n" style={{ cursor: 'default' }}>
                <div style={{ fontWeight: 600 }}>{n}</div>
                <div className="mp-prog" style={{ '--mp-cor': '#111' }}><div style={{ width: x * 100 + '%' }}/></div>
                <div style={{ textAlign: 'right' }}>{mpPct(x)}</div>
              </div>
            )) : <p style={{ color: 'var(--fg2)' }}>Sem vendas no mês.</p>}
          </Card>
        </div>
        <Card title={'Acompanhamento · ' + nomeMes} sub="lançamento manual, com fonte e data; sem lançamento, não apurado" style={{ marginBottom: 16 }}>
          <div className="table-wrap"><table className="mp-tabela">
            <thead><tr><th>Indicador</th><th className="num">Realizado</th><th className="num">Alvo</th><th>Situação</th><th>Fonte</th></tr></thead>
            <tbody>
              {MP_IND.filter((i) => !i.principal).map((ind) => {
                const r = indicadores ? indDe(mes, ind.k) : null;
                const calc = ind.k === 'clientes_novos' && novos ? novos.length : null;
                const real = calc != null ? calc : r && r.realizado != null ? Number(r.realizado) : null;
                const alvo = r && r.alvo != null ? Number(r.alvo) : null;
                const sit = real != null && alvo != null ? P.situacao({ realizado: real, alvo, menorMelhor: !!ind.menor }) : null;
                return (
                  <tr key={ind.k}>
                    <td>{ind.nome}</td>
                    <td className="num"><button type="button" className="mp-num-clica" onClick={() => (ind.k === 'clientes_novos' && novos ? setGaveta({
                      titulo: 'Clientes novos · ' + nomeMes,
                      formula: ['Cliente novo = primeira venda válida do cliente no histórico do hub cai no mês.', 'Calculado a partir de ' + MP_CLIENTES_NOVOS_DESDE.slice(5) + '/' + MP_CLIENTES_NOVOS_DESDE.slice(0, 4) + ' (o histórico do hub começa em 2025).'],
                      colunas: ['Código do cliente no Omie'], linhas: novos.map((c) => [c]),
                    }) : abrirIndicador(ind, mes))}>{mpVal(real, ind.un)}</button></td>
                    <td className="num">{alvo == null ? 'sem alvo' : mpVal(alvo, ind.un)}</td>
                    <td>{sit ? <MPSelo sit={sit}/> : <span style={{ color: 'var(--fg3)', fontSize: 12 }}>—</span>}</td>
                    <td style={{ fontSize: 12, color: 'var(--fg2)' }}>{calc != null ? 'Omie · crm_vendas (cálculo do hub)' : r && r.fonte ? r.fonte + (r.data_dado ? ' · ' + mpData(r.data_dado) : '') : 'Lançamento manual'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </Card>
      </React.Fragment>
    );
  };

  /* ---------------- Vendedores ---------------- */
  const vendedoresAba = () => {
    const codigos = [...new Set([...agreg.porVendedor.keys(), ...ativos.map((v) => String(v.codigo)).filter((c) => metaDe(ano, mes, 'vendedor', c) > 0)])];
    const abertasPor = new Map();
    (propostas || []).forEach((o) => { const k = o.vendedor_codigo == null ? 'sem' : String(o.vendedor_codigo); abertasPor.set(k, (abertasPor.get(k) || 0) + (Number(o.valor_total) || 0)); });
    const rampaDe = (cod) => (rampa || []).find((r) => String(r.vendedor_codigo) === String(cod)) || null;
    const linhas = codigos.map((cod) => {
      const real = agreg.porVendedor.get(cod) || 0;
      const meta = cod === 'sem' ? 0 : metaDe(ano, mes, 'vendedor', cod);
      const rp = rampaDe(cod);
      const pctRampa = rp ? P.rampaPct(rp.inicio, ano, mes, [rp.pct_t1, rp.pct_t2, rp.pct_t3, rp.pct_t4]) : null;
      return {
        cod, real, meta, rp, pctRampa,
        desafio: cod === 'sem' ? null : C.desafioDe(real, metaDe(ano, mes, 'desafio', cod), meta),
        sit: P.situacao({ realizado: real, alvo: meta, fracEsperada: fr.frac }),
        contrib: metaMes > 0 ? real / metaMes : null,
        partic: agreg.total > 0 ? real / agreg.total : null,
        proj: P.projecaoMes(real, fr),
        cob: propostas ? P.cobertura(abertasPor.get(cod) || 0, meta, real) : null,
      };
    }).sort((a, b) => b.real - a.real);
    const togg = (k) => setAbertos((o) => ({ ...o, [k]: !o[k] }));
    const empresaAberta = abertos.empresa !== false;
    return (
      <React.Fragment>
        <MPLegenda/>
        <Card title={'Empresa → família → vendedor · ' + nomeMes} sub="a meta é por vendedor (total); dentro da família aparece o realizado de cada vendedor" style={{ marginBottom: 16 }}>
          <div className="table-wrap"><table className="mp-tabela">
            <thead><tr><th>Nível</th><th className="num">Meta</th><th className="num">Realizado</th><th className="num">% atingido</th><th>Situação</th></tr></thead>
            <tbody>
              <tr>
                <td><button type="button" className="mp-seta" onClick={() => togg('empresa')} aria-expanded={empresaAberta}>{empresaAberta ? '▾' : '▸'}</button><b>Empresa</b></td>
                <td className="num">{metaMes ? window.VpValores.fmt(metaMes) : 'sem meta'}</td>
                <td className="num"><button type="button" className="mp-num-clica" onClick={abrirVendasMes}>{window.VpValores.fmt(agreg.total)}</button></td>
                <td className="num">{metaMes ? mpPct(agreg.total / metaMes) : '—'}</td>
                <td><MPSelo sit={sitVendas}/></td>
              </tr>
              {empresaAberta ? C.GRUPOS.map((g) => {
                const real = agreg.porFamilia.get(g) || 0;
                const meta = metaDe(ano, mes, 'familia', g);
                const k = 'f|' + g;
                const filhos = [...agreg.porVendFam.entries()].filter(([x]) => x.endsWith('|' + g)).sort((a, b) => b[1] - a[1]);
                return (
                  <React.Fragment key={g}>
                    <tr className="mp-arvore-fam">
                      <td><button type="button" className="mp-seta" onClick={() => togg(k)} aria-expanded={!!abertos[k]} disabled={!filhos.length}>{filhos.length ? (abertos[k] ? '▾' : '▸') : '·'}</button>{g}</td>
                      <td className="num">{meta ? window.VpValores.fmt(meta) : 'sem meta'}</td>
                      <td className="num">{window.VpValores.fmt(real)}</td>
                      <td className="num">{meta ? mpPct(real / meta) : '—'}</td>
                      <td>{meta ? <MPSelo sit={P.situacao({ realizado: real, alvo: meta, fracEsperada: fr.frac })}/> : null}</td>
                    </tr>
                    {abertos[k] ? filhos.map(([x, v]) => (
                      <tr key={x} className="mp-arvore-vend"><td>{nomeVend(x.split('|')[0])}</td><td className="num">—</td><td className="num">{window.VpValores.fmt(v)}</td><td className="num">—</td><td/></tr>
                    )) : null}
                  </React.Fragment>
                );
              }) : null}
            </tbody>
          </table></div>
        </Card>
        <Card title={'Vendedores · ' + nomeMes} sub="contribuição = realizado ÷ meta da empresa · projeção = ritmo, não funil · clique no nome para o detalhe" style={{ marginBottom: 16 }}>
          <div className="table-wrap"><table className="mp-tabela" data-testid="mp-vendedores">
            <thead><tr><th>Vendedor</th><th className="num">Meta</th><th className="num">Realizado</th><th className="num">% atingido</th><th>Situação</th>
              <th className="num">Contribuição</th><th className="num">Participação</th><th className="num">Projeção do mês</th><th>Cobertura</th><th>Rampa</th></tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.cod}>
                  <td>{l.cod === 'sem' ? 'Sem vendedor' : (
                    <button type="button" className="mp-num-clica" onClick={() => setVendQ(l.cod)}>{nomeVend(l.cod)}</button>)}</td>
                  <td className="num">{l.meta ? window.VpValores.fmt(l.meta) : 'sem meta'}{l.desafio ? <small className="cm-desafio">desafio {window.VpValores.fmt(l.desafio.valor)}</small> : null}</td>
                  <td className="num">{window.VpValores.fmt(l.real)}</td>
                  <td className="num">{l.meta ? mpPct(l.real / l.meta) : '—'}{l.desafio ? <small className="cm-desafio">{mpPct(l.desafio.pct)} do desafio</small> : null}</td>
                  <td>{l.meta ? <MPSelo sit={l.sit}/> : null}</td>
                  <td className="num">{mpPct(l.contrib)}</td>
                  <td className="num">{mpPct(l.partic)}</td>
                  <td className="num">{l.proj == null ? '—' : window.VpValores.fmt(l.proj)}</td>
                  <td>{l.cob && l.meta ? <MPSelo sit={{ k: l.cob.k, nome: l.cob.x == null ? l.cob.nome : l.cob.x.toFixed(1).replace('.', ',') + 'x · ' + l.cob.nome }}/> : '—'}</td>
                  <td style={{ fontSize: 12 }}>{l.cod === 'sem' ? '' : rampa == null ? 'não ligada' : !l.rp || !l.rp.inicio ? 'sem data de início'
                    : 'mês ' + P.mesDeCasa(l.rp.inicio, ano, mes) + ' de casa · ' + l.pctRampa + '%' + (l.meta ? ' · meta com rampa ' + window.VpValores.fmt(l.meta * l.pctRampa / 100) : '')}</td>
                </tr>
              ))}
              {!linhas.length ? <tr><td colSpan={10} style={{ color: 'var(--fg2)' }}>Nenhuma venda nem meta de vendedor no mês.</td></tr> : null}
            </tbody>
          </table></div>
        </Card>
        {vendQ ? <MPDetalheVendedor cod={vendQ} nome={nomeVend(vendQ)} ano={ano} mes={mes} vendas={vendas} metaDe={metaDe} onClose={() => setVendQ('')}/> : null}
      </React.Fragment>
    );
  };

  return (
    <div className="page">
      {cabeca}
      {barraTopo}
      {aba === 'executivo' ? executivo() : aba === 'vendedores' ? vendedoresAba() : (
        <MPCadastro ano={ano} hoje={hoje} dados={dados} ativos={ativos} outros={outros} metaDe={metaDe} nomeVend={nomeVend} fechado={fechado}
          onSalvo={() => setTentativa((t) => t + 1)}/>
      )}
      <MPGaveta g={gaveta} onClose={() => setGaveta(null)}/>
      {window.CMDica ? <CMDica dica={dica}/> : null}
    </div>
  );
}

/* Detalhe do vendedor: meta × realizado mês a mês e realizado por cliente no mês escolhido. */
function MPDetalheVendedor({ cod, nome, ano, mes, vendas, metaDe, onClose }) {
  const P = window.CrmMetasPainelCalc;
  const minhas = vendas.filter((v) => String(v.vendedor_codigo) === String(cod));
  const porMes = P.porMes(minhas, ano);
  const doMes = minhas.filter((v) => P.valida(v) && v.data_venda >= P.inicioMes(ano, mes) && v.data_venda <= P.fimMes(ano, mes));
  const porCli = new Map();
  doMes.forEach((v) => porCli.set(String(v.codigo_cliente), (porCli.get(String(v.codigo_cliente)) || 0) + (Number(v.valor_total) || 0)));
  const [clientes, setClientes] = React.useState(null);
  React.useEffect(() => {
    let vivo = true;
    const ids = [...porCli.keys()].filter((x) => x !== 'null' && x !== 'undefined').map(Number);
    window.CrmMetasPainelStore.carregarClientes(ids).then((l) => { if (vivo) setClientes(new Map(l.map((c) => [String(c.codigo), c.nome]))); })
      .catch(() => { if (vivo) setClientes(new Map()); });
    return () => { vivo = false; };
  }, [cod, ano, mes]);
  return (
    <MPGaveta onClose={onClose} g={{
      titulo: nome,
      formula: ['Meta × realizado de ' + ano + ' (venda válida, valor da venda).', 'Clientes: realizado em ' + MP_MESES[mes - 1] + '/' + ano + '.'],
      colunas: ['Mês', 'Meta', 'Realizado', '% atingido'],
      linhas: porMes.map((r, i) => { const m = metaDe(ano, i + 1, 'vendedor', String(cod)); return [MP_MESES[i], m ? window.VpValores.fmt(m) : 'sem meta', window.VpValores.fmt(r), m ? mpPct(r / m) : '—']; })
        .concat([['', '', '', '']])
        .concat([...porCli.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) => ['Cliente', (clientes && clientes.get(c)) || (clientes ? 'Cliente ' + c : '…'), '', window.VpValores.fmt(v)])),
    }}/>
  );
}

/* Cadastro: meta do ano por mês (empresa, famílias e vendedores), avisos de soma, rampa, indicadores,
   fechamento de mês e revisões. Nada grava sem clicar em Gravar e informar o motivo. */
function MPCadastro({ ano, hoje, dados, ativos, outros, metaDe, nomeVend, fechado, onSalvo }) {
  const C = window.CrmMetasCalc;
  const P = window.CrmMetasPainelCalc;
  const { metas, vendas, revisoes, fechamento, indicadores, rampa } = dados;
  const [verOutros, setVerOutros] = React.useState(false);
  const listados = verOutros ? ativos.concat(outros) : ativos;
  const linhasGrade = [{ tipo: 'total', chave: '', nome: 'Empresa (total)', forte: true }]
    .concat(C.GRUPOS.map((g, i) => ({ tipo: 'familia', chave: g, nome: g, secao: i ? '' : 'Famílias' })))
    .concat(listados.map((v, i) => ({ tipo: 'vendedor', chave: String(v.codigo), nome: v.nome, secao: i ? '' : 'Vendedores' })))
    .concat([{ tipo: 'desafio', chave: '', nome: 'Empresa', rotulo: 'Desafio da empresa', forte: true, secao: 'Desafio (acima da meta; não entra em % da meta nem em cobertura)' }])
    .concat(listados.map((v) => ({ tipo: 'desafio', chave: String(v.codigo), nome: v.nome, rotulo: 'Desafio de ' + v.nome })));
  const nomeMeta = (tipo, chave) => (tipo === 'total' ? 'Empresa' : tipo === 'familia' ? chave : tipo === 'desafio' ? 'Desafio · ' + (chave ? nomeVend(chave) : 'Empresa') : nomeVend(chave));
  const atuais = {};
  metas.filter((m) => m.ano === ano).forEach((m) => { atuais[mpChave(ano, m.mes, m.tipo, m.chave)] = Number(m.valor); });
  const inicial = () => {
    const o = {};
    linhasGrade.forEach((l) => { for (let m = 1; m <= 12; m++) { const v = atuais[mpChave(ano, m, l.tipo, l.chave)]; o[mpChave(ano, m, l.tipo, l.chave)] = v ? String(v).replace('.', ',') : ''; } });
    return o;
  };
  const [dig, setDig] = React.useState(inicial);
  React.useEffect(() => { setDig(inicial()); }, [ano, metas]);
  const [anual, setAnual] = React.useState('');
  const [confirmar, setConfirmar] = React.useState(null);
  const [mesFechar, setMesFechar] = React.useState('');
  const mud = P.mudancas(atuais, dig).filter((x) => !fechado(x.mes));
  const valor = (m, tipo, chave) => P.lerValor(dig[mpChave(ano, m, tipo, chave)]) || 0;

  const valorFechado = (tipo) => MP_MESES.map((_, i) => (fechado(i + 1) ? metaDe(ano, i + 1, tipo, '') : null));
  const metasFechadas = valorFechado('total');
  /* Meta da empresa e dos vendedores de uma vez, na grade (nada grava): mês pelo peso dos dois anos anteriores, vendedor
     pela proporção das bases. Vendedor que ficou de fora volta a zero nos meses abertos. */
  const preencher = (total, bases, totalDesafio) => {
    const { pesos } = P.pesosMes(vendas, ano);
    const meses = P.distribuirAno(total, pesos, metasFechadas);
    if (!meses) { window.toast?.('Os meses já fechados somam mais que essa meta anual, ou não há mês aberto.', 'error'); return; }
    const novo = { ...dig };
    const txt = (v) => v.toFixed(2).replace('.', ',');
    const lancar = (porMes, tipoEmpresa, tipoVendedor) => {
      const partes = P.dividirMeta(porMes, bases);
      porMes.forEach((v, i) => {
        if (v == null) return;
        novo[mpChave(ano, i + 1, tipoEmpresa, '')] = txt(v);
        ativos.concat(outros).forEach((x) => {
          const cod = String(x.codigo), k = mpChave(ano, i + 1, tipoVendedor, cod);
          if (partes.has(cod)) novo[k] = txt(partes.get(cod)[i]);
          else if (novo[k] || atuais[k]) novo[k] = '';
        });
      });
    };
    lancar(meses, 'total', 'vendedor');
    /* Desafio em branco: as linhas dele ficam como estão. */
    const mesesDesafio = totalDesafio > 0 ? P.distribuirAno(totalDesafio, pesos, valorFechado('desafio')) : null;
    if (mesesDesafio) lancar(mesesDesafio, 'desafio', 'desafio');
    setAnual(txt(total));
    setDig(novo);
    window.toast?.('Meta dividida na grade abaixo. Confira e clique em Gravar.', 'info');
  };

  const distribuir = () => {
    const total = P.lerValor(anual);
    if (!total) { window.toast?.('Digite a meta anual da empresa.', 'error'); return; }
    const { historico, pesos } = P.pesosMes(vendas, ano);
    const valores = P.distribuirAno(total, pesos, metasFechadas);
    if (!valores) { window.toast?.('Os meses já fechados somam mais que essa meta anual, ou não há mês aberto.', 'error'); return; }
    const novo = { ...dig };
    valores.forEach((v, i) => { if (v != null) novo[mpChave(ano, i + 1, 'total', '')] = v.toFixed(2).replace('.', ','); });
    setDig(novo);
    window.toast?.(historico ? 'Distribuído pelo peso de cada mês em ' + (ano - 2) + ' e ' + (ano - 1) + '. Confira e clique em Gravar.' : 'Sem vendas nos dois anos anteriores: distribuído pelos dias úteis. Confira e clique em Gravar.', 'info');
  };

  const gravar = async (motivo) => {
    try {
      const r = await window.CrmMetasPainelStore.salvarMetas(mud.map((x) => ({ ano: x.ano, mes: x.mes, tipo: x.tipo, chave: x.chave, valor: x.depois })), motivo);
      window.toast?.(r.semHistorico ? 'Metas gravadas. O motivo e o histórico ainda não ficam guardados: falta aplicar a atualização do banco desta tela.' : 'Metas gravadas com o motivo no histórico.', r.semHistorico ? 'info' : 'success');
      setConfirmar(null);
      onSalvo();
    } catch (e) { window.toast?.('Não foi possível gravar: ' + e.message, 'error'); }
  };
  const fechar = async () => {
    const m = Number(mesFechar);
    if (!m) return;
    if (!window.confirm('Fechar ' + MP_MESES[m - 1] + '/' + ano + '? Depois disso as metas desse mês não mudam mais, nem pela tela nem direto no banco.')) return;
    try { await window.CrmMetasPainelStore.fecharMes(ano, m); window.toast?.('Mês fechado.', 'success'); onSalvo(); }
    catch (e) { window.toast?.('Não foi possível fechar o mês: ' + e.message, 'error'); }
  };

  return (
    <React.Fragment>
      <MPDividir ano={ano} hoje={hoje} vendas={vendas} metas={metas} nomeVend={nomeVend} onPreencher={preencher}/>
      <Card title={'Metas de ' + ano + ' por mês'} sub="digite os valores em reais; nada grava sem clicar em Gravar e informar o motivo" style={{ marginBottom: 16 }}>
        <div className="mp-barra-topo">
          <label style={{ fontSize: 13 }}>Meta anual da empresa <input inputMode="decimal" value={anual} onChange={(e) => setAnual(e.target.value)} placeholder="R$" style={{ width: 150, textAlign: 'right' }}/></label>
          <Button onClick={distribuir}>Distribuir pelo histórico</Button>
          <span style={{ flex: 1 }}/>
          <span style={{ fontSize: 12, color: 'var(--fg2)' }}>{mud.length ? mud.length + ' valor(es) alterado(s)' : 'nenhuma alteração'}</span>
          <Button onClick={() => setDig(inicial())} disabled={!mud.length}>Desfazer</Button>
          <Button variant="primary" disabled={!mud.length} onClick={() => setConfirmar(true)}>Gravar</Button>
        </div>
        <div className="table-wrap"><table className="mp-tabela" data-testid="mp-cadastro">
          <thead><tr><th>Meta</th>{MP_MESES.map((n, i) => <th key={n} className="num">{n}{fechado(i + 1) ? ' · fechado' : ''}</th>)}<th className="num">Ano</th></tr></thead>
          <tbody>
            {linhasGrade.map((l) => (
              <React.Fragment key={l.tipo + l.chave}>
                {l.secao ? <tr><td colSpan={14} style={{ fontSize: 11, color: 'var(--fg2)', textTransform: 'uppercase', letterSpacing: '.06em', paddingTop: 12 }}>{l.secao}</td></tr> : null}
                <tr>
                  <td style={{ fontWeight: l.forte ? 700 : 400, whiteSpace: 'nowrap' }}>{l.nome}</td>
                  {MP_MESES.map((n, i) => {
                    const k = mpChave(ano, i + 1, l.tipo, l.chave);
                    /* Quem não está em window.VpValores.PODEM não vê o valor da meta já gravada nem digitando
                       um novo em cima dele (mesma regra do campo "Valor estimado" do Lead, comercial.jsx) —
                       senão abrir esta aba já revelaria toda meta da empresa sem precisar de nada a mais. */
                    if (!window.VpValores.eu()) return <td key={n} className="num"><window.VpValores.Oculto/></td>;
                    return <td key={n} className="num"><input inputMode="decimal" aria-label={(l.rotulo || l.nome) + ' ' + n} value={dig[k] || ''} disabled={fechado(i + 1)}
                      title={fechado(i + 1) ? 'Mês fechado' : ''} onChange={(e) => setDig({ ...dig, [k]: e.target.value })}/></td>;
                  })}
                  <td className="num">{window.VpValores.fmt(MP_MESES.reduce((s, _, i) => s + valor(i + 1, l.tipo, l.chave), 0))}</td>
                </tr>
              </React.Fragment>
            ))}
            <tr><td colSpan={14} style={{ paddingTop: 12, fontSize: 11, color: 'var(--fg2)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Soma das partes contra a meta da empresa (sugestão: de 5% a 10% acima; é só aviso)</td></tr>
            {[['familia', 'Soma das famílias', C.GRUPOS, 'total'], ['vendedor', 'Soma dos vendedores', ativos.concat(outros).map((v) => String(v.codigo)), 'total'],
              ['desafio', 'Desafio: soma dos vendedores', ativos.concat(outros).map((v) => String(v.codigo)), 'desafio']].map(([tipo, rot, chaves, contra]) => (
              <tr key={tipo}>
                <td>{rot}</td>
                {MP_MESES.map((n, i) => {
                  const soma = chaves.reduce((s, c) => s + valor(i + 1, tipo, c), 0);
                  const a = P.avisoSoma(valor(i + 1, contra, ''), soma);
                  const cls = a.k === 'r' ? 'crit' : a.k === 'a' ? 'aten' : a.k === 'v' ? 'ating' : 'n';
                  return <td key={n} className="num" title={a.nome}>{a.dif == null ? '—' : <span className={'mp-selo mp-f-' + cls}>{a.nome === 'Fecha com a meta' ? '100%' : (a.dif >= 0 ? '+' : '') + mpPct(a.dif, 0)}</span>}</td>;
                })}
                <td/>
              </tr>
            ))}
          </tbody>
        </table></div>
        {outros.length ? (
          <div style={{ marginTop: 10 }}>
            <Button size="sm" onClick={() => setVerOutros((x) => !x)}>{verOutros ? 'Esconder vendedores sem venda nem meta' : 'Mostrar vendedores sem venda nem meta (' + outros.length + ')'}</Button>
          </div>
        ) : null}
      </Card>

      <div className="mp-grid2">
        <Card title="Fechar mês" sub="mês fechado não muda mais (nem pela tela nem direto no banco)">
          {fechamento == null ? <p style={{ color: 'var(--fg2)', fontSize: 13 }}>Ainda não ligado: falta aplicar a atualização do banco desta tela.</p> : (
            <React.Fragment>
              <div className="mp-barra-topo">
                <select value={mesFechar} onChange={(e) => setMesFechar(e.target.value)} aria-label="Mês a fechar">
                  <option value="">Escolha o mês</option>
                  {MP_MESES.map((n, i) => (fechado(i + 1) || P.fracaoMes(ano, i + 1, hoje).frac < 1 ? null : <option key={n} value={i + 1}>{n}/{ano}</option>))}
                </select>
                <Button disabled={!mesFechar} onClick={fechar}>Fechar mês</Button>
              </div>
              <div style={{ fontSize: 12, color: 'var(--fg2)' }}>{fechamento.length ? 'Fechados: ' + fechamento.map((f) => MP_MESES[f.mes - 1] + ' (por ' + f.fechado_por + ' em ' + new Date(f.fechado_em).toLocaleDateString('pt-BR') + ')').join(' · ') : 'Nenhum mês fechado em ' + ano + '.'}</div>
            </React.Fragment>
          )}
        </Card>
        <MPIndicadorForm ano={ano} indicadores={indicadores} fechado={fechado} onSalvo={onSalvo}/>
      </div>

      <MPRampa ano={ano} rampa={rampa} ativos={listados} onSalvo={onSalvo}/>

      <Card title={'Revisões de ' + ano} sub="quem, quando, antes, depois e motivo" style={{ marginBottom: 16 }}>
        {revisoes == null ? <p style={{ color: 'var(--fg2)', fontSize: 13 }}>Ainda não ligado: falta aplicar a atualização do banco desta tela.</p> : (
          <div className="table-wrap"><table className="mp-tabela">
            <thead><tr><th>Quando</th><th>Quem</th><th>Mês</th><th>Meta</th><th className="num">Antes</th><th className="num">Depois</th><th>Motivo</th></tr></thead>
            <tbody>
              {revisoes.slice(0, 100).map((r) => {
                /* Meta (vendedor/família/total/desafio) é sempre R$; indicador pode ser %, R$ ou contagem —
                   mpVal() já sabe borrar só o que é R$ (window.VpValores decide). Não misturar os dois: um
                   indicador de % (margem/devolução/inadimplência) NÃO pode passar por window.VpValores.fmt
                   direto, senão vira "R$" por engano. */
                const ind = r.tipo === 'indicador' ? MP_IND.find((i) => r.chave.startsWith(i.k)) : null;
                const valorRevisao = (v) => (v == null ? '—' : ind ? mpVal(Number(v), ind.un) : window.VpValores.fmt(Number(v)));
                return (
                  <tr key={r.id}>
                    <td>{new Date(r.em).toLocaleString('pt-BR')}</td><td>{r.por}</td><td>{MP_MESES[r.mes - 1]}</td>
                    <td>{r.tipo !== 'indicador' ? nomeMeta(r.tipo, r.chave) : (ind || {}).nome || r.chave}</td>
                    <td className="num">{valorRevisao(r.antes)}</td><td className="num">{valorRevisao(r.depois)}</td>
                    <td>{r.motivo || 'sem motivo (gravado fora da tela)'}</td>
                  </tr>
                );
              })}
              {!revisoes.length ? <tr><td colSpan={7} style={{ color: 'var(--fg2)' }}>Nenhuma revisão registrada em {ano}.</td></tr> : null}
            </tbody>
          </table></div>
        )}
      </Card>

      {confirmar ? (
        <MPMotivo titulo="Gravar metas" onClose={() => setConfirmar(null)} onConfirmar={gravar}
          resumo={<div style={{ fontSize: 13 }}>
            <p style={{ marginTop: 0 }}>{mud.length} valor(es) vão mudar:</p>
            <div style={{ maxHeight: 220, overflow: 'auto' }}><table className="mp-tabela"><tbody>
              {mud.map((x) => <tr key={mpChave(x.ano, x.mes, x.tipo, x.chave)}><td>{MP_MESES[x.mes - 1]}</td><td>{nomeMeta(x.tipo, x.chave)}</td>
                <td className="num">{x.antes == null ? '—' : window.VpValores.fmt(x.antes)} → {window.VpValores.fmt(x.depois)}</td></tr>)}
            </tbody></table></div>
          </div>}/>
      ) : null}
    </React.Fragment>
  );
}

/* Dividir a meta do ano entre os vendedores, na proporção de quem vende mais. A base de cada um é o que vendeu no ano
   anterior (P.basesVendedores); a tela deixa trocar a base e quem entra. Se o ano já tem meta por vendedor, o padrão é
   manter a parte de cada um (P.basesCadastradas), e trocar de conta avisa quem muda. Só preenche a grade: quem grava é o
   botão Gravar. */
function MPDividir({ ano, hoje, vendas, metas, nomeVend, onPreencher }) {
  const P = window.CrmMetasPainelCalc;
  const [cresce, setCresce] = React.useState('10');
  const [desafio, setDesafio] = React.useState('20');
  const [modo, setModo] = React.useState('cadastro');
  const [troca, setTroca] = React.useState({});
  React.useEffect(() => { setTroca({}); setModo('cadastro'); }, [ano]);
  const anoBase = ano - 1;
  const bases = React.useMemo(() => P.basesVendedores(vendas, anoBase, hoje), [vendas, anoBase, hoje]);
  const vendido = P.porMes(vendas, anoBase).reduce((s, x) => s + x, 0);
  const cadastradas = React.useMemo(() => P.basesCadastradas(metas, ano, bases), [metas, ano, bases]);
  const manter = !!cadastradas && modo === 'cadastro';
  const linhas = (manter ? cadastradas : bases).map((b) => {
    const t = troca[b.cod] || {};
    const base = t.base != null ? P.lerValor(t.base) || 0 : b.base;
    return { ...b, base, entra: b.cod !== 'sem' && (t.entra != null ? t.entra : b.entra) };
  });
  const dentro = linhas.filter((l) => l.entra && l.base > 0);
  const soma = dentro.reduce((s, l) => s + l.base, 0);
  const pct = P.lerValor(cresce);
  const total = pct == null ? 0 : Math.round(vendido * (100 + pct)) / 100;
  const pctDesafio = P.lerValor(desafio);
  const totalDesafio = pctDesafio == null ? 0 : Math.round(vendido * (100 + pctDesafio)) / 100;
  const mudam = cadastradas ? P.mudancasDeParte(cadastradas, linhas) : [];
  const fora = linhas.filter((l) => !l.entra).reduce((s, l) => s + l.vendido, 0);
  const muda = (cod, campo, v) => setTroca({ ...troca, [cod]: { ...(troca[cod] || {}), [campo]: v } });
  if (!bases.length) return null;
  return (
    <Card title={'Dividir a meta de ' + ano + ' entre os vendedores'} sub={(manter ? 'mantendo a parte de cada um já cadastrada' : 'na proporção de quem vende mais, sem as empresas do grupo') + '; só preenche a grade abaixo, nada grava sozinho'} style={{ marginBottom: 16 }}>
      <div data-testid="mp-dividir">
        <div className="mp-barra-topo" style={{ fontSize: 13 }}>
          <span>Vendido em {anoBase}{hoje < anoBase + '-12-31' ? ' até ' + mpData(hoje) : ''}: <b>{window.VpValores.fmt(vendido)}</b></span>
          <label>Crescer <input inputMode="decimal" value={cresce} onChange={(e) => setCresce(e.target.value)} aria-label="Crescimento em %" style={{ width: 60, textAlign: 'right' }}/> %</label>
          <span>Meta de {ano}: <b>{window.VpValores.fmt(total)}</b></span>
          <label>Desafio <input inputMode="decimal" value={desafio} onChange={(e) => setDesafio(e.target.value)} aria-label="Desafio em %" style={{ width: 60, textAlign: 'right' }}/> %{totalDesafio > 0 ? <span>: <b>{window.VpValores.fmt(totalDesafio)}</b></span> : null}</label>
          {cadastradas ? <label>Dividir <select value={modo} onChange={(e) => { setModo(e.target.value); setTroca({}); }} aria-label="Como dividir">
            <option value="cadastro">mantendo a parte de cada um já cadastrada</option><option value="vendas">pelo que cada um vendeu em {anoBase}</option>
          </select></label> : null}
          <span style={{ flex: 1 }}/>
          <Button variant="primary" disabled={!(total > 0) || !dentro.length} onClick={() => onPreencher(total, dentro, totalDesafio)}>Preencher a grade</Button>
        </div>
        {mudam.length ? <div className="mp-selo mp-f-aten" style={{ display: 'block', whiteSpace: 'normal', marginBottom: 10 }} data-testid="mp-dividir-aviso">Atenção: isto troca a divisão já cadastrada. {mudam.map((x) => nomeVend(x.cod) + ' de ' + mpPct(x.de) + ' para ' + mpPct(x.para)).join(' · ')}</div> : null}
        <div className="table-wrap"><table className="mp-tabela">
          <thead><tr><th>Entra</th><th>Vendedor</th><th className="num">Vendido em {anoBase}</th><th className="num">{manter ? 'Meta cadastrada' : 'Base da divisão'}</th><th className="num">Parte</th><th className="num">Meta de {ano}</th><th>Observação</th></tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.cod}>
                <td>{l.cod === 'sem' ? null : <input type="checkbox" checked={l.entra} onChange={(e) => muda(l.cod, 'entra', e.target.checked)} aria-label={nomeVend(l.cod) + ' entra na divisão'}/>}</td>
                <td>{nomeVend(l.cod)}</td>
                <td className="num">{window.VpValores.fmt(l.vendido)}</td>
                <td className="num">{l.cod === 'sem' ? '—' : !window.VpValores.eu() ? <window.VpValores.Oculto/> : <input inputMode="decimal" value={troca[l.cod] && troca[l.cod].base != null ? troca[l.cod].base : l.base.toFixed(2).replace('.', ',')} disabled={!l.entra}
                  onChange={(e) => muda(l.cod, 'base', e.target.value)} aria-label={'Base de ' + nomeVend(l.cod)} style={{ width: 130, textAlign: 'right' }}/>}</td>
                <td className="num">{l.entra && soma > 0 ? mpPct(l.base / soma) : '—'}</td>
                <td className="num">{l.entra && soma > 0 ? window.VpValores.fmt(total * l.base / soma) : '—'}</td>
                <td style={{ fontSize: 12, color: 'var(--fg2)' }}>{[l.novo ? 'novo: ritmo desde ' + mpData(l.primeira) + ' levado ao ano inteiro' : '', l.parado ? 'sem venda desde ' + mpData(l.ultima) : ''].filter(Boolean).join(' · ')}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 8 }}>{fora > 0 && !manter ? window.VpValores.fmt(fora) + ' de quem não entra (e das vendas sem vendedor) continuam na meta da empresa e se repartem entre os demais, na mesma proporção. ' : ''}O mês segue o peso de cada mês em {ano - 2} e {anoBase}.</div>
      </div>
    </Card>
  );
}

function MPIndicadorForm({ ano, indicadores, fechado, onSalvo }) {
  const P = window.CrmMetasPainelCalc;
  const [f, setF] = React.useState({ mes: '', indicador: MP_IND[0].k, alvo: '', realizado: '', fonte: '', dataDado: '' });
  const [motivo, setMotivo] = React.useState(false);
  React.useEffect(() => {
    if (!indicadores || !f.mes) return;
    const r = indicadores.find((x) => x.mes === Number(f.mes) && x.indicador === f.indicador);
    setF((o) => ({ ...o, alvo: r && r.alvo != null ? String(r.alvo).replace('.', ',') : '', realizado: r && r.realizado != null ? String(r.realizado).replace('.', ',') : '', fonte: (r && r.fonte) || '', dataDado: (r && r.data_dado) || '' }));
  }, [f.mes, f.indicador, indicadores]);
  if (indicadores == null) return <Card title="Lançar indicador"><p style={{ color: 'var(--fg2)', fontSize: 13 }}>Ainda não ligado: falta aplicar a atualização do banco desta tela.</p></Card>;
  const ind = MP_IND.find((i) => i.k === f.indicador);
  const realizado = P.lerValor(f.realizado);
  const pronto = f.mes && (f.alvo || f.realizado) && (realizado == null || (f.fonte.trim() && f.dataDado));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const salvar = async (m) => {
    try {
      await window.CrmMetasPainelStore.salvarIndicador({ ano, mes: Number(f.mes), indicador: f.indicador, alvo: P.lerValor(f.alvo), realizado, fonte: f.fonte.trim(), dataDado: f.dataDado || null, motivo: m });
      window.toast?.('Indicador lançado.', 'success');
      setMotivo(false);
      onSalvo();
    } catch (e) { window.toast?.('Não foi possível lançar: ' + e.message, 'error'); }
  };
  return (
    <Card title="Lançar indicador" sub="margem, devoluções, inadimplência, lucro, despesas: à mão, com fonte e data do dado">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, fontSize: 13 }}>
        <label>Mês<select value={f.mes} onChange={set('mes')} style={{ width: '100%' }}><option value="">Escolha</option>{MP_MESES.map((n, i) => <option key={n} value={i + 1}>{n}/{ano}</option>)}</select></label>
        <label>Indicador<select value={f.indicador} onChange={set('indicador')} style={{ width: '100%' }}>{MP_IND.map((i) => <option key={i.k} value={i.k}>{i.nome}</option>)}</select></label>
        {/* Lucro líquido, despesas fixas e refaturamentos são em R$ — só eles ficam escondidos para quem
            não está em window.VpValores.PODEM (margem/devoluções/inadimplência/clientes novos não são
            valor em dinheiro, continuam editáveis normalmente). */}
        <label>Alvo ({ind.un}){f.mes && fechado(Number(f.mes)) ? ' · mês fechado' : ''}{ind.un === 'R$' && !window.VpValores.eu() ? <div><window.VpValores.Oculto/></div> : <input inputMode="decimal" value={f.alvo} onChange={set('alvo')} disabled={!!(f.mes && fechado(Number(f.mes)))} style={{ width: '100%' }}/>}</label>
        <label>Realizado ({ind.un}){ind.un === 'R$' && !window.VpValores.eu() ? <div><window.VpValores.Oculto/></div> : <input inputMode="decimal" value={f.realizado} onChange={set('realizado')} style={{ width: '100%' }}/>}</label>
        <label>Fonte do dado<input value={f.fonte} onChange={set('fonte')} placeholder="Ex.: relatório do Financeiro" style={{ width: '100%' }}/></label>
        <label>Data do dado<input type="date" value={f.dataDado} onChange={set('dataDado')} style={{ width: '100%' }}/></label>
      </div>
      <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
        <Button variant="primary" disabled={!pronto} onClick={() => setMotivo(true)}>Lançar</Button>
        <span style={{ fontSize: 12, color: 'var(--fg2)' }}>Realizado exige a fonte e a data do dado.</span>
      </div>
      {motivo ? <MPMotivo titulo={'Lançar ' + ind.nome} onClose={() => setMotivo(false)} onConfirmar={salvar}
        resumo={<p style={{ fontSize: 13, marginTop: 0 }}>{MP_MESES[Number(f.mes) - 1]}/{ano} · alvo {f.alvo || '—'} · realizado {f.realizado || '—'}</p>}/> : null}
    </Card>
  );
}

function MPRampa({ ano, rampa, ativos, onSalvo }) {
  const [dig, setDig] = React.useState({});
  if (rampa == null) return <Card title="Rampa do vendedor novo" style={{ marginBottom: 16 }}><p style={{ color: 'var(--fg2)', fontSize: 13 }}>Ainda não ligada: falta aplicar a atualização do banco desta tela.</p></Card>;
  const atual = (cod) => rampa.find((r) => String(r.vendedor_codigo) === String(cod)) || { inicio: '', pct_t1: 30, pct_t2: 50, pct_t3: 75, pct_t4: 100 };
  const val = (cod, campo) => (dig[cod] && dig[cod][campo] != null ? dig[cod][campo] : atual(cod)[campo] == null ? '' : String(atual(cod)[campo]));
  const set = (cod, campo, v) => setDig({ ...dig, [cod]: { ...(dig[cod] || {}), [campo]: v } });
  const salvar = async (cod) => {
    const linha = { vendedor_codigo: Number(cod), inicio: val(cod, 'inicio') || null };
    for (const c of ['pct_t1', 'pct_t2', 'pct_t3', 'pct_t4']) {
      const n = Number(String(val(cod, c)).replace(',', '.'));
      if (!Number.isFinite(n) || n < 0 || n > 100) { window.toast?.('Percentual de rampa entre 0 e 100.', 'error'); return; }
      linha[c] = n;
    }
    try { await window.CrmMetasPainelStore.salvarRampa(linha); window.toast?.('Rampa gravada.', 'success'); setDig({ ...dig, [cod]: undefined }); onSalvo(); }
    catch (e) { window.toast?.('Não foi possível gravar a rampa: ' + e.message, 'error'); }
  };
  return (
    <Card title="Rampa do vendedor novo" sub={'% da meta cheia por trimestre de casa (padrão 30, 50, 75 e 100%); sem data de início, a rampa não se aplica · vale para a leitura de ' + ano} style={{ marginBottom: 16 }}>
      <div className="table-wrap"><table className="mp-tabela">
        <thead><tr><th>Vendedor</th><th>Início</th><th className="num">1º tri</th><th className="num">2º tri</th><th className="num">3º tri</th><th className="num">4º tri em diante</th><th/></tr></thead>
        <tbody>
          {ativos.map((v) => {
            const cod = String(v.codigo);
            return (
              <tr key={cod}>
                <td>{v.nome}</td>
                <td><input type="date" value={val(cod, 'inicio')} onChange={(e) => set(cod, 'inicio', e.target.value)} style={{ width: 150, textAlign: 'left' }} aria-label={'Início de ' + v.nome}/></td>
                {['pct_t1', 'pct_t2', 'pct_t3', 'pct_t4'].map((c) => <td key={c} className="num"><input value={val(cod, c)} onChange={(e) => set(cod, c, e.target.value)} style={{ width: 60 }} aria-label={c + ' ' + v.nome}/></td>)}
                <td><Button size="sm" disabled={!dig[cod]} onClick={() => salvar(cod)}>Gravar</Button></td>
              </tr>
            );
          })}
          {!ativos.length ? <tr><td colSpan={7} style={{ color: 'var(--fg2)' }}>Nenhum vendedor com venda ou meta.</td></tr> : null}
        </tbody>
      </table></div>
    </Card>
  );
}

Object.assign(window, { CRMMetasPainelPage });
