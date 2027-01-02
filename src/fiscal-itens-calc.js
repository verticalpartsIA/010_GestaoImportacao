/* Financeiro & Preços › Fiscal & Reforma (docs/modulos/05_financeiro_precos.md, 5.7), fase 2: regras puras das abas
   Notas e Produtos. Leitura do XML da NF-e (importação pela tela), alertas por item e resumo por nota e por peça.
   Testes em fiscal-itens-calc.test.js (dados inventados). Sem acesso a banco: a leitura fica em fiscal-store.js.
   Layout da NF-e: 4.00, com o grupo IBSCBS da reforma (CST, cClassTrib, gIBSCBS/vIBS e gCBS/vCBS). */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FiscalItensCalc = api;
}(typeof self !== 'undefined' ? self : this, function (root) {
  const P = '(?:[\\w-]+:)?';
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /* Conteúdo do primeiro <tag ...>...</tag> (nome exato, qualquer prefixo de namespace). */
  function bloco(xml, tag) {
    if (!xml) return null;
    const m = new RegExp('<' + P + esc(tag) + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + P + esc(tag) + '>').exec(xml);
    return m ? m[1] : null;
  }
  function todos(xml, tag) {
    const out = [];
    const re = new RegExp('<' + P + esc(tag) + '(\\s[^>]*)?>([\\s\\S]*?)</' + P + esc(tag) + '>', 'g');
    let m;
    while ((m = re.exec(xml || ''))) out.push({ attrs: m[1] || '', corpo: m[2] });
    return out;
  }
  const limpa = (s) => (s == null ? null : String(s).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim() || null);
  const v = (xml, tag) => limpa(bloco(xml, tag));
  const n = (xml, tag) => { const s = v(xml, tag); const x = s == null ? 0 : Number(s); return Number.isFinite(x) ? Math.round(x * 100) / 100 : 0; };
  const digitos = (s) => String(s == null ? '' : s).replace(/\D/g, '');
  const fmtCfop = (s) => { const d = digitos(s); return d.length === 4 ? d[0] + '.' + d.slice(1) : (s || null); };

  /* Um arquivo XML (nfeProc ou NFe) -> nota com itens, no formato de fiscal_importar_xml. Lança erro legível. */
  function lerXml(texto) {
    const xml = String(texto || '');
    const inf = todos(xml, 'infNFe')[0];
    if (!inf) throw new Error('não parece uma NF-e (sem infNFe)');
    const idAttr = /Id\s*=\s*"NFe(\d{44})"/.exec(inf.attrs);
    const chave = (idAttr && idAttr[1]) || digitos(v(xml, 'chNFe')) || null;
    if (!chave || chave.length !== 44) throw new Error('sem chave de acesso');
    const ide = bloco(inf.corpo, 'ide') || '';
    const emi = v(ide, 'dhEmi') || v(ide, 'dEmi') || '';
    const data = /^\d{4}-\d{2}-\d{2}/.test(emi) ? emi.slice(0, 10) : null;
    if (!data) throw new Error('sem data de emissão');
    const emit = bloco(inf.corpo, 'emit') || '';
    const nota = {
      chave, numero: v(ide, 'nNF'), data, tipo_nf: v(ide, 'tpNF'), finalidade: v(ide, 'finNFe'),
      emitente: digitos(v(emit, 'CNPJ') || v(emit, 'CPF')) || null, emitenteNome: v(emit, 'xNome'),
    };
    const itens = todos(inf.corpo, 'det').map((d, i) => {
      const nItem = /nItem\s*=\s*"(\d+)"/.exec(d.attrs);
      const prod = bloco(d.corpo, 'prod') || '';
      const imp = bloco(d.corpo, 'imposto') || '';
      const icms = bloco(imp, 'ICMS') || '';
      const pis = bloco(imp, 'PIS') || '';
      const cofins = bloco(imp, 'COFINS') || '';
      const ibscbs = bloco(imp, 'IBSCBS') || '';
      return {
        chave, numero: nota.numero, data, tipo_nf: nota.tipo_nf, finalidade: nota.finalidade, emitente: nota.emitente,
        item: nItem ? Number(nItem[1]) : i + 1,
        codigo: v(prod, 'cProd'), descricao: v(prod, 'xProd'),
        ncm: digitos(v(prod, 'NCM')).slice(0, 8) || null, cfop: fmtCfop(v(prod, 'CFOP')),
        valor: n(prod, 'vProd'), icms: n(icms, 'vICMS'), icms_st: n(icms, 'vICMSST'),
        pis: n(pis, 'vPIS'), cofins: n(cofins, 'vCOFINS'),
        cbs: n(ibscbs, 'vCBS'), ibs: n(ibscbs, 'vIBS'),
        cst_icms: v(icms, 'CST') || v(icms, 'CSOSN'), cst_pis: v(pis, 'CST'),
        cst_ibscbs: v(ibscbs, 'CST'), cclasstrib: v(ibscbs, 'cClassTrib'),
      };
    });
    if (!itens.length) throw new Error('nota sem itens');
    return { ...nota, itens };
  }

  const CBS_IBS_COBRADO_DESDE = '2027-01-01';
  const ALERTAS = {
    sem_ibscbs: 'Nota de 2027 em diante sem CBS/IBS no item',
    sem_cclasstrib: 'Item sem cClassTrib (classificação do IBS/CBS)',
    cclasstrib_fora: 'cClassTrib que não está na tabela oficial',
    ncm_suspeito: 'NCM que parece de veículo, combustível e afins',
    sem_ncm: 'Item sem NCM',
    cfop_incoerente: 'CFOP que não combina com entrada/saída',
  };
  /* ctx: { classificacoes: Set de "cst|cClassTrib" e de "|cClassTrib" (vazio = tabela ainda não lida), ncmSuspeito(fn) }. */
  function alertas(it, ctx) {
    const c = ctx || {};
    const out = [];
    if (it.cancelada) return out;
    const d = it.data || '';
    const temGrupo = !!it.cst_ibscbs || Number(it.cbs) > 0 || Number(it.ibs) > 0;
    if (d >= CBS_IBS_COBRADO_DESDE && !temGrupo) out.push('sem_ibscbs');
    /* A listagem de notas emitidas do Omie não traz cClassTrib por item (conferido em 02/01/2027): não acusa nelas. */
    if (it.origem !== 'emitida' && (d >= CBS_IBS_COBRADO_DESDE || it.cst_ibscbs) && !it.cclasstrib) out.push('sem_cclasstrib');
    const tab = c.classificacoes;
    if (it.cclasstrib && tab && tab.size) {
      const chave = (it.cst_ibscbs ? it.cst_ibscbs + '|' : '|') + it.cclasstrib;
      if (!tab.has(chave) && !tab.has('|' + it.cclasstrib)) out.push('cclasstrib_fora');
    }
    if (!it.ncm) out.push('sem_ncm');
    else if (typeof c.ncmSuspeito === 'function' && c.ncmSuspeito(it.ncm)) out.push('ncm_suspeito');
    const ini = digitos(it.cfop)[0];
    if (ini && ((it.tipo_nf === '1' && '123'.includes(ini)) || (it.tipo_nf === '0' && '567'.includes(ini)))) out.push('cfop_incoerente');
    return out;
  }
  const tabelaDe = (lista) => {
    const s = new Set();
    for (const x of lista || []) { if (!x.cclasstrib) continue; s.add((x.cst || '') + '|' + x.cclasstrib); s.add('|' + x.cclasstrib); }
    return s;
  };

  const cent = (x) => Math.round(x * 100) / 100;
  /* Compra = nota recebida de fornecedor no Omie ou XML importado (a importação é para compras: o XML é a saída do
     fornecedor); venda = saída emitida pela VerticalParts, normal ou complementar. */
  const ehCompra = (it) => it.origem === 'recebida' || (it.origem === 'xml' && it.tipo_nf === '1');
  const ehVenda = (it) => it.origem === 'emitida' && it.tipo_nf === '1' && (it.finalidade === '1' || it.finalidade === '2');

  function porNota(itens, ctx) {
    const mapa = new Map();
    for (const it of itens || []) {
      const k = it.origem + '|' + it.nota_ref;
      const x = mapa.get(k) || { chave: k, origem: it.origem, nota_ref: it.nota_ref, numero: it.numero, data: it.data, tipo_nf: it.tipo_nf,
        finalidade: it.finalidade, emitente: it.emitente, cancelada: !!it.cancelada, itens: 0, valor: 0, icms: 0, pis: 0, cofins: 0, cbs: 0, ibs: 0, alertas: {} };
      x.itens++; x.valor += Number(it.valor) || 0; x.icms += Number(it.icms) || 0; x.pis += Number(it.pis) || 0;
      x.cofins += Number(it.cofins) || 0; x.cbs += Number(it.cbs) || 0; x.ibs += Number(it.ibs) || 0;
      for (const a of alertas(it, ctx)) x.alertas[a] = (x.alertas[a] || 0) + 1;
      mapa.set(k, x);
    }
    return [...mapa.values()].map((x) => ({ ...x, valor: cent(x.valor), icms: cent(x.icms), pis: cent(x.pis), cofins: cent(x.cofins), cbs: cent(x.cbs), ibs: cent(x.ibs) }))
      .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  }

  /* Uma linha por peça: o NCM do cadastro contra o das notas, CST/cClassTrib usados, vendas, compras e crédito. */
  function porProduto(itens, produtos, ctx) {
    const cad = new Map((produtos || []).map((p) => [String(p.codigo), p]));
    const mapa = new Map();
    for (const it of itens || []) {
      if (it.cancelada || !it.codigo) continue;
      const k = String(it.codigo);
      const x = mapa.get(k) || { codigo: k, descricao: it.descricao, ncmsNotas: new Set(), csts: new Set(), cclass: new Set(), vendas: 0, compras: 0, credito: 0, alertas: 0, ultima: null };
      if (it.ncm) x.ncmsNotas.add(it.ncm);
      if (it.cst_ibscbs) x.csts.add(it.cst_ibscbs);
      if (it.cclasstrib) x.cclass.add(it.cclasstrib);
      if (ehVenda(it)) x.vendas += Number(it.valor) || 0;
      if (ehCompra(it)) { x.compras += Number(it.valor) || 0; x.credito += (Number(it.cbs) || 0) + (Number(it.ibs) || 0); }
      x.alertas += alertas(it, ctx).length;
      if (!x.ultima || it.data > x.ultima) x.ultima = it.data;
      mapa.set(k, x);
    }
    return [...mapa.values()].map((x) => {
      const p = cad.get(x.codigo);
      const ncmCadastro = p && p.ncm ? digitos(p.ncm).slice(0, 8) : null;
      const ncmsNotas = [...x.ncmsNotas].sort();
      const divergente = !!ncmCadastro && ncmsNotas.some((m) => m !== ncmCadastro);
      return {
        codigo: x.codigo, descricao: (p && p.descricao) || x.descricao, ncmCadastro, ncmsNotas, divergente,
        csts: [...x.csts].sort(), cclass: [...x.cclass].sort(),
        vendas: cent(x.vendas), compras: cent(x.compras), credito: cent(x.credito), alertas: x.alertas + (divergente ? 1 : 0), ultima: x.ultima,
      };
    }).sort((a, b) => b.alertas - a.alertas || b.vendas - a.vendas);
  }

  return { lerXml, alertas, tabelaDe, porNota, porProduto, ALERTAS, CBS_IBS_COBRADO_DESDE };
}));
