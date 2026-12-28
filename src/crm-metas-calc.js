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

  /* "00" e "10" são "Proposta Comercial" no Omie (a "10" recebe a que voltou de pedido, quase sempre cancelada).
     `fora_motivo` vem da sincronização: pedido que só entrega ou repete uma venda já contada (regras.mjs). */
  const valida = (v) => v.etapa !== '00' && v.etapa !== '10' && !v.cancelado && !v.devolvido && !v.pendente && !v.fora_motivo;
  /* Empresa do grupo: a venda a ela aparece em "Vendido", mas não conta para a meta nem para a divisão da meta entre
     os vendedores (pedido do Gelson, 28/12/2026). Ponto único de troca: a leitura (os dois stores) marca `grupo` em
     cada venda por esta função, e as duas telas perguntam a `contaNaMeta`. */
  const doGrupo = (nome) => /^ESCAMAX\b/.test(limpa(nome));
  const contaNaMeta = (v) => valida(v) && !v.grupo;
  /* "inclui R$ X de empresas do grupo, fora da meta", ou '' quando não há. */
  function textoGrupo(vendas, brl) {
    const x = soma(vendas.filter((v) => v.grupo));
    return x > 0 ? 'inclui ' + brl(x) + ' de empresas do grupo, fora da meta' : '';
  }
  /* Primeira meta cadastrada depois do mês (ano, mes): quando o mês está sem meta, a tela diz quando ela começa. */
  function proximaMeta(metas, ano, mes, tipo, chave) {
    return (metas || []).filter((m) => m.tipo === tipo && m.chave === chave && Number(m.valor) > 0 && (m.ano > ano || (m.ano === ano && m.mes > mes)))
      .sort((x, y) => x.ano - y.ano || x.mes - y.mes)[0] || null;
  }
  /* Desafio: a meta esticada (crm_metas, tipo 'desafio'). A meta oficial é uma só; o desafio aparece ao lado dela, sempre
     com esse nome, e nunca entra em % da meta, contribuição, ritmo ou cobertura. Sem meta, ou abaixo dela, não aparece. */
  function desafioDe(vendido, desafio, meta) {
    if (!(meta > 0) || !(desafio > meta)) return null;
    return { valor: desafio, pct: vendido / desafio, falta: Math.max(0, desafio - vendido) };
  }
  /* Selo da lista para o registro que aparece mas não soma. */
  const seloFora = (v) => (!v.fora_motivo ? ''
    : (v.fora_motivo === 'entrega' ? 'Entrega' : 'Repetida') + (v.numero_origem ? ' da ' + v.numero_origem : '') + ' · fora da conta');
  /* Selo da venda que conta, mas não foi cobrada do jeito normal: só o que o próprio pedido diz (regras.mjs). */
  /* `totalProposta`: soma dos envios da proposta. O valor escrito em "Permuta: R$ ..." é da proposta inteira, então só
     com ela se sabe se a permuta é toda ou em parte. */
  const seloPagamento = (v, totalProposta) => (v.fora_motivo ? ''
    : v.pagamento === 'permuta' || (v.pagamento === 'parte_permuta' && totalProposta > 0 && Number(v.permuta_valor) >= totalProposta) ? 'Permuta'
    : v.pagamento === 'parte_permuta' ? 'Permuta em parte'
    : v.pagamento === 'sem_cobranca' ? 'Sem cobrança no Omie' : '');
  /* Quanto das vendas foi pago em permuta. Na permuta em parte, o valor escrito é da proposta inteira: conta uma vez
     por número, até o valor dela nestas vendas. `semValor`: propostas que falam em permuta sem dizer quanto. */
  function permuta(vendas) {
    const parte = new Map();
    let valor = 0;
    vendas.forEach((v) => {
      if (v.pagamento === 'permuta') valor += Number(v.valor_total) || 0;
      if (v.pagamento !== 'parte_permuta') return;
      const p = parte.get(v.numero_pedido) || { dito: 0, total: 0 };
      parte.set(v.numero_pedido, { dito: Math.max(p.dito, Number(v.permuta_valor) || 0), total: p.total + (Number(v.valor_total) || 0) });
    });
    let semValor = 0;
    parte.forEach((p) => { if (p.dito) valor += Math.min(p.dito, p.total); else semValor++; });
    return { valor: Math.round(valor * 100) / 100, semValor };
  }
  /* Soma de cada proposta (numero_pedido → valor dos envios que contam). */
  function totalPorProposta(vendas) {
    const m = new Map();
    vendas.filter(valida).forEach((v) => m.set(v.numero_pedido, (m.get(v.numero_pedido) || 0) + (Number(v.valor_total) || 0)));
    return m;
  }
  /* Parte em permuta de um envio: o valor escrito vale para a proposta, então cada envio leva a parte dele. */
  function permutaDoEnvio(v, totalProposta) {
    const valor = Number(v.valor_total) || 0, dito = Number(v.permuta_valor) || 0;
    if (v.pagamento === 'permuta') return valor;
    if (v.pagamento !== 'parte_permuta' || !dito) return 0;
    const total = totalProposta > 0 ? totalProposta : valor;
    return total > 0 ? Math.round(Math.min(dito, total) * valor / total * 100) / 100 : 0;
  }
  /* "inclui R$ X em permuta", ou '' quando não há. `brl` formata o valor. */
  function textoPermuta(vendas, brl) {
    const p = permuta(vendas);
    return [p.valor ? 'inclui ' + brl(p.valor) + ' em permuta' : '',
      p.semValor ? p.semValor + ' venda(s) com permuta sem valor informado' : ''].filter(Boolean).join(' · ');
  }
  const soma = (l, f) => Math.round(l.reduce((s, x) => s + (Number(f ? f(x) : x.valor_total) || 0), 0) * 100) / 100;

  const d = (iso) => new Date(iso + 'T12:00:00Z');
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const mais = (s, n) => iso(new Date(d(s).getTime() + n * 86400000));
  const ultimoDia = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const pad2 = (n) => String(n).padStart(2, '0');

  /* 'dia' = hoje; 'semana' = de segunda até hoje; 'mes' = do dia 1 até hoje. */
  function periodo(hoje, tipo) {
    if (tipo === 'dia') return [hoje, hoje];
    if (tipo === 'semana') return [mais(hoje, -((d(hoje).getUTCDay() + 6) % 7)), hoje];
    return [hoje.slice(0, 8) + '01', hoje];
  }
  const entre = (vendas, [ini, fim]) => vendas.filter((v) => v.data_venda >= ini && v.data_venda <= fim);

  /* Quantos dias (inclusive) há entre duas datas "AAAA-MM-DD". */
  const diasEntre = (de, ate) => Math.round((d(ate).getTime() - d(de).getTime()) / 86400000) + 1;
  /* Limita `s` ao intervalo [min, max] (datas "AAAA-MM-DD", comparadas como texto). */
  const limitarData = (s, min, max) => (s < min ? min : s > max ? max : s);

  /* Dias úteis (seg–sex, sem feriados) dentro de [de, ate], inclusive dos dois extremos. */
  function diasUteisPeriodo(de, ate) {
    let n = 0;
    for (let x = de; x <= ate; x = mais(x, 1)) if (util(x)) n++;
    return n;
  }

  /* Meses civis COMPLETOS cobertos por [de, ate] — só quando `de` é o dia 1 de um mês E `ate` é o
     último dia do mês dele (um só mês ou vários seguidos). Recorte parcial (começa depois do dia 1,
     ou termina antes do fim do mês) devolve [] — é o sinal de "sem meta para recorte parcial". */
  function mesesCompletosPeriodo(de, ate) {
    if (Number(de.slice(8)) !== 1) return [];
    const anoAte = Number(ate.slice(0, 4)), mesAte = Number(ate.slice(5, 7));
    if (Number(ate.slice(8)) !== ultimoDia(anoAte, mesAte)) return [];
    const anoDe = Number(de.slice(0, 4)), mesDe = Number(de.slice(5, 7));
    const out = [];
    let a = anoDe, m = mesDe;
    while (a < anoAte || (a === anoAte && m <= mesAte)) { out.push({ ano: a, mes: m }); m++; if (m > 12) { m = 1; a++; } }
    return out;
  }

  /* Todo (ano, mes) tocado por [de, ate] — para a carga de metas no banco (pode incluir mês com
     recorte parcial nas pontas; quem decide se usa a meta é `mesesCompletosPeriodo`). */
  function mesesTocadosPeriodo(de, ate) {
    const anoDe = Number(de.slice(0, 4)), mesDe = Number(de.slice(5, 7));
    const anoAte = Number(ate.slice(0, 4)), mesAte = Number(ate.slice(5, 7));
    const out = [];
    let a = anoDe, m = mesDe;
    while (a < anoAte || (a === anoAte && m <= mesAte)) { out.push({ ano: a, mes: m }); m++; if (m > 12) { m = 1; a++; } }
    return out;
  }

  /* Período comparativo de [de, ate]: quando `de` é o dia 1 de um mês (mês fechado, vários meses
     seguidos ou o mês em curso até hoje), compara com o mesmo nº de meses e o mesmo trecho
     imediatamente anteriores; range livre (não começa no dia 1) compara com os mesmos N dias
     imediatamente antes de `de`. */
  function periodoAnterior(de, ate) {
    if (Number(de.slice(8)) !== 1) {
      const n = diasEntre(de, ate);
      return [mais(de, -n), mais(de, -1)];
    }
    const anoDe = Number(de.slice(0, 4)), mesDe = Number(de.slice(5, 7));
    const anoAte = Number(ate.slice(0, 4)), mesAte = Number(ate.slice(5, 7)), diaAte = Number(ate.slice(8));
    const nMeses = (anoAte - anoDe) * 12 + (mesAte - mesDe) + 1;
    let anoIni = anoDe, mesIni = mesDe - nMeses;
    while (mesIni <= 0) { mesIni += 12; anoIni--; }
    let anoFim = anoAte, mesFim = mesAte - nMeses;
    while (mesFim <= 0) { mesFim += 12; anoFim--; }
    const ultimoFim = ultimoDia(anoFim, mesFim);
    const diaFim = diaAte === ultimoDia(anoAte, mesAte) ? ultimoFim : Math.min(diaAte, ultimoFim);
    return [`${anoIni}-${pad2(mesIni)}-01`, `${anoFim}-${pad2(mesFim)}-${pad2(diaFim)}`];
  }

  /* Valor esperado acumulado da meta em cada dia de [de, ate], proporcional aos dias úteis já
     passados: fica no patamar horizontal em sábados/domingos e chega a 100% da meta no último dia
     útil do período (sem meta ou sem dia útil nenhum, fica 0 o período inteiro). */
  function ritmoMeta(meta, de, ate) {
    const totalUteis = diasUteisPeriodo(de, ate);
    const out = [];
    let passados = 0;
    for (let x = de; x <= ate; x = mais(x, 1)) {
      if (util(x)) passados++;
      out.push({ iso: x, esperado: meta > 0 && totalUteis > 0 ? Math.round(((meta * passados) / totalUteis) * 100) / 100 : 0 });
    }
    return out;
  }

  /* Vendido acumulado em cada dia de [de, ate] (generaliza `acumulado`, que só olhava o mês de
     `hoje`). Agrupa primeiro por dia pra não refiltrar a lista inteira de vendas a cada dia do range. */
  function acumuladoPeriodo(vendas, de, ate) {
    const porDia = new Map();
    vendas.forEach((v) => {
      if (v.data_venda >= de && v.data_venda <= ate) porDia.set(v.data_venda, (porDia.get(v.data_venda) || 0) + (Number(v.valor_total) || 0));
    });
    const out = []; let total = 0;
    for (let x = de; x <= ate; x = mais(x, 1)) {
      total += porDia.get(x) || 0;
      out.push({ iso: x, total: Math.round(total * 100) / 100 });
    }
    return out;
  }

  /* Agrupa uma série diária (acumuladoPeriodo/ritmoMeta, mesmas datas) por dia, semana (seg–dom) ou
     mês, para a curva não desenhar um ponto por dia num range longo. Cada ponto de saída é o ÚLTIMO
     dia do grupo (o acumulado já é cumulativo, então o último dia do grupo já tem o total certo).
     `rotulo`: "dd/mm" (dia), "dd/mm a dd/mm" (semana) ou "mmm/aaaa" (mês). */
  const MESES_ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function agruparGranularidade(de, ate) {
    const dias = diasEntre(de, ate);
    return dias <= 45 ? 'dia' : dias <= 120 ? 'semana' : 'mes';
  }
  function chaveGrupo(isoData, granularidade) {
    if (granularidade === 'dia') return isoData;
    if (granularidade === 'mes') return isoData.slice(0, 7);
    /* Semana ISO simplificada: segunda-feira da semana do dia (seg–dom). */
    return mais(isoData, -((d(isoData).getUTCDay() + 6) % 7));
  }
  function rotuloGrupo(chave, granularidade) {
    if (granularidade === 'dia') return chave.slice(8) + '/' + chave.slice(5, 7);
    if (granularidade === 'mes') return MESES_ABREV[Number(chave.slice(5, 7)) - 1] + '/' + chave.slice(0, 4);
    const fim = mais(chave, 6);
    return chave.slice(8) + '/' + chave.slice(5, 7) + ' a ' + fim.slice(8) + '/' + fim.slice(5, 7);
  }
  /* `serie`/`ritmo`: saída de acumuladoPeriodo/ritmoMeta, mesmas datas em paralelo. */
  function agruparSerie(serie, ritmo, de, ate) {
    const granularidade = agruparGranularidade(de, ate);
    const ritmoDe = new Map(ritmo.map((p) => [p.iso, p.esperado]));
    const porChave = new Map();
    serie.forEach((p) => {
      const chave = chaveGrupo(p.iso, granularidade);
      porChave.set(chave, { chave, fim: p.iso, total: p.total, esperado: ritmoDe.get(p.iso) || 0 });
    });
    const pontos = [...porChave.values()].sort((a, b) => a.chave.localeCompare(b.chave))
      .map((p, i) => ({ x: i + 1, iso: p.fim, total: p.total, esperado: p.esperado, rotulo: rotuloGrupo(p.chave, granularidade), diario: granularidade === 'dia' }));
    return { granularidade, pontos };
  }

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

  /* "001/003"/"2/4" → 3/4 (maior denominador visto); sem parcela reconhecível, 0. Usado só pra achar
     o total de parcelas da proposta, nunca pra decidir se está pago. */
  function totalParcelasEsperado(titulos) {
    let maior = 0;
    titulos.forEach((x) => {
      const m = String(x.parcela || '').match(/(\d+)\s*\/\s*(\d+)/);
      if (m) maior = Math.max(maior, Number(m[2]));
    });
    return maior;
  }

  /* O adiantamento do cliente é um título; quando a nota sai, o Omie baixa com ele a parcela dela, que também
     fica "Recebido". É o mesmo dinheiro: cada adiantamento some quando há uma parcela paga igual (número e valor). */
  function semAdiantamentoBaixado(titulos, pago) {
    const chave = (x) => x.parcela + '|' + Number(x.valor);
    const baixadas = new Map();
    titulos.filter((x) => !x.adiantamento && pago(x)).forEach((x) => baixadas.set(chave(x), (baixadas.get(chave(x)) || 0) + 1));
    return titulos.filter((x) => {
      const n = x.adiantamento ? baixadas.get(chave(x)) || 0 : 0;
      if (n) baixadas.set(chave(x), n - 1);
      return !n;
    });
  }

  /* Situação do recebimento de uma venda, pelos títulos do contas a receber do pedido. O Omie só muda o texto
     do título quando ele é alterado, então o atraso é conferido pelo vencimento.
     Recebimentos incompletos (issue #1550): a sincronização só trouxe o histórico de parcelas a partir de
     01/11/2026 — uma proposta antiga pode ter só 2 dos 3 títulos no hub, os 2 pagos, e por isso pareceria
     "Recebido" sem ser. `totalParcelasEsperado` lê o denominador da própria numeração ("001/003") pra pegar
     esse caso: com todos os títulos PRESENTES pagos mas menos títulos do que a numeração promete, o rótulo
     vira "Incompleto · X de Y" — nunca "Recebido". */
  function recebimento(titulos, hoje) {
    const pago = (x) => ['RECEBIDO', 'LIQUIDADO', 'PAGO'].includes(limpa(x.situacao));
    const t = semAdiantamentoBaixado(titulos.filter((x) => limpa(x.situacao) !== 'CANCELADO'), pago);
    if (!t.length) return { rotulo: 'Sem título', tom: 'neutral', recebido: 0 };
    const pagos = t.filter(pago);
    const recebido = soma(pagos, (x) => x.valor);
    const parte = pagos.length + ' de ' + t.length;
    if (pagos.length === t.length) {
      const totalEsperado = Math.max(t.length, totalParcelasEsperado(t));
      if (totalEsperado > t.length) return { rotulo: 'Incompleto · ' + pagos.length + ' de ' + totalEsperado, tom: 'warning', recebido };
      return { rotulo: 'Recebido', tom: 'success', recebido };
    }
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

  /* Atalhos de 1 clique do seletor de período (issue #1550), a partir de `hoje`. Mínimo 01/01/2025. */
  function atalhosPeriodo(hoje) {
    const ano = Number(hoje.slice(0, 4)), mes = Number(hoje.slice(5, 7));
    const inicioTrimestre = `${ano}-${pad2(Math.floor((mes - 1) / 3) * 3 + 1)}-01`;
    const mesAtualIni = hoje.slice(0, 8) + '01';
    const mesAnteriorFim = mais(mesAtualIni, -1);
    const mesAnteriorIni = mesAnteriorFim.slice(0, 8) + '01';
    return [
      { chave: 'mes_atual', rotulo: 'Mês atual', de: mesAtualIni, ate: hoje },
      { chave: 'mes_anterior', rotulo: 'Mês anterior', de: mesAnteriorIni, ate: mesAnteriorFim },
      { chave: '7dias', rotulo: 'Últimos 7 dias', de: mais(hoje, -6), ate: hoje },
      { chave: '30dias', rotulo: 'Últimos 30 dias', de: mais(hoje, -29), ate: hoje },
      { chave: 'trimestre', rotulo: 'Trimestre atual', de: inicioTrimestre, ate: hoje },
      { chave: 'ano_atual', rotulo: 'Ano atual', de: ano + '-01-01', ate: hoje },
      { chave: '2025', rotulo: '2025 inteiro', de: '2025-01-01', ate: '2025-12-31' },
    ];
  }
  /* Nome do atalho que bate exatamente com [de, ate], ou 'Personalizado'. */
  function rotuloPeriodo(de, ate, hoje) {
    const achou = atalhosPeriodo(hoje).find((a) => a.de === de && a.ate === ate);
    return achou ? achou.rotulo : 'Personalizado';
  }

  /* Clique num dia do calendário "De/Até" do seletor de período: o 1º clique começa a seleção (zera o
     fim); o 2º fecha o intervalo, trocando a ordem se o 2º dia vier antes do 1º; um 3º clique (com os
     dois já escolhidos) começa de novo a partir dele. */
  function clicarDataRange(deAtual, ateAtual, iso) {
    if (!deAtual || ateAtual) return [iso, ''];
    return iso < deAtual ? [iso, deAtual] : [deAtual, iso];
  }

  const api = {
    filtrarLinhas, GRUPOS, recebimento, filtrar, nomeLimpo, grupoFamilia, familiasDoGrupo, parseMoeda, valida, seloFora, seloPagamento, permuta, textoPermuta, soma,
    doGrupo, contaNaMeta, textoGrupo, proximaMeta, desafioDe, totalPorProposta, permutaDoEnvio,
    periodo, entre, mais, diaUtilAnterior, diasUteis, diasUteisRestantes, mesAnterior, variacao, acumulado, ranking,
    compras, contarVendas, csv, aplicarPendente, diasEntre, limitarData, diasUteisPeriodo, mesesCompletosPeriodo,
    mesesTocadosPeriodo, periodoAnterior, ritmoMeta, acumuladoPeriodo, agruparGranularidade, agruparSerie,
    atalhosPeriodo, rotuloPeriodo, clicarDataRange,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CrmMetasCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
