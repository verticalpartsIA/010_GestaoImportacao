/* ============================================================
   fabricacao.jsx — tela Fabricação (31/12/2026): uma lista para quadro, corrimão e corte, e a ordem digital completa.
   Lista: /logistica/fabricacao?tipo=quadro&ver=concluidas&q=… · Ordem: /logistica/fabricacao/<id da ordem>.
   Regras em fabricacao-situacao.js; dados em fabricacao-store.js; quem pode o quê é decidido no banco.
   window.FabricacaoPage
   ============================================================ */
(function () {
  'use strict';
  const S = window.FabSituacao, St = window.FabricacaoStore, P = window.FabPecas;
  const { Ico, Selo, Barra, dia, quando, num } = P;
  const hojeIso = () => new Date().toLocaleDateString('sv-SE');
  const calendario = (d) => new Set(d || []);
  const tomBarra = (s) => (s === 'parada' ? 'par' : ['concluida', 'falta_conferencia', 'a_enviar'].includes(s) ? 'cheia' : '');
  /* Filtros da lista, guardados ao abrir uma ordem para o "Fabricação" de volta cair no mesmo lugar. */
  let filtrosAoSair = '';

  const Cabeca = ({ titulo, sub, children }) => (
    <div className="fab-cab"><div><h1>{titulo}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="fab-linha fab-nprint">{children}</div>}</div>
  );
  const Prazo = ({ o, hoje, feriados }) => { const z = S.prazo(o, hoje, feriados); return <div className={'fab-prz' + (z.tom ? ' t-' + z.tom : '')}><b>{z.data ? dia(z.data) : 'Sem prazo'}</b>{z.data && z.texto && <span>{z.texto}</span>}</div>; };
  const SeloSit = ({ s }) => { const x = S.SITUACOES[s]; return <Selo tom={x.tom} ico={x.tom === 'er' ? 'alerta' : x.tom === 'ok' ? 'ok' : null}>{x.rotulo}</Selo>; };
  const Carregando = () => <div role="status"><p className="fab-medio">Carregando…</p>{[0, 1, 2].map((i) => <div key={i} className="fab-osso" />)}</div>;
  const FalhaCarga = ({ msg, onRepetir }) => <div className="fab-aviso t-er" role="alert"><Ico n="alerta" /><div><b>Não deu para carregar</b>{msg.replace(/ Não deu para confirmar se gravou\.$/, '')} O que já estava marcado continua salvo.</div><button className="fab-b" onClick={onRepetir}>Tentar de novo</button></div>;
  const Vazio = ({ t, children }) => <div className="fab-cartao fab-vazio"><h2>{t}</h2>{children}</div>;

  /* ---------------- Lista ---------------- */
  function Lista({ abrir }) {
    const [tipo, setTipo] = window.useQueryParam('tipo', 'todos'), [ver, setVer] = window.useQueryParam('ver', 'abertas'), [q, setQ] = window.useQueryParam('q', '');
    const concl = ver === 'concluidas';
    const { dados, erro, carregar } = P.useCarga(() => St.listar(concl), ver);
    const hoje = hojeIso(), feriados = React.useMemo(() => calendario(dados && dados.feriados), [dados]);
    const todas = React.useMemo(() => (dados ? dados.ordens.filter((o) => S.noEscopo(o)) : []), [dados]);
    const tipos = dados ? dados.tipos : Object.keys(S.TIPOS);
    const t = tipos.includes(tipo) ? tipo : 'todos';
    const doTipo = todas.filter((o) => t === 'todos' || o.tipo === t), achadas = doTipo.filter((o) => S.bate(o, q));
    const lista = concl ? achadas : S.ordenar(achadas);   // concluídas já vêm da mais nova para a mais antiga
    const agir = concl ? [] : lista.filter((o) => S.SITUACOES[S.situacao(o)].peso === 0), resto = concl ? lista : lista.filter((o) => S.SITUACOES[S.situacao(o)].peso !== 0);
    /* Funções que devolvem JSX, e não componentes: componente criado dentro do render remonta e perde o foco do teclado. */
    const seg = (rot, valor, ops, onSel) => <div className="fab-seg" role="group" aria-label={rot}>{ops.map(([v, r]) => <button key={v} aria-pressed={valor === v} onClick={() => onSel(v)}>{r}</button>)}</div>;
    const linha = (o) => {
      const s = S.situacao(o), x = S.SITUACOES[s], g = S.progresso(o), prox = S.proximoPasso(o), par = S.queParam(o)[0], url = window.VpRouter.buildPath('fabricacao', o.id);
      const ir = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); abrir(o.id); };
      return (
        <li className="fab-ord" key={o.id}>
          <div><a className="fab-n" href={url} onClick={ir}>{S.nome(o)}</a> <Selo>{S.qual(o)}</Selo> <b>{S.medida(o).texto}</b>{!o.pedido && <span className="fab-fraco"> {o.numero}</span>}
            <span className="fab-medio bl">{S.oQue(o)}</span><span className="fab-fraco bl">{o.cliente || 'Sem cliente'}</span></div>
          <Prazo o={o} hoje={hoje} feriados={feriados} />
          <div>{s === 'concluida' && !o.conferida_em && !g.feitas ? <span className="fab-fraco">Sem etapas marcadas</span> : <>
            <b>{g.feitas} de {g.total} etapas</b>{g.fiacaoTotal > 0 && <span className="fab-fraco bl">fiação {g.fiacaoFeitas} de {g.fiacaoTotal}</span>}<Barra pct={g.pct} tom={tomBarra(s)} rotulo={`${g.pct}% das etapas`} /></>}</div>
          <div><SeloSit s={s} /><span className="fab-fraco bl">{par ? S.textoDoProblema(par) : s === 'fazendo' && prox ? `Agora: ${prox.texto}` : s === 'engenharia' ? o.devolvida_motivo : s === 'a_conferir' && o.tipo === 'corrimao' ? 'O PCP diz em quantas peças cortar'
            : s === 'concluida' ? (o.conferida_em ? `por ${S.pessoa(o.conferida_por)}, ${dia(o.conferida_em)}` : 'antes da conferência digital') : S.abertos(o).length ? `${S.abertos(o).length} aviso aberto` : ''}</span></div>
          <a className={'fab-b' + (x.forte ? ' p' : '')} href={url} onClick={ir} aria-label={`${x.acao}: ${S.falado(o)}`}>{x.acao}</a>
        </li>);
    };
    const grupo = (titulo, l) => (l.length ? <section className="fab-grupo">{titulo && <h2>{titulo} <span>{l.length}</span></h2>}<ul className="fab-cartao">{l.map(linha)}</ul></section> : null);
    return (
      <>
        <Cabeca titulo="Fabricação" sub="Uma ordem para cada quadro, corrimão ou corte. O que precisa de alguém vem primeiro." />
        <div className="fab-filtros">
          <input className="fab-f busca" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pelo número do Omie ou cliente" aria-label="Buscar pelo número do Omie ou cliente" />
          {tipos.length > 1 && seg('Tipo', t, [['todos', 'Todos'], ...tipos.map((x) => [x, S.TIPOS[x].plural])], setTipo)}
          {seg('Situação', concl ? 'concluidas' : 'abertas', [['abertas', 'Abertas'], ['concluidas', 'Concluídas']], setVer)}
        </div>
        {erro && <FalhaCarga msg={erro} onRepetir={carregar} />}
        {!dados && !erro && <Carregando />}
        {dados && !lista.length && (q.trim()
          ? <Vazio t="Nada encontrado"><p>Nenhuma ordem {concl ? 'concluída' : 'aberta'} com “{q}”.</p><button className="fab-b" onClick={() => setQ('')}>Limpar a busca</button></Vazio>
          : <Vazio t={concl ? 'Nenhuma ordem concluída' : 'Nenhuma ordem aberta'}><p>{concl ? 'As ordens aparecem aqui depois da conferência final.' : 'As ordens nascem no PCP ou pela Separação e aparecem aqui.'}</p></Vazio>)}
        {dados && <>{grupo('Precisa de alguém', agir)}{grupo(!concl && agir.length ? 'Andando' : '', resto)}</>}
        {concl && dados && dados.ordens.length >= 300 && <p className="fab-fraco">Mostrando as 300 mais recentes. Use o PCP para ordens mais antigas.</p>}
      </>);
  }

  const Agora = ({ tom, peq, t, children }) => <section className={'fab-agora fab-nprint' + (tom ? ' t-' + tom : '')} aria-label="O que fazer agora"><div>{peq && <span className="fab-fraco">{peq}</span>}<strong>{t}</strong></div>{children}</section>;

  /* ---------------- Ordem ---------------- */
  function Ordem({ id, voltar, abrir }) {
    const { dados: o, erro: erroCarga, carregar, aplicar } = P.useCarga(() => St.obter(id), id);
    const { gravando, erro, limparErro, gravar } = P.useGravar(aplicar, carregar);
    const [form, setForm] = React.useState(null);      // 'problema' | 'cancelar' | 'reabrir'
    const [link, setLink] = React.useState(null);
    React.useEffect(() => { setForm(null); setLink(null); }, [id]);
    React.useEffect(() => { if (!o) return undefined; const antes = document.title; document.title = S.falado(o); return () => { document.title = antes; }; }, [o && o.id]);

    const volta = <button className="fab-volta fab-nprint" onClick={voltar}><Ico n="volta" />Fabricação</button>;
    if (o === null) return <>{volta}<Vazio t="Ordem não encontrada"><p>O endereço pode estar errado, ou a ordem não é de quadro, corrimão nem corte.</p></Vazio></>;
    if (!o) return <>{volta}{erroCarga ? <FalhaCarga msg={erroCarga} onRepetir={carregar} /> : <Carregando />}</>;

    const s = S.situacao(o), g = S.progresso(o), prox = S.proximoPasso(o), pode = o.pode || {}, fim = S.encerrada(o), trava = fim || ['parada', 'engenharia', 'a_conferir'].includes(s);
    const pend = S.pendencias(o), ab = S.abertos(o), med = S.medida(o), avPedido = S.avisoDoPedido(o);
    const toast = (m) => window.toast && window.toast(m, 'success');
    const marcar = (p, feita) => gravar('p' + p.id, () => St.marcar(o.id, p.id, feita), { ok: (r) => { const eu = (window.__VP_USER || {}).email; if (r.ja_por && r.ja_por !== eu) window.toast && window.toast(`Já estava marcada por ${S.pessoa(r.ja_por)}.`); } });
    const desmarcar = (p) => { if (window.confirm(`Desmarcar "${p.texto}"? A marca de ${S.pessoa(p.por)} sai e fica no histórico.`)) marcar(p, false); };
    const resolver = (x) => gravar('r' + x.id, () => St.resolverProblema(o.id, x.id), { ok: () => toast('Resolvido.') });
    const copiarLink = () => gravar('link', async () => { const u = await St.linkDaOficina(o.id); setLink(u); try { await navigator.clipboard.writeText(u); toast('Link copiado.'); } catch (e) { /* o endereço aparece na tela para copiar à mão */ } });

    const botaoPasso = (p, forte) => <button className={'fab-b' + (forte ? ' p g' : '')} disabled={trava} aria-disabled={!!gravando} onClick={() => marcar(p, true)} aria-label={`Terminei: ${p.texto}`}>{gravando === 'p' + p.id ? 'Gravando…' : forte ? 'Terminei esta etapa' : 'Terminei'}</button>;
    const passosDe = (grupo) => <ol>{S.passos(o, grupo).map((p, i) => (
      <li key={p.id} className={'fab-et' + (p.feita ? ' t-ok' : prox && prox.id === p.id && !trava ? ' vez' : '')}>
        <span className="bola">{p.feita ? <Ico n="ok" /> : i + 1}</span>
        <div><p className="d">{p.texto}</p><p className="fab-fraco">{p.feita ? `${S.pessoa(p.por)}, ${quando(p.em)}` : p.descricao || ''}</p></div>
        <span className="fab-nprint">{p.feita ? (!fim && pode.desmarcar && <button className="fab-b l" aria-disabled={!!gravando} onClick={() => desmarcar(p)} aria-label={`Desmarcar: ${p.texto}`}>{gravando === 'p' + p.id ? 'Gravando…' : 'Desmarcar'}</button>) : botaoPasso(p)}</span>
      </li>))}</ol>;
    const par = S.queParam(o);
    return (
      <>
        {volta}
        <Cabeca titulo={S.titulo(o)} sub={<><b>{S.qual(o)}, {med.texto}.</b> {S.oQue(o)}. {o.cliente || 'Sem cliente'}.</>}>
          <SeloSit s={s} />
          {!fim && <button className="fab-b" aria-disabled={!!gravando} onClick={copiarLink}><Ico n="cel" />{gravando === 'link' ? 'Buscando…' : 'Copiar link da oficina'}</button>}
          <button className="fab-b" onClick={() => window.print()}><Ico n="imp" />Imprimir</button>
        </Cabeca>
        <p className="fab-so-print">Situação: <b>{S.SITUACOES[s].rotulo}</b>{o.conferida_por ? `. Conferida por ${S.pessoa(o.conferida_por)}, ${quando(o.conferida_em)}` : ''}. Impressa em {quando(new Date())}.</p>
        {(avPedido || med.aviso) && <div className="fab-aviso t-av"><Ico n="alerta" /><div><b>Confira antes de fazer</b>{avPedido} {med.aviso}</div></div>}
        {link && <p className="fab-link fab-nprint">{link}</p>}
        {erroCarga && <FalhaCarga msg={erroCarga} onRepetir={carregar} />}
        <P.Erro erro={erro} onFechar={limparErro} />

        {s === 'parada' && par.map((x) => <Agora key={x.id} tom="par" peq={`Desde ${quando(x.aberto_em)}${x.aberto_por ? `, por ${S.pessoa(x.aberto_por)}` : ''}`} t={`Parada: ${S.textoDoProblema(x)}`}><button className="fab-b g" aria-disabled={!!gravando} onClick={() => resolver(x)}>{gravando === 'r' + x.id ? 'Gravando…' : x.codigo ? 'Chegou, continuar' : 'Resolvido, continuar'}</button></Agora>)}
        {s === 'engenharia' && <Agora tom="par" peq="A ordem espera a correção" t={`Com a Engenharia: ${o.devolvida_motivo}`} />}
        {s === 'a_conferir' && o.tipo !== 'corrimao' && <Agora t="Esta ordem ainda não foi liberada para a oficina" />}
        {o.tipo === 'corrimao' && !fim && (s === 'a_conferir' || form === 'pecas') && <Pecas key={o.id} o={o} pode={pode} gravando={gravando} onFechar={s === 'a_conferir' ? null : () => setForm(null)}
          onLiberar={(l) => gravar('liberar', () => St.liberarCorrimao(o.id, l), { ok: (r) => { setForm(null); toast(s !== 'a_conferir' ? 'Divisão guardada.' : l && l.length > 1 ? `Liberado em ${l.length} peças.` : 'Liberado para a oficina.'); if (r.ordem.id !== o.id) abrir(r.ordem.id); } })} />}
        {['fazendo', 'pronta'].includes(s) && prox && <Agora peq={prox.grupo === 'etapa' ? `Etapa ${g.feitas + 1} de ${g.total}` : `Fiação, ${g.fiacaoFeitas + 1} de ${g.fiacaoTotal}`} t={prox.texto}>{botaoPasso(prox, true)}</Agora>}
        {s === 'falta_conferencia' && <Conferencia o={o} pode={pode} gravando={gravando} gravar={gravar} abertos={ab} />}
        {['concluida', 'a_enviar'].includes(s) && <Agora tom="fim" peq={o.conferida_em ? `Conferência final em ${quando(o.conferida_em)}${o.conferente_montou ? '. Quem conferiu também marcou etapas' : ''}` : 'Concluída antes da conferência digital'} t={o.conferida_por ? `Concluída por ${S.pessoa(o.conferida_por)}` : `Concluída${o.data_finalizacao ? ' em ' + dia(o.data_finalizacao) : ''}`}>
          {!o.baixa_omie_em && <p className="fab-medio">Para baixar o estoque, conclua a ordem no Omie.</p>}</Agora>}
        {s === 'cancelada' && <Agora t="Ordem cancelada" />}
        {o.tipo === 'corte' && (o.enviados.length > 0 || s === 'a_enviar') && <Envio o={o} pode={pode} gravando={gravando} gravar={gravar} carregar={carregar} />}

        <div className="fab-dois">
          <div className="fab-pilha">
            <section className="fab-cartao"><div className="fab-tit"><h2>Etapas</h2><Selo tom={g.feitas === g.total ? 'ok' : ''}>{g.feitas} de {g.total}</Selo></div>{passosDe('etapa')}</section>
            {g.fiacaoTotal > 0 && <section className="fab-cartao"><div className="fab-tit"><h2>Fiação</h2><Selo tom={g.fiacaoFeitas === g.fiacaoTotal ? 'ok' : ''}>{g.fiacaoFeitas} de {g.fiacaoTotal}</Selo><span className="fab-fraco">em qualquer ordem</span></div>{passosDe('fiacao')}</section>}
            {!fim && s !== 'falta_conferencia' && <section className="fab-cartao pad fab-nprint"><h2>Conferência final</h2><p className="fab-medio">Para concluir, falta {pend.join(', ')}.</p></section>}
            <Materiais o={o} />
          </div>
          <div className="fab-pilha">
            <Dados o={o} hoje={hojeIso()} feriados={calendario(o.feriados)} />
            {o.pecas && o.pecas.length > 0 && o.tipo === 'corrimao' && s !== 'a_conferir' && s !== 'cancelada' && <DaMesmaLinha o={o} abrir={abrir} mudar={o.divisivel && pode.liberar && o.metros_da_linha != null && form !== 'pecas' ? () => setForm('pecas') : null} />}
            <section className="fab-cartao pad"><h2>Faltas e problemas</h2>
              {!ab.length && <p className="fab-medio">Nada aberto.</p>}
              {ab.map((x) => <div className="fab-prob" key={x.id}><Selo tom={x.para ? 'er' : 'av'} ico="alerta">{x.para ? 'Parou' : 'Não parou'}</Selo><span>{S.textoDoProblema(x)}<span className="fab-fraco bl">{quando(x.aberto_em)}{x.aberto_por ? `, ${S.pessoa(x.aberto_por)}` : ''}</span></span>
                {!fim && <button className="fab-b l fab-nprint" aria-disabled={!!gravando} onClick={() => resolver(x)} aria-label={`Resolvido: ${S.textoDoProblema(x)}`}>{gravando === 'r' + x.id ? 'Gravando…' : 'Resolvido'}</button>}</div>)}
              {!fim && s !== 'engenharia' && s !== 'a_conferir' && (form === 'problema'
                ? <P.FormProblema materiais={o.materiais} gravando={gravando} onFechar={() => setForm(null)} onEnviar={(d) => gravar('avisar', () => St.avisarProblema(o.id, d), { ok: () => { setForm(null); toast(d.para ? 'Avisado. A ordem ficou parada.' : 'Avisado.'); } })} />
                : <button className="fab-b fab-nprint" onClick={() => setForm('problema')}>Falta peça ou tem problema</button>)}
              {o.problemas.some((x) => !x.aberto) && <details><summary>Já resolvidos ({o.problemas.filter((x) => !x.aberto).length})</summary>{o.problemas.filter((x) => !x.aberto).map((x) => <p className="fab-fraco" key={x.id}>{S.textoDoProblema(x)}. Resolvido em {quando(x.resolvido_em)}{x.resolvido_por ? ` por ${S.pessoa(x.resolvido_por)}` : ''}.</p>)}</details>}
            </section>
            {o.tipo === 'corte' && o.status !== 'cancelada' && <P.Sobra sobra={o.sobra} gravando={gravando} onSalvar={(q, obs) => gravar('sobra', () => St.registrarSobra(o.id, q, obs), { ok: () => toast('Sobra guardada.') })} />}
            {window.FabHoras && o.status !== 'cancelada' && <window.FabHoras ordem={o} pode={pode} />}
            <Historico o={o} />
            {!fim && pode.cancelar && <Motivo aberto={form === 'cancelar'} abrir={() => setForm('cancelar')} fechar={() => setForm(null)} rotulo="Cancelar a ordem" pergunta="Por que cancelar?" aviso="A ordem sai da lista e continua no histórico. O pedido não vai para o Fiscal por causa disso." chave="cancelar" gravando={gravando} enviar={(m) => gravar('cancelar', () => St.cancelar(o.id, m), { ok: () => { setForm(null); toast('Ordem cancelada.'); } })} />}
            {o.status === 'concluida' && pode.conferir && <Motivo aberto={form === 'reabrir'} abrir={() => setForm('reabrir')} fechar={() => setForm(null)} rotulo="Reabrir a ordem" pergunta="Por que reabrir?" aviso="Volta a faltar a conferência final. Se a nota ainda não saiu, o pedido sai da fila do Fiscal." chave="reabrir" gravando={gravando} enviar={(m) => gravar('reabrir', () => St.reabrir(o.id, m), { ok: (r) => { setForm(null); toast(r.pedido_reaberto ? 'Ordem reaberta. O pedido saiu da fila do Fiscal.' : 'Ordem reaberta.'); } })} />}
          </div>
        </div>
      </>);
  }

  /* Corrimão: o pedido traz os metros da linha, não o número de peças. O PCP diz ao liberar; aceitar 1 é só liberar. */
  function Pecas({ o, pode, gravando, onLiberar, onFechar }) {
    const total = o.metros_da_linha == null ? null : Number(o.metros_da_linha), texto = (v) => String(v).replace('.', ',');
    const [l, setL] = React.useState(() => (onFechar && o.pecas.length > 1 ? o.pecas.map((p) => texto(p.quantidade)) : [texto(total)]));
    if (!pode.liberar) return <Agora peq={`${S.qual(o)}, ${S.medida(o).texto}`} t="Falta o PCP dizer em quantas peças cortar e liberar" />;
    if (!onFechar && S.antesDaFabricacao(o)) return <Agora peq="Depois disso, o PCP libera aqui" t="Espera o pedido chegar em Separar Estoque no Omie" />;
    if (total == null) return <Agora peq="O pedido conta este item em peças" t="Liberar para a oficina?"><button className="fab-b p g" aria-disabled={!!gravando} onClick={() => onLiberar(null)}>{gravando === 'liberar' ? 'Gravando…' : 'Liberar'}</button></Agora>;
    const n = l.length, v = n === 1 ? [total] : l.map(P.lerNumero), ruim = v.some((x) => !(x > 0)), falta = ruim ? null : S.faltaNaLinha(total, v), fecha = falta === 0;
    const trocar = (k) => { if (k >= 1 && k <= 40) setL(S.repartir(total, k).map(texto)); };
    const ordinal = (o.linhas || []).findIndex((x) => x.seq === o.linha) + 1;
    return (
      <form className="fab-agora fab-pecas fab-nprint" aria-label="Em quantas peças cortar" onSubmit={(e) => { e.preventDefault(); if (fecha && !gravando) onLiberar(v); }}>
        <div><span className="fab-fraco">{o.linhas && o.linhas.length > 1 && ordinal ? `${ordinal}ª linha deste corrimão no pedido ${o.pedido}` : `Linha do pedido ${o.pedido}`}: {S.dec(total)} m</span><strong>Em quantas peças cortar?</strong></div>
        <div className="passo"><button type="button" className="fab-b" aria-label="Uma peça a menos" disabled={n < 2} onClick={() => trocar(n - 1)}>−</button><output aria-live="polite">{n}</output><button type="button" className="fab-b" aria-label="Uma peça a mais" disabled={n > 39} onClick={() => trocar(n + 1)}>+</button></div>
        {n > 1 && <div className="metros">{l.map((m, k) => <label key={k}>Peça {k + 1}, metros<input className="fab-f" inputMode="decimal" value={m} onChange={(e) => setL(l.map((y, z) => (z === k ? e.target.value : y)))} /></label>)}</div>}
        {n > 1 && <p className={'fab-nota t-' + (fecha ? 'ok' : 'er')} role="status">{ruim ? 'Escreva os metros de cada peça.' : fecha ? `Somam ${S.dec(total)} m, igual ao pedido.` : `${falta > 0 ? `Faltam ${S.dec(falta)}` : `Passam ${S.dec(-falta)}`} m para fechar com o pedido.`}</p>}
        {S.pareceRolo(total, n) && <p className="fab-nota t-av">Pode ser venda de rolo. Confirme com quem vendeu.</p>}
        {o.linha_obs && <p className="fab-medio">Observação do item no Omie: {o.linha_obs}</p>}
        <div className="fab-linha"><button className="fab-b p g" disabled={!fecha} aria-disabled={!!gravando}>{gravando === 'liberar' ? 'Gravando…' : onFechar ? 'Guardar a divisão' : n > 1 ? `Liberar ${n} peças` : 'Liberar para a oficina'}</button>{onFechar && <button type="button" className="fab-b l" onClick={onFechar}>Deixar como está</button>}</div>
      </form>);
  }
  /* As outras peças da mesma linha do pedido, para ir de uma à outra. */
  function DaMesmaLinha({ o, abrir, mudar }) {
    const l = o.pecas;
    if (l.length < 2 && !mudar) return null;
    return (
      <section className="fab-cartao pad fab-nprint"><h2>{l.length > 1 ? `Linha cortada em ${l.length} peças` : 'Uma peça só'}</h2>
        {l.length > 1 && <ul className="fab-irmas">{l.map((p, i) => <li key={p.id}>Peça {i + 1}: {p.id === o.id ? <b>{S.dec(p.quantidade)} m, esta ordem</b> : <a href={window.VpRouter.buildPath('fabricacao', p.id)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); abrir(p.id); }}>{S.dec(p.quantidade)} m</a>}</li>)}</ul>}
        {mudar && <button className="fab-b l" onClick={mudar}>{l.length > 1 ? 'Mudar a divisão' : 'São várias peças'}</button>}
      </section>);
  }

  function Conferencia({ o, pode, gravando, gravar, abertos }) {
    const [perda, setPerda] = React.useState(''), [causa, setCausa] = React.useState(''), [acao, setAcao] = React.useState(''), [msg, setMsg] = React.useState('');
    const eu = (window.__VP_USER || {}).email || '', montou = o.passos.some((p) => p.feita && String(p.por || '').toLowerCase() === eu.toLowerCase());
    const enviar = (ev) => {
      ev.preventDefault();
      const n = perda.trim() ? P.lerNumero(perda) : 0;
      if (n === null) return setMsg('Escreva a perda em número.');
      if (n > 0 && !causa.trim()) return setMsg('Diga a causa da perda.');
      setMsg('');
      gravar('conferir', () => St.conferir(o.id, { perdida: n, causa: causa.trim(), acao: acao.trim() }), { ok: (r) => window.toast && window.toast(r.pedido_concluido ? `Ordem concluída. Era a última. ${S.aoFiscal(o)}` : 'Ordem concluída.', 'success') });
    };
    return (
      <section className="fab-cartao pad fab-conf fab-nprint" aria-label="Conferência final">
        <h2>Tudo montado. Falta a conferência final.</h2>
        <ul><li className="certo"><Ico n="ok" />Todas as etapas{o.tipo === 'quadro' && o.passos.some((p) => p.grupo === 'fiacao') ? ' e a fiação' : ''} foram feitas</li>
          {abertos.map((x) => <li key={x.id}><Ico n="alerta" />Aviso ainda aberto: {S.textoDoProblema(x)}</li>)}</ul>
        {!pode.conferir ? <p className="fab-medio">Seu usuário não faz a conferência final. Chame quem confere.</p> : (
          <form onSubmit={enviar} noValidate>
            <details><summary>Houve perda de material?</summary><div className="fab-linha">
              <label>Quantidade perdida<input className="fab-f curto" inputMode="decimal" value={perda} onChange={(e) => setPerda(e.target.value)} /></label>
              <label className="cresce">Causa<input className="fab-f" value={causa} maxLength={300} onChange={(e) => setCausa(e.target.value)} /></label>
              <label className="cresce">O que fazer para não repetir (opcional)<input className="fab-f" value={acao} maxLength={300} onChange={(e) => setAcao(e.target.value)} /></label></div></details>
            <p>Quem confere: <b>{eu}</b>. É o nome do login e não dá para trocar aqui.{montou && ' Você também marcou etapas desta ordem; isso fica registrado.'}</p>
            {msg && <p className="fab-nota t-er" role="alert">{msg}</p>}
            {o.mae && o.mae.status !== 'concluida' && o.irmas_abertas === 0 && <p className="fab-nota">É a última ordem do pedido. {S.aoFiscal(o)}</p>}
            <button className="fab-b p g" aria-disabled={!!gravando}><Ico n="ok" />{gravando === 'conferir' ? 'Gravando…' : 'Conferi e concluo a ordem'}</button>
          </form>)}
      </section>);
  }

  function Envio({ o, pode, gravando, gravar, carregar }) {
    const nomes = { expedicao: 'Expedição', quadro: 'Quadro de Comando' }, foi = (d) => o.enviados.find((e) => e.destino === d);
    const enviar = (d) => { if (window.confirm(`Enviar ${o.item_codigo} para ${nomes[d]}?`)) gravar('env' + d, () => St.enviar(o, d), { ok: () => { window.toast && window.toast(`Enviado para ${nomes[d]}.`, 'success'); carregar(); } }); };
    return <section className="fab-agora fab-nprint" aria-label="Depois do corte"><div><strong>Para onde vai o item cortado?</strong>{o.enviados.map((e) => <span className="fab-fraco bl" key={e.destino}>{nomes[e.destino] || e.destino}: enviado por {S.pessoa(e.por)}, {quando(e.em)}</span>)}{!pode.enviar && <span className="fab-fraco bl">Seu usuário não envia itens da separação.</span>}</div>
      {o.status === 'concluida' && ['expedicao', 'quadro'].filter((d) => !foi(d)).map((d) => <button key={d} className="fab-b" disabled={!pode.enviar} aria-disabled={!!gravando} onClick={() => enviar(d)}>{gravando === 'env' + d ? 'Gravando…' : `Enviar para ${nomes[d]}`}</button>)}</section>;
  }

  function Materiais({ o }) {
    const [so, setSo] = React.useState(false);
    const l = o.materiais, semEstoque = (m) => m.estoque != null && Number(m.estoque) < Number(m.necessario), faltam = l.filter(semEstoque);
    const mostrar = so ? faltam : l;
    return (
      <section className="fab-cartao">
        <div className="fab-tit"><h2>Materiais</h2><Selo>{l.length}</Selo>
          {faltam.length > 0 && !S.encerrada(o) && <button className="fab-b l fab-nprint" aria-pressed={so} onClick={() => setSo(!so)}>{so ? 'Ver todos' : `Ver ${faltam.length} com estoque menor`}</button>}
          {o.tipo === 'quadro' && o.pedido_codigo != null && <a className="fab-b l fab-nprint" href={window.VpRouter.buildPath('quadros-separacao-fab', o.pedido_codigo)}>Abrir a separação</a>}</div>
        {!l.length && <p className="fab-medio pad">Esta ordem não tem lista de materiais.</p>}
        {l.length > 0 && <table className="fab-mat"><thead><tr><th>Material</th><th>Precisa</th><th>Estoque no Omie</th></tr></thead><tbody>
          {mostrar.map((m) => <tr key={m.codigo}><td><b>{m.descricao || m.codigo}</b><span className="fab-fraco bl">{m.codigo}</span></td><td className="fab-n" data-l="Precisa de">{num(m.necessario)} {m.unidade || ''}</td><td className="fab-n" data-l="Estoque">{m.estoque == null ? <span className="fab-fraco">sem saldo</span> : !S.encerrada(o) && semEstoque(m) ? <Selo tom="er">{num(m.estoque)}</Selo> : num(m.estoque)}</td></tr>)}</tbody></table>}
      </section>);
  }

  function Dados({ o, hoje, feriados }) {
    const z = S.prazo(o, hoje, feriados);
    const L = ({ t, children }) => <div><dt>{t}</dt><dd>{children}</dd></div>;
    return (
      <section className="fab-cartao pad fab-dados"><dl className="fab-info">
        <L t="Entrega"><span className={'fab-prz' + (z.tom ? ' t-' + z.tom : '')}>{z.data ? dia(z.data) : 'Sem prazo'}{z.data && z.texto && <span>, {z.texto}</span>}</span></L>
        <L t={o.origem === 'ordem_servico' ? 'Ordem de serviço no Omie' : 'Pedido no Omie'}>{o.pedido ? `${o.pedido}${o.pedido_em ? `, de ${dia(o.pedido_em)}` : ''}${o.faturado ? ', nota emitida' : ''}` : 'Sem número do Omie'}{o.pedido_antes ? <span className="fab-fraco bl">Era {o.pedido_antes} quando a ordem nasceu</span> : null}</L>
        <L t="Cliente">{o.cliente || 'Não informado'}{o.vendedor ? <span className="fab-fraco bl">Vendedor: {o.vendedor}</span> : null}</L>
        <L t="Produto">{S.oQue(o)}{o.codigo ? <span className="fab-fraco bl">{o.codigo}</span> : null}</L>
        <L t="Quantidade">{S.medida(o).texto}</L>
        {o.maquina && (o.maquina.kw || o.maquina.v) && <L t="Máquina">{[o.maquina.kw && `${num(o.maquina.kw)} kW`, o.maquina.v && `${num(o.maquina.v)} V`].filter(Boolean).join(', ')}</L>}
        <L t="Referência interna do hub"><span className="fab-fraco">{o.numero}</span></L>
        {o.omie_op_numero && <L t="Ordem no Omie">{o.omie_op_numero}</L>}
        {o.numero_cotacao && <L t="Cotação">{o.numero_cotacao}</L>}
        {o.itens_pedido && o.itens_pedido.length > 0 && <L t="Itens do pedido">{o.itens_pedido.join(', ')}</L>}
        {Number(o.qtd_perdida) > 0 && <L t="Perda">{num(o.qtd_perdida)}. {o.causa_perda}{o.acao_corretiva ? <span className="fab-fraco bl">Para não repetir: {o.acao_corretiva}</span> : null}</L>}
        {o.observacao && <L t="Observação"><span className="fab-obs">{o.observacao}</span></L>}
      </dl></section>);
  }

  function Historico({ o }) {
    const det = (h) => { const d = h.detalhe || {}; return [d.texto, d.codigo, d.motivo, d.causa, d.obs].filter(Boolean).join(', '); };
    return (
      <section className="fab-cartao pad fab-nprint"><h2>Quem fez o quê</h2>
        {!o.historico.length && <p className="fab-medio">O histórico começa com a tela nova. O que foi marcado antes aparece nas etapas.</p>}
        <ul className="fab-hist">{o.historico.slice(0, 30).map((h, i) => <li key={i}><time>{quando(h.em)}</time><span><b>{S.pessoa(h.por)}</b>{h.origem === 'oficina' ? ' (oficina)' : ''}: {h.acao}{det(h) ? `. ${det(h)}` : ''}</span></li>)}</ul>
      </section>);
  }

  function Motivo({ aberto, abrir, fechar, rotulo, pergunta, aviso, chave, gravando, enviar }) {
    const [m, setM] = React.useState('');
    if (!aberto) return <button className="fab-b l fab-nprint" onClick={abrir}>{rotulo}</button>;
    return (
      <form className="fab-cartao pad fab-form fab-nprint" onSubmit={(e) => { e.preventDefault(); if (m.trim()) enviar(m.trim()); }}>
        <h2>{rotulo}</h2><p className="fab-medio">{aviso}</p>
        <label>{pergunta}<input className="fab-f" value={m} onChange={(e) => setM(e.target.value)} maxLength={300} autoFocus /></label>
        <div className="fab-linha"><button className="fab-b" disabled={!m.trim()} aria-disabled={!!gravando}>{gravando === chave ? 'Gravando…' : rotulo}</button><button type="button" className="fab-b l" onClick={fechar}>Voltar</button></div>
      </form>);
  }

  /* Endereços das três telas antigas: trocam para a tela nova já no filtro certo, sem deixar um passo morto no Voltar.
     Espera um instante porque o App escreve a rota na URL depois dos efeitos da tela, e isso apagaria o ?tipo=. */
  window.FabricacaoAntiga = function FabricacaoAntiga({ tipo, setRoute }) {
    React.useEffect(() => {
      const t = setTimeout(() => { window.history.replaceState({}, '', window.VpRouter.buildPath('fabricacao') + '?tipo=' + tipo); setRoute('fabricacao'); }, 0);
      return () => clearTimeout(t);
    }, []);
    return null;
  };
  window.FabricacaoPage = function FabricacaoPage() {
    const [id, setId] = window.useRotaId('fabricacao');
    const abrir = (x) => { filtrosAoSair = window.location.search; setId(x); const m = document.querySelector('.main'); if (m) m.scrollTop = 0; };
    const voltar = () => {
      window.VpRouter.navigate('fabricacao', null);
      if (filtrosAoSair) window.history.replaceState(window.history.state, '', window.location.pathname + filtrosAoSair);
      setId(null);
    };
    return <div className="page fab">{id ? <Ordem key={id} id={id} voltar={voltar} abrir={abrir} /> : <Lista abrir={abrir} />}</div>;
  };
}());
