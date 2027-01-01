/* Financeiro & Preços › Fiscal & Reforma (/adm-financeiro/fiscal-reforma/<aba>). docs/modulos/05_financeiro_precos.md, 5.7.
   Fase 1: Painel e Recuperação (PIS/Cofins com ICMS na base, Tema 69); fase 3: Apuração (CBS/IBS por mês); fase 4: Transição
   2027–2033. Tudo só consulta, sobre a cópia das notas do Omie da CRM › Análise. Regras em fiscal-recuperacao-calc.js,
   fiscal-apuracao-calc.js e fiscal-transicao-calc.js; leitura em fiscal-store.js. Notas e Produtos são da fase 2.
   Quem vê os números: Gelson, Diego e Juliana (fiscal_reforma_pode(); a trava está no banco, aqui a tela só decide o que mostrar). */
const FR_ABAS = [
  { key: 'painel', label: 'Painel' },
  { key: 'notas', label: 'Notas' },
  { key: 'produtos', label: 'Produtos' },
  { key: 'recuperacao', label: 'Recuperação' },
  { key: 'transicao', label: 'Transição 2027–2033' },
  { key: 'apuracao', label: 'Apuração e prazos' },
];
const FR_PROXIMAS = {
  notas: ['Fase 2', 'Notas de entrada e saída item a item, com alerta de nota sem grupo IBS/CBS, sem cClassTrib, CFOP incoerente e PIS/Cofins com ICMS na base, e importação de XML.'],
  produtos: ['Fase 2', 'Cada peça com NCM, CST, cClassTrib, monofásico/ICMS-ST e custo líquido depois do crédito de CBS/IBS. Hoje a lista de NCM a conferir já aparece no Painel.'],
};
const frBRL = (n) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const frBRL0 = (n) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const frData = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '—');
const frHoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const FR_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const frMes = (m) => FR_MESES[Number(m.slice(5, 7)) - 1] + '/' + m.slice(2, 4);

function FRAviso() {
  return (
    <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }} data-testid="fiscal-aviso-estimativa">
      Estimativa pelo PIS e pela Cofins <b>destacados nas notas</b> (cópia do Omie), já descontadas as devoluções de venda.
      O valor recuperável de verdade sai da EFD-Contribuições e dos pagamentos, que a Contabilidade confirma. O hub não transmite nada ao fisco.
    </p>
  );
}

function FRPainel({ r, produtosSuspeitos, prazo, leitura }) {
  const t = r.totais;
  return (
    <div>
      <div className="grid-4" style={{ marginBottom: 16 }}>
        <KPI label="Possível PIS/Cofins a recuperar" value={frBRL0(t.total)} sub="ICMS na base · estimativa"/>
        <KPI label="Notas com ICMS na base" value={t.notas.toLocaleString('pt-BR')} sub={t.devolucoes ? `${t.devolucoes} devoluções descontadas` : 'vendas'}/>
        <KPI label="Última venda com ICMS na base" value={frData(r.ultimaComIcms)} sub={`${t.semIcms.toLocaleString('pt-BR')} notas já sem ICMS`}/>
        <KPI label="Peças com NCM a conferir" value={String(produtosSuspeitos.length)} sub="veículo, combustível e afins"/>
      </div>
      <div className="grid-2" style={{ gap: 16 }}>
        <Card title="Prazo de 5 anos" sub="Contado do pagamento (CTN, art. 168)">
          <p style={{ fontSize: 13, margin: '0 0 8px' }} data-testid="fiscal-prescricao">
            A competência mais antiga ainda no prazo é <b>{frMes(prazo.competencia)}</b>, que pode ser pedida até <b>{frData(prazo.prazoAte)}</b>.
            Cada mês que passa, um mês de pagamento sai do prazo.
          </p>
          <p style={{ fontSize: 12, color: 'var(--fg3)', margin: 0 }}>
            Supõe o pagamento no vencimento (dia 25 do mês seguinte). As notas no hub começam em 2025: 2022 a 2024 dependem dos arquivos da Contabilidade.
          </p>
        </Card>
        <Card title="Peças com NCM a conferir" sub="Suspeita, não correção: conferir com a Engenharia e o despachante">
          {produtosSuspeitos.length ? (
            <div className="table-wrap">
              <table className="t" data-testid="fiscal-ncm-suspeitos">
                <thead><tr><th>Código</th><th>Descrição</th><th>NCM</th><th>Parece</th></tr></thead>
                <tbody>{produtosSuspeitos.slice(0, 30).map((p) => (
                  <tr key={p.codigo} style={{ cursor: 'default' }}><td>{p.codigo}</td><td>{p.descricao}</td><td className="mono">{p.ncm}</td><td>{p.motivo}</td></tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>Nenhuma peça ativa com NCM dessas listas.</p>}
        </Card>
      </div>
      <FRAviso/>
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '6px 0 0' }}>Última leitura das notas do Omie: {leitura ? new Date(leitura).toLocaleString('pt-BR') : '—'} (CRM › Análise).</p>
    </div>
  );
}

function FRRecuperacao({ r }) {
  const anoAtual = Number(frHoje().slice(0, 4));
  const anos = [];
  for (let a = anoAtual - 5; a < anoAtual; a++) anos.push(String(a));
  /* Todo ano que entrou no total aparece numa linha (ex.: devolução do ano atual), para a tabela fechar com o Total. */
  r.anos.forEach((a) => { if (!anos.includes(a.ano)) anos.push(a.ano); });
  anos.sort();
  const porAno = Object.fromEntries(r.anos.map((a) => [a.ano, a]));
  const max = Math.max(1, ...r.meses.map((m) => m.total));
  const ex = r.exemplo;
  return (
    <div>
      <Card title="PIS e Cofins pagos a mais por ano" sub="ICMS destacado dentro da base (STF, Tema 69 — RE 574.706)">
        <div className="table-wrap">
          <table className="t" data-testid="fiscal-recuperacao-anos">
            <thead><tr><th>Ano</th><th>Fonte</th><th style={{ textAlign: 'right' }}>Notas</th><th style={{ textAlign: 'right' }}>ICMS nas notas</th><th style={{ textAlign: 'right' }}>PIS a mais</th><th style={{ textAlign: 'right' }}>Cofins a mais</th><th style={{ textAlign: 'right' }}>Total</th></tr></thead>
            <tbody>
              {anos.map((ano) => {
                const a = porAno[ano];
                if (!a) return <tr key={ano} style={{ cursor: 'default' }}><td>{ano}</td><td colSpan={6} style={{ color: 'var(--fg3)' }}>Sem notas no hub: pedir EFD-Contribuições e pagamentos à Contabilidade.</td></tr>;
                return (
                  <tr key={ano} style={{ cursor: 'default' }}>
                    <td>{ano}</td><td>Notas no hub</td>
                    <td style={{ textAlign: 'right' }}>{a.notas.toLocaleString('pt-BR')}{a.devolucoes ? ` (−${a.devolucoes} dev.)` : ''}</td>
                    <td style={{ textAlign: 'right' }}>{frBRL(a.icms)}</td><td style={{ textAlign: 'right' }}>{frBRL(a.pis)}</td>
                    <td style={{ textAlign: 'right' }}>{frBRL(a.cofins)}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{frBRL(a.total)}</td>
                  </tr>
                );
              })}
              <tr style={{ cursor: 'default', fontWeight: 700 }}><td>Total</td><td></td><td></td><td style={{ textAlign: 'right' }}>{frBRL(r.totais.icms)}</td><td style={{ textAlign: 'right' }}>{frBRL(r.totais.pis)}</td><td style={{ textAlign: 'right' }}>{frBRL(r.totais.cofins)}</td><td style={{ textAlign: 'right' }}>{frBRL(r.totais.total)}</td></tr>
            </tbody>
          </table>
        </div>
        <FRAviso/>
      </Card>
      <div className="grid-2" style={{ gap: 16, marginTop: 16 }}>
        <Card title="Por mês" sub="Valor líquido de devoluções">
          {r.meses.length ? (
            <div role="img" aria-label="PIS e Cofins a mais por mês" style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 160 }}>
              {r.meses.map((m) => (
                <div key={m.mes} title={`${frMes(m.mes)}: ${frBRL(m.total)}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                  <div style={{ width: '100%', height: Math.max(1, Math.max(0, m.total) / max * 130), background: 'var(--accent, #F5C400)', borderRadius: 3 }}/>
                  <span style={{ fontSize: 9, color: 'var(--fg3)', marginTop: 4, whiteSpace: 'nowrap' }}>{m.mes.slice(5) === '01' || m.mes.slice(5) === '07' ? frMes(m.mes) : ''}</span>
                </div>
              ))}
            </div>
          ) : <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>Nenhuma nota com ICMS na base.</p>}
        </Card>
        <Card title="Memória de cálculo" sub="A venda mais recente com ICMS na base">
          {ex ? (
            <table className="t" data-testid="fiscal-memoria"><tbody>
              {[
                ['Nota', `${ex.numero} · ${frData(ex.data)} · CFOP ${(ex.cfops || []).join(', ')}`],
                ['Valor dos produtos', frBRL(ex.valorProdutos)],
                ['ICMS destacado', frBRL(ex.icms)],
                ['PIS + Cofins na nota', `${frBRL(ex.pisNota)} + ${frBRL(ex.cofinsNota)}`],
                [`Certo, sem ICMS na base (${frBRL(ex.baseCerta)})`, `${frBRL(ex.pisCerto)} + ${frBRL(ex.cofinsCerto)}`],
                ['Pago a mais', frBRL(ex.aMais)],
              ].map(([a, b], i, arr) => (
                <tr key={a} style={{ cursor: 'default', fontWeight: i === arr.length - 1 ? 700 : 400 }}><td>{a}</td><td style={{ textAlign: 'right' }}>{b}</td></tr>
              ))}
            </tbody></table>
          ) : <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>Nenhuma nota com ICMS na base.</p>}
        </Card>
      </div>
      <Card title="Outras frentes" sub="Entram com a leitura dos itens das notas (fase 2)" style={{ marginTop: 16 }}>
        <p style={{ fontSize: 13, margin: 0 }}>
          <b>Monofásicos</b> dependem da classificação certa do NCM (ver o Painel). <b>ICMS-ST</b>: o hub ainda não guarda o ICMS-ST por item.
        </p>
      </Card>
    </div>
  );
}

const frPct = (f, casas = 2) => (f == null ? '—' : (f * 100).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas }) + '%');

/* Fase 3: CBS e IBS por mês, débito das vendas × crédito das notas de entrada próprias. */
function FRApuracao() {
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, r: null });
  React.useEffect(() => {
    let vivo = true;
    window.FiscalStore.carregarCbsIbs()
      .then((notas) => { if (vivo) setEstado({ carregando: false, erro: null, r: window.FiscalApuracaoCalc.apurar(notas) }); })
      .catch((e) => { if (vivo) setEstado({ carregando: false, erro: (e && e.message) || String(e), r: null }); });
    return () => { vivo = false; };
  }, []);
  if (estado.carregando) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Lendo a CBS e o IBS das notas…</div>;
  if (estado.erro) return <Card title="Não foi possível ler as notas"><p style={{ fontSize: 13, margin: 0 }} data-testid="fiscal-erro">{estado.erro}</p></Card>;
  const { meses, total } = estado.r;
  const ano = frHoje().slice(0, 4);
  const doAno = meses.filter((m) => m.mes.startsWith(ano));
  const ult = meses[meses.length - 1];
  return (
    <div>
      <div className="grid-4" style={{ marginBottom: 16 }}>
        <KPI label={`CBS nas vendas (${ult ? frMes(ult.mes) : '—'})`} value={frBRL0(ult ? ult.debitoCbs : 0)} sub="débito, menos devoluções"/>
        <KPI label={`CBS nas entradas (${ult ? frMes(ult.mes) : '—'})`} value={frBRL0(ult ? ult.creditoCbs : 0)} sub="crédito das notas próprias"/>
        <KPI label={`Saldo de CBS (${ult ? frMes(ult.mes) : '—'})`} value={frBRL0(ult ? ult.saldoCbs : 0)} sub={ult && ult.teste ? 'ano de teste: não se recolhe' : 'a conferir com a apuração'}/>
        <KPI label={`CBS + IBS em ${ano}`} value={frBRL0(doAno.reduce((s, m) => s + m.saldoCbs + m.saldoIbs, 0))} sub="saldo acumulado no ano"/>
      </div>
      <Card title="CBS e IBS por mês" sub="Destacados nas notas do Omie. 2026 é ano de teste (CBS 0,9% e IBS 0,1%, compensáveis).">
        {meses.length ? (
          <div className="table-wrap">
            <table className="t" data-testid="fiscal-apuracao-meses">
              <thead><tr><th>Mês</th><th style={{ textAlign: 'right' }}>CBS vendas</th><th style={{ textAlign: 'right' }}>CBS entradas</th><th style={{ textAlign: 'right' }}>Saldo CBS</th><th style={{ textAlign: 'right' }}>IBS vendas</th><th style={{ textAlign: 'right' }}>IBS entradas</th><th style={{ textAlign: 'right' }}>Saldo IBS</th><th>Situação</th></tr></thead>
              <tbody>
                {meses.slice().reverse().map((m) => (
                  <tr key={m.mes} style={{ cursor: 'default' }}>
                    <td>{frMes(m.mes)}</td>
                    <td style={{ textAlign: 'right' }}>{frBRL(m.debitoCbs)}</td><td style={{ textAlign: 'right' }}>{frBRL(m.creditoCbs)}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{frBRL(m.saldoCbs)}</td>
                    <td style={{ textAlign: 'right' }}>{frBRL(m.debitoIbs)}</td><td style={{ textAlign: 'right' }}>{frBRL(m.creditoIbs)}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{frBRL(m.saldoIbs)}</td>
                    <td>{m.teste ? 'teste (não se recolhe)' : 'conferir com a Contabilidade'}</td>
                  </tr>
                ))}
                <tr style={{ cursor: 'default', fontWeight: 700 }}><td>Total</td><td style={{ textAlign: 'right' }}>{frBRL(total.debitoCbs)}</td><td style={{ textAlign: 'right' }}>{frBRL(total.creditoCbs)}</td><td style={{ textAlign: 'right' }}>{frBRL(total.saldoCbs)}</td><td style={{ textAlign: 'right' }}>{frBRL(total.debitoIbs)}</td><td style={{ textAlign: 'right' }}>{frBRL(total.creditoIbs)}</td><td style={{ textAlign: 'right' }}>{frBRL(total.saldoIbs)}</td><td></td></tr>
              </tbody>
            </table>
          </div>
        ) : <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>Nenhuma nota com CBS ou IBS destacados.</p>}
        <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }} data-testid="fiscal-apuracao-aviso">
          O crédito só inclui as notas de entrada emitidas pela VerticalParts (importação, por exemplo): as compras de fornecedor nacional não vêm na listagem do Omie, então o crédito real é maior e o saldo real é menor.
          O valor a recolher é o da apuração da Receita, conferido pela Contabilidade; o hub não transmite nada.
        </p>
      </Card>
      <Card title="Obrigações" sub="Datas a confirmar com a Contabilidade" style={{ marginTop: 16 }}>
        <ul style={{ fontSize: 13, margin: 0, paddingLeft: 18 }}>
          <li>Apuração mensal da CBS e do IBS: conferir o que a Receita calculou com esta tabela.</li>
          <li>EFD-Contribuições: continua para as competências de PIS/Cofins até dez/2026.</li>
          <li>Pedido de restituição ou compensação (PER/DCOMP) do PIS/Cofins pago a mais: transmitido pela Contabilidade.</li>
        </ul>
      </Card>
    </div>
  );
}

/* Fase 4: carga de cada ano numa venda de referência, com o cronograma do ADCT. Nada é gravado. */
function FRTransicao() {
  const [par, setPar] = React.useState({ carregando: true, erro: null });
  const [entrada, setEntrada] = React.useState({ valor: '1000', icms: '', cbs: '', ibsCheio: '' });
  React.useEffect(() => {
    let vivo = true;
    window.FiscalStore.carregarParametros()
      .then((p) => {
        if (!vivo) return;
        setPar({ carregando: false, erro: null, p });
        setEntrada((e) => ({ ...e, icms: p && p.icms_venda_pct != null ? String(Number(p.icms_venda_pct) * 100) : '', cbs: p && p.cbs_pct != null ? String(Number(p.cbs_pct) * 100) : '' }));
      })
      .catch((e) => { if (vivo) setPar({ carregando: false, erro: (e && e.message) || String(e) }); });
    return () => { vivo = false; };
  }, []);
  const n = (s) => { const v = Number(String(s).replace(',', '.')); return Number.isFinite(v) ? v : null; };
  const valor = n(entrada.valor), icms = n(entrada.icms), cbs = n(entrada.cbs);
  const ibsCheio = String(entrada.ibsCheio).trim() === '' ? null : n(entrada.ibsCheio);
  const pronto = valor != null && valor > 0 && icms != null && cbs != null;
  const linhas = pronto ? window.FiscalTransicaoCalc.simular({ valor, icms: icms / 100, cbs: cbs / 100, ibsCheio: ibsCheio == null ? null : ibsCheio / 100 }) : [];
  const base = linhas.find((l) => l.ano === 2026);
  const campo = (k, rotulo, dica) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
      <span>{rotulo}</span>
      <input className="input" inputMode="decimal" value={entrada[k]} onChange={(e) => setEntrada({ ...entrada, [k]: e.target.value })} placeholder={dica}/>
    </label>
  );
  if (par.carregando) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Lendo os parâmetros…</div>;
  return (
    <div>
      {par.erro ? <p style={{ fontSize: 12, color: 'var(--fg3)' }}>Não li os parâmetros da Precificação ({par.erro}); preencha à mão.</p> : null}
      <Card title="Venda de referência" sub="CBS e ICMS vêm dos parâmetros da Precificação; o IBS cheio ainda não foi fixado pelo Senado">
        <div className="grid-4">
          {campo('valor', 'Valor da venda (R$)', '1000')}
          {campo('icms', 'ICMS hoje (%)', 'ex.: 12')}
          {campo('cbs', 'CBS cheia (%)', 'ex.: 10,4')}
          {campo('ibsCheio', 'IBS cheio estimado (%)', 'estimativa, opcional')}
        </div>
      </Card>
      <Card title="Imposto destacado na venda, por ano" sub="Antes dos créditos das compras (ADCT arts. 125 a 129, EC 132/2023)" style={{ marginTop: 16 }}>
        {pronto ? (
          <div className="table-wrap">
            <table className="t" data-testid="fiscal-transicao-anos">
              <thead><tr><th>Ano</th><th style={{ textAlign: 'right' }}>ICMS</th><th style={{ textAlign: 'right' }}>PIS/Cofins</th><th style={{ textAlign: 'right' }}>CBS</th><th style={{ textAlign: 'right' }}>IBS</th><th style={{ textAlign: 'right' }}>Total</th><th style={{ textAlign: 'right' }}>Diferença para 2026</th></tr></thead>
              <tbody>{linhas.map((l) => (
                <tr key={l.ano} style={{ cursor: 'default' }}>
                  <td>{l.ano}</td>
                  <td style={{ textAlign: 'right' }}>{frBRL(l.icmsRs)} <span style={{ color: 'var(--fg3)' }}>({frPct(l.icmsPct)})</span></td>
                  <td style={{ textAlign: 'right' }}>{l.pisCofins ? frBRL(l.pisCofinsRs) : '—'}</td>
                  <td style={{ textAlign: 'right' }}>{l.ano === 2026 ? 'teste, compensada' : frBRL(l.cbsRs)}</td>
                  <td style={{ textAlign: 'right' }}>{l.ano === 2026 ? 'teste, compensado' : l.ibsRs == null ? 'informe a estimativa' : <span>{frBRL(l.ibsRs)}{l.ibsEstimado ? ' (estimado)' : ''}</span>}</td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>{l.total == null ? '—' : frBRL(l.total)}</td>
                  <td style={{ textAlign: 'right' }}>{l.total == null || !base ? '—' : (l.total - base.total >= 0 ? '+' : '') + frBRL(l.total - base.total)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>Preencha o valor, o ICMS e a CBS.</p>}
        <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }} data-testid="fiscal-transicao-aviso">
          É o imposto que sai na nota de venda, não o custo final: a partir de 2027 a CBS e o IBS das compras viram crédito (também no Lucro Presumido) e, para o cliente contribuinte, os da venda também. Cálculo simplificado para comparar os anos: ICMS sobre o valor da venda, CBS e IBS sobre o valor sem o ICMS, sem o ICMS sobre a CBS/IBS que a Precificação aplica (5.2.6 item 16).
          De 2029 a 2032 o IBS entra como estimativa (IBS cheio × a parte que o ICMS perdeu), porque o Senado fixa a alíquota a cada ano. Em 2027 e 2028 a lei reduz a CBS em 0,1 ponto; confira se o parâmetro já desconta isso.
        </p>
      </Card>
    </div>
  );
}

function FiscalReformaPage() {
  const [aba, setAba] = window.useRouteTab('fiscal-reforma', 'painel', FR_ABAS.map((a) => a.key));
  const [pode, setPode] = React.useState(null);
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, notas: null, produtos: null, leitura: null });

  React.useEffect(() => {
    let vivo = true;
    const conferir = () => window.FiscalStore.pode().then((ok) => { if (vivo) setPode(ok); });
    conferir();
    window.addEventListener('vpprd:user', conferir);
    return () => { vivo = false; window.removeEventListener('vpprd:user', conferir); };
  }, []);

  React.useEffect(() => {
    if (!pode) return undefined;
    let vivo = true;
    setEstado((s) => ({ ...s, carregando: true, erro: null }));
    Promise.all([window.FiscalStore.carregarNotas(), window.FiscalStore.carregarProdutos(), window.FiscalStore.ultimaLeitura()])
      .then(([notas, produtos, leitura]) => { if (vivo) setEstado({ carregando: false, erro: null, notas, produtos, leitura }); })
      .catch((e) => { if (vivo) setEstado({ carregando: false, erro: (e && e.message) || String(e), notas: null, produtos: null, leitura: null }); });
    return () => { vivo = false; };
  }, [pode]);

  const C = window.FiscalRecuperacaoCalc;
  const resumo = React.useMemo(() => (estado.notas ? C.resumir(estado.notas) : null), [estado.notas]);
  const suspeitos = React.useMemo(() => (estado.produtos || [])
    .filter((p) => p.ativo !== false)
    .map((p) => ({ ...p, motivo: C.ncmSuspeito(p.ncm) }))
    .filter((p) => p.motivo), [estado.produtos]);

  const cabecalho = (
    <div className="page-head">
      <div className="page-head__l">
        <div className="page-head__eyebrow"><span className="vp-rule"/>Financeiro · Fiscal</div>
        <h1 className="page-head__title">Fiscal & Reforma</h1>
        <p className="page-head__sub">Crédito a recuperar, notas, produtos e prazos da VerticalParts (Lucro Presumido). Só consulta.</p>
      </div>
    </div>
  );

  if (pode === null) return <div className="page fade-in">{cabecalho}<div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Conferindo o acesso…</div></div>;
  if (!pode) {
    return (
      <div className="page fade-in" data-testid="fiscal-restrito">
        {cabecalho}
        <Card title="Acesso restrito">
          <p style={{ fontSize: 13, margin: 0 }}>Esta tela é só do Gelson, do Diego e da Juliana. Se você deveria ter acesso, fale com o Gelson.</p>
        </Card>
      </div>
    );
  }
  const atual = FR_ABAS.find((a) => a.key === aba) || FR_ABAS[0];
  let corpo;
  if (FR_PROXIMAS[atual.key]) {
    const [fase, texto] = FR_PROXIMAS[atual.key];
    corpo = <Card title={atual.label} sub={fase}><p style={{ fontSize: 13, margin: 0 }}>{texto}</p><p style={{ fontSize: 12, margin: '8px 0 0', color: 'var(--fg3)' }}>Ainda não está pronta.</p></Card>;
  } else if (atual.key === 'apuracao') {
    corpo = <FRApuracao/>;
  } else if (atual.key === 'transicao') {
    corpo = <FRTransicao/>;
  } else if (estado.carregando) {
    corpo = <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Lendo as notas…</div>;
  } else if (estado.erro) {
    corpo = <Card title="Não foi possível ler as notas"><p style={{ fontSize: 13, margin: 0 }} data-testid="fiscal-erro">{estado.erro}</p></Card>;
  } else if (atual.key === 'painel') {
    corpo = <FRPainel r={resumo} produtosSuspeitos={suspeitos} prazo={C.prescricao(frHoje())} leitura={estado.leitura}/>;
  } else {
    corpo = <FRRecuperacao r={resumo}/>;
  }
  return (
    <div className="page fade-in">
      {cabecalho}
      <Tabs tabs={FR_ABAS} active={atual.key} onChange={setAba}/>
      {corpo}
    </div>
  );
}

window.FiscalReformaPage = FiscalReformaPage;
