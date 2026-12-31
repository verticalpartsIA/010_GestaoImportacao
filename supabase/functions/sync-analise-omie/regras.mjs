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

const cent = (n) => Math.round(n * 100) / 100;
/* Um total por CFOP. Custo = unitário × quantidade (nCMCTotal do Omie NÃO é o custo da linha);
   sem_custo = valor vendido de itens com custo médio zerado. CBS e IBS (reforma tributária) vêm por item
   em prod.vCbs e prod.vIBS desde 2026; nota anterior a isso fica com zero. */
export function porCfop(det) {
  const mapa = new Map();
  for (const d of det || []) {
    const p = d.prod || {};
    const cfop = p.CFOP || "";
    const x = mapa.get(cfop) || { cfop, total: 0, cmc: 0, sem_custo: 0, icms: 0, ipi: 0, pis: 0, cofins: 0, cbs: 0, ibs: 0 };
    const total = Number(p.vTotItem) || Number(p.vProd) || 0;
    const custo = (Number(p.nCMCUnitario) || 0) * (Number(p.qCom) || 0);
    x.total += total; x.cmc += custo; if (!custo) x.sem_custo += total;
    x.icms += Number(p.vICMS) || 0; x.ipi += Number(p.vIPI) || 0; x.pis += Number(p.vPIS) || 0; x.cofins += Number(p.vCOFINS) || 0;
    x.cbs += Number(p.vCbs) || 0; x.ibs += Number(p.vIBS ?? p.vIbs) || 0;
    mapa.set(cfop, x);
  }
  return [...mapa.values()].map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "cfop" ? v : cent(v)])));
}

export function nota(n) {
  const det = n.det || [];
  const itens = porCfop(det);
  const soma = (campo) => cent(itens.reduce((s, x) => s + x[campo], 0));
  return {
    id: n.compl?.nIdNF, numero: n.ide?.nNF || null, data: isoDeBr(n.ide?.dEmi), tipo_nf: n.ide?.tpNF || null,
    finalidade: n.ide?.finNFe || null, cliente: texto(n.nfDestInt?.cRazao), categoria: n.compl?.cCodCateg || null,
    cfops: [...new Set(det.map((d) => d.prod?.CFOP).filter(Boolean))],
    valor: Number(n.total?.ICMSTot?.vNF) || 0, valor_produtos: Number(n.total?.ICMSTot?.vProd) || 0,
    cmc: soma("cmc"), icms: soma("icms"), ipi: soma("ipi"), pis: soma("pis"), cofins: soma("cofins"), por_cfop: itens,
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

/* Título para a DRE: uma linha por categoria do rateio, sem nome nem documento de ninguém. */
export function titulo(t, tipo) {
  if (t.status_titulo === "CANCELADO") return [];
  const emissao = isoDeBr(t.data_emissao);
  if (!emissao) return [];
  const rateio = t.categorias?.length ? t.categorias : [{ codigo_categoria: t.codigo_categoria, valor: t.valor_documento }];
  const porCategoria = new Map();
  for (const c of rateio) {
    const cat = c.codigo_categoria || t.codigo_categoria || "";
    const valor = c.valor ?? (Number(t.valor_documento) || 0) * (Number(c.percentual) || 0) / 100;
    porCategoria.set(cat, cent((porCategoria.get(cat) || 0) + Number(valor)));
  }
  return [...porCategoria].map(([categoria, valor]) => ({ codigo: t.codigo_lancamento_omie, tipo, categoria, emissao, valor, com_nota: !!String(t.chave_nfe || "").trim() }));
}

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
