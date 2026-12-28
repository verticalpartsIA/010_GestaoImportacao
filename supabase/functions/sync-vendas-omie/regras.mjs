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

const itensValidos = (pedido) => (pedido.det || []).filter((d) => (Number(d.produto?.quantidade) || 0) > 0);
const textosDoPedido = (pedido) => String(pedido.observacoes?.obs_venda || "") + "|" + String(pedido.informacoes_adicionais?.dados_adicionais_nf || "");

/* "permuta" ou "permutas", sem pegar "permutação" (o \b do JavaScript não trata "ç" como letra). */
const PERMUTA = /\bpermutas?(?![a-zà-ú])/i;

/* Como a venda é paga, só pelo que o próprio pedido diz:
   - "permuta": o texto fala em permuta e nada é cobrado;
   - "parte_permuta": fala em permuta e também há cobrança; `permuta_valor` vem do "Permuta: R$ ..." escrito, sem cortar.
     Esse valor é da proposta inteira, e aqui se vê um envio só: quem decide se cobre tudo é a tela, com a soma dos
     envios (`seloPagamento` e `permuta`, em src/crm-metas-calc.js);
   - "sem_cobranca": todos os itens em "não gerar financeiro" e nenhuma palavra sobre o motivo;
   - nulo: cobrança normal. */
export function pagamentoDoPedido(pedido, valorTotal) {
  const itens = itensValidos(pedido), t = textosDoPedido(pedido);
  const semCobranca = itens.length > 0 && itens.every((d) => d.inf_adic?.nao_gerar_financeiro === "S");
  if (!PERMUTA.test(t)) return { pagamento: semCobranca ? "sem_cobranca" : null, permuta_valor: null };
  if (semCobranca) return { pagamento: "permuta", permuta_valor: valorTotal };
  const m = t.match(/\bpermutas?(?![a-zà-ú])[^|\d]{0,20}R\$\s*([\d.]+(?:,\d{1,2})?)/i);
  const valor = m ? Number(m[1].replace(/\./g, "").replace(",", ".")) || null : null;
  return { pagamento: "parte_permuta", permuta_valor: valor };
}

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
  const valor_total = Math.round(itens.reduce((s, x) => s + x.valor_total, 0) * 100) / 100;
  return {
    venda: {
      codigo_pedido: Number(c.codigo_pedido), numero_pedido: String(c.numero_pedido || ""), etapa: String(c.etapa || ""),
      cancelado: info.cancelado === "S", devolvido: info.devolvido === "S",
      data_venda, data_origem,
      codigo_cliente: Number(c.codigo_cliente) || null,
      vendedor_codigo: Number(pedido.informacoes_adicionais?.codVend) || null,
      valor_total,
      numero_origem: null, fora_motivo: null,
      ...pagamentoDoPedido(pedido, valor_total),
      atualizado_em: new Date().toISOString(),
    },
    itens,
  };
}

/* Uma venda pode virar mais de um pedido no Omie: o do faturamento, o da entrega e o que substitui uma nota
   cancelada ou devolvida. Aqui se lê o que o próprio pedido diz sobre isso; quem decide é `aplicarVinculo`.
   - soEntrega: todos os itens marcados no Omie como "não gerar financeiro" (a cobrança está em outro pedido).
     Exceção: venda direta (CFOP x.101, x.102, x.107 ou x.108) que não cita outra proposta e que ou fala em permuta
     ou é toda de equipamento (categoria 1.01.90). Essa é a própria venda, paga em permuta, e conta.
   - citadas: números de outras propostas escritos no contrato, nos dados da nota ou na observação, do menor
     para o maior (a mais antiga é a venda original). */
export function vinculoDoPedido(pedido) {
  const info = pedido.informacoes_adicionais || {}, obs = String(pedido.observacoes?.obs_venda || "");
  const nota = String(info.dados_adicionais_nf || ""), proprio = String(pedido.cabecalho?.numero_pedido || "");
  const itens = itensValidos(pedido);
  const citadas = new Set(String(info.numero_contrato || "").match(/\b\d{5}\b/g) || []);
  for (const m of (obs + "|" + nota).matchAll(/proposta[^|\d]{0,40}(\d{5})(?!\d)(?:\s*\/\s*(\d{5})(?!\d))?/gi)) {
    citadas.add(m[1]);
    if (m[2]) citadas.add(m[2]);
  }
  citadas.delete(proprio);
  const semCobranca = itens.length > 0 && itens.every((d) => d.inf_adic?.nao_gerar_financeiro === "S");
  const vendaDireta = !citadas.size && itens.every((d) => /^[56]\.10[1278]$/.test(String(d.produto?.cfop || "")))
    && (PERMUTA.test(obs + "|" + nota) || itens.every((d) => d.inf_adic?.codigo_categoria_item === "1.01.90"));
  return {
    soEntrega: semCobranca && !vendaDireta,
    citadas: [...citadas].sort((a, b) => Number(a) - Number(b)),
    simplesFaturamento: itens.length > 0 && itens.every((d) => /^[56]\.922$/.test(String(d.produto?.cfop || ""))),
    substitui: /substitui/i.test(obs + "|" + nota),
    citaEntrega: /referente a entrega/i.test(obs),
  };
}

/* Conta cada venda uma vez, no mês da proposta original. `porNumero`: Map numero_pedido → registros de crm_vendas.
   - só entrega: fora da conta (fora_motivo = "entrega");
   - original cancelada ou devolvida: a nova vale, com a data da original;
   - original ainda válida, e a nova é o simples faturamento dela ou a substitui, com valor até 2% diferente:
     fora da conta (fora_motivo = "repetida");
   - original válida e a nova é entrega de outra parte da venda: vale, com a data da original;
   - a citada só entrega (o pagamento cita o número do pedido de entrega dele): a nova é a venda e vale, com a data
     da citada. Se a entrega aponta para outra venda que conta, quem se compara é essa outra.
   Citar outra proposta sem nenhum desses sinais não muda nada: o Comercial copia o texto de propostas antigas. */
export function aplicarVinculo(venda, vinculo, porNumero) {
  if (vinculo.soEntrega) return { ...venda, numero_origem: vinculo.citadas[0] || null, fora_motivo: "entrega" };
  const total = (l) => l.reduce((s, r) => s + (Number(r.valor_total) || 0), 0);
  for (const numero of vinculo.citadas) {
    const originais = (porNumero.get(numero) || []).filter((r) => !["00", "10"].includes(String(r.etapa)));
    if (!originais.length) continue;
    const validas = originais.filter((r) => !r.cancelado && !r.devolvido);
    let vivas = validas.filter((r) => !r.fora_motivo);
    if (validas.length && !vivas.length) {
      const outra = validas.map((r) => r.numero_origem).find((n) => n && n !== venda.numero_pedido);
      vivas = (porNumero.get(outra) || []).filter((r) => !["00", "10"].includes(String(r.etapa)) && !r.cancelado && !r.devolvido && !r.fora_motivo);
    }
    const mesmoCliente = originais.some((r) => Number(r.codigo_cliente) === Number(venda.codigo_cliente));
    const data = originais.map((r) => r.data_venda).sort()[0];
    const comData = data < venda.data_venda
      ? { ...venda, numero_origem: numero, data_venda: data, data_origem: "original" } : { ...venda, numero_origem: numero };
    if (!vivas.length && validas.length) {
      if (mesmoCliente && (vinculo.simplesFaturamento || vinculo.substitui || vinculo.citaEntrega)) return comData;
    } else if (!vivas.length) {
      if (mesmoCliente || Math.abs(total(originais) - venda.valor_total) <= 1) return comData;
    } else if (vinculo.simplesFaturamento || vinculo.substitui) {
      if (Math.abs(total(vivas) - venda.valor_total) <= total(vivas) * 0.02) return { ...venda, numero_origem: numero, fora_motivo: "repetida" };
    } else if (vinculo.citaEntrega && mesmoCliente) return comData;
  }
  return venda;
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

/* Backfill de propostas que nunca ganharam o espelho em crm_propostas_omie antes de virar venda (issue
   #1559, achado 5a: pedido entregue de uma vez só, sem parcial, que pulou direto da etapa "00" para uma
   posterior entre duas leituras do sync — nunca foi lido como etapa "00" por este sync, então sua conversão
   nunca aparecia no funil de Propostas & Conversão, mesmo a venda estando certa em crm_vendas). Dado o
   conjunto de pedidos já lidos nesta página (sem chamada nova ao Omie), as vendas confirmadas (não
   canceladas) e os números já existentes em crm_propostas_omie, devolve 1 linha pronta para inserir por
   número que ainda falta, já com convertida=true e a data de conversão da venda. */
export function propostasOmieFaltantes(pedidos, vendidas, numerosExistentes, hojeIso) {
  const existentes = new Set(numerosExistentes);
  const porNumero = new Map();
  for (const p of pedidos) {
    const n = String(p.cabecalho?.numero_pedido || "");
    if (n && !porNumero.has(n)) porNumero.set(n, p);
  }
  const vendaPorNumero = new Map();
  for (const v of vendidas || []) if (!vendaPorNumero.has(v.numero_pedido)) vendaPorNumero.set(v.numero_pedido, v);
  return [...vendaPorNumero.keys()]
    .filter((n) => !existentes.has(n) && porNumero.has(n))
    .map((n) => ({
      ...montarPropostaOmie(porNumero.get(n), hojeIso),
      convertida: true,
      data_conversao: vendaPorNumero.get(n).data_venda,
    }));
}

/* Uma venda conta uma vez, na data da venda, mesmo entregue em partes (como o Comercial lança).
   Todos os registros do mesmo numero_pedido recebem a melhor data do grupo: a da proposta original (quando esta
   refaz ou entrega outra, ver `aplicarVinculo`); a liberação escrita; sem ela, a
   inclusão do primeiro envio parcial (criado na venda); sem os dois, a inclusão. Entre iguais, a mais antiga.
   Repetir a conta sobre o resultado não muda nada. */
const PESO = { original: 4, liberacao: 3, parcial: 2, inclusao: 1 };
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
