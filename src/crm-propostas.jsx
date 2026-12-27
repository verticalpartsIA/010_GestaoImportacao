/* CRM › Propostas & Conversão — painel "Propostas & SLA" (Fase 6B, issue #1556).
   Renderizado por CRMConversaoPage (src/crm.jsx), que decide o acesso e mantém a aba "Origem dos
   Leads" preservada. Usa window.CrmPropostasStore/CrmPropostasCalc (Fase 6A — zero migration, zero
   Edge Function nesta entrega). Visual no nível de /crm/crm-metas: reaproveita CMOndas/CMConta/CMRosto
   (src/crm-metas-graficos.jsx) e as classes cm-heroi, cm-periodo (prefixo), cm-chip, kpi, seg (globais —
   styles/crm-metas.css e styles/app.css já carregadas para a página inteira). Gaveta de tratamento em
   src/crm-propostas-drawer.jsx. CSS próprio em styles/crm-propostas.css. */

const cpHoje = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const cpBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const CP_PERIODO_MIN = '2025-01-01';
/* Só os 5 atalhos que a issue pede, na ordem dela — reaproveita window.CrmMetasCalc.atalhosPeriodo
   (Fase 5 de Vendas e Metas) em vez de duplicar a conta de datas. */
const CP_ATALHOS_CHAVES = ['7dias', 'mes_atual', 'mes_anterior', '30dias', 'ano_atual'];

const CP_PILLS = [
  ['tratamento', 'Precisam de tratamento'],
  ['abertas', 'Abertas'],
  ['convertidas', 'Convertidas'],
  ['perdidas', 'Perdidas'],
  ['todas', 'Todas'],
];

/* Pílula "De/Até" enxuta (reusa as classes cm-periodo-* já carregadas por styles/crm-metas.css, para
   a mesma cara da Fase 5 de Vendas e Metas, sem duplicar o calendário visual inteiro — Art. 21). */
function CPPeriodoSeletor({ de, ate, hoje, onAplicar }) {
  const CM = window.CrmMetasCalc;
  const [aberto, setAberto] = React.useState(false);
  const [deDraft, setDeDraft] = React.useState(de);
  const [ateDraft, setAteDraft] = React.useState(ate);
  const ref = React.useRef(null);
  const atalhos = CP_ATALHOS_CHAVES.map((k) => CM.atalhosPeriodo(hoje).find((a) => a.chave === k)).filter(Boolean);
  const rotulo = atalhos.find((a) => a.de === de && a.ate === ate)?.rotulo || 'Personalizado';

  const abrirOuFechar = () => { if (!aberto) { setDeDraft(de); setAteDraft(ate); } setAberto(!aberto); };
  React.useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e) => { if (ref.current && !ref.current.contains(e.target)) setAberto(false); };
    const esc = (e) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); };
  }, [aberto]);

  const aplicarAtalho = (a) => { onAplicar(a.de, a.ate); setAberto(false); };
  const confirmar = () => {
    if (!deDraft) return;
    const [d, a] = deDraft <= (ateDraft || deDraft) ? [deDraft, ateDraft || deDraft] : [ateDraft || deDraft, deDraft];
    onAplicar(CM.limitarData(d, CP_PERIODO_MIN, hoje), CM.limitarData(a, CP_PERIODO_MIN, hoje));
    setAberto(false);
  };

  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="cm-periodo-pill" aria-haspopup="dialog" aria-expanded={aberto} onClick={abrirOuFechar}>
        <b>{cpBR(de)} → {cpBR(ate)}</b>
        <span className="cm-periodo-pill__rotulo">· {rotulo}</span>
      </button>
      {aberto ? (
        <div role="dialog" aria-label="Escolher período" className="cm-periodo-pop" style={{ position: 'absolute', top: '100%', left: 0, minWidth: 420 }}>
          <div className="cm-periodo-pop__atalhos">
            {atalhos.map((a) => (
              <button key={a.chave} type="button" className={de === a.de && ate === a.ate ? 'is-active' : ''} onClick={() => aplicarAtalho(a)}>{a.rotulo}</button>
            ))}
          </div>
          <div className="cm-periodo-pop__cal">
            <div className="row" style={{ gap: 8 }}>
              <label className="cm-periodo-campo">De<input type="date" value={deDraft} min={CP_PERIODO_MIN} max={hoje} onChange={(e) => setDeDraft(e.target.value)}/></label>
              <label className="cm-periodo-campo">Até<input type="date" value={ateDraft || deDraft} min={CP_PERIODO_MIN} max={hoje} onChange={(e) => setAteDraft(e.target.value)}/></label>
            </div>
            <div className="row sb" style={{ marginTop: 12 }}>
              <span/>
              <span className="row" style={{ gap: 8 }}>
                <Button size="sm" onClick={() => setAberto(false)}>Cancelar</Button>
                <Button size="sm" variant="primary" disabled={!deDraft} onClick={confirmar}>Aplicar</Button>
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </span>
  );
}

function CPKpi({ rotulo, valor, formato, texto, alerta }) {
  return (
    <div className={'kpi' + (alerta ? ' cp-kpi--alerta' : '')}>
      <span className="kpi__stripe"/>
      <div className="kpi__label">{rotulo}</div>
      <div className="kpi__value">{valor === null || valor === undefined ? '—' : <CMConta valor={valor} formato={formato}/>}</div>
      <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 8 }}>{texto}</div>
    </div>
  );
}

function CPHero({ resumo, vendedorFiltrado, vendedorNome, fotoDe, onLimparVendedor, modo }) {
  const nivel = Math.max(0.08, Math.min(1, resumo.taxaConversaoDecididas || 0));
  return (
    <div className="cm-heroi" data-testid="cp-heroi">
      <CMOndas nivel={nivel}/>
      <div className="cm-heroi__c cm-entra" key={(vendedorFiltrado || 'equipe')}>
        {vendedorFiltrado ? <CMRosto nome={vendedorNome} foto={fotoDe(vendedorFiltrado, vendedorNome)} tam={96} onClick={onLimparVendedor}/> : null}
        <div>
          <div style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '.1em' }}>
            {vendedorFiltrado ? vendedorNome : modo === 'vendedor' ? 'Suas propostas' : 'Equipe comercial'}
          </div>
          <div className="cm-heroi__num"><CMConta valor={(resumo.taxaConversaoDecididas || 0) * 100} formato={(v) => Math.round(v) + '%'}/></div>
          <div style={{ fontSize: 13 }}>taxa de conversão — sobre as propostas já decididas</div>
          {vendedorFiltrado ? <button type="button" className="cm-chip" style={{ marginTop: 8, color: '#fff' }} onClick={onLimparVendedor}>← Toda a equipe</button> : null}
        </div>
        <div className="cm-heroi__med">
          <div><b><CMConta valor={resumo.valorAberto} formato={(v) => fmtBRL(v)}/></b><span>em aberto no funil</span></div>
          <div><b><CMConta valor={resumo.emitidas} formato={(v) => Math.round(v)}/></b><span>emitidas</span></div>
          <div><b><CMConta valor={resumo.abertas} formato={(v) => Math.round(v)}/></b><span>abertas</span></div>
          <div><b><CMConta valor={resumo.convertidas} formato={(v) => Math.round(v)}/></b><span>convertidas</span></div>
          <div><b><CMConta valor={resumo.perdidas} formato={(v) => Math.round(v)}/></b><span>perdidas</span></div>
        </div>
      </div>
      {resumo.slaEstourado > 0 ? <div className="cp-hero-alerta">⚠ {resumo.slaEstourado} proposta(s) com SLA de follow-up estourado</div> : null}
    </div>
  );
}

function CPRankingVendedores({ ranking, vendedorAtivo, fotoDe, onEscolher }) {
  if (!ranking.length) return <p className="cp-vazio">Sem propostas no período.</p>;
  const max = Math.max(1, ...ranking.map((r) => r.emitidas));
  return ranking.map((r) => (
    <div key={r.chave} className={'cp-rank-linha' + (vendedorAtivo === r.chave ? ' is-on' : '')} onClick={() => onEscolher(r.chave)}>
      <CMRosto nome={r.nome} foto={fotoDe(r.chave, r.nome)} tam={36} onClick={() => onEscolher(r.chave)}/>
      <div className="cp-rank-linha__meio">
        <div className="row sb"><b>{r.nome}</b><span>{r.emitidas} emitida(s)</span></div>
        <div className="cm-barra"><div style={{ width: (r.emitidas / max * 100) + '%' }}/></div>
        <div className="cp-rank-linha__sub">
          {Math.round(r.taxaConversao * 100)}% conversão · {fmtBRL(r.valorAberto)} em aberto
          {r.slaEstourado ? <Badge variant="danger" style={{ marginLeft: 6 }}>{r.slaEstourado} SLA estourado</Badge> : null}
        </div>
      </div>
    </div>
  ));
}

function CPBarraLista({ itens, total, vazio }) {
  if (!itens.length) return <p className="cp-vazio">{vazio}</p>;
  return itens.map(([chave, rotulo, qtd]) => (
    <div key={chave} className="row sb" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
      <span style={{ fontSize: 13 }}>{rotulo}</span>
      <div className="row gap-2"><CRMBarra valor={qtd} total={total}/><b style={{ fontSize: 13, width: 24, textAlign: 'right' }}>{qtd}</b></div>
    </div>
  ));
}

function CPSlaConfigModal({ config, onClose, onSalvo }) {
  const [followup, setFollowup] = React.useState(String(config.sla_followup_dias_uteis));
  const [emissao, setEmissao] = React.useState(String(config.sla_emissao_dias_uteis));
  const [salvando, setSalvando] = React.useState(false);
  const salvar = async () => {
    const f = Math.max(1, Math.min(60, Number(followup) || config.sla_followup_dias_uteis));
    const e = Math.max(1, Math.min(60, Number(emissao) || config.sla_emissao_dias_uteis));
    setSalvando(true);
    try {
      await window.CrmPropostasStore.salvarSlaConfig({ slaFollowupDiasUteis: f, slaEmissaoDiasUteis: e });
      window.toast?.('Configuração de SLA salva.');
      onSalvo({ sla_followup_dias_uteis: f, sla_emissao_dias_uteis: e });
    } catch (e2) { window.toast?.('Não foi possível salvar: ' + e2.message, 'error'); }
    setSalvando(false);
  };
  return (
    <Modal title="Configurar SLA" width={420} onClose={onClose}
      footer={<React.Fragment><Button onClick={onClose}>Cancelar</Button><Button variant="primary" disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</Button></React.Fragment>}>
      <label className="cp-campo">Meta de follow-up (dias úteis)
        <input type="number" min={1} max={60} value={followup} onChange={(e) => setFollowup(e.target.value)}/>
      </label>
      <p className="cp-drawer-texto">Dias úteis desde o último contato (ou a emissão) até a proposta aberta virar "SLA estourado".</p>
      <label className="cp-campo">Meta de emissão (dias úteis, só Hub)
        <input type="number" min={1} max={60} value={emissao} onChange={(e) => setEmissao(e.target.value)}/>
      </label>
      <p className="cp-drawer-texto">Dias úteis entre o Lead/Formulário de origem e a 1ª emissão da proposta no Hub.</p>
    </Modal>
  );
}

function CPLinhaProposta({ p, onTratar, vendasPorNumero }) {
  const C = window.CrmPropostasCalc;
  const slaBadge = (sla) => sla ? <Badge variant={{ no_prazo: 'success', atencao: 'warning', estourado: 'danger' }[sla.status]}>{sla.diasUteis}d · {{ no_prazo: 'no prazo', atencao: 'atenção', estourado: 'estourado' }[sla.status]}</Badge> : <span style={{ color: 'var(--fg3)' }}>—</span>;
  const statusBadge = { aberta: ['info', 'Aberta'], convertida: ['success', 'Convertida'], perdida: ['danger', 'Perdida'], cancelada: ['neutral', 'Cancelada'] }[p.statusFunil];
  /* issue #1559 (27/12/2026): linha "Convertida" mostra o valor REAL vendido (crm_vendas), não o saldo
     ainda não enviado de valorTotal — é a mesma correção do KPI "Valor convertido" e do CSV, por linha
     (CPLinhaProposta.valorRealConvertido, Art. 44 — não duplica a conta). Valor devolvido some em
     parênteses quando existir, pra não esconder que parte voltou. */
  const vr = p.statusFunil === 'convertida' ? C.valorRealConvertido(p, vendasPorNumero) : null;
  return (
    <tr>
      <td><Badge variant="outline">{p.origem === 'omie' ? 'Omie' : 'Hub'}</Badge></td>
      <td><div className="cell-main">{p.numeroDocumento || p.chaveProposta}</div></td>
      <td>{p.clienteNome || '—'}</td>
      <td>{p.vendedorNome || '—'}</td>
      <td>{cpBR(p.dataEmissao)}</td>
      <td style={{ textAlign: 'right' }}>
        {fmtBRL(vr ? vr.bruto : p.valorTotal, { decimals: 2 })}
        {vr && vr.devolvido > 0 ? <div className="cell-sub">{fmtBRL(vr.devolvido, { decimals: 2 })} devolvido</div> : null}
      </td>
      <td><Badge variant={statusBadge[0]}>{statusBadge[1]}</Badge>{p.statusFunil === 'aberta' && p.estagio !== 'aberta' ? <div className="cell-sub">{C.STATUS_TRATATIVA[p.estagio] || p.estagio}</div> : null}</td>
      <td>{slaBadge(p.slaFollowup)}</td>
      <td>{p.origem === 'hub' ? slaBadge(p.slaEmissao) : <span style={{ color: 'var(--fg3)' }}>—</span>}</td>
      <td><Button size="sm" variant="outline" onClick={() => onTratar(p)}>Tratar</Button></td>
    </tr>
  );
}

function CRMPropostasPanel({ modo }) {
  const CM = window.CrmMetasCalc, C = window.CrmPropostasCalc;
  const hoje = cpHoje();
  const mesAtualIni = hoje.slice(0, 8) + '01';
  const [estado, setEstado] = React.useState({ carregando: true });
  const [origem, setOrigem] = window.useQueryParam('origem', 'tudo');
  const [fVend, setFVend] = window.useQueryParam('vendedor', '');
  const [fDeBruto, setFDeBruto] = window.useQueryParam('de', '');
  const [fAteBruto, setFAteBruto] = window.useQueryParam('ate', '');
  const [busca, setBusca] = React.useState('');
  const [pill, setPill] = React.useState('tratamento');
  const [drawerRec, setDrawerRec] = React.useState(null);
  const [slaModalAberto, setSlaModalAberto] = React.useState(false);
  const refVisiveis = React.useRef([]);

  const deValido = CM.limitarData(fDeBruto || mesAtualIni, CP_PERIODO_MIN, hoje);
  const ateValido = CM.limitarData(fAteBruto || hoje, CP_PERIODO_MIN, hoje);
  const [de, ate] = deValido <= ateValido ? [deValido, ateValido] : [ateValido, deValido];
  const aplicarPeriodo = (novoDe, novoAte) => {
    const ehPadrao = novoDe === mesAtualIni && novoAte === hoje;
    setFDeBruto(ehPadrao ? '' : novoDe);
    setFAteBruto(ehPadrao ? '' : novoAte);
  };

  const carregar = React.useCallback(async () => {
    setEstado((e) => ({ ...e, carregando: true }));
    try {
      const dados = await window.CrmPropostasStore.carregar(de, ate, hoje);
      setEstado({ dados });
    } catch (e) { setEstado({ erro: e.message }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [de, ate]);
  React.useEffect(() => { carregar(); }, [carregar]);

  if (estado.carregando) return <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--fg3)', fontSize: 13 }}>Carregando…</div>;
  if (estado.erro) {
    return (
      <Card title="Não foi possível carregar as propostas">
        <p style={{ fontSize: 13, color: 'var(--fg2)', margin: '0 0 12px' }}>{estado.erro}</p>
        <Button variant="outline" size="sm" icon="refresh" onClick={carregar}>Tentar de novo</Button>
      </Card>
    );
  }

  const { dados } = estado;
  const config = dados.config || { sla_followup_dias_uteis: 3, sla_emissao_dias_uteis: 2 };
  const propostas = C.normalizarPropostas({ ...dados, config, hoje });
  const gestao = modo === 'gestao';
  /* `?vendedor=` só vale em modo gestão (cross-filter do Ranking) — em modo vendedor o banco já
     devolve só as propostas da própria pessoa (RLS, Fase 6A), sem Ranking para clicar. */
  const vendedorAtivo = gestao ? fVend : '';

  /* Foto do vendedor — regra pura em C.fotoDoVendedor (mesma de /crm/crm-metas). */
  const fotoDe = (chave, nome) => C.fotoDoVendedor(chave, nome, dados.colaboradores);

  /* issue #1559 (Fase 6B.2) — achado real: Hero, 4 KPIs, Ranking e Motivos de Perda ignoravam
     `?origem=`/`?vendedor=` (só a tabela mudava) e nenhuma métrica respeitava [de, ate] de verdade
     (`crm-propostas-store.js` busca também propostas abertas fora do período de propósito, pra não
     esconder follow-up — ver comentário lá —, mas isso inflava os números com ~300 propostas legadas
     de meses passados). Agora todo recorte passa por `C.filtrarPropostas({ de, ate, ... })`, igual
     ao padrão de cross-filter de `/crm/crm-metas` (`cortar('vend')` + `noPeriodo`): `baseOrigem`
     (período + origem, SEM vendedor) alimenta só o Ranking — pra continuar clicável mesmo com um
     vendedor já selecionado; `base` (período + origem + vendedor) alimenta Hero, KPIs, Motivos de
     Perda/Estágios e a tabela. */
  const baseOrigem = C.filtrarPropostas(propostas, { de, ate, origem });
  const base = vendedorAtivo ? C.filtrarPropostas(baseOrigem, { vendedorChave: vendedorAtivo }) : baseOrigem;
  /* issue #1559 (27/12/2026, achado do Claude Duet, confirmado ao vivo no Omie): crm_propostas_omie.
     valor_total de uma proposta CONVERTIDA é só o saldo que ainda não foi enviado, não o valor vendido —
     fica 0 quando a proposta foi entregue 100% em parciais. O valor real está em crm_vendas, por
     numero_pedido; `vendasPorNumero` é essa fonte, e `resumoConversao` a usa só pra propostas já
     convertidas (nunca muda status nem as abertas). */
  const vendasPorNumero = C.valorVendidoPorNumero(dados.vendas);
  const resumo = C.resumoConversao(base, { vendasPorNumero });
  const ranking = C.resumoConversao(baseOrigem, { vendasPorNumero }).ranking;
  /* Nome do vendedor filtrado: cai pro `propostas` SEM nenhum recorte quando o período/origem
     escolhidos não têm nenhuma proposta dele (ex.: trocou de período depois de já ter clicado no
     Ranking) — é só rótulo, não deve ficar em branco por causa do filtro que já zera os números certos. */
  const vendedorNome = vendedorAtivo ? (ranking.find((r) => r.chave === vendedorAtivo)?.nome || propostas.find((p) => p.vendedorChave === vendedorAtivo)?.vendedorNome) : null;

  const contagemPill = Object.fromEntries(CP_PILLS.map(([k]) => [k, C.filtrarPropostas(base, { pill: k }).length]));
  const visiveis = C.filtrarPropostas(base, { busca, pill });
  refVisiveis.current = visiveis;

  const motivos = Object.entries(resumo.motivosPerda).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, C.MOTIVOS_PERDA[k] || k, n]);
  const totalMotivos = motivos.reduce((s, [, , n]) => s + n, 0);
  const estagios = Object.entries(resumo.estagiosAbertos).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, C.STATUS_TRATATIVA[k] || k, n]);
  const totalEstagios = estagios.reduce((s, [, , n]) => s + n, 0);

  /* Atualização local, sem recarregar tudo: o patch que acabou de ser gravado entra em `tratativas`
     (upsert por origem+chave) e a lista se re-normaliza sozinha no próximo render. */
  const aplicarTratativaLocal = (rec, patch) => {
    setEstado((e) => {
      const tratativas = (e.dados.tratativas || []).filter((t) => !(t.origem === rec.origem && t.chave_proposta === rec.chaveProposta));
      tratativas.push({
        origem: rec.origem, chave_proposta: rec.chaveProposta, status_tratativa: patch.statusTratativa,
        motivo_perda: patch.motivoPerda, observacao: patch.observacao, proximo_contato: patch.proximoContato,
        ultimo_contato_em: new Date().toISOString(),
      });
      return { ...e, dados: { ...e.dados, tratativas } };
    });
    setDrawerRec((atual) => (atual && atual.origem === rec.origem && atual.chaveProposta === rec.chaveProposta
      ? { ...atual, statusFunil: patch.statusTratativa === 'ganha' ? 'convertida' : patch.statusTratativa === 'perdida' ? 'perdida' : 'aberta', motivoPerda: patch.motivoPerda, estagio: patch.statusTratativa }
      : atual));
  };

  const exportar = () => {
    /* issue #1559: mesma correção do KPI "Valor convertido" — pra uma linha convertida, o valor exportado
       é o REAL (crm_vendas via valorRealConvertido), não o saldo não enviado de valorTotal; o CSV e o card
       nunca podem divergir no mesmo valor (Art. 44). */
    const valorLinha = (p) => (p.statusFunil === 'convertida' ? C.valorRealConvertido(p, vendasPorNumero).bruto : (p.valorTotal || 0));
    const linhas = [['Origem', 'Proposta', 'Cliente', 'Vendedor', 'Emissão', 'Valor', 'Status', 'SLA Follow-up (dias úteis)', 'SLA Emissão (dias úteis)']]
      .concat(refVisiveis.current.map((p) => [
        p.origem === 'omie' ? 'Omie' : 'Hub', p.numeroDocumento || p.chaveProposta, p.clienteNome || '', p.vendedorNome || '',
        cpBR(p.dataEmissao), String(valorLinha(p)).replace('.', ','), p.statusFunil,
        p.slaFollowup ? p.slaFollowup.diasUteis : '', p.slaEmissao ? p.slaEmissao.diasUteis : '',
      ]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([CM.csv(linhas)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'propostas-' + de + '-a-' + ate + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div>
      <div className="row sb cp-controles">
        <div className="seg" style={{ display: 'inline-flex' }}>
          {[['tudo', 'Tudo'], ['omie', 'Omie'], ['hub', 'Hub']].map(([k, n]) => (
            <button key={k} className={origem === k || (k === 'tudo' && !origem) ? 'is-active' : ''} onClick={() => setOrigem(k)}>{n}</button>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <CPPeriodoSeletor de={de} ate={ate} hoje={hoje} onAplicar={aplicarPeriodo}/>
          {gestao ? <Button onClick={() => setSlaModalAberto(true)}>Configurar SLA</Button> : null}
          <Button onClick={exportar}>Exportar CSV</Button>
        </div>
      </div>

      <CPHero resumo={resumo} vendedorFiltrado={vendedorAtivo} vendedorNome={vendedorNome} fotoDe={fotoDe} onLimparVendedor={() => setFVend('')} modo={modo}/>

      <div className="grid-5" style={{ marginBottom: 16 }}>
        <CPKpi rotulo="Propostas emitidas" valor={resumo.emitidas} formato={(v) => Math.round(v)}
          texto={origem === 'hub' ? 'somente Hub' : origem === 'omie' ? 'somente Omie'
            : base.filter((p) => p.origem === 'omie').length + ' Omie · ' + base.filter((p) => p.origem === 'hub').length + ' Hub'}/>
        <CPKpi rotulo="Taxa de conversão" valor={resumo.taxaConversaoDecididas * 100} formato={(v) => Math.round(v) + '%'}
          texto={Math.round(resumo.taxaConversaoEmitidas * 100) + '% sobre as emitidas'}/>
        <CPKpi rotulo="Valor convertido" valor={resumo.valorConvertido} formato={(v) => fmtBRL(v)}
          texto={resumo.valorConvertidoDevolvido > 0
            ? resumo.convertidas + ' convertida(s) · líquido ' + fmtBRL(resumo.valorConvertidoLiquido) + ' (' + fmtBRL(resumo.valorConvertidoDevolvido) + ' devolvido)'
            : resumo.convertidas + ' proposta(s) convertida(s) no período'}/>
        <CPKpi rotulo="SLA de follow-up" valor={resumo.slaFollowupMedioDiasUteis} formato={(v) => v.toFixed(1).replace('.', ',') + ' dias'}
          alerta={resumo.slaEstourado > 0}
          texto={resumo.slaEstourado + ' estourada(s) · meta ' + config.sla_followup_dias_uteis + ' dia(s) útil(eis)'}/>
        <CPKpi rotulo="SLA de emissão (Hub)" valor={resumo.slaEmissaoMedioDiasUteis} formato={(v) => v.toFixed(1).replace('.', ',') + ' dias'}
          texto={resumo.slaEmissaoMedioDiasUteis === null ? 'sem vínculo histórico com formulário' : 'meta ' + config.sla_emissao_dias_uteis + ' dia(s) útil(eis)'}/>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: gestao ? 'repeat(auto-fit, minmax(340px, 1fr))' : '1fr', gap: 16, alignItems: 'start', marginBottom: 16 }}>
        {gestao ? (
          <Card title="Ranking de vendedores" sub="clique para filtrar a tela">
            <CPRankingVendedores ranking={ranking} vendedorAtivo={vendedorAtivo} fotoDe={fotoDe} onEscolher={(c) => setFVend(fVend === c ? '' : c)}/>
          </Card>
        ) : null}
        <Card title="Motivos de Perda & Estágios em Aberto">
          <div className="cp-drawer-sec-title">Motivos de perda</div>
          <CPBarraLista itens={motivos} total={totalMotivos} vazio="Nenhuma proposta perdida no período."/>
          <div className="cp-drawer-sec-title" style={{ marginTop: 16 }}>Estágios das propostas abertas</div>
          <CPBarraLista itens={estagios} total={totalEstagios} vazio="Nenhuma proposta aberta no período."/>
        </Card>
      </div>

      <Card title="Fila de ação & Lista de propostas">
        <div className="row sb" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div className="seg" style={{ display: 'inline-flex', flexWrap: 'wrap' }}>
            {CP_PILLS.map(([k, n]) => (
              <button key={k} className={pill === k ? 'is-active' : ''} onClick={() => setPill(k)}>{n} <span className="cp-pill-contagem">{contagemPill[k]}</span></button>
            ))}
          </div>
          <div className="search">
            <Icon.search size={12} color="var(--fg3)"/>
            <input placeholder="Buscar nº, cliente ou vendedor…" value={busca} onChange={(e) => setBusca(e.target.value)}/>
          </div>
        </div>
        <div className="table-wrap">
          <table className="t">
            {/* Larguras intencionais (issue #1556, ajuste pedido depois da pré-visualização): sem isto a
               tabela de 10 colunas espalha o espaço sobrando do jeito que o navegador acha melhor, com
               buracos de espaço em branco nas colunas estreitas (Origem/SLA). <colgroup> dá a proporção
               certa a cada uma — ainda com table-layout:auto (não :fixed), então uma célula com conteúdo
               maior que a largura sugerida continua empurrando a coluna, sem cortar nada. */}
            <colgroup>
              <col style={{ width: '6%' }}/><col style={{ width: '9%' }}/><col style={{ width: '19%' }}/>
              <col style={{ width: '14%' }}/><col style={{ width: '8%' }}/><col style={{ width: '10%' }}/>
              <col style={{ width: '12%' }}/><col style={{ width: '9%' }}/><col style={{ width: '9%' }}/><col style={{ width: '4%' }}/>
            </colgroup>
            <thead><tr>
              <th>Origem</th><th>Nº Proposta</th><th>Cliente</th><th>Vendedor</th><th>Emissão</th>
              <th style={{ textAlign: 'right' }}>Valor</th><th>Estágio/Status</th><th>SLA Follow-up</th><th>SLA Emissão</th><th></th>
            </tr></thead>
            <tbody>
              {visiveis.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center', padding: '48px 0', color: 'var(--fg3)', fontSize: 13 }}>Nenhuma proposta neste filtro.</td></tr>
              ) : visiveis.map((p) => <CPLinhaProposta key={p.origem + '|' + p.chaveProposta} p={p} onTratar={setDrawerRec} vendasPorNumero={vendasPorNumero}/>)}
            </tbody>
          </table>
        </div>
      </Card>

      {drawerRec ? (
        <window.CPDrawerTratar rec={drawerRec} onClose={() => setDrawerRec(null)}
          onSalvo={(patch) => aplicarTratativaLocal(drawerRec, patch)}/>
      ) : null}
      {slaModalAberto ? (
        <CPSlaConfigModal config={config} onClose={() => setSlaModalAberto(false)}
          onSalvo={() => { setSlaModalAberto(false); carregar(); }}/>
      ) : null}
    </div>
  );
}
window.CRMPropostasPanel = CRMPropostasPanel;
