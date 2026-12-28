/* Alteração de cláusulas por contrato — tela do Jurídico (vpsistema#85/#87). Regras em contrato-instalador-clausulas-calc.js. */
const { useState: _ciclUS, useEffect: _ciclUE, useMemo: _ciclUM } = React;

const CICL_TIPO = { alterada: 'Alterado', incluida: 'Incluído', suprimida: 'Suprimido' };

function CIClausulaForm({ form, onChange, onSalvar, onCancelar }) {
  const erro = window.CIClausulasCalc.validar(form);
  return (
    <div className="ci-cl-form">
      {form.tipo !== 'suprimida' && (
        <div className="ci-field">
          <label htmlFor="ci-cl-texto">{form.tipo === 'incluida' ? 'Texto do novo item' : 'Novo texto do item'}</label>
          <textarea id="ci-cl-texto" className="ci-input" rows={5} value={form.texto} onChange={(e) => onChange({ ...form, texto: e.target.value })} />
        </div>
      )}
      {form.lista != null && form.tipo === 'alterada' && (
        <div className="ci-field">
          <label htmlFor="ci-cl-lista">Alíneas (uma por linha)</label>
          <textarea id="ci-cl-lista" className="ci-input" rows={5} value={form.lista} onChange={(e) => onChange({ ...form, lista: e.target.value })} />
        </div>
      )}
      <div className="ci-field">
        <label htmlFor="ci-cl-motivo">Motivo (obrigatório, mínimo {window.CIClausulasCalc.MOTIVO_MIN} letras)</label>
        <input id="ci-cl-motivo" className="ci-input" value={form.motivo} onChange={(e) => onChange({ ...form, motivo: e.target.value })} />
      </div>
      <div className="ci-cl-acoes">
        <button type="button" className="ci-btn ci-btn--primary" onClick={onSalvar} disabled={!!erro} title={erro}>
          {form.tipo === 'suprimida' ? 'Suprimir o item' : form.tipo === 'incluida' ? 'Incluir o item' : 'Aplicar a alteração'}
        </button>
        <button type="button" className="ci-btn ci-btn--ghost" onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
  );
}

/* Serve aos dois contratos: recebe as cláusulas (do documento sem alterações), os avisos e a lista gravada. */
function CIClausulasEditor({ clausulas, avisos, alteracoes, onChange, onClose }) {
  const Calc = window.CIClausulasCalc;
  const set = (_, v) => onChange(v);
  const [form, setForm] = _ciclUS(null);

  const abrir = (item, tipo, existente) => setForm({
    id: existente ? existente.id : (window.crypto?.randomUUID?.() || 'cl-' + Date.now()),
    ref: item.ref, tipo, textoPadrao: item.textoPadrao,
    texto: existente && existente.tipo !== 'suprimida' ? existente.texto : (tipo === 'alterada' ? item.texto : ''),
    lista: tipo === 'alterada' && item.lista ? (existente && existente.lista ? existente.lista : item.lista).join('\n') : null,
    motivo: existente ? existente.motivo : '',
  });

  const salvar = () => {
    const u = window.__VP_USER || {};
    const nova = {
      id: form.id, ref: form.ref, tipo: form.tipo, textoPadrao: form.textoPadrao,
      texto: form.tipo === 'suprimida' ? '' : form.texto.trim(),
      lista: form.lista == null ? null : form.lista.split('\n').map((x) => x.trim()).filter(Boolean),
      motivo: form.motivo.trim(), por: u.email || u.nome || '', em: new Date().toISOString(),
    };
    set('clausulasAlteradas', Calc.gravar(alteracoes, nova));
    setForm(null);
  };
  const desfazer = (id) => { set('clausulasAlteradas', alteracoes.filter((a) => a.id !== id)); setForm(null); };
  const formDe = (ref) => form && form.ref === ref && (
    <CIClausulaForm form={form} onChange={setForm} onSalvar={salvar} onCancelar={() => setForm(null)} />
  );

  return (
    <div className="ci-modal-backdrop">
      <div className="ci-modal ci-cl-modal" role="dialog" aria-label="Cláusulas do contrato">
        <div className="ci-modal-head">
          <div><h2>Cláusulas deste contrato</h2><p>A mudança vale só neste contrato. O vermelho é só para conferência: quem assina e o PDF não veem destaque. Não altera valores nem parcelas.</p></div>
          <button type="button" className="ci-btn ci-btn--ghost" onClick={onClose}>Fechar</button>
        </div>
        <div className="ci-modal-body ci-cl-body">
          {avisos.length > 0 && (
            <div className="ci-cond-alert" role="alert">
              <span className="ci-cond-dot"></span>
              <span><b>O texto padrão mudou depois destas alterações.</b> Refaça ou descarte antes de gravar o contrato.
                {avisos.map((av) => (
                  <span className="ci-cl-aviso" key={av.id}>{CICL_TIPO[av.tipo]} no item {av.n || av.ref} <button type="button" className="ci-btn ci-btn--ghost" onClick={() => desfazer(av.id)}>Descartar</button></span>
                ))}
              </span>
            </div>
          )}
          {clausulas.map((c) => (
            <section key={c.id}>
              <h3 className="ci-cl-titulo">{c.rotulo || 'CLÁUSULA ' + c.ord + ' – ' + c.titulo}</h3>
              {c.itens.map((it) => {
                const doItem = alteracoes.filter((a) => a.ref === it.ref);
                const troca = doItem.find((a) => a.tipo !== 'incluida');
                const vale = troca && troca.textoPadrao === it.textoPadrao;
                return (
                  <div className="ci-cl-item" key={it.ref} data-ref={it.ref}>
                    <p className={vale ? 'ci-doc-alterado' : ''}>
                      <b>{it.n}</b> {vale ? (troca.tipo === 'suprimida' ? Calc.SUPRIMIDO : troca.texto) : it.texto}
                    </p>
                    {it.lista && !(vale && troca.tipo === 'suprimida') && <ul>{(vale && troca.lista ? troca.lista : it.lista).map((li, i) => <li key={i}>{li}</li>)}</ul>}
                    {troca && <p className="ci-cl-quem">{CICL_TIPO[troca.tipo]} por {troca.por} — {troca.motivo}</p>}
                    <div className="ci-cl-acoes">
                      <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrir(it, 'alterada', troca)}>Alterar</button>
                      <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrir(it, 'incluida')}>Incluir depois</button>
                      {(!troca || troca.tipo !== 'suprimida') && <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrir(it, 'suprimida', troca)}>Suprimir</button>}
                      {troca && <button type="button" className="ci-btn ci-btn--ghost" onClick={() => desfazer(troca.id)}>Desfazer</button>}
                    </div>
                    {doItem.filter((a) => a.tipo === 'incluida').map((a) => (
                      <div className="ci-cl-incluido" key={a.id}>
                        <p className="ci-doc-alterado">{a.texto}</p>
                        <p className="ci-cl-quem">{CICL_TIPO.incluida} por {a.por} — {a.motivo}</p>
                        <div className="ci-cl-acoes">
                          <button type="button" className="ci-btn ci-btn--ghost" onClick={() => abrir(it, 'incluida', a)}>Editar</button>
                          <button type="button" className="ci-btn ci-btn--ghost" onClick={() => desfazer(a.id)}>Desfazer</button>
                        </div>
                      </div>
                    ))}
                    {formDe(it.ref)}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Botão da barra da pré-visualização: quem tem a alçada abre o editor; os demais só veem a contagem. */
function ClausulasBotao({ modulo, n, abrirEditor }) {
  const [pode, setPode] = _ciclUS(false);
  const [aberto, setAberto] = _ciclUS(false);
  _ciclUE(() => {
    let vivo = true;
    (async () => {
      try { const ok = await window.PropostaStore.temCapacidade(modulo, 'alterar_clausula'); if (vivo) setPode(!!ok); }
      catch (_) { if (vivo) setPode(false); }
    })();
    return () => { vivo = false; };
  }, []);
  return (
    <React.Fragment>
      {n > 0 && <span className="ci-pv-cond ci-cl-selo">{n} {n === 1 ? 'alteração de cláusula' : 'alterações de cláusula'}</span>}
      {pode && <button type="button" className="ci-btn ci-btn--ghost ci-cl-abrir" onClick={() => setAberto(true)}>✎ Cláusulas</button>}
      {aberto && abrirEditor(() => setAberto(false))}
    </React.Fragment>
  );
}

function CIEditorInstalador({ s, set, onClose }) {
  const base = _ciclUM(() => window.CI.buildContract({ ...s, clausulasAlteradas: [] }, s.numeroContrato || 'VPNI________'), [s]);
  const atual = _ciclUM(() => window.CI.buildContract(s, s.numeroContrato || 'VPNI________'), [s]);
  return <CIClausulasEditor clausulas={window.CIClausulasCalc.itensEditaveis(base)} avisos={atual.avisosClausulas || []}
    alteracoes={s.clausulasAlteradas || []} onChange={(v) => set('clausulasAlteradas', v)} onClose={onClose} />;
}

function CIClausulasBotao({ s, set }) {
  return <ClausulasBotao modulo="contrato-instalador" n={(s.clausulasAlteradas || []).length}
    abrirEditor={(fechar) => <CIEditorInstalador s={s} set={set} onClose={fechar} />} />;
}

/* Contrato de Venda: `montar(alteracoes)` devolve o documento com aquela lista. */
function CVEditorVenda({ form, set, montar, onClose }) {
  const base = _ciclUM(() => montar([]), [form]);
  const atual = _ciclUM(() => montar(form.clausulasAlteradas), [form]);
  return <CIClausulasEditor clausulas={window.CVClausulasCalc.itensEditaveis(base)} avisos={atual.avisosClausulas || []}
    alteracoes={form.clausulasAlteradas || []} onChange={(v) => set('clausulasAlteradas', v)} onClose={onClose} />;
}

function CVClausulasBotao({ form, set, montar }) {
  return <ClausulasBotao modulo="contrato-venda-equipamentos" n={(form.clausulasAlteradas || []).length}
    abrirEditor={(fechar) => <CVEditorVenda form={form} set={set} montar={montar} onClose={fechar} />} />;
}

window.CIClausulasBotao = CIClausulasBotao;
window.CVClausulasBotao = CVClausulasBotao;
