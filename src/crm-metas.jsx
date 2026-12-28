/* CRM › Vendas (/crm/crm-metas) — gestão e vendedores (cada vendedor vê só o que é dele). Cálculos em crm-metas-calc.js, gráficos em crm-metas-graficos.jsx.
   Clicar num vendedor, família, estado ou dia filtra a tela inteira; vendedor, família, estado e período
   ficam na URL (?vendedor=&familia=&uf=&de=&ate=).
   Período (issue #1550): o seletor "De/Até" (pílula no topo, CMPeriodoSeletor) troca o antigo mês fixo
   por um calendário livre, com atalhos de 1 clique. "Mês atual" (de = dia 1 do mês corrente, ate = hoje) é
   o padrão e mantém os 4 KPIs de sempre + o seletor Dia/Semana/Mês; qualquer outro período mostra os 4 KPIs
   "de período" (média por dia útil, variação contra o trecho anterior, meta — só quando o range é mês(es)
   civis completo(s) — e o resultado dela) e esconde o seletor Dia/Semana/Mês, redundante com o calendário. */
const cmHoje = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const cmBR = (iso) => iso ? iso.split('-').reverse().join('/') : '';
const cmNum = (s) => window.CrmMetasCalc.parseMoeda(s);
const CM_PERIODO_MIN = '2025-01-01';
const CM_DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const CM_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

function CMKpi({ rotulo, valor, formato, delta, texto }) {
  return (
    <div className="kpi">
      <span className="kpi__stripe"/>
      <div className="kpi__label">{rotulo}</div>
      <div className="kpi__value">{valor === null ? '—' : <CMConta valor={valor} formato={formato}/>}</div>
      <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 8 }}>
        {delta !== null && delta !== undefined ? (
          <b style={{ background: delta >= 0 ? 'var(--vp-success)' : 'var(--vp-danger)', color: '#fff', padding: '2px 6px', marginRight: 6 }}>
            {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}%
          </b>
        ) : null}
        {texto}
      </div>
    </div>
  );
}

/* Grade de um mês do calendário "De/Até" (CMPeriodoSeletor). Dia fora de [CM_PERIODO_MIN, hoje] é
   desabilitado; as pontas do range ganham o círculo amarelo, o meio um fundo claro contínuo. */
function CMPeriodoMesGrade({ ano, mes, deDraft, ateDraft, hoverDia, onHover, onClicar, hoje }) {
  const primeiroDiaSemana = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const celulas = Array(primeiroDiaSemana).fill(null).concat(Array.from({ length: diasNoMes }, (_, i) => i + 1));
  const fimRange = ateDraft || hoverDia;
  return (
    <React.Fragment>
      <div className="cm-periodo-grade__semana">{CM_DIAS_SEMANA.map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="cm-periodo-grade__dias" onMouseLeave={() => onHover(null)}>
        {celulas.map((dNum, i) => {
          if (!dNum) return <span key={'v' + i}/>;
          const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
          const fora = iso < CM_PERIODO_MIN || iso > hoje;
          const ehPonta = iso === deDraft || iso === ateDraft;
          const ini = fimRange && deDraft < fimRange ? deDraft : fimRange;
          const fim = fimRange && deDraft < fimRange ? fimRange : deDraft;
          const noMeio = !ehPonta && deDraft && fimRange && iso > ini && iso < fim;
          const classes = ['cm-periodo-dia']
            .concat(fora ? ['is-fora'] : [])
            .concat(ehPonta ? ['is-ponta'] : [])
            .concat(noMeio ? ['is-meio'] : [])
            .concat(iso === hoje ? ['is-hoje'] : []).join(' ');
          return (
            <button key={iso} type="button" className={classes} disabled={fora} onClick={() => onClicar(iso)}
              onMouseEnter={() => onHover(iso)} aria-label={iso.split('-').reverse().join('/')}>{dNum}</button>
          );
        })}
      </div>
    </React.Fragment>
  );
}

/* Pílula "01/12/2026 → 25/12/2026 · Mês atual" que abre o popover do calendário "De/Até" + atalhos.
   `onAplicar(de, ate)` troca o período da tela; o calendário e os campos de data são só um rascunho
   (deDraft/ateDraft) até clicar em "Aplicar" — cancelar ou fechar fora não muda nada. */
function CMPeriodoSeletor({ de, ate, hoje, onAplicar }) {
  const C = window.CrmMetasCalc;
  const [aberto, setAberto] = React.useState(false);
  const [pos, setPos] = React.useState({ top: 0, left: 0 });
  const [deDraft, setDeDraft] = React.useState(de);
  const [ateDraft, setAteDraft] = React.useState(ate);
  const [hoverDia, setHoverDia] = React.useState(null);
  const calendarioDe = (iso) => { const d = new Date(iso + 'T12:00:00Z'); return { ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1 }; };
  const [mesVisivel, setMesVisivel] = React.useState(() => calendarioDe(ate));
  const ref = React.useRef(null), btn = React.useRef(null);
  const mesAtualIni = hoje.slice(0, 8) + '01';
  const ehPadrao = de === mesAtualIni && ate === hoje;
  const rotuloAtivo = C.rotuloPeriodo(de, ate, hoje);

  const reposicionar = () => {
    if (!btn.current) return;
    const r = btn.current.getBoundingClientRect();
    setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 608)) });
  };
  const abrirOuFechar = () => {
    if (!aberto) { setDeDraft(de); setAteDraft(ate); setMesVisivel(calendarioDe(ate)); reposicionar(); }
    setAberto(!aberto);
  };
  React.useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e) => { if (ref.current && !ref.current.contains(e.target)) setAberto(false); };
    const esc = (e) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', esc);
    window.addEventListener('scroll', reposicionar, true); window.addEventListener('resize', reposicionar);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', reposicionar, true); window.removeEventListener('resize', reposicionar); };
  }, [aberto]);

  const clicarDia = (iso) => {
    const [novoDe, novoAte] = C.clicarDataRange(deDraft, ateDraft, iso);
    setDeDraft(novoDe); setAteDraft(novoAte); setHoverDia(null);
  };
  const aplicarAtalho = (a) => { onAplicar(a.de, a.ate); setAberto(false); };
  const confirmar = () => {
    if (!deDraft) return;
    const [d, a] = deDraft <= (ateDraft || deDraft) ? [deDraft, ateDraft || deDraft] : [ateDraft || deDraft, deDraft];
    onAplicar(C.limitarData(d, CM_PERIODO_MIN, hoje), C.limitarData(a, CM_PERIODO_MIN, hoje));
    setAberto(false);
  };
  const mudarMes = (delta) => setMesVisivel((m) => { let mes = m.mes + delta, ano = m.ano; if (mes < 1) { mes = 12; ano--; } if (mes > 12) { mes = 1; ano++; } return { ano, mes }; });
  const proximoDesabilitado = mesVisivel.ano > Number(hoje.slice(0, 4)) || (mesVisivel.ano === Number(hoje.slice(0, 4)) && mesVisivel.mes >= Number(hoje.slice(5, 7)));

  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button ref={btn} type="button" className="cm-periodo-pill" aria-haspopup="dialog" aria-expanded={aberto} onClick={abrirOuFechar}>
        <b>{cmBR(de)} → {cmBR(ate)}</b>
        <span className="cm-periodo-pill__rotulo">· {rotuloAtivo}</span>
      </button>
      {aberto ? (
        <div role="dialog" aria-label="Escolher período" className="cm-periodo-pop" style={{ top: pos.top, left: pos.left }}>
          <div className="cm-periodo-pop__atalhos">
            {C.atalhosPeriodo(hoje).map((a) => (
              <button key={a.chave} type="button" className={de === a.de && ate === a.ate ? 'is-active' : ''} onClick={() => aplicarAtalho(a)}>{a.rotulo}</button>
            ))}
          </div>
          <div className="cm-periodo-pop__cal">
            <div className="row sb" style={{ marginBottom: 8 }}>
              <button type="button" className="cm-periodo-nav" aria-label="Mês anterior" onClick={() => mudarMes(-1)}>‹</button>
              <b>{CM_MESES[mesVisivel.mes - 1]} {mesVisivel.ano}</b>
              <button type="button" className="cm-periodo-nav" aria-label="Próximo mês" disabled={proximoDesabilitado} onClick={() => mudarMes(1)}>›</button>
            </div>
            <CMPeriodoMesGrade ano={mesVisivel.ano} mes={mesVisivel.mes} deDraft={deDraft} ateDraft={ateDraft} hoverDia={hoverDia}
              onHover={setHoverDia} onClicar={clicarDia} hoje={hoje}/>
            <div className="row" style={{ gap: 8, marginTop: 10 }}>
              <label className="cm-periodo-campo">De<input type="date" value={deDraft} min={CM_PERIODO_MIN} max={hoje} onChange={(e) => setDeDraft(e.target.value)}/></label>
              <label className="cm-periodo-campo">Até<input type="date" value={ateDraft || deDraft} min={CM_PERIODO_MIN} max={hoje} onChange={(e) => setAteDraft(e.target.value)}/></label>
            </div>
            <div className="row sb" style={{ marginTop: 12 }}>
              {ehPadrao ? <span/> : <button type="button" className="cm-periodo-voltar" onClick={() => aplicarAtalho({ de: mesAtualIni, ate: hoje })}>← Voltar ao mês atual</button>}
              <span className="row" style={{ gap: 8 }}>
                <Button size="sm" onClick={() => setAberto(false)}>Cancelar</Button>
                <Button size="sm" variant="primary" disabled={!deDraft} onClick={confirmar}>Aplicar</Button>
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </span>
  );
}

/* O cadastro de metas (antes um modal aqui, botão "Metas") foi para a aba Cadastro da tela Metas
   (/crm/crm-automacao/cadastro, crm-metas-painel.jsx) em 27/12/2026 — docs/modulos/02_crm.md, 2.7.12. */

function CRMMetasPage() {
  const C = window.CrmMetasCalc;
  /* Quem não está em window.VpValores.PODEM vê os R$ desta tela borrados (decisão do Gelson, 28/12/2026):
     fmtMoney() é para um valor sozinho (vira o selo borrado de verdade, CSS incluso); window.VpValores.fmt()
     é para quando o valor entra dentro de um texto (não dá pra misturar string com um componente React). */
  const fmtMoney = (v) => (window.VpValores.eu() ? fmtBRL(v) : <window.VpValores.Oculto/>);
  const hoje = cmHoje();
  const mesAtualIni = hoje.slice(0, 8) + '01';
  const anoHoje = Number(hoje.slice(0, 4)), mesHoje = Number(hoje.slice(5, 7));
  const [estado, setEstado] = React.useState({ carregando: true });
  const [tipo, setTipo] = window.useRouteTab('crm-metas', 'mes', ['dia', 'semana', 'mes']);
  const [lendo, setLendo] = React.useState(false);
  const [fVend, setFVend] = window.useQueryParam('vendedor', '');
  const [fFam, setFFam] = window.useQueryParam('familia', '');
  const [fUf, setFUf] = window.useQueryParam('uf', '');
  const [fDia, setFDia] = React.useState('');
  /* Período (issue #1550): lido da URL (?de=&ate=), sem padrão fixo no próprio useQueryParam (o padrão
     muda todo dia, é "hoje" — por isso é resolvido aqui, não no hook). Vazio/inválido cai no mês atual;
     fora de [2025-01-01, hoje] é travado pra dentro; de > ate troca a ordem. */
  const [fDeBruto, setFDeBruto] = window.useQueryParam('de', '');
  const [fAteBruto, setFAteBruto] = window.useQueryParam('ate', '');
  const deValido = C.limitarData(fDeBruto || mesAtualIni, CM_PERIODO_MIN, hoje);
  const ateValido = C.limitarData(fAteBruto || hoje, CM_PERIODO_MIN, hoje);
  const [de, ate] = deValido <= ateValido ? [deValido, ateValido] : [ateValido, deValido];
  const modoMesAtual = de === mesAtualIni && ate === hoje;
  const refVisiveis = React.useRef([]);
  /* A troca de período reescreve só o caminho da URL: os filtros são recolocados. */
  const mudarPeriodo = (k) => {
    const filtros = window.location.search;
    setFDia('');
    setTipo(k);
    if (filtros) window.history.replaceState(window.history.state, '', window.location.pathname + filtros);
  };
  /* Trocar o período (seletor De/Até, issue #1550): limpa só o dia selecionado (vendedor, família e
     estado continuam). "Mês atual" exato some da URL (?de=&ate= vazios), o resto fica explícito. */
  const aplicarPeriodo = (novoDe, novoAte) => {
    const ehPadrao = novoDe === mesAtualIni && novoAte === hoje;
    setFDeBruto(ehPadrao ? '' : novoDe);
    setFAteBruto(ehPadrao ? '' : novoAte);
    setFDia('');
  };
  const escolher = (cod) => { setFVend(String(fVend) === String(cod) ? '' : String(cod)); document.querySelector('.main')?.scrollTo?.({ top: 0, behavior: 'smooth' }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const semAcao = () => {};

  const carregar = React.useCallback(async () => {
    try {
      const modo = await window.CrmMetasStore.acesso();
      if (!modo) { setEstado({ semAcesso: true }); return; }
      setEstado({ modo, dados: await window.CrmMetasStore.carregar(de, ate, hoje) });
    } catch (e) { setEstado({ erro: e.message }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoje, de, ate]);
  React.useEffect(() => { carregar(); }, [carregar]);

  const cabeca = (sub, acoes) => (
    <div className="page-head">
      <div className="page-head__l">
        <div className="page-head__eyebrow"><span className="vp-rule"/>CRM · Vendas</div>
        <h1 className="page-head__title">Vendas</h1>
        <p className="page-head__sub">{sub}</p>
      </div>
      <div className="page-head__r">{acoes}</div>
    </div>
  );
  const aviso = (texto) => <div className="page">{cabeca('', null)}<Card><div style={{ padding: 24, color: 'var(--fg2)' }}>{texto}</div></Card></div>;
  if (estado.carregando) return aviso('Carregando…');
  if (estado.semAcesso) return aviso('Esta tela é da gestão e dos vendedores. O vendedor entra quando o e-mail do login é o mesmo do cadastro de vendedor no Omie.');
  if (estado.erro) return aviso('Não foi possível carregar as vendas: ' + estado.erro);

  const { recebimentos, vendas, itens, clientes, produtos, vendedores, metas, metasFuturas, colaboradores, atualizadoEm } = estado.dados;
  const cli = new Map(clientes.map((c) => [Number(c.codigo), c]));
  const fam = new Map(produtos.map((p) => [Number(p.codigo_produto), p.familia]));
  const vend = new Map(vendedores.map((v) => [Number(v.codigo), v]));
  const nomeVend = (cod) => vend.get(Number(cod))?.nome || (cod && cod !== 'sem' ? 'Vendedor ' + cod : 'Sem vendedor');
  const fotoDe = (cod) => {
    const v = vend.get(Number(cod));
    const col = v && (colaboradores.find((c) => v.email && String(c.email || '').toLowerCase() === v.email)
      || colaboradores.find((c) => String(c.nome || '').toLowerCase() === String(v.nome || '').toLowerCase()));
    return col?.avatar_url || null;
  };
  const grupoDe = (i) => C.grupoFamilia(fam.get(Number(i.codigo_produto)));
  const ufDe = (v) => cli.get(Number(v.codigo_cliente))?.uf || '';

  /* Vendedor: o banco já devolve só o que é dele; não há filtro nem ranking de equipe. */
  const gestao = estado.modo !== 'vendedor';
  const meus = gestao ? [] : vendedores.map((v) => String(v.codigo));
  const foco = gestao ? fVend : meus[0] || '';
  const f = { vend: gestao ? fVend : '', fam: fFam, uf: fUf, dia: fDia };
  const validas = vendas.filter(C.valida);
  /* Cada gráfico aplica os filtros dos outros e ignora o da própria dimensão, para dar para trocar a escolha. */
  const cortar = (ignorar, semDia) => C.filtrar(validas, itens, semDia ? { ...f, dia: '' } : f, grupoDe, ufDe, ignorar);
  const base = cortar(null, true);
  /* Período escolhido inteiro (Hero, KPIs "de período", recebido, melhor produto) — independe do
     seletor Dia/Semana/Mês, que só existe (e só se aplica) dentro do "Mês atual". */
  const doPeriodoTotal = C.entre(base.vendas, [de, ate]);
  const deHoje = C.entre(base.vendas, [hoje, hoje]);
  const ontem = C.soma(C.entre(base.vendas, [C.diaUtilAnterior(hoje), C.diaUtilAnterior(hoje)]));
  const [compIni, compFim] = C.periodoAnterior(de, ate);
  const vHoje = C.soma(deHoje), vPeriodo = C.soma(doPeriodoTotal), vAnterior = C.soma(C.entre(base.vendas, [compIni, compFim]));
  /* A meta não conta a venda a empresa do grupo (C.contaNaMeta): "Vendido" segue inteiro, e tudo o que se compara
     com a meta usa `vMeta`. */
  const semGrupo = (l) => l.filter((v) => !v.grupo);
  const vMeta = C.soma(semGrupo(doPeriodoTotal));
  /* Dentro do "Mês atual", Dia/Semana/Mês (+ clique num dia da curva) continua recortando mais fino;
     num período livre (calendário) o recorte já é o próprio [de, ate] — não tem granularidade extra,
     só o clique num dia da curva quando ela está em escala diária. */
  const noPeriodo = (r) => C.entre(r.vendas, fDia ? [fDia, fDia] : (modoMesAtual ? C.periodo(hoje, tipo) : [de, ate]));
  const tudo = cortar(null);
  const rankingPeriodo = noPeriodo(tudo);
  const itensDe = (lista, fonte) => {
    const ids = new Set(lista.map((v) => Number(v.codigo_pedido)));
    return fonte.filter((i) => ids.has(Number(i.codigo_pedido)));
  };

  /* Meta: sempre por (ano, mes) — "Mês atual" lê o mês de `hoje`; um período de mês(es) civis fechado(s)
     soma a meta de cada mês coberto (mesesCompletosPeriodo); recorte parcial no meio do mês não tem como
     somar meta nenhuma (fica "sem meta para recorte parcial", nunca um valor pró-rata inventado). */
  const metaDoMes = (ano, mesN, t, chave) => Number(metas.find((m) => m.ano === ano && m.mes === mesN && m.tipo === t && m.chave === chave)?.valor || 0);
  const meta = (t, chave) => metaDoMes(anoHoje, mesHoje, t, chave);
  const mesesFechados = C.mesesCompletosPeriodo(de, ate);
  const somaMetaMeses = (t, chave) => mesesFechados.reduce((s, m) => s + metaDoMes(m.ano, m.mes, t, chave), 0);
  const metaIndisponivel = !modoMesAtual && !mesesFechados.length;
  const metaDoVendedor = (cod) => (modoMesAtual ? meta('vendedor', cod) : (mesesFechados.length ? somaMetaMeses('vendedor', cod) : 0));
  const metaFamilia = (g) => (!gestao || fVend || fUf ? 0 : (modoMesAtual ? meta('familia', g) : (mesesFechados.length ? somaMetaMeses('familia', g) : 0)));
  /* Meta que faz sentido para o filtro: a do vendedor ou a da família; combinados ou por estado, nenhuma. */
  const metaTotal = metaIndisponivel ? 0
    : !gestao ? (fUf || fFam ? 0 : meus.reduce((s, c) => s + metaDoVendedor(c), 0))
    : fUf || (fVend && fFam) ? 0 : fVend ? metaDoVendedor(String(fVend)) : fFam ? metaFamilia(fFam) : (modoMesAtual ? meta('total', '') : somaMetaMeses('total', ''));
  /* Desafio (meta esticada): mesma dimensão da meta oficial; família e estado não têm. */
  const desafioNoPeriodo = (chave) => (metaIndisponivel ? 0 : modoMesAtual ? meta('desafio', chave) : somaMetaMeses('desafio', chave));
  const desafio = fFam || fUf ? null : C.desafioDe(vMeta, !gestao ? meus.reduce((s, c) => s + desafioNoPeriodo(c), 0) : desafioNoPeriodo(fVend ? String(fVend) : ''), metaTotal);
  /* Quem não está em window.VpValores.PODEM vê os valores em R$ desta tela borrados (decisão do Gelson,
     28/12/2026) — VpValores.fmt() já decide sozinho, não precisa checar aqui. */
  const textoMeta = 'meta ' + window.VpValores.fmt(metaTotal) + (desafio ? ' · desafio ' + window.VpValores.fmt(desafio.valor) : '');
  const restantes = C.diasUteisRestantes(hoje);
  const falta = Math.max(0, metaTotal - vMeta);
  const pct = metaTotal > 0 ? Math.round((vMeta / metaTotal) * 100) : null;
  /* Mês sem meta: quando começa a próxima, na mesma dimensão do filtro (empresa ou um vendedor). */
  const proxima = modoMesAtual && !(metaTotal > 0) && !fFam && !fUf
    ? (gestao && !fVend ? C.proximaMeta(metasFuturas, anoHoje, mesHoje, 'total', '') : C.proximaMeta(metasFuturas, anoHoje, mesHoje, 'vendedor', String(foco))) : null;
  const textoProxima = proxima ? 'a meta começa em ' + String(proxima.mes).padStart(2, '0') + '/' + proxima.ano + ': ' + window.VpValores.fmt(proxima.valor) : '';
  const diasUteisNoPeriodo = C.diasUteisPeriodo(de, ate);
  const serieAcumulada = C.acumuladoPeriodo(metaTotal > 0 ? semGrupo(base.vendas) : base.vendas, de, ate);
  const ritmoSerie = C.ritmoMeta(metaTotal, de, ate);
  const { granularidade, pontos } = C.agruparSerie(serieAcumulada, ritmoSerie, de, ate);

  const semFam = cortar('fam');
  const famTodas = C.entre(semFam.vendas, fDia ? [fDia, fDia] : [de, ate]);
  const famPeriodo = C.GRUPOS.some((g) => metaFamilia(g) > 0) ? semGrupo(famTodas) : famTodas;
  const porFamilia = Object.fromEntries(C.GRUPOS.map((g) => [g, 0]));
  /* Transparência das famílias reais do Omie dentro de cada grupo (tooltip da rosca, issue #1539) —
     grupoFamilia() não muda, isso só mostra o que entrou ali pra gestão decidir uma regra futura com dados reais. */
  const porFamiliaDetalhe = Object.fromEntries(C.GRUPOS.map((g) => [g, []]));
  itensDe(famPeriodo, semFam.itens).forEach((i) => {
    const g = grupoDe(i);
    porFamilia[g] += Number(i.valor_total) || 0;
    porFamiliaDetalhe[g].push({ familia: fam.get(Number(i.codigo_produto)), valor: Number(i.valor_total) || 0 });
  });
  const totalFam = Object.values(porFamilia).reduce((a, b) => a + b, 0);
  const dicaFamilia = (g) => {
    const { topo, resto } = C.familiasDoGrupo(porFamiliaDetalhe[g]);
    if (!topo.length) return null;
    return [g + ' — famílias do Omie:'].concat(topo.map((t) => (t.familia || '(Sem família)') + ': ' + window.VpValores.fmt(t.valor, { decimals: 2 })))
      .concat(resto ? ['e mais ' + resto] : []);
  };

  const semVend = noPeriodo(cortar('vend'));
  const rVend = C.ranking(semVend, (v) => v.vendedor_codigo || 'sem').map((r, i) => {
    const cod = String(r.chave);
    const mostraMeta = (modoMesAtual ? tipo === 'mes' : true) && !fDia && !fFam && !fUf;
    const m = mostraMeta ? metaDoVendedor(cod) : 0;
    const dele = semVend.filter((v) => String(v.vendedor_codigo || 'sem') === cod);
    const n = C.compras(dele);
    return {
      id: cod, pos: i + 1, nome: nomeVend(r.chave), valor: r.valor,
      sub: n + ' venda(s)' + (m > 0 ? ' · ' + Math.round((C.soma(semGrupo(dele)) / m) * 100) + '% da meta' : ''),
      foto: <CMRosto nome={nomeVend(r.chave)} foto={fotoDe(r.chave)} tam={i === 0 ? 76 : i < 3 ? 60 : 40} onClick={() => escolher(cod)}/>,
    };
  });
  const itensPeriodo = itensDe(rankingPeriodo, tudo.itens);
  const rCli = C.ranking(rankingPeriodo, (v) => v.codigo_cliente).slice(0, 8).map((r) => ({
    id: r.chave, nome: cli.get(Number(r.chave))?.nome || 'Cliente ' + r.chave, valor: r.valor,
    sub: C.compras(rankingPeriodo.filter((v) => v.codigo_cliente === r.chave)) + ' compra(s)',
    dica: () => {
      const dele = rankingPeriodo.filter((v) => v.codigo_cliente === r.chave);
      const prod = C.ranking(itensDe(dele, tudo.itens), (i) => i.codigo).slice(0, 3).map((p) => p.ref.descricao || p.chave);
      return [cli.get(Number(r.chave))?.nome || String(r.chave), ufDe(dele[0]) + ' · ' + window.VpValores.fmt(r.valor, { decimals: 2 }), 'Mais comprados:'].concat(prod);
    },
  }));
  const rProd = C.ranking(itensPeriodo, (i) => i.codigo, (i) => i.quantidade).slice(0, 8).map((r) => ({
    id: r.chave, nome: r.ref.descricao || r.chave, valor: r.valor, sub: r.chave + ' · ' + r.extra.toLocaleString('pt-BR') + ' un.',
  }));
  const semUf = cortar('uf');
  const mapaVendas = C.entre(semUf.vendas, fDia ? [fDia, fDia] : [de, ate]);
  const porUF = C.ranking(mapaVendas, ufDe).map((r) => ({ ...r, vendas: mapaVendas.filter((v) => ufDe(v) === r.chave) }));

  /* A lista mostra também o que não soma: as pendentes, para a gestão poder liberar, e os pedidos que só entregam
     ou repetem uma venda já contada, com o selo dizendo qual. */
  const comPendentes = C.filtrar(vendas.filter((v) => C.valida({ ...v, pendente: false, fora_motivo: null })), itens, f, grupoDe, ufDe);
  const lista = noPeriodo(comPendentes)
    .sort((a, b) => b.data_venda.localeCompare(a.data_venda) || Number(b.valor_total) - Number(a.valor_total));
  const familiasDa = (v) => [...new Set(itens.filter((i) => Number(i.codigo_pedido) === Number(v.codigo_pedido)).map(grupoDe))].join(', ');

  const titulosDe = new Map();
  (recebimentos || []).forEach((t) => titulosDe.set(t.numero_pedido, (titulosDe.get(t.numero_pedido) || []).concat(t)));
  const recebimentoDe = (v) => C.recebimento(titulosDe.get(v.numero_pedido) || [], hoje);
  /* Proposta em partes: os títulos são do número do pedido, contados uma vez. */
  const recebidoPeriodo = C.soma([...new Set(doPeriodoTotal.map((v) => v.numero_pedido))], (n) => C.recebimento(titulosDe.get(n) || [], hoje).recebido);

  /* Destaque do topo: a equipe, ou o vendedor escolhido. */
  const posicao = gestao && fVend ? rVend.findIndex((r) => r.id === String(fVend)) + 1 : 0;
  /* Bloco da meta no destaque: os que mais venderam no período, com o próprio alvo quando há. */
  const topoVendedores = !gestao || foco ? [] : C.ranking(doPeriodoTotal, (v) => v.vendedor_codigo || 'sem').slice(0, 4).map((r) => {
    const m = fFam || fUf ? 0 : metaDoVendedor(String(r.chave));
    const conta = C.soma(semGrupo(doPeriodoTotal.filter((v) => String(v.vendedor_codigo || 'sem') === String(r.chave))));
    return { cod: String(r.chave), nome: nomeVend(r.chave), valor: r.valor, fracao: m > 0 ? conta / m : (vPeriodo > 0 ? r.valor / vPeriodo : 0), meta: m };
  });
  const chips = [
    gestao && fVend && ['Vendedor: ' + nomeVend(fVend), () => setFVend('')],
    fFam && ['Família: ' + fFam, () => setFFam('')],
    fUf && ['Estado: ' + fUf, () => setFUf('')],
    fDia && ['Dia: ' + cmBR(fDia), () => setFDia('')],
  ].filter(Boolean);

  const totalProposta = C.totalPorProposta(vendas);
  const linhaDaVenda = (v) => {
    const r = recebimentos ? recebimentoDe(v) : null;
    const daProposta = totalProposta.get(v.numero_pedido);
    return {
      id: v.codigo_pedido, iso: v.data_venda, data: cmBR(v.data_venda), proposta: v.numero_pedido,
      cliente: cli.get(Number(v.codigo_cliente))?.nome || '', vendedor: nomeVend(v.vendedor_codigo), familia: familiasDa(v),
      valor: Number(v.valor_total), recebimento: r ? r.rotulo : '', tom: r ? r.tom : 'neutral', pendente: v.pendente, fora: C.seloFora(v), pagamento: C.seloPagamento(v, daProposta), permuta: C.permutaDoEnvio(v, daProposta), grupo: !!v.grupo,
      rosto: <CMRosto nome={nomeVend(v.vendedor_codigo)} foto={fotoDe(v.vendedor_codigo)} tam={28} onClick={gestao ? () => escolher(String(v.vendedor_codigo || 'sem')) : semAcao}/>,
    };
  };
  /* Exporta o que a lista está mostrando (com os filtros e a ordem das colunas). Quem não vê valor na tela
     (window.VpValores) também não leva o valor no CSV — senão o borrão da tela não valeria nada. */
  const exportar = () => {
    const vb = window.VpValores;
    const linhas = [['Data', 'Proposta', 'Cliente', 'Vendedor', 'Família', 'Valor', 'Pendente', 'Fora da conta', 'Empresa do grupo', 'Pagamento', 'Valor em permuta', 'Recebimento']].concat(refVisiveis.current.map((l) => [
      l.data, l.proposta, l.cliente, l.vendedor, l.familia, vb.eu() ? l.valor.toFixed(2).replace('.', ',') : vb.PLACEHOLDER_TXT, l.pendente ? 'sim' : '', l.fora, l.grupo ? 'sim' : '', l.pagamento, l.pagamento && l.permuta ? (vb.eu() ? l.permuta.toFixed(2).replace('.', ',') : vb.PLACEHOLDER_TXT) : '', l.recebimento]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([C.csv(linhas)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'vendas-' + de + '-a-' + ate + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const atualizar = async () => {
    setLendo(true);
    try {
      const r = await window.CrmMetasStore.sincronizar(C.mais(hoje, -3));
      window.toast?.(r.incompleto ? 'Leitura parcial do Omie; atualize de novo.' : 'Vendas atualizadas');
      await carregar();
    } catch (e) { window.toast?.('Falha ao ler o Omie: ' + e.message, 'error'); }
    setLendo(false);
  };
  /* Marcar/liberar pendente atualiza o estado local (C.aplicarPendente) em vez de recarregar vendas,
     clientes e produtos inteiros de novo. Se o UPDATE falhar, só avisa por toast (sem recarregar nada):
     o estado local fica como estava, igual ao banco, que não foi alterado. */
  const pendente = async (v) => {
    const novo = !v.pendente;
    try {
      await window.CrmMetasStore.marcarPendente(v, novo);
      setEstado((e) => ({ ...e, dados: { ...e.dados, vendas: C.aplicarPendente(e.dados.vendas, v, novo) } }));
    } catch (e) { window.toast?.(e.message, 'error'); }
  };

  const rotuloPeriodoTexto = modoMesAtual ? 'no mês' : 'no período';
  const nomePeriodo = fDia ? 'em ' + cmBR(fDia) : modoMesAtual ? { dia: 'hoje', semana: 'na semana', mes: 'no mês' }[tipo] : 'de ' + cmBR(de) + ' a ' + cmBR(ate);
  const textoPermuta = C.textoPermuta(doPeriodoTotal, (v) => window.VpValores.fmt(v, { decimals: 2 }));
  const textoGrupo = C.textoGrupo(doPeriodoTotal, (v) => window.VpValores.fmt(v, { decimals: 2 }));
  const textoHero = fDia ? 'vendido em ' + cmBR(fDia) : modoMesAtual ? 'vendido no mês' : 'vendido de ' + cmBR(de) + ' a ' + cmBR(ate);
  return (
    <div className="page">
      {cabeca(
        atualizadoEm ? 'Lido do Omie em ' + new Date(atualizadoEm).toLocaleString('pt-BR') + (gestao ? ' · clique num rosto, família, estado ou dia para filtrar' : ' · aqui aparecem só as suas vendas') : 'As vendas ainda não foram lidas do Omie.',
        <React.Fragment>
          <CMPeriodoSeletor de={de} ate={ate} hoje={hoje} onAplicar={aplicarPeriodo}/>
          {gestao ? <Button disabled={lendo} onClick={atualizar}>{lendo ? 'Lendo o Omie…' : 'Atualizar'}</Button> : null}
          <Button onClick={exportar}>Exportar</Button>
        </React.Fragment>
      )}
      {de < '2026-11-01' ? (
        <div className="cm-periodo-aviso">Os recebimentos do Omie foram sincronizados a partir de novembro/2026 — em vendas mais antigas, uma proposta com parcela paga pode aparecer "Incompleto" mesmo quitada, ou mostrar menos títulos do que o Omie realmente tem.</div>
      ) : null}
      <div className="cm-heroi" data-testid="cm-heroi">
        <CMOndas nivel={pct === null ? 0.25 : Math.min(1, pct / 100)}/>
        <div className="cm-heroi__c cm-entra" key={(foco || 'equipe') + de + ate}>
          {foco ? <CMRosto nome={nomeVend(foco)} foto={fotoDe(foco)} tam={108} onClick={gestao ? () => setFVend('') : semAcao}/> : null}
          <div>
            <div style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '.1em' }}>
              {foco ? nomeVend(foco) + (posicao ? ' · ' + posicao + 'º no ranking' : '') : 'Equipe comercial'}
            </div>
            <div className="cm-heroi__num"><CMConta valor={vPeriodo} formato={fmtMoney}/></div>
            <div style={{ fontSize: 13 }}>{textoHero}{pct !== null ? ' · ' + pct + '% da meta' : ''}</div>
            {textoPermuta ? <div style={{ fontSize: 13 }} data-testid="cm-permuta">{textoPermuta}</div> : null}
            {textoGrupo ? <div style={{ fontSize: 13 }} data-testid="cm-grupo">{textoGrupo}</div> : null}
            {gestao && fVend ? <button type="button" className="cm-chip" style={{ marginTop: 8, color: '#fff' }} onClick={() => setFVend('')}>← Toda a equipe</button> : null}
          </div>
          <div className="cm-heroi__med">
            {recebimentos && !fFam ? <div><b><CMConta valor={recebidoPeriodo} formato={fmtMoney}/></b><span>recebido em parcelas quitadas</span></div> : null}
            <div><b><CMConta valor={C.compras(doPeriodoTotal)} formato={(v) => Math.round(v)}/></b><span>vendas</span></div>
            <div><b><CMConta valor={new Set(doPeriodoTotal.map((v) => v.codigo_cliente)).size} formato={(v) => Math.round(v)}/></b><span>clientes</span></div>
            <div><b><CMConta valor={doPeriodoTotal.length ? vPeriodo / C.compras(doPeriodoTotal) : 0} formato={fmtMoney}/></b><span>venda média</span></div>
            {window.CMHeroiMeta ? <CMHeroiMeta meta={metaTotal} desafio={desafio} vendido={vMeta} periodo={rotuloPeriodoTexto} propria={!!foco} topo={topoVendedores} onEscolher={escolher}
              ritmo={modoMesAtual ? C.diasUteis(hoje) : null} semMeta={textoProxima || (metaIndisponivel ? 'sem meta para recorte parcial' : 'sem meta cadastrada ' + rotuloPeriodoTexto)}/> : null}
          </div>
        </div>
      </div>
      {chips.length ? (
        <div className="cm-chips">
          <small style={{ color: 'var(--fg3)' }}>Filtrando:</small>
          {chips.map(([nome, tirar]) => <button key={nome} type="button" className="cm-chip" onClick={tirar}>{nome} ✕</button>)}
          <Button size="sm" onClick={() => { setFVend(''); setFFam(''); setFUf(''); setFDia(''); }}>Limpar tudo</Button>
        </div>
      ) : null}
      <div className="grid-4" style={{ marginBottom: 16 }}>
        {modoMesAtual ? (
          <React.Fragment>
            <CMKpi rotulo="Vendido hoje" valor={vHoje} formato={fmtMoney} delta={C.variacao(vHoje, ontem)} texto={C.compras(deHoje) + ' proposta(s)'}/>
            <CMKpi rotulo="Vendido no mês" valor={vPeriodo} formato={fmtMoney} delta={C.variacao(vPeriodo, vAnterior)} texto="contra o mesmo trecho do mês anterior"/>
            <CMKpi rotulo="Meta atingida" valor={pct} formato={(v) => Math.round(v) + '%'} texto={metaTotal > 0 ? textoMeta : textoProxima || 'sem meta para este filtro'}/>
            <CMKpi rotulo="Falta vender" valor={metaTotal > 0 ? falta : null} formato={fmtMoney} texto={metaTotal > 0 ? window.VpValores.fmt(falta / restantes) + ' por dia útil' : proxima ? 'sem meta neste mês' : (gestao ? 'cadastre na tela Metas' : 'sem meta lançada')}/>
          </React.Fragment>
        ) : (
          <React.Fragment>
            <CMKpi rotulo="Média por dia útil" valor={diasUteisNoPeriodo > 0 ? vPeriodo / diasUteisNoPeriodo : null} formato={fmtMoney}
              texto={diasUteisNoPeriodo + ' dia(s) útil(eis) · ' + C.compras(doPeriodoTotal) + ' venda(s)'}/>
            <CMKpi rotulo="Vendido no período" valor={vPeriodo} formato={fmtMoney} delta={C.variacao(vPeriodo, vAnterior)} texto={'contra ' + cmBR(compIni) + ' a ' + cmBR(compFim)}/>
            <CMKpi rotulo="Meta atingida" valor={pct} formato={(v) => Math.round(v) + '%'}
              texto={metaIndisponivel ? 'sem meta para recorte parcial' : metaTotal > 0 ? textoMeta : 'sem meta para este período'}/>
            <CMKpi rotulo="Resultado da meta" valor={metaIndisponivel || metaTotal <= 0 ? null : Math.abs(vMeta - metaTotal)}
              formato={(v) => (vMeta - metaTotal >= 0 ? 'Superou em ' : 'Faltou ') + window.VpValores.fmt(v)}
              texto={metaIndisponivel ? 'sem meta para recorte parcial' : metaTotal > 0 ? 'meta ' + window.VpValores.fmt(metaTotal) : (gestao ? 'cadastre na tela Metas' : 'sem meta lançada')}/>
          </React.Fragment>
        )}
      </div>
      {window.CMForecast ? (
        <CMForecast validas={validas} de={de} ate={ate} fimMeta={modoMesAtual && window.CrmMetasPainelCalc ? window.CrmMetasPainelCalc.fimMes(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7))) : ate} hoje={hoje} gestao={gestao} meus={meus}
          metaEmpresa={metaIndisponivel ? 0 : (modoMesAtual ? meta('total', '') : somaMetaMeses('total', ''))}
          desafioEmpresa={gestao ? desafioNoPeriodo('') : 0} desafioDoVendedor={desafioNoPeriodo} proximaDe={modoMesAtual ? (cod) => C.proximaMeta(metasFuturas, anoHoje, mesHoje, 'vendedor', String(cod)) : null}
          metaDoVendedor={metaDoVendedor} metaIndisponivel={metaIndisponivel} proxima={fVend || fFam || fUf ? '' : textoProxima} nomeVend={nomeVend} fotoDe={fotoDe} vendedores={vendedores}/>
      ) : null}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16, marginBottom: 16 }}>
        <Card title={modoMesAtual ? 'Curva do mês' : 'Curva do período'} sub={(granularidade === 'dia' ? 'passe o mouse; clique num dia' : 'passe o mouse') + (metaTotal > 0 && textoGrupo ? ' · sem as empresas do grupo, como a meta' : '')}>
          <CMCurva pontos={pontos} granularidade={granularidade} diaSel={fDia}
            onDia={granularidade === 'dia' ? (iso) => setFDia(fDia === iso ? '' : iso) : null}/>
        </Card>
        <Card title="Famílias" sub="clique para filtrar a tela">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))', gap: 8 }}>
            {C.GRUPOS.map((g) => <CMRosca key={g} nome={g} real={porFamilia[g]} meta={metaFamilia(g)} parte={totalFam ? porFamilia[g] / totalFam : 0}
              ativo={fFam === g} onClick={() => setFFam(fFam === g ? '' : g)} dicaLinhas={dicaFamilia(g)}/>)}
          </div>
        </Card>
      </div>
      {modoMesAtual ? (
        <div className="seg" style={{ display: 'inline-flex', marginBottom: 12 }}>
          {[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, n]) => <button key={k} className={tipo === k && !fDia ? 'is-active' : ''} onClick={() => mudarPeriodo(k)}>{n}</button>)}
        </div>
      ) : null}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, alignItems: 'start', marginBottom: 16 }}>
        {gestao ? (
          <Card title="Ranking de vendedores" sub={'clique no rosto · ' + nomePeriodo}>
            {rVend.length ? <CMPodio itens={rVend.slice(0, 3)} ativo={fVend} onClick={(v) => escolher(v.id)}/> : null}
            {rVend.length > 3 || !rVend.length ? <CMLinhas itens={rVend.slice(3)} max={rVend[0]?.valor || 0} ativo={fVend} onClick={(r) => escolher(r.id)}/> : null}
          </Card>
        ) : null}
        <Card title="Ranking de clientes" sub={'maiores compras ' + nomePeriodo}><CMLinhas itens={rCli} max={rCli[0]?.valor || 0}/></Card>
        <Card title="Ranking de produtos" sub={'por valor, ' + nomePeriodo}><CMLinhas itens={rProd} max={rProd[0]?.valor || 0}/></Card>
      </div>
      <Card title="Vendas por estado" sub={'UF do cliente' + (fDia ? ', ' + nomePeriodo : ', ' + rotuloPeriodoTexto)} style={{ marginBottom: 16 }}>
        <CMMapa porUF={porUF} itens={semUf.itens} cli={cli} sel={fUf} onFiltrar={setFUf}
          periodoDo={fDia ? 'em ' + cmBR(fDia) : rotuloPeriodoTexto} periodoRotulo={fDia ? 'em ' + cmBR(fDia) : rotuloPeriodoTexto}/>
      </Card>
      <CMTabela titulo={'Vendas ' + nomePeriodo} comRecebimento={!!recebimentos} refVisiveis={refVisiveis}
        linhas={lista.map(linhaDaVenda)} onPendente={gestao ? (id) => pendente(lista.find((v) => v.codigo_pedido === id)) : null}/>
    </div>
  );
}
window.CRMMetasPage = CRMMetasPage;
