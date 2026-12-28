/* CRM › Metas (/crm/crm-automacao) e bloco de forecast de Vendas — cálculos puros (window.CrmMetasPainelCalc).
   Especificação: docs/modulos/02_crm.md, seção 2.7. Datas em "AAAA-MM-DD". Dias úteis = segunda a sexta,
   sem feriados (mesma regra de crm-metas-calc.js). Nada aqui lê banco nem tela. */
(function (root) {
  const C = typeof module !== 'undefined' && module.exports ? require('./crm-metas-calc.js') : root.CrmMetasCalc;
  const d = (iso) => new Date(iso + 'T12:00:00Z');
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const mais = (s, n) => iso(new Date(d(s).getTime() + n * 86400000));
  const util = (s) => { const w = d(s).getUTCDay(); return w !== 0 && w !== 6; };
  const pad = (n) => String(n).padStart(2, '0');
  const inicioMes = (ano, mes) => ano + '-' + pad(mes) + '-01';
  const fimMes = (ano, mes) => iso(new Date(Date.UTC(ano, mes, 0, 12)));

  function diasUteis(de, ate) {
    let n = 0;
    for (let x = de; x <= ate; x = mais(x, 1)) if (util(x)) n++;
    return n;
  }

  /* Escala de cinco faixas (proposta, 2.7.10 pergunta 5). `razao` = realizado ÷ esperado. */
  const FAIXAS = [
    { k: 'crit', nome: 'Crítico', min: -Infinity, texto: 'abaixo de 70%' },
    { k: 'abx', nome: 'Abaixo', min: 0.7, texto: '70% a 90%' },
    { k: 'aten', nome: 'Atenção', min: 0.9, texto: '90% a 100%' },
    { k: 'ating', nome: 'Atingida', min: 1.0, texto: '100% a 110%' },
    { k: 'exc', nome: 'Excelente', min: 1.1, texto: '110% ou mais' },
  ];
  const ANDAMENTO = { crit: 'Crítico', abx: 'Abaixo do ritmo', aten: 'Atenção', ating: 'No ritmo', exc: 'Acima do ritmo' };

  function faixa(razao) {
    if (razao == null || Number.isNaN(razao)) return null;
    let f = FAIXAS[0];
    FAIXAS.forEach((g) => { if (razao >= g.min) f = g; });
    return f;
  }
  const nomeFaixa = (k, andamento) => (andamento ? ANDAMENTO[k] : (FAIXAS.find((f) => f.k === k) || {}).nome) || '';

  /* Situação de um indicador. `fracEsperada` < 1 = período em andamento (compara com o esperado até hoje);
     só vale para o que se acumula no mês (vendas). Indicador em % (margem) passa fracEsperada 1.
     "Menor é melhor" (devoluções, inadimplência, despesas): razão = alvo ÷ realizado, mesma escala. */
  function situacao({ realizado, alvo, fracEsperada = 1, menorMelhor = false }) {
    if (realizado == null) return { k: 'n', nome: 'Não apurado', razao: null };
    if (alvo == null || !(alvo > 0)) return { k: 'n', nome: 'Sem alvo', razao: null };
    if (menorMelhor) {
      const razao = realizado <= 0 ? Infinity : alvo / realizado;
      const f = faixa(razao);
      const nome = f.k === 'exc' ? 'Excelente' : f.k === 'ating' ? 'Dentro do limite' : f.k === 'aten' ? 'Atenção' : 'Acima do limite';
      return { k: f.k, nome, razao };
    }
    if (!(fracEsperada > 0)) return { k: 'n', nome: 'Mês futuro', razao: null };
    const razao = realizado / (alvo * fracEsperada);
    const f = faixa(razao);
    return { k: f.k, nome: nomeFaixa(f.k, fracEsperada < 1), razao };
  }

  /* % atingido mostrado no cartão: realizado ÷ alvo (para "menor é melhor", 100% quando dentro do limite). */
  function pctAtingido(realizado, alvo, menorMelhor) {
    if (realizado == null || !(alvo > 0)) return null;
    if (menorMelhor) return realizado <= alvo ? 1 : alvo / realizado;
    return realizado / alvo;
  }

  /* Quanto do mês já passou em dias úteis. Mês passado = inteiro; mês futuro = 0. */
  function fracaoMes(ano, mes, hoje) {
    const ini = inicioMes(ano, mes), fim = fimMes(ano, mes);
    const du = diasUteis(ini, fim);
    const passados = hoje < ini ? 0 : hoje > fim ? du : diasUteis(ini, hoje);
    return { du, passados, restantes: du - passados, frac: du ? passados / du : 0, emAndamento: hoje >= ini && hoje <= fim };
  }

  /* Projeção até dezembro pelo ritmo do ano: realizado ÷ dias úteis passados × dias úteis do ano. */
  function projecaoAno(realizadoAno, ano, hoje) {
    const ini = ano + '-01-01', fim = ano + '-12-31';
    const total = diasUteis(ini, fim);
    const passados = hoje < ini ? 0 : hoje > fim ? total : diasUteis(ini, hoje);
    if (!passados) return null;
    return realizadoAno / passados * total;
  }

  /* Projeção do mês pelo ritmo (vendido ÷ dias úteis passados × dias úteis do mês). */
  function projecaoMes(realizado, fr) {
    if (!fr.passados) return null;
    return realizado / fr.passados * fr.du;
  }

  /* Ritmo do mês (alvo diário). */
  function ritmoMes(meta, realizado, fr) {
    const alvoDia = fr.du && meta > 0 ? meta / fr.du : null;
    const esperado = alvoDia == null ? null : alvoDia * fr.passados;
    const falta = meta > 0 ? Math.max(0, meta - (realizado || 0)) : null;
    const precisaDia = falta == null || !fr.restantes ? null : falta / fr.restantes;
    return { alvoDia, esperado, desvio: esperado == null ? null : (realizado || 0) - esperado, falta, precisaDia };
  }

  /* Cobertura do que falta = propostas abertas ÷ (meta − realizado). Não é probabilidade. */
  const FAIXAS_COB = [
    { k: 'crit', nome: 'Não cobre', min: -Infinity },
    { k: 'abx', nome: 'Apertada', min: 1 },
    { k: 'aten', nome: 'Justa', min: 1.5 },
    { k: 'ating', nome: 'Boa', min: 2 },
    { k: 'exc', nome: 'Folgada', min: 3 },
  ];
  function cobertura(propostasAbertas, meta, realizado) {
    if (!(meta > 0)) return { x: null, k: 'n', nome: 'Sem meta', falta: null };
    const falta = Math.max(0, meta - (realizado || 0));
    if (falta <= 0) return { x: null, k: 'exc', nome: 'Meta batida', falta: 0 };
    const x = (propostasAbertas || 0) / falta;
    let f = FAIXAS_COB[0];
    FAIXAS_COB.forEach((g) => { if (x >= g.min) f = g; });
    return { x, k: f.k, nome: f.nome, falta };
  }

  /* Rampa do vendedor novo: percentual da meta cheia pelo trimestre de casa (1º, 2º, 3º, 4º+).
     Sem data de início: null (a tela diz "sem data de início"). */
  function rampaPct(inicio, ano, mes, rampa) {
    if (!inicio) return null;
    const [ai, mi] = inicio.split('-').map(Number);
    const meses = (ano - ai) * 12 + (mes - mi); // 0 = mês de entrada
    if (meses < 0) return 0;
    const tri = Math.floor(meses / 3);
    const r = Array.isArray(rampa) && rampa.length === 4 ? rampa : [30, 50, 75, 100];
    return tri >= 3 ? Number(r[3]) : Number(r[tri]);
  }
  const mesDeCasa = (inicio, ano, mes) => {
    if (!inicio) return null;
    const [ai, mi] = inicio.split('-').map(Number);
    return (ano - ai) * 12 + (mes - mi) + 1;
  };

  /* Soma das partes × meta do todo: sugestão de 5% a 10% acima. Só aviso, não bloqueia. */
  function avisoSoma(metaTodo, soma) {
    if (!(metaTodo > 0) || !(soma > 0)) return { k: 'n', nome: 'Sem meta', dif: null };
    const dif = soma / metaTodo - 1;
    if (Math.abs(dif) <= 0.0005) return { k: 'v', nome: 'Fecha com a meta', dif };
    if (dif < 0) return { k: 'r', nome: 'Somam menos que o total', dif };
    if (dif < 0.05) return { k: 'a', nome: 'Abaixo da faixa sugerida', dif };
    if (dif > 0.10) return { k: 'a', nome: 'Acima da faixa sugerida', dif };
    return { k: 'v', nome: 'Dentro da faixa sugerida', dif };
  }

  /* Venda que conta para a meta: a mesma regra da tela Vendas (Art. 44), definida uma vez só em crm-metas-calc.js.
     A venda a empresa do grupo é válida, mas não conta aqui. */
  const valida = C.contaNaMeta;
  const num = (x) => Number(x) || 0;
  const r2 = (x) => Math.round(x * 100) / 100;

  /* Realizado por mês (1–12) de um ano, só vendas válidas. */
  function porMes(vendas, ano) {
    const out = new Array(12).fill(0);
    vendas.forEach((v) => {
      if (!valida(v) || Number(String(v.data_venda).slice(0, 4)) !== ano) return;
      out[Number(String(v.data_venda).slice(5, 7)) - 1] += num(v.valor_total);
    });
    return out.map(r2);
  }

  /* Agregados de um período: total (valor da venda), por vendedor (valor da venda), por família e por
     vendedor × família (soma dos ITENS — a família é do produto). Vendedor nulo vira 'sem'. */
  function agregar(vendas, itens, grupoDoItem) {
    const ok = vendas.filter(valida);
    const ids = new Map(ok.map((v) => [Number(v.codigo_pedido), v]));
    const porVendedor = new Map(), porFamilia = new Map(), porVendFam = new Map();
    let total = 0;
    ok.forEach((v) => {
      const k = v.vendedor_codigo == null ? 'sem' : String(v.vendedor_codigo);
      porVendedor.set(k, num(porVendedor.get(k)) + num(v.valor_total));
      total += num(v.valor_total);
    });
    (itens || []).forEach((i) => {
      const v = ids.get(Number(i.codigo_pedido));
      if (!v) return;
      const fam = grupoDoItem(i);
      const k = v.vendedor_codigo == null ? 'sem' : String(v.vendedor_codigo);
      porFamilia.set(fam, num(porFamilia.get(fam)) + num(i.valor_total));
      porVendFam.set(k + '|' + fam, num(porVendFam.get(k + '|' + fam)) + num(i.valor_total));
    });
    const arred = (m) => new Map([...m.entries()].map(([a, b]) => [a, r2(b)]));
    return { total: r2(total), porVendedor: arred(porVendedor), porFamilia: arred(porFamilia), porVendFam: arred(porVendFam), qtd: ok.length };
  }

  /* Participação do 1º, dos 3 primeiros e dos demais no total (inclui "sem vendedor" entre os demais). */
  function concentracao(porVendedor, total) {
    if (!(total > 0)) return null;
    const nomeados = [...porVendedor.entries()].filter(([k]) => k !== 'sem').map(([, v]) => v).sort((a, b) => b - a);
    const p1 = (nomeados[0] || 0) / total;
    const p3 = nomeados.slice(0, 3).reduce((s, x) => s + x, 0) / total;
    return { primeiro: p1, tres: p3, demais: Math.max(0, 1 - p3) };
  }

  /* Clientes novos do mês: primeira venda válida do cliente no histórico do hub cai no mês. Antes de
     `desde` (ano-mês) não calcula (histórico do hub começa em 2025 e incharia o primeiro ano). */
  function clientesNovos(vendas, ano, mes, desde) {
    if (desde && ano + '-' + pad(mes) < desde) return null;
    const primeira = new Map();
    vendas.forEach((v) => {
      if (!valida(v) || v.codigo_cliente == null) return;
      const k = String(v.codigo_cliente);
      if (!primeira.has(k) || v.data_venda < primeira.get(k)) primeira.set(k, v.data_venda);
    });
    const ini = inicioMes(ano, mes), fim = fimMes(ano, mes);
    return [...primeira.entries()].filter(([, dt]) => dt >= ini && dt <= fim).map(([k]) => k);
  }

  /* Valor digitado ("1.234,56", "1234.56", "") → número ou null. */
  function lerValor(s) {
    const t = String(s == null ? '' : s).replace(/[R$\s]/g, '');
    if (!t) return null;
    let x = t;
    if (x.includes(',') && x.includes('.')) x = x.lastIndexOf(',') > x.lastIndexOf('.') ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, '');
    else if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.');
    else if ((x.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(x)) x = x.replace(/\./g, '');
    const n = Number(x);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  /* Meta anual da empresa nos 12 meses, pelo `pesos` de cada mês. Mês fechado (`fechados[i]` = meta já travada) fica
     como está e sai do total a distribuir; o resto vai para os meses abertos, e o último deles recebe a sobra dos
     centavos: a soma do ano é sempre o total pedido. Devolve null quando os fechados já passam do total ou não há
     mês aberto; mês fechado volta como null (não se mexe). */
  function distribuirAno(total, pesos, fechados) {
    const abertos = pesos.map((_, i) => i).filter((i) => fechados[i] == null);
    const resta = r2(total - fechados.reduce((s, x) => s + num(x), 0));
    if (!abertos.length || resta < 0) return null;
    const soma = abertos.reduce((s, i) => s + num(pesos[i]), 0);
    const ultimo = abertos[abertos.length - 1];
    let acumulado = 0;
    return pesos.map((p, i) => {
      if (fechados[i] != null) return null;
      const v = i === ultimo ? r2(resta - acumulado) : r2(resta * (soma > 0 ? num(p) / soma : 1 / abertos.length));
      acumulado = r2(acumulado + v);
      return v;
    });
  }

  /* Peso de cada mês no ano: soma das vendas que contam nos dois anos anteriores (o hub tem histórico desde 2025), para
     uma venda grande de um ano só não puxar o mês. Sem histórico, os dias úteis. */
  function pesosMes(vendas, ano) {
    const a = porMes(vendas, ano - 1), b = porMes(vendas, ano - 2);
    const base = a.map((x, i) => x + b[i]);
    const historico = base.some((x) => x > 0);
    return { historico, pesos: historico ? base : base.map((_, i) => diasUteis(inicioMes(ano, i + 1), fimMes(ano, i + 1))) };
  }

  /* Base de cada vendedor para dividir a meta: o que vendeu em `anoBase` (só o que conta para a meta).
     - `novo`: a primeira venda no hub é depois de janeiro do ano base. A base vira o ritmo de um ano inteiro (vendido ÷
       dias úteis desde a primeira venda × dias úteis do ano), senão quem entrou no meio do ano receberia meta de meio ano;
     - `parado`: sem venda há mais de 60 dias. Vem desmarcado: a parte dele vai para os demais, na mesma proporção.
     Tudo isso é sugestão: a tela deixa trocar a base e quem entra. */
  const DIAS_PARADO = 60;
  function basesVendedores(vendas, anoBase, hoje) {
    const ini = anoBase + '-01-01', ultimo = anoBase + '-12-31';
    const fim = hoje < ultimo ? hoje : ultimo;
    /* "Parado" olha as vendas até hoje, e não só as do ano-base: dividir com o ano da meta em andamento não tira quem
       voltou a vender nele. */
    const fimMeta = (anoBase + 1) + '-12-31', agora = hoje < fimMeta ? hoje : fimMeta;
    const ultimas = new Map();
    vendas.forEach((v) => {
      if (!valida(v) || v.data_venda > agora) return;
      const cod = v.vendedor_codigo == null ? 'sem' : String(v.vendedor_codigo);
      if (!(ultimas.get(cod) >= v.data_venda)) ultimas.set(cod, v.data_venda);
    });
    const m = new Map();
    vendas.forEach((v) => {
      if (!valida(v) || v.data_venda > fim) return;
      const cod = v.vendedor_codigo == null ? 'sem' : String(v.vendedor_codigo);
      const r = m.get(cod) || { cod, vendido: 0, primeira: v.data_venda, ultima: ultimas.get(cod) };
      if (v.data_venda < r.primeira) r.primeira = v.data_venda;
      if (v.data_venda >= ini) r.vendido += num(v.valor_total);
      m.set(cod, r);
    });
    return [...m.values()].filter((r) => r.vendido > 0).map((r) => {
      const novo = r.cod !== 'sem' && r.primeira > anoBase + '-01-31';
      const parado = r.ultima < mais(agora, -DIAS_PARADO);
      const base = novo ? r.vendido / Math.max(1, diasUteis(r.primeira, fim)) * diasUteis(ini, ultimo) : r.vendido;
      return { ...r, vendido: r2(r.vendido), base: r2(base), novo, parado, entra: r.cod !== 'sem' && !parado };
    }).sort((a, b) => b.base - a.base);
  }

  /* A divisão que já está cadastrada: a base de cada um é a própria meta do ano. Quem não tem meta fica de fora. Assim,
     refazer a grade mantém a parte combinada de cada vendedor. */
  function basesCadastradas(metas, ano, bases) {
    const cad = new Map();
    metas.forEach((x) => { if (x.ano === ano && x.tipo === 'vendedor' && num(x.valor) > 0) cad.set(x.chave, (cad.get(x.chave) || 0) + num(x.valor)); });
    if (!cad.size) return null;
    const por = new Map(bases.map((b) => [b.cod, b]));
    return [...new Set([...cad.keys(), ...por.keys()])].map((cod) => ({ ...(por.get(cod) || { cod, vendido: 0 }), base: r2(cad.get(cod) || 0), entra: cad.has(cod) }))
      .sort((a, b) => b.base - a.base || b.vendido - a.vendido);
  }
  /* Quem muda de parte entre duas divisões: [{ cod, de, para }], frações do total, só diferença de 0,5 ponto ou mais. */
  function mudancasDeParte(antes, depois) {
    const parte = (l) => {
      const soma = l.reduce((s, b) => s + (b.entra ? num(b.base) : 0), 0);
      return new Map(l.map((b) => [b.cod, b.entra && soma > 0 ? num(b.base) / soma : 0]));
    };
    const a = parte(antes || []), d = parte(depois || []);
    return [...new Set([...a.keys(), ...d.keys()])].map((cod) => ({ cod, de: a.get(cod) || 0, para: d.get(cod) || 0 })).filter((x) => Math.abs(x.para - x.de) >= 0.005);
  }

  /* Meta de cada mês dividida pela proporção das bases. A sobra dos centavos fica com a maior base: a soma dos vendedores
     fecha com a meta da empresa em cada mês. `meses[i]` nulo (mês fechado) continua nulo. Devolve cod → 12 valores. */
  function dividirMeta(meses, bases) {
    const lista = bases.filter((b) => num(b.base) > 0).sort((a, b) => num(b.base) - num(a.base));
    const soma = lista.reduce((s, b) => s + num(b.base), 0);
    const out = new Map(lista.map((b) => [b.cod, new Array(12).fill(null)]));
    if (!lista.length) return out;
    meses.forEach((valor, i) => {
      if (valor == null) return;
      let resto = r2(valor);
      lista.slice(1).forEach((b) => { const x = r2(valor * num(b.base) / soma); out.get(b.cod)[i] = x; resto = r2(resto - x); });
      out.get(lista[0].cod)[i] = resto;
    });
    return out;
  }

  /* Propostas abertas que ainda valem para a cobertura: emitidas nos últimos `dias` (0 = todas). As mais antigas ficam à
     parte, contadas, porque o Omie guarda aberta a proposta que ninguém encerrou. */
  const JANELAS = [['30', '30 dias'], ['90', '90 dias'], ['180', '180 dias'], ['365', '1 ano'], ['0', 'todas']];
  const JANELA_PADRAO = '90';
  function propostasNaJanela(lista, hoje, dias) {
    const n = JANELAS.some(([k]) => k === String(dias)) ? Number(dias) : Number(JANELA_PADRAO);
    const corte = n ? mais(hoje, -n) : '';
    const dentro = [], fora = [];
    (lista || []).forEach((o) => (!n || String(o.data_emissao || '') >= corte ? dentro : fora).push(o));
    const total = (l) => r2(l.reduce((s, o) => s + num(o.valor_total), 0));
    return { dentro, fora, valor: total(dentro), valorFora: total(fora), dias: n };
  }

  /* Mudanças entre o que está no banco e o que foi digitado, por (ano, mes, tipo, chave). */
  function mudancas(atuais, digitados) {
    const out = [];
    Object.keys(digitados).forEach((k) => {
      const novo = lerValor(digitados[k]);
      const antes = atuais[k] == null ? null : Number(atuais[k]);
      if (novo == null && (antes == null || antes === 0)) return;
      const n = novo == null ? 0 : novo;
      if (antes != null && Math.abs(antes - n) < 0.005) return;
      const [ano, mes, tipo, chave] = k.split('|');
      out.push({ ano: Number(ano), mes: Number(mes), tipo, chave: chave || '', antes, depois: n });
    });
    return out;
  }

  const api = {
    FAIXAS, FAIXAS_COB, faixa, nomeFaixa, situacao, pctAtingido, diasUteis, fracaoMes, projecaoAno, projecaoMes,
    ritmoMes, cobertura, rampaPct, mesDeCasa, avisoSoma, valida, porMes, agregar, concentracao, clientesNovos,
    lerValor, distribuirAno, pesosMes, basesVendedores, basesCadastradas, mudancasDeParte, dividirMeta, JANELAS, JANELA_PADRAO, propostasNaJanela, mudancas, inicioMes, fimMes,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CrmMetasPainelCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
