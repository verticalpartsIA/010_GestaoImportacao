/* CRM › Vendas e Metas — cálculos puros (window.CrmMetasCalc). Datas em "AAAA-MM-DD". */
(function (root) {
  const GRUPOS = ['Elevador', 'Escada/Esteira', 'Corrimão', 'Cor. de Degrau', 'Inovance', 'Máquinas', 'Outros'];

  const limpa = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  /* Família do Omie → grupo de meta (anexo do procedimento "Controle de Metas").
     "Degraus" e "Correntes de Degraus" aparecem em dois grupos lá; aqui contam em Cor. de Degrau. */
  function grupoFamilia(familia) {
    const f = limpa(familia);
    if (!f) return 'Outros';
    if (f.startsWith('INOVANCE')) return 'Inovance';
    if (f === 'ELEVADORES/MAQUINAS' || f.includes('HOMELIFT')) return 'Máquinas';
    if (f === 'DEGRAUS' || f.startsWith('CORRENTES DE DEGRAUS')) return 'Cor. de Degrau';
    if (f === 'CORRIMAOS' || f === 'CORRENTES MOTRIZ/CORRIMAO') return 'Corrimão';
    if (/ESCADA|ESTEIRA|EIXOS DE DEGRAU|ESTERILIZADOR/.test(f)) return 'Escada/Esteira';
    if (/CENTOPEIA|CORREIAS|CARGA$|ANALISAR|^EPI|LIMPEZA|COPA|INFORMATICA|ATIVO|SUBCONTRAT|^EQUIPAMENTOS/.test(f) && !f.startsWith('EQP/ELEVADORES')) return 'Outros';
    return 'Elevador';
  }

  /* Transparência das famílias reais do Omie dentro de um grupo (issue #1539) — NÃO muda `grupoFamilia()`:
     só lista, por valor, o que entrou naquele grupo, pra gestão enxergar uma família nova do Omie antes de
     decidir uma regra. `linhas`: [{ familia, valor }] já filtradas para o grupo e o período. Família nula/
     vazia vira '' (quem monta o texto decide o rótulo "(Sem família)"). */
  function familiasDoGrupo(linhas, top) {
    const n = top || 5;
    const m = new Map();
    linhas.forEach((l) => { const f = l.familia || ''; m.set(f, (m.get(f) || 0) + (Number(l.valor) || 0)); });
    const todas = [...m.entries()].map(([familia, valor]) => ({ familia, valor })).sort((a, b) => b.valor - a.valor);
    return { topo: todas.slice(0, n), resto: Math.max(0, todas.length - n) };
  }

  /* O Omie devolve nomes com código de HTML ("A &amp; B"). */
  const ENTIDADES = { '&amp;': '&', '&quot;': '"', '&lt;': '<', '&gt;': '>', '&#39;': "'" };
  const nomeLimpo = (s) => String(s || '').replace(/&(amp|quot|lt|gt|#39);/g, (e) => ENTIDADES[e]);

  /* Valor digitado em R$: aceita formato brasileiro ("150.000,50", "150.000", "1.234.567,89") e ponto decimal
     ("150000.50", "1500.5"). Com vírgula e ponto juntos, o que vier por último é o separador decimal. Só ponto:
     2+ pontos = milhar ("1.234.567"); 1 ponto com exatamente 3 dígitos depois = milhar ("150.000", sem casas);
     1 ponto com 1 ou 2 dígitos depois = decimal ("1500.5", "150000.50"). */
  function parseMoeda(s) {
    let str = String(s == null ? '' : s).trim().replace(/[^\d.,-]/g, '');
    if (!str) return 0;
    const temVirgula = str.includes(','), temPonto = str.includes('.');
    if (temVirgula && temPonto) {
      str = str.lastIndexOf(',') > str.lastIndexOf('.') ? str.replace(/\./g, '').replace(',', '.') : str.replace(/,/g, '');
    } else if (temVirgula) {
      str = str.replace(',', '.');
    } else if (temPonto) {
      const partes = str.split('.');
      if (partes.length > 2 || partes[partes.length - 1].length === 3) str = str.replace(/\./g, '');
    }
    return Number(str) || 0;
  }

  const valida = (v) => v.etapa !== '00' && !v.cancelado && !v.devolvido && !v.pendente;
  const soma = (l, f) => Math.round(l.reduce((s, x) => s + (Number(f ? f(x) : x.valor_total) || 0), 0) * 100) / 100;

  const d = (iso) => new Date(iso + 'T12:00:00Z');
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const mais = (s, n) => iso(new Date(d(s).getTime() + n * 86400000));
  const ultimoDia = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

  /* 'dia' = hoje; 'semana' = de segunda até hoje; 'mes' = do dia 1 até hoje. */
  function periodo(hoje, tipo) {
    if (tipo === 'dia') return [hoje, hoje];
    if (tipo === 'semana') return [mais(hoje, -((d(hoje).getUTCDay() + 6) % 7)), hoje];
    return [hoje.slice(0, 8) + '01', hoje];
  }
  const entre = (vendas, [ini, fim]) => vendas.filter((v) => v.data_venda >= ini && v.data_venda <= fim);

  /* Filtro cruzado da tela: cada gráfico clicado restringe os demais. Com família, a venda passa a valer só os
     itens daquele grupo. `ignorar` deixa um gráfico mostrar as outras opções da própria dimensão. */
  function filtrar(vendas, itens, f, grupoDoItem, ufDaVenda, ignorar) {
    const vale = (k) => k !== ignorar && f[k] !== undefined && f[k] !== null && f[k] !== '';
    let v = vendas, i = itens;
    if (vale('vend')) v = v.filter((x) => String(x.vendedor_codigo || 'sem') === String(f.vend));
    if (vale('uf')) v = v.filter((x) => ufDaVenda(x) === f.uf);
    if (vale('dia')) v = v.filter((x) => x.data_venda === f.dia);
    const ids = new Set(v.map((x) => Number(x.codigo_pedido)));
    i = i.filter((x) => ids.has(Number(x.codigo_pedido)));
    if (vale('fam')) {
      i = i.filter((x) => grupoDoItem(x) === f.fam);
      const total = new Map();
      i.forEach((x) => total.set(Number(x.codigo_pedido), (total.get(Number(x.codigo_pedido)) || 0) + (Number(x.valor_total) || 0)));
      v = v.filter((x) => total.has(Number(x.codigo_pedido)))
        .map((x) => ({ ...x, valor_total: Math.round(total.get(Number(x.codigo_pedido)) * 100) / 100 }));
    }
    return { vendas: v, itens: i };
  }

  /* Situação do recebimento de uma venda, pelos títulos do contas a receber do pedido. O Omie só muda o texto
     do título quando ele é alterado, então o atraso é conferido pelo vencimento. */
  function recebimento(titulos, hoje) {
    const t = titulos.filter((x) => limpa(x.situacao) !== 'CANCELADO');
    if (!t.length) return { rotulo: 'Sem título', tom: 'neutral', recebido: 0 };
    const pago = (x) => ['RECEBIDO', 'LIQUIDADO', 'PAGO'].includes(limpa(x.situacao));
    const pagos = t.filter(pago);
    const recebido = soma(pagos, (x) => x.valor);
    const parte = pagos.length + ' de ' + t.length;
    if (pagos.length === t.length) return { rotulo: 'Recebido', tom: 'success', recebido };
    if (t.some((x) => !pago(x) && x.vencimento && x.vencimento < hoje)) return { rotulo: 'Atrasado' + (pagos.length ? ' · ' + parte : ''), tom: 'danger', recebido };
    if (pagos.length || t.some((x) => limpa(x.situacao) === 'PAGTO PARCIAL')) return { rotulo: 'Parcial · ' + parte, tom: 'warning', recebido };
    return { rotulo: 'A receber', tom: 'info', recebido };
  }

  const util = (s) => { const w = d(s).getUTCDay(); return w !== 0 && w !== 6; };
  function diaUtilAnterior(s) { let x = mais(s, -1); while (!util(x)) x = mais(x, -1); return x; }
  /* Dias úteis (seg–sex, sem feriados) do mês: total e até `ate` inclusive. */
  function diasUteis(ate) {
    const ano = Number(ate.slice(0, 4)), mes = Number(ate.slice(5, 7)), pre = ate.slice(0, 8);
    let total = 0, passados = 0;
    for (let i = 1; i <= ultimoDia(ano, mes); i++) {
      const dia = pre + String(i).padStart(2, '0');
      if (util(dia)) { total++; if (dia <= ate) passados++; }
    }
    return { total, passados };
  }
  /* Dias úteis que ainda restam no mês para vender, piso de 1. `passados` já inclui hoje quando hoje é dia
     útil (por isso só soma 1 nesse caso); em fim de semana, `passados` parou na última sexta — somar 1 de
     novo criaria um dia útil inexistente. */
  function diasUteisRestantes(hoje) {
    const u = diasUteis(hoje);
    return Math.max(1, u.total - u.passados + (util(hoje) ? 1 : 0));
  }
  /* Mesmo trecho do mês anterior (dia 1 até o mesmo dia, limitado ao fim do mês). */
  function mesAnterior(hoje) {
    let ano = Number(hoje.slice(0, 4)), mes = Number(hoje.slice(5, 7)) - 1;
    if (!mes) { mes = 12; ano--; }
    const p = `${ano}-${String(mes).padStart(2, '0')}-`;
    return [p + '01', p + String(Math.min(Number(hoje.slice(8)), ultimoDia(ano, mes))).padStart(2, '0')];
  }
  const variacao = (atual, antes) => (antes > 0 ? Math.round(((atual - antes) / antes) * 100) : null);

  /* Vendido acumulado em cada dia do mês até `hoje`. */
  function acumulado(vendas, hoje) {
    const out = []; let total = 0;
    for (let i = 1; i <= Number(hoje.slice(8)); i++) {
      const dia = hoje.slice(0, 8) + String(i).padStart(2, '0');
      total += soma(vendas.filter((v) => v.data_venda === dia));
      out.push({ dia: i, total: Math.round(total * 100) / 100 });
    }
    return out;
  }

  /* Ranking genérico: chave(x) identifica; extra(x) soma uma segunda medida (ex.: quantidade). */
  function ranking(lista, chave, extra) {
    const m = new Map();
    for (const x of lista) {
      const k = chave(x);
      if (k === null || k === undefined || k === '') continue;
      const r = m.get(k) || { chave: k, valor: 0, extra: 0, ref: x };
      r.valor += Number(x.valor_total) || 0;
      r.extra += extra ? Number(extra(x)) || 0 : 1;
      m.set(k, r);
    }
    return [...m.values()].sort((a, b) => b.valor - a.valor);
  }
  /* Uma venda parcial tem vários registros com o mesmo número: conta como uma compra. */
  const compras = (vendas) => new Set(vendas.map((v) => v.numero_pedido)).size;

  const csv = (linhas) => '\ufeff' + linhas.map((l) => l.map((c) => {
    let s = String(c ?? '');
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }).join(';')).join('\r\n');

  /* Proposta com entrega parcial soma vários registros (`codigo_pedido`) com o mesmo `proposta`
     (`numero_pedido`) e conta como UMA venda — mesma regra de `compras()`, só que sobre as linhas já
     montadas da lista (`linhaDaVenda`), não sobre a venda crua. `parciais` é o conjunto das propostas com
     mais de um registro na lista recebida, para marcar o selo sem recontar linha a linha. */
  function contarVendas(linhas) {
    const porProposta = new Map();
    linhas.forEach((l) => porProposta.set(l.proposta, (porProposta.get(l.proposta) || 0) + 1));
    const parciais = new Set([...porProposta].filter(([, n]) => n > 1).map(([p]) => p));
    return { vendas: porProposta.size, parciais };
  }

  /* Atualização local da lista de vendas depois de marcar/liberar pendente (issue #1543), sem recarregar
     tudo de novo — mesma regra do servidor (CrmMetasStore.marcarPendente, por trás de uma RPC/UPDATE):
     todos os registros da mesma proposta (`numero_pedido`), ou só o `codigo_pedido` quando o número vier
     vazio. Pura, não muta a lista recebida. */
  function aplicarPendente(vendas, venda, pendente) {
    const porProposta = venda.numero_pedido != null && String(venda.numero_pedido) !== '';
    return vendas.map((v) => {
      const bate = porProposta ? v.numero_pedido === venda.numero_pedido : v.codigo_pedido === venda.codigo_pedido;
      return bate ? { ...v, pendente } : v;
    });
  }

  /* Filtros por coluna da lista: texto sem acento; vendedor exato; família entre as da venda;
     recebimento pelo começo do rótulo ("Parcial · 1 de 2"); valor a partir de. */
  function filtrarLinhas(linhas, f) {
    const tem = (v, q) => limpa(v).includes(limpa(q));
    const minimo = Number(String(f.valorMinimo || '').replace(/[^\d,]/g, '').replace(',', '.')) || 0;
    return linhas.filter((l) => (!f.data || tem(l.data, f.data)) && (!f.proposta || tem(l.proposta, f.proposta))
      && (!f.cliente || tem(l.cliente, f.cliente)) && (!f.vendedor || l.vendedor === f.vendedor)
      && (!f.familia || String(l.familia).split(', ').includes(f.familia))
      && (!f.recebimento || String(l.recebimento).startsWith(f.recebimento)) && (!minimo || l.valor >= minimo));
  }

  const api = { filtrarLinhas, GRUPOS, recebimento, filtrar, nomeLimpo, grupoFamilia, familiasDoGrupo, parseMoeda, valida, soma, periodo, entre, mais, diaUtilAnterior, diasUteis, diasUteisRestantes, mesAnterior, variacao, acumulado, ranking, compras, contarVendas, csv, aplicarPendente };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CrmMetasCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
