/* Conversão das respostas do Omie para as tabelas da Análise. Puro, testado em src/analise-sync-regras.test.js. */
export const isoDeBr = (s) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s || ""));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
export const brDeIso = (s) => s.split("-").reverse().join("/");
export const texto = (s) => String(s ?? "").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&").trim() || null;
/* Pessoal (2.03) e distribuição de lucros: nome, documento e código da pessoa nunca são guardados.
   Mesma regra de sigiloso() em src/analise-bordero-calc.js (o teste confere). */
export const sigiloso = (cat) => /^2\.03\./.test(cat || "") || /^(2\.12\.99|2\.17\.98)$/.test(cat || "");

export function lancamentos(extrato) {
  return (extrato.listaMovimentos || []).filter((m) => m.cNatureza === "R" || m.cNatureza === "P").map((m) => {
    const oculto = sigiloso(m.cCodCategoria);
    return {
      data: isoDeBr(m.dDataLancamento), natureza: m.cNatureza, valor: Number(m.nValorDocumento) || 0,
      categoria: m.cCodCategoria || null,
      codigo_cliente: oculto ? null : m.nCodCliente || null,
      cliente: oculto ? null : texto(m.cDesCliente),
      documento: oculto ? null : texto(m.cDocumentoFiscal),
      parcela: texto(m.cParcela), situacao: texto(m.cSituacao),
      conciliado_em: isoDeBr(m.dDataConciliacao), origem: texto(m.cOrigem),
    };
  }).filter((l) => l.data);
}

export function nota(n) {
  const det = n.det || [];
  const soma = (campo) => Math.round(det.reduce((s, d) => s + (Number(d.prod?.[campo]) || 0), 0) * 100) / 100;
  return {
    id: n.compl?.nIdNF, numero: n.ide?.nNF || null, data: isoDeBr(n.ide?.dEmi), tipo_nf: n.ide?.tpNF || null,
    finalidade: n.ide?.finNFe || null, cliente: texto(n.nfDestInt?.cRazao), categoria: n.compl?.cCodCateg || null,
    cfops: [...new Set(det.map((d) => d.prod?.CFOP).filter(Boolean))],
    valor: Number(n.total?.ICMSTot?.vNF) || 0, valor_produtos: Number(n.total?.ICMSTot?.vProd) || 0,
    cmc: soma("nCMCTotal"), icms: soma("vICMS"), ipi: soma("vIPI"), pis: soma("vPIS"), cofins: soma("vCOFINS"),
    cancelada: !!String(n.ide?.dCan || "").trim(), inutilizada: !!String(n.ide?.dInut || "").trim(),
    denegada: n.ide?.cDeneg === "S",
  };
}

export const entraCaixa = (c) => c.tipo !== "AD" && !/^(Devoluções de Clientes|Crédito Fornecedores)$/i.test(String(c.descricao || "").trim());

export const vencido = (t) => ({
  codigo_titulo: t.codigo_lancamento_omie, codigo_cliente: t.codigo_cliente_fornecedor || null,
  documento: texto(t.numero_documento_fiscal), parcela: texto(t.numero_parcela),
  vencimento: isoDeBr(t.data_vencimento), valor: Number(t.valor_documento) || 0,
});

/* Períodos de no máximo um trimestre civil, para a resposta do extrato não ficar grande demais. */
export function trimestres(de, ate) {
  const out = [];
  let ini = de;
  while (ini <= ate) {
    const ano = +ini.slice(0, 4), tri = Math.floor((+ini.slice(5, 7) - 1) / 3);
    const fim = new Date(Date.UTC(ano, tri * 3 + 3, 0)).toISOString().slice(0, 10);
    out.push({ de: ini, ate: fim < ate ? fim : ate });
    ini = new Date(Date.UTC(ano, tri * 3 + 3, 1)).toISOString().slice(0, 10);
  }
  return out;
}
