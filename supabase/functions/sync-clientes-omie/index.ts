// sync-clientes-omie: 1x/dia traz para `clientes` os clientes incluídos no Omie. SÓ LÊ do Omie (listagem).
// Body: {simular?: boolean}. Só o cron chama (header x-cron-secret). Sem imports remotos.
// BEGIN REGRAS
const INICIO = "2026-12-28"; // antes disso vale a carga única; não traz o que ficou de fora
const limpar = (s) => String(s || "").replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
function docValido(d) {
  if ((d.length !== 11 && d.length !== 14) || /^(\d)\1+$/.test(d)) return false;
  const dv = (base, pesos) => { const r = base.split("").reduce((a, c, i) => a + Number(c) * pesos[i], 0) % 11; return r < 2 ? 0 : 11 - r; };
  if (d.length === 11) return dv(d.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(d[9]) && dv(d.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(d[10]);
  const p = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return dv(d.slice(0, 12), p.slice(1)) === Number(d[12]) && dv(d.slice(0, 13), p) === Number(d[13]);
}
function montarCliente(o) {
  if (o.inativo === "S") return { motivo: "inativo" };
  if ((o.tags || []).some((t) => /fornecedor|funcion/i.test(t.tag || ""))) return { motivo: "fornecedor ou funcionário" };
  const doc = String(o.cnpj_cpf || "").replace(/\D/g, "");
  if (!docValido(doc)) return { motivo: "sem CNPJ/CPF válido" };
  const razao = limpar(o.razao_social);
  if (!razao) return { motivo: "sem nome" };
  const fone = limpar(o.telefone1_numero);
  const pf = doc.length === 11;
  return {
    doc,
    cliente: {
      razao_social: razao, nome_fantasia: limpar(o.nome_fantasia) || null,
      tipo_pessoa: pf ? "PF" : "PJ", cnpj: pf ? null : doc, cpf: pf ? doc : null,
      cidade: limpar(o.cidade).replace(/\s*\([A-Z]{2}\)$/, "") || null, estado: limpar(o.estado) || null,
      telefone: fone ? (limpar(o.telefone1_ddd) ? "(" + limpar(o.telefone1_ddd) + ") " : "") + fone : null,
      email: limpar(o.email) || null, codigo_cliente_omie: o.codigo_cliente_omie,
    },
  };
}
/* Nunca sobrescreve: código já conhecido é ignorado; CNPJ já cadastrado sem código só recebe o código. */
function decidir(doOmie, cadastro) {
  const dig = (v) => String(v || "").replace(/\D/g, "");
  const codigos = new Set(cadastro.filter((c) => c.codigo_cliente_omie != null).map((c) => String(c.codigo_cliente_omie)));
  const porDoc = new Map();
  for (const c of cadastro) { const d = dig(c.tipo_pessoa === "PF" ? c.cpf || c.cnpj : c.cnpj); if (d) porDoc.set(d, c); }
  const criar = [], ligar = [], pulados = {};
  const pular = (m) => { pulados[m] = (pulados[m] || 0) + 1; };
  const vistos = new Set();
  for (const o of doOmie) {
    if (codigos.has(String(o.codigo_cliente_omie))) { pular("já cadastrado"); continue; }
    const m = montarCliente(o);
    if (m.motivo) { pular(m.motivo); continue; }
    if (vistos.has(m.doc)) { pular("CNPJ repetido no Omie"); continue; }
    vistos.add(m.doc);
    const igual = porDoc.get(m.doc);
    if (!igual) criar.push(m.cliente);
    else if (igual.codigo_cliente_omie == null) ligar.push({ id: igual.id, codigo_cliente_omie: o.codigo_cliente_omie });
    else pular("CNPJ já cadastrado com outro código");
  }
  return { criar, ligar, pulados };
}
// END REGRAS

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}")["default"]; } catch { return ""; } })() || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
async function pg(caminho: string, init: RequestInit = {}, extra: Record<string, string> = {}) {
  const r = await fetch(`${URL_}/rest/v1/${caminho}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...extra } });
  if (!r.ok) throw new Error(`${caminho.split("?")[0]}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}
async function listarOmie(de: string) {
  const todos: unknown[] = [];
  for (let pagina = 1; pagina <= 20; pagina++) {
    const r = await fetch("https://app.omie.com.br/api/v1/geral/clientes/", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ call: "ListarClientes", app_key: Deno.env.get("OMIE_API_KEY"), app_secret: Deno.env.get("OMIE_API_SECRET"),
        param: [{ pagina, registros_por_pagina: 100, apenas_importado_api: "N", filtrar_por_data_de: de, filtrar_apenas_inclusao: "S" }] }),
    });
    const d = await r.json().catch(() => ({}));
    if (d.faultstring) { if (/n[aã]o existem registros/i.test(d.faultstring)) return todos; throw new Error(d.faultstring); }
    if (!r.ok) throw new Error(`Omie HTTP ${r.status}`);
    todos.push(...(d.clientes_cadastro || []));
    if (pagina >= (d.total_de_paginas || 1)) return todos;
  }
  throw new Error("Omie: mais de 20 páginas de clientes novos; conferir o filtro de data");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  const segredo = req.headers.get("x-cron-secret") || "";
  const ok = segredo && await pg("rpc/segredo_valido", { method: "POST", body: JSON.stringify({ p_nome: "cron_secret", p_valor: segredo }) }).catch(() => false);
  if (ok !== true) return json({ error: "Não autorizado." }, 401);
  const { simular } = await req.json().catch(() => ({}));
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const tres = new Date(Date.parse(hoje) - 3 * 864e5).toISOString().slice(0, 10);
  const de = tres > INICIO ? tres : INICIO;
  const erros: string[] = [];
  let resultado = { de, lidos: 0, criados: 0, ligados: 0, pulados: {} };
  try {
    const doOmie = await listarOmie(de.split("-").reverse().join("/"));
    const cadastro: any[] = [];
    for (let i = 0; ; i += 1000) {
      const l = await pg(`clientes?select=id,tipo_pessoa,cnpj,cpf,codigo_cliente_omie&order=id&limit=1000&offset=${i}`);
      cadastro.push(...l);
      if (l.length < 1000) break;
    }
    const { criar, ligar, pulados } = decidir(doOmie, cadastro);
    resultado = { de, lidos: doOmie.length, criados: criar.length, ligados: ligar.length, pulados };
    if (simular) return json({ simulado: true, ...resultado });
    for (const l of ligar) {
      await pg(`clientes?id=eq.${l.id}&codigo_cliente_omie=is.null`, { method: "PATCH", body: JSON.stringify({ codigo_cliente_omie: l.codigo_cliente_omie }) })
        .catch((e) => { erros.push(e.message); resultado.ligados--; });
    }
    for (const c of criar) {
      try {
        const codigo = await pg("rpc/gerar_codigo_cliente", { method: "POST", body: "{}" });
        await pg("clientes", { method: "POST", body: JSON.stringify({ ...c, codigo }) }, { Prefer: "return=minimal" });
      } catch (e) { erros.push(`Omie ${c.codigo_cliente_omie}: ${(e as Error).message.slice(0, 160)}`); resultado.criados--; }
    }
  } catch (e) { erros.push((e as Error).message); }
  if (erros.length && !simular) {
    await pg("alertas?on_conflict=id", { method: "POST", body: JSON.stringify([{
      id: `clientes-omie-falha-${hoje}`, level: "warning", module: "Cadastros", resolved: false,
      destinatario_email: "gelson.simoes@verticalparts.com.br", rota: "/cadastros/cadastro-clientes",
      title: "Clientes novos do Omie não entraram", sub: erros[0].slice(0, 200) }]) }, { Prefer: "resolution=ignore-duplicates,return=minimal" })
      .catch((e) => console.error("[sync-clientes-omie] aviso falhou", e.message));
  }
  console.log("[sync-clientes-omie]", JSON.stringify(resultado), erros.length);
  return json({ ...resultado, erros: erros.slice(0, 5) }, erros.length ? 500 : 200);
});
