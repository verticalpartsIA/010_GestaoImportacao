/* obra-historico.jsx — aba Histórico do Dossiê: passagens de status + acontecimentos das conversas da obra (9.1). */
function ObraHistoricoAba({ dossier }) {
  const Calc = window.ObraHistoricoCalc;
  const [conversa, setConversa] = React.useState([]);
  const [estado, setEstado] = React.useState('carregando'); // carregando | ok | erro
  const [mostrarOcultos, setMostrarOcultos] = React.useState(false);

  const carregar = React.useCallback(() => window.ObraHistoricoStore.listar(dossier.codigo_obra)
    .then((d) => { setConversa(d); setEstado('ok'); })
    .catch((e) => { console.warn('[historico da obra]', e); setEstado('erro'); }), [dossier.codigo_obra]);
  React.useEffect(() => { carregar(); }, [carregar]);

  const alternar = async (item) => {
    const esconder = !item.oculto_em;
    if (esconder && !window.confirm('Ocultar este item do histórico? Ele não é apagado e pode voltar.')) return;
    try {
      await window.ObraHistoricoStore.ocultar(item.id, esconder);
      await carregar();
    } catch (e) {
      window.toast('Erro: ' + e.message, 'error');
    }
  };

  const linha = Calc.montarLinha(dossier.historico, conversa, mostrarOcultos);
  const ocultos = conversa.filter((c) => c.oculto_em).length;
  const nota = { fontSize: 12, color: 'var(--fg3)', marginBottom: 16 };

  return (
    <div style={{ maxWidth: 720 }}>
      {estado === 'carregando' && <div style={nota}>Carregando os acontecimentos das conversas…</div>}
      {estado === 'erro' && <div style={{ ...nota, color: 'var(--vp-danger)' }}>Não foi possível ler os acontecimentos das conversas. Abaixo aparecem só as mudanças de status.</div>}
      {ocultos > 0 && (
        <label style={{ ...nota, display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
          <input type="checkbox" checked={mostrarOcultos} onChange={(e) => setMostrarOcultos(e.target.checked)} />
          Mostrar ocultos ({ocultos})
        </label>
      )}
      {linha.length === 0 && estado !== 'carregando' && (
        <div style={{ color: 'var(--fg3)', textAlign: 'center', padding: 32 }}>Sem histórico</div>
      )}
      {linha.map(({ tipo, chave, dia, dado }) => (
        <div key={chave} style={{ borderBottom: '1px solid var(--border)', padding: '12px 0', opacity: dado.oculto_em ? 0.55 : 1 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 11, color: 'var(--fg2)' }}>
            <b>{Calc.dataBR(dia)}</b>
            {tipo === 'status'
              ? <span>Status · por {dado.actor}</span>
              : <span>{Calc.CATEGORIAS[dado.categoria] || dado.categoria} · da conversa{dado.quem ? ' · ' + dado.quem : ''}</span>}
            {tipo === 'conversa' && (
              <Button variant="ghost" size="sm" style={{ marginLeft: 'auto' }} onClick={() => alternar(dado)}>
                {dado.oculto_em ? 'Voltar a mostrar' : 'Ocultar'}
              </Button>
            )}
          </div>
          {tipo === 'status'
            ? <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{dado.status_from ? dado.status_from + ' → ' : ''}{dado.status_to}</div>
            : <div style={{ fontSize: 13, marginTop: 4 }}>{dado.texto}</div>}
          {tipo === 'status' && dado.notes && <div style={{ fontSize: 12, color: 'var(--fg2)', marginTop: 4 }}>{dado.notes}</div>}
          {dado.oculto_em && <div style={{ fontSize: 11, color: 'var(--fg3)', marginTop: 4 }}>Oculto por {dado.oculto_por}</div>}
        </div>
      ))}
    </div>
  );
}

window.ObraHistoricoAba = ObraHistoricoAba;
