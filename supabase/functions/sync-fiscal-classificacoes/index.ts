/* sync-fiscal-classificacoes — SÓ LÊ a tabela oficial de classificação tributária do IBS/CBS (CST × cClassTrib) da
   calculadora de tributos da Receita Federal (dados abertos) e grava em fiscal_classificacoes. Fiscal & Reforma,
   fase 2 (docs/modulos/05_financeiro_precos.md, 5.7). Pedido do Gelson (02/01/2027): consultar a API da Receita,
   mostrar no hub e, se preciso, agendar uma consulta diária.
   Não verificado: os caminhos e o formato da resposta (a documentação pública não lista os dados abertos e esta
   sessão não alcança o site). Tenta a lista geral; se não houver, lista as situações tributárias e pede a
   classificação de cada uma. Base trocável pela variável FISCAL_CALC_BASE, sem mexer no código.
   Chamada: cron (x-cron-secret) ou tela (JWT de quem passa em fiscal_reforma_email_permitido). Nada é escrito fora do hub. */
import { classificacoes } from "./regras.mjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = (() => {
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}")["default"] as string; } catch { return ""; }
})() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const BASE = (Deno.env.get("FISCAL_CALC_BASE") || "https://consumo.tributos.gov.br/servico/calcular-tributosconsumo/api").replace(/\/$/, "");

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
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${caminho}`, { headers: pgH(), ...init });
  if (!r.ok) throw new Error(`${caminho.split("?")[0]}: ${r.status} ${await r.text()}`);
  return r;
}
const rpc = async (nome: string, body: unknown) => (await pg(`rpc/${nome}`, { method: "POST", body: JSON.stringify(body) })).json();

async function autorizado(req: Request): Promise<boolean> {
  const segredo = req.headers.get("x-cron-secret") || "";
  try {
    if (segredo) return (await rpc("segredo_valido", { p_nome: "cron_secret", p_valor: segredo })) === true;
    const bearer = req.headers.get("authorization") || "";
    if (!/^Bearer\s+\S+/i.test(bearer)) return false;
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: bearer, apikey: SERVICE_KEY } });
    if (!u.ok) return false;
    const email = String((await u.json())?.email || "").toLowerCase();
    return !!email && (await rpc("fiscal_reforma_email_permitido", { p_email: email })) === true;
  } catch (e) {
    console.warn("[sync-fiscal-classificacoes] autenticação indisponível", e);
    return false;
  }
}

async function get(caminho: string): Promise<any> {
  const r = await fetch(`${BASE}${caminho}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${caminho.split("?")[0]}: HTTP ${r.status}`);
  return r.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  if (!SERVICE_KEY) return json({ error: "Credenciais não configuradas" }, 500);
  if (!(await autorizado(req))) return json({ error: "Não autorizado." }, 401);

  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  const r = await pg("fiscal_sync", { method: "POST", headers: pgH({ Prefer: "return=representation" }), body: JSON.stringify({ fonte: "classificacoes", detalhe: { base: BASE } }) });
  const execucao = (await r.json())[0].id;
  const tentativas: string[] = [];
  try {
    let versao: unknown = null;
    try { versao = await get("/calculadora/dados-abertos/versao"); } catch (e) { tentativas.push(String((e as Error).message)); }
    let linhas: any[] = [];
    try {
      linhas = classificacoes(await get(`/calculadora/dados-abertos/classificacoes-tributarias/cbs-ibs?data=${hoje}`));
    } catch (e) { tentativas.push(String((e as Error).message)); }
    if (!linhas.length) {
      const situacoes = await get(`/calculadora/dados-abertos/situacoes-tributarias/cbs-ibs?data=${hoje}`);
      const lista: any[] = Array.isArray(situacoes) ? situacoes : situacoes?.situacoes || situacoes?.itens || [];
      for (const s of lista) {
        const id = s.id ?? s.codigo ?? s.cst;
        const cst = String(s.cst ?? s.codigo ?? "");
        if (id == null) continue;
        linhas.push(...classificacoes(await get(`/calculadora/dados-abertos/classificacoes-tributarias/${encodeURIComponent(String(id))}?data=${hoje}`), cst || null));
      }
    }
    if (!linhas.length) throw new Error("A calculadora não devolveu nenhuma classificação.");
    const unicas = [...new Map(linhas.map((l) => [`${l.cst}|${l.cclasstrib}`, { ...l, atualizado_em: new Date().toISOString() }])).values()];
    for (let i = 0; i < unicas.length; i += 500) {
      await pg("fiscal_classificacoes?on_conflict=cst,cclasstrib", {
        method: "POST", headers: pgH({ Prefer: "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify(unicas.slice(i, i + 500)),
      });
    }
    await pg(`fiscal_sync?id=eq.${execucao}`, { method: "PATCH", body: JSON.stringify({ terminado_em: new Date().toISOString(), ok: true, linhas: unicas.length, detalhe: { base: BASE, versao, tentativas } }) });
    return json({ ok: true, linhas: unicas.length });
  } catch (e) {
    const erro = String((e as Error).message || e).slice(0, 500);
    console.error("[sync-fiscal-classificacoes]", erro);
    await pg(`fiscal_sync?id=eq.${execucao}`, { method: "PATCH", body: JSON.stringify({ terminado_em: new Date().toISOString(), ok: false, erro, detalhe: { base: BASE, tentativas } }) })
      .catch((x) => console.warn("[sync-fiscal-classificacoes] não gravou o erro", x));
    return json({ error: erro }, 502);
  }
});
