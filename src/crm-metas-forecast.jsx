/* CRM › Vendas (/crm/crm-metas) — bloco "Contribuição para a meta" por vendedor (docs/modulos/02_crm.md, 2.7.12).
   Regras em crm-metas-painel-calc.js; propostas abertas lidas por CrmMetasPainelStore.propostasAbertas().
   O vendedor logado vê só a própria linha, sem ranking e sem a meta da empresa (a RLS já não entrega a meta total). */
const CMF_COR = { 0: '#F5C400', 1: '#1F6FEB', 2: '#2E9E4F', 3: '#E8590C', 4: '#8E44AD', 5: '#00838F', 6: '#6D4C41', 7: '#C2185B' };

function CMForecast({ validas, de, ate, fimMeta, hoje, gestao, meus, metaEmpresa, metaDoVendedor, metaIndisponivel, desafioEmpresa, desafioDoVendedor, proximaDe, proxima, nomeVend, fotoDe, vendedores }) {
  const P = window.CrmMetasPainelCalc;
  const C = window.CrmMetasCalc;
  const [lidas, setProp] = React.useState({ carregando: true, lista: null });
  const [janela, setJanela] = window.useQueryParam('propostas', P ? P.JANELA_PADRAO : '90');
  React.useEffect(() => {
    let vivo = true;
    window.CrmMetasPainelStore.propostasAbertas()
      .then((lista) => { if (vivo) setProp({ carregando: false, lista }); })
      .catch((e) => { console.warn('[crm-forecast] propostas:', e.message); if (vivo) setProp({ carregando: false, lista: null }); });
    return () => { vivo = false; };
  }, []);
  if (!P || !C) return null;

  /* A meta não conta a venda a empresa do grupo: o bloco inteiro é sem ela, e a linha do topo diz quanto ficou de fora. */
  const todasPeriodo = validas.filter((v) => v.data_venda >= de && v.data_venda <= ate);
  const noPeriodo = todasPeriodo.filter((v) => !v.grupo);
  const doGrupo = C.soma(todasPeriodo.filter((v) => v.grupo));
  const abertas = lidas.lista ? P.propostasNaJanela(lidas.lista, hoje, janela) : null;
  const prop = { carregando: lidas.carregando, lista: abertas ? abertas.dentro : null };
  const total = noPeriodo.reduce((s, v) => s + (Number(v.valor_total) || 0), 0);
  const porVend = new Map();
  noPeriodo.forEach((v) => {
    const k = v.vendedor_codigo == null ? 'sem' : String(v.vendedor_codigo);
    porVend.set(k, (porVend.get(k) || 0) + (Number(v.valor_total) || 0));
  });
  const codigos = gestao
    ? [...new Set([...porVend.keys(), ...vendedores.map((v) => String(v.codigo)).filter((c) => metaDoVendedor(c) > 0 || (proximaDe && proximaDe(c)))])]
    : meus;
  /* "Mês atual" mostra as vendas até hoje (ate = hoje), mas a meta vale até o fim do mês: a projeção e a falta
     por dia útil usam `fimMeta` (último dia do mês) quando a tela o informa. */
  const fim = fimMeta && fimMeta > ate ? fimMeta : ate;
  const duTotal = C.diasUteisPeriodo(de, fim);
  const ateHoje = hoje < fim ? hoje : fim;
  const duPassados = hoje < de ? 0 : C.diasUteisPeriodo(de, ateHoje);
  const duRestantes = Math.max(0, duTotal - duPassados);
  const abertasPor = new Map();
  (prop.lista || []).forEach((o) => {
    const k = o.vendedor_codigo == null ? 'sem' : String(o.vendedor_codigo);
    abertasPor.set(k, (abertasPor.get(k) || 0) + (Number(o.valor_total) || 0));
  });
  const totalAbertas = [...abertasPor.values()].reduce((s, x) => s + x, 0);
  const linhas = codigos.map((cod) => {
    const vendido = porVend.get(cod) || 0;
    const metaP = cod === 'sem' ? 0 : metaDoVendedor(cod);
    const falta = metaP > 0 ? Math.max(0, metaP - vendido) : null;
    return {
      cod, nome: nomeVend(cod), vendido, metaP,
      desafio: cod === 'sem' || !desafioDoVendedor ? null : C.desafioDe(vendido, desafioDoVendedor(cod), metaP),
      proxima: cod === 'sem' || metaP > 0 || !proximaDe ? null : proximaDe(cod),
      pctMeta: metaP > 0 ? vendido / metaP : null,
      contrib: gestao && metaEmpresa > 0 ? vendido / metaEmpresa : null,
      partic: total > 0 ? vendido / total : null,
      projecao: duPassados ? vendido / duPassados * duTotal : null,
      faltaDia: falta != null && duRestantes ? falta / duRestantes : null,
      cob: prop.lista ? P.cobertura(abertasPor.get(cod) || 0, metaP, vendido) : null,
      abertas: abertasPor.get(cod) || 0,
    };
  }).sort((a, b) => (gestao ? b.vendido - a.vendido : 0));
  const pct = (x) => (x == null ? '—' : (x * 100).toFixed(1).replace('.', ',') + '%');
  /* window.VpValores.fmt() já decide sozinho se borra (decisão do Gelson, 28/12/2026) — isto vale para
     toda a tabela de vendedores abaixo, que só usa brl(). */
  const brl = (x) => (x == null ? '—' : window.VpValores.fmt(x));
  const cobEmpresa = gestao && prop.lista ? P.cobertura(totalAbertas, metaEmpresa, total) : null;
  const semMeta = metaIndisponivel ? 'sem meta para recorte parcial' : 'sem meta';
  const corDe = (i) => CMF_COR[i % 8];
  const desafioEmp = gestao ? C.desafioDe(total, desafioEmpresa, metaEmpresa) : null;
  const nomeados = linhas.filter((l) => l.cod !== 'sem');
  return (
    <Card title="Contribuição para a meta" sub="projeção = vendido ÷ dias úteis passados × dias úteis do período (ritmo, não funil)" style={{ marginBottom: 16 }}>
      <div data-testid="cm-forecast">
        {gestao ? (
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13 }}>
              <div><span style={{ color: 'var(--fg2)' }}>Meta da empresa:</span> <b>{metaEmpresa > 0 ? window.VpValores.fmt(metaEmpresa) : semMeta}</b>{desafioEmp ? <span style={{ color: 'var(--fg2)' }} data-testid="cm-forecast-desafio"> · desafio {window.VpValores.fmt(desafioEmp.valor)} ({pct(desafioEmp.pct)})</span> : null}{metaEmpresa > 0 || !proxima ? null : <span style={{ color: 'var(--fg2)' }}> ({proxima})</span>}</div>
              <div><span style={{ color: 'var(--fg2)' }}>Vendido{doGrupo > 0 ? ' que conta para a meta' : ''}:</span> <b>{window.VpValores.fmt(total)}</b>{doGrupo > 0 ? <span style={{ color: 'var(--fg2)' }} data-testid="cm-forecast-grupo"> (+ {window.VpValores.fmt(doGrupo)} de empresas do grupo, fora da meta)</span> : null}</div>
              {cobEmpresa ? <div><span style={{ color: 'var(--fg2)' }}>Cobertura do que falta:</span> <span className={'mp-selo mp-f-' + cobEmpresa.k}>{cobEmpresa.x == null ? cobEmpresa.nome : cobEmpresa.x.toFixed(1).replace('.', ',') + 'x · ' + cobEmpresa.nome}</span></div> : null}
            </div>
            {metaEmpresa > 0 ? (
              <div>
                <div className="mp-empilhada" title="parte de cada vendedor até a meta da empresa">
                  {nomeados.map((l, i) => <div key={l.cod} style={{ width: Math.min(100, l.contrib * 100) + '%', background: corDe(i) }} title={l.nome + ': ' + pct(l.contrib)}/>)}
                  {porVend.get('sem') ? <div style={{ width: Math.min(100, porVend.get('sem') / metaEmpresa * 100) + '%', background: '#9E9E9E' }} title={'Sem vendedor: ' + pct(porVend.get('sem') / metaEmpresa)}/> : null}
                </div>
                <div style={{ fontSize: 11, color: 'var(--fg2)' }}>Falta para a meta da empresa: <b>{window.VpValores.fmt(Math.max(0, metaEmpresa - total))}</b></div>
              </div>
            ) : null}
          </div>
        ) : null}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 13, marginBottom: 10 }} data-testid="cm-propostas-abertas">
          <label style={{ color: 'var(--fg2)' }}>Propostas abertas, emitidas em <CMJanelaPropostas valor={janela} onChange={setJanela}/></label>
          <b>{prop.lista ? (prop.lista.length + ' · ' + window.VpValores.fmt(totalAbertas)) : prop.carregando ? 'carregando…' : 'não apurado'}</b>
          <span style={{ color: 'var(--fg2)' }}>à parte, sem somar{abertas && abertas.fora.length ? ' · mais antigas, fora da cobertura: ' + abertas.fora.length + ' · ' + window.VpValores.fmt(abertas.valorFora) : ''}</span>
        </div>
        <div className="table-wrap">
          <table className="mp-tabela">
            <thead><tr>
              <th>Vendedor</th><th className="num">Vendido</th><th className="num">Meta própria</th><th className="num">% da meta</th>
              {gestao ? <th className="num">Contribuição</th> : null}{gestao ? <th className="num">Participação</th> : null}
              <th className="num">Projeção</th><th className="num">Falta por dia útil</th><th>Cobertura</th>
            </tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.cod}>
                  <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {gestao && l.cod !== 'sem' ? <span style={{ width: 10, height: 10, background: corDe(nomeados.indexOf(l)), display: 'inline-block' }}/> : null}
                    {l.cod === 'sem' ? 'Sem vendedor' : <CMRosto nome={l.nome} foto={fotoDe(l.cod)} tam={24} onClick={() => {}}/>}
                    {l.cod === 'sem' ? null : l.nome}</span></td>
                  <td className="num">{brl(l.vendido)}</td>
                  <td className="num">{l.metaP > 0 ? brl(l.metaP) : l.proxima ? <span className="cm-futura">{brl(Number(l.proxima.valor))}</span> : semMeta}
                    {l.desafio ? <small className="cm-desafio">desafio {brl(l.desafio.valor)}</small> : null}
                    {l.proxima ? <small className="cm-desafio">a partir de {String(l.proxima.mes).padStart(2, '0')}/{l.proxima.ano}</small> : null}</td>
                  <td className="num">{l.pctMeta == null ? '—' : pct(l.pctMeta)}{l.desafio ? <small className="cm-desafio">{pct(l.desafio.pct)} do desafio</small> : null}</td>
                  {gestao ? <td className="num">{pct(l.contrib)}</td> : null}
                  {gestao ? <td className="num">{pct(l.partic)}</td> : null}
                  <td className="num">{brl(l.projecao)}</td>
                  <td className="num">{l.faltaDia == null ? '—' : brl(l.faltaDia)}</td>
                  <td>{l.cob ? <span className={'mp-selo mp-f-' + l.cob.k}>{l.cob.x == null ? l.cob.nome : l.cob.x.toFixed(1).replace('.', ',') + 'x · ' + l.cob.nome}</span> : (prop.carregando ? '…' : 'não apurado')}</td>
                </tr>
              ))}
              {!linhas.length ? <tr><td colSpan={9} style={{ color: 'var(--fg2)' }}>Nenhuma venda nem meta de vendedor no período.</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 8 }}>Cobertura = propostas abertas do Omie, no prazo escolhido acima, ÷ o que falta da meta. Não é probabilidade e não entra na projeção. Propostas feitas só no hub ficam de fora (não têm o código de vendedor do Omie).{linhas.some((l) => l.desafio) ? ' % da meta, contribuição e cobertura usam a meta; o desafio é só a referência acima dela.' : ''}{linhas.some((l) => l.proxima) ? ' Em cinza: meta que ainda não começou; ela não entra em conta nenhuma deste mês.' : ''}</div>
      </div>
    </Card>
  );
}
/* Prazo de emissão das propostas abertas que entram na cobertura (Vendas e Metas usam o mesmo, em ?propostas=). */
function CMJanelaPropostas({ valor, onChange }) {
  const P = window.CrmMetasPainelCalc;
  const atual = P.JANELAS.some(([k]) => k === String(valor)) ? String(valor) : P.JANELA_PADRAO;
  return (
    <select value={atual} onChange={(e) => onChange(e.target.value)} aria-label="Prazo das propostas abertas" style={{ padding: '3px 6px', font: 'inherit' }}>
      {P.JANELAS.map(([k, nome]) => <option key={k} value={k}>{k === '0' ? 'qualquer data' : 'até ' + nome}</option>)}
    </select>
  );
}

/* Destaque do topo de Vendas: a meta do período e quem mais vendeu (no lugar do produto que mais vendeu, que
   continua no ranking de produtos). Sem meta, mostra as vendas por vendedor e quando a meta começa. `ritmo`: dias
   úteis do mês ({ total, passados }), para a marca de "deveria estar aqui". */
function CMHeroiMeta({ meta, desafio, vendido, periodo, propria, topo, onEscolher, ritmo, semMeta }) {
  const pct = meta > 0 ? vendido / meta : null;
  const p100 = (x) => Math.round(x * 100) + '%';
  const marca = pct != null && ritmo && ritmo.total ? Math.min(1, ritmo.passados / ritmo.total) : null;
  return (
    <div className="cm-hmeta" data-testid="cm-heroi-meta">
      <div className="cm-hmeta__rot">{propria ? 'Meta própria ' : 'Meta '}{periodo}</div>
      {pct != null ? (
        <React.Fragment>
          <div className="cm-hmeta__num">{p100(pct)} <small>de {window.VpValores.fmt(meta)}</small></div>
          <div className="cm-hmeta__barra">
            <div style={{ width: Math.min(100, pct * 100) + '%' }}/>
            {marca != null ? <i style={{ left: marca * 100 + '%' }} title={'ritmo: ' + p100(marca) + ' dos dias úteis já passaram'}/> : null}
          </div>
          <div className="cm-hmeta__sub">{vendido >= meta ? 'meta batida, ' + window.VpValores.fmt(vendido - meta) + ' acima' : 'faltam ' + window.VpValores.fmt(meta - vendido)}</div>
          {desafio ? <div className="cm-hmeta__desafio" data-testid="cm-heroi-desafio">desafio: {p100(desafio.pct)} de {window.VpValores.fmt(desafio.valor)}{desafio.falta > 0 ? ' · faltam ' + window.VpValores.fmt(desafio.falta) : ' · batido'}</div> : null}
        </React.Fragment>
      ) : <div className="cm-hmeta__sub">{semMeta}</div>}
      {topo.length ? (
        <div className="cm-hmeta__lista">
          {topo.map((v) => (
            <button key={v.cod} type="button" onClick={() => onEscolher(v.cod)} title={'Ver só ' + v.nome}>
              <span className="cm-hmeta__nome">{v.nome}</span>
              <span className="cm-hmeta__val">{window.VpValores.fmt(v.valor)}</span>
              <span className="cm-hmeta__pct">{p100(v.fracao)} {v.meta > 0 ? 'da meta' : 'do total'}</span>
              <span className="cm-hmeta__mini"><i style={{ width: Math.min(100, v.fracao * 100) + '%' }}/></span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
Object.assign(window, { CMForecast, CMHeroiMeta, CMJanelaPropostas });
