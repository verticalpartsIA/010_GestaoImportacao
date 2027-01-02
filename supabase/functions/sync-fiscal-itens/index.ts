/* sync-fiscal-itens — SÓ LÊ do Omie e grava os itens das notas em fiscal_nf_itens (Fiscal & Reforma, fase 2;
   docs/modulos/05_financeiro_precos.md, 5.7). Nada é escrito no Omie.
   1) emitidas: produtos/nfconsultar · ListarNF (a mesma listagem de sync-analise-omie), um registro por item.
   2) recebidas: produtos/recebimentonfe · ListarRecebimentos + ConsultarRecebimento (compras de fornecedor).
      Não verificado: nomes dos parâmetros e dos campos; na primeira recusa do Omie esta fase PARA e o erro fica em
      fiscal_sync.detalhe (cerca de 10 erros seguidos bloqueiam a API de todas as integrações).
   Chamada: cron (header x-cron-secret) ou tela (JWT de quem passa em fiscal_reforma_email_permitido).
   Body: { de?: "AAAA-MM-DD", completo?: boolean, passo?, execucao? }. Sem `de`: 45 dias atrás; completo: desde 2025.
   Para quando o tempo acaba e devolve `proximo`; o cron se encadeia sozinho. Sem supabase-js: PostgREST via fetch. */
import { brDeIso, itensEmitida, itensRecebimento, cabecalhoRecebimento } from "./regras.mjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = (() => {
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}")["default"] as string; } catch { return ""; }
})() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const OMIE_KEY = Deno.env.get("OMIE_API_KEY") || "";
const OMIE_SECRET = Deno.env.get("OMIE_API_SECRET") || "";
const TEMPO_MS = 100_000;
const INICIO = "2025-01-01";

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
async function gravar(linhas: unknown[]) {
  for (let i = 0; i < linhas.length; i += 500) {
    await pg("fiscal_nf_itens?on_conflict=origem,nota_ref,item", {
      method: "POST", headers: pgH({ Prefer: "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify(linhas.slice(i, i + 500)),
    });
  }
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

async function autorizado(req: Request): Promise<"cron" | "pessoa" | null> {
  const segredo = req.headers.get("x-cron-secret") || "";
  try {
    if (segredo) return (await rpc("segredo_valido", { p_nome: "cron_secret", p_valor: segredo })) === true ? "cron" : null;
    const bearer = req.headers.get("authorization") || "";
    if (!/^Bearer\s+\S+/i.test(bearer)) return null;
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: bearer, apikey: SERVICE_KEY } });
    if (!u.ok) return null;
    const email = String((await u.json())?.email || "").toLowerCase();
    return email && (await rpc("fiscal_reforma_email_permitido", { p_email: email })) === true ? "pessoa" : null;
  } catch (e) {
    console.warn("[sync-fiscal-itens] autenticação indisponível", e);
    return null;
  }
}

type Passo = { fase: "emitidas" | "recebidas" | "consultas"; pagina: number; pendentes: string[]; erroRecebidas?: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  if (!SERVICE_KEY || !OMIE_KEY || !OMIE_SECRET) return json({ error: "Credenciais não configuradas" }, 500);
  const quem = await autorizado(req);
  if (!quem) return json({ error: "Não autorizado." }, 401);

  const corpo = (await req.json().catch(() => ({}))) as { de?: string; completo?: boolean; passo?: Passo; execucao?: number };
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10); // Brasília
  const dataOk = (s?: string) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  let de = corpo.completo ? INICIO : dataOk(corpo.de) ? corpo.de! : new Date(Date.parse(hoje) - 45 * 86400_000).toISOString().slice(0, 10);
  if (de < INICIO) de = INICIO;
  let execucao = corpo.execucao;
  const passo: Passo = corpo.passo || { fase: "emitidas", pagina: 1, pendentes: [] };
  const inicio = Date.now();
  const sobra = () => Date.now() - inicio < TEMPO_MS;
  let gravados = 0;
  try {
    if (!execucao) {
      if (quem === "pessoa" && (await rpc("api_rate_check", { p_bucket: "sync-fiscal-itens", p_ip: "pessoa", p_max_ip: 4, p_max_global: 4, p_janela_s: 600 })) !== "ok") {
        return json({ error: "Muitas leituras em pouco tempo. Aguarde alguns minutos." }, 429);
      }
      const corte = new Date(Date.now() - 20 * 60_000).toISOString();
      if ((await (await pg(`fiscal_sync?select=id&fonte=eq.itens&terminado_em=is.null&iniciado_em=gt.${corte}&limit=1`)).json()).length) {
        return json({ error: "Já há uma leitura dos itens em andamento. Tente de novo em alguns minutos." }, 409);
      }
      const r = await pg("fiscal_sync", { method: "POST", headers: pgH({ Prefer: "return=representation" }), body: JSON.stringify({ fonte: "itens", detalhe: { de, completo: !!corpo.completo } }) });
      execucao = (await r.json())[0].id;
    }

    if (passo.fase === "emitidas") {
      while (sobra()) {
        const r = await omie("produtos/nfconsultar", "ListarNF", {
          pagina: passo.pagina, registros_por_pagina: 50, apenas_importado_api: "N", dEmiInicial: brDeIso(de), dEmiFinal: brDeIso(hoje),
        });
        const linhas = (r.nfCadastro || []).flatMap(itensEmitida);
        await gravar(linhas); gravados += linhas.length;
        if (passo.pagina >= (r.total_de_paginas || 0)) { Object.assign(passo, { fase: "recebidas", pagina: 1 }); break; }
        passo.pagina++;
      }
    }

    if (passo.fase === "recebidas") {
      try {
        while (sobra()) {
          const r = await omie("produtos/recebimentonfe", "ListarRecebimentos", {
            nPagina: passo.pagina, nRegistrosPorPagina: 50, dtEmissaoDe: brDeIso(de), dtEmissaoAte: brDeIso(hoje),
          });
          const lista: any[] = r.recebimentos || r.lista_recebimentos || r.listaRecebimentos || [];
          const comItens = lista.filter((x) => (x.itensRecebimento || x.itens || []).length);
          const linhas = comItens.flatMap(itensRecebimento);
          await gravar(linhas); gravados += linhas.length;
          for (const x of lista) if (!comItens.includes(x)) { const id = cabecalhoRecebimento(x).nota_ref; if (id) passo.pendentes.push(id); }
          const paginas = Number(r.nTotalPaginas ?? r.total_de_paginas ?? r.nTotPaginas ?? 0);
          if (passo.pagina >= paginas) { Object.assign(passo, { fase: "consultas", pagina: 1 }); break; }
          passo.pagina++;
        }
      } catch (e) {
        passo.erroRecebidas = String((e as Error).message || e).slice(0, 300);
        Object.assign(passo, { fase: "consultas", pendentes: [] });
      }
    }

    if (passo.fase === "consultas") {
      // Sem leitura completa, só consulta o recebimento que ainda não tem itens guardados.
      if (!corpo.completo && passo.pendentes.length && passo.pagina === 1) {
        const ja = new Set<string>();
        for (let i = 0; i < passo.pendentes.length; i += 200) {
          const ids = passo.pendentes.slice(i, i + 200).map((x) => `"${x}"`).join(",");
          for (const l of await (await pg(`fiscal_nf_itens?select=nota_ref&origem=eq.recebida&nota_ref=in.(${ids})`)).json()) ja.add(l.nota_ref);
        }
        passo.pendentes = passo.pendentes.filter((x) => !ja.has(x));
        passo.pagina = 2;
      }
      try {
        while (passo.pendentes.length && sobra()) {
          const id = passo.pendentes[0];
          const r = await omie("produtos/recebimentonfe", "ConsultarRecebimento", { nIdReceb: Number(id) });
          const linhas = itensRecebimento({ ...r, cabec: { ...(r.cabec || {}), nIdReceb: (r.cabec || {}).nIdReceb ?? id } });
          await gravar(linhas); gravados += linhas.length;
          passo.pendentes.shift();
        }
      } catch (e) {
        passo.erroRecebidas = String((e as Error).message || e).slice(0, 300);
        passo.pendentes = [];
      }
      if (!passo.pendentes.length) {
        await pg(`fiscal_sync?id=eq.${execucao}`, {
          method: "PATCH",
          body: JSON.stringify({ terminado_em: new Date().toISOString(), ok: !passo.erroRecebidas, erro: passo.erroRecebidas || null, detalhe: { de, completo: !!corpo.completo, recebidas: passo.erroRecebidas ? "falhou" : "ok" } }),
        });
        return json({ ok: true, fim: true, execucao, gravados, erroRecebidas: passo.erroRecebidas || null });
      }
    }

    const proximo = { de, completo: !!corpo.completo, passo, execucao };
    if (quem === "cron") {
      (globalThis as any).EdgeRuntime?.waitUntil(fetch(`${SUPABASE_URL}/functions/v1/sync-fiscal-itens`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-cron-secret": req.headers.get("x-cron-secret") || "" },
        body: JSON.stringify(proximo),
      }));
    }
    return json({ ok: true, fim: false, gravados, proximo });
  } catch (e) {
    const erro = String((e as Error).message || e).slice(0, 500);
    console.error("[sync-fiscal-itens]", erro);
    if (execucao) {
      await pg(`fiscal_sync?id=eq.${execucao}`, { method: "PATCH", body: JSON.stringify({ terminado_em: new Date().toISOString(), ok: false, erro, detalhe: { passo: { ...passo, pendentes: passo.pendentes.length } } }) })
        .catch((x) => console.warn("[sync-fiscal-itens] não gravou o erro", x));
    }
    return json({ error: erro }, 502);
  }
});
