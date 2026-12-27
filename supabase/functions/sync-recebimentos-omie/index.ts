/* sync-recebimentos-omie — SÓ LÊ o contas a receber do Omie e grava em crm_recebimentos os títulos de vendas
   (com código de pedido de venda; OS e lançamento manual não têm). Tela CRM › Vendas e Metas. Nada é escrito no Omie.
   Body: { de?: "AAAA-MM-DD" (padrão: 3 dias atrás), pagina?: número }. Lê os títulos ALTERADOS desde `de`.
   Sem supabase-js: PostgREST via fetch. */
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
const pgH = (extra: Record<string, string> = {}) => ({
  apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", ...extra,
});
async function pg(caminho: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${caminho}`, init);
  if (!r.ok) throw new Error(`${caminho.split("?")[0]}: ${r.status} ${await r.text()}`);
  return r;
}
const dataIso = (br: unknown) => {
  const m = String(br || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
const br = (iso: string) => iso.split("-").reverse().join("/");
// Brasília é UTC-3 o ano inteiro (sem horário de verão desde 2019).
const hojeBrasilia = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
// N dias antes de uma data "AAAA-MM-DD" (meio-dia UTC: nunca cruza dia por fuso) — calcula o `de` padrão a
// partir do "hoje" de Brasília, nunca de `Date.now()` direto (cruzaria pro dia UTC errado perto da virada
// da meia-noite de Brasília). Mesma regra de supabase/functions/sync-vendas-omie/regras.mjs.
const diasAntes = (iso: string, dias: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
};

/* Autenticação (Fase 4, issue #1547) — mesmo padrão já em produção em boletos-avisos/index.ts e em
   sync-vendas-omie/index.ts:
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

  try {
    const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "desconhecido").split(",")[0].trim();
    const r = await pg("rpc/api_rate_check", {
      method: "POST", headers: pgH(),
      body: JSON.stringify({ p_bucket: "sync-recebimentos-omie", p_ip: ip, p_max_ip: 20, p_max_global: 40, p_janela_s: 600 }),
    });
    if ((await r.json()) !== "ok") return json({ error: "Muitas sincronizações em pouco tempo. Aguarde alguns minutos." }, 429);
  } catch (e) {
    console.warn("[sync-recebimentos-omie] limite de taxa indisponível", e);
    return json({ error: "Sincronização temporariamente indisponível (verificação de segurança)." }, 503);
  }

  const inicio = Date.now();
  let total = pagina, lidos = 0, gravados = 0;
  try {
    while (pagina <= total && Date.now() - inicio < 120000) {
      const res = await fetch("https://app.omie.com.br/api/v1/financas/contareceber/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ call: "ListarContasReceber", app_key: OMIE_KEY, app_secret: OMIE_SECRET, param: [{
          pagina, registros_por_pagina: 500, apenas_importado_api: "N",
          filtrar_por_data_de: br(de), filtrar_por_data_ate: br(hoje), filtrar_apenas_alteracao: "S",
        }] }),
      });
      const r = (await res.json().catch(() => ({}))) as any;
      if (r.faultstring) {
        if (/não existem registros/i.test(r.faultstring)) { total = 0; break; }
        throw new Error(r.faultstring);
      }
      if (!res.ok) throw new Error(`Omie HTTP ${res.status}`);
      total = r.total_de_paginas || 0;
      const titulos: any[] = r.conta_receber_cadastro || [];
      lidos += titulos.length;
      const linhas = titulos.filter((t) => t.nCodPedido && t.numero_pedido && t.codigo_lancamento_omie).map((t) => ({
        codigo_titulo: Number(t.codigo_lancamento_omie),
        numero_pedido: String(t.numero_pedido),
        parcela: String(t.numero_parcela || ""),
        situacao: String(t.status_titulo || ""),
        valor: Number(t.valor_documento) || 0,
        vencimento: dataIso(t.data_vencimento),
        // Adiantamento do cliente: vira também a parcela baixada da nota, e a tela não pode somar os dois.
        adiantamento: t.id_origem === "ADVR",
        atualizado_em: new Date().toISOString(),
      }));
      if (linhas.length) {
        await pg("crm_recebimentos?on_conflict=codigo_titulo", {
          method: "POST", headers: pgH({ Prefer: "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify(linhas),
        });
      }
      gravados += linhas.length;
      pagina++;
    }
    const proximaPagina = pagina <= total ? pagina : null;
    // Sem `de` (cron), a própria função chama a página seguinte; quem passa `de` segue proximaPagina.
    if (proximaPagina && !corpo.de && proximaPagina <= 100) {
      (globalThis as any).EdgeRuntime?.waitUntil(fetch(`${SUPABASE_URL}/functions/v1/sync-recebimentos-omie`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json", apikey: req.headers.get("apikey") || "", Authorization: req.headers.get("authorization") || "",
          // Sem isso a página 2+ do cron cairia no 401 (Fase 4, issue #1547).
          "x-cron-secret": req.headers.get("x-cron-secret") || "",
        },
        body: JSON.stringify({ pagina: proximaPagina }),
      }).catch((e) => console.error("[sync-recebimentos-omie] continuação falhou", e)));
    }
    return json({ lidos, gravados, proximaPagina });
  } catch (e) {
    console.error("[sync-recebimentos-omie]", e);
    return json({ error: (e as Error).message, lidos, gravados, proximaPagina: pagina }, 500);
  }
});
