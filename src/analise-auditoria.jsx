/* CRM › Análise › Auditoria HUB × Omie (/crm/crm-analise/auditoria). Regras em analise-auditoria-calc.js. docs/modulos/02_crm.md, 2.5.12. */
const audNum = (n) => (n ? Math.round(n).toLocaleString('pt-BR') : '0');
const audData = (d) => (d ? d.split('-').reverse().join('/') : '—');
const audTd = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };

function AudTabela({ id, titulo, resumo, cabecalho, linhas, direita = [], vazio, nota }) {
  return (
    <div id={id} style={{ scrollMarginTop: 80 }}><Card title={titulo} style={{ marginBottom: 16 }}>
      <p style={{ fontSize: 13, margin: '0 0 10px', fontWeight: 600 }}>{resumo}</p>
      {linhas.length ? (
        <div className="table-wrap">
          <table className="t">
            <thead><tr>{cabecalho.map((c, i) => <th key={c} style={direita.includes(i) ? audTd : undefined}>{c}</th>)}</tr></thead>
            <tbody>
              {linhas.map((l) => <tr key={l.chave} style={{ cursor: 'default' }}>{l.celulas.map((c, i) => <td key={i} style={direita.includes(i) ? audTd : undefined}>{c}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      ) : <p style={{ fontSize: 13, margin: 0, color: 'var(--fg3)' }}>{vazio}</p>}
      {nota ? <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '10px 0 0' }}>{nota}</p> : null}
    </Card></div>
  );
}

function AnaliseAuditoria() {
  const A = window.AnaliseAuditoriaCalc;
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const ano = Number(hoje.slice(0, 4));
  const [estado, setEstado] = React.useState({ carregando: true, erro: null, base: null });

  const carregar = React.useCallback(() => {
    let vivo = true;
    setEstado({ carregando: true, erro: null, base: null });
    window.AnaliseStore.carregarAuditoria(ano)
      .then((base) => { if (vivo) setEstado({ carregando: false, erro: null, base }); })
      .catch((e) => { if (vivo) setEstado({ carregando: false, erro: e.message, base: null }); });
    return () => { vivo = false; };
  }, [ano]);
  React.useEffect(carregar, [carregar]);

  if (estado.carregando) return <Card title="Auditoria HUB × Omie"><p style={{ fontSize: 13, margin: 0 }}>Carregando…</p></Card>;
  if (estado.erro) {
    return <Card title="Não foi possível carregar"><p style={{ fontSize: 13 }}>{estado.erro}</p><Button onClick={carregar}>Tentar de novo</Button></Card>;
  }
  const b = estado.base;
  if (!b.ultimaOk) return <Card title="Auditoria HUB × Omie"><p style={{ fontSize: 13, margin: 0 }}>Os dados ainda não foram lidos do Omie.</p></Card>;

  const dossies = new Map(b.dossies.map((d) => [d.id, d]));
  const completa = (linhas) => window.AcompanhamentoObraStore.resumoProgresso(linhas).pct === 100;
  const mont = A.montadores(b.pagamentos, b.diario, dossies, new Map(b.parceiros.map((p) => [p.id, p.nome])), completa);
  const venc = A.vencidosComObra(b.vencidos, dossies, new Map(b.clientes.map((c) => [c.id, Number(c.codigo_cliente_omie)])));
  const emb = A.embarques(b.embarques, hoje);
  const ent = A.entregas(dossies);
  const omie = A.pontosOmie({ dre: window.AnaliseDreCalc.calcular(b.notas, b.titulos, ano), notas: b.notasInutilizadas, lancamentos: b.lancamentos, ano });
  const semEntrega = [...ent.instalacao.sem, ...ent.entregue.sem];

  return (
    <div style={{ marginTop: 12 }}>
      <p style={{ fontSize: 12, color: 'var(--fg3)', margin: '0 0 12px' }}>
        Pontos para decidir, com os dados de agora. A tela só aponta: nada é alterado no HUB nem no Omie.
        Omie lido em {new Date(b.ultimaOk.terminado_em).toLocaleString('pt-BR')}.
      </p>
      {(() => {
        const ir = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: window.avMenosMovimento() ? 'auto' : 'smooth', block: 'start' }); };
        const pontosOmie = (omie.inutilizadas.qtd ? 1 : 0) + (omie.pagoComoAdiantamentoDeCliente.qtd ? 1 : 0) + (omie.semCusto ? 1 : 0) + (omie.semLinha ? 1 : 0);
        const cartoes = [
          ['aud-montadores', 'Montadores com obra sem conclusão', mont.linhas.length, mont.total ? 'R$ ' + audNum(mont.total) + ' em aberto' : 'Nada em aberto'],
          ['aud-vencidos', 'Clientes com obra e vencidos', venc.linhas.length, venc.total ? 'R$ ' + audNum(venc.total) + ' vencidos' : 'Nenhum vencido'],
          ['aud-embarques', 'Embarques com datas trocadas', emb.length, emb.length ? 'Datas para conferir' : 'Datas coerentes'],
          ['aud-entregas', 'Entregas sem marcação', semEntrega.length, `De ${ent.instalacao.total + ent.entregue.total} obras`],
          ['aud-omie', `Pontos do cálculo no Omie`, pontosOmie, 'Mudam a DRE ou o caixa'],
        ];
        return (
          <div className="av-alertas">
            {cartoes.map(([id, rotulo, n, sub], i) => (
              <button key={id} type="button" className={'av-vidro av-alerta' + (n ? ' av-alerta--aviso av-pulsa' : '')} style={{ animationDelay: (i * 0.07) + 's' }}
                onClick={() => ir(id)} aria-label={`${rotulo}: ${n}. Ver a lista`}>
                <span className="av-kpi__rot">{rotulo}</span>
                <span className="av-kpi__val">{n}</span>
                <span className="av-kpi__sub">{sub}</span>
              </button>
            ))}
          </div>
        );
      })()}
      <AudTabela id="aud-montadores" titulo="1. Montadores com parcela em aberto e obra sem conclusão"
        resumo={`${audNum(mont.total)} em aberto em ${mont.linhas.length} obra(s).`}
        cabecalho={['Obra', 'Montador', 'Diário de Obra', 'Último registro', 'Próxima data', 'Em aberto (R$)']} direita={[5]}
        linhas={mont.linhas.map((l) => ({ chave: l.dossier, celulas: [`${l.obra} (${l.dossier})`, l.empresas, l.itens ? `${l.feitos} de ${l.itens}` : 'sem Diário', audData(l.ultimo), audData(l.vencimento), audNum(l.valor)] }))}
        vazio="Nenhuma parcela aberta em obra sem conclusão."
        nota={mont.qtdSemObra ? `Há ainda ${mont.qtdSemObra} parcela(s) de montador em aberto (R$ ${audNum(mont.semObra)}) sem obra ligada no HUB; não dá para conferir.` : null}/>
      <AudTabela id="aud-vencidos" titulo="2. Clientes com obra e títulos vencidos"
        resumo={`${audNum(venc.total)} vencidos em ${venc.linhas.length} cliente(s) com obra.`}
        cabecalho={['Cliente', 'Vencido desde', 'Situação da obra', 'Títulos', 'Vencido (R$)']} direita={[3, 4]}
        linhas={venc.linhas.map((l) => ({ chave: l.codigo || l.cliente, celulas: [l.cliente + (l.porNome ? ' (ligado pelo nome, conferir)' : ''), audData(l.desde), l.situacao, l.titulos, audNum(l.valor)] }))}
        vazio="Nenhum cliente com obra aparece com título vencido."
        nota={`${venc.obrasSemCliente} de ${venc.obras} dossiês não têm o cliente ligado; neles a busca é só pelo nome.`}/>
      <AudTabela id="aud-embarques" titulo="3. Embarques com datas que não batem"
        resumo={`${emb.length} embarque(s) para conferir.`}
        cabecalho={['Embarque', 'Etapa', 'O que não bate']}
        linhas={emb.map((l) => ({ chave: l.nome, celulas: [l.nome, l.etapa, l.motivos] }))}
        vazio="Nenhum embarque com datas incoerentes."/>
      <AudTabela id="aud-entregas" titulo="4. Entrega do equipamento sem marcação"
        resumo={`Sem marcação em ${ent.instalacao.sem.length} de ${ent.instalacao.total} obras em instalação e em ${ent.entregue.sem.length} de ${ent.entregue.total} já entregues.`}
        cabecalho={['Obra', 'Situação']}
        linhas={semEntrega.map((d) => ({ chave: d.id, celulas: [`${d.client_name} (${d.id})`, d.status_master] }))}
        vazio="Todas com a entrega marcada."/>
      <AudTabela id="aud-omie" titulo={`Pontos do cálculo no Omie (${ano})`}
        resumo="O que muda a DRE ou o caixa se for acertado no Omie."
        cabecalho={['Ponto', 'Quantidade', 'Valor (R$)']} direita={[1, 2]}
        linhas={[
          { chave: 'custo', celulas: ['Vendas de itens sem custo médio (o custo é estimado)', '—', audNum(omie.semCusto)] },
          { chave: 'inut', celulas: ['Notas de saída inutilizadas (ficam fora das contas)', omie.inutilizadas.qtd, audNum(omie.inutilizadas.valor)] },
          { chave: 'adiant', celulas: ['Pagamentos lançados na categoria de adiantamento de clientes', omie.pagoComoAdiantamentoDeCliente.qtd, audNum(omie.pagoComoAdiantamentoDeCliente.valor)] },
          { chave: 'linha', celulas: ['Títulos em categoria sem linha na DRE', '—', audNum(omie.semLinha)] },
        ]}
        vazio=""/>
    </div>
  );
}

window.AnaliseAuditoria = AnaliseAuditoria;
