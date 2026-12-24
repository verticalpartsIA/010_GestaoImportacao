/* Regras puras do sincronizador de vendas (testadas em src/vendas-omie-regras.test.js).
   Um "registro" do Omie é um codigo_pedido; uma proposta com entrega parcial tem vários, com o mesmo numero_pedido. */

export function dataIso(br) {
  const m = String(br || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/* Data de liberação escrita pelo Comercial na observação do pedido, ex.:
   "03/12/2026 - Fulano - Liberação de proposta". Os trechos vêm separados por "|".
   Sem ano, usa o da referência (e o anterior se a data ficaria mais de 31 dias no futuro). */
export function dataLiberacao(obs, refIso) {
  for (const trecho of String(obs || "").split(/[|\n]/)) {
    if (!/libera/i.test(trecho)) continue;
    const m = trecho.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
    if (!m) continue;
    const dia = Number(m[1]), mes = Number(m[2]);
    let ano = m[3] ? Number(m[3].length === 2 ? "20" + m[3] : m[3]) : Number(String(refIso).slice(0, 4));
    const montar = (a) => `${a}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    const d = new Date(montar(ano) + "T12:00:00Z");
    if (Number.isNaN(d.getTime()) || d.getUTCDate() !== dia) continue;
    if (!m[3] && d - new Date(refIso + "T12:00:00Z") > 31 * 86400000) ano -= 1;
    return montar(ano);
  }
  return null;
}

const texto = (s) => String(s ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();

/* Pedido do ListarPedidos → linha de crm_vendas + itens. `atual` é a linha já gravada (ou null). */
export function montarVenda(pedido, atual, hojeIso) {
  const c = pedido.cabecalho || {}, info = pedido.infoCadastro || {};
  const liberacao = dataLiberacao(pedido.observacoes?.obs_venda, hojeIso);
  let data_venda = liberacao, data_origem = "liberacao";
  if (!data_venda && atual?.data_venda) { data_venda = atual.data_venda; data_origem = atual.data_origem; }
  if (!data_venda) { data_venda = dataIso(info.dFat) || dataIso(info.dAlt) || dataIso(info.dInc) || hojeIso; data_origem = "omie"; }
  const itens = (pedido.det || [])
    .map((d, i) => ({
      codigo_pedido: Number(c.codigo_pedido), seq: i + 1,
      codigo_produto: Number(d.produto?.codigo_produto) || null,
      codigo: texto(d.produto?.codigo), descricao: texto(d.produto?.descricao),
      quantidade: Number(d.produto?.quantidade) || 0,
      valor_total: Number(d.produto?.valor_total) || 0,
    }))
    .filter((x) => x.quantidade > 0);
  return {
    venda: {
      codigo_pedido: Number(c.codigo_pedido), numero_pedido: String(c.numero_pedido || ""), etapa: String(c.etapa || ""),
      cancelado: info.cancelado === "S", devolvido: info.devolvido === "S",
      data_venda, data_origem,
      codigo_cliente: Number(c.codigo_cliente) || null,
      vendedor_codigo: Number(pedido.informacoes_adicionais?.codVend) || null,
      valor_total: Math.round(itens.reduce((s, x) => s + x.valor_total, 0) * 100) / 100,
      atualizado_em: new Date().toISOString(),
    },
    itens,
  };
}
