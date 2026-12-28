/* Aba "Contrato padrão" (Venda e Instalador): o Jurídico muda o texto que vale para os contratos novos.
   Regras em contrato-padrao-calc.js; o formulário do item é o mesmo das cláusulas por contrato. */
const { useState: _cpUS, useEffect: _cpUE, useMemo: _cpUM } = React;

const CP_TIPO = { alterada: 'Alterado', incluida: 'Incluído', suprimida: 'Suprimido', titulo: 'Cláusula renomeada', clausula: 'Cláusula nova' };
const cpId = () => window.crypto?.randomUUID?.() || 'pd-' + Date.now() + '-' + Math.round(Math.random() * 1e6);
const cpQuem = () => { const u = window.__VP_USER || {}; return u.email || u.nome || ''; };
const cpData = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '');

/* Título de cláusula ou cláusula nova. */
function CPClausulaForm({ form, onChange, onSalvar, onCancelar }) {
  const erro = window.ContratoPadraoCalc.validar({ ...form, itens: cpLinhas(form.itensTexto) });
  const nova = form.tipo === 'clausula';
  return (
    <div className="ci-cl-form">
      <div className="ci-field">
        <label htmlFor="cp-titulo">{nova ? 'Título da nova cláusula' : 'Novo título'}</label>
        <input id="cp-titulo" className="ci-input" value={nova ? form.titulo : form.texto} onChange={(e) => onChange({ ...form, [nova ? 'titulo' : 'texto']: e.target.value })} />
      </div>
      {nova && (
        <div className="ci-field">
          <label htmlFor="cp-itens">Itens (um por linha; a numeração é automática)</label>
          <textarea id="cp-itens" className="ci-input" rows={6} value={form.itensTexto} onChange={(e) => onChange({ ...form, itensTexto: e.target.value })} />
        </div>
      )}
      <div className="ci-field">
        <label htmlFor="cp-motivo">Motivo (obrigatório, mínimo {window.CIClausulasCalc.MOTIVO_MIN} letras)</label>
        <input id="cp-motivo" className="ci-input" value={form.motivo} onChange={(e) => onChange({ ...form, motivo: e.target.value })} />
      </div>
      <div className="ci-cl-acoes">
        <button type="button" className="ci-btn ci-btn--primary" onClick={onSalvar} disabled={!!erro} title={erro}>{nova ? 'Criar a cláusula' : 'Renomear'}</button>
        <button type="button" className="ci-btn ci-btn--ghost" onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
  );
}
function cpLinhas(t) { return String(t || '').split('\n').map((x) => x.trim()).filter(Boolean); }

function ContratoPadraoEditor({ documento }) {
  const Calc = window.ContratoPadraoCalc;
  const Store = window.ContratoPadraoStore;
  const [variacao, setVariacao] = _cpUS(() => Calc.variacaoInicial(documento));
  const [versoes, setVersoes] = _cpUS(null);
  const [lista, setLista] = _cpUS([]);
  const [mudou, setMudou] = _cpUS(false);
  const [form, setForm] = _cpUS(null);
  const [erro, setErro] = _cpUS('');
  const [publicando, setPublicando] = _cpUS(false);

  const carregar = async () => {
    setErro('');
    try {
      const h = await Store.historico(documento);
      setVersoes(h); setLista((h[0] && h[0].alteracoes) || []); setMudou(false); setForm(null);
    } catch (e) { setErro(e.message || String(e)); }
  };
  _cpUE(() => { carregar(); }, [documento]);

  const clausulas = _cpUM(() => Calc.itensDaVariacao(documento, variacao), [documento, variacao]);
  const alterar = (nova) => { setLista(nova); setMudou(true); setForm(null); };
  const desfazer = (id) => alterar(lista.filter((a) => a.id !== id));

  const abrirItem = (c, item, tipo, existente) => setForm({
    id: existente ? existente.id : cpId(), alvo: item.ref, clausula: c.id, ref: item.ref, tipo, textoPadrao: item.textoPadrao, ...Calc.chaveDe(item),
    texto: existente && existente.tipo !== 'suprimida' ? existente.texto : (tipo === 'alterada' ? item.texto : ''),
    lista: tipo === 'alterada' && item.lista ? (existente && existente.lista ? existente.lista : item.lista).join('\n') : null,
    motivo: existente ? existente.motivo : '',
  });
  const abrirClausula = (c, tipo, existente) => setForm({
    id: existente ? existente.id : cpId(), alvo: tipo + ':' + c.id, clausula: c.id, tipo,
    texto: existente ? existente.texto || '' : (tipo === 'titulo' ? c.titulo || '' : ''),
    titulo: existente ? existente.titulo || '' : '', itensTexto: existente ? (existente.itens || []).join('\n') : '',
    motivo: existente ? existente.motivo : '',
  });
  const salvar = (item) => {
    const { alvo, itensTexto, ...dados } = form;
    const nova = { ...dados, motivo: form.motivo.trim(), por: cpQuem(), em: new Date().toISOString() };
    if (nova.tipo === 'suprimida') nova.texto = '';
    else if (nova.texto != null) nova.texto = nova.texto.trim();
    if (typeof nova.lista === 'string') nova.lista = cpLinhas(nova.lista);
    if (nova.tipo === 'clausula') { nova.titulo = nova.titulo.trim(); nova.itens = cpLinhas(itensTexto); }
    alterar(Calc.gravar(lista, nova, item));
  };

  const publicar = async () => {
    setPublicando(true); setErro('');
    try {
      const orfas = Calc.semCorrespondencia(documento, lista);
      const aviso = orfas.length ? '\n\nATENÇÃO: ' + orfas.length + ' alteração(ões) não se encaixam mais no texto do sistema e não terão efeito.' : '';
      if (!window.confirm('Publicar o contrato padrão? Vale para os contratos criados a partir de agora; os que já existem não mudam.' + aviso)) return;
      await Store.publicar(documento, lista, (versoes[0] && versoes[0].id) || 0);
      window.toast?.('Contrato padrão publicado.', 'success');
      await carregar();
    } catch (e) { setErro(e.message || String(e)); } finally { setPublicando(false); }
  };

  if (!versoes) return <div className="ci-pd">{erro ? <div className="ci-cond-alert" role="alert">{erro}</div> : <p>Carregando o contrato padrão…</p>}</div>;

  const acoesNovas = (c) => lista.filter((a) => a.clausula === c.id && a.tipo === 'clausula');
  return (
    <div className="ci-pd ci-cl-modal" aria-label="Contrato padrão">
      <p>Vale para os documentos criados <b>depois de publicar</b>. Os que já existem não mudam. O texto aparece como o documento o mostra em cada variação.</p>
      {documento === 'rescisao' && <p className="ci-cl-quem">Os trechos entre chaves, como {'{data}'}, recebem os dados de cada caso. O cabeçalho (partes e referência) e a assinatura são fixos.</p>}
      {erro && <div className="ci-cond-alert" role="alert">{erro}</div>}
      <div className="ci-pd-variacoes">
        {Calc.VARIACOES[documento].map((v) => (
          <label key={v.id}>{v.label}
            <select className="ci-input" value={variacao[v.id]} onChange={(e) => { setForm(null); setVariacao({ ...variacao, [v.id]: e.target.value }); }}>
              {v.opcoes.map(([o, rotulo]) => <option key={o} value={o}>{rotulo}</option>)}
            </select>
          </label>
        ))}
        <button type="button" className="ci-btn ci-btn--primary" onClick={publicar} disabled={!mudou || publicando}>{publicando ? 'Publicando…' : 'Publicar contrato padrão'}</button>
      </div>

      <details className="ci-pd-bloco" open={lista.length > 0}>
        <summary>{lista.length} alteração(ões) sobre o texto do sistema{mudou ? ' — ainda não publicadas' : ''}</summary>
        {lista.map((a) => (
          <p className="ci-cl-quem" key={a.id}>{CP_TIPO[a.tipo]}: {a.titulo || a.texto || a.textoPadrao} — {a.por}: {a.motivo}{' '}
            <button type="button" className="ci-btn ci-btn--ghost" onClick={() => desfazer(a.id)}>Retirar</button></p>
        ))}
      </details>
      <details className="ci-pd-bloco">
        <summary>Publicações anteriores ({versoes.length})</summary>
        {versoes.map((v, i) => (
          <p className="ci-cl-quem" key={v.id}>{cpData(v.publicado_em)} — {v.publicado_por} — {(v.alteracoes || []).length} alteração(ões){i === 0 ? ' (vigente)' : ''}{' '}
            {i > 0 && <button type="button" className="ci-btn ci-btn--ghost" onClick={() => alterar(v.alteracoes || [])}>Trazer de volta</button>}</p>
        ))}
      </details>

      {clausulas.map((c) => {
        const titulo = lista.find((a) => a.clausula === c.id && a.tipo === 'titulo');
        const nome = c.rotulo || 'CLÁUSULA ' + c.ord + ' – ' + c.titulo;
        return (
          <section key={c.id} data-clausula={c.id}>
            <h3 className="ci-cl-titulo">{nome}{titulo ? ' → ' + titulo.texto : ''}</h3>
            <div className="ci-cl-acoes">
              {c.id !== 'preambulo' && <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrirClausula(c, 'titulo', titulo)}>Renomear cláusula</button>}
              <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrirClausula(c, 'clausula')}>Nova cláusula depois</button>
            </div>
            {form && (form.alvo === 'titulo:' + c.id || form.alvo === 'clausula:' + c.id) && <CPClausulaForm form={form} onChange={setForm} onSalvar={() => salvar()} onCancelar={() => setForm(null)} />}
            {c.itens.map((it) => {
              const doItem = lista.filter((a) => Calc.vale(a, c.id, it));
              const troca = doItem.find((a) => a.tipo !== 'incluida');
              return (
                <div className="ci-cl-item" key={it.ref} data-ref={it.ref}>
                  <p className={troca ? 'ci-doc-alterado' : ''}><b>{it.n}</b> {troca ? (troca.tipo === 'suprimida' ? window.CIClausulasCalc.SUPRIMIDO : troca.texto) : it.texto}</p>
                  {it.lista && !(troca && troca.tipo === 'suprimida') && <ul>{(troca && troca.lista ? troca.lista : it.lista).map((li, i) => <li key={i}>{li}</li>)}</ul>}
                  {it.dinamico && <p className="ci-cl-quem">Este item leva dados do contrato: aqui dá para suprimir ou incluir depois; reescrever, só no contrato específico.</p>}
                  <div className="ci-cl-acoes">
                    {!it.dinamico && <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrirItem(c, it, 'alterada', troca)}>Alterar</button>}
                    <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrirItem(c, it, 'incluida')}>Incluir depois</button>
                    {(!troca || troca.tipo !== 'suprimida') && <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrirItem(c, it, 'suprimida', troca)}>Suprimir</button>}
                    {troca && <button type="button" className="ci-btn ci-btn--ghost" onClick={() => desfazer(troca.id)}>Desfazer</button>}
                  </div>
                  {doItem.filter((a) => a.tipo === 'incluida').map((a) => (
                    <div className="ci-cl-incluido" key={a.id}>
                      <p className="ci-doc-alterado">{a.texto}</p>
                      <div className="ci-cl-acoes">
                        <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrirItem(c, it, 'incluida', a)}>Editar</button>
                        <button type="button" className="ci-btn ci-btn--ghost" onClick={() => desfazer(a.id)}>Desfazer</button>
                      </div>
                    </div>
                  ))}
                  {form && form.alvo === it.ref && <CIClausulaForm form={form} onChange={setForm} onSalvar={() => salvar(it)} onCancelar={() => setForm(null)} />}
                </div>
              );
            })}
            {acoesNovas(c).map((a) => (
              <div className="ci-cl-incluido" key={a.id}>
                <h3 className="ci-cl-titulo ci-doc-alterado">Nova cláusula: {a.titulo}</h3>
                {a.itens.map((t, i) => <p className="ci-doc-alterado" key={i}>{t}</p>)}
                <div className="ci-cl-acoes">
                  <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrirClausula(c, 'clausula', a)}>Editar</button>
                  <button type="button" className="ci-btn ci-btn--ghost" onClick={() => desfazer(a.id)}>Desfazer</button>
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

/* Alçada juridico.editar_padrao (o banco confere de novo na publicação). null = ainda conferindo. */
function useContratoPadraoAlcada() {
  const [pode, setPode] = _cpUS(null);
  _cpUE(() => {
    let vivo = true;
    (async () => {
      try { const ok = await window.PropostaStore.temCapacidade('juridico', 'editar_padrao'); if (vivo) setPode(!!ok); }
      catch (_) { if (vivo) setPode(false); }
    })();
    return () => { vivo = false; };
  }, []);
  return pode;
}

/* O contrato NOVO copia o padrão vigente para o estado do assistente (a pré-visualização já mostra).
   `ativo` = falso em contrato que já existe: esse mantém o texto com que nasceu. */
function useContratoPadraoNovo(documento, estado, ativo, aplicar) {
  _cpUE(() => {
    if (!ativo || estado.padrao !== undefined || !window.ContratoPadraoStore) return undefined;
    let vivo = true;
    window.ContratoPadraoStore.copiaParaContratoNovo(documento)
      .then((copia) => { if (vivo) aplicar(copia); })
      .catch((e) => { if (vivo) window.toast?.(e.message || String(e), 'error'); });
    return () => { vivo = false; };
  }, [ativo, estado.padrao]);
}

/* Instalador: três documentos, cada um com o seu padrão publicado. */
const CP_DOCS_INSTALADOR = [['instalador', 'Contrato'], ['distrato', 'Distrato'], ['rescisao', 'Notificação de rescisão']];
function ContratoPadraoInstalador() {
  const [documento, setDocumento] = _cpUS('instalador');
  return (
    <React.Fragment>
      <div className="ci-pd-docs" role="tablist">
        {CP_DOCS_INSTALADOR.map(([id, rotulo]) => (
          <button type="button" key={id} role="tab" aria-selected={documento === id} className={'ci-tab' + (documento === id ? ' on' : '')} onClick={() => setDocumento(id)}>{rotulo}</button>
        ))}
      </div>
      <ContratoPadraoEditor key={documento} documento={documento} />
    </React.Fragment>
  );
}

window.ContratoPadraoInstalador = ContratoPadraoInstalador;
window.ContratoPadraoEditor = ContratoPadraoEditor;
window.useContratoPadraoAlcada = useContratoPadraoAlcada;
window.useContratoPadraoNovo = useContratoPadraoNovo;
