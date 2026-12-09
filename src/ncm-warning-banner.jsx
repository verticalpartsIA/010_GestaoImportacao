/* ============================================================
   ncm-warning-banner.jsx — aviso do Soft Gate de NCM em P.I. e Embarque
   (Engenharia & Produto, PC-13). Banner amarelo persistente quando algum item
   tem NCM ainda não validado. NUNCA bloqueia criar nem salvar.
   Ficha SEM NCM e item SEM ficha aparecem à parte; leitura que falha avisa
   que não foi possível conferir (nunca aparece como "tudo validado").
   Exporta window.NcmWarningBanner e window.useNcmGate.
   ============================================================ */
(function () {
  'use strict';
  const N = () => window.NcmValidacao;
  const S = () => window.NcmValidacaoStore;

  /* Hook: devolve { resumo, erro, carregando }. `codigos` = códigos de produto dos itens. */
  function useNcmGate(codigos) {
    const chave = (codigos || []).map((c) => String(c || '').trim()).filter(Boolean).sort().join('|');
    const [estado, setEstado] = React.useState({ resumo: null, erro: false, carregando: !!chave });
    React.useEffect(() => {
      let vivo = true;
      if (!chave) { setEstado({ resumo: N().resumoGate([]), erro: false, carregando: false }); return undefined; }
      const t = setTimeout(async () => { /* espera 0,4 s sem digitar */
        const r = await S().statusPorCodigos(chave.split('|'));
        if (vivo) setEstado({ resumo: N().resumoGate(r.itens), erro: r.erro, carregando: false });
      }, 400);
      return () => { vivo = false; clearTimeout(t); };
    }, [chave]);
    return estado;
  }

  const lista = (a) => a.slice(0, 6).join(', ') + (a.length > 6 ? ' e mais ' + (a.length - 6) : '');

  function NcmWarningBanner({ codigos, estado }) {
    const interno = useNcmGate(estado ? [] : codigos);
    const { resumo, erro, carregando } = estado || interno;
    if (carregando || !resumo) return null;
    if (erro) {
      return <div role="alert" data-testid="ncm-banner" style={{ margin: '8px 0', padding: '8px 12px', background: '#fffbeb', border: '1px solid #FBB039', borderRadius: 4, fontSize: 12 }}>
        ⚠ Não foi possível conferir a validação do NCM dos itens agora. Não trate como validado.</div>;
    }
    if (!resumo.temAviso && !resumo.temAvisoSemNcm && !resumo.semFicha.length) return null;
    return (
      <div role="alert" data-testid="ncm-banner" style={{ margin: '8px 0', padding: '8px 12px', background: '#fffbeb', border: '1px solid #FBB039', borderRadius: 4, fontSize: 12, color: '#92400e' }}>
        {resumo.pendentes.length > 0 && <div>🟡 <b>NCM pendente de validação</b> pela Importação ({resumo.pendentes.length}): {lista(resumo.pendentes)}.</div>}
        {resumo.revisao.length > 0 && <div>🔴 <b>Revisão de NCM solicitada</b> ({resumo.revisao.length}): {lista(resumo.revisao)}.</div>}
        {resumo.semNcm.length > 0 && <div>⚪ <b>Sem NCM — precisam ser tratados</b> ({resumo.semNcm.length}): {lista(resumo.semNcm)}.</div>}
        {resumo.semFicha.length > 0 && <div>ℹ Sem Ficha Técnica cadastrada ({resumo.semFicha.length}): {lista(resumo.semFicha)}.</div>}
        <div style={{ marginTop: 4, opacity: 0.85 }}>Este aviso não impede salvar nem avançar.</div>
      </div>
    );
  }

  window.useNcmGate = useNcmGate;
  window.NcmWarningBanner = NcmWarningBanner;
}());
