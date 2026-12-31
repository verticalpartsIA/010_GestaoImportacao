/* sync-consulta-precos — SÓ LÊ do Omie e grava a cópia usada em Comercial | Pré-venda › Consulta de Preços
   (docs/modulos/04_comercial_pre_venda.md, 4.7). Chamada só pelo cron (header x-cron-secret).
   Body: { completo?: boolean, passo?: { fase, pagina }, execucao?: número, de?, ate? }. `completo` relê desde a primeira nota.
   Para quando o tempo acaba e se encadeia sozinha. Na primeira recusa do Omie PARA (cerca de 10 erros seguidos bloqueiam a
   API de todas as integrações, Art. 30). Sem supabase-js: PostgREST via fetch. */
import { brDeIso, itens, produto } from "./regras.mjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = (() => {
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}")["default"] as string; } catch { return ""; }
})() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const OMIE_KEY = Deno.env.get("OMIE_API_KEY") || "";
const OMIE_SECRET = Deno.env.get("OMIE_API_SECRET") || "";
const TEMPO_MS = 100_000;
/* Primeira nota no Omie: 02/01/2017 (conferido em 31/12/2026). */
const PRIMEIRA_NOTA = "2017-01-01";
const DIAS_PADRAO = 45; // relê o bastante para achar nota cancelada depois de emitida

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
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${caminho}`, { headers: pgH(), ...init });
  if (!r.ok) throw new Error(`${caminho.split("?")[0]}: ${r.status} ${await r.text()}`);
  return r;
}
const rpc = async (nome: string, body: unknown) => (await pg(`rpc/${nome}`, { method: "POST", body: JSON.stringify(body) })).json();
async function upsert(tabela: string, linhas: unknown[], conflito: string, resolucao = "merge-duplicates") {
  if (!linhas.length) return;
  await pg(`${tabela}?on_conflict=${conflito}`, {
    method: "POST", headers: pgH({ Prefer: `resolution=${resolucao},return=minimal` }), body: JSON.stringify(linhas),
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
      if (/não existem registros/i.test(fault)) return {};
      const m = fault.match(/Aguarde (\d+) segundos/i);
      if (/redundante/i.test(fault) && m && tentativa < 2) { await sleep((Number(m[1]) + 1) * 1000); continue; }
      throw new Error(`${call}: ${fault}`);
    }
    if (!res.ok) throw new Error(`${call}: HTTP ${res.status}`);
    return data;
  }
  throw new Error(`${call}: tentativas esgotadas`);
}

type Passo = { fase: "produtos" | "notas"; pagina: number };

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  if (!SERVICE_KEY || !OMIE_KEY || !OMIE_SECRET) return json({ error: "Credenciais não configuradas" }, 500);
  const segredo = req.headers.get("x-cron-secret") || "";
  try {
    if (!segredo || (await rpc("segredo_valido", { p_nome: "cron_secret", p_valor: segredo })) !== true) return json({ error: "Não autorizado." }, 401);
  } catch (e) {
    console.warn("[sync-consulta-precos] autenticação indisponível", e);
    return json({ error: "Não autorizado." }, 401);
  }

  const corpo = (await req.json().catch(() => ({}))) as { completo?: boolean; passo?: Passo; execucao?: number; de?: string; ate?: string };
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10); // Brasília
  const completo = corpo.completo === true;
  const de = corpo.de || (completo ? PRIMEIRA_NOTA : new Date(Date.parse(hoje) - DIAS_PADRAO * 86400_000).toISOString().slice(0, 10));
  const ate = corpo.ate || hoje; // fixo durante a leitura: nota nova no meio mudaria a paginação
  const passo: Passo = corpo.passo || { fase: "produtos", pagina: 1 };
  let execucao = corpo.execucao;
  const inicio = Date.now();
  const sobra = () => Date.now() - inicio < TEMPO_MS;
  try {
    if (!execucao) {
      // Uma leitura por vez.
      const corte = new Date(Date.now() - 60 * 60_000).toISOString();
      if ((await (await pg(`consulta_precos_sync?select=id&terminado_em=is.null&iniciado_em=gt.${corte}&limit=1`)).json()).length) {
        return json({ error: "Já há uma leitura em andamento." }, 409);
      }
      const r = await pg("consulta_precos_sync", { method: "POST", headers: pgH({ Prefer: "return=representation" }), body: JSON.stringify({ de, ate, completa: completo }) });
      execucao = (await r.json())[0].id;
    }

    while (passo.fase === "produtos" && sobra()) {
      const r = await omie("geral/produtos", "ListarProdutosResumido", { pagina: passo.pagina, registros_por_pagina: 500, apenas_importado_api: "N", filtrar_apenas_omiepdv: "N" });
      await upsert("consulta_precos_produtos", (r.produto_servico_resumido || []).map(produto).filter((p: any) => p.codigo_produto).map((p: any) => ({ ...p, execucao })), "codigo_produto");
      if (passo.pagina >= (r.total_de_paginas || 0)) {
        // Lista terminada: o que não veio foi excluído do cadastro do Omie.
        if (r.total_de_paginas) await pg(`consulta_precos_produtos?execucao=lt.${execucao}`, { method: "DELETE" });
        Object.assign(passo, { fase: "notas", pagina: 1 });
      } else passo.pagina++;
    }

    while (passo.fase === "notas" && sobra()) {
      const r = await omie("produtos/nfconsultar", "ListarNF", { pagina: passo.pagina, registros_por_pagina: 100, apenas_importado_api: "N", tpNF: "1", dEmiInicial: brDeIso(de), dEmiFinal: brDeIso(ate) });
      const notas = r.nfCadastro || [];
      await rpc("consulta_precos_gravar_notas", { p_notas: notas.map((n: any) => n.compl?.nIdNF).filter(Boolean), p_linhas: notas.flatMap(itens) });
      if (passo.pagina >= (r.total_de_paginas || 0)) {
        await pg(`consulta_precos_sync?id=eq.${execucao}`, { method: "PATCH", body: JSON.stringify({ terminado_em: new Date().toISOString(), ok: true, detalhe: { paginas: passo.pagina } }) });
        return json({ ok: true, fim: true, execucao });
      }
      passo.pagina++;
    }

    (globalThis as any).EdgeRuntime?.waitUntil(fetch(`${SUPABASE_URL}/functions/v1/sync-consulta-precos`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-cron-secret": segredo },
      body: JSON.stringify({ completo, de, ate, passo, execucao }),
    }));
    return json({ ok: true, fim: false, passo });
  } catch (e) {
    const erro = String((e as Error).message || e).slice(0, 500);
    console.error("[sync-consulta-precos]", erro);
    if (execucao) {
      await pg(`consulta_precos_sync?id=eq.${execucao}`, { method: "PATCH", body: JSON.stringify({ terminado_em: new Date().toISOString(), ok: false, erro, detalhe: { passo } }) })
        .catch((x) => console.warn("[sync-consulta-precos] não gravou o erro", x));
    }
    return json({ error: erro }, 502);
  }
});
