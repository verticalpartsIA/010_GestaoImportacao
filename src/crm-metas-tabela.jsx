/* CRM › Vendas e Metas — lista das vendas com filtro e ordenação por coluna (usada por crm-metas.jsx).
   `linhas`: { id, iso, data, proposta, cliente, vendedor, familia, valor, recebimento, tom, pendente, fora, pagamento, rosto }.
   `fora`: selo do pedido que aparece mas não conta como venda (entrega ou repetição de outra).
   `pagamento`: selo da venda que conta e foi paga em permuta, ou sem cobrança no Omie. */
function CMTabela({ titulo, linhas, comRecebimento, onPendente, refVisiveis }) {
  const ord = window.useOrdenacao();
  const [f, setF] = React.useState({});
  const mudar = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const filtradas = window.CrmMetasCalc.filtrarLinhas(linhas, f);
  const vistas = ord.aplicar(filtradas, {
    data: (l) => l.iso, proposta: (l) => l.proposta, cliente: (l) => l.cliente, vendedor: (l) => l.vendedor,
    familia: (l) => l.familia, valor: (l) => l.valor, recebimento: (l) => l.recebimento,
  });
  refVisiveis.current = vistas;
  /* Vendas (propostas distintas), não registros — a mesma conta do Hero (C.compras()); entrega parcial
     soma vários registros e ganha o selo "parcial" na linha (issue #1539). */
  const { vendas: vendasTotal } = window.CrmMetasCalc.contarVendas(linhas.filter((l) => !l.fora));
  const contadas = vistas.filter((l) => !l.fora);
  const { vendas: vendasVistas, parciais } = window.CrmMetasCalc.contarVendas(contadas);
  const opcoes = (lista) => [...new Set(lista.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const th = (k, rotulo, props) => ord.th(k, <React.Fragment>{rotulo}{ord.ord.chave === k ? null : <span style={{ opacity: 0.4 }}> ⇅</span>}</React.Fragment>, props);
  const campo = { width: '100%', minWidth: 70, padding: '4px 6px', fontSize: 12, fontWeight: 400, border: '1px solid var(--border)', background: 'var(--bg1, #fff)', color: 'var(--fg1)' };
  const texto = (k, dica) => <input style={campo} value={f[k] || ''} onChange={mudar(k)} placeholder={dica} aria-label={'Filtrar ' + k}/>;
  const escolha = (k, itens) => (
    <select style={campo} value={f[k] || ''} onChange={mudar(k)} aria-label={'Filtrar ' + k}>
      <option value="">Todos</option>
      {itens.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
  const filtrando = Object.values(f).some(Boolean);
  return (
    <Card title={titulo} sub="clique no título para ordenar e use os campos abaixo dele para filtrar">
      <div className="row sb" style={{ marginBottom: 8, fontSize: 13 }}>
        <span data-testid="cm-total">{vendasVistas} de {vendasTotal} venda(s){contadas.length > vendasVistas ? ` (${contadas.length} envios)` : ''} · {window.VpValores.fmt(window.CrmMetasCalc.soma(contadas.filter((l) => !l.pendente), (l) => l.valor), { decimals: 2 })}</span>
        {filtrando ? <Button size="sm" onClick={() => setF({})}>Limpar filtros</Button> : null}
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr>
              {th('data', 'Data')}{th('proposta', 'Proposta')}{th('cliente', 'Cliente')}{th('vendedor', 'Vendedor')}{th('familia', 'Família')}
              {th('valor', 'Valor', { style: { textAlign: 'right' } })}{comRecebimento ? th('recebimento', 'Recebimento') : null}{onPendente ? <th></th> : null}
            </tr>
            <tr>
              <th>{texto('data', 'dd/mm')}</th>
              <th>{texto('proposta', 'número')}</th>
              <th>{texto('cliente', 'nome')}</th>
              <th>{escolha('vendedor', opcoes(linhas.map((l) => l.vendedor)))}</th>
              <th>{escolha('familia', window.CrmMetasCalc.GRUPOS)}</th>
              <th>{texto('valorMinimo', 'a partir de')}</th>
              {comRecebimento ? <th>{escolha('recebimento', ['Recebido', 'Incompleto', 'Parcial', 'Atrasado', 'A receber', 'Sem título'])}</th> : null}
              {onPendente ? <th></th> : null}
            </tr>
          </thead>
          <tbody>
            {vistas.map((l) => (
              <tr key={l.id} style={l.pendente || l.fora ? { opacity: 0.55 } : null}>
                <td className="mono">{l.data}</td>
                <td className="mono">{l.proposta}{parciais.has(l.proposta) ? <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--fg3)' }} title="Proposta com mais de um envio (entrega parcial) no período">· parcial</span> : null}</td>
                <td>{l.cliente || '—'}{l.pendente ? <div><Badge variant="warning">Pendente · fora da conta</Badge></div> : null}{l.fora ? <div><Badge variant="neutral">{l.fora}</Badge></div> : null}{l.pagamento ? <div><Badge variant="info">{l.pagamento}</Badge></div> : null}{l.grupo && !l.fora ? <div><Badge variant="neutral">Empresa do grupo · fora da meta</Badge></div> : null}</td>
                <td><span className="row gap-2" style={{ alignItems: 'center' }}>{l.rosto}{l.vendedor}</span></td>
                <td>{l.familia}</td>
                <td style={{ textAlign: 'right' }}><b>{window.VpValores.fmt(l.valor, { decimals: 2 })}</b></td>
                {comRecebimento ? <td><Badge variant={l.tom}>{l.recebimento}</Badge></td> : null}
                {onPendente ? <td>{l.fora ? null : <Button size="sm" title="Venda à vista sem pagamento ou crédito em análise: tira da conta até liberar" onClick={() => onPendente(l.id)}>{l.pendente ? 'Voltar a contar' : 'Marcar pendente'}</Button>}</td> : null}
              </tr>
            ))}
            {!vistas.length ? <tr><td colSpan="8" style={{ color: 'var(--fg3)' }}>Nenhuma venda {filtrando ? 'com esse filtro' : 'no período'}.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
window.CMTabela = CMTabela;
