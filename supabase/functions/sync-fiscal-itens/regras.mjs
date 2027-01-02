/* Fiscal & Reforma (docs/modulos/05_financeiro_precos.md, 5.7), fase 2: respostas do Omie -> linhas de fiscal_nf_itens.
   Puro, testado em src/fiscal-itens-regras.test.js. Os nomes de campo do Omie foram conferidos só para a listagem de
   notas emitidas (ListarNF: prod.CFOP, vTotItem, vICMS, vICMSST, vPIS, vCOFINS, vCbs, vIBS; conferido na primeira
   leitura, 02/01/2027: a listagem NÃO traz CST nem cClassTrib por item, então esses campos ficam nulos nas emitidas)
   e para o recebimento de NF-e (abaixo). Cada item guarda o original em `bruto`. */
export const isoDeBr = (s) => {
  const t = String(s || "").trim();
  let m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(t);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
};
export const brDeIso = (s) => s.split("-").reverse().join("/");
const txt = (s) => {
  const v = String(s ?? "").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&").trim();
  return v || null;
};
const num = (v) => {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};
/* Primeiro valor preenchido entre vários nomes possíveis (o Omie muda o nome conforme o serviço). */
export function pega(obj, ...nomes) {
  for (const n of nomes) {
    const v = n.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
    if (v != null && String(v).trim() !== "") return v;
  }
  return null;
}
export const soDigitos = (s) => String(s ?? "").replace(/\D/g, "");
export const ncm = (s) => { const d = soDigitos(s); return d.length >= 8 ? d.slice(0, 8) : d || null; };
export const cfop = (s) => { const d = soDigitos(s); return d.length === 4 ? `${d[0]}.${d.slice(1)}` : txt(s); };

/* Um item de nota emitida (ListarNF, det[i]). */
export function itemEmitida(nota, d, i) {
  const p = d.prod || {};
  const imp = d.imposto || {};
  return {
    origem: "emitida",
    nota_ref: String(nota.compl?.nIdNF ?? ""),
    item: Number(pega(p, "nItem") ?? pega(d, "nItem")) || i + 1,
    chave: soDigitos(pega(nota, "compl.cChaveNFe", "ide.cChaveNFe", "compl.cChaveNfe")) || null,
    numero: txt(nota.ide?.nNF),
    data: isoDeBr(nota.ide?.dEmi),
    tipo_nf: txt(nota.ide?.tpNF),
    finalidade: txt(nota.ide?.finNFe),
    emitente: null,
    codigo: txt(pega(p, "cProd", "cCodItem")),
    descricao: txt(pega(p, "xProd", "cDescricao")),
    ncm: ncm(pega(p, "NCM", "cNCM")),
    cfop: cfop(p.CFOP),
    valor: num(pega(p, "vTotItem", "vProd")),
    icms: num(pega(p, "vICMS")),
    icms_st: num(pega(p, "vICMSST", "vST", "vICMSSt")),
    pis: num(pega(p, "vPIS")),
    cofins: num(pega(p, "vCOFINS")),
    cbs: num(pega(p, "vCbs", "vCBS")),
    ibs: num(pega(p, "vIBS", "vIbs")),
    cst_icms: txt(pega(p, "cCSTICMS", "CST_ICMS", "cstIcms", "CST") ?? pega(imp, "ICMS.CST", "ICMS.CSOSN")),
    cst_pis: txt(pega(p, "cCSTPIS", "CST_PIS", "cstPis") ?? pega(imp, "PIS.CST")),
    cst_ibscbs: txt(pega(p, "cCSTIbsCbs", "cCSTIBSCBS", "CST_IBSCBS", "cstIbsCbs") ?? pega(imp, "IBSCBS.CST")),
    cclasstrib: txt(pega(p, "cClassTrib", "cClassTribIbsCbs") ?? pega(imp, "IBSCBS.cClassTrib")),
    cancelada: !!String(nota.ide?.dCan || "").trim() || !!String(nota.ide?.dInut || "").trim() || nota.ide?.cDeneg === "S",
    bruto: d,
  };
}
export const itensEmitida = (nota) => (nota.det || []).map((d, i) => itemEmitida(nota, d, i)).filter((x) => x.nota_ref && x.data);

/* Recebimento de NF-e de fornecedor (produtos/recebimentonfe · ConsultarRecebimento). Nomes **Conferidos** na primeira
   leitura (02/01/2027): cada item vem em grupos itensCabec (código, NCM, CFOP, valor), itensICMS (cSitTrib, nValor),
   itensICMSST (nValorST), itensPIS (cSitTribPIS, nValPIS), itensCOFINS (nValCOFINS), itensCBS (nValCbs),
   itensIBS (nValIbs) e itensCbsIbs (cCstIbsCbs, cClassTrib). O cabeçalho segue Não verificado nos nomes alternativos. */
export function cabecalhoRecebimento(r) {
  const c = r.cabec || r.cabecalho || r;
  return {
    nota_ref: String(pega(c, "nIdReceb", "nIdRecebimento", "idReceb") ?? ""),
    chave: soDigitos(pega(c, "cChaveNFe", "cChaveNfe", "chaveNFe")) || null,
    numero: txt(pega(c, "cNumeroNFe", "nNumeroNFe", "cNumero", "nNF")),
    data: isoDeBr(pega(c, "dEmissaoNFe", "dEmissao", "dtEmissao", "dEmi")),
    emitente: soDigitos(pega(c, "cCNPJ_CPF", "cCnpjCpf", "cCNPJ", "cnpj_cpf")) || null,
    finalidade: txt(pega(c, "cFinalidade", "finNFe")),
    cancelada: /^(S|true)$/i.test(String(pega(c, "cCancelada", "cancelada") ?? "")),
  };
}
export function itensRecebimento(r) {
  const cab = cabecalhoRecebimento(r);
  const lista = r.itensRecebimento || r.itens || r.det || [];
  return lista.map((it, i) => {
    const a = it.itensCabec || it.cabec || it.prod || it;
    const icms = it.itensICMS || {};
    const icmsSn = it.itensICMSSN || {};
    const g = (grupo, ...nomes) => pega(it[grupo] || {}, ...nomes);
    return {
      origem: "recebida", nota_ref: cab.nota_ref,
      item: Number(pega(a, "nSequencia", "nItem", "nSeq")) || i + 1,
      chave: cab.chave, numero: cab.numero, data: cab.data, tipo_nf: "0", finalidade: cab.finalidade, emitente: cab.emitente,
      codigo: txt(pega(a, "cCodigoProduto", "cCodProduto", "cProd")),
      descricao: txt(pega(a, "cDescricaoProduto", "cDescricao", "xProd")),
      ncm: ncm(pega(a, "cNCM", "NCM", "ncm")),
      cfop: cfop(pega(a, "cCFOP", "CFOP", "cfop")),
      valor: num(pega(a, "vTotalItem", "nValorTotal", "vProd", "vTotItem")),
      icms: num(pega(icms, "nValor") ?? pega(icmsSn, "nValorSN")),
      icms_st: num(g("itensICMSST", "nValorST") ?? pega(icmsSn, "nValorSNST")),
      pis: num(g("itensPIS", "nValPIS")),
      cofins: num(g("itensCOFINS", "nValCOFINS")),
      cbs: num(g("itensCBS", "nValCbs")),
      ibs: num(g("itensIBS", "nValIbs")),
      cst_icms: txt(pega(icms, "cSitTrib") ?? pega(icmsSn, "cSitTribSN")),
      cst_pis: txt(g("itensPIS", "cSitTribPIS")),
      cst_ibscbs: txt(g("itensCbsIbs", "cCstIbsCbs")),
      cclasstrib: txt(g("itensCbsIbs", "cClassTrib")),
      cancelada: cab.cancelada,
      bruto: it,
    };
  }).filter((x) => x.nota_ref && x.data);
}
