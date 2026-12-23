/* ============================================================
   contrato-importado-calc.js — Importar contrato de venda assinado fora do sistema (fase 1).
   Regras puras (sem banco, sem tela). Spec do Cleiton (22/12/2026).
   A conferência que vale é a do banco (função contrato_importar); aqui é o aviso antes de enviar.
   ============================================================ */
(function () {
  'use strict';

  const MAX_BYTES = 50 * 1024 * 1024;
  const MEIOS = { d4sign: 'D4Sign', outra: 'Outra plataforma', fisica: 'Assinatura física' };
  const DESENHO_MODOS = {
    mesmo_pdf: 'Está no mesmo PDF do contrato',
    separado: 'Arquivo separado',
    cadastrado: 'Já cadastrado na Engenharia',
    sem_desenho: 'O contrato não tem desenho assinado',
  };

  const txt = (v) => String(v == null ? '' : v).trim();

  /* "1.234,56", "1234.56" e número viram número; vazio ou lixo viram null. */
  function paraNumero(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    let s = txt(v).replace(/[R$\s%]/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  const centavos = (n) => Math.round((n || 0) * 100);

  function somaParcelas(parcelas) {
    return (parcelas || []).reduce((s, p) => s + centavos(paraNumero(p.valor)), 0) / 100;
  }

  function parcelasFecham(parcelas, valorTotal) {
    return centavos(somaParcelas(parcelas)) === centavos(paraNumero(valorTotal));
  }

  const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(txt(s)) && !Number.isNaN(new Date(txt(s) + 'T12:00:00Z').getTime());

  /* Devolve { erros, avisos }. `hoje` em 'aaaa-mm-dd' (parâmetro para o teste). */
  function validar(f, opts) {
    const erros = [];
    const avisos = [];
    const validarDoc = (opts && opts.validarDocumento) || (window.EnderecoAPI && window.EnderecoAPI.validarDocumento);
    const hoje = (opts && opts.hoje) || new Date().toISOString().slice(0, 10);

    if (!f.arquivoContrato) erros.push('Anexe o PDF do contrato assinado.');
    if (!txt(f.numeroOriginal)) erros.push('Informe o número original do contrato.');
    if (!dataValida(f.dataAssinatura)) erros.push('Informe a data da assinatura.');
    else if (f.dataAssinatura > hoje) erros.push('A data da assinatura não pode ser no futuro.');
    if (!MEIOS[f.meio]) erros.push('Informe como o contrato foi assinado.');

    const c = f.comprador || {};
    if (!['PJ', 'PF'].includes(c.tipoPessoa)) erros.push('Informe se o comprador é pessoa jurídica ou física.');
    if (!txt(c.nome)) erros.push('Informe o nome ou a razão social do comprador.');
    if (!txt(c.documento)) erros.push('Informe o CNPJ ou CPF do comprador.');
    else if (validarDoc && ['PJ', 'PF'].includes(c.tipoPessoa)) {
      const r = validarDoc(c.tipoPessoa, c.documento);
      if (!r.ok) erros.push(r.msg);
    }
    if (!txt(c.endereco)) erros.push('Informe o endereço do comprador.');
    if (!txt((f.representante || {}).nome)) erros.push('Informe o nome do representante.');

    const eqs = f.equipamentos || [];
    if (!eqs.length) erros.push('Informe ao menos um equipamento.');
    eqs.forEach((e, i) => {
      if (!['elevador', 'escada', 'esteira'].includes(e.tipo)) erros.push(`Equipamento ${i + 1}: escolha o tipo.`);
      const q = paraNumero(e.quantidade);
      if (!q || q < 1 || !Number.isInteger(q)) erros.push(`Equipamento ${i + 1}: informe a quantidade.`);
      if (!txt(e.descricao)) erros.push(`Equipamento ${i + 1}: informe a descrição da cláusula de objeto.`);
    });

    if (!txt(f.obraEndereco)) erros.push('Informe o endereço completo de entrega.');

    const total = paraNumero(f.valorTotal);
    if (!total || total <= 0) erros.push('Informe o valor total.');
    const parcelas = f.parcelas || [];
    if (!parcelas.length) erros.push('Informe as parcelas.');
    parcelas.forEach((p, i) => {
      if (!txt(p.quando)) erros.push(`Parcela ${i + 1}: informe o vencimento ou o evento.`);
      const v = paraNumero(p.valor);
      if (!v || v <= 0) erros.push(`Parcela ${i + 1}: informe o valor.`);
    });
    if (total > 0 && parcelas.length && !parcelasFecham(parcelas, total)) {
      const msg = `A soma das parcelas (${somaParcelas(parcelas).toFixed(2)}) difere do valor total (${total.toFixed(2)}).`;
      if (txt(f.justificativaParcelas).length >= 10) avisos.push(msg);
      else erros.push(msg + ' Justifique com pelo menos 10 letras.');
    }

    if (!DESENHO_MODOS[f.desenhoModo]) erros.push('Diga onde está o desenho assinado.');
    if (f.desenhoModo === 'mesmo_pdf' && !txt(f.desenhoPaginas)) erros.push('Informe as páginas do desenho dentro do PDF.');
    if (f.desenhoModo === 'separado' && !f.arquivoDesenho) erros.push('Anexe o PDF do desenho assinado.');
    if (f.desenhoModo === 'cadastrado' && !(f.desenhoIds || []).length) erros.push('Selecione o desenho já cadastrado.');

    const s = f.situacao || {};
    if (!['sim', 'nao'].includes(s.sinalPago)) erros.push('Responda se o sinal já foi pago.');
    if (!['sim', 'nao'].includes(s.equipamentoComprado)) erros.push('Responda se o equipamento já foi comprado.');

    [f.arquivoContrato, f.arquivoDesenho, f.arquivoComprovante].filter(Boolean).forEach((a) => {
      if (a.size > MAX_BYTES) erros.push(`${a.name}: acima de 50 MB.`);
      if (!/\.pdf$/i.test(a.name || '') && a.type !== 'application/pdf') erros.push(`${a.name}: o arquivo precisa ser PDF.`);
    });
    return { erros, avisos };
  }

  const soDigitos = (v) => txt(v).replace(/\D/g, '');
  const normal = (v) => txt(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

  /* O contrato assinado vale; a lista só registra onde ele difere da proposta escolhida. */
  function divergencias(f, proposta) {
    if (!proposta) return [];
    const out = [];
    const cli = (proposta.data_json || {}).cliente || {};
    const total = paraNumero(f.valorTotal);
    const totalProp = paraNumero(proposta.valor_total);
    if (total && totalProp && centavos(total) !== centavos(totalProp)) out.push({ campo: 'Valor total', proposta: totalProp, contrato: total });
    const docProp = soDigitos(cli.cnpj || cli.cpf);
    const doc = soDigitos((f.comprador || {}).documento);
    if (docProp && doc && docProp !== doc) out.push({ campo: 'CNPJ/CPF', proposta: docProp, contrato: doc });
    const nomeProp = normal(cli.nome);
    const nome = normal((f.comprador || {}).nome);
    if (nomeProp && nome && nomeProp !== nome) out.push({ campo: 'Comprador', proposta: cli.nome, contrato: f.comprador.nome });
    return out;
  }

  /* Propostas que combinam com o que foi digitado: documento vale mais que nome, que vale mais que valor. */
  function sugerirPropostas(f, propostas) {
    const doc = soDigitos((f.comprador || {}).documento);
    const nome = normal((f.comprador || {}).nome);
    const total = paraNumero(f.valorTotal);
    return (propostas || []).map((p) => {
      const cli = (p.data_json || {}).cliente || {};
      let pontos = 0;
      if (doc && soDigitos(cli.cnpj || cli.cpf) === doc) pontos += 4;
      const nomeProp = normal(cli.nome || p.titulo);
      if (nome.length >= 5 && nomeProp && (nomeProp.includes(nome) || nome.includes(nomeProp))) pontos += 2;
      if (total && centavos(paraNumero(p.valor_total)) === centavos(total)) pontos += 1;
      return { proposta: p, pontos };
    }).filter((x) => x.pontos > 0).sort((a, b) => b.pontos - a.pontos).map((x) => x.proposta);
  }

  const api = { MAX_BYTES, MEIOS, DESENHO_MODOS, paraNumero, somaParcelas, parcelasFecham, validar, divergencias, sugerirPropostas };
  window.ContratoImportadoCalc = api;
}());
