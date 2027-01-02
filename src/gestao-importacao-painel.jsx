/* ============================================================
   gestao-importacao-painel.jsx — Gestão Importação · Análise de Preços
   Tela de leitura, sem tabela nova: lê iv_cotacao_respostas. O Painel, que morava aqui, deu lugar a acompanhamento-compras.jsx.
   ============================================================ */

/* ---------- Análise de Preços ---------- */
/* 29/11/2026 (decisão do Gelson): a análise lê as RESPOSTAS DOS LOTES DE COTAÇÃO (a RFQ antiga saiu da tela). Agrupa por código do
   produto e compara só o preço da faixa de 1 unidade; o menor preço vale dentro da mesma moeda (nada é convertido). Só leitura. */
function GIAnalisePrecosPage() {
  const [linhas, setLinhas] = React.useState(null);
  const [erro, setErro] = React.useState(null);
  const [search, setSearch] = React.useState('');
  const ord = window.useOrdenacao();   // um `ord` só (regra de hooks): vale igual para todos os cartões; sem clique, cada um sai por menor preço

  React.useEffect(() => { window.CotacoesVarejoStore.historicoDePrecos().then(setLinhas).catch((e) => { setErro((e && e.message) || String(e)); setLinhas([]); }); }, []);

  if (linhas === null) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const A = window.AnalisePrecosCalc;
  const grupos = A.agruparPorProduto(linhas, search);
  const fmt = (v, moeda) => window.CotacoesVarejoCalc.simboloMoeda(moeda) + ' ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const fmtData = (d) => { const x = d ? new Date(d) : null; return x && !isNaN(x) ? x.toLocaleDateString('pt-BR') : '—'; };

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Importação · Gestão Importação</div>
          <h1 className="page-head__title">Análise de Preços</h1>
          <p className="page-head__sub">Preço de 1 unidade que cada fornecedor deu por produto, a partir das respostas dos lotes de cotação. O menor preço é marcado dentro da mesma moeda.</p>
        </div>
      </div>

      {erro && <div className="alert danger" style={{ marginBottom: 14 }}><Icon.warning /><div><div className="alert__title">Não consegui ler o histórico de preços</div><div className="alert__sub">{erro}</div></div></div>}

      <input className="input" style={{ marginBottom: 14 }} placeholder="Buscar por código ou descrição do produto…" value={search} onChange={(e) => setSearch(e.target.value)}/>

      {grupos.length === 0 && !erro && (
        <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--fg3)', fontSize: 13, border: '1px dashed var(--border)', borderRadius: 6 }}>
          {linhas.length === 0 ? 'Nenhuma resposta de fornecedor ainda — a análise usa os preços recebidos nos lotes de cotação.' : 'Nenhum produto encontrado.'}
        </div>
      )}

      <div className="stack" style={{ gap: 14 }}>
        {grupos.map((g) => (
          <Card key={g.codigo} title={g.codigo + (g.descricao ? ' — ' + g.descricao : '')}
            sub={g.cotacoes.length + ' cotação(ões) de 1 unidade' + (g.semPreco1un ? ' · ' + g.semPreco1un + ' resposta(s) sem preço para 1 un. (só faixas maiores)' : '')}>
            {g.cotacoes.length > 0 && (
              <div className="table-wrap">
                <table className="t">
                  <thead><tr>
                    {ord.th('fornecedor', 'Fornecedor')}{ord.th('preco', 'Preço (1 un.)')}{ord.th('prazo', 'Prazo')}{ord.th('moq', 'MOQ')}{ord.th('lote', 'Lote')}{ord.th('data', 'Data')}
                  </tr></thead>
                  <tbody>
                    {ord.aplicar(g.cotacoes, {
                      fornecedor: (c) => c.fornecedor, preco: (c) => c.preco, prazo: (c) => c.prazo, moq: (c) => c.moq, lote: (c) => c.lote,
                      data: (c) => (c.data ? new Date(c.data).getTime() : null),
                    }).map((c, i) => {
                      const menor = c.preco === g.menorPorMoeda[c.moeda];
                      return (
                        <tr key={i}>
                          <td>{c.fornecedor}{c.rodada > 1 ? <span className="small muted"> · rodada {c.rodada}</span> : null}</td>
                          <td style={{ fontWeight: menor ? 800 : 400, color: menor ? 'var(--vp-success, #0a7)' : undefined }}>{fmt(c.preco, c.moeda)}{menor ? ' · menor preço' : ''}</td>
                          <td>{c.prazo ? c.prazo + ' d' : '—'}</td>
                          <td>{c.moq ? Number(c.moq).toLocaleString('pt-BR') : '—'}</td>
                          <td className="mono">{c.lote || '—'}</td>
                          <td>{fmtData(c.data)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

window.GIAnalisePrecosPage = GIAnalisePrecosPage;
