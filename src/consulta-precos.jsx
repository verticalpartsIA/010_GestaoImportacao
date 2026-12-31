/* Comercial | Pré-venda › Consulta de Preços (/comercial/consulta-precos?q=<busca>). Só leitura.
   Regras em consulta-precos-calc.js, leitura em consulta-precos-store.js. docs/modulos/04_comercial_pre_venda.md, 4.7. */
const cpBRL = (n) => 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cpData = (d) => String(d).slice(0, 10).split('-').reverse().join('/');
const cpHoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

/* Escolha do cliente (opcional): digita o nome, escolhe na lista. */
function CPCliente({ cliente, onEscolher }) {
  const [texto, setTexto] = React.useState('');
  const [lista, setLista] = React.useState(null); // null = fechada
  const [erro, setErro] = React.useState('');
  React.useEffect(() => {
    if (texto.trim().length < 2) { setLista(null); setErro(''); return undefined; }
    let vivo = true;
    const t = setTimeout(() => {
      window.ConsultaPrecosStore.clientes(texto)
        .then((l) => { if (vivo) { setLista(l); setErro(''); } })
        .catch((e) => { if (vivo) { setLista(null); setErro('Não foi possível buscar clientes: ' + e.message); } });
    }, 300);
    return () => { vivo = false; clearTimeout(t); };
  }, [texto]);
  const escolher = (c) => { setTexto(''); setLista(null); onEscolher(c); };

  if (cliente) {
    return (
      <div className="cp-campo">
        <span className="cp-rot">Cliente</span>
        <div className="cp-escolhido">
          <b>{cliente.nome}</b>
          <Button size="sm" variant="ghost" onClick={() => onEscolher(null)}>Trocar</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="cp-campo">
      <label className="cp-rot" htmlFor="cp-cliente">Cliente (opcional)</label>
      <input id="cp-cliente" className="input" autoComplete="off" placeholder="Nome do cliente" value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') setTexto(''); if (e.key === 'Enter' && lista && lista.length === 1) escolher(lista[0]); }}/>
      {erro ? <p className="cp-erro" role="alert">{erro}</p> : null}
      {lista ? (
        <ul className="cp-lista" aria-label="Clientes encontrados">
          {lista.length ? lista.map((c) => <li key={c.codigo}><button type="button" onClick={() => escolher(c)}>{c.nome}{c.uf ? <small>{c.uf}</small> : null}</button></li>)
            : <li className="cp-lista-vazia">Nenhum cliente com esse nome.</li>}
        </ul>
      ) : null}
    </div>
  );
}

function CPProduto({ l }) {
  const med = window.ConsultaPrecosCalc.medidas(l);
  return <>{l.descricao || 'Sem descrição'}<small>{med ? <>{med}<br/></> : null}<span className="mono">{l.codigo}</span></small></>;
}

function CPLinha({ l, hoje }) {
  const s = window.ConsultaPrecosCalc.situacao(l, hoje);
  const un = l.unidade ? ' ' + l.unidade.toLowerCase() : '';
  return (
    <tr className={l.do_cliente ? 'cp-eu' : ''}>
      <td className="cp-cli">{l.do_cliente ? <small>Cliente pesquisado</small> : null}{l.cliente}</td>
      <td className="cp-pro"><CPProduto l={l}/></td>
      {s === 'aberto' ? (
        <td colSpan={3} className="cp-aberto"><b>Vendido, nota ainda não emitida</b><small>Pedido de {cpData(l.pedido_em)}</small></td>
      ) : (<>
        <td className="cp-n cp-preco" data-l="Preço sem IPI">{cpBRL(l.preco)}
          {s === 'defasado' ? <small className="cp-def">Preço defasado. Procure outra fonte.</small> : null}
          {l.pedido_em ? <small>Há venda nova, de {cpData(l.pedido_em)}, sem nota</small> : null}</td>
        <td className="cp-n" data-l="IPI">{Number(l.ipi) > 0 ? cpBRL(l.ipi) : 'Sem IPI na nota'}</td>
        <td className="cp-n" data-l="Com IPI">{cpBRL(Number(l.preco) + Number(l.ipi || 0))}</td>
      </>)}
      <td className="cp-n" data-l="Quantidade">{Number(l.quantidade).toLocaleString('pt-BR')}{un}</td>
      <td data-l="Data">{l.data ? cpData(l.data) : '—'}</td>
      <td data-l="Nota fiscal">{l.nf || '—'}</td>
      <td data-l="Quem vendeu">{l.vendedor || 'Sem registro'}</td>
    </tr>
  );
}

/* Só para a lista restrita. O banco recusa os demais, mesmo que este bloco aparecesse. */
function CPCustos({ produtos }) {
  const [mapa, setMapa] = React.useState(null);
  const [erro, setErro] = React.useState('');
  const chave = produtos.map((p) => p.codigo).join('|');
  React.useEffect(() => {
    let vivo = true;
    setMapa(null); setErro('');
    window.ConsultaPrecosStore.custos(produtos.map((p) => p.codigo)).then((m) => { if (vivo) setMapa(m); }).catch((e) => { if (vivo) setErro(e.message); });
    return () => { vivo = false; };
  }, [chave]);
  return (
    <section className="cp-restrito" data-testid="cp-restrito">
      <h3>{React.createElement(Icon.shield, { size: 16, 'aria-hidden': 'true' })}Fornecedor e custo <span>só para a lista restrita</span></h3>
      {erro ? <p className="cp-erro" role="alert">Não foi possível ler o custo: {erro}</p> : !mapa ? <p>Carregando…</p> : (
        <div className="cp-rolar"><table>
          <thead><tr><th>Produto</th><th>Quem nos fornece</th><th className="cp-n">Custo da última compra</th><th>Data</th></tr></thead>
          <tbody>{produtos.map((p) => {
            const c = mapa[p.codigo] || {};
            return (
              <tr key={p.codigo}>
                <td className="cp-pro"><CPProduto l={p}/></td>
                <td data-l="Fornecedor">{c.fornecedor || 'Sem registro'}</td>
                <td className="cp-n" data-l="Custo">{c.custo ? cpBRL(c.custo) : 'Sem registro'}</td>
                <td data-l="Data">{c.data ? cpData(c.data) : '—'}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </section>
  );
}

function CPAviso({ titulo, children }) {
  return <section className="card cp-aviso" role="status"><h3>{titulo}</h3><div>{children}</div></section>;
}

function CPResultado({ r, cliente, restrito, entendido }) {
  const C = window.ConsultaPrecosCalc;
  const hoje = cpHoje();
  if (r.situacao !== 'ok') {
    const [titulo, texto] = C.TEXTOS[r.situacao] || ['Resposta inesperada do banco.', 'Tente de novo.'];
    const cadastro = r.cadastro || [];
    return (<>
      {restrito && cadastro.length ? <CPCustos produtos={cadastro}/> : null}
      <CPAviso titulo={titulo}>
        <p>{texto}</p>
        {cadastro.length ? (
          <ul className="cp-cadastro">{cadastro.map((p) => <li key={p.codigo}><span>{p.descricao} <small className="mono">{p.codigo}</small></span><b>{p.preco ? cpBRL(p.preco) : 'Sem preço de cadastro'}</b></li>)}</ul>
        ) : null}
      </CPAviso>
    </>);
  }
  const produtos = [...new Map(r.linhas.map((l) => [l.codigo, l])).values()];
  const clientes = new Set(r.linhas.map((l) => l.cliente_codigo)).size;
  return (<>
    {restrito ? <CPCustos produtos={produtos}/> : null}
    <Card title={produtos.length === 1 ? produtos[0].descricao : produtos.length + ' produtos encontrados'}
      sub={[entendido.join(', '), clientes + (clientes === 1 ? ' cliente' : ' clientes') + ', do maior preço para o menor'].filter(Boolean).join(' · ')}>
      {r.total > r.linhas.length ? <p className="cp-corte">Mostrando {r.linhas.length} de {r.total} linhas. Escreva mais do nome ou o código para afinar.</p> : null}
      <div className="cp-rolar"><table className="cp-tab" data-testid="cp-tabela">
        <thead><tr><th>Cliente</th><th>Produto</th><th className="cp-n">Preço sem IPI</th><th className="cp-n">IPI</th><th className="cp-n">Com IPI</th><th className="cp-n">Qtd.</th><th>Data</th><th>Nota fiscal</th><th>Quem vendeu</th></tr></thead>
        <tbody>
          {C.nuncaComprou(r, cliente) ? <tr className="cp-eu"><td className="cp-cli"><small>Cliente pesquisado</small>{cliente.nome}</td><td colSpan={8} className="cp-nunca"><b>Nunca comprou</b></td></tr> : null}
          {r.linhas.map((l) => <CPLinha key={l.cliente_codigo + '|' + l.codigo + '|' + (l.nf || 'p') + '|' + l.preco} l={l} hoje={hoje}/>)}
        </tbody>
      </table></div>
    </Card>
  </>);
}

function ConsultaPrecosPage() {
  const [acesso, setAcesso] = React.useState(undefined);
  const [q, setQ] = window.useQueryParam('q', '');
  const [cliente, setCliente] = React.useState(null);
  const [estado, setEstado] = React.useState({ fase: 'vazio' });

  React.useEffect(() => {
    let vivo = true;
    const conferir = () => window.ConsultaPrecosStore.acesso().then((a) => { if (vivo) setAcesso(a); });
    conferir();
    window.addEventListener('vpprd:user', conferir);
    return () => { vivo = false; window.removeEventListener('vpprd:user', conferir); };
  }, []);

  React.useEffect(() => {
    if (!acesso) return undefined;
    const pedido = window.ConsultaPrecosCalc.interpretar(q);
    if (!pedido) { setEstado({ fase: 'vazio' }); return undefined; }
    let vivo = true; // resposta de uma busca antiga nunca cobre a nova
    setEstado((e) => ({ ...e, fase: 'buscando' }));
    const t = setTimeout(() => {
      window.ConsultaPrecosStore.buscar(pedido.filtro, cliente && cliente.codigo)
        .then((r) => { if (vivo) setEstado({ fase: 'pronto', r, entendido: pedido.entendido, cliente }); })
        .catch((e) => { if (vivo) setEstado({ fase: 'erro', erro: e.message }); });
    }, 400);
    return () => { vivo = false; clearTimeout(t); };
  }, [q, cliente, acesso]);

  if (acesso === undefined) return <div className="page fade-in"><p className="cp-espera">Conferindo o acesso…</p></div>;
  if (!acesso) {
    return (
      <div className="page fade-in" data-testid="cp-sem-acesso">
        <Card title="Sem acesso"><p style={{ fontSize: 13, margin: 0 }}>Você ainda não tem acesso à Consulta de Preços. Peça ao Gelson.</p></Card>
      </div>
    );
  }
  return (
    <div className="page fade-in cp">
      <div className="page-head">
        <div className="page-head__l">
          <div className="page-head__eyebrow"><span className="vp-rule"/>Comercial · Pré-venda</div>
          <h1 className="page-head__title">Consulta de Preços</h1>
          <p className="page-head__sub">Por quanto o produto já foi vendido, para quem e por quem.</p>
        </div>
        {estado.r && estado.r.atualizado_em ? <div className="page-head__r"><span className="small" style={{ color: 'var(--fg3)' }}>Notas do Omie lidas em {new Date(estado.r.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })}</span></div> : null}
      </div>
      <Card style={{ marginBottom: 16 }}><div className="cp-filtros">
        <CPCliente cliente={cliente} onEscolher={setCliente}/>
        <div className="cp-campo">
          <label className="cp-rot" htmlFor="cp-produto">Produto: nome ou código</label>
          <input id="cp-produto" type="search" className="input" autoComplete="off" placeholder='Ex.: roldana de degrau ou elevador 6 paradas' value={q} onChange={(e) => setQ(e.target.value)}/>
        </div>
      </div></Card>
      {estado.fase === 'vazio' ? (
        <CPAviso titulo="Qual produto você quer consultar?">
          <p>Escreva o nome ou o código. Para elevador, diga as paradas, como "elevador 6 paradas". Para escada ou esteira, a inclinação ou a largura, como "escada rolante 35 graus".</p>
        </CPAviso>
      ) : null}
      {estado.fase === 'buscando' && !estado.r ? <p className="cp-espera" role="status">Buscando…</p> : null}
      {estado.fase === 'erro' ? <CPAviso titulo="Não foi possível consultar."><p role="alert">{estado.erro}</p></CPAviso> : null}
      {estado.r && estado.fase !== 'erro' && estado.fase !== 'vazio' ? (
        <div className={estado.fase === 'buscando' ? 'cp-antigo' : ''} aria-busy={estado.fase === 'buscando'}>
          <CPResultado r={estado.r} cliente={estado.cliente} restrito={acesso === 'restrito'} entendido={estado.entendido}/>
        </div>
      ) : null}
    </div>
  );
}

window.ConsultaPrecosPage = ConsultaPrecosPage;
