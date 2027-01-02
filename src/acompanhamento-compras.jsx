/* Gestão Importação › Compras: pendentes e a caminho (/gestao-importacao/gi-painel?ver=<bloco>&q=<busca>). Entrou no lugar do Painel. Só leitura.
   Regras em acompanhamento-compras-calc.js, leitura em acompanhamento-compras-store.js. docs/modulos/07_suprimentos_importacao.md, 7.1. */
const acData = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const AC_COR = { atrasada: 'danger', vai_atrasar: 'danger', no_limite: 'warning', conferir: 'warning', sem_data: 'neutral', no_prazo: 'success' };
const AC_ROTA = { pi: ['pi-importacao', 'Abrir a P.I.'], lote: ['cotacoes-varejo', 'Abrir o lote'], solicitacao: ['pedidos-acompanhamento', 'Abrir as solicitações'] };
const AC_VER = [['', 'Tudo em aberto'], ['risco', 'Atrasadas ou em risco'], ['pendentes', 'Falta comprar'], ['a_receber', 'A receber'], ['conferir', 'Conferir'], ['recebidas', 'Recebidas']];

function ACSituacao({ s }) {
  return <Badge variant={AC_COR[s.chave]} dot>{window.AcompanhamentoComprasCalc.textoSituacao(s)}</Badge>;
}

function ACItens({ l, ir }) {
  const [rota, rotulo] = AC_ROTA[l.tipo];
  const temNota = l.bloco !== 'pendente';
  return (
    <div className="ac-itens">
      <div className="ac-acoes">
        <Button size="sm" variant="outline" onClick={() => ir(rota, l.tipo === 'solicitacao' ? null : l.id)}>{rotulo}</Button>
        {l.embarque ? <Button size="sm" variant="outline" onClick={() => ir(l.embarque.tipo === 'aereo' ? 'embarques-aereo' : 'embarques-importacao')}>Ver os embarques</Button> : null}
      </div>
      {l.itens.length === 0 ? <p className="small muted">Nenhum item cadastrado.</p> : (
        <table>
          <thead><tr><th>Código</th><th>Item</th><th className="ac-n">Quantidade</th>{temNota ? <th className="ac-n">Com nota</th> : null}</tr></thead>
          <tbody>{l.itens.map((i, n) => (
            <tr key={n}>
              <td className="mono">{i.codigo || 'sem código'}</td><td>{i.descricao || '—'}</td>
              <td className="ac-n">{i.quantidade.toLocaleString('pt-BR')} {i.unidade}</td>
              {temNota ? <td className="ac-n">{i.codigo ? Number(i.recebido || 0).toLocaleString('pt-BR') : '—'}</td> : null}
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

/* Uma compra: a linha e, aberta, os itens. `celulas` muda por bloco. */
function ACLinha({ l, celulas, aberta, alternar, ir }) {
  const id = 'ac-itens-' + l.id;
  return (<>
    <tr className={aberta ? 'ac-aberta' : ''} onClick={alternar} data-testid="ac-linha">
      <td className="ac-compra">
        <button type="button" aria-expanded={aberta} aria-controls={id} onClick={(e) => { e.stopPropagation(); alternar(); }}>
          <span aria-hidden="true" className="ac-seta">{aberta ? '▾' : '▸'}</span><b>{l.titulo}</b>
        </button>
        <small>{l.itens.length} {l.itens.length === 1 ? 'item' : 'itens'}{l.lote && !String(l.titulo).includes(l.lote) ? ' · lote ' + l.lote : ''}</small>
      </td>
      {celulas(l)}
    </tr>
    {aberta ? <tr id={id} className="ac-detalhe"><td colSpan={5}><ACItens l={l} ir={ir}/></td></tr> : null}
  </>);
}

function ACBloco({ titulo, sub, linhas, colunas, celulas, vazio, abertas, alternar, ir, testid }) {
  return (
    <Card title={titulo + ' (' + linhas.length + ')'} sub={sub} style={{ marginBottom: 16 }}>
      {linhas.length === 0 ? <p className="small muted ac-vazio">{vazio}</p> : (
        <div className="table-wrap"><table className="t ac-tab" data-testid={testid}>
          <thead><tr>{colunas.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{linhas.map((l) => <ACLinha key={l.id} l={l} celulas={celulas} aberta={abertas.has(l.id)} alternar={() => alternar(l.id)} ir={ir}/>)}</tbody>
        </table></div>
      )}
    </Card>
  );
}

const acCelPendente = (l) => (<>
  <td data-l="Próximo passo">{l.passo}</td>
  <td data-l="Parada desde">{acData(l.desde)}</td>
  <td data-l="Prazo">{acData(l.prazo)}</td>
  <td data-l="Situação"><ACSituacao s={l.situacao}/></td>
</>);

function ACPrevisao({ l }) {
  const origem = window.AcompanhamentoComprasCalc.ORIGENS[l.origem];
  if (!l.previsao) return <span className="muted">Falta informar</span>;
  return <><b>{acData(l.previsao)}</b><small>{origem}{l.origem === 'rastreio' && l.rastreioEm ? ', lido em ' + acData(l.rastreioEm) : ''}</small></>;
}
const acCelReceber = (l) => (<>
  <td data-l="Onde está">{l.onde}{l.recebidos > 0 ? <small>{l.recebidos} de {l.itens.length} itens já com nota</small> : null}</td>
  <td data-l="Prazo">{acData(l.prazo)}<small>{l.semPagamento ? 'sem 1º pagamento: conta da abertura, ' : 'pago em '}{acData(l.inicio)}</small></td>
  <td data-l="Previsão de chegada"><ACPrevisao l={l}/></td>
  <td data-l="Situação"><ACSituacao s={l.situacao}/></td>
</>);
const acCelConferir = (l) => (<>
  <td data-l="Onde está">{l.onde}</td>
  <td data-l="Nota do mesmo fornecedor">Nota {l.nota.numero}<small>{acData(l.nota.data)}</small></td>
  <td data-l="Por que conferir">{l.nota.itens === 1 ? '1 item da nota não casou' : l.nota.itens + ' itens da nota não casaram'} com nenhuma P.I.<small>confira se é esta compra e acerte o código na P.I.</small></td>
  <td data-l="Situação"><ACSituacao s={l.situacao}/></td>
</>);
const acCelRecebida = (l) => (<>
  <td data-l="Chegada">{l.recebidaEm ? acData(l.recebidaEm) : 'Embarque encerrado, sem nota'}</td>
  <td data-l="Levou">{l.levou != null ? l.levou + ' dias' : '—'}</td>
  <td data-l="Prazo">{acData(l.prazo)}</td>
  <td data-l="Embarque">{!l.embarque ? 'Sem embarque' : l.embarqueAberto ? <Badge variant="warning" dot>Ainda aberto</Badge> : 'Encerrado'}</td>
</>);

function ComprasAcompanhamentoPage({ setRoute }) {
  const C = window.AcompanhamentoComprasCalc;
  const [dados, setDados] = React.useState(null);
  const [erro, setErro] = React.useState(null);
  const [produtos, setProdutos] = React.useState(null);   // null = contando, false = não consegui contar
  const [abertas, setAbertas] = React.useState(() => new Set());
  const [q, setQ] = window.useQueryParam('q', '');
  const [ver, setVer] = window.useQueryParam('ver', '');

  const carregar = React.useCallback(() => {
    setErro(null); setDados(null);
    window.AcompanhamentoComprasStore.carregar().then(setDados).catch(setErro);
  }, []);
  React.useEffect(() => {
    carregar();
    // Falha de leitura na abertura da tela pode ser só o login ainda chegando.
    window.addEventListener('vpprd:user', carregar);
    return () => window.removeEventListener('vpprd:user', carregar);
  }, [carregar]);
  const pronto = !!dados;
  React.useEffect(() => {
    if (!pronto) return undefined;
    let vivo = true;
    window.AcompanhamentoComprasStore.produtosParaComprar().then((n) => { if (vivo) setProdutos(n); }).catch(() => { if (vivo) setProdutos(false); });
    return () => { vivo = false; };
  }, [pronto]);
  const m = React.useMemo(() => (dados ? C.montar(dados) : null), [dados]);

  const ir = (rota, id) => { window.VpRouter.navigate(rota, id || null); if (setRoute) setRoute(rota); };
  const alternar = (id) => setAbertas((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const baixar = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([C.csv(m)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'compras_' + m.hoje + '.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const cabeca = (
    <div className="page-head">
      <div className="page-head__l">
        <div className="page-head__eyebrow"><span className="vp-rule"/>Importação · Gestão Importação</div>
        <h1 className="page-head__title">Compras: pendentes e a caminho</h1>
        <p className="page-head__sub">O que falta comprar, o que já foi comprado, se está no prazo e quando chega.</p>
      </div>
      {m ? <div className="page-head__r"><Button size="sm" variant="outline" onClick={baixar}>Baixar planilha</Button></div> : null}
    </div>
  );
  if (erro) {
    return (
      <div className="page fade-in ac" data-testid="ac-erro">{cabeca}
        <div className="alert danger" role="alert"><Icon.warning/><div>
          <div className="alert__title">{erro.semAcesso ? 'Você ainda não tem acesso a esta tela' : 'Não consegui ler as compras'}</div>
          <div className="alert__sub">{erro.semAcesso ? 'Peça a alçada "Ver" em Compras: pendentes e a caminho.' : erro.message}</div>
          {erro.semAcesso ? null : <Button size="sm" variant="outline" onClick={carregar} style={{ marginTop: 8 }}>Tentar de novo</Button>}
        </div></div>
      </div>
    );
  }
  if (!m) return <div className="page fade-in ac">{cabeca}<p className="ac-espera" role="status">Lendo as compras…</p></div>;

  const risco = (l) => l.situacao.chave === 'atrasada' || l.situacao.chave === 'vai_atrasar';
  const filtrar = (lista) => lista.filter((l) => C.combina(l, q) && (ver !== 'risco' || risco(l)));
  const mostra = (bloco) => ver === bloco || (ver !== 'recebidas' && (!ver || (ver === 'risco' && bloco !== 'conferir')) && bloco !== 'recebidas');
  const comum = { abertas, alternar, ir };
  const semResultado = q.trim() || ver === 'risco' ? 'Nenhuma compra com esse filtro.' : null;
  const k = m.contadores;

  return (
    <div className="page fade-in ac" data-testid="ac-pronta">{cabeca}
      <div className="grid-4 ac-cartoes">
        <KPI label="Falta comprar" value={m.pendentes.length} sub="ver a lista" icon="fileText" onClick={() => setVer('pendentes')}/>
        <KPI label="Comprado, a receber" value={m.aReceber.length} sub="ver a lista" icon="ship" onClick={() => setVer('a_receber')}/>
        <KPI label="Atrasadas ou em risco" value={m.emRisco} sub="já passaram ou devem passar do prazo" icon="warning" onClick={() => setVer('risco')}/>
        <KPI label="Chegou, conferir" value={m.conferir.length} sub="nota com código diferente" icon="package" onClick={() => setVer('conferir')}/>
      </div>

      <div className="ac-filtros">
        <input className="input" aria-label="Buscar compra" placeholder="Buscar por P.I., lote, embarque, código ou item" value={q} onChange={(e) => setQ(e.target.value)}/>
        <div className="ac-ver" role="group" aria-label="Mostrar">
          {AC_VER.map(([v, rot]) => <button key={v} type="button" aria-pressed={ver === v} onClick={() => setVer(v)}>{rot}{v === 'recebidas' ? ' (' + m.recebidas.length + ')' : ''}</button>)}
        </div>
      </div>

      {mostra('pendentes') ? <ACBloco {...comum} testid="ac-pendentes" titulo="Falta comprar" sub="Solicitação, lote de cotação ou P.I. ainda sem confirmação" linhas={filtrar(m.pendentes)}
        colunas={['Compra', 'Próximo passo', 'Parada desde', 'Prazo', 'Situação']} celulas={acCelPendente} vazio={semResultado || 'Nada pendente de compra.'}/> : null}
      {mostra('a_receber') ? <ACBloco {...comum} testid="ac-receber" titulo="Comprado, a receber" sub={'Prazo de ' + C.PRAZOS.maritimo + ' dias no marítimo e ' + C.PRAZOS.aereo + ' no aéreo, do 1º pagamento até a nota'} linhas={filtrar(m.aReceber)}
        colunas={['Compra', 'Onde está', 'Prazo', 'Previsão de chegada', 'Situação']} celulas={acCelReceber} vazio={semResultado || 'Nenhuma compra a caminho.'}/> : null}
      {mostra('conferir') ? <ACBloco {...comum} testid="ac-conferir" titulo="Chegou, conferir" sub="Entrou nota do mesmo fornecedor, mas o código do item não bate com o da P.I." linhas={filtrar(m.conferir)}
        colunas={['Compra', 'Onde está', 'Nota do mesmo fornecedor', 'Por que conferir', 'Situação']} celulas={acCelConferir} vazio={semResultado || 'Nada para conferir.'}/> : null}
      {mostra('recebidas') ? <ACBloco {...comum} testid="ac-recebidas" titulo="Recebidas" sub="A nota entrou ou o embarque foi encerrado" linhas={m.recebidas.filter((l) => C.combina(l, q))}
        colunas={['Compra', 'Chegada', 'Levou', 'Prazo', 'Embarque']} celulas={acCelRecebida} vazio={semResultado || 'Nenhuma compra recebida.'}/> : null}

      <div className="ac-rodape">
        <button type="button" className="link-btn" onClick={() => ir('compras')}>{produtos === null ? 'Produtos para repor: contando…' : produtos === false ? 'Ver os produtos para repor' : produtos + ' produtos para repor, sem compra a caminho'}</button>
        <span>P.I. abertas: {k.pis}</span><span>Lotes em andamento: {k.lotes}</span>
        {k.ims != null ? <span>IMS pendentes: {k.ims}</span> : null}{k.embarques != null ? <span>Embarques ativos: {k.embarques}</span> : null}
        {m.testes ? <span>{m.testes === 1 ? '1 registro de teste fora da conta' : m.testes + ' registros de teste fora da conta'}</span> : null}
        {dados.notas_em ? <span>Notas lidas em {new Date(dados.notas_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })}</span> : null}
      </div>
    </div>
  );
}

window.ComprasAcompanhamentoPage = ComprasAcompanhamentoPage;
