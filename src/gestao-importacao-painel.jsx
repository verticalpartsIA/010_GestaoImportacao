/* ============================================================
   gestao-importacao-painel.jsx — Gestão Importação · Painel & Análise de Preços
   Duas telas de leitura, sem tabela nova: agregam dados que já existem em
   pi_importacao / iv_cotacao_lotes / ims_importacao / embarques_importacao (e, na Análise de Preços, iv_cotacao_respostas).
   ============================================================ */

/* ---------- Painel ---------- */
function GIPainelPage() {
  const [dados, setDados] = React.useState(null);

  React.useEffect(() => {
    Promise.all([
      window.PIStore.listarTodas(),
      window.CotacoesVarejoStore.listarLotes().catch(() => null),   // RFQ = lotes de cotação (a RFQ antiga saiu da tela, 29/11/2026); null = não consegui ler (o cartão avisa, não mostra 0)
      window.IMSStore.listarTodas(),
      window.EmbarquesImportacaoStore.listarTodas(),
    ]).then(([pis, lotes, ims, embarques]) => setDados({ pis, lotes, ims, embarques })).catch(() => setDados({ pis: [], lotes: null, ims: [], embarques: [] }));
  }, []);

  if (dados === null) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;

  const { pis, lotes, ims, embarques } = dados;
  const pisAbertas = pis.filter((p) => !['Concluída', 'Cancelada'].includes(p.status));
  const valorPisAbertasPorMoeda = {};
  pisAbertas.forEach((p) => {
    const moeda = p.moeda || 'USD';
    valorPisAbertasPorMoeda[moeda] = (valorPisAbertasPorMoeda[moeda] || 0) + (Number(p.valor_total) || 0);
  });
  const subPisAbertas = Object.keys(valorPisAbertasPorMoeda).length
    ? Object.entries(valorPisAbertasPorMoeda).map(([moeda, v]) => window.PIStore.fmtMoeda(v, moeda)).join(' + ')
    : window.PIStore.fmtMoeda(0, 'USD');
  const rfqsAbertas = lotes === null ? null : window.CotacoesVarejoCalc.lotesEmAndamento(lotes);
  const imsPendentes = ims.filter((s) => s.aprovado === false && !s.arquivado);
  const imsAtrasados = ims.filter((s) => window.IMSStore.estaAtrasado(s));
  const embarquesAtivos = embarques.filter((e) => e.status_etapa !== 'Concluído' && !e.arquivado);
  const porEtapa = {};
  embarquesAtivos.forEach((e) => { porEtapa[e.status_etapa] = (porEtapa[e.status_etapa] || 0) + 1; });

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Importação · Gestão Importação</div>
          <h1 className="page-head__title">Painel</h1>
          <p className="page-head__sub">Visão geral de P.I., RFQ (lotes de cotação), IMS e Embarques.</p>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: 20 }}>
        <KPI label="P.I. abertas" value={pisAbertas.length} sub={subPisAbertas} icon="fileText"/>
        <KPI label="RFQ abertas" value={rfqsAbertas === null ? '—' : rfqsAbertas.total} sub={rfqsAbertas === null ? 'não consegui ler os lotes' : (rfqsAbertas.total ? `${rfqsAbertas.emCotacao} em cotação · ${rfqsAbertas.rascunho} rascunho` : 'nenhum lote em andamento')} icon="fileSearch"/>
        <KPI label="IMS pendentes" value={imsPendentes.length} sub={imsAtrasados.length ? `${imsAtrasados.length} atrasada(s)` : 'nenhuma atrasada'} icon="package"/>
        <KPI label="Embarques ativos" value={embarquesAtivos.length} sub="em andamento" icon="ship"/>
      </div>

      <Card title="Embarques por etapa">
        {Object.keys(porEtapa).length === 0 ? (
          <p className="small muted" style={{ textAlign: 'center', padding: '20px 0' }}>Nenhum embarque ativo.</p>
        ) : (
          <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
            {Object.entries(porEtapa).map(([etapa, n]) => (
              <div key={etapa} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: '10px 16px', minWidth: 140 }}>
                <div className="small muted">{etapa}</div>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{n}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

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

window.GIPainelPage = GIPainelPage;
window.GIAnalisePrecosPage = GIAnalisePrecosPage;
