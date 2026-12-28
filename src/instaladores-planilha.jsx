/* instaladores-planilha.jsx — Empresas Instaladoras › Planilha (/cadastros/cadastro-instaladores/planilha).
   Regras em instaladores-planilha-calc.js; leitura em instaladores-planilha-store.js. */
function InstaladoresPlanilha({ recarregar, onEditarPessoa, onAbrirEmpresa }) {
  const C = window.InstaladoresPlanilhaCalc;
  const ord = window.useOrdenacao();
  const [dados, setDados] = React.useState(null);
  const [erro, setErro] = React.useState(null);
  const [f, setF] = React.useState({ empresa: '', funcao: '', status: 'ativos', cadastro: '', busca: '' });
  const [pagina, setPagina] = React.useState(0);
  const [porPagina, setPorPagina] = React.useState(25);
  const set = (k) => (e) => { setF((p) => ({ ...p, [k]: e.target.value })); setPagina(0); };

  React.useEffect(() => {
    let vivo = true;
    window.InstaladoresPlanilhaStore.carregar()
      .then((d) => { if (vivo) { setDados(d); setErro(null); } })
      .catch((e) => { if (vivo) setErro(e.message); });
    return () => { vivo = false; };
  }, [recarregar]);

  if (erro) return <div className="ip-aviso ip-aviso--erro">Não foi possível carregar a planilha: {erro}</div>;
  if (!dados) return <div className="ip-vazio">Carregando planilha…</div>;

  const { linhas, semDestino } = C.montarLinhas(dados);
  const temContato = dados.temContato;
  const filtradas = ord.aplicar(C.filtrar(linhas, f, temContato), {
    id: (l) => l.id, nome: (l) => l.nome, empresa: (l) => l.empresaNome,
    obras: (l) => l.obras.length, ...(verValor ? { valor: (l) => (l.valor == null ? '' : l.valor) } : {}),
  });
  const t = C.totais(filtradas, temContato);
  const paginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const atual = Math.min(pagina, paginas - 1);
  const daPagina = filtradas.slice(atual * porPagina, (atual + 1) * porPagina);
  const empresas = [...dados.empresas].sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
  const verValor = window.VpValores.eu();
  const fmt = (v) => (verValor ? Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : window.VpValores.PLACEHOLDER_TXT);

  const exportar = () => {
    if (!filtradas.length) return window.toast('Nenhum dado para exportar.', 'warning');
    const url = URL.createObjectURL(new Blob(['\ufeff' + C.csv(filtradas, { semValores: !verValor })], { type: 'text/csv;charset=utf-8;' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'montadores.csv' });
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
  };

  const cel = (l, k) => {
    if (l[k]) return l[k];
    const conta = temContato || l.semDono || k === 'doc' || k === 'endereco';
    return conta ? <span className="ip-falta">falta</span> : <span className="ip-nada">—</span>;
  };

  return (
    <div>
      <div className="ip-kpis">
        <div><b className="ip-destaque">{fmt(t.valor)}</b><span>pago pela VerticalParts (linhas exibidas)</span></div>
        <div><b>{t.empresas}</b><span>empresas</span></div>
        <div><b>{t.linhas}</b><span>linhas</span></div>
        <div><b>{t.obras}</b><span>obras</span></div>
        <div><b>{t.incompletos}</b><span>cadastros incompletos</span></div>
      </div>

      {!temContato && <div className="ip-aviso">E-mail, WhatsApp e Função por pessoa ainda não existem no banco: aparecem como "—" até a criação dos campos.</div>}
      {semDestino > 0 && <div className="ip-aviso">{fmt(semDestino)} pagos no Omie sem empresa identificada não entram na planilha.</div>}

      <div className="ip-filtros">
        <select className="input" aria-label="Empresa" value={f.empresa} onChange={set('empresa')}>
          <option value="">Todas as empresas</option>
          {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </select>
        <select className="input" aria-label="Função" value={f.funcao} onChange={set('funcao')}>
          <option value="">Todas as funções</option>
          {C.FUNCOES.map((x) => <option key={x} value={x}>{x}</option>)}
          <option value="sem">Sem função</option>
        </select>
        <select className="input" aria-label="Situação" value={f.status} onChange={set('status')}>
          <option value="ativos">Ativos e a confirmar</option>
          <option value="inativos">Inativos</option>
          <option value="">Todos</option>
        </select>
        <select className="input" aria-label="Cadastro" value={f.cadastro} onChange={set('cadastro')}>
          <option value="">Cadastro: todos</option>
          <option value="incompletos">Só incompletos</option>
        </select>
        <div style={{ flex: 1 }} />
        <input className="input ip-busca" placeholder="Buscar nome, CPF/CNPJ, empresa…" value={f.busca} onChange={set('busca')} />
        <Button variant="outline" icon="download" onClick={exportar}>Exportar Excel</Button>
      </div>

      <div className="ip-wrap">
        <table className="ip">
          <thead>
            <tr>
              {ord.th('id', 'ID', { rowSpan: 2, className: 'ip-f1' })}
              {ord.th('nome', 'Nome', { rowSpan: 2, className: 'ip-f2' })}
              <th rowSpan={2}>CPF / CNPJ</th><th rowSpan={2}>E-mail</th><th rowSpan={2}>WhatsApp</th><th rowSpan={2}>Endereço</th>
              {ord.th('empresa', 'Nome da empresa', { rowSpan: 2 })}
              <th className="ip-grupo" colSpan={3}>Função</th>
              {ord.th('obras', 'Obras', { rowSpan: 2, className: 'ip-c' })}
              {verValor ? ord.th('valor', 'Total recebido', { rowSpan: 2, className: 'ip-r ip-valor' }) : <th rowSpan={2} className="ip-r ip-valor">Total recebido</th>}
            </tr>
            <tr>{C.FUNCOES.map((x) => <th key={x} className="ip-c ip-sub">{x}</th>)}</tr>
          </thead>
          <tbody>
            {daPagina.map((l) => (
              <tr key={l.key} className={l.funcao === 'Proprietário' ? 'ip-dono' : ''}>
                <td className="ip-f1 ip-mono">{l.id}</td>
                <td className="ip-f2">
                  {l.semDono
                    ? <button type="button" className="ip-link ip-falta" onClick={() => onAbrirEmpresa(l.empresaId)}>sem proprietário cadastrado</button>
                    : <button type="button" className="ip-link" onClick={() => onEditarPessoa(l.colab)}>{l.nome}</button>}
                </td>
                <td className="ip-mono">{cel(l, 'doc')}{l.semDono && l.doc ? ' (CNPJ)' : ''}</td>
                <td>{cel(l, 'email')}</td>
                <td className="ip-mono">{cel(l, 'whatsapp')}</td>
                <td>{cel(l, 'endereco')}</td>
                <td><button type="button" className="ip-link ip-leve" onClick={() => onAbrirEmpresa(l.empresaId)}>{l.empresaNome}</button></td>
                {C.FUNCOES.map((x) => <td key={x} className="ip-c">{l.funcao === x ? <span className="ip-marca" role="img" aria-label={x} /> : ''}</td>)}
                <td className="ip-c">{l.obras.length}</td>
                <td className="ip-r ip-valor">
                  {l.somadoEm ? <span className="ip-nada">somado em {l.somadoEm}</span>
                    : l.valor == null ? <span className="ip-nada">—</span> : <b>{fmt(l.valor)}</b>}
                </td>
              </tr>
            ))}
            {!daPagina.length && <tr><td colSpan={12} className="ip-vazio">Nenhuma linha com esses filtros.</td></tr>}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={7}>TOTAL (cada obra e cada valor contados uma vez só)</td>
              {C.FUNCOES.map((x) => <td key={x} className="ip-c">{t.funcoes[x]}</td>)}
              <td className="ip-c">{t.obras}</td>
              <td className="ip-r ip-valor">{fmt(t.valor)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="row sb ip-paginas">
        <span>Exibindo <b>{daPagina.length}</b> de <b>{filtradas.length}</b></span>
        <div className="row gap-2">
          <select className="input" style={{ width: 130, height: 28, fontSize: 12 }} aria-label="Linhas por página" value={porPagina}
            onChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0); }}>
            {[25, 50, 100].map((n) => <option key={n} value={n}>{n} por página</option>)}
          </select>
          <Button variant="ghost" size="sm" icon="chevLeft" aria-label="Página anterior" disabled={atual === 0} onClick={() => setPagina(atual - 1)} />
          <span className="mono">Pág. {atual + 1} / {paginas}</span>
          <Button variant="ghost" size="sm" icon="chevRight" aria-label="Próxima página" disabled={atual >= paginas - 1} onClick={() => setPagina(atual + 1)} />
        </div>
      </div>
    </div>
  );
}

window.InstaladoresPlanilha = InstaladoresPlanilha;
