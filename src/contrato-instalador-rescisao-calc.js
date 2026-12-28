/* ============================================================
   contrato-instalador-rescisao-calc.js
   Rescisão UNILATERAL do Contrato do Instalador (vpsistema#86) — regras puras:
   cláusulas sugeridas por motivo, valores e minuta da Notificação Extrajudicial.
   As cláusulas saem do `doc` gravado no próprio contrato (a numeração e a
   redação mudam entre contratos antigos e novos). Nada aqui grava.

   window.CIRescisaoCalc
   ============================================================ */
(function () {
  'use strict';

  const MOTIVOS = [
    { id: 'desistencia', label: 'Desistência do instalador', re: /(desist[êe]ncia injustificada|n[ãa]o pretende cumprir)/i },
    { id: 'abandono', label: 'Abandono da obra / falta de atuação', re: /abandono/i },
    { id: 'atraso', label: 'Atraso relevante e injustificado', re: /atraso relevante/i },
    { id: 'defeito', label: 'Execução defeituosa sem correção', re: /execu[çc][ãa]o defeituosa dos servi[çc]os, acompanhada/i },
    { id: 'outro', label: 'Outro descumprimento', re: /descumprimento de obriga[çc][õo]es contratuais essenciais/i },
  ];
  /* Valem para qualquer motivo, quando o contrato as tiver. */
  const SEMPRE = /(poder[áa] declarar resolvido|multa compensat[óo]ria equivalente)/i;

  /* Cláusulas de rescisão e penalidades do contrato, já planas: cada alínea vira uma opção própria. */
  function opcoesDeClausulas(doc) {
    const out = [];
    for (const cl of ((doc || {}).clauses || [])) {
      if (cl.id !== 'rescisao' && cl.id !== 'penalidades') continue;
      for (const it of (cl.items || [])) {
        const lista = it.list || [];
        if (cl.id === 'rescisao' && lista.length && /motivos para/i.test(it.text || '')) {
          lista.forEach((t, i) => {
            const letra = String.fromCharCode(97 + i);
            out.push({ ref: it.n + ', "' + letra + '"', texto: String(t), clausula: cl.id });
          });
        } else {
          out.push({ ref: String(it.n), texto: String(it.text || ''), clausula: cl.id });
        }
      }
    }
    return out;
  }

  function clausulasSugeridas(opcoes, motivoId) {
    const m = MOTIVOS.find((x) => x.id === motivoId);
    if (!m) return [];
    return opcoes.filter((o) => m.re.test(o.texto) || SEMPRE.test(o.texto)).map((o) => o.ref);
  }

  const centavos = (v) => Math.round((Number(v) || 0) * 100) / 100;

  /* Multa só entra se o próprio contrato a prevê (percentual lido da cláusula). */
  function valores(contrato, parcelas, opcoes, recibos) {
    const total = centavos(contrato && contrato.valor_total);
    const pago = centavos((parcelas || []).filter((p) => p.status === 'paga').reduce((t, p) => t + (Number(p.valor) || 0), 0));
    /* Recibo assinado (adiantamento, ou parcela ainda não marcada como paga) também é dinheiro entregue.
       Vai em linha separada, sem somar: a tela de pagamentos não diz quanto do adiantamento já foi abatido. */
    const quitadas = new Set((parcelas || []).filter((p) => p.status === 'paga').map((p) => p.id));
    const recibosAssinados = centavos((recibos || []).filter((r) => r.status === 'assinado' && !quitadas.has(r.parcela_id))
      .reduce((t, r) => t + (Number(r.valor) || 0), 0));
    let multaPct = null;
    for (const o of (opcoes || [])) {
      const r = o.texto.match(/multa compensat[óo]ria equivalente a (\d+(?:,\d+)?)\s*%/i);
      if (r) { multaPct = Number(r[1].replace(',', '.')); break; }
    }
    return { valorContrato: total, totalPago: pago, recibosAssinados, multaPct, multa: multaPct == null ? null : centavos(total * multaPct / 100) };
  }

  const dinheiro = (v) => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/ /g, ' ');
  /* 'AAAA-MM-DD' sem passar por Date (senão cai um dia no fuso do Brasil). */
  const dataBR = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');

  /* Modelo da notificação em cláusulas, para o Jurídico poder mudar o padrão (aba "Contrato padrão"). Os marcadores
     entre chaves recebem os dados de cada caso DEPOIS de aplicado o padrão. */
  const MARCADORES = ['motivo', 'descricao', 'fundamento', 'data', 'valores'];
  function modelo() {
    const c = (id, ord, titulo, textos) => ({ id, ord, num: ord, titulo, items: textos.map((text) => ({ text })) });
    return { clauses: [
      c('fatos', '1', 'DOS FATOS', ['Motivo: {motivo}.\n{descricao}']),
      c('fundamento', '2', 'DO FUNDAMENTO CONTRATUAL', ['{fundamento}']),
      c('rescisao', '3', 'DA RESCISÃO', ['Pelo presente instrumento, a NOTIFICANTE declara rescindido o contrato acima, por inadimplemento imputável à NOTIFICADA, com eficácia a partir de {data}. A NOTIFICANTE poderá contratar terceiros para a continuidade dos serviços.']),
      c('valores', '4', 'DOS VALORES', ['{valores}']),
      c('providencias', '5', 'DAS PROVIDÊNCIAS', ['A NOTIFICADA deverá, no prazo de 2 (dois) dias úteis do recebimento: entregar relatórios, registros e documentos técnicos da obra; devolver materiais, componentes, ferramentas e outros bens da NOTIFICANTE sob sua guarda; e preservar a segurança e a integridade dos equipamentos.']),
    ] };
  }

  function comPadrao(padrao) {
    const doc = modelo();
    const lista = (padrao && padrao.alteracoes) || [];
    if (!lista.length) return doc;
    const calc = (typeof window !== 'undefined' && window.CIClausulasCalc) || (typeof require === 'function' ? require('./contrato-instalador-clausulas-calc.js') : null);
    if (!calc) throw new Error('Contrato padrão não carregado — recarregue a página.');
    return calc.aplicarPadraoInstalador(doc, lista);
  }

  /* Minuta — sempre editável antes de emitir e a conferir pelo Jurídico. */
  function minuta({ contrato, doc, motivoId, descricao, refs, opcoes, val, data, padrao }) {
    const c = contrato || {};
    const ct = (doc || {}).contratante || {};
    const cd = (doc || {}).contratada || {};
    const motivo = (MOTIVOS.find((x) => x.id === motivoId) || {}).label || '';
    const escolhidas = (opcoes || []).filter((o) => (refs || []).includes(o.ref));
    const docCd = cd.cnpj ? 'CNPJ ' + cd.cnpj : (cd.cpf ? 'CPF ' + cd.cpf : '');
    const p = [];
    p.push('NOTIFICAÇÃO EXTRAJUDICIAL — RESCISÃO UNILATERAL DE CONTRATO');
    p.push('Guarulhos/SP, ' + dataBR(data) + '.');
    p.push('NOTIFICANTE: ' + (ct.razaoSocial || 'VERTICAL PARTS') + (ct.cnpj ? ', CNPJ ' + ct.cnpj : '') + (ct.endereco ? ', ' + ct.endereco : '') + '.');
    p.push('NOTIFICADA: ' + (cd.razao || c.contratada_nome || '') + (docCd ? ', ' + docCd : '') + (cd.endereco ? ', ' + cd.endereco : '') + '.');
    p.push('REFERÊNCIA: Contrato ' + (c.numero_documento || '') + (c.objeto_resumo ? ' — ' + c.objeto_resumo : '') + '.');
    const v = val || {};
    const linhas = ['Valor global do contrato: ' + dinheiro(v.valorContrato) + '.', 'Parcelas pagas à NOTIFICADA: ' + dinheiro(v.totalPago) + '.'];
    if (v.recibosAssinados > 0) linhas.push('Outros valores com recibo assinado pela NOTIFICADA (adiantamentos): ' + dinheiro(v.recibosAssinados) + '.');
    if (v.totalPago > 0 || v.recibosAssinados > 0) linhas.push('A NOTIFICADA deverá restituir os valores recebidos que não correspondam a serviços efetivamente executados, conforme medição.');
    if (v.multa != null) linhas.push('Multa compensatória de ' + String(v.multaPct).replace('.', ',') + '% do valor do contrato: ' + dinheiro(v.multa) + ', sem prejuízo de perdas e danos comprovados.');
    const dados = {
      motivo,
      descricao: String(descricao || '').trim(),
      fundamento: escolhidas.length ? escolhidas.map((o) => 'Item ' + o.ref + ': ' + o.texto).join('\n') : '(nenhuma cláusula marcada)',
      data: dataBR(data),
      valores: linhas.join('\n'),
    };
    /* uma passada só: texto digitado pela pessoa (fatos) não é reinterpretado */
    const preencher = (t) => String(t).replace(new RegExp('\\{(' + MARCADORES.join('|') + ')\\}', 'g'), (_, k) => dados[k]);
    comPadrao(padrao).clauses.forEach((cl) => p.push(cl.ord + '. ' + cl.titulo + '\n' + cl.items.map((it) => preencher(it.text)).join('\n')));
    p.push('Sem mais.\n\n\n______________________________\n' + (ct.razaoSocial || 'VERTICAL PARTS') + (ct.representante ? '\n' + ct.representante : ''));
    return p.join('\n\n');
  }

  const api = { modelo, MOTIVOS, opcoesDeClausulas, clausulasSugeridas, valores, minuta, dinheiro, dataBR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.CIRescisaoCalc = api;
})();
