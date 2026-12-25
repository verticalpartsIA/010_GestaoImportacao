/* CRM › Vendas e Metas (/crm/crm-metas) — só para a gestão. Cálculos em crm-metas-calc.js, gráficos em crm-metas-graficos.jsx.
   Clicar num vendedor, família, estado ou dia filtra a tela inteira; vendedor, família e estado ficam na URL. */
const cmHoje = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const cmBR = (iso) => iso ? iso.split('-').reverse().join('/') : '';
const cmNum = (s) => window.CrmMetasCalc.parseMoeda(s);

function CMKpi({ rotulo, valor, formato, delta, texto }) {
  return (
    <div className="kpi">
      <span className="kpi__stripe"/>
      <div className="kpi__label">{rotulo}</div>
      <div className="kpi__value">{valor === null ? '—' : <CMConta valor={valor} formato={formato}/>}</div>
      <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 8 }}>
        {delta !== null && delta !== undefined ? (
          <b style={{ background: delta >= 0 ? 'var(--vp-success)' : 'var(--vp-danger)', color: '#fff', padding: '2px 6px', marginRight: 6 }}>
            {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}%
          </b>
        ) : null}
        {texto}
      </div>
    </div>
  );
}

function CMMetas({ hoje, metas, vendedoresAtivos, vendedoresOutros, onClose, onSalvo }) {
  const C = window.CrmMetasCalc;
  const atual = Object.fromEntries(metas.map((m) => [m.tipo + '|' + m.chave, Number(m.valor)]));
  /* Todos os vendedores cadastrados podem receber meta desde o dia 1 (issue #1539): os ativos no período
     (com venda válida ou meta > 0) vêm primeiro, os demais depois de um divisor discreto. */
  const campos = [{ tipo: 'total', chave: '', rotulo: 'Meta total do mês' }]
    .concat(C.GRUPOS.map((g) => ({ tipo: 'familia', chave: g, rotulo: 'Família: ' + g })))
    .concat(vendedoresAtivos.map((v) => ({ tipo: 'vendedor', chave: String(v.codigo), rotulo: 'Vendedor: ' + v.nome })))
    .concat(vendedoresOutros.map((v) => ({ tipo: 'vendedor', chave: String(v.codigo), rotulo: 'Vendedor: ' + v.nome })));
  const divisorApos = vendedoresOutros.length ? campos.length - vendedoresOutros.length : -1;
  const [valores, setValores] = React.useState(() => Object.fromEntries(campos.map((c) => {
    const k = c.tipo + '|' + c.chave;
    return [k, atual[k] ? String(atual[k]).replace('.', ',') : ''];
  })));
  const [salvando, setSalvando] = React.useState(false);
  const salvar = async () => {
    setSalvando(true);
    try {
      /* Campo vazio que já tinha meta grava 0 (sem meta). */
      const linhas = campos.map((c) => ({ ...c, k: c.tipo + '|' + c.chave }))
        .filter((c) => valores[c.k] !== '' || atual[c.k])
        .map((c) => ({ tipo: c.tipo, chave: c.chave, valor: Math.max(0, cmNum(valores[c.k])) }));
      if (linhas.length) await window.CrmMetasStore.salvarMetas(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), linhas);
      window.toast?.('Metas salvas');
      onSalvo();
    } catch (e) { window.toast?.('Não foi possível salvar: ' + e.message, 'error'); }
    setSalvando(false);
  };
  return (
    <Modal title={'Metas de ' + hoje.slice(5, 7) + '/' + hoje.slice(0, 4)} width={520} onClose={onClose}
      footer={<React.Fragment><Button onClick={onClose}>Cancelar</Button><Button variant="primary" disabled={salvando} onClick={salvar}>Salvar</Button></React.Fragment>}>
      {campos.map((c, i) => {
        const k = c.tipo + '|' + c.chave;
        return (
          <React.Fragment key={k}>
            {i === divisorApos ? (
              <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--fg3)' }}>
                Outros vendedores cadastrados no Omie
              </div>
            ) : null}
            <label className="row sb" style={{ padding: '6px 0', fontSize: 13, gap: 12 }}>
              <span>{c.rotulo}</span>
              <input inputMode="decimal" placeholder="R$" value={valores[k]} onChange={(e) => setValores({ ...valores, [k]: e.target.value })} style={{ width: 160, textAlign: 'right' }}/>
            </label>
          </React.Fragment>
        );
      })}
    </Modal>
  );
}

function CRMMetasPage() {
  const C = window.CrmMetasCalc;
  const hoje = cmHoje();
  const [estado, setEstado] = React.useState({ carregando: true });
  const [tipo, setTipo] = window.useRouteTab('crm-metas', 'mes', ['dia', 'semana', 'mes']);
  const [editarMetas, setEditarMetas] = React.useState(false);
  const [lendo, setLendo] = React.useState(false);
  const [fVend, setFVend] = window.useQueryParam('vendedor', '');
  const [fFam, setFFam] = window.useQueryParam('familia', '');
  const [fUf, setFUf] = window.useQueryParam('uf', '');
  const [fDia, setFDia] = React.useState('');
  const refVisiveis = React.useRef([]);
  /* A troca de período reescreve só o caminho da URL: os filtros são recolocados. */
  const mudarPeriodo = (k) => {
    const filtros = window.location.search;
    setFDia('');
    setTipo(k);
    if (filtros) window.history.replaceState(window.history.state, '', window.location.pathname + filtros);
  };
  const escolher = (cod) => { setFVend(String(fVend) === String(cod) ? '' : String(cod)); document.querySelector('.main')?.scrollTo?.({ top: 0, behavior: 'smooth' }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const semAcao = () => {};

  const carregar = React.useCallback(async () => {
    try {
      const modo = await window.CrmMetasStore.acesso();
      if (!modo) { setEstado({ semAcesso: true }); return; }
      setEstado({ modo, dados: await window.CrmMetasStore.carregar(hoje) });
    } catch (e) { setEstado({ erro: e.message }); }
  }, [hoje]);
  React.useEffect(() => { carregar(); }, [carregar]);

  const cabeca = (sub, acoes) => (
    <div className="page-head">
      <div className="page-head__l">
        <div className="page-head__eyebrow"><span className="vp-rule"/>CRM · Vendas e Metas</div>
        <h1 className="page-head__title">Vendas e Metas</h1>
        <p className="page-head__sub">{sub}</p>
      </div>
      <div className="page-head__r">{acoes}</div>
    </div>
  );
  const aviso = (texto) => <div className="page">{cabeca('', null)}<Card><div style={{ padding: 24, color: 'var(--fg2)' }}>{texto}</div></Card></div>;
  if (estado.carregando) return aviso('Carregando…');
  if (estado.semAcesso) return aviso('Esta tela é da gestão e dos vendedores. O vendedor entra quando o e-mail do login é o mesmo do cadastro de vendedor no Omie.');
  if (estado.erro) return aviso('Não foi possível carregar as vendas: ' + estado.erro);

  const { recebimentos, vendas, itens, clientes, produtos, vendedores, metas, colaboradores, atualizadoEm } = estado.dados;
  const cli = new Map(clientes.map((c) => [Number(c.codigo), c]));
  const fam = new Map(produtos.map((p) => [Number(p.codigo_produto), p.familia]));
  const vend = new Map(vendedores.map((v) => [Number(v.codigo), v]));
  const nomeVend = (cod) => vend.get(Number(cod))?.nome || (cod && cod !== 'sem' ? 'Vendedor ' + cod : 'Sem vendedor');
  const fotoDe = (cod) => {
    const v = vend.get(Number(cod));
    const col = v && (colaboradores.find((c) => v.email && String(c.email || '').toLowerCase() === v.email)
      || colaboradores.find((c) => String(c.nome || '').toLowerCase() === String(v.nome || '').toLowerCase()));
    return col?.avatar_url || null;
  };
  const grupoDe = (i) => C.grupoFamilia(fam.get(Number(i.codigo_produto)));
  const ufDe = (v) => cli.get(Number(v.codigo_cliente))?.uf || '';

  /* Vendedor: o banco já devolve só o que é dele; não há filtro nem ranking de equipe. */
  const gestao = estado.modo !== 'vendedor';
  const meus = gestao ? [] : vendedores.map((v) => String(v.codigo));
  const foco = gestao ? fVend : meus[0] || '';
  const f = { vend: gestao ? fVend : '', fam: fFam, uf: fUf, dia: fDia };
  const validas = vendas.filter(C.valida);
  /* Cada gráfico aplica os filtros dos outros e ignora o da própria dimensão, para dar para trocar a escolha. */
  const cortar = (ignorar, semDia) => C.filtrar(validas, itens, semDia ? { ...f, dia: '' } : f, grupoDe, ufDe, ignorar);
  const base = cortar(null, true);
  const doMes = C.entre(base.vendas, C.periodo(hoje, 'mes'));
  const deHoje = C.entre(base.vendas, [hoje, hoje]);
  const ontem = C.soma(C.entre(base.vendas, [C.diaUtilAnterior(hoje), C.diaUtilAnterior(hoje)]));
  const vHoje = C.soma(deHoje), vMes = C.soma(doMes), vAnterior = C.soma(C.entre(base.vendas, C.mesAnterior(hoje)));
  const noPeriodo = (r) => C.entre(r.vendas, fDia ? [fDia, fDia] : C.periodo(hoje, tipo));
  const tudo = cortar(null);
  const doPeriodo = noPeriodo(tudo);
  const itensDe = (lista, fonte) => {
    const ids = new Set(lista.map((v) => Number(v.codigo_pedido)));
    return fonte.filter((i) => ids.has(Number(i.codigo_pedido)));
  };

  const meta = (t, chave) => Number(metas.find((m) => m.tipo === t && m.chave === chave)?.valor || 0);
  /* Meta que faz sentido para o filtro: a do vendedor ou a da família; combinados ou por estado, nenhuma. */
  const metaTotal = !gestao ? (fUf || fFam ? 0 : meus.reduce((s, c) => s + meta('vendedor', c), 0))
    : fUf || (fVend && fFam) ? 0 : fVend ? meta('vendedor', String(fVend)) : fFam ? meta('familia', fFam) : meta('total', '');
  /* Modal Metas: todo vendedor cadastrado pode receber meta desde o dia 1 (issue #1539) — ativos no período
     (venda válida ou meta > 0) primeiro, em ordem alfabética; os demais depois de um divisor. */
  const alfabNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
  const vendedoresMetaAtivos = vendedores.filter((v) => validas.some((x) => Number(x.vendedor_codigo) === Number(v.codigo)) || meta('vendedor', String(v.codigo)) > 0).sort(alfabNome);
  const codsMetaAtivos = new Set(vendedoresMetaAtivos.map((v) => v.codigo));
  const vendedoresMetaOutros = vendedores.filter((v) => !codsMetaAtivos.has(v.codigo)).sort(alfabNome);
  const restantes = C.diasUteisRestantes(hoje);
  const falta = Math.max(0, metaTotal - vMes);
  const pct = metaTotal > 0 ? Math.round((vMes / metaTotal) * 100) : null;
  const serie = C.acumulado(base.vendas, hoje);
  const diasNoMes = new Date(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 0).getDate();

  const semFam = cortar('fam');
  const famMes = C.entre(semFam.vendas, fDia ? [fDia, fDia] : C.periodo(hoje, 'mes'));
  const porFamilia = Object.fromEntries(C.GRUPOS.map((g) => [g, 0]));
  /* Transparência das famílias reais do Omie dentro de cada grupo (tooltip da rosca, issue #1539) —
     grupoFamilia() não muda, isso só mostra o que entrou ali pra gestão decidir uma regra futura com dados reais. */
  const porFamiliaDetalhe = Object.fromEntries(C.GRUPOS.map((g) => [g, []]));
  itensDe(famMes, semFam.itens).forEach((i) => {
    const g = grupoDe(i);
    porFamilia[g] += Number(i.valor_total) || 0;
    porFamiliaDetalhe[g].push({ familia: fam.get(Number(i.codigo_produto)), valor: Number(i.valor_total) || 0 });
  });
  const totalFam = Object.values(porFamilia).reduce((a, b) => a + b, 0);
  const dicaFamilia = (g) => {
    const { topo, resto } = C.familiasDoGrupo(porFamiliaDetalhe[g]);
    if (!topo.length) return null;
    return [g + ' — famílias do Omie:'].concat(topo.map((t) => (t.familia || '(Sem família)') + ': ' + fmtBRL(t.valor, { decimals: 2 })))
      .concat(resto ? ['e mais ' + resto] : []);
  };

  const semVend = noPeriodo(cortar('vend'));
  const rVend = C.ranking(semVend, (v) => v.vendedor_codigo || 'sem').map((r, i) => {
    const cod = String(r.chave);
    const m = tipo === 'mes' && !fDia && !fFam && !fUf ? meta('vendedor', cod) : 0;
    const n = C.compras(semVend.filter((v) => String(v.vendedor_codigo || 'sem') === cod));
    return {
      id: cod, pos: i + 1, nome: nomeVend(r.chave), valor: r.valor,
      sub: n + ' venda(s)' + (m > 0 ? ' · ' + Math.round((r.valor / m) * 100) + '% da meta' : ''),
      foto: <CMRosto nome={nomeVend(r.chave)} foto={fotoDe(r.chave)} tam={i === 0 ? 76 : i < 3 ? 60 : 40} onClick={() => escolher(cod)}/>,
    };
  });
  const itensPeriodo = itensDe(doPeriodo, tudo.itens);
  const rCli = C.ranking(doPeriodo, (v) => v.codigo_cliente).slice(0, 8).map((r) => ({
    id: r.chave, nome: cli.get(Number(r.chave))?.nome || 'Cliente ' + r.chave, valor: r.valor,
    sub: C.compras(doPeriodo.filter((v) => v.codigo_cliente === r.chave)) + ' compra(s)',
    dica: () => {
      const dele = doPeriodo.filter((v) => v.codigo_cliente === r.chave);
      const prod = C.ranking(itensDe(dele, tudo.itens), (i) => i.codigo).slice(0, 3).map((p) => p.ref.descricao || p.chave);
      return [cli.get(Number(r.chave))?.nome || String(r.chave), ufDe(dele[0]) + ' · ' + fmtBRL(r.valor, { decimals: 2 }), 'Mais comprados:'].concat(prod);
    },
  }));
  const rProd = C.ranking(itensPeriodo, (i) => i.codigo, (i) => i.quantidade).slice(0, 8).map((r) => ({
    id: r.chave, nome: r.ref.descricao || r.chave, valor: r.valor, sub: r.chave + ' · ' + r.extra.toLocaleString('pt-BR') + ' un.',
  }));
  const semUf = cortar('uf');
  const mapaVendas = C.entre(semUf.vendas, fDia ? [fDia, fDia] : C.periodo(hoje, 'mes'));
  const porUF = C.ranking(mapaVendas, ufDe).map((r) => ({ ...r, vendas: mapaVendas.filter((v) => ufDe(v) === r.chave) }));

  /* A lista mostra também as marcadas como pendentes, para a gestão poder liberar. */
  const comPendentes = C.filtrar(vendas.filter((v) => C.valida({ ...v, pendente: false })), itens, f, grupoDe, ufDe);
  const lista = noPeriodo(comPendentes)
    .sort((a, b) => b.data_venda.localeCompare(a.data_venda) || Number(b.valor_total) - Number(a.valor_total));
  const familiasDa = (v) => [...new Set(itens.filter((i) => Number(i.codigo_pedido) === Number(v.codigo_pedido)).map(grupoDe))].join(', ');

  const titulosDe = new Map();
  (recebimentos || []).forEach((t) => titulosDe.set(t.numero_pedido, (titulosDe.get(t.numero_pedido) || []).concat(t)));
  const recebimentoDe = (v) => C.recebimento(titulosDe.get(v.numero_pedido) || [], hoje);
  /* Proposta em partes: os títulos são do número do pedido, contados uma vez. */
  const recebidoMes = C.soma([...new Set(doMes.map((v) => v.numero_pedido))], (n) => C.recebimento(titulosDe.get(n) || [], hoje).recebido);

  /* Destaque do topo: a equipe, ou o vendedor escolhido. */
  const posicao = gestao && fVend ? rVend.findIndex((r) => r.id === String(fVend)) + 1 : 0;
  const melhorProduto = C.ranking(itensDe(doMes, base.itens), (i) => i.codigo)[0];
  const chips = [
    gestao && fVend && ['Vendedor: ' + nomeVend(fVend), () => setFVend('')],
    fFam && ['Família: ' + fFam, () => setFFam('')],
    fUf && ['Estado: ' + fUf, () => setFUf('')],
    fDia && ['Dia: ' + cmBR(fDia), () => setFDia('')],
  ].filter(Boolean);

  const linhaDaVenda = (v) => {
    const r = recebimentos ? recebimentoDe(v) : null;
    return {
      id: v.codigo_pedido, iso: v.data_venda, data: cmBR(v.data_venda), proposta: v.numero_pedido,
      cliente: cli.get(Number(v.codigo_cliente))?.nome || '', vendedor: nomeVend(v.vendedor_codigo), familia: familiasDa(v),
      valor: Number(v.valor_total), recebimento: r ? r.rotulo : '', tom: r ? r.tom : 'neutral', pendente: v.pendente,
      rosto: <CMRosto nome={nomeVend(v.vendedor_codigo)} foto={fotoDe(v.vendedor_codigo)} tam={28} onClick={gestao ? () => escolher(String(v.vendedor_codigo || 'sem')) : semAcao}/>,
    };
  };
  /* Exporta o que a lista está mostrando (com os filtros e a ordem das colunas). */
  const exportar = () => {
    const linhas = [['Data', 'Proposta', 'Cliente', 'Vendedor', 'Família', 'Valor', 'Pendente', 'Recebimento']].concat(refVisiveis.current.map((l) => [
      l.data, l.proposta, l.cliente, l.vendedor, l.familia, l.valor.toFixed(2).replace('.', ','), l.pendente ? 'sim' : '', l.recebimento]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([C.csv(linhas)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'vendas-' + tipo + '-' + hoje + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const atualizar = async () => {
    setLendo(true);
    try {
      const r = await window.CrmMetasStore.sincronizar(C.mais(hoje, -3));
      window.toast?.(r.incompleto ? 'Leitura parcial do Omie; atualize de novo.' : 'Vendas atualizadas');
      await carregar();
    } catch (e) { window.toast?.('Falha ao ler o Omie: ' + e.message, 'error'); }
    setLendo(false);
  };
  /* Marcar/liberar pendente atualiza o estado local (C.aplicarPendente) em vez de recarregar vendas,
     clientes e produtos inteiros de novo. Se o UPDATE falhar, só avisa por toast (sem recarregar nada):
     o estado local fica como estava, igual ao banco, que não foi alterado. */
  const pendente = async (v) => {
    const novo = !v.pendente;
    try {
      await window.CrmMetasStore.marcarPendente(v, novo);
      setEstado((e) => ({ ...e, dados: { ...e.dados, vendas: C.aplicarPendente(e.dados.vendas, v, novo) } }));
    } catch (e) { window.toast?.(e.message, 'error'); }
  };

  const nomePeriodo = fDia ? 'em ' + cmBR(fDia) : { dia: 'hoje', semana: 'na semana', mes: 'no mês' }[tipo];
  return (
    <div className="page">
      {cabeca(
        atualizadoEm ? 'Lido do Omie em ' + new Date(atualizadoEm).toLocaleString('pt-BR') + (gestao ? ' · clique num rosto, família, estado ou dia para filtrar' : ' · aqui aparecem só as suas vendas') : 'As vendas ainda não foram lidas do Omie.',
        <React.Fragment>
          {gestao ? <Button disabled={lendo} onClick={atualizar}>{lendo ? 'Lendo o Omie…' : 'Atualizar'}</Button> : null}
          {gestao ? <Button onClick={() => setEditarMetas(true)}>Metas</Button> : null}
          <Button onClick={exportar}>Exportar</Button>
        </React.Fragment>
      )}
      <div className="cm-heroi" data-testid="cm-heroi">
        <CMOndas nivel={pct === null ? 0.25 : Math.min(1, pct / 100)}/>
        <div className="cm-heroi__c cm-entra" key={foco || 'equipe'}>
          {foco ? <CMRosto nome={nomeVend(foco)} foto={fotoDe(foco)} tam={108} onClick={gestao ? () => setFVend('') : semAcao}/> : null}
          <div>
            <div style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '.1em' }}>
              {foco ? nomeVend(foco) + (posicao ? ' · ' + posicao + 'º no ranking' : '') : 'Equipe comercial'}
            </div>
            <div className="cm-heroi__num"><CMConta valor={vMes} formato={(v) => fmtBRL(v)}/></div>
            <div style={{ fontSize: 13 }}>vendido no mês{pct !== null ? ' · ' + pct + '% da meta' : ''}</div>
            {gestao && fVend ? <button type="button" className="cm-chip" style={{ marginTop: 8, color: '#fff' }} onClick={() => setFVend('')}>← Toda a equipe</button> : null}
          </div>
          <div className="cm-heroi__med">
            {recebimentos && !fFam ? <div><b><CMConta valor={recebidoMes} formato={(v) => fmtBRL(v)}/></b><span>recebido em parcelas quitadas</span></div> : null}
            <div><b><CMConta valor={C.compras(doMes)} formato={(v) => Math.round(v)}/></b><span>vendas</span></div>
            <div><b><CMConta valor={new Set(doMes.map((v) => v.codigo_cliente)).size} formato={(v) => Math.round(v)}/></b><span>clientes</span></div>
            <div><b><CMConta valor={doMes.length ? vMes / C.compras(doMes) : 0} formato={(v) => fmtBRL(v)}/></b><span>venda média</span></div>
            <div style={{ maxWidth: 240 }}><b style={{ fontSize: 14 }}>{melhorProduto ? melhorProduto.ref.descricao || melhorProduto.chave : '—'}</b><span>produto que mais vendeu</span></div>
          </div>
        </div>
      </div>
      {chips.length ? (
        <div className="cm-chips">
          <small style={{ color: 'var(--fg3)' }}>Filtrando:</small>
          {chips.map(([nome, tirar]) => <button key={nome} type="button" className="cm-chip" onClick={tirar}>{nome} ✕</button>)}
          <Button size="sm" onClick={() => { setFVend(''); setFFam(''); setFUf(''); setFDia(''); }}>Limpar tudo</Button>
        </div>
      ) : null}
      <div className="grid-4" style={{ marginBottom: 16 }}>
        <CMKpi rotulo="Vendido hoje" valor={vHoje} formato={(v) => fmtBRL(v)} delta={C.variacao(vHoje, ontem)} texto={C.compras(deHoje) + ' proposta(s)'}/>
        <CMKpi rotulo="Vendido no mês" valor={vMes} formato={(v) => fmtBRL(v)} delta={C.variacao(vMes, vAnterior)} texto="contra o mesmo trecho do mês anterior"/>
        <CMKpi rotulo="Meta atingida" valor={pct} formato={(v) => Math.round(v) + '%'} texto={metaTotal > 0 ? 'meta ' + fmtBRL(metaTotal) : 'sem meta para este filtro'}/>
        <CMKpi rotulo="Falta vender" valor={metaTotal > 0 ? falta : null} formato={(v) => fmtBRL(v)} texto={metaTotal > 0 ? fmtBRL(falta / restantes) + ' por dia útil' : 'cadastre em Metas'}/>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16, marginBottom: 16 }}>
        <Card title="Curva do mês" sub="passe o mouse; clique num dia">
          <CMCurva serie={serie} meta={metaTotal} dias={diasNoMes} mesAno={hoje.slice(5, 7) + '/' + hoje.slice(0, 4)}
            diaSel={fDia ? Number(fDia.slice(8)) : 0} onDia={(d) => { const x = hoje.slice(0, 8) + String(d).padStart(2, '0'); setFDia(fDia === x ? '' : x); }}/>
        </Card>
        <Card title="Famílias" sub="clique para filtrar a tela">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))', gap: 8 }}>
            {C.GRUPOS.map((g) => <CMRosca key={g} nome={g} real={porFamilia[g]} meta={!gestao || fVend || fUf ? 0 : meta('familia', g)} parte={totalFam ? porFamilia[g] / totalFam : 0}
              ativo={fFam === g} onClick={() => setFFam(fFam === g ? '' : g)} dicaLinhas={dicaFamilia(g)}/>)}
          </div>
        </Card>
      </div>
      <div className="seg" style={{ display: 'inline-flex', marginBottom: 12 }}>
        {[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, n]) => <button key={k} className={tipo === k && !fDia ? 'is-active' : ''} onClick={() => mudarPeriodo(k)}>{n}</button>)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, alignItems: 'start', marginBottom: 16 }}>
        {gestao ? (
          <Card title="Ranking de vendedores" sub={'clique no rosto · ' + nomePeriodo}>
            {rVend.length ? <CMPodio itens={rVend.slice(0, 3)} ativo={fVend} onClick={(v) => escolher(v.id)}/> : null}
            {rVend.length > 3 || !rVend.length ? <CMLinhas itens={rVend.slice(3)} max={rVend[0]?.valor || 0} ativo={fVend} onClick={(r) => escolher(r.id)}/> : null}
          </Card>
        ) : null}
        <Card title="Ranking de clientes" sub={'maiores compras ' + nomePeriodo}><CMLinhas itens={rCli} max={rCli[0]?.valor || 0}/></Card>
        <Card title="Ranking de produtos" sub={'por valor, ' + nomePeriodo}><CMLinhas itens={rProd} max={rProd[0]?.valor || 0}/></Card>
      </div>
      <Card title="Vendas por estado" sub={'UF do cliente' + (fDia ? ', ' + nomePeriodo : ', no mês')} style={{ marginBottom: 16 }}>
        <CMMapa porUF={porUF} itens={semUf.itens} cli={cli} sel={fUf} onFiltrar={setFUf}
          periodoDo={fDia ? 'em ' + cmBR(fDia) : 'do mês'} periodoRotulo={fDia ? 'em ' + cmBR(fDia) : 'no mês'}/>
      </Card>
      <CMTabela titulo={'Vendas ' + nomePeriodo} comRecebimento={!!recebimentos} refVisiveis={refVisiveis}
        linhas={lista.map(linhaDaVenda)} onPendente={gestao ? (id) => pendente(lista.find((v) => v.codigo_pedido === id)) : null}/>
      {editarMetas ? (
        <CMMetas hoje={hoje} metas={metas} vendedoresAtivos={vendedoresMetaAtivos} vendedoresOutros={vendedoresMetaOutros}
          onClose={() => setEditarMetas(false)} onSalvo={() => { setEditarMetas(false); carregar(); }}/>
      ) : null}
    </div>
  );
}
window.CRMMetasPage = CRMMetasPage;
