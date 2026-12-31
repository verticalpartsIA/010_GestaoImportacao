/* CRM › Análise › DRE (/crm/crm-analise/dre/<ano>). Cálculo em analise-dre-calc.js. docs/modulos/02_crm.md, 2.5.12. */
const DRE_MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const dreNum = (n) => (n ? Math.round(n).toLocaleString('pt-BR') : '0');
const drePct = (a, b) => (b ? (a / b * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—');
const MARGENS = [['lucroBruto', 'Margem bruta'], ['margemContribuicao', 'Margem de contribuição'], ['ebitda', 'Margem EBITDA'], ['lucroLiquido', 'Margem líquida']];

function AnaliseDre() {
  const D = window.AnaliseDreCalc;
  const anoAtual = new Date(Date.now() - 3 * 3600000).getUTCFullYear();
  const anos = Array.from({ length: anoAtual - 2025 + 1 }, (_, i) => anoAtual - i);
  const [naUrl, setNaUrl] = window.useRotaItem('crm-analise', 'dre');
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
  if (estado.carregando) return <React.Fragment>{barra}<Card title="DRE"><p style={{ fontSize: 13, margin: 0 }}>Carregando…</p></Card></React.Fragment>;
  if (estado.erro) {
    return <React.Fragment>{barra}<Card title="Não foi possível carregar a DRE">
      <p style={{ fontSize: 13 }}>{estado.erro}</p><Button onClick={carregar}>Tentar de novo</Button>
    </Card></React.Fragment>;
  }
  const b = estado.base;
  if (!b.ultimaOk) {
    return <React.Fragment>{barra}<Card title="DRE"><p style={{ fontSize: 13, margin: 0 }}>Os dados da DRE ainda não foram lidos do Omie.</p></Card></React.Fragment>;
  }

  const atual = D.calcular(b.notas, b.titulos, ano);
  const anterior = ano > 2025 ? D.calcular(b.notas, b.titulos, ano - 1) : null;
  const hoje = new Date(Date.now() - 3 * 3600000);
  /* O mês de uma nota de entrada com crédito de CBS e IBS também conta, para as colunas baterem com o total. */
  const ultimoCbsIbs = atual.cbsIbs.meses.reduce((u, m, i) => (m.debito || m.credito ? i + 1 : u), 0);
  const nMeses = ano === anoAtual ? Math.max(D.mesesAMostrar(atual.meses, hoje.getUTCMonth() + 1), ultimoCbsIbs) : 12;
  const td = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };

  return (
    <React.Fragment>
      {barra}
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '0 0 12px' }}>
        Prévia gerencial, não substitui a contabilidade. Omie lido em {new Date(b.ultimaOk.terminado_em).toLocaleString('pt-BR')}.
        {b.ultima && b.ultima.ok === false ? ' A última tentativa falhou: ' + b.ultima.erro : ''}
        {ano === anoAtual ? ' O ano está em andamento.' : ''}
      </p>
      <Card title={`DRE ${ano} (R$, sem centavos)`} style={{ marginBottom: 16 }}>
        <div className="table-wrap">
          <table className="t">
            <thead><tr>
              <th>Linha</th>
              {DRE_MESES.slice(0, nMeses).map((m) => <th key={m} style={td}>{m}</th>)}
              <th style={td}>Total</th><th style={td}>% receita líq.</th>
              {anterior ? <React.Fragment><th style={td}>Total {ano - 1}</th><th style={td}>Diferença</th></React.Fragment> : null}
            </tr></thead>
            <tbody>
              {D.LINHAS.filter((l) => l.chave !== 'cbsIbs' || atual.cbsIbs.cobrado).map((l) => (
                <tr key={l.chave} style={{ cursor: 'default', fontWeight: l.total ? 700 : 400 }}>
                  <td style={{ whiteSpace: 'nowrap' }}>{l.rotulo}</td>
                  {atual.meses.slice(0, nMeses).map((m, i) => <td key={i} style={td}>{dreNum(m[l.chave])}</td>)}
                  <td style={td}>{dreNum(atual.total[l.chave])}</td>
                  <td style={td}>{drePct(atual.total[l.chave], atual.total.receitaLiquida)}</td>
                  {anterior ? <React.Fragment><td style={td}>{dreNum(anterior.total[l.chave])}</td><td style={td}>{dreNum(atual.total[l.chave] - anterior.total[l.chave])}</td></React.Fragment> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 13, margin: '10px 0 0' }}>
          {MARGENS.map(([chave, rotulo]) => `${rotulo}: ${drePct(atual.total[chave], atual.total.receitaLiquida)}`).join(' · ')}
        </p>
      </Card>

      <Card title={`CBS e IBS ${ano} (reforma tributária, R$ sem centavos)`} style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 13, margin: '0 0 10px' }}>
          {atual.cbsIbs.cobrado
            ? 'A CBS e o IBS das notas entram na DRE, na linha "(−) CBS e IBS". PIS e COFINS deixam de existir.'
            : `Ano de teste: a CBS (0,9%) e o IBS (0,1%) vêm destacados nas notas, mas não são recolhidos e não entram no resultado. A partir de ${D.CBS_IBS_COBRADO_DESDE} entram na DRE.`}
        </p>
        <div className="table-wrap">
          <table className="t">
            <thead><tr>
              <th>Linha</th>
              {DRE_MESES.slice(0, nMeses).map((m) => <th key={m} style={td}>{m}</th>)}
              <th style={td}>Total</th>
            </tr></thead>
            <tbody>
              {[['debito', 'Destacado nas vendas, menos devoluções'], ['credito', '(−) Crédito nas notas de entrada próprias'], ['saldo', 'Saldo (a recolher, se positivo)']].map(([k, rotulo]) => (
                <tr key={k} style={{ cursor: 'default', fontWeight: k === 'saldo' ? 700 : 400 }}>
                  <td style={{ whiteSpace: 'nowrap' }}>{rotulo}</td>
                  {atual.cbsIbs.meses.slice(0, nMeses).map((m, i) => <td key={i} style={td}>{dreNum(k === 'credito' ? -m[k] : m[k])}</td>)}
                  <td style={td}>{dreNum(k === 'credito' ? -atual.cbsIbs[k] : atual.cbsIbs[k])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }}>
          O crédito lido vem só das notas que a própria empresa emite na entrada, como a importação. O crédito das compras de fornecedores nacionais não é lido, então o saldo real a recolher tende a ser menor. A alíquota e a regra de crédito para a empresa ainda precisam ser confirmadas pela contabilidade.
        </p>
      </Card>

      <Card title="O que é estimado ou ficou de fora">
        <ul style={{ fontSize: 13, margin: 0, paddingLeft: 18 }}>
          <li>Itens vendidos sem custo médio no Omie: {dreNum(atual.semCusto)} em vendas no ano. O custo deles usa o percentual salvo em Premissas ou, sem ele, o da própria linha (Serviços fica sem estimativa).</li>
          <li>IRPJ e CSLL pelo Lucro Presumido. O regime não está confirmado pela contabilidade.</li>
          <li>Impostos sobre serviços estimados em {drePct(atual.premissas.impostosServico, 2)}.</li>
          <li>Títulos em categorias sem linha na DRE: {dreNum(atual.semLinha)} no ano (não entram no resultado).</li>
          <li>Depreciação não é apurada. Lançamentos feitos só no extrato, sem título, não entram.</li>
          <li>Compra de estoque, importação, principal de empréstimo, distribuição de lucros e transferências ficam fora do resultado.</li>
        </ul>
      </Card>
    </React.Fragment>
  );
}

window.AnaliseDre = AnaliseDre;
