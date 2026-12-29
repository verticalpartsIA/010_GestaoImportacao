/* sync-analise-omie — SÓ LÊ do Omie e grava a cópia usada em CRM › Análise (docs/modulos/02_crm.md, 2.5.12).
   Chamada: cron (header x-cron-secret) ou tela (JWT de quem está em analise_acessos).
   Body: { de?, ate?, completo?: boolean, passo?: { fase, i, pagina }, execucao?: número }.
   Para quando o tempo acaba e devolve `proximo`; a tela chama de novo, o cron se encadeia sozinho.
   Na primeira recusa do Omie PARA (cerca de 10 erros seguidos bloqueiam a API de todas as integrações).
   Sem supabase-js: PostgREST via fetch. */
import { brDeIso, lancamentos, nota, titulo, entraCaixa, vencido, trimestres, texto } from "./regras.mjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = (() => {
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}")["default"] as string; } catch { return ""; }
})() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const OMIE_KEY = Deno.env.get("OMIE_API_KEY") || "";
const OMIE_SECRET = Deno.env.get("OMIE_API_SECRET") || "";
const TEMPO_MS = 100_000;
/* Notas e títulos alimentam a DRE e são relidos inteiros: cancelamento antigo não fica para trás. */
const INICIO_DRE = "2025-01-01";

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
async function todas(caminho: string): Promise<any[]> {
  const out: any[] = [];
  for (let de = 0; ; de += 1000) {
    const linhas = await (await pg(caminho, { headers: pgH({ Range: `${de}-${de + 999}` }) })).json();
    out.push(...linhas);
    if (linhas.length < 1000) return out;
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
    return email && (await rpc("analise_email_pode", { p_email: email })) === true ? "pessoa" : null;
  } catch (e) {
    console.warn("[sync-analise-omie] autenticação indisponível", e);
    return null;
  }
}

type Passo = { fase: "cadastros" | "extrato" | "notas" | "titulos" | "vencidos"; i: number; pagina: number };

async function cadastros() {
  const contas: any[] = [];
  for (let p = 1; ; p++) {
    const r = await omie("geral/contacorrente", "ListarContasCorrentes", { pagina: p, registros_por_pagina: 100, apenas_importado_api: "N" });
    contas.push(...(r.ListarContasCorrentes || []));
    if (p >= (r.total_de_paginas || 0)) break;
  }
  const base = contas.map((c) => ({ codigo: c.nCodCC, descricao: texto(c.descricao), tipo: c.tipo || null, inativa: c.inativo === "S" }));
  // Primeiro só as contas novas, já com a sugestão de "entra no caixa"; depois atualiza o resto sem desfazer ajuste manual.
  await upsert("analise_contas", base.map((c) => ({ ...c, entra_caixa: entraCaixa(c) })), "codigo", "ignore-duplicates");
  await upsert("analise_contas", base, "codigo");
  for (let p = 1; ; p++) {
    const r = await omie("geral/categorias", "ListarCategorias", { pagina: p, registros_por_pagina: 100 });
    await upsert("analise_categorias", (r.categoria_cadastro || []).map((c: any) => ({ codigo: c.codigo, descricao: texto(c.descricao) })), "codigo");
    if (p >= (r.total_de_paginas || 0)) break;
  }
}

async function vencidos() {
  const titulos: any[] = [];
  for (let p = 1; ; p++) {
    const r = await omie("financas/contareceber", "ListarContasReceber", { pagina: p, registros_por_pagina: 100, apenas_importado_api: "N", filtrar_por_status: "ATRASADO" });
    titulos.push(...(r.conta_receber_cadastro || []).map(vencido));
    if (p >= (r.total_de_paginas || 0)) break;
  }
  const nomes = new Map<number, string>();
  for (const c of await todas("crm_clientes?select=codigo,nome&order=codigo")) if (c.nome) nomes.set(Number(c.codigo), c.nome);
  for (const l of await todas("analise_lancamentos?select=codigo_cliente,cliente&codigo_cliente=not.is.null&order=id")) if (l.cliente) nomes.set(Number(l.codigo_cliente), l.cliente);
  let consultas = 0;
  for (const t of titulos) {
    const id = Number(t.codigo_cliente);
    if (!id || nomes.has(id) || consultas >= 40) continue;
    consultas++;
    const c = await omie("geral/clientes", "ConsultarCliente", { codigo_cliente_omie: id });
    nomes.set(id, texto(c.nome_fantasia || c.razao_social) || "");
  }
  return rpc("analise_gravar_vencidos", { p_linhas: titulos.filter((t) => t.vencimento).map((t) => ({ ...t, cliente: nomes.get(Number(t.codigo_cliente)) || null })) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  if (!SERVICE_KEY || !OMIE_KEY || !OMIE_SECRET) return json({ error: "Credenciais não configuradas" }, 500);
  const quem = await autorizado(req);
  if (!quem) return json({ error: "Não autorizado." }, 401);

  const corpo = (await req.json().catch(() => ({}))) as { de?: string; ate?: string; completo?: boolean; passo?: Passo; execucao?: number };
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10); // Brasília
  const dias = (n: number) => new Date(Date.parse(hoje) + n * 86400_000).toISOString().slice(0, 10);
  const dataOk = (s?: string) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  let de = dataOk(corpo.de) ? corpo.de! : dias(-45);
  if (de < "2025-01-01") de = "2025-01-01";
  const ate = dataOk(corpo.ate) ? corpo.ate! : dias(15); // o futuro traz o "Previsto"

  let execucao = corpo.execucao;
  const passo: Passo = corpo.passo || { fase: "cadastros", i: 0, pagina: 1 };
  const inicio = Date.now();
  const sobra = () => Date.now() - inicio < TEMPO_MS;
  try {
    if (!execucao) {
      if (quem === "pessoa" && (await rpc("api_rate_check", { p_bucket: "sync-analise-omie", p_ip: "pessoa", p_max_ip: 6, p_max_global: 6, p_janela_s: 600 })) !== "ok") {
        return json({ error: "Muitas leituras em pouco tempo. Aguarde alguns minutos." }, 429);
      }
      // Uma leitura por vez: duas juntas regravam os títulos uma da outra e a limpeza apagaria linhas boas.
      const corte = new Date(Date.now() - 20 * 60_000).toISOString();
      if ((await (await pg(`analise_sync?select=id&terminado_em=is.null&iniciado_em=gt.${corte}&limit=1`)).json()).length) {
        return json({ error: "Já há uma leitura do Omie em andamento. Tente de novo em alguns minutos." }, 409);
      }
      const r = await pg("analise_sync", { method: "POST", headers: pgH({ Prefer: "return=representation" }), body: JSON.stringify({ de, ate }) });
      execucao = (await r.json())[0].id;
    }

    if (passo.fase === "cadastros") { await cadastros(); Object.assign(passo, { fase: "extrato", i: 0 }); }

    if (passo.fase === "extrato") {
      const contas = await todas(`analise_contas?select=codigo&order=codigo${corpo.completo ? "" : "&inativa=eq.false"}`);
      const periodos = trimestres(de, ate);
      const total = contas.length * periodos.length;
      for (; passo.i < total && sobra(); passo.i++) {
        const conta = contas[Math.floor(passo.i / periodos.length)].codigo;
        const p = periodos[passo.i % periodos.length];
        const r = await omie("financas/extrato", "ListarExtrato", { nCodCC: conta, cCodIntCC: "", dPeriodoInicial: brDeIso(p.de), dPeriodoFinal: brDeIso(p.ate) });
        await rpc("analise_gravar_extrato", { p_conta: conta, p_de: p.de, p_ate: p.ate, p_linhas: lancamentos(r) });
      }
      if (passo.i >= total) Object.assign(passo, { fase: "notas", i: 0, pagina: 1 });
    }

    if (passo.fase === "notas") {
      while (sobra()) {
        const r = await omie("produtos/nfconsultar", "ListarNF", {
          pagina: passo.pagina, registros_por_pagina: 100, apenas_importado_api: "N",
          dEmiInicial: brDeIso(INICIO_DRE), dEmiFinal: brDeIso(hoje),
        });
        await upsert("analise_notas", (r.nfCadastro || []).map(nota).filter((n: any) => n.id && n.data), "id");
        if (passo.pagina >= (r.total_de_paginas || 0)) { Object.assign(passo, { fase: "titulos", i: 0, pagina: 1 }); break; }
        passo.pagina++;
      }
    }

    if (passo.fase === "titulos") {
      const FONTES = [
        { tipo: "P", endpoint: "financas/contapagar", call: "ListarContasPagar", lista: "conta_pagar_cadastro" },
        { tipo: "R", endpoint: "financas/contareceber", call: "ListarContasReceber", lista: "conta_receber_cadastro" },
      ];
      while (sobra() && passo.i < FONTES.length) {
        const f = FONTES[passo.i];
        const r = await omie(f.endpoint, f.call, {
          pagina: passo.pagina, registros_por_pagina: 100, apenas_importado_api: "N",
          filtrar_por_emissao_de: brDeIso(INICIO_DRE),
          // Até 31/12: folha e parcelas do mês são emitidas com data no fim do mês, depois de hoje.
          filtrar_por_emissao_ate: `31/12/${hoje.slice(0, 4)}`,
        });
        await upsert("analise_titulos", (r[f.lista] || []).flatMap((t: any) => titulo(t, f.tipo)).map((t: any) => ({ ...t, execucao })), "codigo,tipo,categoria");
        if (passo.pagina >= (r.total_de_paginas || 0)) {
          // Terminou a lista: o que não veio nesta leitura foi excluído ou cancelado no Omie.
          await pg(`analise_titulos?tipo=eq.${f.tipo}&execucao=lt.${execucao}`, { method: "DELETE" });
          passo.i++; passo.pagina = 1;
        } else passo.pagina++;
      }
      if (passo.i >= FONTES.length) Object.assign(passo, { fase: "vencidos" });
    }

    if (passo.fase === "vencidos" && sobra()) {
      await vencidos();
      await pg(`analise_sync?id=eq.${execucao}`, { method: "PATCH", body: JSON.stringify({ terminado_em: new Date().toISOString(), ok: true, detalhe: { dre: true } }) });
      return json({ ok: true, fim: true, execucao });
    }

    const proximo = { de, ate, completo: !!corpo.completo, passo, execucao };
    if (quem === "cron") {
      (globalThis as any).EdgeRuntime?.waitUntil(fetch(`${SUPABASE_URL}/functions/v1/sync-analise-omie`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-cron-secret": req.headers.get("x-cron-secret") || "" },
        body: JSON.stringify(proximo),
      }));
    }
    return json({ ok: true, fim: false, proximo });
  } catch (e) {
    const erro = String((e as Error).message || e).slice(0, 500);
    console.error("[sync-analise-omie]", erro);
    if (execucao) {
      await pg(`analise_sync?id=eq.${execucao}`, { method: "PATCH", body: JSON.stringify({ terminado_em: new Date().toISOString(), ok: false, erro, detalhe: { passo } }) })
        .catch((x) => console.warn("[sync-analise-omie] não gravou o erro", x));
    }
    return json({ error: erro }, 502);
  }
});
