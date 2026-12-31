/* CRM › Análise › Premissas (/crm/crm-analise/premissas). Valem para DRE, Margem, Caixa e Auditoria.
   docs/modulos/02_crm.md, 2.5.12. */
const PREM_CAMPOS = [
  ['irpjMercadoria', 'Presunção do IRPJ sobre mercadorias'],
  ['csllMercadoria', 'Presunção da CSLL sobre mercadorias'],
  ['presuncaoServico', 'Presunção sobre serviços'],
  ['irpj', 'IRPJ'],
  ['adicionalIrpj', 'Adicional de IRPJ'],
  ['limiteTrimestre', 'Limite do trimestre sem adicional (R$)', 'valor'],
  ['csll', 'CSLL'],
  ['impostosServico', 'Impostos sobre serviços (estimativa)'],
  ['custoPecas', 'Custo de item sem custo: Peças', 'custo'],
  ['custoElevadores', 'Custo de item sem custo: Elevadores', 'custo'],
  ['custoEscadas', 'Custo de item sem custo: Escadas e esteiras', 'custo'],
];
/* Na tela, percentual; no banco, fração. */
const premParaTela = (v, tipo) => (v == null ? '' : String(tipo === 'valor' ? v : Math.round(v * 10000) / 100));
const premDaTela = (s, tipo) => {
  const t = String(s).trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || (tipo !== 'valor' && n > 100)) return undefined;
  return tipo === 'valor' ? n : n / 100;
};

function AnalisePremissas() {
  const D = window.AnaliseDreCalc;
  const ano = Number(new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 4));
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, base: null });
  const [campos, setCampos] = React.useState({});
  const [salvando, setSalvando] = React.useState(false);
  /* A prévia recalcula a DRE do ano; adiada para o controle deslizante não travar enquanto arrasta. */
  const camposAdiados = React.useDeferredValue(campos);

  const carregar = React.useCallback(() => {
    let vivo = true;
    setEstado({ carregando: true, erro: null, base: null });
    window.AnaliseStore.carregarDre(ano)
      .then((base) => {
        if (!vivo) return;
        const salvos = Object.fromEntries(base.premissas.linhas.map((l) => [l.chave, l.valor]));
        setCampos(Object.fromEntries(PREM_CAMPOS.map(([k, , tipo]) => [k, premParaTela(salvos[k], tipo)])));
        setEstado({ carregando: false, erro: null, base });
      })
      .catch((e) => { if (vivo) setEstado({ carregando: false, erro: e.message, base: null }); });
    return () => { vivo = false; };
  }, [ano]);
  React.useEffect(carregar, [carregar]);

  if (estado.carregando) return <Card title="Premissas"><p style={{ fontSize: 13, margin: 0 }}>Carregando…</p></Card>;
  if (estado.erro) {
    return <Card title="Não foi possível carregar"><p style={{ fontSize: 13 }}>{estado.erro}</p><Button onClick={carregar}>Tentar de novo</Button></Card>;
  }
  const b = estado.base;
  const observado = D.calcular(b.notas, b.titulos, ano).percentuaisCusto;
  const padrao = (k, tipo) => (tipo === 'custo'
    ? (observado[k] == null ? 'sem dado no ano' : premParaTela(observado[k]) + '% (observado no ano)')
    : premParaTela(D.PREMISSAS[k], tipo) + (tipo === 'valor' ? '' : '%'));

  const salvar = async () => {
    const valores = {};
    for (const [k, rotulo, tipo] of PREM_CAMPOS) {
      const v = premDaTela(campos[k] ?? '', tipo);
      if (v === undefined) { window.toast?.(`${rotulo}: digite um número entre 0 e 100, ou deixe vazio.`, 'error'); return; }
      valores[k] = v;
    }
    setSalvando(true);
    try {
      await window.AnaliseStore.salvarPremissas(valores);
      window.toast?.('Premissas salvas.', 'success');
      carregar();
    } catch (e) {
      window.toast?.('Não foi possível salvar: ' + e.message, 'error');
    } finally {
      setSalvando(false);
    }
  };

  const nomes = new Map(b.categorias.map((c) => [c.codigo, c.descricao]));
  const rotulos = new Map(D.LINHAS.map((l) => [l.chave, l.rotulo]));
  const ligacoes = Object.entries(D.CATEGORIAS).flatMap(([linha, cats]) => cats.filter((c) => nomes.has(c)).map((c) => ({ c, linha })))
    .concat(D.SERVICOS.filter((c) => nomes.has(c)).map((c) => ({ c, linha: 'receitaServicos' })))
    .sort((x, y) => x.c.localeCompare(y.c, 'pt-BR', { numeric: true }));
  const ultima = b.premissas.linhas.map((l) => l.atualizado_em).filter(Boolean).sort().pop();
  /* Prévia: a DRE do ano com o que está na tela agora, sem gravar. Volta às salvas logo depois. */
  const salvasAgora = Object.fromEntries(b.premissas.linhas.map((l) => [l.chave, l.valor]));
  const naTela = {};
  for (const [k, , tipo] of PREM_CAMPOS) { const v = premDaTela(camposAdiados[k] ?? '', tipo); if (v != null) naTela[k] = v; }
  let comSalvas, comTela;
  try {
    comSalvas = D.calcular(b.notas, b.titulos, ano).total;
    D.usarPremissas(naTela);
    comTela = D.calcular(b.notas, b.titulos, ano).total;
  } finally { D.usarPremissas(salvasAgora); }
  const mudou = comTela.lucroLiquido !== comSalvas.lucroLiquido;
  const padraoNum = (k, tipo) => (tipo === 'custo' ? (observado[k] == null ? 0 : observado[k] * 100) : (tipo === 'valor' ? D.PREMISSAS[k] : D.PREMISSAS[k] * 100));

  return (
    <div style={{ marginTop: 12 }}>
      <div className="av-kpis">
        <window.AVKpi rotulo={`IRPJ e CSLL estimados · ${ano}`} valor={-comTela.irpjCsll} cor="var(--av-warn-t)" sub={mudou ? 'Com o salvo: ' + window.avCurto(-comSalvas.irpjCsll) : 'Com as premissas salvas'}/>
        <window.AVKpi rotulo="Impostos sobre serviços" valor={-comTela.impostosServico} cor="var(--av-info-t)" sub={mudou ? 'Com o salvo: ' + window.avCurto(-comSalvas.impostosServico) : 'Estimativa'}/>
        <window.AVKpi rotulo="Lucro líquido do ano" valor={comTela.lucroLiquido} cor={comTela.lucroLiquido < 0 ? 'var(--av-warn-t)' : undefined}
          sub={mudou ? <window.AVVar atual={comTela.lucroLiquido} anterior={comSalvas.lucroLiquido} texto="contra o salvo"/> : 'A DRE muda enquanto você arrasta'}/>
        <window.AVKpi rotulo="Margem líquida" valor={(comTela.receitaLiquida ? comTela.lucroLiquido / comTela.receitaLiquida * 100 : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'} cor="var(--av-fg)" sub="Lucro líquido ÷ receita líquida"/>
      </div>
      <Card title="Alíquotas e percentuais" style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 13, margin: '0 0 10px' }}>
          Valem para a DRE, a Margem, o Caixa e a Auditoria. Campo vazio usa o padrão ao lado. Arraste ou digite: os números acima mostram a DRE com o que está na tela; só valem para todos depois de salvar.
          O regime de Lucro Presumido não está confirmado pela contabilidade.
        </p>
        {b.premissas.semTabela ? <p style={{ fontSize: 13, color: 'var(--vp-danger)' }}>A gravação ainda não está ligada no banco; a tela só mostra os padrões.</p> : null}
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Premissa</th><th>Valor salvo</th><th>Padrão</th></tr></thead>
            <tbody>
              {PREM_CAMPOS.map(([k, rotulo, tipo]) => (
                <tr key={k} style={{ cursor: 'default' }}>
                  <td>{rotulo}</td>
                  <td><input className="input" style={{ width: 120 }} inputMode="decimal" aria-label={rotulo} value={campos[k] ?? ''} disabled={b.premissas.semTabela}
                    onChange={(e) => setCampos((c) => ({ ...c, [k]: e.target.value }))}/>{tipo === 'valor' ? '' : ' %'}
                    {tipo === 'valor' ? null : <input type="range" min="0" max={k.startsWith('custo') || k.startsWith('presuncao') ? 100 : 50} step="0.05" aria-label={rotulo + ', controle deslizante'}
                      className="av-deslizador" disabled={b.premissas.semTabela}
                      value={premDaTela(campos[k] ?? '', tipo) == null ? padraoNum(k, tipo) : Number(String(campos[k]).replace(',', '.')) || 0}
                      onChange={(e) => setCampos((c) => ({ ...c, [k]: e.target.value }))}/>}</td>
                  <td style={{ fontSize: 13, color: 'var(--fg3)' }}>{padrao(k, tipo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 12 }}>
          <Button onClick={salvar} disabled={salvando || b.premissas.semTabela}>{salvando ? 'Salvando…' : 'Salvar premissas'}</Button>
          {ultima ? <span style={{ fontSize: 12, color: 'var(--fg3)', marginLeft: 10 }}>Última gravação: {new Date(ultima).toLocaleString('pt-BR')}</span> : null}
        </div>
      </Card>

      <Card title="Em que linha da DRE cada categoria do Omie entra">
        <p style={{ fontSize: 13, margin: '0 0 10px' }}>Só consulta. Categoria fora desta lista não entra no resultado (estoque, impostos pagos, empréstimos, lucros, transferências) ou aparece na DRE como "sem linha".</p>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Categoria</th><th>Linha da DRE</th></tr></thead>
            <tbody>
              {ligacoes.map(({ c, linha }) => (
                <tr key={c + linha} style={{ cursor: 'default' }}><td>{c} {nomes.get(c)}</td><td>{rotulos.get(linha)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

window.AnalisePremissas = AnalisePremissas;
