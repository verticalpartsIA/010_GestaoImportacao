/* Regras puras do sincronizador de vendas (testadas em src/vendas-omie-regras.test.js).
   Um "registro" do Omie é um codigo_pedido; uma proposta com entrega parcial tem vários, com o mesmo numero_pedido. */

/* Brasília é UTC-3 o ano inteiro (sem horário de verão desde 2019). */
export function hojeBrasilia(agoraMs = Date.now()) {
  return new Date(agoraMs - 3 * 3600000).toISOString().slice(0, 10);
}

/* N dias antes de uma data "AAAA-MM-DD" (meio-dia UTC: nunca cruza dia por fuso). Usado pra calcular o `de`
   padrão a partir do "hoje" de Brasília, nunca de `Date.now()` direto (isso cruzaria pro dia UTC errado
   perto da virada da meia-noite de Brasília). */
export function diasAntes(iso, dias) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}

export function dataIso(br) {
  const m = String(br || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/* Data de liberação escrita pelo Comercial na observação do pedido, ex.:
   "03/12/2026 - Fulano - Liberação de proposta". Os trechos vêm separados por "|".
   Sem ano, usa o da referência (e o anterior se a data ficaria mais de 31 dias no futuro). */
export function dataLiberacao(obs, refIso, inclusaoIso) {
  for (const trecho of String(obs || "").split(/[|\n]/)) {
    if (!/libera/i.test(trecho)) continue;
    /* "0?" no mês aceita o zero a mais ("03/012/2026"); "(?!\d)" impede ler só o começo de um número. */
    const m = trecho.match(/(\d{1,2})\/0?(\d{1,2})(?:\/(\d{2,4}))?(?!\d)/);
    if (!m) continue;
    const dia = Number(m[1]), mes = Number(m[2]);
    /* Sem ano, a base é o ano da inclusão do pedido: num pedido antigo, o ano de hoje dataria a venda errado. */
    let ano = m[3] ? Number(m[3].length === 2 ? "20" + m[3] : m[3]) : Number(String(inclusaoIso || refIso).slice(0, 4));
    const montar = (a) => `${a}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    const d = new Date(montar(ano) + "T12:00:00Z");
    if (Number.isNaN(d.getTime()) || d.getUTCDate() !== dia) continue;
    if (!m[3]) {
      if (inclusaoIso && new Date(inclusaoIso + "T12:00:00Z") - d > 31 * 86400000) {
        if (new Date(montar(ano + 1) + "T12:00:00Z") - new Date(refIso + "T12:00:00Z") <= 31 * 86400000) ano += 1;
      } else if (d - new Date(refIso + "T12:00:00Z") > 31 * 86400000) ano -= 1;
    }
    return montar(ano);
  }
  return null;
}

const texto = (s) => String(s ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();

/* Pedido do ListarPedidos → linha de crm_vendas + itens.
   Dia da venda: a liberação escrita na observação; sem ela, a inclusão do registro no Omie (a mesma data do
   relatório diário do Comercial). Liberação antes de inclusão - 31 dias, no futuro ou depois da nota é erro. */
export function montarVenda(pedido, hojeIso) {
  const c = pedido.cabecalho || {}, info = pedido.infoCadastro || {};
  const inclusao = dataIso(info.dInc) || hojeIso;
  const dias = (a, b) => (new Date(a + "T12:00:00Z") - new Date(b + "T12:00:00Z")) / 86400000;
  let liberacao = dataLiberacao(pedido.observacoes?.obs_venda, hojeIso, inclusao);
  /* Liberação já aconteceu e vem antes da nota: depois de hoje ou do faturamento é erro de digitação. */
  const faturado = dataIso(info.dFat);
  if (liberacao && (dias(inclusao, liberacao) > 31 || dias(liberacao, hojeIso) > 1 || (faturado && dias(liberacao, faturado) > 1))) liberacao = null;
  const data_venda = liberacao || inclusao, data_origem = liberacao ? "liberacao" : c.sequencial ? "parcial" : "inclusao";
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

/* Pedido do ListarPedidos em etapa "00" (Proposta Comercial) → linha de crm_propostas_omie (CRM › Fase 6A,
   issue #1554). Espelho só leitura: valor = soma dos itens com quantidade > 0 (mesma regra de montarVenda);
   data_emissao = inclusão do registro no Omie (dInc); data_alteracao = dAlt, quando existir. `convertida`/
   `data_conversao` NÃO entram aqui — são marcadas à parte, só quando o mesmo numero_pedido aparece depois
   como venda válida (ver index.ts). */
export function montarPropostaOmie(pedido, hojeIso) {
  const c = pedido.cabecalho || {}, info = pedido.infoCadastro || {};
  const itens = (pedido.det || []).filter((d) => (Number(d.produto?.quantidade) || 0) > 0);
  const valor_total = Math.round(itens.reduce((s, d) => s + (Number(d.produto?.valor_total) || 0), 0) * 100) / 100;
  return {
    codigo_pedido: Number(c.codigo_pedido), numero_pedido: String(c.numero_pedido || ""), etapa: String(c.etapa || ""),
    cancelado: info.cancelado === "S",
    data_emissao: dataIso(info.dInc) || hojeIso, data_alteracao: dataIso(info.dAlt),
    codigo_cliente: Number(c.codigo_cliente) || null,
    vendedor_codigo: Number(pedido.informacoes_adicionais?.codVend) || null,
    valor_total,
    atualizado_em: new Date().toISOString(),
  };
}

/* Uma venda conta uma vez, na data da venda, mesmo entregue em partes (como o Comercial lança).
   Todos os registros do mesmo numero_pedido recebem a melhor data do grupo: a liberação escrita; sem ela, a
   inclusão do primeiro envio parcial (criado na venda); sem os dois, a inclusão. Entre iguais, a mais antiga.
   Repetir a conta sobre o resultado não muda nada. */
const PESO = { liberacao: 3, parcial: 2, inclusao: 1 };
export function datasDaVenda(registros) {
  const melhor = new Map();
  for (const r of registros) {
    if (r.cancelado) continue;
    const m = melhor.get(r.numero_pedido);
    const p = PESO[r.data_origem] || 0, pm = m ? PESO[m.data_origem] || 0 : -1;
    if (p > pm || (p === pm && r.data_venda < m.data_venda)) melhor.set(r.numero_pedido, r);
  }
  return registros.map((r) => {
    const m = melhor.get(r.numero_pedido);
    return m ? { ...r, data_venda: m.data_venda, data_origem: m.data_origem } : r;
  });
}
