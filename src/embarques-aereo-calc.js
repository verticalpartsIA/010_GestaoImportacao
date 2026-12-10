/* ============================================================
   embarques-aereo-calc.js — Gestão Importação · Embarques Aéreo (7.12)
   Regra de negócio PURA (sem tela, sem banco), com teste de unidade.
   Spec: docs/modulos/07_suprimentos_importacao.md §7.12.

   Regimes: FORMAL (mesmo processo do marítimo, sem contêiner/free time)
   e COURIER (simplificado, compra abaixo de USD 3.000, sem desembaraço).
   O sistema NÃO calcula tributo, peso cubado nem peso taxável: a
   transportadora calcula; aqui só se registra.

   window.EmbAereoCalc
   ============================================================ */
(function () {
  'use strict';

  const REGIMES = [{ id: 'formal', label: 'Formal' }, { id: 'courier', label: 'Courier' }];
  /* Formal = as seis etapas do marítimo. Courier = fluxo curto (suposição E da spec, a confirmar com Compras). */
  const ETAPAS = {
    formal: ['Pagamento', 'Produção', 'Embarque', 'Desembaraço', 'Entrega', 'Concluído'],
    courier: ['Cotação', 'Contratado', 'Em trânsito', 'Entregue'],
  };
  const ETAPA_FINAL = { formal: 'Concluído', courier: 'Entregue' };
  /* Courier não tem Aduaneiro nem Faturamento: a transportadora entrega direto na Vertical. */
  const ABAS = {
    formal: ['identificacao', 'pagamentos', 'frete', 'embarque', 'aduaneiro', 'faturamento', 'entrega'],
    courier: ['identificacao', 'pagamentos', 'frete', 'embarque', 'entrega'],
  };
  const TODAS_ABAS = ['identificacao', 'pagamentos', 'frete', 'embarque', 'aduaneiro', 'faturamento', 'entrega'];
  const CANAIS = ['Verde', 'Amarelo', 'Vermelho', 'Cinza'];
  const MOEDAS = ['USD', 'BRL', 'EUR'];
  /* Regra informada pelo time de Compras (03/12/2026): courier só para compras abaixo de USD 3.000. */
  const LIMITE_COURIER_USD = 3000;

  const regimeValido = (r) => r === 'formal' || r === 'courier';
  const rotuloRegime = (r) => (REGIMES.find((x) => x.id === r) || {}).label || '—';
  const etapasDoRegime = (r) => (ETAPAS[r] || []).slice();
  const etapaPadrao = (r) => (ETAPAS[r] || [''])[0];
  const etapaValida = (r, e) => (ETAPAS[r] || []).includes(e);
  /* Troca de regime com etapa que não existe no novo: volta para a primeira, nunca fica etapa inválida. */
  const ajustarEtapa = (r, e) => (etapaValida(r, e) ? e : etapaPadrao(r));
  const ehFinal = (r, e) => !!ETAPA_FINAL[r] && e === ETAPA_FINAL[r];
  const abasDoRegime = (r) => (ABAS[r] || ABAS.formal).slice();
  /* Aba pedida pela URL que não existe no regime (ex.: aduaneiro no courier) cai na primeira. */
  const abaValida = (r, aba) => ((ABAS[r] || ABAS.formal).includes(aba) ? aba : 'identificacao');

  /* IATA = 3 letras. Digitou minúscula ou espaço: normaliza. */
  const normalizarIata = (s) => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
  const iataValido = (s) => /^[A-Z]{3}$/.test(String(s == null ? '' : s).trim().toUpperCase());

  /* Aceita "1.200,50" (pt-BR) e "1200.5". Vazio ou lixo = null (nunca vira 0 sem querer).
     O texto INTEIRO precisa ser número: "123abc" é inválido (parseFloat aceitaria o prefixo e salvaria 123). */
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    let s = String(v).trim().replace(/\s/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    const n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  /* ---------- Cotações de frete (simplificadas: sem limite de quatro) ---------- */
  function novaCotacao(hoje, rand) {
    const r = typeof rand === 'function' ? rand : Math.random;
    const id = 'COT-' + Math.floor(r() * 0xffffffff).toString(16).padStart(8, '0');
    return { id, fornecedor_id: null, transportadora: '', data_cotacao: hoje || '', valor: '', moeda: 'USD', eta: '', observacao: '', anexos: [], contratada: false };
  }

  /* Lê o que veio do banco (jsonb) e garante o formato; no máximo UMA contratada (vale a primeira). */
  function normalizarCotacoes(raw) {
    if (!Array.isArray(raw)) return [];
    let achou = false;
    return raw.filter((c) => c && typeof c === 'object').map((c) => {
      const contratada = !!c.contratada && !achou;
      if (contratada) achou = true;
      return {
        id: c.id || novaCotacao().id,
        fornecedor_id: c.fornecedor_id || null,
        transportadora: c.transportadora || '',
        data_cotacao: c.data_cotacao || '',
        valor: c.valor == null ? '' : c.valor,
        moeda: MOEDAS.includes(c.moeda) ? c.moeda : 'USD',
        eta: c.eta || '',
        observacao: c.observacao || '',
        anexos: Array.isArray(c.anexos) ? c.anexos : [],
        contratada,
      };
    });
  }

  /* Clicar de novo na contratada desmarca; clicar em outra troca. Nunca duas. */
  function marcarContratada(lista, id) {
    const l = Array.isArray(lista) ? lista : [];
    const alvo = l.find((c) => c.id === id);
    const desmarcar = !!(alvo && alvo.contratada);
    return l.map((c) => ({ ...c, contratada: !desmarcar && c.id === id }));
  }
  const contratada = (lista) => (Array.isArray(lista) ? lista : []).find((c) => c && c.contratada) || null;

  /* A contratada preenche os campos únicos do embarque ao salvar (como a vencedora do marítimo). */
  function aplicarContratada(lista) {
    const c = contratada(lista);
    if (!c) return null;
    return { transportadora: c.transportadora || null, transportadora_id: c.fornecedor_id || null, valor_frete: num(c.valor), moeda_frete: MOEDAS.includes(c.moeda) ? c.moeda : 'USD' };
  }

  /* Menor valor por moeda, só quando há 2+ cotações na mesma moeda (comparar USD com BRL não faz sentido). */
  function menoresPorMoeda(lista) {
    const porMoeda = {};
    (Array.isArray(lista) ? lista : []).forEach((c) => {
      const v = num(c.valor); if (v == null || v <= 0) return;
      const m = c.moeda || 'USD';
      (porMoeda[m] = porMoeda[m] || []).push({ id: c.id, v });
    });
    const out = {};
    Object.keys(porMoeda).forEach((m) => {
      if (porMoeda[m].length < 2) return;
      out[m] = porMoeda[m].reduce((a, b) => (b.v < a.v ? b : a)).id;
    });
    return out;
  }

  /* ---------- Limite do courier (USD 3.000) ---------- */
  /* Só AVISA, nunca bloqueia: a decisão é da equipe. P.I. em outra moeda não é convertida (sem câmbio confiável aqui). */
  function alertaLimiteCourier(regime, pis, limite) {
    if (regime !== 'courier') return null;
    const lim = limite == null ? LIMITE_COURIER_USD : limite;
    const lista = Array.isArray(pis) ? pis : [];
    if (!lista.length) return null;
    let totalUsd = 0; const outras = new Set();
    lista.forEach((p) => {
      const v = num(p.valor_total) || 0;
      const m = p.moeda || 'USD';
      if (m === 'USD') totalUsd += v; else outras.add(m);
    });
    const fmt = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (totalUsd > lim) {
      return { nivel: 'aviso', totalUsd, msg: 'A P.I. soma USD ' + fmt(totalUsd) + ', acima do limite de USD ' + fmt(lim) + ' que o time usa para courier. Confira se o regime certo não é o Formal.' };
    }
    if (outras.size) {
      return { nivel: 'indeterminado', totalUsd, msg: 'Há P.I. em ' + Array.from(outras).join(', ') + ': não deu para conferir o limite de USD ' + fmt(lim) + ' do courier.' };
    }
    return null;
  }

  /* ---------- Vínculo com P.I. ---------- */
  /* pisSelecionadas: P.I. marcadas; mapaAereo: { pi_id: embarque_id } de TODOS os vínculos aéreos;
     embarqueId: o embarque que está sendo editado (a ligação com ele mesmo não é aviso). */
  function avisosVinculo(pisSelecionadas, mapaAereo, embarqueId) {
    const msgs = [];
    (Array.isArray(pisSelecionadas) ? pisSelecionadas : []).forEach((p) => {
      const nome = 'P.I. ' + (p.numero_pi || p.id);
      if (p.embarque_id) msgs.push(nome + ' já está vinculada a um embarque marítimo. Vincular também ao aéreo duplica o controle da mesma importação.');
      const outro = mapaAereo && mapaAereo[p.id];
      if (outro && outro !== embarqueId) msgs.push(nome + ' já está vinculada a outro embarque aéreo.');
    });
    return msgs;
  }

  /* ---------- Escolha de embarque na tela de P.I. (10/12/2026) ----------
     Um único select com grupos: o valor é "m:<id>" (marítimo) ou "a:<id>" (aéreo). Uma P.I. é de UMA modalidade só,
     então a escolha já nasce exclusiva. Vazio = sem embarque. */
  function codificarEscolha(maritimoId, aereoId) {
    if (maritimoId && aereoId) return 'm:' + maritimoId; /* dado inconsistente: o marítimo prevalece */
    if (maritimoId) return 'm:' + maritimoId;
    if (aereoId) return 'a:' + aereoId;
    return '';
  }
  function decodificarEscolha(v) {
    const t = String(v || '');
    if (t.startsWith('m:') && t.length > 2) return { maritimoId: t.slice(2), aereoId: null };
    if (t.startsWith('a:') && t.length > 2) return { maritimoId: null, aereoId: t.slice(2) };
    return { maritimoId: null, aereoId: null };
  }

  /* ---------- Validação e payload ---------- */
  const NUM_CAMPOS = ['valor_frete', 'valor_pago_rs', 'peso_bruto_kg', 'volume_m3', 'custos_estimativa_rs', 'valor_faturamento_rs', 'valor_numerario_rs'];
  const TXT_CAMPOS = ['nome', 'transportadora', 'awb', 'companhia_aerea', 'numero_voo', 'ref_despachante', 'duimp', 'status_conferencia', 'motivo_exigencia', 'obs_financeiras', 'local_entrega', 'observacoes'];
  const DATA_CAMPOS = ['data_carregamento', 'etd_original', 'etd_atual', 'eta_original', 'eta_atual', 'presenca_carga', 'data_registro_duimp', 'data_conferencia', 'data_limite_entrega', 'data_entrega'];
  const ROTULO = {
    valor_frete: 'Valor do frete', valor_pago_rs: 'Valor pago à transportadora', peso_bruto_kg: 'Peso bruto', volume_m3: 'Cubagem',
    custos_estimativa_rs: 'Custos/estimativa', valor_faturamento_rs: 'Valor do faturamento', valor_numerario_rs: 'Valor do numerário', volumes: 'Nº de volumes',
  };

  function validar(form) {
    const f = form || {};
    const erros = []; const avisos = [];
    if (!String(f.nome || '').trim()) erros.push('Informe o nome do embarque.');
    if (!regimeValido(f.regime)) erros.push('Escolha o regime (Formal ou Courier).');
    else if (!etapaValida(f.regime, f.status_etapa)) erros.push('A etapa "' + (f.status_etapa || '') + '" não existe no regime ' + rotuloRegime(f.regime) + '.');
    ['aeroporto_origem', 'aeroporto_destino'].forEach((k) => {
      const v = String(f[k] || '').trim();
      if (v && !iataValido(v)) erros.push((k === 'aeroporto_origem' ? 'Aeroporto de origem' : 'Aeroporto de destino') + ': use o código IATA de 3 letras (ex.: GRU).');
    });
    NUM_CAMPOS.concat(['volumes']).forEach((k) => {
      const raw = f[k];
      if (raw === '' || raw == null) return;
      const n = num(raw);
      if (n == null) erros.push(ROTULO[k] + ': valor inválido.');
      else if (n < 0) erros.push(ROTULO[k] + ': não pode ser negativo.');
      else if (k === 'volumes' && Math.floor(n) !== n) erros.push(ROTULO[k] + ': use um número inteiro (a contagem não pode ter fração).');
    });
    if (f.numero_cotacao !== '' && f.numero_cotacao != null) {
      const n = num(f.numero_cotacao);
      if (n == null || n < 0 || Math.floor(n) !== n) erros.push('Nº da cotação: use um número inteiro.');
    }
    (Array.isArray(f.cotacoes_frete) ? f.cotacoes_frete : []).forEach((c, i) => {
      const v = c && c.valor;
      if (v !== '' && v != null) { const n = num(v); if (n == null || n < 0) erros.push('Cotação ' + (i + 1) + ': valor inválido.'); }
    });
    if (f.eta_atual && f.etd_atual && String(f.eta_atual) < String(f.etd_atual)) avisos.push('O ETA está antes do ETD. Confira as datas.');
    return { erros, avisos };
  }

  const vazioNull = (v) => (v === '' || v === undefined ? null : v);

  /* Só as colunas da tabela embarques_aereos; '' vira null; números viram número. NÃO apaga campo do outro regime
     (mudar o regime não perde dado já gravado). */
  function montarPayload(form) {
    const f = form || {};
    const p = {};
    TXT_CAMPOS.forEach((k) => { const v = String(f[k] == null ? '' : f[k]).trim(); p[k] = v === '' ? null : v; });
    p.nome = String(f.nome || '').trim();
    DATA_CAMPOS.forEach((k) => { p[k] = vazioNull(f[k]); });
    NUM_CAMPOS.forEach((k) => { p[k] = num(f[k]); });
    p.volumes = num(f.volumes) == null ? null : Math.round(num(f.volumes));
    p.numero_cotacao = num(f.numero_cotacao) == null ? null : Math.round(num(f.numero_cotacao));
    p.regime = f.regime;
    p.status_etapa = ajustarEtapa(f.regime, f.status_etapa);
    p.moeda_frete = MOEDAS.includes(f.moeda_frete) ? f.moeda_frete : 'USD';
    p.transportadora_id = f.transportadora_id || null;
    p.empresa_desembaraco_id = f.empresa_desembaraco_id || null;
    p.aeroporto_origem = normalizarIata(f.aeroporto_origem) || null;
    p.aeroporto_destino = normalizarIata(f.aeroporto_destino) || null;
    p.canal_parametrizacao = CANAIS.includes(f.canal_parametrizacao) ? f.canal_parametrizacao : null;
    const cots = normalizarCotacoes(f.cotacoes_frete).map((c) => ({ ...c, valor: num(c.valor) }));
    p.cotacoes_frete = cots;
    /* A contratada manda nos campos únicos de frete. */
    const c = aplicarContratada(cots);
    if (c) Object.assign(p, c);
    p.historico_etd = Array.isArray(f.historico_etd) ? f.historico_etd : [];
    p.historico_eta = Array.isArray(f.historico_eta) ? f.historico_eta : [];
    p.notas_fiscais = Array.isArray(f.notas_fiscais) ? f.notas_fiscais : [];
    p.arquivado = !!f.arquivado;
    return p;
  }

  /* ---------- Apresentação (puro: a tela só chama) ---------- */
  /* Data de HOJE no fuso local (toISOString() daria o dia seguinte à noite no Brasil). */
  function hojeISO(d) {
    const x = d || new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  /* 'AAAA-MM-DD' -> 'dd/mm/aaaa' sem passar por Date (new Date('aaaa-mm-dd') cai um dia no Brasil). */
  function fmtData(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '—';
  }
  function fmtMoeda(v, moeda) {
    const n = num(v);
    return n == null ? '—' : (moeda || 'BRL') + ' ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  window.EmbAereoCalc = {
    hojeISO, fmtData, fmtMoeda,
    REGIMES, ETAPAS, ABAS, TODAS_ABAS, CANAIS, MOEDAS, LIMITE_COURIER_USD,
    regimeValido, rotuloRegime, etapasDoRegime, etapaPadrao, etapaValida, ajustarEtapa, ehFinal, abasDoRegime, abaValida,
    normalizarIata, iataValido, num,
    novaCotacao, normalizarCotacoes, marcarContratada, contratada, aplicarContratada, menoresPorMoeda,
    alertaLimiteCourier, avisosVinculo, codificarEscolha, decodificarEscolha, validar, montarPayload,
  };
}());
