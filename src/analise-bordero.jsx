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
const BD_SERIES = [['emitido', 'Emitido', '#2a78d6'], ['recebido', 'Recebido', '#008300'], ['pago', 'Pago', '#e87ba4']];
const BD_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function BDGrafico({ meses }) {
  const L = 760, A = 220, esq = 56, base = 24;
  const max = Math.max(1, ...meses.flatMap((m) => BD_SERIES.map(([k]) => m[k])));
  const passo = (L - esq) / meses.length;
  const barra = Math.min(16, (passo - 12) / 3);
  const alt = (v) => Math.max(0, v) / max * (A - base - 8);
  return (
    <div>
      <div style={{ display: 'flex', gap: 16, fontSize: 12, marginBottom: 6, flexWrap: 'wrap' }}>
        {BD_SERIES.map(([k, nome, cor]) => <span key={k}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: cor, marginRight: 5 }}/>{nome}</span>)}
      </div>
      <svg viewBox={`0 0 ${L} ${A}`} width="100%" role="img" aria-label="Emitido, recebido e pago por mês">
        {[0, 0.5, 1].map((f) => {
          const y = A - base - alt(max * f);
          return <g key={f}><line x1={esq} x2={L} y1={y} y2={y} stroke="currentColor" strokeOpacity="0.12"/>
            <text x={esq - 6} y={y + 4} textAnchor="end" fontSize="11" fill="currentColor" fillOpacity="0.6">{(max * f / (max >= 1e6 ? 1e6 : 1e3)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} {max >= 1e6 ? 'mi' : 'mil'}</text></g>;
        })}
        {meses.map((m, i) => {
          const x0 = esq + i * passo + (passo - (barra * 3 + 4)) / 2;
          return <g key={m.mes}>
            {BD_SERIES.map(([k, nome, cor], s) => (
              <rect key={k} x={x0 + s * (barra + 2)} y={A - base - alt(m[k])} width={barra} height={alt(m[k])} rx="2" fill={cor}>
                <title>{`${BD_MESES[Number(m.mes) - 1]} · ${nome}: R$ ${bdBRL(m[k])}`}</title>
              </rect>
            ))}
            <text x={esq + i * passo + passo / 2} y={A - 6} textAnchor="middle" fontSize="11" fill="currentColor" fillOpacity="0.7">{BD_MESES[Number(m.mes) - 1]}</text>
          </g>;
        })}
      </svg>
    </div>
  );
}

function AnaliseBordero() {
  const C = window.AnaliseBorderoCalc;
  const [naUrl, setNaUrl] = window.useRotaItem('crm-analise', 'bordero');
  const data = /^\d{4}-\d{2}-\d{2}$/.test(naUrl) ? naUrl : C.diaUtilAnterior(bdHoje());
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, base: null });
  const [lendo, setLendo] = React.useState('');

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

  return (
    <React.Fragment>
      {barra}
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '0 0 12px' }}>
        Omie lido em {new Date(b.ultimaOk.terminado_em).toLocaleString('pt-BR')}. O Omie recebe lançamentos com data retroativa: um dia já lido pode mudar.
        {b.ultima && b.ultima.ok === false ? ' A última tentativa falhou: ' + b.ultima.erro : ''}
      </p>

      <Card title={`Borderô de ${bdDataLonga(data)}`} style={{ marginBottom: 16 }}>
        <BDTabela cab={[{ t: 'Período' }, { t: 'Emitido', num: true }, { t: 'Recebido', num: true }, { t: 'Pago', num: true }, { t: 'Entrou menos saiu', num: true }]}
          linhas={Object.keys(per).map((k) => [`${nomes[k]} (${bdData(per[k].de)}${per[k].de === data ? '' : ' a ' + bdData(data)})`,
            `${bdBRL(t[k].emitido)} (${t[k].qtdNotas} ${t[k].qtdNotas === 1 ? 'nota' : 'notas'})`, bdBRL(t[k].recebido), bdBRL(t[k].pago), bdBRL(t[k].saldo)])}/>
        <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '8px 0 0' }}>
          Valores em reais. "Entrou menos saiu" não é o saldo do banco. Emitido: notas de venda, sem entrega futura, remessas, brinde, canceladas e inutilizadas.
        </p>
      </Card>

      <Card title={`Entradas do dia (${entradas.length})`} style={{ marginBottom: 16 }}>
        <BDMovimentos lista={entradas} contas={b.nomesConta} vazio="Nenhuma entrada no dia."/>
      </Card>
      <Card title={`Pagamentos do dia (${saidas.length})`} style={{ marginBottom: 16 }}>
        <BDMovimentos lista={saidas} contas={b.nomesConta} vazio="Nenhum pagamento no dia."/>
      </Card>

      <Card title={`${bdDataLonga(prox)}: o que o Omie prevê`} style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 14, margin: '0 0 8px' }}>
          A pagar <b>{bdBRL(prev.pagar)}</b> ({prev.qtdPagar} {prev.qtdPagar === 1 ? 'título' : 'títulos'}) · A receber <b>{bdBRL(prev.receber)}</b> ({prev.qtdReceber} {prev.qtdReceber === 1 ? 'título' : 'títulos'})
        </p>
        <BDTabela vazio="Nada previsto para pagar." cab={[{ t: 'A pagar, por natureza' }, { t: 'Valor (R$)', num: true }]} linhas={prev.grupos.map((g) => [g.grupo, bdBRL(g.valor)])}/>
        <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '8px 0 0' }}>É a data prevista no Omie, não a confirmação. Feriados não são considerados.</p>
      </Card>

      <Card title={`Pagamentos da semana (${pagos.qtd})`} style={{ marginBottom: 16 }}>
        <BDTabela vazio="Nenhum pagamento na semana." cab={[{ t: 'Para quem' }, { t: 'Pagamentos', num: true }, { t: 'Valor (R$)', num: true }]}
          linhas={pagos.linhas.map((x) => [x.quem, x.qtd, bdBRL(x.valor)]).concat(pagos.qtd ? [[<b>Total pago</b>, pagos.qtd, <b>{bdBRL(pagos.total)}</b>]] : [])}/>
      </Card>

      <Card title={`Compras da semana (${compras.qtd})`} style={{ marginBottom: 16 }}>
        <BDTabela vazio="Nenhuma nota de entrada de compra na semana." cab={[{ t: 'Data' }, { t: 'Nota' }, { t: 'Fornecedor' }, { t: 'Valor (R$)', num: true }]}
          linhas={compras.lista.map((n) => [bdData(n.data), n.numero, n.cliente || '—', bdBRL(n.valor)])}/>
        <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '8px 0 0' }}>
          Total {bdBRL(compras.total)}. Notas de entrada pela data de emissão, sem devoluções e remessas. Notas ainda sem entrada concluída no Omie não são lidas.
        </p>
      </Card>

      <Card title="Adiantamentos (R$)" style={{ marginBottom: 16 }}>
        <BDTabela cab={[{ t: 'Tipo' }, { t: 'Dia', num: true }, { t: 'Semana', num: true }, { t: 'Mês', num: true }, { t: 'Ano', num: true }]}
          linhas={[['De clientes', 'clientes'], ['A fornecedores', 'fornecedores'], ['Para importação', 'importacao']]
            .map(([nome, k]) => [nome, ...Object.keys(per).map((p) => bdBRL(adiant[p][k]))])}/>
      </Card>

      <Card title={`Notas emitidas na semana (${notasSemana.length})`} style={{ marginBottom: 16 }}>
        <BDTabela vazio="Nenhuma nota na semana." cab={[{ t: 'Data' }, { t: 'Nota' }, { t: 'Cliente' }, { t: 'Valor (R$)', num: true }]}
          linhas={notasSemana.map((n) => [bdData(n.data), n.numero, n.cliente || '—', bdBRL(n.valor)])}/>
      </Card>

      <Card title={`Ano ${data.slice(0, 4)}, mês a mês`} style={{ marginBottom: 16 }}>
        <BDGrafico meses={meses}/>
        <BDTabela vazio="Sem dados." cab={[{ t: 'Mês' }, { t: 'Emitido', num: true }, { t: 'Recebido', num: true }, { t: 'Pago', num: true }, { t: 'Diferença', num: true }]}
          linhas={meses.map((m) => [m.mes, bdBRL(m.emitido), bdBRL(m.recebido), bdBRL(m.pago), bdBRL(m.saldo)])}/>
      </Card>

      <Card title="De onde veio (R$)" style={{ marginBottom: 16 }}>{grupos('R')}</Card>
      <Card title="Para onde foi (R$)" style={{ marginBottom: 16 }}>{grupos('P')}</Card>

      <Card title="Títulos de clientes vencidos" style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 13, margin: '0 0 8px' }}>
          <b>{bdBRL(venc.total)}</b> em {venc.qtd} títulos; {bdBRL(venc.noAno)} venceram em {data.slice(0, 4)}. Situação na hora da leitura, com vencimento antes do dia escolhido. Abaixo, os 20 maiores.
        </p>
        <BDTabela vazio="Nenhum título vencido." cab={[{ t: 'Cliente' }, { t: 'Desde' }, { t: 'Títulos', num: true }, { t: 'Em aberto (R$)', num: true }]}
          linhas={venc.clientes.slice(0, 20).map((c) => [c.cliente, bdDataLonga(c.desde), c.qtd, bdBRL(c.valor)])}/>
      </Card>
    </React.Fragment>
  );
}

window.AnaliseBordero = AnaliseBordero;
