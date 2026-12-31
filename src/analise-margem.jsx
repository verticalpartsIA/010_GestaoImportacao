/* CRM › Análise › Margem e equilíbrio (/crm/crm-analise/margem/<ano>). Cálculo em analise-dre-calc.js. docs/modulos/02_crm.md, 2.5.12. */
const mgNum = (n) => (n ? Math.round(n).toLocaleString('pt-BR') : '0');
const mgPct = (a, b) => (b ? (a / b * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—');
const mgValor = (n) => (n == null ? '—' : mgNum(n));
const mgTd = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };

function MgTabela({ titulo, cabecalho, linhas, nota }) {
  return (
    <Card title={titulo} style={{ marginBottom: 16 }}>
      <div className="table-wrap">
        <table className="t">
          <thead><tr>{cabecalho.map((c, i) => <th key={c} style={i ? mgTd : undefined}>{c}</th>)}</tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.chave} style={{ cursor: 'default', fontWeight: l.forte ? 700 : 400 }}>
                {l.celulas.map((c, i) => <td key={i} style={i ? mgTd : undefined}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {nota ? <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }}>{nota}</p> : null}
    </Card>
  );
}

function AnaliseMargem() {
  const D = window.AnaliseDreCalc;
  const anoAtual = new Date(Date.now() - 3 * 3600000).getUTCFullYear();
  const anos = Array.from({ length: anoAtual - 2025 + 1 }, (_, i) => anoAtual - i);
  const [naUrl, setNaUrl] = window.useRotaItem('crm-analise', 'margem');
  const ano = anos.includes(Number(naUrl)) ? Number(naUrl) : anoAtual;
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, base: null });

  const carregar = React.useCallback(() => {
    let vivo = true;
    setEstado({ carregando: true, erro: null, base: null });
    window.AnaliseStore.carregarDre(ano)
      .then((base) => { if (vivo) setEstado({ carregando: false, erro: null, base }); })
      .catch((e) => { if (vivo) setEstado({ carregando: false, erro: e.message, base: null }); });
    return () => { vivo = false; };
  }, [ano]);
  React.useEffect(carregar, [carregar]);

  const barra = (
    <div className="row gap-2" style={{ margin: '12px 0', alignItems: 'center' }}>
      <label style={{ fontSize: 13 }}>Ano{' '}
        <select className="input" value={ano} onChange={(e) => setNaUrl(e.target.value)}>{anos.map((a) => <option key={a} value={a}>{a}</option>)}</select>
      </label>
    </div>
  );
  if (estado.carregando) return <React.Fragment>{barra}<Card title="Margem e equilíbrio"><p style={{ fontSize: 13, margin: 0 }}>Carregando…</p></Card></React.Fragment>;
  if (estado.erro) {
    return <React.Fragment>{barra}<Card title="Não foi possível carregar">
      <p style={{ fontSize: 13 }}>{estado.erro}</p><Button onClick={carregar}>Tentar de novo</Button>
    </Card></React.Fragment>;
  }
  const b = estado.base;
  if (!b.ultimaOk) {
    return <React.Fragment>{barra}<Card title="Margem e equilíbrio"><p style={{ fontSize: 13, margin: 0 }}>Os dados ainda não foram lidos do Omie.</p></Card></React.Fragment>;
  }

  const anosVistos = ano > 2025 ? [ano - 1, ano] : [ano];
  const dres = anosVistos.map((a) => D.calcular(b.notas, b.titulos, a));
  const atual = dres[dres.length - 1];
  const anterior = dres.length > 1 ? dres[0] : null;
  const eqs = dres.map((d) => D.equilibrio(d.total));
  const margens = dres.map((d) => D.margemPorLinha(d));
  const nomes = new Map(b.categorias.map((c) => [c.codigo, c.descricao]));
  const rotulos = new Map(D.LINHAS.map((l) => [l.chave, l.rotulo]));

  const cabecalhoMargem = ['Linha de negócio'].concat(...anosVistos.map((a) => [`Receita ${a}`, `Custo ${a}`, `Margem ${a}`, `% ${a}`]));
  const linhasMargem = margens[0].map((_, i) => ({
    chave: margens[0][i].linha, forte: margens[0][i].linha === 'Total',
    celulas: [margens[0][i].linha].concat(...margens.map((m) => [mgNum(m[i].receita), mgNum(m[i].custo), mgNum(m[i].margem), mgPct(m[i].margem, m[i].receita)])),
  }));

  const indicador = (chave, rotulo, f, forte) => ({ chave, forte, celulas: [rotulo].concat(eqs.map((e) => f(e))) });
  const linhasEq = [
    indicador('rl', 'Receita líquida', (e) => mgNum(e.receitaLiquida)),
    indicador('mc', 'Margem de contribuição', (e) => mgNum(e.margemContribuicao)),
    indicador('mcp', 'Margem de contribuição (%)', (e) => mgPct(e.margemContribuicao, e.receitaLiquida)),
    indicador('df', 'Despesas fixas', (e) => mgNum(e.despesasFixas)),
    indicador('pe', 'Ponto de equilíbrio (receita líquida no ano)', (e) => mgValor(e.ponto), true),
    indicador('folga', 'Folga sobre o ponto de equilíbrio', (e) => (e.ponto == null ? '—' : mgPct(e.receitaLiquida - e.ponto, e.receitaLiquida))),
    indicador('pef', 'Ponto de equilíbrio com financeiro e não operacional', (e) => mgValor(e.pontoComFinanceiro)),
  ];

  const variacoes = anterior ? D.maioresVariacoes(anterior.total, atual.total, 10) : [];
  const despesas = Object.entries(atual.despesas).sort((x, y) => y[1].valor - x[1].valor).slice(0, 15);

  return (
    <React.Fragment>
      {barra}
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '0 0 12px' }}>
        Prévia gerencial, em R$ sem centavos. Omie lido em {new Date(b.ultimaOk.terminado_em).toLocaleString('pt-BR')}.
        {b.ultima && b.ultima.ok === false ? ' A última tentativa falhou: ' + b.ultima.erro : ''}
        {ano === anoAtual ? ' O ano está em andamento.' : ''}
      </p>
      {(() => {
        const e = eqs[eqs.length - 1], ea = eqs.length > 1 ? eqs[0] : null;
        const mcp = e.receitaLiquida ? e.margemContribuicao / e.receitaLiquida * 100 : 0;
        const folga = e.ponto == null || !e.receitaLiquida ? null : (e.receitaLiquida - e.ponto) / e.receitaLiquida * 100;
        const m = margens[margens.length - 1].filter((x) => x.linha !== 'Total' && (x.receita || x.custo));
        return (
          <React.Fragment>
            <div className="av-kpis">
              <window.AVKpi rotulo={`Margem de contribuição · ${ano}`} valor={`${mcp.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`} sub={'R$ ' + mgNum(e.margemContribuicao)}/>
              <window.AVKpi rotulo="Ponto de equilíbrio" valor={e.ponto == null ? '—' : e.ponto} sub={e.ponto == null ? 'Sem margem de contribuição positiva' : 'Receita líquida no ano'}/>
              <window.AVKpi rotulo="Despesas fixas" valor={e.despesasFixas} cor="var(--av-info-t)" sub={ea ? <window.AVVar atual={e.despesasFixas} anterior={ea.despesasFixas} texto={'contra ' + (ano - 1)} inverter/> : 'Pessoal, administrativas e outras'}/>
              <window.AVKpi rotulo="Receita líquida" valor={e.receitaLiquida} cor="var(--av-ok-t)" sub={ea ? <window.AVVar atual={e.receitaLiquida} anterior={ea.receitaLiquida} texto={'contra ' + (ano - 1)}/> : 'No ano'}/>
            </div>
            <div className="av-grade av-grade--2-1">
              <Card title={`Margem bruta por linha, ${ano}`}>
                {m.length ? <window.AVBarrasH titulo={`Margem bruta por linha de negócio em ${ano}`}
                  fmt={(v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'}
                  itens={m.map((x, i) => ({ rotulo: x.linha, valor: x.receita ? x.margem / x.receita * 100 : 0,
                    cor: ['var(--av-acc)', 'var(--av-ok)', 'var(--av-info)', 'var(--av-fg2)'][i % 4],
                    dica: [['Receita', 'R$ ' + mgNum(x.receita)], ['Custo', 'R$ ' + mgNum(x.custo)], ['Margem', 'R$ ' + mgNum(x.margem)]] }))}/>
                  : <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>Sem vendas no ano.</p>}
              </Card>
              <Card title="Acima do ponto de equilíbrio">
                {folga == null ? <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>Sem margem de contribuição positiva, não há ponto de equilíbrio.</p>
                  : <window.AVMedidor pct={folga} rotulo="da receita líquida está acima do ponto" sub={folga < 0 ? 'A receita ainda não chegou ao ponto de equilíbrio.' : null}/>}
              </Card>
            </div>
            {anterior && variacoes.length ? (
              <Card title={`O que mais mexeu no lucro, ${ano} contra ${ano - 1}`} style={{ marginBottom: 16 }}>
                <window.AVBarrasH titulo={`Linhas da DRE que mais mudaram de ${ano - 1} para ${ano}`} itens={variacoes.map((v) => ({ rotulo: rotulos.get(v.chave), valor: v.valor }))}/>
                <div className="av-legenda" style={{ marginTop: 6 }}><span><i style={{ background: 'var(--av-ok)' }}/>Ajudou o lucro</span><span><i style={{ background: 'var(--av-warn)' }}/>Atrapalhou</span></div>
              </Card>
            ) : null}
          </React.Fragment>
        );
      })()}
      <MgTabela titulo="Margem bruta por linha de negócio" cabecalho={cabecalhoMargem} linhas={linhasMargem}
        nota={`Receita de vendas menos devoluções, antes dos impostos, menos o custo médio. A linha vem da categoria da nota. Sem rateio de despesas; itens sem custo no Omie usam o percentual salvo em Premissas ou o da linha, menos em Serviços.`}/>
      <MgTabela titulo="Ponto de equilíbrio" cabecalho={['Indicador'].concat(anosVistos.map(String))} linhas={linhasEq}
        nota="Ponto de equilíbrio = despesas fixas ÷ margem de contribuição (%). Despesas fixas: pessoal, administrativas, assessorias, marketing e outros tributos."/>
      {anterior ? (
        <MgTabela titulo={`O que mais mexeu no resultado (${ano} contra ${ano - 1})`} cabecalho={['Linha da DRE', 'Variação']}
          linhas={variacoes.map((v) => ({ chave: v.chave, celulas: [rotulos.get(v.chave), mgNum(v.valor)] }))}
          nota="Valor positivo ajudou o lucro; negativo atrapalhou."/>
      ) : null}
      <MgTabela titulo={`Maiores despesas de ${ano} por categoria`}
        cabecalho={['Categoria', String(ano)].concat(anterior ? [String(ano - 1)] : [], ['Linha da DRE'])}
        linhas={despesas.map(([cat, d]) => ({
          chave: cat,
          celulas: [`${cat} ${nomes.get(cat) || ''}`, mgNum(d.valor)].concat(anterior ? [mgNum((anterior.despesas[cat] || {}).valor)] : [], [rotulos.get(d.linha)]),
        }))}/>
    </React.Fragment>
  );
}

window.AnaliseMargem = AnaliseMargem;
