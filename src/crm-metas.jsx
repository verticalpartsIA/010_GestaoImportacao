/* CRM › Vendas e Metas (/crm/crm-metas) — só para a gestão. Cálculos em crm-metas-calc.js. */
const CM_AMARELO = '#F5C400';
const cmHoje = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const cmBR = (iso) => iso ? iso.split('-').reverse().join('/') : '';
const cmNum = (s) => Number(String(s).replace(/\./g, '').replace(',', '.')) || 0;

function CMKpi({ rotulo, valor, delta, texto, curva }) {
  const max = Math.max(1, ...(curva || []));
  const pts = (curva || []).map((v, i) => `${(i * 90) / Math.max(1, curva.length - 1)},${34 - (v / max) * 30}`).join(' ');
  return (
    <div className="kpi">
      <span className="kpi__stripe"/>
      <div className="kpi__label">{rotulo}</div>
      <div className="row sb" style={{ alignItems: 'flex-end' }}>
        <div className="kpi__value">{valor}</div>
        {curva && curva.length > 1 ? (
          <svg width="90" height="36" aria-hidden="true">
            <polygon points={`0,36 ${pts} 90,36`} fill={CM_AMARELO} opacity=".25"/>
            <polyline points={pts} fill="none" stroke={CM_AMARELO} strokeWidth="2"/>
          </svg>
        ) : null}
      </div>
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

function CMCurva({ serie, meta, dias }) {
  const W = 760, H = 250, L = 56, B = 24;
  const topo = Math.max(1, meta, ...serie.map((p) => p.total)) * 1.05;
  const x = (dia) => L + (dia * (W - L - 10)) / dias;
  const y = (v) => H - B - (v / topo) * (H - B - 12);
  const pts = serie.map((p) => `${x(p.dia)},${y(p.total)}`).join(' ');
  const fim = serie[serie.length - 1];
  return (
    <React.Fragment>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Vendido acumulado no mês">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - 10} y1={y(topo * f)} y2={y(topo * f)} stroke="var(--border)"/>
            <text x="0" y={y(topo * f) + 4} fontSize="11" fill="var(--fg3)">{Math.round((topo * f) / 1000).toLocaleString('pt-BR')} mil</text>
          </g>
        ))}
        <polygon points={`${x(0)},${y(0)} ${pts} ${x(fim.dia)},${y(0)}`} fill={CM_AMARELO} opacity=".22"/>
        <polyline points={`${x(0)},${y(0)} ${pts}`} fill="none" stroke={CM_AMARELO} strokeWidth="3"/>
        {meta > 0 ? <line x1={x(0)} y1={y(0)} x2={x(dias)} y2={y(meta)} stroke="var(--fg1)" strokeWidth="2" strokeDasharray="6 5"/> : null}
        <circle cx={x(fim.dia)} cy={y(fim.total)} r="5" fill="var(--fg1)"/>
        {[1, 5, 10, 15, 20, 25, dias].map((n) => <text key={n} x={x(n) - 5} y={H - 6} fontSize="11" fill="var(--fg3)">{n}</text>)}
      </svg>
      <div style={{ fontSize: 12, color: 'var(--fg2)' }}>Linha amarela: vendido acumulado{meta > 0 ? ' · tracejada: ritmo da meta' : ' · cadastre a meta para ver o ritmo'}</div>
    </React.Fragment>
  );
}

function CMRosca({ nome, real, meta }) {
  const c = 2 * Math.PI * 42;
  const p = meta > 0 ? Math.round((real / meta) * 100) : null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: 13 }}>
      <svg width="104" height="104" aria-hidden="true">
        <circle cx="52" cy="52" r="42" fill="none" stroke="var(--border)" strokeWidth="12"/>
        {p ? <circle cx="52" cy="52" r="42" fill="none" stroke={CM_AMARELO} strokeWidth="12" strokeDasharray={`${(c * Math.min(p, 100)) / 100} ${c}`} transform="rotate(-90 52 52)"/> : null}
        <text x="52" y="58" textAnchor="middle" fontSize="19" fontWeight="800" fill="var(--fg1)">{p === null ? '—' : p + '%'}</text>
      </svg>
      <b>{nome}</b>
      <span style={{ color: 'var(--fg3)', fontSize: 12, textAlign: 'center' }}>{fmtBRL(real)}{meta > 0 ? ' de ' + fmtBRL(meta) : ''}</span>
    </div>
  );
}

function CMLinhas({ itens, max }) {
  if (!itens.length) return <div style={{ color: 'var(--fg3)', fontSize: 13, padding: '12px 0' }}>Nenhuma venda no período.</div>;
  return itens.map((r, i) => (
    <div key={r.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
      <b style={{ width: 26, fontSize: 13 }}>{(r.pos || i + 1) + 'º'}</b>
      {r.foto}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row sb" style={{ fontSize: 13, gap: 8 }}><span>{r.nome}</span><b style={{ whiteSpace: 'nowrap' }}>{fmtBRL(r.valor)}</b></div>
        <div style={{ height: 7, background: 'var(--border)', margin: '4px 0' }}>
          <div style={{ height: '100%', width: `${max > 0 ? Math.max(0, (r.valor / max) * 100) : 0}%`, background: CM_AMARELO }}/>
        </div>
        <small style={{ color: 'var(--fg3)' }}>{r.sub}</small>
      </div>
    </div>
  ));
}

function CMPodio({ itens }) {
  const ordem = [1, 0, 2].filter((i) => itens[i]);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, margin: '14px 0 10px' }}>
      {ordem.map((i) => {
        const v = itens[i];
        return (
          <div key={v.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 12, textAlign: 'center' }}>
            {v.foto}
            <b>{v.nome}</b>
            <span>{fmtBRL(v.valor)}</span>
            <small style={{ color: 'var(--fg3)' }}>{v.sub}</small>
            <div style={{ width: '100%', height: [64, 46, 34][i], background: i === 0 ? CM_AMARELO : '#111', color: i === 0 ? '#000' : CM_AMARELO, fontWeight: 800, fontSize: 20, paddingTop: 4 }}>{i + 1}º</div>
          </div>
        );
      })}
    </div>
  );
}

/* Caixa que acompanha o mouse. */
function CMDica({ dica }) {
  if (!dica) return null;
  const esquerda = dica.x > window.innerWidth - 300;
  /* Perto do pé da janela a caixa abre para cima, senão fica cortada. */
  const acima = dica.y > window.innerHeight / 2;
  return (
    <div style={{ position: 'fixed', zIndex: 2000, pointerEvents: 'none', top: acima ? undefined : dica.y + 14, bottom: acima ? window.innerHeight - dica.y + 14 : undefined, left: esquerda ? undefined : dica.x + 14,
      right: esquerda ? window.innerWidth - dica.x + 14 : undefined, maxWidth: 280, background: '#111', color: '#fff', padding: '8px 10px', fontSize: 12, lineHeight: 1.5 }}>
      {dica.linhas.map((l, i) => <div key={i} style={i ? null : { color: CM_AMARELO, fontWeight: 700 }}>{l}</div>)}
    </div>
  );
}

/* Todos os produtos vendidos num estado, do maior para o menor valor. */
function CMProdutosUF({ uf, vendas, itens, cli, onClose }) {
  const C = window.CrmMetasCalc;
  const [dica, setDica] = React.useState(null);
  const venda = new Map(vendas.map((v) => [Number(v.codigo_pedido), v]));
  const doEstado = itens.filter((i) => venda.has(Number(i.codigo_pedido)));
  const lista = C.ranking(doEstado, (i) => i.codigo, (i) => i.quantidade);
  const max = lista[0]?.valor || 0;
  const mostrar = (e, r) => {
    const das = doEstado.filter((i) => i.codigo === r.chave).map((i) => venda.get(Number(i.codigo_pedido)));
    const clientes = [...new Set(das.map((v) => cli.get(Number(v.codigo_cliente))?.nome).filter(Boolean))];
    setDica({ x: e.clientX, y: e.clientY, linhas: [
      r.chave,
      r.ref.descricao,
      fmtBRL(r.valor, { decimals: 2 }) + ' · ' + r.extra.toLocaleString('pt-BR') + ' un.',
      'Preço médio ' + fmtBRL(r.extra ? r.valor / r.extra : 0, { decimals: 2 }),
      C.compras(das) + ' venda(s) para: ' + clientes.slice(0, 4).join(', ') + (clientes.length > 4 ? ' e mais ' + (clientes.length - 4) : ''),
    ] });
  };
  return (
    <Modal title={'Produtos vendidos em ' + uf + ' no mês'} width={720} onClose={onClose}>
      <div style={{ fontSize: 13, color: 'var(--fg2)', marginBottom: 8 }}>{lista.length} produto(s) · {fmtBRL(C.soma(vendas))} · {C.compras(vendas)} venda(s)</div>
      {lista.map((r, n) => (
        <div key={r.chave} onMouseMove={(e) => mostrar(e, r)} onMouseLeave={() => setDica(null)}
          style={{ display: 'flex', gap: 10, padding: '7px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
          <b style={{ width: 30 }}>{n + 1}º</b>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row sb" style={{ gap: 8 }}><span>{r.ref.descricao || r.chave}</span><b style={{ whiteSpace: 'nowrap' }}>{fmtBRL(r.valor)}</b></div>
            <div style={{ height: 6, background: 'var(--border)', margin: '3px 0' }}>
              <div style={{ height: '100%', width: `${max > 0 ? (r.valor / max) * 100 : 0}%`, background: CM_AMARELO }}/>
            </div>
            <small style={{ color: 'var(--fg3)' }}>{r.chave} · {r.extra.toLocaleString('pt-BR')} un.</small>
          </div>
        </div>
      ))}
      <CMDica dica={dica}/>
    </Modal>
  );
}

function CMMapa({ porUF, itens, cli }) {
  const geo = window.BRASIL_UF;
  const C = window.CrmMetasCalc;
  const [dica, setDica] = React.useState(null);
  const [aberto, setAberto] = React.useState(null);
  const max = porUF.length ? porUF[0].valor : 0;
  const total = C.soma(porUF, (r) => r.valor);
  const estado = Object.fromEntries(porUF.map((r) => [r.chave, r]));
  const mostrar = (e, uf) => {
    const r = estado[uf];
    setDica({ x: e.clientX, y: e.clientY, linhas: r ? [
      uf,
      fmtBRL(r.valor) + ' (' + Math.round((r.valor / total) * 100) + '% do mês)',
      C.compras(r.vendas) + ' venda(s) · ' + new Set(r.vendas.map((v) => v.codigo_cliente)).size + ' cliente(s)',
      'Clique para ver os produtos',
    ] : [uf, 'Sem venda no mês'] });
  };
  const abrir = (uf) => { if (estado[uf]) { setDica(null); setAberto(uf); } };
  return (
    <div style={{ display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg viewBox={`0 0 ${geo.largura} ${geo.altura}`} style={{ width: '100%', maxWidth: 400 }} aria-label="Vendas por estado">
        {Object.entries(geo.paths).map(([uf, d]) => (
          <path key={uf} d={d} data-uf={uf} stroke="#777" strokeWidth=".6"
            fill={estado[uf]?.valor > 0 ? CM_AMARELO : 'var(--border)'} fillOpacity={estado[uf]?.valor > 0 ? 0.25 + 0.75 * Math.sqrt(estado[uf].valor / max) : 1}
            style={estado[uf] ? { cursor: 'pointer' } : null} tabIndex={estado[uf] ? 0 : undefined} role={estado[uf] ? 'button' : undefined} aria-label={estado[uf] ? uf + ': ' + fmtBRL(estado[uf].valor) : undefined}
            onMouseMove={(e) => mostrar(e, uf)} onMouseLeave={() => setDica(null)} onClick={() => abrir(uf)}
            onKeyDown={(e) => { if (e.key === 'Enter') abrir(uf); }}/>
        ))}
      </svg>
      <div style={{ flex: 1, minWidth: 240 }}>
        <div style={{ fontSize: 12, color: 'var(--fg3)' }}>Clique num estado, no mapa ou na lista, para ver os produtos vendidos.</div>
        {porUF.slice(0, 8).map((r, i) => (
          <div key={r.chave} onClick={() => abrir(r.chave)} style={{ cursor: 'pointer' }}>
            <CMLinhas max={max} itens={[{ id: r.chave, pos: i + 1, nome: r.chave, valor: r.valor, sub: C.compras(r.vendas) + ' compra(s)' }]}/>
          </div>
        ))}
      </div>
      <CMDica dica={dica}/>
      {aberto && estado[aberto] ? <CMProdutosUF uf={aberto} vendas={estado[aberto].vendas} itens={itens} cli={cli} onClose={() => setAberto(null)}/> : null}
    </div>
  );
}

function CMMetas({ hoje, metas, vendedores, onClose, onSalvo }) {
  const C = window.CrmMetasCalc;
  const atual = Object.fromEntries(metas.map((m) => [m.tipo + '|' + m.chave, Number(m.valor)]));
  const campos = [{ tipo: 'total', chave: '', rotulo: 'Meta total do mês' }]
    .concat(C.GRUPOS.map((g) => ({ tipo: 'familia', chave: g, rotulo: 'Família: ' + g })))
    .concat(vendedores.map((v) => ({ tipo: 'vendedor', chave: String(v.codigo), rotulo: 'Vendedor: ' + v.nome })));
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
      {campos.map((c) => {
        const k = c.tipo + '|' + c.chave;
        return (
          <label key={k} className="row sb" style={{ padding: '6px 0', fontSize: 13, gap: 12 }}>
            <span>{c.rotulo}</span>
            <input inputMode="decimal" placeholder="R$" value={valores[k]} onChange={(e) => setValores({ ...valores, [k]: e.target.value })} style={{ width: 160, textAlign: 'right' }}/>
          </label>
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

  const carregar = React.useCallback(async () => {
    try {
      if (!await window.CrmMetasStore.podeVer()) { setEstado({ semAcesso: true }); return; }
      setEstado({ dados: await window.CrmMetasStore.carregar(hoje) });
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
  if (estado.semAcesso) return aviso('Esta tela é só para a gestão. Peça a alçada "Vendas e Metas" a um administrador.');
  if (estado.erro) return aviso('Não foi possível carregar as vendas: ' + estado.erro);

  const { vendas, itens, clientes, produtos, vendedores, metas, colaboradores, atualizadoEm } = estado.dados;
  const cli = new Map(clientes.map((c) => [Number(c.codigo), c]));
  const fam = new Map(produtos.map((p) => [Number(p.codigo_produto), p.familia]));
  const vend = new Map(vendedores.map((v) => [Number(v.codigo), v]));
  const nomeVend = (cod) => vend.get(Number(cod))?.nome || (cod ? 'Vendedor ' + cod : 'Sem vendedor');
  const fotoDe = (cod) => {
    const v = vend.get(Number(cod));
    const col = v && (colaboradores.find((c) => v.email && String(c.email || '').toLowerCase() === v.email)
      || colaboradores.find((c) => String(c.nome || '').toLowerCase() === String(v.nome || '').toLowerCase()));
    return col?.avatar_url || null;
  };
  const Avatar = window.AvatarColaborador;

  const validas = vendas.filter(C.valida);
  const porCodigo = new Map(validas.map((v) => [Number(v.codigo_pedido), v]));
  const doMes = C.entre(validas, C.periodo(hoje, 'mes'));
  const doPeriodo = C.entre(validas, C.periodo(hoje, tipo));
  const deHoje = C.entre(validas, [hoje, hoje]);
  const ontem = C.soma(C.entre(validas, [C.diaUtilAnterior(hoje), C.diaUtilAnterior(hoje)]));
  const vHoje = C.soma(deHoje), vMes = C.soma(doMes), vAnterior = C.soma(C.entre(validas, C.mesAnterior(hoje)));
  const meta = (t, chave) => Number(metas.find((m) => m.tipo === t && m.chave === chave)?.valor || 0);
  const metaTotal = meta('total', '');
  const uteis = C.diasUteis(hoje);
  const restantes = Math.max(1, uteis.total - uteis.passados + 1);
  const falta = Math.max(0, metaTotal - vMes);
  const pct = metaTotal > 0 ? Math.round((vMes / metaTotal) * 100) : null;
  const serie = C.acumulado(validas, hoje);
  const diasNoMes = new Date(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 0).getDate();

  const itensDe = (lista) => {
    const ids = new Set(lista.map((v) => Number(v.codigo_pedido)));
    return itens.filter((i) => ids.has(Number(i.codigo_pedido)));
  };
  const porFamilia = Object.fromEntries(C.GRUPOS.map((g) => [g, 0]));
  itensDe(doMes).forEach((i) => { porFamilia[C.grupoFamilia(fam.get(Number(i.codigo_produto)))] += Number(i.valor_total) || 0; });

  const rVend = C.ranking(doPeriodo, (v) => v.vendedor_codigo || 'sem').map((r, i) => {
    const cod = r.chave === 'sem' ? null : r.chave;
    const m = tipo === 'mes' ? meta('vendedor', String(cod)) : 0;
    const n = C.compras(doPeriodo.filter((v) => (v.vendedor_codigo || 'sem') === r.chave));
    return {
      id: r.chave, pos: i + 1, nome: nomeVend(cod), valor: r.valor,
      sub: n + ' venda(s)' + (m > 0 ? ' · ' + Math.round((r.valor / m) * 100) + '% da meta' : ''),
      foto: Avatar ? <Avatar src={fotoDe(cod)} nome={nomeVend(cod)} size={i < 3 ? 'lg' : undefined}/> : null,
    };
  });
  const rCli = C.ranking(doPeriodo, (v) => v.codigo_cliente).slice(0, 8).map((r) => ({
    id: r.chave, nome: cli.get(Number(r.chave))?.nome || 'Cliente ' + r.chave, valor: r.valor,
    sub: C.compras(doPeriodo.filter((v) => v.codigo_cliente === r.chave)) + ' compra(s)',
  }));
  const rProd = C.ranking(itensDe(doPeriodo), (i) => i.codigo, (i) => i.quantidade).slice(0, 8).map((r) => ({
    id: r.chave, nome: r.ref.descricao || r.chave, valor: r.valor, sub: r.chave + ' · ' + r.extra.toLocaleString('pt-BR') + ' un.',
  }));
  const porUF = C.ranking(doMes, (v) => cli.get(Number(v.codigo_cliente))?.uf)
    .map((r) => ({ ...r, vendas: doMes.filter((v) => cli.get(Number(v.codigo_cliente))?.uf === r.chave) }));

  /* A lista mostra também as marcadas como pendentes, para a gestão poder liberar. */
  const lista = C.entre(vendas.filter((v) => C.valida({ ...v, pendente: false })), C.periodo(hoje, tipo))
    .sort((a, b) => b.data_venda.localeCompare(a.data_venda) || Number(b.valor_total) - Number(a.valor_total));
  const familiasDa = (v) => [...new Set(itens.filter((i) => Number(i.codigo_pedido) === Number(v.codigo_pedido))
    .map((i) => C.grupoFamilia(fam.get(Number(i.codigo_produto)))))].join(', ');

  const exportar = () => {
    const linhas = [['Data', 'Proposta', 'Cliente', 'Vendedor', 'Família', 'Valor', 'Pendente']].concat(lista.map((v) => [
      cmBR(v.data_venda), v.numero_pedido, cli.get(Number(v.codigo_cliente))?.nome || '', nomeVend(v.vendedor_codigo), familiasDa(v),
      Number(v.valor_total).toFixed(2).replace('.', ','), v.pendente ? 'sim' : '']));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([C.csv(linhas)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'vendas-' + tipo + '-' + hoje + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const atualizar = async () => {
    setLendo(true);
    try {
      const d = new Date(); d.setDate(d.getDate() - 3);
      const r = await window.CrmMetasStore.sincronizar(d.toISOString().slice(0, 10));
      window.toast?.(r.incompleto ? 'Leitura parcial do Omie; atualize de novo.' : 'Vendas atualizadas');
      await carregar();
    } catch (e) { window.toast?.('Falha ao ler o Omie: ' + e.message, 'error'); }
    setLendo(false);
  };
  const pendente = async (v) => {
    try { await window.CrmMetasStore.marcarPendente(v, !v.pendente); await carregar(); }
    catch (e) { window.toast?.(e.message, 'error'); }
  };

  const nomePeriodo = { dia: 'hoje', semana: 'na semana', mes: 'no mês' }[tipo];
  return (
    <div className="page">
      {cabeca(
        atualizadoEm ? 'Lido do Omie em ' + new Date(atualizadoEm).toLocaleString('pt-BR') + ' · só a gestão vê' : 'As vendas ainda não foram lidas do Omie.',
        <React.Fragment>
          <Button disabled={lendo} onClick={atualizar}>{lendo ? 'Lendo o Omie…' : 'Atualizar'}</Button>
          <Button onClick={() => setEditarMetas(true)}>Metas</Button>
          <Button onClick={exportar}>Exportar</Button>
        </React.Fragment>
      )}
      <div className="grid-4" style={{ marginBottom: 16 }}>
        <CMKpi rotulo="Vendido hoje" valor={fmtBRL(vHoje)} delta={C.variacao(vHoje, ontem)} texto={C.compras(deHoje) + ' proposta(s)'}
          curva={serie.slice(-6).map((p, i, a) => (i ? p.total - a[i - 1].total : 0)).slice(1)}/>
        <CMKpi rotulo="Vendido no mês" valor={fmtBRL(vMes)} delta={C.variacao(vMes, vAnterior)} texto="contra o mesmo trecho do mês anterior" curva={serie.map((p) => p.total)}/>
        <CMKpi rotulo="Meta atingida" valor={pct === null ? '—' : pct + '%'} texto={metaTotal > 0 ? 'meta ' + fmtBRL(metaTotal) : 'sem meta cadastrada'}/>
        <CMKpi rotulo="Falta vender" valor={metaTotal > 0 ? fmtBRL(falta) : '—'} texto={metaTotal > 0 ? fmtBRL(falta / restantes) + ' por dia útil' : 'cadastre em Metas'}/>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16, marginBottom: 16 }}>
        <Card title="Curva do mês" sub="vendido contra o ritmo da meta"><CMCurva serie={serie} meta={metaTotal} dias={diasNoMes}/></Card>
        <Card title="Meta por família" sub="realizado no mês">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 14 }}>
            {C.GRUPOS.map((g) => <CMRosca key={g} nome={g} real={porFamilia[g]} meta={meta('familia', g)}/>)}
          </div>
        </Card>
      </div>
      <div className="seg" style={{ display: 'inline-flex', marginBottom: 12 }}>
        {[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, n]) => <button key={k} className={tipo === k ? 'is-active' : ''} onClick={() => setTipo(k)}>{n}</button>)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, alignItems: 'start', marginBottom: 16 }}>
        <Card title="Ranking de vendedores" sub={'quem mais vendeu ' + nomePeriodo}>
          {rVend.length ? <CMPodio itens={rVend.slice(0, 3)}/> : null}
          {rVend.length > 3 || !rVend.length ? <CMLinhas itens={rVend.slice(3)} max={rVend[0]?.valor || 0}/> : null}
        </Card>
        <Card title="Ranking de clientes" sub={'maiores compras ' + nomePeriodo}><CMLinhas itens={rCli} max={rCli[0]?.valor || 0}/></Card>
        <Card title="Ranking de produtos" sub={'por valor, ' + nomePeriodo}><CMLinhas itens={rProd} max={rProd[0]?.valor || 0}/></Card>
      </div>
      <Card title="Vendas por estado" sub="UF do cliente, no mês" style={{ marginBottom: 16 }}><CMMapa porUF={porUF} itens={itens} cli={cli}/></Card>
      <Card title={'Vendas ' + nomePeriodo} sub="de onde vem cada número · marque como pendente o que ainda não pode contar">
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Data</th><th>Proposta</th><th>Cliente</th><th>Vendedor</th><th>Família</th><th style={{ textAlign: 'right' }}>Valor</th><th></th></tr></thead>
            <tbody>
              {lista.map((v) => (
                <tr key={v.codigo_pedido} style={v.pendente ? { opacity: 0.55 } : null}>
                  <td className="mono">{cmBR(v.data_venda)}</td>
                  <td className="mono">{v.numero_pedido}</td>
                  <td>{cli.get(Number(v.codigo_cliente))?.nome || '—'}{v.pendente ? <div><Badge variant="warning">Pendente · fora da conta</Badge></div> : null}</td>
                  <td>{nomeVend(v.vendedor_codigo)}</td>
                  <td>{familiasDa(v)}</td>
                  <td style={{ textAlign: 'right' }}><b>{fmtBRL(Number(v.valor_total), { decimals: 2 })}</b></td>
                  <td><Button size="sm" onClick={() => pendente(v)}>{v.pendente ? 'Voltar a contar' : 'Marcar pendente'}</Button></td>
                </tr>
              ))}
              {!lista.length ? <tr><td colSpan="7" style={{ color: 'var(--fg3)' }}>Nenhuma venda no período.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
      {editarMetas ? (
        <CMMetas hoje={hoje} metas={metas} vendedores={vendedores.filter((v) => validas.some((x) => Number(x.vendedor_codigo) === Number(v.codigo)) || meta('vendedor', String(v.codigo)) > 0)}
          onClose={() => setEditarMetas(false)} onSalvo={() => { setEditarMetas(false); carregar(); }}/>
      ) : null}
    </div>
  );
}
window.CRMMetasPage = CRMMetasPage;
