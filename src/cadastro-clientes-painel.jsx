/* Cadastros › Clientes — topo, filtros e lista de cartões (window.CadClientesPainel).
   Valores vêm de crm_vendas: o banco já entrega tudo à gestão e só as próprias vendas ao vendedor. */
const CCP_REAIS = (v) => fmtBRL(v);
const CCP_DATA = (d) => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
const CCP_POR_PAGINA = 25;

function CCPSelo({ tom, children }) {
  return <span className={'ccp-selo' + (tom ? ' ccp-selo--' + tom : '')}>{children}</span>;
}

function CadClientesPainel({ itens, filtro, setFiltro, busca, casa, fmtDoc, onEditar, onHistorico, onExcluir }) {
  const C = window.CadClientesCalc;
  const [neg, setNeg] = React.useState(null);
  const [erro, setErro] = React.useState(null);
  const [ordem, setOrdem] = React.useState('negocio');
  const [pagina, setPagina] = React.useState(1);
  const carregar = React.useCallback(() => {
    setErro(null);
    window.CadastrosClientesStore.negocios()
      .then(setNeg)
      .catch((e) => { console.warn('[clientes] vendas e negócios indisponíveis:', e); setErro(e.message || 'falha de leitura'); });
  }, []);
  React.useEffect(() => { carregar(); }, [carregar]);
  React.useEffect(() => { setPagina(1); }, [filtro, busca, ordem]);

  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const clientes = React.useMemo(() => C.soClientes(itens, neg), [itens, neg]);
  const dados = React.useMemo(() => C.montar(clientes, neg, hoje), [clientes, neg, hoje]);
  const ve = window.VpValores.eu();
  const dinheiro = (v) => (ve ? CCP_REAIS(v) : <window.VpValores.Oculto/>);
  const acesso = neg && neg.acesso;
  const gestao = acesso === 'gestao';
  const filtros = C.FILTROS.filter((f) => (!f.valores || acesso) && (!f.soGestao || gestao));
  const atual = filtros.some((f) => f.id === filtro) ? filtro : (neg ? 'todos' : filtro);
  const q = busca.trim().toLowerCase();

  const lista = atual === 'fora'
    ? dados.fora.filter((f) => !q || f.nome.toLowerCase().includes(q))
    : C.ordenar(C.filtrar(dados.linhas, atual).filter((l) => casa(l.cliente)), ordem);
  const paginas = Math.max(1, Math.ceil(lista.length / CCP_POR_PAGINA));
  const pg = Math.min(pagina, paginas);
  const visiveis = lista.slice((pg - 1) * CCP_POR_PAGINA, pg * CCP_POR_PAGINA);
  const r = dados.resumo;

  return (
    <div className="clf ccp">
      {erro && (
        <div className="card ccp-erro" role="alert">
          <span>Vendas, leads e obras não carregaram ({erro}). O cadastro abaixo está normal.</span>
          <Button variant="outline" size="sm" onClick={carregar}>Tentar de novo</Button>
        </div>
      )}
      <div className="clf-topo">
        <div className="clf-topo__linha">
          <div>
            <div className="clf-manchete">{acesso ? dinheiro(r.totalCadastro) : clientes.length.toLocaleString('pt-BR') + ' clientes'}</div>
            <div className="clf-legenda">
              {!neg && !erro && 'Lendo vendas e negócios…'}
              {gestao && `em vendas de ${r.compradores} clientes do cadastro, desde 2020.`}
              {acesso === 'vendedor' && `em vendas suas a ${r.compradores} clientes, desde 2020.`}
              {neg && !acesso && 'Cadastro central de clientes.'}
            </div>
          </div>
          <div className="clf-numeros">
            {acesso && <div><b>{dinheiro(r.anoTotal)}</b><span>vendido em {r.ano}</span></div>}
            <div><b>{clientes.length.toLocaleString('pt-BR')}</b><span>clientes</span></div>
            {gestao && <div><b>{dinheiro(r.totalFora)}</b><span>vendido fora do cadastro</span></div>}
          </div>
        </div>
        <div className="clf-filtros" role="group" aria-label="Filtrar clientes">
          {filtros.map((f) => (
            <button key={f.id} type="button" aria-pressed={atual === f.id} onClick={() => setFiltro(f.id)}>
              <b>{(f.id === 'fora' ? dados.fora.length : C.filtrar(dados.linhas, f.id).length).toLocaleString('pt-BR')}</b><span>{f.nome}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="ccp-barra">
        <span className="small muted">{lista.length} cliente(s) encontrado(s)</span>
        {atual !== 'fora' && (
          <label className="small ccp-ordem">Ordenar por
            <select className="input" value={ordem} onChange={(e) => setOrdem(e.target.value)}>
              {Object.entries(C.ORDENS).map(([id, o]) => <option key={id} value={id}>{o.nome}</option>)}
            </select>
          </label>
        )}
      </div>

      {lista.length === 0 && <div className="clf-vazio">Nenhum cliente encontrado.</div>}

      {atual === 'fora' && visiveis.map((f) => (
        <article key={f.codigo} className="clf-cartao">
          <div className="clf-nome">
            <b className="ccp-nome">{f.nome}</b>
            <div className="clf-sub">Omie {f.codigo}{f.uf ? ' · ' + f.uf : ''}</div>
          </div>
          <div className="ccp-selos"><CCPSelo tom="alerta">só no Omie</CCPSelo><CCPSelo>{f.pedidos} pedidos</CCPSelo></div>
          <div className="clf-valor"><b>{dinheiro(f.total)}</b><span>última compra {CCP_DATA(f.ultima)}</span></div>
          <div/>
        </article>
      ))}

      {atual !== 'fora' && visiveis.map((l) => {
        const c = l.cliente;
        return (
          <article key={c.id} className="clf-cartao">
            <div className="clf-nome">
              <button type="button" className="clf-titulo" onClick={() => onEditar(c)}>{c.razao_social}</button>
              {c.nome_fantasia && c.nome_fantasia !== c.razao_social && <div className="clf-sub">{c.nome_fantasia}</div>}
              <div className="clf-sub">
                {c.codigo || 'sem código'} · <span className="mono">{fmtDoc(c.cnpj || c.cpf)}</span> · {c.endereco_cidade || c.cidade ? `${c.endereco_cidade || c.cidade}/${c.endereco_estado || c.estado || ''}` : '—'} · {c.contato || c.telefone || '—'}
              </div>
            </div>
            <div className="ccp-selos">
              {l.leads > 0 && <CCPSelo tom="aberto">{l.leads === 1 ? 'Lead aberto' : l.leads + ' leads abertos'}</CCPSelo>}
              {l.cotacoes.length > 0 && <CCPSelo>Cotação {l.cotacoes.join(', ')}</CCPSelo>}
              {l.obras > 0 && <CCPSelo>{l.obras === 1 ? '1 obra' : l.obras + ' obras'}</CCPSelo>}
              {l.pedidos > 0 && <CCPSelo>{l.pedidos === 1 ? '1 pedido' : l.pedidos + ' pedidos'}</CCPSelo>}
              {c.documento_pendente && <CCPSelo tom="alerta">Doc. pendente</CCPSelo>}
              {l.semContato && <CCPSelo tom="alerta">sem contato</CCPSelo>}
              {c.ativo === false && <CCPSelo tom="alerta">Inativo</CCPSelo>}
            </div>
            <div className="clf-valor">
              {acesso && <b>{l.pedidos > 0 ? dinheiro(l.total) : 'sem compra'}</b>}
              {acesso && l.ultima && <span className={l.ultima.slice(0, 4) < r.ano ? 'clf-alerta' : ''}>última compra {CCP_DATA(l.ultima)}</span>}
            </div>
            <div className="ccp-acoes">
              <button type="button" className="clf-acao" onClick={() => onEditar(c)}>Abrir cliente</button>
              <Button variant="ghost" size="sm" icon="history" title="Histórico" onClick={() => onHistorico(c)}/>
              <Button variant="ghost" size="sm" icon="trash" title="Excluir" onClick={() => onExcluir(c)}/>
            </div>
          </article>
        );
      })}

      {paginas > 1 && (
        <div className="ccp-barra">
          <span className="small muted">Página {pg} de {paginas}</span>
          <div className="ccp-acoes">
            <Button variant="outline" size="sm" disabled={pg === 1} onClick={() => setPagina(pg - 1)} aria-label="Página anterior">‹</Button>
            <Button variant="outline" size="sm" disabled={pg === paginas} onClick={() => setPagina(pg + 1)} aria-label="Próxima página">›</Button>
          </div>
        </div>
      )}
    </div>
  );
}

window.CadClientesPainel = CadClientesPainel;
