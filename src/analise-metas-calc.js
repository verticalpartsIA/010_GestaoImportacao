/* CRM › Análise › Metas 2027: regras puras. Base: pedidos de venda (crm_vendas), a mesma regra de venda válida
   da tela Vendas e Metas. Formas de distribuição vindas da planilha de referência (docs/modulos/02_crm.md, 2.5.12).
   Só simula: nada é gravado. */
(function (root) {
  /* Cadastros do Omie que não são pessoa (contas genéricas) e o vendedor da diretoria: fora da meta de equipe. */
  const NAO_PESSOA = [2712200245, 9063962369, 9080206957, 9200651146];
  const DIRETORIA = [603461160];
  const GRUPO = /ESCAMAX|VERTICAL ?PARTS/i; // vendas ao grupo (suposição da planilha)

  const num = (v) => Number(v) || 0;
  const centavos = (n) => Math.round(n * 100) / 100;
  const soma = (l) => l.reduce((s, v) => s + v, 0);
  const valida = (v) => v.etapa !== '00' && v.etapa !== '10' && !v.cancelado && !v.devolvido && !v.pendente && !v.fora_motivo && !!v.data_venda;
  const mesAbs = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;
  const doGrupo = (v, clientes) => GRUPO.test(clientes.get(Number(v.codigo_cliente)) || '');
  const codigo = (v) => (v.vendedor_codigo == null ? 0 : Number(v.vendedor_codigo));
  const nomeDe = (c, vendedores) => (c === 0 ? 'Sem vendedor' : vendedores.get(c) || `Vendedor ${c}`);

  function ranking(vendas, ano, vendedores, clientes) {
    const doAno = vendas.filter((v) => valida(v) && v.data_venda.startsWith(ano + '-'));
    const por = new Map();
    const porCliente = new Map();
    for (const v of doAno) {
      const c = codigo(v);
      const x = por.get(c) || { codigo: c, total: 0, pedidos: 0, grupo: 0, clientes: new Set(), meses: Array(12).fill(0) };
      x.total += num(v.valor_total); x.pedidos += 1; x.clientes.add(v.codigo_cliente);
      x.meses[Number(v.data_venda.slice(5, 7)) - 1] += num(v.valor_total);
      if (doGrupo(v, clientes)) x.grupo += num(v.valor_total);
      por.set(c, x);
      porCliente.set(v.codigo_cliente, (porCliente.get(v.codigo_cliente) || 0) + num(v.valor_total));
    }
    const total = soma([...por.values()].map((x) => x.total));
    let acumulado = 0;
    const linhas = [...por.values()].sort((a, b) => b.total - a.total).map((x) => {
      acumulado += x.total;
      return { codigo: x.codigo, nome: nomeDe(x.codigo, vendedores), total: centavos(x.total), pedidos: x.pedidos, ticket: centavos(x.total / x.pedidos), clientes: x.clientes.size, grupo: centavos(x.grupo), meses: x.meses.map(centavos), parte: total ? x.total / total : 0, acumulado: total ? acumulado / total : 0 };
    });
    const pessoas = linhas.filter((l) => l.codigo && !NAO_PESSOA.includes(l.codigo));
    const maiores = [...porCliente.values()].sort((a, b) => b - a).slice(0, 10);
    return { linhas, total: centavos(total), primeiro: total && pessoas[0] ? pessoas[0].total / total : 0, tresPrimeiros: total ? soma(pessoas.slice(0, 3).map((l) => l.total)) / total : 0, dezClientes: total ? soma(maiores) / total : 0 };
  }

  /* Peso de cada mês. Sugerido = metade da média histórica, metade igual (evita exagerar um ano atípico). */
  function sazonalidade(vendas, anos) {
    const porAno = anos.map((ano) => {
      const meses = Array(12).fill(0);
      vendas.filter((v) => valida(v) && v.data_venda.startsWith(ano + '-')).forEach((v) => { meses[Number(v.data_venda.slice(5, 7)) - 1] += num(v.valor_total); });
      const t = soma(meses);
      return { ano, pesos: meses.map((v) => (t ? v / t : 0)) };
    });
    const comDados = porAno.filter((a) => soma(a.pesos) > 0);
    const sugerido = Array.from({ length: 12 }, (_, i) => (comDados.length ? (soma(comDados.map((a) => a.pesos[i])) / comDados.length + 1 / 12) / 2 : 1 / 12));
    return { porAno, sugerido };
  }

  const mediana = (l) => { if (!l.length) return 0; const o = [...l].sort((a, b) => a - b); const m = Math.floor(o.length / 2); return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

  function equipe(vendas, clientes) {
    return vendas.filter((v) => valida(v) && codigo(v) && !NAO_PESSOA.includes(codigo(v)) && !DIRETORIA.includes(codigo(v)) && !doGrupo(v, clientes));
  }
  function primeiraVenda(vendas) {
    const m = new Map();
    vendas.filter(valida).forEach((v) => { const c = codigo(v); if (!m.has(c) || v.data_venda < m.get(c)) m.set(c, v.data_venda); });
    return m;
  }

  /* Mediana mensal dos veteranos (12 meses ou mais de casa), sem o 1º do ranking. */
  function referenciaVeterano(vendas, clientes, ano) {
    const base = equipe(vendas, clientes);
    const inicio = primeiraVenda(vendas);
    const porVendedorMes = new Map();
    const totais = new Map();
    base.filter((v) => v.data_venda.startsWith(ano + '-')).forEach((v) => {
      const k = codigo(v) + '|' + v.data_venda.slice(0, 7);
      porVendedorMes.set(k, (porVendedorMes.get(k) || 0) + num(v.valor_total));
      totais.set(codigo(v), (totais.get(codigo(v)) || 0) + num(v.valor_total));
    });
    const primeiro = [...totais.entries()].sort((a, b) => b[1] - a[1])[0];
    const veterano = (c) => ano * 12 + 11 - mesAbs(inicio.get(c)) + 1 >= 12 && (!primeiro || c !== primeiro[0]);
    return centavos(mediana([...porVendedorMes.entries()].filter(([k]) => veterano(Number(k.split('|')[0]))).map(([, v]) => v)));
  }

  const PADRAO = { crescimento: 0.10, rampa: [0.3, 0.5, 0.75, 1], pesoFunil: 0.2, mista: [0.5, 0.3, 0.2] };
  const fatorRampa = (rampa, mesDeCasa) => rampa[Math.min(3, Math.floor((mesDeCasa - 1) / 3))];

  function simular({ vendas, propostas, vendedores, clientes, base, premissas }) {
    const p = premissas;
    const doAno = equipe(vendas, clientes).filter((v) => v.data_venda.startsWith(base + '-'));
    const realizado = soma(doAno.map((v) => num(v.valor_total)));
    const meta = realizado * (1 + p.crescimento);
    const inicio = primeiraVenda(vendas);
    const ativos = [...new Set(doAno.filter((v) => Number(v.data_venda.slice(5, 7)) >= 10).map(codigo))];
    const linhas = ativos.map((c) => {
      const minhas = doAno.filter((v) => codigo(v) === c);
      const feito = soma(minhas.map((v) => num(v.valor_total)));
      const casa = base * 12 + 11 - mesAbs(inicio.get(c)) + 1; // meses de casa no fim do ano-base
      const novo = casa < 9;
      // Quem está na equipe conta também os meses sem venda: do começo do ano (ou da estreia) até dezembro.
      const mesesAtivos = Math.min(12, casa);
      const abertas = soma(propostas.filter((x) => Number(x.vendedor_codigo) === c && !doGrupo(x, clientes)).map((x) => num(x.valor_total)));
      const rampa = soma(Array.from({ length: 12 }, (_, i) => p.benchmark * fatorRampa(p.rampa, casa + i + 1)));
      return { codigo: c, nome: nomeDe(c, vendedores), realizado: feito, abertas, novo, historico: novo ? rampa : (feito / mesesAtivos) * 12 * (1 + p.crescimento), pesoCarteira: feito + p.pesoFunil * abertas };
    });
    const paraCarteira = Math.max(0, meta - soma(linhas.filter((l) => l.novo).map((l) => l.historico)));
    const totalPeso = soma(linhas.filter((l) => !l.novo).map((l) => l.pesoCarteira));
    linhas.forEach((l) => {
      l.igual = meta / linhas.length;
      l.carteira = l.novo ? l.historico : (totalPeso ? paraCarteira * l.pesoCarteira / totalPeso : 0);
      l.mista = p.mista[0] * l.historico + p.mista[1] * l.carteira + p.mista[2] * l.igual;
    });
    linhas.sort((a, b) => b.mista - a.mista);
    const chaves = ['realizado', 'abertas', 'igual', 'historico', 'carteira', 'mista'];
    const somas = Object.fromEntries(chaves.map((k) => [k, centavos(soma(linhas.map((l) => l[k])))]));
    linhas.forEach((l) => chaves.forEach((k) => { l[k] = centavos(l[k]); }));
    return { realizado: centavos(realizado), meta: centavos(meta), linhas, somas };
  }

  /* Proposta em aberto como nas telas de Propostas: agrupa as partes e respeita o encerramento feito no HUB. */
  function propostasAbertas(linhas, tratativas, PC) {
    const tr = new Map(tratativas.map((t) => [String(t.chave_proposta), t]));
    return PC.agruparPropostasOmie(linhas).filter((o) => PC.statusFunilOmie(o, tr.get(String(o.numero_pedido)) || tr.get(String(o.codigo_pedido))) === 'aberta');
  }

  const api = { propostasAbertas, ranking, sazonalidade, referenciaVeterano, simular, valida, PADRAO, NAO_PESSOA, DIRETORIA };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AnaliseMetasCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
