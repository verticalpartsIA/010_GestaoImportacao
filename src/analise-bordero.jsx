/* CRM › Análise › Borderô (/crm/crm-analise/bordero/<data>). Cálculo em analise-bordero-calc.js, leitura em
   analise-store.js. docs/modulos/02_crm.md, 2.5.12. */
const bdBRL = (n) => Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bdData = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
const bdDataLonga = (d) => d.split('-').reverse().join('/');
const bdHoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

function BDTabela({ cab, linhas, vazio }) {
  if (!linhas.length) return <p style={{ fontSize: 13, color: 'var(--fg3)', margin: 0 }}>{vazio}</p>;
  return (
    <div className="table-wrap">
      <table className="t">
        <thead><tr>{cab.map((c, i) => <th key={i} style={{ textAlign: c.num ? 'right' : 'left' }}>{c.t}</th>)}</tr></thead>
        <tbody>{linhas.map((l, i) => (
          <tr key={i} style={{ cursor: 'default' }}>{l.map((v, j) => <td key={j} style={{ textAlign: cab[j].num ? 'right' : 'left', fontVariantNumeric: 'tabular-nums' }}>{v}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function BDMovimentos({ lista, contas, vazio }) {
  return <BDTabela vazio={vazio} cab={[{ t: 'Nota' }, { t: 'Parcela' }, { t: 'Quem' }, { t: 'Grupo' }, { t: 'Conta' }, { t: 'Valor (R$)', num: true }, { t: 'Conciliado' }]}
    linhas={lista.map((l) => [l.documento || '—', l.parcela || '—', l.cliente || 'Agregado (sem nome)',
      l.natureza === 'R' ? window.AnaliseBorderoCalc.grupoEntrada(l.categoria) : window.AnaliseBorderoCalc.grupoSaida(l.categoria),
      contas[l.conta] || l.conta, bdBRL(Math.abs(l.valor)), l.situacao === 'Conciliado' ? 'Sim' : 'Não'])}/>;
}

/* Barras do ano: três séries na mesma escala; a tabela logo abaixo traz os números. */
const BD_SERIES = [['emitido', 'Emitido', 'var(--av-acc, #F5C400)'], ['recebido', 'Recebido', 'var(--av-ok, #2E9C74)'], ['pago', 'Pago', 'var(--av-info, #3D74D6)']];
const BD_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/* Gráfico do ano: barras crescem ao abrir; o mês sob o mouse (ou com foco do teclado) acende e mostra os três valores. */
function BDGrafico({ meses }) {
  const [foco, setFoco] = React.useState(null);
  const L = 760, A = 220, esq = 56, base = 24;
  const max = Math.max(1, ...meses.flatMap((m) => BD_SERIES.map(([k]) => m[k])));
  const passo = (L - esq) / meses.length;
  const barra = Math.min(16, (passo - 12) / 3);
  const alt = (v) => Math.max(0, v) / max * (A - base - 8);
  const f = foco != null ? meses[foco] : null;
  return (
    <div>
      <div className="av-legenda" style={{ marginBottom: 6 }}>
        {BD_SERIES.map(([k, nome, cor]) => <span key={k}><i style={{ background: cor }}/>{nome}</span>)}
      </div>
      <div className="av-graf">
        <svg viewBox={`0 0 ${L} ${A}`} width="100%" role="img" aria-label="Emitido, recebido e pago por mês" className={foco != null ? 'av-foco' : ''} onMouseLeave={() => setFoco(null)}>
          {[0, 0.5, 1].map((fr) => {
            const y = A - base - alt(max * fr);
            return <g key={fr}><line x1={esq} x2={L} y1={y} y2={y} stroke="currentColor" strokeOpacity="0.12"/>
              <text x={esq - 6} y={y + 4} textAnchor="end" fontSize="11" fill="currentColor" fillOpacity="0.6">{(max * fr / (max >= 1e6 ? 1e6 : 1e3)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} {max >= 1e6 ? 'mi' : 'mil'}</text></g>;
          })}
          {meses.map((m, i) => {
            const x0 = esq + i * passo + (passo - (barra * 3 + 4)) / 2;
            return <g key={m.mes} className={foco === i ? 'av-ativo' : ''}>
              {foco === i ? <rect x={esq + i * passo + 2} y="4" width={passo - 4} height={A - base - 4} rx="8" fill="currentColor" fillOpacity="0.06"/> : null}
              {BD_SERIES.map(([k, nome, cor], s) => (
                <rect key={k} className="av-b" x={x0 + s * (barra + 2)} y={A - base - alt(m[k])} width={barra} height={alt(m[k])} rx="3" fill={cor} style={{ animationDelay: (i * 0.05 + s * 0.04) + 's' }}/>
              ))}
              <text x={esq + i * passo + passo / 2} y={A - 6} textAnchor="middle" fontSize="11" fill="currentColor" fillOpacity={foco === i ? 1 : 0.7} fontWeight={foco === i ? 700 : 400}>{BD_MESES[Number(m.mes) - 1]}</text>
            </g>;
          })}
          {meses.map((m, i) => (
            <rect key={'a' + m.mes} className="av-alvo" x={esq + i * passo} y="0" width={passo} height={A} tabIndex="0"
              aria-label={`${BD_MESES[Number(m.mes) - 1]}: emitido R$ ${bdBRL(m.emitido)}, recebido R$ ${bdBRL(m.recebido)}, pago R$ ${bdBRL(m.pago)}`}
              onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onBlur={() => setFoco(null)}/>
          ))}
        </svg>
        {f ? <window.AVDica x={(esq + foco * passo + passo / 2) / L * 100} y={(A - base - alt(Math.max(f.emitido, f.recebido, f.pago))) / A * 100}
          titulo={BD_MESES[Number(f.mes) - 1]} linhas={[...BD_SERIES.map(([k, nome, cor]) => [nome, 'R$ ' + bdBRL(f[k]), cor]), ['Entrou menos saiu', 'R$ ' + bdBRL(f.saldo)]]}/> : null}
      </div>
    </div>
  );
}

function AnaliseBordero() {
  const C = window.AnaliseBorderoCalc;
  const [naUrl, setNaUrl] = window.useRotaItem('crm-analise', 'bordero');
  const data = /^\d{4}-\d{2}-\d{2}$/.test(naUrl) ? naUrl : C.diaUtilAnterior(bdHoje());
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, base: null });
  const [lendo, setLendo] = React.useState('');
  const [periodo, setPeriodo] = React.useState('dia');
  const [detalhe, setDetalhe] = React.useState('entradas');

  const carregar = React.useCallback(() => {
    let vivo = true;
    setEstado((e) => ({ ...e, carregando: true, erro: null }));
    window.AnaliseStore.carregarBordero(data)
      .then((base) => { if (vivo) setEstado({ carregando: false, erro: null, base }); })
      .catch((e) => { if (vivo) setEstado({ carregando: false, erro: e.message, base: null }); });
    return () => { vivo = false; };
  }, [data]);
  React.useEffect(carregar, [carregar]);

  const atualizar = async () => {
    setLendo('Lendo o Omie…');
    try {
      const corpo = estado.base && estado.base.completa ? {} : { completo: true, de: '2025-01-01' };
      await window.AnaliseStore.atualizar(corpo, (p) => setLendo('Lendo o Omie: ' + p.fase + (p.i ? ' ' + p.i : '') + '… (mantenha a tela aberta)'));
      window.toast && window.toast('Omie lido.', 'success');
      carregar();
    } catch (e) {
      window.toast && window.toast('Não foi possível atualizar: ' + e.message, 'error');
    } finally { setLendo(''); }
  };

  const barra = (
    <div className="row gap-2" style={{ margin: '12px 0', flexWrap: 'wrap', alignItems: 'center' }}>
      <label style={{ fontSize: 13 }}>Dia{' '}
        <input type="date" className="input" value={data} max={bdHoje()} min="2025-01-01" onChange={(e) => e.target.value && setNaUrl(e.target.value)}/>
      </label>
      <Button variant="secondary" onClick={atualizar} disabled={!!lendo}>{lendo || (estado.base && !estado.base.completa ? 'Fazer a primeira leitura (desde 2025)' : 'Atualizar do Omie')}</Button>
    </div>
  );

  if (estado.carregando) return <React.Fragment>{barra}<Card title="Borderô"><p style={{ fontSize: 13, margin: 0 }}>Carregando…</p></Card></React.Fragment>;
  if (estado.erro) {
    return <React.Fragment>{barra}<Card title="Não foi possível carregar o Borderô">
      <p style={{ fontSize: 13 }}>{estado.erro}</p><Button onClick={carregar}>Tentar de novo</Button>
    </Card></React.Fragment>;
  }

  const b = estado.base;
  if (!b.ultimaOk || !b.completa) {
    return <React.Fragment>{barra}<Card title="Borderô"><p style={{ fontSize: 13, margin: 0 }}>
      O Omie ainda não foi lido por inteiro, então não há o que mostrar.{b.ultima && b.ultima.erro ? ' Última tentativa: ' + b.ultima.erro : ''}
    </p></Card></React.Fragment>;
  }

  const per = C.periodos(data);
  const t = {};
  Object.keys(per).forEach((k) => { t[k] = C.totais(b.lancamentos, b.notas, b.contas, per[k]); });
  const entradas = C.movimentos(b.lancamentos, b.contas, data, 'R');
  const saidas = C.movimentos(b.lancamentos, b.contas, data, 'P');
  const prox = C.proximoDiaUtil(data);
  const prev = C.previsto(b.lancamentos, b.contas, prox);
  const venc = C.vencidos(b.vencidos, data);
  const notasSemana = b.notas.filter((n) => n.data >= per.semana.de && n.data <= data && C.notaConta(n)).sort((x, y) => x.data.localeCompare(y.data) || String(x.numero).localeCompare(String(y.numero)));
  const grupos = (nat) => <BDTabela vazio="Nada no ano." cab={[{ t: nat === 'R' ? 'De onde veio' : 'Para onde foi' }, { t: 'Semana', num: true }, { t: 'Mês', num: true }, { t: 'Ano', num: true }]}
    linhas={C.porGrupo(b.lancamentos, b.contas, data, nat).map((g) => [g.grupo, bdBRL(g.semana), bdBRL(g.mes), bdBRL(g.ano)])}/>;
  const nomes = { dia: 'Dia', semana: 'Semana', mes: 'Mês', ano: 'Ano' };
  const pagos = C.pagamentos(b.lancamentos, b.contas, per.semana);
  const compras = C.compras(b.notas, per.semana);
  const adiant = Object.fromEntries(Object.keys(per).map((k) => [k, C.adiantamentos(b.lancamentos, b.contas, per[k])]));
  const meses = C.meses(b.lancamentos, b.notas, b.contas, data);

  const tp = t[periodo];
  const serie = (k) => meses.map((m) => m[k]);
  const rotMes = meses.map((m) => BD_MESES[Number(m.mes) - 1]);
  const pilulas = (opcoes, valor, mudar, rotulo) => (
    <div className="av-pilulas" role="group" aria-label={rotulo}>
      {opcoes.map(([k, nome]) => <button key={k} type="button" aria-pressed={valor === k} onClick={() => mudar(k)}>{nome}</button>)}
    </div>
  );
  const DETALHES = [
    ['entradas', `Entradas do dia (${entradas.length})`], ['saidas', `Pagamentos do dia (${saidas.length})`], ['semana', `Pagamentos da semana (${pagos.qtd})`],
    ['compras', `Compras da semana (${compras.qtd})`], ['notas', `Notas da semana (${notasSemana.length})`], ['adiant', 'Adiantamentos'],
    ['meses', 'Mês a mês'], ['origem', 'De onde veio'], ['destino', 'Para onde foi'], ['vencidos', `Vencidos (${venc.qtd})`],
  ];
  const corpoDetalhe = {
    entradas: <BDMovimentos lista={entradas} contas={b.nomesConta} vazio="Nenhuma entrada no dia."/>,
    saidas: <BDMovimentos lista={saidas} contas={b.nomesConta} vazio="Nenhum pagamento no dia."/>,
    semana: <BDTabela vazio="Nenhum pagamento na semana." cab={[{ t: 'Para quem' }, { t: 'Pagamentos', num: true }, { t: 'Valor (R$)', num: true }]}
      linhas={pagos.linhas.map((x) => [x.quem, x.qtd, bdBRL(x.valor)]).concat(pagos.qtd ? [[<b>Total pago</b>, pagos.qtd, <b>{bdBRL(pagos.total)}</b>]] : [])}/>,
    compras: <React.Fragment>
      <BDTabela vazio="Nenhuma nota de entrada de compra na semana." cab={[{ t: 'Data' }, { t: 'Nota' }, { t: 'Fornecedor' }, { t: 'Valor (R$)', num: true }]}
        linhas={compras.lista.map((n) => [bdData(n.data), n.numero, n.cliente || '—', bdBRL(n.valor)])}/>
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '8px 0 0' }}>
        Total {bdBRL(compras.total)}. Notas de entrada pela data de emissão, sem devoluções e remessas. Notas ainda sem entrada concluída no Omie não são lidas.
      </p>
    </React.Fragment>,
    notas: <BDTabela vazio="Nenhuma nota na semana." cab={[{ t: 'Data' }, { t: 'Nota' }, { t: 'Cliente' }, { t: 'Valor (R$)', num: true }]}
      linhas={notasSemana.map((n) => [bdData(n.data), n.numero, n.cliente || '—', bdBRL(n.valor)])}/>,
    adiant: <BDTabela cab={[{ t: 'Tipo (R$)' }, { t: 'Dia', num: true }, { t: 'Semana', num: true }, { t: 'Mês', num: true }, { t: 'Ano', num: true }]}
      linhas={[['De clientes', 'clientes'], ['A fornecedores', 'fornecedores'], ['Para importação', 'importacao']]
        .map(([nome, k]) => [nome, ...Object.keys(per).map((p) => bdBRL(adiant[p][k]))])}/>,
    meses: <BDTabela vazio="Sem dados." cab={[{ t: 'Mês' }, { t: 'Emitido', num: true }, { t: 'Recebido', num: true }, { t: 'Pago', num: true }, { t: 'Diferença', num: true }]}
      linhas={meses.map((m) => [m.mes, bdBRL(m.emitido), bdBRL(m.recebido), bdBRL(m.pago), bdBRL(m.saldo)])}/>,
    origem: grupos('R'),
    destino: grupos('P'),
    vencidos: <React.Fragment>
      <p style={{ fontSize: 13, margin: '0 0 8px' }}>
        <b>{bdBRL(venc.total)}</b> em {venc.qtd} títulos; {bdBRL(venc.noAno)} venceram em {data.slice(0, 4)}. Situação na hora da leitura, com vencimento antes do dia escolhido. Abaixo, os 20 maiores.
      </p>
      <BDTabela vazio="Nenhum título vencido." cab={[{ t: 'Cliente' }, { t: 'Desde' }, { t: 'Títulos', num: true }, { t: 'Em aberto (R$)', num: true }]}
        linhas={venc.clientes.slice(0, 20).map((c) => [c.cliente, bdDataLonga(c.desde), c.qtd, bdBRL(c.valor)])}/>
    </React.Fragment>,
  };
  const totalPrev = prev.pagar + prev.receber;

  return (
    <React.Fragment>
      <div className="row gap-2" style={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        {barra}
        {pilulas(Object.keys(per).map((k) => [k, nomes[k]]), periodo, setPeriodo, 'Período dos números do topo')}
      </div>
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '0 0 12px' }}>
        <span className="av-selo av-selo--ok" style={{ marginRight: 8 }}>Omie lido em {new Date(b.ultimaOk.terminado_em).toLocaleString('pt-BR')}</span>
        O Omie recebe lançamentos com data retroativa: um dia já lido pode mudar.
        {b.ultima && b.ultima.ok === false ? ' A última tentativa falhou: ' + b.ultima.erro : ''}
      </p>

      <div className="av-kpis">
        <window.AVKpi rotulo={`Emitido · ${nomes[periodo]}`} valor={tp.emitido} sub={`${tp.qtdNotas} ${tp.qtdNotas === 1 ? 'nota' : 'notas'}`} serie={serie('emitido')} rotulos={rotMes}/>
        <window.AVKpi rotulo={`Recebido · ${nomes[periodo]}`} valor={tp.recebido} cor="var(--av-ok-t)" corSerie="var(--av-ok)" sub="Entrou nas contas" serie={serie('recebido')} rotulos={rotMes}/>
        <window.AVKpi rotulo={`Pago · ${nomes[periodo]}`} valor={tp.pago} cor="var(--av-info-t)" corSerie="var(--av-info)" sub="Saiu das contas" serie={serie('pago')} rotulos={rotMes}/>
        <window.AVKpi rotulo={`Entrou menos saiu · ${nomes[periodo]}`} valor={tp.saldo} cor="var(--av-fg)" corSerie="var(--av-fg3)" sub="Não é o saldo do banco" serie={serie('saldo')} rotulos={rotMes}/>
      </div>

      <div className="av-grade av-grade--2-1">
        <Card title={`Ano ${data.slice(0, 4)}, mês a mês`}>
          <BDGrafico meses={meses}/>
        </Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card title={`${bdDataLonga(prox)}: o que o Omie prevê`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}><span>A receber ({prev.qtdReceber})</span><b style={{ color: 'var(--av-ok-t)' }}>{bdBRL(prev.receber)}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 10 }}><span>A pagar ({prev.qtdPagar})</span><b style={{ color: 'var(--av-info-t)' }}>{bdBRL(prev.pagar)}</b></div>
            <div className="av-barra" aria-hidden="true">
              <div style={{ width: (totalPrev ? prev.receber / totalPrev * 100 : 50) + '%', background: 'var(--av-ok)' }}/>
              <div style={{ flex: 1, background: 'var(--av-info)' }}/>
            </div>
            {prev.grupos.length ? <div style={{ marginTop: 12 }}><BDTabela cab={[{ t: 'A pagar, por natureza' }, { t: 'R$', num: true }]} linhas={prev.grupos.map((g) => [g.grupo, bdBRL(g.valor)])}/></div> : null}
            <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '8px 0 0' }}>É a data prevista no Omie, não a confirmação. Feriados não são considerados.</p>
          </Card>
          <Card title="Títulos de clientes vencidos" style={{ borderColor: venc.qtd ? 'rgba(255,140,90,.45)' : undefined }}>
            <div className="av-kpi__val" style={{ color: venc.qtd ? 'var(--av-warn-t)' : 'var(--av-fg)', fontSize: 38 }}>{window.avCurto(venc.total)}</div>
            <p style={{ fontSize: 13, margin: '6px 0 0', color: 'var(--fg2)' }}>{venc.qtd} títulos de {venc.clientes.length} clientes; {window.avCurto(venc.noAno)} venceram em {data.slice(0, 4)}.</p>
          </Card>
        </div>
      </div>

      <Card title={`Borderô de ${bdDataLonga(data)}`} style={{ marginBottom: 16 }}>
        <BDTabela cab={[{ t: 'Período' }, { t: 'Emitido', num: true }, { t: 'Recebido', num: true }, { t: 'Pago', num: true }, { t: 'Entrou menos saiu', num: true }]}
          linhas={Object.keys(per).map((k) => [`${nomes[k]} (${bdData(per[k].de)}${per[k].de === data ? '' : ' a ' + bdData(data)})`,
            `${bdBRL(t[k].emitido)} (${t[k].qtdNotas} ${t[k].qtdNotas === 1 ? 'nota' : 'notas'})`, bdBRL(t[k].recebido), bdBRL(t[k].pago), bdBRL(t[k].saldo)])}/>
        <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '8px 0 16px' }}>
          Valores em reais. "Entrou menos saiu" não é o saldo do banco. Emitido: notas de venda, sem entrega futura, remessas, brinde, canceladas e inutilizadas.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {pilulas(DETALHES, detalhe, setDetalhe, 'Detalhe do Borderô')}
        </div>
        {corpoDetalhe[detalhe]}
      </Card>
    </React.Fragment>
  );
}

window.AnaliseBordero = AnaliseBordero;
