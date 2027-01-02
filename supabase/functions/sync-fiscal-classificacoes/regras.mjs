/* Tabela oficial de classificação do IBS/CBS -> linhas de fiscal_classificacoes. Puro, testado em
   src/fiscal-itens-regras.test.js. Fiscal & Reforma, fase 2 (docs/modulos/05_financeiro_precos.md, 5.7). */
const txt = (s) => { const v = String(s ?? "").trim(); return v || null; };
const isoDeBr = (s) => {
  const t = String(s || "").trim();
  let m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(t);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
};
function pega(obj, ...nomes) {
  for (const n of nomes) {
    const v = n.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
    if (v != null && String(v).trim() !== "") return v;
  }
  return null;
}

/* Tabela oficial de classificação (calculadora de tributos da Receita, dados abertos). Não verificado: o formato da
   resposta; aceita lista direta ou { classificacoes/itens/content: [...] } e os nomes mais prováveis. */
export function classificacoes(resposta, cstPadrao = null) {
  const lista = Array.isArray(resposta) ? resposta : resposta?.classificacoes || resposta?.classificacoesTributarias || resposta?.itens || resposta?.content || [];
  return lista.map((c) => ({
    cst: txt(pega(c, "cst", "CST", "codigoSituacaoTributaria", "situacaoTributaria.codigo", "cstIbsCbs") ?? cstPadrao),
    cclasstrib: txt(pega(c, "cClassTrib", "codigo", "codigoClassificacaoTributaria", "classificacaoTributaria")),
    descricao: txt(pega(c, "descricao", "nome", "descricaoClassificacaoTributaria")),
    p_red_ibs: pega(c, "pRedIBS", "percentualReducaoIbs", "reducaoIbs", "pRedIbs"),
    p_red_cbs: pega(c, "pRedCBS", "percentualReducaoCbs", "reducaoCbs", "pRedCbs"),
    vigencia_inicio: isoDeBr(pega(c, "inicioVigencia", "dataInicioVigencia", "vigenciaInicio", "dIniVig")),
    vigencia_fim: isoDeBr(pega(c, "fimVigencia", "dataFimVigencia", "vigenciaFim", "dFimVig")),
    bruto: c,
  })).filter((c) => c.cst && c.cclasstrib).map((c) => ({
    ...c,
    p_red_ibs: c.p_red_ibs == null ? null : Number(c.p_red_ibs),
    p_red_cbs: c.p_red_cbs == null ? null : Number(c.p_red_cbs),
  }));
}
