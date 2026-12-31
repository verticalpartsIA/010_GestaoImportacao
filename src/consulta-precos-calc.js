/* Comercial | Pré-venda › Consulta de Preços: regras puras (window.ConsultaPrecosCalc).
   docs/modulos/04_comercial_pre_venda.md, 4.7. Testado em consulta-precos-calc.test.js. */
(function (root) {
  /* Mesma regra de consulta_precos_norm() no banco: minúsculas, sem acento, só letras, números e a vírgula decimal. */
  const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f~]/g, '').toLowerCase()
    .replace(/(\d)[.,](\d)/g, '$1~$2').replace(/[^a-z0-9~]+/g, ' ').replace(/~/g, ',').trim();
  const junto = (s) => norm(s).replace(/[^a-z0-9]/g, '');

  const TIPOS = [
    { tipo: 'elevador', re: /^elevador(es)?\b/ },
    { tipo: 'escada', re: /^escadas?( rolantes?)?\b/ },
    { tipo: 'esteira', re: /^esteiras?( rolantes?)?\b/ },
  ];
  /* Palavras que não ajudam a achar o produto e as que descrevem o equipamento (estas continuam valendo como texto). */
  const LIGACAO = new Set(['de', 'da', 'do', 'com', 'para', 'e', 'ate', 'uma', 'um']);
  const DO_EQUIPAMENTO = /^(passageiros?|carga|maca|leito|panoramicos?|homelift|mrl|mr|indoor|outdoor)$/;
  const singular = { passageiro: 'passageiros', panoramicos: 'panoramico' };
  const numero = (s) => Number(String(s).replace(',', '.'));
  /* Medida aproximada: 10% para mais ou para menos. Paradas e inclinação são exatas. */
  const perto = (v) => [Math.round(v * 90) / 100, Math.round(v * 110) / 100];
  const exato = (v) => [v, v];

  /* O que a pessoa escreveu → filtro do banco (consulta_precos_buscar) + o texto do que foi entendido.
     "elevador 6 paradas", "escada rolante 35 graus 1000mm" → equipamento por medida.
     "roldana escada rolante" ou "sensor de porta elevador" → texto comum, porque sobra palavra que não é do equipamento. */
  function interpretar(texto) {
    const bruto = String(texto == null ? '' : texto).replace(/(\d)\s*[°º]/g, '$1 graus ');
    const n = norm(bruto);
    if (n.replace(/[^a-z0-9]/g, '').length < 2) return null;
    const comum = { filtro: { codigo: junto(texto), termos: n.split(' ').filter((t) => !LIGACAO.has(t)).slice(0, 12) }, entendido: [] };
    if (!comum.filtro.termos.length) return null;
    const t = TIPOS.find((x) => x.re.test(n));
    if (!t) return comum;

    let resto = n.replace(t.re, ' ');
    const filtro = { tipo: t.tipo, termos: [] }, entendido = [];
    const tirar = (re, usar) => { resto = resto.replace(re, (...a) => { usar(...a); return ' '; }); };
    if (t.tipo === 'elevador') {
      tirar(/\b(\d{1,2}) ?paradas?\b/, (_, v) => { filtro.m2 = exato(numero(v)); entendido.push(numero(v) + (numero(v) === 1 ? ' parada' : ' paradas')); });
      tirar(/\b(\d{2,5}) ?(kg|quilos)\b/, (_, v) => { filtro.m1 = perto(numero(v)); entendido.push('cerca de ' + numero(v) + ' kg'); });
      tirar(/\b(\d{1,3}(?:,\d+)?) ?(m|metros?)\b/, (_, v) => { filtro.m3 = perto(numero(v)); entendido.push('percurso de cerca de ' + v + ' m'); });
      tirar(/\b\d portas?\b/, (x) => filtro.termos.push(...x.split(' ').slice(0, 1).map((d) => d + ' porta')));
    } else {
      tirar(/\b(\d{1,2}) ?graus?\b/, (_, v) => { filtro.m1 = exato(numero(v)); entendido.push(numero(v) + '°'); });
      const mm = (v) => { // largura do degrau ou palete vai até 1.400 mm; acima disso é desnível
        if (v <= 1400 && !filtro.m2) { filtro.m2 = perto(v); entendido.push('largura de cerca de ' + v + ' mm'); }
        else { filtro.m3 = perto(v); entendido.push('desnível de cerca de ' + v + ' mm'); }
      };
      tirar(/\b(\d{3,5}) ?mm\b/g, (_, v) => mm(numero(v)));
      tirar(/\b(\d{1,2}(?:,\d+)?) ?(m|metros?)\b/, (_, v) => mm(Math.round(numero(v) * 1000)));
    }
    for (const p of resto.split(' ').filter((x) => x && !LIGACAO.has(x))) {
      if (!DO_EQUIPAMENTO.test(p)) return comum;
      filtro.termos.push(singular[p] || p);
    }
    return { filtro, entendido };
  }

  /* Venda com mais de 12 meses: o preço aparece, com o aviso. `hoje` e `data` em AAAA-MM-DD. */
  function defasado(data, hoje) {
    if (!data) return false;
    const [a, m, d] = hoje.split('-');
    return data < (Number(a) - 1) + '-' + m + '-' + d;
  }

  const br = (n, casas) => Number(n).toLocaleString('pt-BR', casas == null ? {} : { minimumFractionDigits: casas, maximumFractionDigits: casas });
  /* "2.000 kg · 12 paradas · 35,76 m de percurso" ou "35° · 1.000 mm de largura"; medida que a descrição não traz fica de fora. */
  function medidas(l) {
    if (!l.tipo) return '';
    const u = l.tipo === 'elevador' ? [' kg', Number(l.m2) === 1 ? ' parada' : ' paradas', ' m de percurso'] : ['°', ' mm de largura', ' mm de desnível'];
    return [l.m1, l.m2, l.m3].map((v, i) => (v == null ? '' : br(v) + u[i])).filter(Boolean).join(' · ');
  }

  /* Situação da linha: 'aberto' (vendido, sem nota), 'defasado' ou 'atual'. */
  const situacao = (l, hoje) => (l.preco == null ? 'aberto' : defasado(l.data, hoje) ? 'defasado' : 'atual');

  /* Cliente escolhido que não comprou nada do que foi buscado: a primeira linha diz "Nunca comprou". */
  const nuncaComprou = (resposta, cliente) => !!cliente && resposta.situacao === 'ok' && !resposta.linhas.some((l) => l.do_cliente);

  const TEXTOS = {
    nao_existe: ['Nunca vendemos este produto.', 'Não temos este produto.'],
    nunca_vendido: ['Nunca vendemos este produto.', 'Ele está no cadastro. O preço abaixo é o de cadastro, não de venda.'],
    sem_carga: ['As notas de venda ainda estão sendo carregadas.', 'Tente de novo mais tarde. Até lá, a consulta não consegue dizer se um produto já foi vendido.'],
  };

  const api = { norm, junto, interpretar, defasado, medidas, situacao, nuncaComprou, TEXTOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ConsultaPrecosCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
