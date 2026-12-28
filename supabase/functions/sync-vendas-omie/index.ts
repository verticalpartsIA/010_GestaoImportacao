/* sync-vendas-omie — SÓ LÊ do Omie e grava em crm_vendas / crm_venda_itens e nos caches de cliente, produto e vendedor.
   Tela CRM › Vendas e Metas. Também grava, no mesmo laço de páginas e sem nenhuma chamada extra ao Omie, o
   espelho de propostas comerciais (etapa "00") em crm_propostas_omie — CRM › Fase 6A, issue #1554.
   Nada é escrito no Omie.
   Body: { de?: "AAAA-MM-DD" (padrão: 3 dias atrás), pagina?: número }. Lê os pedidos ALTERADOS desde `de`.
   Responde `proximaPagina` quando o tempo acaba antes do fim: chame de novo com ela.
   Sem `de` (leitura agendada), a própria função chama a página seguinte: o cron não lê a resposta.
   Sem supabase-js (import remoto já derrubou produção): PostgREST via fetch. */
import { aplicarVinculo, datasDaVenda, montarVenda, montarPropostaOmie, vinculoDoPedido, propostasOmieFaltantes, hojeBrasilia, diasAntes } from "./regras.mjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = (() => {
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}")["default"] as string; } catch { return ""; }
})() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const OMIE_KEY = Deno.env.get("OMIE_API_KEY") || "";
const OMIE_SECRET = Deno.env.get("OMIE_API_SECRET") || "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const pgH = (extra: Record<string, string> = {}) => ({
  apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", ...extra,
});
async function pg(caminho: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${caminho}`, init);
  if (!r.ok) throw new Error(`${caminho.split("?")[0]}: ${r.status} ${await r.text()}`);
  return r;
}
async function pgTodas<T>(caminho: string): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const linhas = (await (await pg(caminho, { headers: pgH({ Range: `${de}-${de + 999}` }) })).json()) as T[];
    out.push(...linhas);
    if (linhas.length < 1000) return out;
  }
}
async function pgUpsert(tabela: string, linhas: unknown[], conflito: string) {
  if (!linhas.length) return;
  await pg(`${tabela}?on_conflict=${conflito}`, {
    method: "POST", headers: pgH({ Prefer: "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify(linhas),
  });
}

async function omie(endpoint: string, call: string, param: Record<string, unknown>): Promise<any> {
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const res = await fetch(`https://app.omie.com.br/api/v1/${endpoint}/`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ call, app_key: OMIE_KEY, app_secret: OMIE_SECRET, param: [param] }),
    });
    const data = (await res.json().catch(() => ({}))) as any;
    const fault: string = data?.faultstring || "";
    if (fault) {
      const m = fault.match(/Aguarde (\d+) segundos/i);
      if (/redundante/i.test(fault) && m && tentativa < 2) { await sleep((Number(m[1]) + 1) * 1000); continue; }
      throw new Error(fault);
    }
    if (!res.ok) throw new Error(`Omie HTTP ${res.status}`);
    return data;
  }
  throw new Error("Omie: tentativas esgotadas");
}

const br = (iso: string) => iso.split("-").reverse().join("/");

/* Autenticação (Fase 4, issue #1547) — mesmo padrão já em produção em boletos-avisos/index.ts:
   1) cron: header x-cron-secret conferido por public.segredo_valido (já existente).
   2) tela: Authorization: Bearer <JWT do usuário>, conferido em /auth/v1/user; o e-mail precisa passar em
      public.crm_gestor_email (ativo em public.perfis + cadastrado em public.crm_gestores).
   Sem nenhum dos dois (inclusive só a chave pública, sem JWT de usuário) = null (401). JWT válido mas e-mail
   fora da gestão = { modo: "negado" } (403). api_rate_check continua como 2ª camada de defesa. */
async function autenticar(req: Request): Promise<{ modo: "cron" } | { modo: "gestao"; email: string } | { modo: "negado" } | null> {
  const segredo = req.headers.get("x-cron-secret") || "";
  if (segredo) {
    try {
      const r = await pg("rpc/segredo_valido", { method: "POST", headers: pgH(), body: JSON.stringify({ p_nome: "cron_secret", p_valor: segredo }) });
      if ((await r.json()) === true) return { modo: "cron" };
    } catch (_) { /* cai no 401 abaixo */ }
    return null;
  }
  const bearer = req.headers.get("authorization") || "";
  if (!/^Bearer\s+\S+/i.test(bearer)) return null;
  try {
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: bearer, apikey: SERVICE_KEY } });
    if (!u.ok) return null;
    const email = String((await u.json())?.email || "").toLowerCase();
    if (!email) return null;
    const g = await pg("rpc/crm_gestor_email", { method: "POST", headers: pgH(), body: JSON.stringify({ p_email: email }) });
    if ((await g.json()) === true) return { modo: "gestao", email };
    return { modo: "negado" };
  } catch (_) { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  if (!SERVICE_KEY || !OMIE_KEY || !OMIE_SECRET) return json({ error: "Credenciais não configuradas" }, 500);

  const auth = await autenticar(req);
  if (!auth) return json({ error: "Não autorizado." }, 401);
  if (auth.modo === "negado") return json({ error: "Acesso restrito à gestão." }, 403);

  const corpo = (await req.json().catch(() => ({}))) as { de?: string; pagina?: number };
  const hoje = hojeBrasilia();
  let de = /^\d{4}-\d{2}-\d{2}$/.test(corpo.de || "") ? corpo.de! : diasAntes(hoje, 3);
  if (de < "2025-01-01") de = "2025-01-01";
  let pagina = Math.max(1, Number(corpo.pagina) || 1);
  const paginaInicial = pagina;

  try {
    const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "desconhecido").split(",")[0].trim();
    const r = await pg("rpc/api_rate_check", {
      method: "POST", headers: pgH(),
      body: JSON.stringify({ p_bucket: "sync-vendas-omie", p_ip: ip, p_max_ip: 30, p_max_global: 60, p_janela_s: 600 }),
    });
    if ((await r.json()) !== "ok") return json({ error: "Muitas sincronizações em pouco tempo. Aguarde alguns minutos." }, 429);
  } catch (e) {
    console.warn("[sync-vendas-omie] limite de taxa indisponível", e);
    return json({ error: "Sincronização temporariamente indisponível (verificação de segurança)." }, 503);
  }

  const inicio = Date.now();
  const tempoOk = () => Date.now() - inicio < 90000;
  const erros: string[] = [];
  let lidos = 0, vendas = 0, total = pagina, falhasNumero = 0;

  try {
    while (pagina <= total && tempoOk()) {
      let r: any;
      try {
        r = await omie("produtos/pedido", "ListarPedidos", {
          pagina, registros_por_pagina: 50, apenas_importado_api: "N",
          filtrar_por_data_de: br(de), filtrar_por_data_ate: br(hoje), filtrar_apenas_alteracao: "S",
        });
      } catch (e) {
        if (/não existem registros/i.test((e as Error).message)) { total = 0; break; }
        throw e;
      }
      total = r.total_de_paginas || 1;
      const pedidos: any[] = r.pedido_venda_produto || [];
      lidos += pedidos.length;
      // Proposta com envio parcial: busca os outros registros do mesmo número, que podem não ter sido alterados.
      const parciais = [...new Set(pedidos.filter((p) => p.cabecalho?.sequencial).map((p) => Number(p.cabecalho?.numero_pedido)))];
      const vistos = new Set(pedidos.map((p) => Number(p.cabecalho?.codigo_pedido)));
      for (const n of parciais) {
        if (falhasNumero >= 3) break; // o Omie bloqueia a API depois de ~10 erros seguidos
        try {
          const x = await omie("produtos/pedido", "ListarPedidos", {
            pagina: 1, registros_por_pagina: 100, apenas_importado_api: "N", numero_pedido_de: n, numero_pedido_ate: n,
          });
          for (const p of x.pedido_venda_produto || []) {
            const cod = Number(p.cabecalho?.codigo_pedido);
            if (Number(p.cabecalho?.numero_pedido) === n && !vistos.has(cod)) { vistos.add(cod); pedidos.push(p); }
          }
          falhasNumero = 0;
        } catch (e) { falhasNumero++; erros.push(`pedido ${n}: ${(e as Error).message}`); }
      }
      // Dedupe por codigo_pedido ANTES de montar qualquer upsert desta página — achado real (26/12/2026,
      // issue #1559, carga retroativa de 60 dias): com uma janela de `filtrar_por_data_de` bem mais larga
      // que o cron normal (3 dias), o próprio `ListarPedidos` do Omie devolveu o mesmo `codigo_pedido` duas
      // vezes na mesma página, e um upsert em lote com a chave repetida no payload dá erro do Postgres
      // ("ON CONFLICT DO UPDATE command cannot affect row a second time") — igual ao já corrigido em
      // sync-importacao-varejo-fornecedor/index.ts. Mantém só a última ocorrência (mesmo codigo_pedido =
      // mesmo pedido; não há "mais recente" real para decidir entre as duas, qualquer uma serve).
      {
        const porCodigo = new Map<number, any>();
        for (const p of pedidos) porCodigo.set(Number(p.cabecalho?.codigo_pedido), p);
        pedidos.length = 0;
        pedidos.push(...porCodigo.values());
      }
      const numeros = [...new Set(pedidos.map((p) => String(p.cabecalho?.numero_pedido || "").replace(/\D/g, "")).filter(Boolean))];
      const gravadas: any[] = numeros.length
        ? await pgTodas<any>(`crm_vendas?select=codigo_pedido,numero_pedido,cancelado,data_venda,data_origem&numero_pedido=in.(${numeros.join(",")})&order=codigo_pedido`)
        : [];
      const atuais = new Set(gravadas.map((l) => Number(l.codigo_pedido)));
      // CRM › Fase 6A (issue #1554): propostas comerciais do Omie (etapa "00"), do MESMO lote de pedidos já
      // lido acima — zero chamadas novas ao Omie. Não interfere no filtro de `montadas` logo abaixo.
      const propostasEtapa00 = pedidos.filter((p) => String(p.cabecalho?.etapa) === "00").map((p) => montarPropostaOmie(p, hoje));
      if (propostasEtapa00.length) await pgUpsert("crm_propostas_omie", propostasEtapa00, "codigo_pedido");
      // Proposta (etapa 00) não é venda; só atualiza se o pedido já tinha sido gravado e voltou para ela.
      const montadas = pedidos
        .filter((p) => String(p.cabecalho?.etapa) !== "00" || atuais.has(Number(p.cabecalho?.codigo_pedido)))
        .map((p) => ({ ...montarVenda(p, hoje), vinculo: vinculoDoPedido(p) }));
      // Pedido que entrega, repete ou refaz outra proposta: a venda conta uma vez, no mês da original. As originais
      // vêm do banco; as que estão nesta mesma página valem como lidas agora.
      const citadas = [...new Set(montadas.flatMap((m) => m.vinculo.citadas))];
      const originais = new Map<number, any>();
      if (citadas.length) {
        const buscar = async (nums: string[]) => {
          for (const l of await pgTodas<any>(`crm_vendas?select=codigo_pedido,numero_pedido,etapa,cancelado,devolvido,data_venda,codigo_cliente,valor_total,numero_origem,fora_motivo&numero_pedido=in.(${nums.join(",")})&order=codigo_pedido`)) {
            originais.set(Number(l.codigo_pedido), l);
          }
          for (const m of montadas) {
            if (!nums.includes(m.venda.numero_pedido)) continue;
            // A marca de "só entrega" sai do próprio pedido, porque a venda desta página ainda não passou pelo vínculo.
            originais.set(m.venda.codigo_pedido, m.vinculo.soEntrega
              ? { ...m.venda, fora_motivo: "entrega", numero_origem: m.vinculo.citadas[0] || null } : m.venda);
          }
        };
        await buscar(citadas);
        // A citada pode ser só a entrega de uma terceira: busca também essa venda.
        const segundas = [...new Set([...originais.values()].filter((l) => l.fora_motivo && l.numero_origem).map((l) => String(l.numero_origem)))]
          .filter((n) => !citadas.includes(n));
        if (segundas.length) await buscar(segundas);
      }
      const porNumero = new Map<string, any[]>();
      for (const l of originais.values()) porNumero.set(l.numero_pedido, (porNumero.get(l.numero_pedido) || []).concat(l));
      for (const m of montadas) m.venda = aplicarVinculo(m.venda, m.vinculo, porNumero);
      // Todos os registros do mesmo número ficam na data da venda (os lidos agora e os já gravados).
      const lidas = new Set(montadas.map((m) => m.venda.codigo_pedido));
      const antigas = gravadas.filter((g) => !lidas.has(Number(g.codigo_pedido)));
      const datas = datasDaVenda([...montadas.map((m) => m.venda), ...antigas]);
      await pgUpsert("crm_vendas", datas.slice(0, montadas.length), "codigo_pedido");
      for (const [i, d] of datas.slice(montadas.length).entries()) {
        if (d.data_venda === antigas[i].data_venda && d.data_origem === antigas[i].data_origem) continue;
        await pg(`crm_vendas?codigo_pedido=eq.${d.codigo_pedido}`, {
          method: "PATCH", headers: pgH({ Prefer: "return=minimal" }),
          body: JSON.stringify({ data_venda: d.data_venda, data_origem: d.data_origem }),
        });
      }
      if (montadas.length) {
        // Troca os itens numa única transação no banco (RPC crm_substituir_venda_itens): sem isso, um
        // timeout entre o DELETE e o INSERT deixava o pedido gravado sem nenhum item.
        await pg("rpc/crm_substituir_venda_itens", {
          method: "POST", headers: pgH({ Prefer: "return=minimal" }),
          body: JSON.stringify({ p_codigos: montadas.map((m) => m.venda.codigo_pedido), p_itens: montadas.flatMap((m) => m.itens) }),
        });
      }
      // CRM › Fase 6A (issue #1554): pedido que virou venda válida (não cancelada) fecha a proposta Omie
      // correspondente (mesmo numero_pedido) em crm_propostas_omie, quando ela ainda estava aberta — o funil
      // de conversão enxerga na hora, sem esperar o próximo sync varrer a etapa "00" de novo.
      const vendidas = datas.slice(0, montadas.length).filter((d) => !d.cancelado);
      const numerosVendidos = [...new Set(vendidas.map((d) => d.numero_pedido))];
      if (numerosVendidos.length) {
        // Achado real (27/12/2026, issue #1559, achado 5a): pedido entregue de uma vez só (sem parcial) que
        // pulou direto da etapa "00" pra uma posterior entre duas leituras deste sync nunca ganhava linha em
        // crm_propostas_omie — a venda ficava certa em crm_vendas, mas sumia do funil de Propostas &
        // Conversão (nenhuma proposta pra marcar convertida). Antes do PATCH abaixo, garante que a proposta
        // existe, usando o PRÓPRIO pedido já lido nesta página (sem chamada nova ao Omie).
        const existentesNumeros = (
          await pgTodas<{ numero_pedido: string }>(`crm_propostas_omie?select=numero_pedido&numero_pedido=in.(${numerosVendidos.join(",")})`)
        ).map((l) => l.numero_pedido);
        const faltantes = propostasOmieFaltantes(pedidos, vendidas, existentesNumeros, hoje);
        if (faltantes.length) await pgUpsert("crm_propostas_omie", faltantes, "codigo_pedido");
      }
      for (const numero of numerosVendidos) {
        const dataConversao = vendidas.find((d) => d.numero_pedido === numero)!.data_venda;
        await pg(`crm_propostas_omie?numero_pedido=eq.${encodeURIComponent(String(numero))}&convertida=eq.false`, {
          method: "PATCH", headers: pgH({ Prefer: "return=minimal" }),
          body: JSON.stringify({ convertida: true, data_conversao: dataConversao }),
        });
      }
      vendas += montadas.length;
      pagina++;
    }

    const proximaPagina = pagina <= total ? pagina : null;

    // Cadastros que faltam (cliente → nome e UF; produto → família). Uma única consulta no banco (RPC
    // crm_ids_faltantes) no lugar dos 5 full-table scans de antes; depois, 1 consulta ao Omie por id.
    const faltantes = (await (await pg("rpc/crm_ids_faltantes", { method: "POST", headers: pgH(), body: "{}" })).json()) as
      { clientes: number[]; produtos: number[] };
    const clientes = (faltantes.clientes || []).map(Number);
    const produtos = (faltantes.produtos || []).map(Number);
    let falhas = 0;
    const resolver = async (ids: number[], fn: (id: number) => Promise<void>) => {
      let feitos = 0;
      for (const id of ids) {
        // O Omie bloqueia a API inteira depois de ~10 erros seguidos: para muito antes disso.
        if (falhas >= 3 || Date.now() - inicio > 130000) break;
        try { await fn(id); falhas = 0; feitos++; }
        catch (e) { falhas++; erros.push((e as Error).message); }
      }
      return ids.length - feitos;
    };
    // Refresh completo de crm_vendedores (todas as páginas, não só a 1ª): o RLS do modo vendedor depende do
    // e-mail cadastrado lá, então um e-mail preenchido/alterado/removido no Omie precisa chegar aqui. Roda
    // no início de um ciclo de leitura (paginaInicial === 1) e também ao concluí-lo (!proximaPagina), pra
    // cobrir tanto a chamada isolada de teste quanto o cron encadeado por várias páginas.
    if (paginaInicial === 1 || !proximaPagina) {
      let vPagina = 1, vTotal = 1, vFalhas = 0;
      while (vPagina <= vTotal && vFalhas < 3 && Date.now() - inicio < 130000) {
        try {
          const r = await omie("geral/vendedores", "ListarVendedores", { pagina: vPagina, registros_por_pagina: 100, apenas_importado_api: "N" });
          vTotal = r.total_de_paginas || 1;
          await pgUpsert("crm_vendedores", (r.cadastro || []).map((v: any) => ({
            codigo: Number(v.codigo), nome: String(v.nome || "").trim(), email: String(v.email || "").trim().toLowerCase() || null,
          })), "codigo");
          vFalhas = 0;
          vPagina++;
        } catch (e) { vFalhas++; erros.push(`vendedores pág ${vPagina}: ${(e as Error).message}`); }
      }
    }
    const clientesPendentes = await resolver(clientes, async (id) => {
      const c = await omie("geral/clientes", "ConsultarCliente", { codigo_cliente_omie: id });
      await pgUpsert("crm_clientes", [{ codigo: id, nome: String(c.nome_fantasia || c.razao_social || "").trim(), uf: String(c.estado || "").trim() || null }], "codigo");
    });
    const produtosPendentes = await resolver(produtos, async (id) => {
      const p = await omie("geral/produtos", "ConsultarProduto", { codigo_produto: id });
      await pgUpsert("crm_produtos", [{ codigo_produto: id, familia: String(p.descricao_familia || "").trim() || null }], "codigo_produto");
    });
    // "Atualizado em" só muda quando a leitura chega ao fim.
    if (!proximaPagina) await pgUpsert("crm_sync", [{ id: 1, atualizado_em: new Date().toISOString() }], "id");
    else if (!corpo.de && proximaPagina <= 100) {
      (globalThis as any).EdgeRuntime?.waitUntil(fetch(`${SUPABASE_URL}/functions/v1/sync-vendas-omie`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json", apikey: req.headers.get("apikey") || "", Authorization: req.headers.get("authorization") || "",
          // Sem isso a página 2+ do cron cairia no 401: a auto-continuação é uma nova chamada HTTP, que
          // precisa do mesmo segredo da primeira (Fase 4, issue #1547).
          "x-cron-secret": req.headers.get("x-cron-secret") || "",
        },
        body: JSON.stringify({ pagina: proximaPagina }),
      }).catch((e) => console.error("[sync-vendas-omie] continuação falhou", e)));
    }

    return json({
      lidos, vendas, proximaPagina,
      pendentes: { clientes: clientesPendentes, produtos: produtosPendentes }, erros: erros.slice(0, 5),
    });
  } catch (e) {
    console.error("[sync-vendas-omie]", e);
    return json({ error: (e as Error).message, lidos, vendas, proximaPagina: pagina }, 500);
  }
});
