/* Contrato PADRÃO editável (Jurídico, 28/12/2026) — regras puras da tela "Contrato padrão".
   O padrão publicado é uma LISTA DE ALTERAÇÕES sobre o texto do sistema (não um texto copiado). O contrato novo guarda a lista
   vigente em form_state.padrao e os motores aplicam essa lista antes das alterações do próprio contrato.
   Como o texto muda conforme modalidade, equipamento etc., a tela mostra uma VARIAÇÃO por vez. */
(function () {
  'use strict';

  const req = (nome, arquivo) => (typeof window !== 'undefined' && window[nome]) || require(arquivo);
  const clausulas = () => req('CIClausulasCalc', './contrato-instalador-clausulas-calc.js');
  const clausulasVenda = () => req('CVClausulasCalc', './contrato-venda-clausulas-calc.js');

  const SIM_NAO = [['nao', 'Não'], ['sim', 'Sim']];
  const VARIACOES = {
    instalador: [
      { id: 'modalidade', label: 'Modalidade', opcoes: [['instalacao', 'Instalação'], ['remocao', 'Remoção'], ['remocao_adequacao', 'Remoção e adequação']] },
      { id: 'equipamento', label: 'Equipamento', opcoes: [['elevador', 'Elevador'], ['escada', 'Escada rolante'], ['esteira', 'Esteira rolante']] },
      { id: 'formaPagamento', label: 'Pagamento', opcoes: [['2', '2 parcelas'], ['3', '3 parcelas'], ['custom', 'Parcelas personalizadas']] },
      { id: 'especial', label: 'Equipamento especial', opcoes: SIM_NAO },
      { id: 'logistica', label: 'Obra a 100 km ou mais', opcoes: SIM_NAO },
    ],
    distrato: [{ id: 'transferencia', label: 'Transfere valor para outro contrato', opcoes: SIM_NAO }],
    rescisao: [],
    venda: [
      { id: 'tipoPessoa', label: 'Comprador', opcoes: [['PJ', 'Pessoa jurídica'], ['PF', 'Pessoa física']] },
      { id: 'tipoEquip', label: 'Equipamento', opcoes: [['ELEVADOR', 'Elevador'], ['ESCADA', 'Escada rolante'], ['ESTEIRA', 'Esteira rolante']] },
    ],
  };
  const variacaoInicial = (documento) => Object.fromEntries(VARIACOES[documento].map((v) => [v.id, v.opcoes[0][0]]));

  /* Dois preenchimentos da mesma variação: o que muda entre eles é dado do contrato, não texto padrão. */
  function documentoInstalador(v, cheio) {
    const CI = req('CI', './contrato-instalador-engine.js');
    const s = { ...CI.defaultState(), modalidade: v.modalidade, equipamento: v.equipamento, formaPagamento: v.formaPagamento,
      cargaEspecial: v.especial === 'sim', distancia: v.logistica === 'sim' ? '150' : '',
      parcelas: v.formaPagamento === 'custom' ? [{ desc: 'na assinatura', valor: '1,00', data: '' }] : [] };
    if (cheio) Object.assign(s, { c_razao: 'ZZ LTDA', c_cnpj: '99.999.999/0001-99', r_nome: 'ZZ', quantidade: 7, valorTotal: '987.654,32',
      obraCidade: 'ZZcidade', obraEstado: 'ZZ', localServico: 'ZZ local', destino: 'ZZ destino', descricaoServicos: 'ZZ descrição',
      capacidadeCarga: v.especial === 'sim' ? '7777' : '7', paradas: '15', tipoElevador: 'carga', distancia: v.logistica === 'sim' ? '999' : '9',
      banco: 'ZZ', agencia: '99', conta: '99', pix: 'ZZ', datasParcelas: ['2031-01-01', '2031-02-02', '2031-03-03'],
      parcelas: v.formaPagamento === 'custom' ? [{ desc: 'ZZ etapa', valor: '999,00', data: '2031-01-01' }] : [] });
    return CI.buildContract(s, 'VPNI________');
  }

  function documentoVenda(v, cheio) {
    const CV = req('CV', './contrato-venda-engine.js');
    const base = CV.defaultState();
    const comprador = { ...base.comprador, tipoPessoa: v.tipoPessoa };
    const form = { ...base, tipoEquip: v.tipoEquip, comprador };
    if (cheio) {
      Object.assign(comprador, { razao: 'ZZ Comprador', cnpj: '99.999.999/0001-99', endereco: 'ZZ endereço', rep: 'ZZ', repCpf: '999', repNacionalidade: 'zz',
        repEstadoCivil: 'zz', repProfissao: 'zz', repRg: '999', repEnderecoResidencial: 'ZZ casa', email: 'zz@zz', tel: '99' });
      Object.assign(form, { qtd: 7, carga: '999', paradas: '15', modelo: 'ZZ', largura: '999', desnivel: '999', localObra: 'ZZ obra',
        descProposta: 'ZZ descrição', equipamentosIds: ['ZZ-1', 'ZZ-2'] });
    }
    return CV.buildContract({ form, comprador, valor: cheio ? 987654.32 : 10000, sinalPct: cheio ? 37 : 30, parcelas: cheio ? 7 : 5,
      numero: cheio ? 'VPCV-9999' : 'VPCV-0000' });
  }

  function prefixoSufixo(a, b) {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    let f = 0;
    while (f < a.length - i && f < b.length - i && a[a.length - 1 - f] === b[b.length - 1 - f]) f++;
    return [a.slice(0, i), a.slice(a.length - f)];
  }

  function documentoDistrato(v, cheio) {
    const CI = req('CI', './contrato-instalador-engine.js');
    const ctx = { numeroContrato: cheio ? 'ZZ-9' : 'VPNI-0', objetoResumo: cheio ? 'ZZ objeto' : 'objeto', motivo: cheio ? 'ZZ motivo' : 'motivo',
      valorTotal: cheio ? 987654.32 : 1,
      transferencia: v.transferencia === 'sim' ? { valor: cheio ? 999 : 1, contrato_destino_numero: cheio ? 'ZZ-8' : 'VPNI-1' } : null };
    return CI.buildDistratoContract(CI.defaultState(), ctx, 'VPNI________-DISTRATO');
  }

  /* A notificação de rescisão usa marcadores ({data}, {fundamento}...): o texto pode ser reescrito; só os parágrafos que são
     apenas dados (fatos, cláusulas marcadas e valores) ficam como itens do contrato. */
  function itensDaRescisao() {
    const R = req('CIRescisaoCalc', './contrato-instalador-rescisao-calc.js');
    const soDado = new Set(['fatos', 'fundamento', 'valores']);
    return clausulas().itensEditaveis(R.modelo()).map((c) => ({ ...c, rotulo: c.ord + '. ' + c.titulo, titulo: c.titulo,
      itens: c.itens.map((it) => (soDado.has(c.id) ? { ...it, dinamico: true, molde: [it.textoPadrao, ''] } : it)) }));
  }

  /* Cláusulas da variação, a partir do texto do SISTEMA (sem padrão publicado). Item dinâmico ganha `molde`. */
  function itensDaVariacao(documento, variacao) {
    if (documento === 'rescisao') return itensDaRescisao();
    const calc = documento === 'venda' ? clausulasVenda() : clausulas();
    const montar = { venda: documentoVenda, instalador: documentoInstalador, distrato: documentoDistrato }[documento];
    const vazio = calc.itensEditaveis(montar(variacao, false));
    const cheio = {};
    calc.itensEditaveis(montar(variacao, true)).forEach((c) => c.itens.forEach((it) => { cheio[it.ref] = it.textoPadrao; }));
    return vazio.map((c) => ({ ...c, itens: c.itens.map((it) => {
      const outro = cheio[it.ref];
      return outro === it.textoPadrao ? it : { ...it, dinamico: true, molde: prefixoSufixo(it.textoPadrao, outro == null ? '' : outro) };
    }) }));
  }

  const chaveDe = (item) => (item.dinamico ? { chave: 'molde', molde: item.molde } : { chave: 'texto' });
  /* A alteração publicada vale para este item da tela? */
  const vale = (a, clausulaId, item) => a.clausula === clausulaId && a.tipo !== 'titulo' && a.tipo !== 'clausula'
    && clausulas().casa(a, item.textoPadrao, item.ref);

  /* Grava na lista: um item só tem uma troca (alterado OU suprimido) e uma cláusula só um título; inclusões e cláusulas novas somam. */
  function gravar(lista, nova, item) {
    const troca = (a) => nova.tipo !== 'incluida' && nova.tipo !== 'clausula' && a.clausula === nova.clausula
      && (nova.tipo === 'titulo' ? a.tipo === 'titulo' : (a.tipo === 'alterada' || a.tipo === 'suprimida') && !!item && vale(a, nova.clausula, item));
    const mesma = (a) => a.id === nova.id || troca(a);
    const i = lista.findIndex(mesma);
    if (i < 0) return lista.concat(nova);
    return lista.flatMap((a, k) => (k === i ? [nova] : mesma(a) ? [] : [a]));
  }

  function validar(a) {
    const min = clausulas().MOTIVO_MIN;
    if ((a.tipo === 'titulo' && !String(a.texto || '').trim()) || (a.tipo === 'clausula' && !String(a.titulo || '').trim())) return 'Escreva o título.';
    if (a.tipo === 'clausula' && !(a.itens || []).length) return 'Escreva pelo menos um item.';
    if ((a.tipo === 'alterada' || a.tipo === 'incluida') && !String(a.texto || '').trim()) return 'Escreva o texto.';
    if (String(a.motivo || '').trim().length < min) return 'Explique o motivo (mínimo ' + min + ' letras).';
    return '';
  }

  /* Alterações que não se encaixam em NENHUMA variação (o texto do sistema mudou): a tela avisa antes de publicar. */
  function semCorrespondencia(documento, lista) {
    let pendentes = (lista || []).slice();
    const combos = VARIACOES[documento].reduce((acc, v) => acc.flatMap((c) => v.opcoes.map(([o]) => ({ ...c, [v.id]: o }))), [{}]);
    for (const v of combos) {
      if (!pendentes.length) break;
      const cls = itensDaVariacao(documento, v);
      pendentes = pendentes.filter((a) => !cls.some((c) => (a.tipo === 'titulo' || a.tipo === 'clausula'
        ? a.clausula === c.id : c.itens.some((it) => vale(a, c.id, it)))));
    }
    return pendentes;
  }

  const api = { VARIACOES, variacaoInicial, itensDaVariacao, chaveDe, vale, gravar, validar, semCorrespondencia };
  if (typeof window !== 'undefined') window.ContratoPadraoCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}());
