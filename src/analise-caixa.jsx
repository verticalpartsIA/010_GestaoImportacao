/* CRM › Análise › Caixa (/crm/crm-analise/caixa/<ano>). Cálculo em analise-caixa-calc.js. docs/modulos/02_crm.md, 2.5.12. */
const cxNum = (n) => (n ? Math.round(n).toLocaleString('pt-BR') : '0');
const cxTd = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
const CX_MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function AnaliseCaixa() {
  const C = window.AnaliseCaixaCalc;
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const anoAtual = Number(hoje.slice(0, 4));
  const anos = Array.from({ length: anoAtual - 2025 + 1 }, (_, i) => anoAtual - i);
  const [naUrl, setNaUrl] = window.useRotaItem('crm-analise', 'caixa');
  const ano = anos.includes(Number(naUrl)) ? Number(naUrl) : anoAtual;
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, base: null });

  const carregar = React.useCallback(() => {
    let vivo = true;
    setEstado({ carregando: true, erro: null, base: null });
    window.AnaliseStore.carregarCaixa(ano)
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
  if (estado.carregando) return <React.Fragment>{barra}<Card title="Caixa"><p style={{ fontSize: 13, margin: 0 }}>Carregando…</p></Card></React.Fragment>;
  if (estado.erro) {
    return <React.Fragment>{barra}<Card title="Não foi possível carregar">
      <p style={{ fontSize: 13 }}>{estado.erro}</p><Button onClick={carregar}>Tentar de novo</Button>
    </Card></React.Fragment>;
  }
  const b = estado.base;
  if (!b.ultimaOk) {
    return <React.Fragment>{barra}<Card title="Caixa"><p style={{ fontSize: 13, margin: 0 }}>Os dados ainda não foram lidos do Omie.</p></Card></React.Fragment>;
  }

  const anosVistos = ano > 2025 ? [ano - 1, ano] : [ano];
  const contas = Object.fromEntries(b.contas.map((c) => [c.codigo, c.entra_caixa]));
  const pontes = anosVistos.map((a) => C.ponte(b.notas, b.titulos, a));
  const caixas = anosVistos.map((a) => C.caixaPorMes(b.lancamentos, contas, a, hoje));
  const soma = (l) => l.reduce((s, v) => s + v, 0);
  const atual = pontes[pontes.length - 1];
  const caixaAtual = caixas[caixas.length - 1];
  const chaves = [['lucro'], ['notas'], ['cmv'], ['estimativas'], ...C.GRUPOS].map((g) => g[0])
    .filter((k) => pontes.some((p) => p.linhas.some((l) => l.chave === k)));
  const linha = (p, k) => p.linhas.find((l) => l.chave === k);
  const nMeses = ano === anoAtual ? C.mesesAMostrar(atual.titulosPorMes, Number(hoje.slice(5, 7))) : 12;

  return (
    <React.Fragment>
      {barra}
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '0 0 12px' }}>
        Prévia gerencial, em R$ sem centavos. Omie lido em {new Date(b.ultimaOk.terminado_em).toLocaleString('pt-BR')}.
        {b.ultima && b.ultima.ok === false ? ' A última tentativa falhou: ' + b.ultima.erro : ''}
        {ano === anoAtual ? ' O ano está em andamento.' : ''}
      </p>
      {(() => {
        const lucro = (linha(atual, 'lucro') || {}).valor || 0;
        const banco = soma(caixaAtual);
        const outros = banco - atual.saldoTitulos;
        const ant = pontes.length > 1 ? { banco: soma(caixas[0]), lucro: (linha(pontes[0], 'lucro') || {}).valor || 0 } : null;
        const passos = atual.linhas.filter((l) => l.chave !== 'lucro');
        return (
          <React.Fragment>
            <div className="av-kpis">
              <window.AVKpi rotulo={`Lucro líquido da DRE · ${ano}`} valor={lucro} sub={ant ? <window.AVVar atual={lucro} anterior={ant.lucro} texto={'contra ' + (ano - 1)}/> : 'Prévia gerencial'}/>
              <window.AVKpi rotulo="Saldo dos títulos do ano" valor={atual.saldoTitulos} cor="var(--av-info-t)" sub="A receber menos a pagar, pela emissão"/>
              <window.AVKpi rotulo="Quanto os bancos variaram" valor={banco} cor={banco < 0 ? 'var(--av-warn-t)' : 'var(--av-ok-t)'} sub={ant ? <window.AVVar atual={banco} anterior={ant.banco} texto={'contra ' + (ano - 1)}/> : 'Até hoje'}/>
              <window.AVKpi rotulo="Prazos e lançamentos no extrato" valor={outros} cor="var(--av-fg)" sub="Diferença entre bancos e títulos"/>
            </div>
            <Card title={`Do lucro ao banco, ${ano}`} style={{ marginBottom: 16 }}>
                <window.AVBarrasH titulo={`Passos da ponte do lucro ao dinheiro em ${ano}`} itens={[
                  { rotulo: 'Lucro líquido', valor: lucro, cor: 'var(--av-acc)' },
                  ...passos.map((l) => ({ rotulo: l.rotulo.replace(/ \(.*\)$/, ''), valor: l.valor, dica: [[l.rotulo, 'R$ ' + cxNum(l.valor)]] })),
                  { rotulo: 'Variação dos bancos', valor: banco, cor: 'var(--av-info)' },
                ]}/>
                <div className="av-legenda" style={{ marginTop: 6 }}><span><i style={{ background: 'var(--av-ok)' }}/>Põe dinheiro</span><span><i style={{ background: 'var(--av-warn)' }}/>Tira dinheiro</span></div>
            </Card>
            <Card title={`Mês a mês em ${ano}`} style={{ marginBottom: 16 }}>
              <window.AVColunas titulo={`Saldo dos títulos e variação dos bancos por mês em ${ano}`} rotulos={CX_MESES.slice(0, nMeses)} series={[
                { nome: 'Saldo dos títulos emitidos', cor: 'var(--av-acc)', valores: atual.titulosPorMes.slice(0, nMeses) },
                { nome: 'Variação dos bancos', cor: 'var(--av-info)', valores: caixaAtual.slice(0, nMeses) },
              ]}/>
            </Card>
          </React.Fragment>
        );
      })()}
      <Card title="Do lucro ao dinheiro" style={{ marginBottom: 16 }}>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Passo</th>{anosVistos.map((a) => <th key={a} style={cxTd}>{a}</th>)}</tr></thead>
            <tbody>
              {chaves.map((k) => (
                <tr key={k} style={{ cursor: 'default', fontWeight: k === 'lucro' ? 700 : 400 }}>
                  <td>{pontes.map((p) => linha(p, k)).find(Boolean).rotulo}</td>
                  {pontes.map((p, i) => <td key={i} style={cxTd}>{cxNum((linha(p, k) || {}).valor)}</td>)}
                </tr>
              ))}
              <tr style={{ cursor: 'default', fontWeight: 700 }}>
                <td>Saldo dos títulos do ano (a receber menos a pagar, pela emissão)</td>
                {pontes.map((p, i) => <td key={i} style={cxTd}>{cxNum(p.saldoTitulos)}</td>)}
              </tr>
              <tr style={{ cursor: 'default' }}>
                <td>Prazos, títulos em aberto e lançamentos feitos direto no extrato</td>
                {pontes.map((p, i) => <td key={i} style={cxTd}>{cxNum(soma(caixas[i]) - p.saldoTitulos)}</td>)}
              </tr>
              <tr style={{ cursor: 'default', fontWeight: 700 }}>
                <td>Quanto o saldo dos bancos variou</td>
                {caixas.map((c, i) => <td key={i} style={cxTd}>{cxNum(soma(c))}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }}>
          A variação é a soma do que entrou e saiu das contas que contam como caixa, até hoje. Não mostra o saldo de cada conta.
          Esta ponte não separa o efeito dos prazos: para isso faltam os saldos de clientes, fornecedores e estoque no início e no fim do ano.
        </p>
      </Card>
      <Card title={`Tabela mês a mês em ${ano}`}>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th></th>{CX_MESES.slice(0, nMeses).map((m) => <th key={m} style={cxTd}>{m}</th>)}<th style={cxTd}>Total</th></tr></thead>
            <tbody>
              {[['Saldo dos títulos emitidos', atual.titulosPorMes], ['Variação dos bancos', caixaAtual]].map(([rotulo, v]) => (
                <tr key={rotulo} style={{ cursor: 'default' }}>
                  <td style={{ whiteSpace: 'nowrap' }}>{rotulo}</td>
                  {v.slice(0, nMeses).map((x, i) => <td key={i} style={cxTd}>{cxNum(x)}</td>)}
                  <td style={cxTd}>{cxNum(soma(v))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </React.Fragment>
  );
}

window.AnaliseCaixa = AnaliseCaixa;
