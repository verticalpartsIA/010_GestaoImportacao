/* CRM › Análise › Borderô: regras puras (sem banco, sem tela). docs/modulos/02_crm.md, 2.5.12.
   Datas sempre em "AAAA-MM-DD". Valores do extrato vêm com o sinal do Omie (entrada +, saída −). */
(function (root) {
  const DIA = 86400000;
  const utc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const somaDias = (d, n) => iso(utc(d) + n * DIA);
  const diaSemana = (d) => new Date(utc(d)).getUTCDay();
  const util = (d) => diaSemana(d) !== 0 && diaSemana(d) !== 6;
  /* Segunda a sexta; feriado não é considerado (a tela diz isso). */
  function proximoDiaUtil(d) { let x = somaDias(d, 1); while (!util(x)) x = somaDias(x, 1); return x; }
  function diaUtilAnterior(d) { let x = somaDias(d, -1); while (!util(x)) x = somaDias(x, -1); return x; }

  function periodos(d) {
    return {
      dia: { de: d, ate: d },
      semana: { de: somaDias(d, -((diaSemana(d) + 6) % 7)), ate: d },
      mes: { de: d.slice(0, 8) + '01', ate: d },
      ano: { de: d.slice(0, 4) + '-01-01', ate: d },
    };
  }
  const dentro = (data, p) => data >= p.de && data <= p.ate;
  const centavos = (n) => Math.round(n * 100) / 100;

  /* CFOP (sem o 1º dígito) que não conta no Emitido: entrega futura (116, 117) e saídas que não são venda
     (brinde, feira, ativo, conserto, industrialização, comodato, baixa de estoque, outras). Conferido em
     29/12/2026 contra o borderô de referência; consignação (917) conta, como nele. */
  const CFOP_FORA = ['116', '117', '551', '554', '901', '908', '909', '910', '914', '915', '916', '924', '927', '949'];
  function notaConta(n) {
    if (!n || n.tipo_nf !== '1' || n.cancelada || n.inutilizada || n.denegada) return false;
    if (n.finalidade && n.finalidade !== '1') return false;
    const cfops = (n.cfops || []).map((c) => String(c).replace(/\D/g, '').slice(1)).filter(Boolean);
    return !cfops.length || cfops.some((c) => !CFOP_FORA.includes(c));
  }

  /* Caixa de verdade: realizado (não "Previsto"), em conta que entra no caixa e que não é transferência. */
  const transferencia = (l) => /^0\.01(\.|$)/.test(l.categoria || '');
  const doCaixa = (l, contas) => !transferencia(l) && contas[l.conta] !== false;
  const realizado = (l) => l.situacao !== 'Previsto';

  const GRUPOS_ENTRADA = ['Vendas e serviços', 'Adiantamentos de clientes', 'Devoluções recebidas', 'Outros'];
  function grupoEntrada(cat) {
    const c = cat || '';
    if (c.startsWith('1.01.')) return 'Vendas e serviços';
    if (c === '1.04.01') return 'Adiantamentos de clientes';
    if (c.startsWith('2.09.') || c === '1.03.01') return 'Devoluções recebidas';
    return 'Outros';
  }
  const REGRAS_SAIDA = [
    ['Importação', /^(2\.08\.98|1\.03\.98|2\.01\.95|2\.01\.99)$/],
    ['Distribuição de lucros', /^(2\.12\.99|2\.17\.98)$/],
    ['Pessoal', /^2\.03\./],
    ['Tributos', /^2\.06\./],
    ['Financeiro e empréstimos', /^2\.05\./],
    ['Feiras, marketing e comercial', /^(2\.02\.02|2\.02\.94|2\.04\.84|2\.11\.9\d)$/],
    ['Fretes de venda e comissões', /^2\.02\./],
    ['Assessorias', /^2\.10\./],
    ['Compras e serviços em obra', /^(2\.01\.|2\.04\.95$)/],
    ['Administrativo', /^(2\.04\.|2\.13\.|2\.16\.)/],
  ];
  function grupoSaida(cat) {
    const r = REGRAS_SAIDA.find(([, re]) => re.test(cat || ''));
    return r ? r[0] : 'Outros';
  }
  /* Categorias em que nome de pessoa nunca é guardado nem mostrado (R06). */
  const sigiloso = (cat) => ['Pessoal', 'Distribuição de lucros'].includes(grupoSaida(cat));

  function totais(lanc, notas, contas, p) {
    let recebido = 0, pago = 0, emitido = 0, qtdNotas = 0;
    for (const l of lanc) {
      if (!dentro(l.data, p) || !realizado(l) || !doCaixa(l, contas)) continue;
      if (l.natureza === 'R') recebido += Number(l.valor); else pago -= Number(l.valor);
    }
    for (const n of notas) {
      if (dentro(n.data, p) && notaConta(n)) { emitido += Number(n.valor); qtdNotas += 1; }
    }
    return { emitido: centavos(emitido), qtdNotas, recebido: centavos(recebido), pago: centavos(pago), saldo: centavos(recebido - pago) };
  }

  /* [{ grupo, semana, mes, ano }] para as entradas ('R') ou as saídas ('P'). */
  function porGrupo(lanc, contas, d, natureza) {
    const per = periodos(d);
    const grupoDe = natureza === 'R' ? grupoEntrada : grupoSaida;
    const acc = new Map();
    for (const l of lanc) {
      if (l.natureza !== natureza || !realizado(l) || !doCaixa(l, contas) || !(dentro(l.data, per.ano) || dentro(l.data, per.semana))) continue;
      const g = grupoDe(l.categoria);
      const linha = acc.get(g) || { grupo: g, semana: 0, mes: 0, ano: 0 };
      const v = natureza === 'R' ? Number(l.valor) : -Number(l.valor);
      if (dentro(l.data, per.ano)) linha.ano += v;
      if (dentro(l.data, per.mes)) linha.mes += v;
      if (dentro(l.data, per.semana)) linha.semana += v;
      acc.set(g, linha);
    }
    return [...acc.values()].map((x) => ({ grupo: x.grupo, semana: centavos(x.semana), mes: centavos(x.mes), ano: centavos(x.ano) }))
      .sort((a, b) => b.ano - a.ano);
  }

  function movimentos(lanc, contas, data, natureza) {
    return lanc.filter((l) => l.data === data && l.natureza === natureza && realizado(l) && doCaixa(l, contas))
      .sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
  }

  /* O que o Omie prevê para uma data: só títulos a pagar e a receber. O extrato também traz "Previsão de
     Proposta Comercial", "de Pedido de Compra" e "de Nota de Entrada", que não são títulos. */
  const TITULO = /^Conta a (Pagar|Receber)$/;
  function previsto(lanc, contas, data) {
    const linhas = lanc.filter((l) => l.data === data && l.situacao === 'Previsto' && TITULO.test(l.origem || '') && doCaixa(l, contas));
    const soma = (nat) => centavos(linhas.filter((l) => l.natureza === nat).reduce((s, l) => s + Math.abs(Number(l.valor)), 0));
    const porGrupoPagar = new Map();
    linhas.filter((l) => l.natureza === 'P').forEach((l) => {
      const g = grupoSaida(l.categoria);
      porGrupoPagar.set(g, centavos((porGrupoPagar.get(g) || 0) + Math.abs(Number(l.valor))));
    });
    return {
      pagar: soma('P'), receber: soma('R'),
      qtdPagar: linhas.filter((l) => l.natureza === 'P').length,
      qtdReceber: linhas.filter((l) => l.natureza === 'R').length,
      grupos: [...porGrupoPagar].map(([grupo, valor]) => ({ grupo, valor })).sort((a, b) => b.valor - a.valor),
    };
  }

  function meses(lanc, notas, contas, d) {
    const ano = d.slice(0, 4);
    const out = [];
    for (let m = 1; m <= Number(d.slice(5, 7)); m += 1) {
      const mm = String(m).padStart(2, '0');
      const fim = iso(Date.UTC(+ano, m, 0));
      out.push({ mes: mm, ...totais(lanc, notas, contas, { de: `${ano}-${mm}-01`, ate: fim < d ? fim : d }) });
    }
    return out;
  }

  function vencidos(titulos, d) {
    const lista = titulos.filter((t) => t.vencimento < d);
    const porCliente = new Map();
    lista.forEach((t) => {
      const k = t.cliente || 'Cliente ' + t.codigo_cliente;
      const x = porCliente.get(k) || { cliente: k, valor: 0, qtd: 0, desde: t.vencimento };
      x.valor = centavos(x.valor + Number(t.valor)); x.qtd += 1;
      if (t.vencimento < x.desde) x.desde = t.vencimento;
      porCliente.set(k, x);
    });
    return {
      total: centavos(lista.reduce((s, t) => s + Number(t.valor), 0)), qtd: lista.length,
      noAno: centavos(lista.filter((t) => t.vencimento >= d.slice(0, 4) + '-01-01').reduce((s, t) => s + Number(t.valor), 0)),
      clientes: [...porCliente.values()].sort((a, b) => b.valor - a.valor),
    };
  }

  /* Compra: nota de entrada normal, fora devolução (x.2xx) e remessa ou retorno (x.9xx). */
  function compraConta(n) {
    if (!n || n.tipo_nf !== '0' || n.cancelada || n.inutilizada || n.denegada) return false;
    if (n.finalidade && n.finalidade !== '1') return false;
    const cfops = (n.cfops || []).map((x) => String(x).replace(/\D/g, '').slice(1)).filter(Boolean);
    return !cfops.length || cfops.some((x) => x[0] !== '2' && x[0] !== '9');
  }
  function compras(notas, p) {
    const lista = notas.filter((n) => compraConta(n) && dentro(n.data, p))
      .sort((a, b) => a.data.localeCompare(b.data) || Number(b.valor) - Number(a.valor));
    return { qtd: lista.length, total: centavos(lista.reduce((s, n) => s + Number(n.valor), 0)), lista };
  }

  /* De clientes: o que entrou no caixa. A fornecedores: a conta de adiantamento do Omie ("Adiantamento de
     Compra") e o que saiu do caixa em 2.08.01; as linhas 2.08.01 fora do caixa são o espelho do cliente. */
  function adiantamentos(lanc, contas, p) {
    const r = { clientes: 0, fornecedores: 0, importacao: 0 };
    for (const l of lanc) {
      if (!dentro(l.data, p) || !realizado(l)) continue;
      const v = Math.abs(Number(l.valor));
      if (l.origem === 'Adiantamento de Compra') r.fornecedores += v;
      else if (!doCaixa(l, contas)) continue;
      else if (l.categoria === '1.04.01' && l.natureza === 'R') r.clientes += v;
      else if (l.categoria === '2.08.01' && l.natureza === 'P') r.fornecedores += v;
      else if (l.categoria === '2.08.98' && l.natureza === 'P') r.importacao += v;
    }
    return { clientes: centavos(r.clientes), fornecedores: centavos(r.fornecedores), importacao: centavos(r.importacao) };
  }

  /* Pagamentos do período por quem recebeu; pessoal e lucros só pelo total do grupo. */
  function pagamentos(lanc, contas, p, maximo = 10) {
    const acc = new Map();
    for (const l of lanc) {
      if (l.natureza !== 'P' || !dentro(l.data, p) || !realizado(l) || !doCaixa(l, contas)) continue;
      const quem = sigiloso(l.categoria) ? grupoSaida(l.categoria) + ' (agregado)' : l.cliente || 'Sem nome';
      const x = acc.get(quem) || { quem, qtd: 0, valor: 0 };
      x.qtd += 1; x.valor = centavos(x.valor - Number(l.valor));
      acc.set(quem, x);
    }
    const todos = [...acc.values()].sort((a, b) => b.valor - a.valor);
    const resto = todos.slice(maximo);
    const soma = (lista, k) => centavos(lista.reduce((s, x) => s + x[k], 0));
    return {
      linhas: todos.slice(0, maximo).concat(resto.length ? [{ quem: 'Demais pagamentos', qtd: soma(resto, 'qtd'), valor: soma(resto, 'valor') }] : []),
      qtd: soma(todos, 'qtd'), total: soma(todos, 'valor'),
    };
  }

  const api = {
    compraConta, compras, adiantamentos, pagamentos, somaDias, proximoDiaUtil, diaUtilAnterior, periodos, notaConta, grupoEntrada, grupoSaida, sigiloso,
    totais, porGrupo, movimentos, previsto, meses, vencidos, GRUPOS_ENTRADA, CFOP_FORA,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AnaliseBorderoCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
