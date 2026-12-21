/* ============================================================
   cotacoes-varejo-perguntar.jsx — janela "Perguntar fornecedores" do mapa comparativo. window.CVModalPerguntar
   Spec: docs/modulos/07_suprimentos_importacao.md 7.10. Mostra quem recebe, quem ficou DE FORA de cada item (para conferir antes de enviar),
   uma pergunta por item (acordeão quando há vários) e anexo. Envia pelo CVPerguntasStore (1 mensagem por fornecedor).
   Escreva em inglês: o fornecedor recebe o texto como está.
   ============================================================ */
function CVModalPerguntar({ lote, convites, itens, marcadas, respDe, onClose, onEnviado }) {
  const C = window.CotacoesVarejoCalc; const P = window.CVPerguntasStore;
  const sel = C.selecaoDeChaves(marcadas);
  const { grupos, foraPorItem } = C.agruparPerguntasPorConvite(sel, convites);
  const idsMarcados = new Set(sel.map((s) => s.item_id));
  const itensP = itens.filter((it) => idsMarcados.has(it.id));
  const nome = (cid) => (convites.find((c) => c.id === cid) || {}).fornecedor_nome || '?';
  const [textos, setTextos] = React.useState({});
  const [abertos, setAbertos] = React.useState(() => new Set(itensP.length ? [itensP[0].id] : []));
  const [arquivos, setArquivos] = React.useState([]);
  const [enviando, setEnviando] = React.useState(false);
  const [erro, setErro] = React.useState('');
  const [resultados, setResultados] = React.useState(null);
  const faltam = C.itensSemTexto(itensP.map((i) => i.id), textos);
  const destinos = (itemId) => sel.filter((s) => s.item_id === itemId).map((s) => s.convite_id);
  const alternar = (id) => setAbertos((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const escolherArquivos = (lista) => {
    const novos = Array.from(lista || []);
    const grande = novos.find((f) => f.size > 25 * 1024 * 1024);
    if (grande) { setErro('"' + grande.name + '" passa de 25 MB.'); return; }
    setErro(''); setArquivos((a) => a.concat(novos).slice(0, 5));
  };
  const enviar = async () => {
    setErro(''); setEnviando(true);
    try {
      // preço do fornecedor hoje para a quantidade pedida: é com ele que a resposta será comparada ('divergente')
      const precos = {};
      sel.forEach((s) => { const it = itens.find((x) => x.id === s.item_id); const resp = respDe(s.convite_id, s.item_id); const f = resp && C.precoNaQuantidade(resp.faixas || [], it ? it.quantidade_pedida : 0); if (f && f.preco != null) precos[C.chaveSel(s.item_id, s.convite_id)] = f.preco; });
      const r = await P.enviar({ lote, convites, itens, grupos, textos, arquivos, precos });
      setResultados(r);
      onEnviado && onEnviado(r.filter((x) => x.ok).map((x) => x.convite_id));
    } catch (e) { setErro(e.message || String(e)); }
    setEnviando(false);
  };

  if (resultados) {
    return (
      <Modal title="Perguntas enviadas" onClose={onClose} width={620} footer={<Button variant="primary" onClick={onClose}>Fechar</Button>}>
        <div className="stack" style={{ gap: 8 }}>
          {resultados.map((r) => (
            <div key={r.convite_id} className="alert" style={{ borderLeft: '4px solid ' + (r.ok && (!r.email || r.email.ok) ? '#15803d' : '#b45309') }}>
              <div><b>{r.nome}</b> — {r.codigos.join(', ')}</div>
              <div className="small">
                {r.ok ? (r.email && !r.email.ok ? 'Registrada, mas o e-mail NÃO saiu: ' + r.email.motivo : 'Enviada e registrada.') : 'Não enviada: ' + r.erro}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    );
  }

  const unico = itensP.length === 1;
  return (
    <Modal title={unico ? 'Perguntar fornecedores — ' + itensP[0].codigo : 'Perguntar fornecedores — ' + itensP.length + ' itens'} onClose={onClose} width={680}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={enviando}>Cancelar</Button>
        <Button variant="primary" icon="send" onClick={enviar} disabled={enviando || faltam.length > 0}
          title={faltam.length ? 'Escreva a pergunta de todos os itens' : ''}>{enviando ? 'Enviando…' : (unico ? 'Enviar para ' + destinos(itensP[0].id).length : 'Enviar ' + itensP.length + ' perguntas')}</Button>
      </>}>
      <div className="stack" style={{ gap: 12 }}>
        <p className="small muted">Escreva em inglês: o fornecedor recebe o texto como está. Cada fornecedor recebe <b>uma</b> mensagem só com os itens dele e nunca vê os outros.</p>
        {itensP.map((it) => {
          const ds = destinos(it.id); const aberto = unico || abertos.has(it.id); const fora = foraPorItem[it.id] || [];
          return (
            <div key={it.id} style={{ border: '1px solid var(--border,#e5e7eb)', borderRadius: 6, padding: '8px 10px' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: unico ? 'default' : 'pointer' }} onClick={() => { if (!unico) alternar(it.id); }}>
                {!unico && <span>{aberto ? '▼' : '▶'}</span>}
                <b className="mono">{it.codigo}</b><span className="small muted">{it.descricao || ''}</span>
                {!aberto && String(textos[it.id] || '').trim().length >= C.TEXTO_MIN_PERGUNTA && <span className="small" style={{ color: '#15803d' }}>✎ pergunta escrita</span>}
              </div>
              <div className="small" style={{ marginTop: 4 }}>Para: {ds.map((cid) => '☑ ' + nome(cid)).join(' · ')}</div>
              {fora.length > 0 && <div className="small muted">Não selecionados neste item: {fora.map(nome).join(' · ')}</div>}
              {aberto && (
                <textarea className="input" rows={3} style={{ width: '100%', marginTop: 6, boxSizing: 'border-box' }} placeholder="Your question (e.g. Is the grey color at US$ 4.50 valid for 40 pcs? Lead time?)"
                  aria-label={'Pergunta sobre ' + it.codigo} value={textos[it.id] || ''} onChange={(e) => setTextos((t) => ({ ...t, [it.id]: e.target.value }))} />
              )}
            </div>
          );
        })}
        <div>
          <label className="small" style={{ cursor: 'pointer', color: 'var(--vp-info,#1d6fd1)' }}>
            📎 Anexar arquivo ({arquivos.length}/5)
            <input type="file" multiple style={{ display: 'none' }} onChange={(e) => { escolherArquivos(e.target.files); e.target.value = ''; }} />
          </label>
          {arquivos.map((f, i) => <span key={f.name + i} className="small" style={{ marginLeft: 8 }}>{f.name} <button type="button" className="link-btn" aria-label={'Tirar ' + f.name} onClick={() => setArquivos((a) => a.filter((_, j) => j !== i))}>×</button></span>)}
        </div>
        {erro && <div className="alert danger"><div className="alert__sub">{erro}</div></div>}
      </div>
    </Modal>
  );
}
Object.assign(window, { CVModalPerguntar });
