/* CRM › Análise › Metas 2027 (/crm/crm-analise/metas). Regras em analise-metas-calc.js. docs/modulos/02_crm.md, 2.5.12.
   Só simula: as premissas mudam a conta na tela e nada é gravado. */
const mtNum = (n) => (n ? Math.round(n).toLocaleString('pt-BR') : '0');
const mtPct = (p) => (p * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
const mtTd = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
const MT_MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MT_BASE = 2026;

function MtTabela({ titulo, resumo, cabecalho, linhas, nota, children }) {
  return (
    <Card title={titulo} style={{ marginBottom: 16 }}>
      {resumo ? <p style={{ fontSize: 13, margin: '0 0 10px', fontWeight: 600 }}>{resumo}</p> : null}
      {children}
      <div className="table-wrap">
        <table className="t">
          <thead><tr>{cabecalho.map((c, i) => <th key={c} style={i ? mtTd : undefined}>{c}</th>)}</tr></thead>
          <tbody>
            {linhas.map((l) => <tr key={l.chave} style={{ cursor: 'default', fontWeight: l.forte ? 700 : 400 }}>{l.celulas.map((c, i) => <td key={i} style={i ? mtTd : { whiteSpace: 'nowrap' }}>{c}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      {nota ? <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }}>{nota}</p> : null}
    </Card>
  );
}

function MtCampo({ rotulo, valor, onChange, sufixo }) {
  return (
    <label style={{ fontSize: 12 }}>{rotulo}<br/>
      <input className="input" type="number" min="0" style={{ width: 110 }} value={valor} onChange={(e) => onChange(e.target.value)}/>{sufixo ? ' ' + sufixo : ''}
    </label>
  );
}

function AnaliseMetas() {
  const M = window.AnaliseMetasCalc;
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, base: null });
  const [ano, setAno] = React.useState(MT_BASE);
  const pct = (v) => String(Math.round(v * 100));
  const [campos, setCampos] = React.useState(() => ({
    crescimento: pct(M.PADRAO.crescimento), benchmark: '', funil: pct(M.PADRAO.pesoFunil),
    r1: pct(M.PADRAO.rampa[0]), r2: pct(M.PADRAO.rampa[1]), r3: pct(M.PADRAO.rampa[2]), r4: pct(M.PADRAO.rampa[3]),
    m1: pct(M.PADRAO.mista[0]), m2: pct(M.PADRAO.mista[1]), m3: pct(M.PADRAO.mista[2]),
  }));
  const muda = (k) => (v) => setCampos((c) => ({ ...c, [k]: v }));

  const carregar = React.useCallback(() => {
    let vivo = true;
    setEstado({ carregando: true, erro: null, base: null });
    window.AnaliseStore.carregarMetas(MT_BASE)
      .then((base) => { if (vivo) setEstado({ carregando: false, erro: null, base }); })
      .catch((e) => { if (vivo) setEstado({ carregando: false, erro: e.message, base: null }); });
    return () => { vivo = false; };
  }, []);
  React.useEffect(carregar, [carregar]);

  if (estado.carregando) return <Card title="Metas 2027"><p style={{ fontSize: 13, margin: 0 }}>Carregando…</p></Card>;
  if (estado.erro) {
    return <Card title="Não foi possível carregar"><p style={{ fontSize: 13 }}>{estado.erro}</p><Button onClick={carregar}>Tentar de novo</Button></Card>;
  }
  const b = estado.base;
  if (!b.vendas.length) return <Card title="Metas 2027"><p style={{ fontSize: 13, margin: 0 }}>Não há vendas lidas do Omie.</p></Card>;

  const vendedores = new Map(b.vendedores.map((v) => [Number(v.codigo), v.nome]));
  const clientes = new Map(b.clientes.map((c) => [Number(c.codigo), c.nome]));
  const r = M.ranking(b.vendas, ano, vendedores, clientes);
  const saz = M.sazonalidade(b.vendas, [MT_BASE - 1, MT_BASE]);
  const referencia = M.referenciaVeterano(b.vendas, clientes, MT_BASE);
  const n = (v) => (Number(v) || 0) / 100;
  const premissas = {
    crescimento: n(campos.crescimento), pesoFunil: n(campos.funil), rampa: [n(campos.r1), n(campos.r2), n(campos.r3), n(campos.r4)],
    mista: [n(campos.m1), n(campos.m2), n(campos.m3)], benchmark: campos.benchmark === '' ? referencia : Number(campos.benchmark) || 0,
  };
  const sim = M.simular({ vendas: b.vendas, propostas: b.propostas, vendedores, clientes, base: MT_BASE, premissas });
  const somaMista = Math.round((premissas.mista[0] + premissas.mista[1] + premissas.mista[2]) * 100);
  const semVendedor = r.linhas.find((l) => !l.codigo);

  return (
    <div style={{ marginTop: 12 }}>
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '0 0 12px' }}>
        Simulação para decidir as metas; nada é gravado. Base: pedidos de venda do Omie, com a mesma regra da tela Vendas e Metas
        (valor do pedido, com IPI). Os totais diferem da DRE, que usa as notas.
        {b.atualizadoEm ? ' Vendas atualizadas em ' + new Date(b.atualizadoEm).toLocaleString('pt-BR') + '.' : ''}
      </p>

      {(() => {
        const vend = new Map(b.vendedores.map((v) => [Number(v.codigo), v]));
        const fotoDe = (cod) => {
          const v = vend.get(Number(cod));
          const cols = b.colaboradores || [];
          const col = v && (cols.find((c) => v.email && String(c.email || '').toLowerCase() === String(v.email).toLowerCase())
            || cols.find((c) => String(c.nome || '').toLowerCase() === String(v.nome || '').toLowerCase()));
          return col ? col.avatar_url : null;
        };
        const top = r.linhas.slice(0, 6);
        const maior = Math.max(1, ...top.map((l) => l.total));
        return (
          <React.Fragment>
            <div className="av-kpis">
              <window.AVKpi rotulo={`Vendas da equipe · ${ano}`} valor={r.total} sub="Pedidos de venda, com IPI"/>
              <window.AVKpi rotulo="Primeiro vendedor" valor={mtPct(r.primeiro)} cor="var(--av-fg)" sub="Do total do ano"/>
              <window.AVKpi rotulo="Três primeiros" valor={mtPct(r.tresPrimeiros)} cor="var(--av-info-t)" sub="Do total do ano"/>
              <window.AVKpi rotulo="Meta da equipe para 2027" valor={sim.meta} cor="var(--av-ok-t)" sub={`Com as premissas abaixo; realizado ${MT_BASE}: ${window.avCurto(sim.realizado)}`}/>
            </div>
            <div className="av-grade av-grade--2-1">
              <Card title={`Quem mais vendeu em ${ano}`}>
                <div className="av-rank">
                  {top.map((l, i) => (
                    <div key={l.codigo || 'sem'} className="av-rank__l" style={{ animationDelay: (i * 0.08) + 's' }} title={`${l.nome}: R$ ${mtNum(l.total)}, ${l.pedidos} pedidos, ${l.clientes} clientes`}>
                      <span className="av-rank__n">{i + 1}</span>
                      <window.AVRosto nome={l.nome} foto={l.codigo ? fotoDe(l.codigo) : null} tam={i === 0 ? 56 : 44}/>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.nome}</div>
                        <div className="av-rank__b"><div style={{ width: (l.total / maior * 100) + '%', animationDelay: (0.2 + i * 0.08) + 's' }}/></div>
                      </div>
                      <div style={{ textAlign: 'right' }}><b style={{ fontVariantNumeric: 'tabular-nums' }}>{window.avCurto(l.total)}</b><div style={{ fontSize: 12, color: 'var(--av-fg3)' }}>{mtPct(l.parte)}</div></div>
                    </div>
                  ))}
                </div>
              </Card>
              <Card title="Sazonalidade">
                <window.AVCalor titulo="Peso de cada mês nas vendas do ano" colunas={MT_MESES}
                  linhas={saz.porAno.map((a) => ({ rotulo: String(a.ano), valores: a.pesos })).concat([{ rotulo: 'Sugerido', valores: saz.sugerido, forte: true }])}/>
                <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }}>Quanto mais forte o amarelo, maior o peso do mês nas vendas do ano.</p>
              </Card>
            </div>
          </React.Fragment>
        );
      })()}
      <MtTabela titulo="Ranking de vendedores"
        resumo={`Total ${mtNum(r.total)}. 1º vendedor: ${mtPct(r.primeiro)}. Três primeiros: ${mtPct(r.tresPrimeiros)}. Dez maiores clientes: ${mtPct(r.dezClientes)}.`}
        cabecalho={['Vendedor', 'Vendas (R$)', '% do total', '% acumulado', 'Pedidos', 'Ticket médio', 'Clientes', 'Vendas ao grupo']}
        linhas={r.linhas.map((l) => ({ chave: l.codigo, celulas: [l.nome, mtNum(l.total), mtPct(l.parte), mtPct(l.acumulado), l.pedidos, mtNum(l.ticket), l.clientes, mtNum(l.grupo)] }))}
        nota={semVendedor ? `Há R$ ${mtNum(semVendedor.total)} em vendas sem vendedor no ano.` : null}>
        <p style={{ margin: '0 0 10px' }}>
          <label style={{ fontSize: 13 }}>Ano{' '}
            <select className="input" value={ano} onChange={(e) => setAno(Number(e.target.value))}>
              <option value={MT_BASE}>{MT_BASE}</option><option value={MT_BASE - 1}>{MT_BASE - 1}</option>
            </select>
          </label>
        </p>
      </MtTabela>

      <MtTabela titulo={`Vendas por mês em ${ano}`} cabecalho={['Vendedor'].concat(MT_MESES)}
        linhas={r.linhas.map((l) => ({ chave: l.codigo, celulas: [l.nome].concat(l.meses.map(mtNum)) }))}/>

      <MtTabela titulo="Sazonalidade" cabecalho={['Ano'].concat(MT_MESES)}
        linhas={saz.porAno.map((a) => ({ chave: a.ano, celulas: [String(a.ano)].concat(a.pesos.map(mtPct)) }))
          .concat([{ chave: 'sug', forte: true, celulas: ['Peso sugerido'].concat(saz.sugerido.map(mtPct)) }])}
        nota="Peso sugerido: metade da média dos dois anos, metade dividido por igual. Com só dois anos de pedidos, é uma indicação fraca."/>

      <MtTabela titulo="Simulação da meta de 2027 por vendedor"
        resumo={`Equipe realizou ${mtNum(sim.realizado)} em ${MT_BASE}. Meta da equipe para 2027: ${mtNum(sim.meta)}.`}
        cabecalho={['Vendedor', `Realizado ${MT_BASE}`, 'Propostas abertas', 'Igual', 'Histórico', 'Carteira e funil', 'Mista']}
        linhas={sim.linhas.map((l) => ({ chave: l.codigo, celulas: [l.nome + (l.novo ? ' (novo)' : ''), mtNum(l.realizado), mtNum(l.abertas), mtNum(l.igual), mtNum(l.historico), mtNum(l.carteira), mtNum(l.mista)] }))
          .concat([{ chave: 'total', forte: true, celulas: ['Soma'].concat(['realizado', 'abertas', 'igual', 'historico', 'carteira', 'mista'].map((k) => mtNum(sim.somas[k]))) }])}
        nota="Equipe: sem diretoria, sem contas genéricas, sem vendas sem vendedor e sem vendas ao grupo (suposição: Escamax e VerticalParts). Entram na lista os que venderam de outubro a dezembro. Novo: menos de 9 meses desde a primeira venda conhecida; a meta dele vem da rampa sobre a referência de veterano.">
        <div className="row gap-2" style={{ flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
          <MtCampo rotulo="Crescimento" valor={campos.crescimento} onChange={muda('crescimento')} sufixo="%"/>
          <MtCampo rotulo="Veterano por mês (R$)" valor={campos.benchmark === '' ? Math.round(referencia) : campos.benchmark} onChange={muda('benchmark')}/>
          <MtCampo rotulo="Rampa meses 1–3" valor={campos.r1} onChange={muda('r1')} sufixo="%"/>
          <MtCampo rotulo="4–6" valor={campos.r2} onChange={muda('r2')} sufixo="%"/>
          <MtCampo rotulo="7–9" valor={campos.r3} onChange={muda('r3')} sufixo="%"/>
          <MtCampo rotulo="10 ou mais" valor={campos.r4} onChange={muda('r4')} sufixo="%"/>
          <MtCampo rotulo="Peso das propostas" valor={campos.funil} onChange={muda('funil')} sufixo="%"/>
          <MtCampo rotulo="Mista: histórico" valor={campos.m1} onChange={muda('m1')} sufixo="%"/>
          <MtCampo rotulo="carteira" valor={campos.m2} onChange={muda('m2')} sufixo="%"/>
          <MtCampo rotulo="igual" valor={campos.m3} onChange={muda('m3')} sufixo="%"/>
        </div>
        {somaMista !== 100 ? <p style={{ fontSize: 13, color: 'var(--vp-danger)', margin: '0 0 10px' }}>Os pesos da forma mista somam {somaMista}%, e deveriam somar 100%.</p> : null}
      </MtTabela>

      <MtTabela titulo="Meta mista de 2027 por mês" cabecalho={['Vendedor'].concat(MT_MESES)}
        linhas={sim.linhas.map((l) => ({ chave: l.codigo, celulas: [l.nome].concat(saz.sugerido.map((p) => mtNum(l.mista * p))) }))}/>
    </div>
  );
}

window.AnaliseMetas = AnaliseMetas;
