/* CRM › Análise (/crm/crm-analise): DRE e Borderô, só para Gelson e Diego (analise-acesso.js + analise_pode()).
   docs/modulos/02_crm.md, 2.5.12. O Borderô está em analise-bordero.jsx (visual de vidro e tema claro/escuro em analise-vidro.jsx e styles/analise-vidro.css), a DRE em analise-dre.jsx e Margem e equilíbrio em analise-margem.jsx, o Caixa em analise-caixa.jsx, a Auditoria em analise-auditoria.jsx, as Metas em analise-metas.jsx e as Premissas em analise-premissas.jsx; as demais abas dizem que ainda não têm dados. */
const ANALISE_ABAS = [
  { key: 'bordero', label: 'Borderô', desc: 'Emitido, recebido e pago no dia, semana, mês e ano, e o previsto para o próximo dia útil.' },
  { key: 'dre', label: 'DRE', desc: 'Resultado por competência, mês a mês, o ano atual contra o anterior.' },
  { key: 'margem', label: 'Margem e equilíbrio', desc: 'Margem por linha de negócio e ponto de equilíbrio.' },
  { key: 'caixa', label: 'Caixa', desc: 'Por que o lucro não é o dinheiro no banco: ponte para os títulos e para o saldo.' },
  { key: 'auditoria', label: 'Auditoria HUB × Omie', desc: 'Pontos para decidir: montadores, clientes com obra e vencidos, embarques e entregas.' },
  { key: 'metas', label: 'Metas 2027', desc: 'Ranking, rampa, sazonalidade e simulações de distribuição.' },
  { key: 'premissas', label: 'Premissas', desc: 'Alíquotas, percentuais estimados e em que linha da DRE cada categoria do Omie entra.' },
];

function CRMAnalisePage() {
  const [pode, setPode] = React.useState(null);
  const [claro, alternarTema] = window.useAnaliseTema();
  const [aba, setAba] = window.useRouteTab('crm-analise', 'bordero', ANALISE_ABAS.map((a) => a.key));

  React.useEffect(() => {
    let vivo = true;
    const conferir = () => window.AnaliseAcesso.pode().then((ok) => { if (vivo) setPode(ok); });
    conferir();
    window.addEventListener('vpprd:user', conferir);
    return () => { vivo = false; window.removeEventListener('vpprd:user', conferir); };
  }, []);

  if (pode === null) {
    return <div className="page fade-in"><div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Conferindo o acesso…</div></div>;
  }
  if (!pode) {
    return (
      <div className="page fade-in" data-testid="analise-restrito">
        <Card title="Acesso restrito">
          <p style={{ fontSize: 13, margin: 0 }}>Esta tela é restrita. Se você deveria ter acesso, fale com o Gelson.</p>
        </Card>
      </div>
    );
  }
  const atual = ANALISE_ABAS.find((a) => a.key === aba) || ANALISE_ABAS[0];
  return (
    <div className={'page fade-in av' + (claro ? ' av--claro' : '')}>
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>CRM · Análise</div>
          <h1 className="page-head__title">Análise</h1>
          <p className="page-head__sub">Resultado e caixa da empresa. Só consulta.</p>
        </div>
        <div className="page-head__r"><window.AVTema claro={claro} onAlternar={alternarTema}/></div>
      </div>
      <Tabs tabs={ANALISE_ABAS} active={atual.key} onChange={setAba}/>
      {atual.key === 'bordero' ? <window.AnaliseBordero/> : atual.key === 'dre' ? <window.AnaliseDre/> : atual.key === 'margem' ? <window.AnaliseMargem/> : atual.key === 'caixa' ? <window.AnaliseCaixa/> : atual.key === 'auditoria' ? <window.AnaliseAuditoria/> : atual.key === 'metas' ? <window.AnaliseMetas/> : atual.key === 'premissas' ? <window.AnalisePremissas/> : (
        <Card title={atual.label}>
          <p style={{ fontSize: 13, margin: '0 0 8px' }}>{atual.desc}</p>
          <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>Ainda não há dados nesta aba.</p>
        </Card>
      )}
    </div>
  );
}

window.CRMAnalisePage = CRMAnalisePage;
