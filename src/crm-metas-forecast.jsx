/* CRM › Vendas (/crm/crm-metas) — bloco "Contribuição para a meta" por vendedor (docs/modulos/02_crm.md, 2.7.12).
   Regras em crm-metas-painel-calc.js; propostas abertas lidas por CrmMetasPainelStore.propostasAbertas().
   O vendedor logado vê só a própria linha, sem ranking e sem a meta da empresa (a RLS já não entrega a meta total). */
const CMF_COR = { 0: '#F5C400', 1: '#1F6FEB', 2: '#2E9E4F', 3: '#E8590C', 4: '#8E44AD', 5: '#00838F', 6: '#6D4C41', 7: '#C2185B' };

function CMForecast({ validas, de, ate, fimMeta, hoje, gestao, meus, metaEmpresa, metaDoVendedor, metaIndisponivel, nomeVend, fotoDe, vendedores }) {
  const P = window.CrmMetasPainelCalc;
  const C = window.CrmMetasCalc;
  const [prop, setProp] = React.useState({ carregando: true, lista: null });
  React.useEffect(() => {
    let vivo = true;
    window.CrmMetasPainelStore.propostasAbertas()
      .then((lista) => { if (vivo) setProp({ carregando: false, lista }); })
      .catch((e) => { console.warn('[crm-forecast] propostas:', e.message); if (vivo) setProp({ carregando: false, lista: null }); });
    return () => { vivo = false; };
  }, []);
  if (!P || !C) return null;

  const noPeriodo = validas.filter((v) => v.data_venda >= de && v.data_venda <= ate);
  const total = noPeriodo.reduce((s, v) => s + (Number(v.valor_total) || 0), 0);
  const porVend = new Map();
  noPeriodo.forEach((v) => {
    const k = v.vendedor_codigo == null ? 'sem' : String(v.vendedor_codigo);
    porVend.set(k, (porVend.get(k) || 0) + (Number(v.valor_total) || 0));
  });
  const codigos = gestao
    ? [...new Set([...porVend.keys(), ...vendedores.map((v) => String(v.codigo)).filter((c) => metaDoVendedor(c) > 0)])]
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
  const brl = (x) => (x == null ? '—' : fmtBRL(x));
  const cobEmpresa = gestao && prop.lista ? P.cobertura(totalAbertas, metaEmpresa, total) : null;
  const semMeta = metaIndisponivel ? 'sem meta para recorte parcial' : 'sem meta';
  const corDe = (i) => CMF_COR[i % 8];
  const nomeados = linhas.filter((l) => l.cod !== 'sem');
  return (
    <Card title="Contribuição para a meta" sub="projeção = vendido ÷ dias úteis passados × dias úteis do período (ritmo, não funil)" style={{ marginBottom: 16 }}>
      <div data-testid="cm-forecast">
        {gestao ? (
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13 }}>
              <div><span style={{ color: 'var(--fg2)' }}>Meta da empresa:</span> <b>{metaEmpresa > 0 ? fmtBRL(metaEmpresa) : semMeta}</b></div>
              <div><span style={{ color: 'var(--fg2)' }}>Vendido:</span> <b>{fmtBRL(total)}</b></div>
              <div><span style={{ color: 'var(--fg2)' }}>Propostas abertas (à parte, sem somar):</span> <b>{prop.lista ? (prop.lista.length + ' · ' + fmtBRL(totalAbertas)) : prop.carregando ? 'carregando…' : 'não apurado'}</b></div>
              {cobEmpresa ? <div><span style={{ color: 'var(--fg2)' }}>Cobertura do que falta:</span> <span className={'mp-selo mp-f-' + cobEmpresa.k}>{cobEmpresa.x == null ? cobEmpresa.nome : cobEmpresa.x.toFixed(1).replace('.', ',') + 'x · ' + cobEmpresa.nome}</span></div> : null}
            </div>
            {metaEmpresa > 0 ? (
              <div>
                <div className="mp-empilhada" title="parte de cada vendedor até a meta da empresa">
                  {nomeados.map((l, i) => <div key={l.cod} style={{ width: Math.min(100, l.contrib * 100) + '%', background: corDe(i) }} title={l.nome + ': ' + pct(l.contrib)}/>)}
                  {porVend.get('sem') ? <div style={{ width: Math.min(100, porVend.get('sem') / metaEmpresa * 100) + '%', background: '#9E9E9E' }} title={'Sem vendedor: ' + pct(porVend.get('sem') / metaEmpresa)}/> : null}
                </div>
                <div style={{ fontSize: 11, color: 'var(--fg2)' }}>Falta para a meta da empresa: <b>{fmtBRL(Math.max(0, metaEmpresa - total))}</b></div>
              </div>
            ) : null}
          </div>
        ) : null}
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
                  <td className="num">{l.metaP > 0 ? brl(l.metaP) : semMeta}</td>
                  <td className="num">{l.pctMeta == null ? '—' : pct(l.pctMeta)}</td>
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
        <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 8 }}>Cobertura = propostas abertas do Omie ÷ o que falta da meta. Não é probabilidade e não entra na projeção. Propostas feitas só no hub ficam de fora (não têm o código de vendedor do Omie).</div>
      </div>
    </Card>
  );
}
window.CMForecast = CMForecast;
