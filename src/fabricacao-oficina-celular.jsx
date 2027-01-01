/* ============================================================
   fabricacao-oficina-celular.jsx — tela da oficina (31/12/2026), sem login. Atende os dois endereços já entregues, com os mesmos links:
   /fabricacao-quadro/<token> e /fabricacao-oficina/<token>. O link é a credencial; tudo passa por public_oficina_*.
   Marca etapa, avisa e resolve problema, guarda a sobra do corte. A conferência final é só no hub, com login.
   ============================================================ */
(function () {
  'use strict';
  const S = window.FabSituacao, St = window.FabricacaoStore, P = window.FabPecas;
  const { Ico, Barra, dia, quando } = P;
  const token = (() => { const m = window.location.pathname.match(/\/fabricacao-(?:quadro|oficina)\/([^/?#]+)/); try { return m ? decodeURIComponent(m[1]) : null; } catch (e) { return null; } })();
  const lerNome = () => { try { return localStorage.getItem('fo_nome') || ''; } catch (e) { return ''; } };
  const Caixa = ({ children }) => <div className="fab fab-of">{children}</div>;

  function Nome({ inicial, onPronto }) {
    const [n, setN] = React.useState(inicial), [msg, setMsg] = React.useState('');
    const ok = (e) => {
      e.preventDefault(); const v = n.trim();
      if (v.length < 2) return setMsg('Escreva seu nome.');
      if (v.includes('@')) return setMsg('Escreva o nome, sem e-mail.');
      try { localStorage.setItem('fo_nome', v); } catch (x) { /* sem armazenamento: vale até fechar */ }
      onPronto(v);
    };
    return <form className="fab-cartao pad fab-form g" onSubmit={ok}><h2>Quem está trabalhando?</h2><p className="fab-medio">Seu nome fica em cada etapa que você marcar.</p>
      <input className="fab-f" aria-label="Seu nome" autoComplete="name" maxLength={60} value={n} onChange={(e) => setN(e.target.value)} />{msg && <p className="fab-nota t-er" role="alert">{msg}</p>}<button className="fab-b p enorme">Começar</button></form>;
  }

  function App() {
    const { dados: o, erro: erroCarga, carregar, aplicar } = P.useCarga(() => (token ? St.oficinaObter(token) : Promise.resolve(null)), token);
    const { gravando, erro, limparErro, gravar } = P.useGravar(aplicar, carregar);
    const [nome, setNome] = React.useState(lerNome), [trocar, setTrocar] = React.useState(false), [form, setForm] = React.useState(false), [aviso, setAviso] = React.useState('');
    React.useEffect(() => { if (!aviso) return undefined; const t = setTimeout(() => setAviso(''), 6000); return () => clearTimeout(t); }, [aviso]);

    if (o === undefined) return <Caixa>{erroCarga ? <div className="fab-aviso t-er" role="alert"><Ico n="alerta" /><div><b>Sem resposta</b>Veja a internet do celular.</div><button className="fab-b" onClick={carregar}>Tentar de novo</button></div> : <p className="fab-medio" role="status">Carregando…</p>}</Caixa>;
    if (o === null) return <Caixa><div className="fab-aviso t-av" role="alert"><Ico n="alerta" /><div><b>Este link não vale mais</b>Peça outro a quem cuida da fabricação.</div></div></Caixa>;

    const s = S.situacao(o), g = S.progresso(o), prox = S.proximoPasso(o), todos = S.passos(o), feitos = todos.filter((p) => p.feita).length, par = S.queParam(o), leves = S.abertos(o).filter((x) => !x.para), fim = S.encerrada(o), med = S.medida(o);
    const semNome = !nome || trocar, trabalha = ['pronta', 'fazendo'].includes(s);
    const marcar = (p, feita) => gravar('p' + p.id, () => St.oficinaMarcar(token, p.id, feita, nome), { ok: (r) => setAviso(r.ja_por && r.ja_por !== nome ? `Já estava marcada por ${r.ja_por}.` : feita ? `${p.texto}: marcada.` : `${p.texto}: desmarcada.`) });
    const resolver = (x) => gravar('r' + x.id, () => St.oficinaResolver(token, nome, x.id), { ok: () => setAviso('Resolvido.') });
    const pode = (p) => p.por === nome && (o.desfaz || []).some((d) => d.passo === p.id && d.por === nome);
    return (
      <Caixa>
        <header><p>{o.cliente || 'Sem cliente'}{o.pedido ? '' : `, ${o.numero}`}</p><h1>{S.titulo(o)}</h1><p className="medida">{S.qual(o)}, {med.texto}</p><p>{S.oQue(o)}</p>
          <Barra pct={Math.round(100 * feitos / Math.max(1, todos.length))} tom={s === 'parada' ? 'par' : feitos === todos.length ? 'cheia' : ''} /><p>{feitos} de {todos.length} etapas{o.prazo ? `. Entrega ${dia(o.prazo)}` : ''}</p></header>
        {erroCarga && <div className="fab-aviso t-er" role="alert"><Ico n="alerta" /><div><b>Sem resposta</b>Pode estar desatualizado. O que já estava marcado continua salvo.</div><button className="fab-b" onClick={carregar}>Tentar de novo</button></div>}
        <P.Erro erro={erro} onFechar={limparErro} />
        <div aria-live="polite">{aviso && <div className="fab-aviso t-ok"><Ico n="ok" /><div>{aviso}</div></div>}</div>

        {!fim && med.aviso && <div className="fab-aviso t-av"><Ico n="alerta" /><div><b>Confira a medida</b>{med.aviso}</div></div>}
        {s === 'cancelada' && <div className="fab-aviso t-av"><Ico n="nao" /><div><b>Ordem cancelada</b>Não continue.</div></div>}
        {['concluida', 'a_enviar'].includes(s) && <div className="fab-aviso t-ok"><Ico n="ok" /><div><b>Ordem concluída</b></div></div>}
        {s === 'engenharia' && <div className="fab-aviso t-er"><Ico n="pausa" /><div><b>Com a Engenharia</b>Espere a correção.</div></div>}
        {s === 'a_conferir' && <div className="fab-aviso t-av"><Ico n="alerta" /><div><b>Ainda não comece</b>A ordem espera a liberação.</div></div>}
        {s === 'falta_conferencia' && <div className="fab-aviso t-ok"><Ico n="ok" /><div><b>Tudo feito</b>Chame quem faz a conferência final. Ela é feita no hub, com login.</div></div>}

        {!fim && semNome && <Nome inicial={nome} onPronto={(v) => { setNome(v); setTrocar(false); }} />}
        {!fim && !semNome && <p className="quem"><span>Marcando como <b>{nome}</b></span><button className="fab-b l" onClick={() => setTrocar(true)}>Trocar</button></p>}

        {!semNome && s === 'parada' && par.map((x) => <section className="fab-cartao vezc" key={x.id}><div className="fab-aviso t-er"><Ico n="pausa" /><div><b>Parada: {S.textoDoProblema(x)}</b>{quando(x.aberto_em)}{x.aberto_por ? `, por ${x.aberto_por}` : ''}</div></div><button className="fab-b p enorme" aria-disabled={!!gravando} onClick={() => resolver(x)}>{gravando === 'r' + x.id ? 'Gravando…' : x.codigo ? 'Chegou, continuar' : 'Resolvido, continuar'}</button></section>)}
        {!semNome && trabalha && prox && <section className="fab-cartao vezc"><span className="fab-fraco">{prox.grupo === 'etapa' ? `Etapa ${g.feitas + 1} de ${g.total}` : `Fiação, ${g.fiacaoFeitas + 1} de ${g.fiacaoTotal}`}</span><h2>{prox.texto}</h2>{prox.descricao && <p className="fab-medio">{prox.descricao}</p>}<button className="fab-b p enorme" aria-disabled={!!gravando} onClick={() => marcar(prox, true)}>{gravando === 'p' + prox.id ? 'Gravando…' : 'Terminei'}</button></section>}

        {!semNome && !fim && s !== 'engenharia' && s !== 'a_conferir' && (form
          ? <section className="fab-cartao pad"><h2>O que falta ou deu problema?</h2><P.FormProblema materiais={o.materiais} grande gravando={gravando} onFechar={() => setForm(false)} onEnviar={(d) => gravar('avisar', () => St.oficinaAvisar(token, nome, d), { ok: () => { setForm(false); setAviso(d.para ? 'Avisado. A ordem ficou parada.' : 'Avisado. Pode continuar.'); } })} /></section>
          : <p><button className="fab-b larga" onClick={() => setForm(true)}><Ico n="alerta" />Falta peça ou tem problema</button></p>)}

        {leves.length > 0 && <section className="fab-cartao pad"><h2>Avisos abertos</h2>{leves.map((x) => <div className="fab-prob" key={x.id}><span className="fab-selo t-av">Não parou</span><span>{S.textoDoProblema(x)}</span>{!fim && !semNome && <button className="fab-b l" aria-disabled={!!gravando} onClick={() => resolver(x)}>{gravando === 'r' + x.id ? 'Gravando…' : 'Resolvido'}</button>}</div>)}</section>}

        <section className="fab-cartao" style={{ marginTop: 14 }}><div className="fab-tit"><h2>Todas as etapas</h2></div><ol>{todos.map((p, i) => (
          <li key={p.id} className={'fab-et' + (p.feita ? ' t-ok' : prox && prox.id === p.id && trabalha ? ' vez' : '')}><span className="bola">{p.feita ? <Ico n="ok" /> : i + 1}</span>
            <div><p className="d">{p.texto}</p>{p.feita && <p className="fab-fraco">{p.por}, {quando(p.em)}</p>}</div>
            <span>{semNome || fim ? null : p.feita ? (pode(p) && <button className="fab-b l" aria-disabled={!!gravando} onClick={() => marcar(p, false)} aria-label={`Desfazer: ${p.texto}`}>Desfazer</button>) : trabalha && prox && prox.id !== p.id && <button className="fab-b" aria-disabled={!!gravando} onClick={() => marcar(p, true)} aria-label={`Terminei: ${p.texto}`}>{gravando === 'p' + p.id ? '…' : 'Terminei'}</button>}</span></li>))}</ol></section>
        {o.tipo === 'corte' && !semNome && s !== 'cancelada' && <div style={{ marginTop: 14 }}><P.Sobra sobra={o.sobra} gravando={gravando} onSalvar={(q, obs) => gravar('sobra', async () => { await St.oficinaSobra(token, q, obs); return { ordem: await St.oficinaObter(token) }; }, { ok: () => setAviso('Sobra guardada.') })} /></div>}
      </Caixa>);
  }
  ReactDOM.createRoot(document.getElementById('fab-root')).render(<App />);
}());
