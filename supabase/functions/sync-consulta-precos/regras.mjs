/* Consulta de Preços: conversão das respostas do Omie. Puro, testado em src/consulta-precos-sync-regras.test.js. */
export const isoDeBr = (s) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s || ""));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
export const brDeIso = (s) => s.split("-").reverse().join("/");
const ENTIDADES = { "&gt;": ">", "&lt;": "<", "&quot;": '"', "&#39;": "'", "&amp;": "&" };
export const texto = (s) => String(s ?? "").replace(/&(gt|lt|quot|#39|amp);/g, (e) => ENTIDADES[e]).trim() || null;

/* Que papel o CFOP tem na venda. Lista proposta a partir das notas de 2025 e 2026; falta o fiscal confirmar.
   Fora (nulo): remessa, garantia, brinde, conserto, retorno, industrialização por encomenda e devolução. */
const VENDA = new Set(["101", "102", "107", "108", "109", "110", "118", "119", "401", "402", "403", "404", "405"]);
export function papelDoCfop(cfop) {
  const m = /^([567])\.?(\d{3})$/.exec(String(cfop || "").trim());
  if (!m) return null;
  if (m[1] === "7") return m[2] === "101" || m[2] === "102" ? "venda" : null; // exportação
  if (VENDA.has(m[2])) return "venda";
  if (m[2] === "922") return "faturamento";
  if (m[2] === "116" || m[2] === "117") return "entrega";
  return null;
}

/* Nota que vale como venda: de saída, normal (não complementar, ajuste nem devolução), do ambiente de produção,
   e não cancelada, inutilizada nem denegada. */
export function notaVale(n) {
  const i = n.ide || {};
  const vazio = (s) => !String(s || "").trim();
  return i.tpNF === "1" && i.finNFe === "1" && i.tpAmb !== "2" && i.cDeneg !== "S" && vazio(i.dCan) && vazio(i.dInut);
}

const cent = (n) => Math.round(n * 100) / 100;
/* Itens de venda de uma nota. O custo médio (nCMCUnitario) vem junto do Omie e é deixado de fora de propósito. */
export function itens(n) {
  if (!notaVale(n)) return [];
  const emissao = isoDeBr(n.ide?.dEmi), cliente = Number(n.nfDestInt?.nCodCli) || null, nf = Number(n.compl?.nIdNF) || null;
  if (!emissao || !cliente || !nf) return [];
  const vendedor = (n.titulos || []).map((t) => Number(t.nCodVendedor)).find((v) => v > 0) || null;
  return (n.det || []).map((d, i) => {
    const p = d.prod || {};
    return {
      nf_id: nf, seq: i + 1, numero: texto(n.ide?.nNF), emissao, cfop: String(p.CFOP || ""), papel: papelDoCfop(p.CFOP),
      codigo_pedido: Number(n.compl?.nIdPedido) || null, codigo_cliente: cliente, cliente: texto(n.nfDestInt?.cRazao), vendedor_codigo: vendedor,
      codigo_produto: Number(d.nfProdInt?.nCodProd) || null, codigo: texto(p.cProd), descricao: texto(p.xProd), unidade: texto(p.uCom),
      quantidade: Number(p.qCom) || 0, valor_produto: cent((Number(p.vProd) || 0) - (Number(p.vDesc) || 0)), ipi: cent(Number(p.vIPI) || 0),
    };
  }).filter((x) => x.papel && x.codigo_produto && x.quantidade > 0 && x.valor_produto > 0);
}

export const produto = (p) => ({
  codigo_produto: Number(p.codigo_produto), codigo: texto(p.codigo), descricao: texto(p.descricao), preco: Number(p.valor_unitario) || 0,
});
