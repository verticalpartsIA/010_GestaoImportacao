/* ============================================================
   contrato-venda-engine.js
   Template do Contrato de Compra e Venda de Equipamentos (Cliente).
   Reproduz a minuta oficial "MINUTA CONTRATUAL VERTICALPARTS" (16 páginas,
   revisada pelo Jurídico) cláusula por cláusula — nada resumido.
   Exporta window.CV = { ... } pra não colidir.
   Sem React, sem persistência — só lógica do documento.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- VENDEDORA (fixo) ---------- */
  const VENDEDORA = {
    razao: 'VERTICAL PARTS – INDUSTRIA E COMERCIO DE PEÇAS PARA ESCADAS, ESTEIRAS ROLANTES E ELEVADORES LTDA-ME',
    fantasia: 'Vertical Parts',
    cnpj: '15.822.325/0001-27',
    endereco: 'Rua Armandina Braga de Almeida, nº 383, Jd. Santa Emilia, Guarulhos/SP, CEP 07.141-003',
    cidade: 'Guarulhos/SP',
    rep: 'DIEGO YUTAKA MAENO',
    repQualif: 'brasileiro, casado, empresário, portador do RG 23.401.535-4, SSP/SP, inscrito no CPF nº 249.432.208-19',
    repCpf: '249.432.208-19',
    repCargo: 'CEO',
    /* Chave PIX é o próprio CNPJ da VENDEDORA (cima) — nunca digitar um valor
       solto aqui, pra não divergir se o CNPJ acima for corrigido um dia. */
    banco: 'Banco Santander',
    agencia: '2206',
    contaCorrente: '13002295-4',
  };

  /* ---------- Contatos fixos da VENDEDORA (cláusula 10.1) ---------- */
  const CONTATOS_VP = [
    { nome: 'Diego Yutaka Maeno', cargo: 'CEO', rotulo: 'Cargo: ', tel: '(11) 99462-1946', email: 'diego@verticalparts.com.br', fim: ';' },
    { nome: 'Regiane Rocha',      cargo: 'Comercial', rotulo: 'Depto. ', tel: '(11) 99898-1275', email: 'regiane.rocha@verticalparts.com.br', fim: ';' },
    { nome: 'Alexandre Schmidt',  cargo: '',            tel: '(11) 94250-1627', email: 'engenharia@verticalparts.com.br' },
    { nome: 'Juliana Anderson',   cargo: '',            tel: '(11) 94460-6396', email: 'financeiro@verticalparts.com.br' },
  ];

  const EQUIPAMENTOS = {
    ELEVADOR: {
      key: 'ELEVADOR', label: 'Elevador', glyph: 'elevador',
      fields: [
        { id: 'tipo',          label: 'Tipo de elevador',           type: 'select', options: ['Panorâmico', 'Carga', 'Social', 'Montacargas'] },
        { id: 'carga',         label: 'Capacidade de carga (kg)',   type: 'number', placeholder: 'ex: 630', suffix: 'kg' },
        { id: 'paradas',       label: 'Quantidade de paradas',      type: 'select', options: ['5', '10', '15', '20', '25+', 'Personalizado'] },
        { id: 'cargaEspecial', label: 'Marcar como Carga Especial', type: 'toggle' },
      ],
    },
    ESCADA: {
      key: 'ESCADA', label: 'Escada Rolante', glyph: 'escada',
      fields: [
        { id: 'modelo',     label: 'Modelo',                type: 'text',   placeholder: 'ex: OAK 30°' },
        { id: 'largura',    label: 'Largura do degrau',     type: 'select', options: ['600mm', '800mm', '1000mm', '1200mm'] },
        { id: 'velocidade', label: 'Velocidade',            type: 'select', options: ['0,5 m/s', '0,65 m/s'] },
        { id: 'desnivel',   label: 'Desnível / altura (m)', type: 'number', placeholder: 'ex: 4,5', suffix: 'm' },
      ],
    },
    ESTEIRA: {
      key: 'ESTEIRA', label: 'Esteira Rolante', glyph: 'esteira',
      fields: [
        { id: 'modelo',     label: 'Modelo',                       type: 'text',   placeholder: 'ex: TRAVELLATOR 12°' },
        { id: 'largura',    label: 'Largura da esteira',           type: 'select', options: ['800mm', '1000mm', '1200mm'] },
        { id: 'velocidade', label: 'Velocidade',                   type: 'select', options: ['0,5 m/s', '0,65 m/s'] },
        { id: 'desnivel',   label: 'Desnível / comprimento (m)',   type: 'number', placeholder: 'ex: 22', suffix: 'm' },
      ],
    },
  };

  /* ---------- Máscaras / formatação ---------- */
  function onlyDigits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  /* CPF com dígito verificador (rejeita 111.111.111-11 etc.). */
  function isCPFValid(v) {
    const d = onlyDigits(v);
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    const dv = (base) => {
      let soma = 0;
      for (let i = 0; i < base.length; i++) soma += parseInt(base[i], 10) * (base.length + 1 - i);
      const r = (soma * 10) % 11;
      return r === 10 ? 0 : r;
    };
    return dv(d.slice(0, 9)) === parseInt(d[9], 10) && dv(d.slice(0, 10)) === parseInt(d[10], 10);
  }
  /* Documento do cliente vindo da Proposta/Cadastro: decide PF × PJ.
     PF quando tipo_pessoa/tipoPessoa = 'PF', quando há `cpf`, ou quando o campo
     `cnpj` traz 11 dígitos / texto "CPF: ..." (jeito antigo de contornar a falta
     de campo — ex.: cotação 1004). Devolve { tipoPessoa, cnpj, cpf } com CNPJ e
     CPF só em dígitos (a máscara fica por conta da tela). */
  function documentoDoCliente(cli) {
    cli = cli || {};
    const dCnpj = onlyDigits(cli.cnpj);
    const dCpf = onlyDigits(cli.cpf);
    const pf = String(cli.tipo_pessoa || cli.tipoPessoa || '').toUpperCase() === 'PF'
      || (!!dCpf && dCnpj.length !== 14)
      || /cpf/i.test(String(cli.cnpj || ''))
      || (dCnpj.length === 11 && !dCpf);
    if (pf) return { tipoPessoa: 'PF', cnpj: '', cpf: dCpf || (dCnpj.length === 11 ? dCnpj : '') };
    return { tipoPessoa: 'PJ', cnpj: dCnpj, cpf: dCpf };
  }
  /* Cronograma de pagamento da Proposta → campos do contrato (sinal %, parcelas do saldo e valores de cada parcela).
     `valores` = proposta.data_json.elevador.valores; `total` = valor total da proposta.
     O SINAL vem do valor real da 1ª linha ("Sinal de 43,40% …" = R$ 102.075,16), não de um 40% fixo: o vendedor pode
     ter ajustado o cronograma (17/11/2026, cotação 1004). Mantido em precisão total — arredondar a % faria o sinal
     deixar de bater com as parcelas e o contrato cair na divisão em parcelas iguais. Devolve null quando a proposta
     não traz forma de pagamento (o contrato mantém o que já tinha). */
  function cronogramaDaProposta(valores, total) {
    valores = valores || {};
    const num = (v) => {
      const s = String(v == null ? '' : v).trim();
      if (!s) return NaN;
      return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
    };
    if (valores.formaTipo === 'vista') return { sinalPct: 100, parcelas: 0, parcelasDetalhe: null };
    if (valores.formaTipo === 'parcelado' && Number(valores.qtdParcelas) > 0) {
      const q = Number(valores.qtdParcelas);
      const linhas = Array.isArray(valores.parcelas) ? valores.parcelas : [];
      let sinalPct = 40; // padrão da Proposta quando não há cronograma detalhado
      let detalhe = null;
      if (linhas.length === q && /sinal/i.test(String(linhas[0] && linhas[0].desc))) {
        const sinalV = num(linhas[0].valor);
        const resto = linhas.slice(1).map((l) => num(l.valor));
        if (resto.length && resto.every((x) => Number.isFinite(x) && x > 0)) detalhe = resto;
        if (Number.isFinite(sinalV) && sinalV > 0 && total > 0 && sinalV < total) sinalPct = (sinalV / total) * 100;
      }
      return { sinalPct, parcelas: Math.max(q - 1, 0), parcelasDetalhe: detalhe };
    }
    return null;
  }
  /* Papel de quem assina pelo COMPRADOR no bloco de assinaturas digitais: pessoa física assina por si ("Comprador");
     pessoa jurídica, pelo representante ("Representante legal do Comprador"). Aceita o `doc` do contrato
     (assinatura.comprador.pf) ou o `form_state` do registro (comprador.tipoPessoa). */
  function papelAssinaturaComprador(origem) {
    origem = origem || {};
    const pf = !!(origem.assinatura && origem.assinatura.comprador && origem.assinatura.comprador.pf)
      || !!(origem.comprador && origem.comprador.tipoPessoa === 'PF');
    return pf ? 'Comprador' : 'Representante legal do Comprador';
  }
  /* Quantidade de paradas da especificação da Proposta: "04/04/04" (andares/paradas/portas) → "4". Vazio se não houver número. */
  function paradasDaEspecificacao(spec) {
    const m = String((spec && spec.andaresParadasPortas) || '').match(/\d+/);
    return m ? String(parseInt(m[0], 10)) : '';
  }
  /* Cadastro de Clientes primeiro, texto da Proposta só como reserva (decisão do Gelson, 17/11/2026,
     "opção A"). `cli` = proposta.data_json.cliente; `cad` = linha de `clientes` (ou null).
     Campo a campo: o que o cadastro tem vence; o que está vazio no cadastro cai para a proposta.
     O ENDEREÇO vai em bloco (logradouro, bairro, cidade, UF, CEP): se o cadastro tem logradouro,
     usa o endereço inteiro dele — nunca mistura rua de um com CEP do outro. Cidade "São Paulo (SP)"
     (sufixo digitado no cadastro) perde o "(SP)", senão sairia "São Paulo (SP)/SP" no contrato. */
  function clienteComCadastro(cli, cad) {
    cli = cli || {};
    if (!cad) return cli;
    const t = (v) => String(v == null ? '' : v).trim();
    const cidade = (v) => t(v).replace(/\s*\(\s*[A-Za-z]{2}\s*\)\s*$/, '');
    const pf = cad.tipo_pessoa === 'PF';
    const end = t(cad.endereco_logradouro)
      ? { endereco: t(cad.endereco_logradouro), numero: '', bairro: t(cad.endereco_bairro), cidade: cidade(cad.endereco_cidade), uf: t(cad.endereco_estado), cep: t(cad.endereco_cep) }
      : { endereco: cli.endereco, numero: cli.numero, bairro: cli.bairro, cidade: cli.cidade, uf: cli.uf, cep: cli.cep };
    return {
      ...cli, ...end,
      nome: t(cad.razao_social) || cli.nome,
      tipo_pessoa: pf ? 'PF' : (cad.tipo_pessoa === 'PJ' ? 'PJ' : cli.tipo_pessoa),
      /* PF: não herda o "CPF: …" digitado no campo CNPJ da proposta; PJ: CNPJ do cadastro, senão o da proposta. */
      cnpj: pf ? t(cad.cnpj) : (t(cad.cnpj) || cli.cnpj),
      cpf: t(cad.cpf) || t(cli.cpf),
      email: t(cad.email) || cli.email,
      telefone: t(cad.telefone) || cli.telefone,
      responsavel: t(cad.contato) || cli.responsavel,
    };
  }
  /* Endereço completo no padrão do contrato ("Rua, nº, bairro, cidade/UF, CEP")
     a partir de {endereco, numero, bairro, cidade, uf, cep} — antes só
     logradouro + número herdavam da Proposta. Partes vazias são omitidas. */
  function montarEndereco(o) {
    o = o || {};
    const t = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    const cidadeUf = [t(o.cidade), t(o.uf).toUpperCase()].filter(Boolean).join('/');
    const cepD = onlyDigits(o.cep);
    return [
      t(o.endereco).replace(/[\s,]+$/, ''),
      t(o.numero) ? 'nº ' + t(o.numero) : '',
      t(o.bairro),
      cidadeUf,
      cepD.length === 8 ? 'CEP ' + cepD.slice(0, 5) + '-' + cepD.slice(5) : (t(o.cep) ? 'CEP ' + t(o.cep) : ''),
    ].filter(Boolean).join(', ');
  }
  function maskCNPJ(v) {
    const d = onlyDigits(v).slice(0, 14);
    if (d.length > 12) return `${d.slice(0,2)}.${d.slice(2,5)}.${d.slice(5,8)}/${d.slice(8,12)}-${d.slice(12)}`;
    if (d.length > 8)  return `${d.slice(0,2)}.${d.slice(2,5)}.${d.slice(5,8)}/${d.slice(8)}`;
    if (d.length > 5)  return `${d.slice(0,2)}.${d.slice(2,5)}.${d.slice(5)}`;
    if (d.length > 2)  return `${d.slice(0,2)}.${d.slice(2)}`;
    return d;
  }
  function maskCPF(v) {
    const d = onlyDigits(v).slice(0, 11);
    if (d.length > 9) return `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6,9)}-${d.slice(9)}`;
    if (d.length > 6) return `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6)}`;
    if (d.length > 3) return `${d.slice(0,3)}.${d.slice(3)}`;
    return d;
  }
  function maskPhone(v) {
    const d = onlyDigits(v).slice(0, 11);
    if (d.length === 0) return '';
    if (d.length <= 2) return `(${d}`;
    const ddd = d.slice(0, 2), rest = d.slice(2);
    if (d.length <= 10) { const a = rest.slice(0, 4), b = rest.slice(4); return `(${ddd}) ${a}${b ? '-' + b : ''}`; }
    const a = rest.slice(0, 5), b = rest.slice(5); return `(${ddd}) ${a}${b ? '-' + b : ''}`;
  }
  function maskCEP(v) {
    const d = onlyDigits(v).slice(0, 8);
    if (d.length > 5) return `${d.slice(0,5)}-${d.slice(5)}`;
    return d;
  }
  function maskMoney(v) {
    const d = onlyDigits(v);
    if (!d) return '';
    return (parseInt(d, 10) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function parseMoney(v) { const d = onlyDigits(v); return d ? parseInt(d, 10) / 100 : 0; }
  function brl(n) {
    if (n == null || isNaN(n)) return 'R$ 0,00';
    return 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function dataBR(d) {
    const dt = (d instanceof Date) ? d : new Date(d);
    return dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  /* Escapa entidades HTML — os parágrafos com `{ html: true }` misturam
     marcação estática (<b>) com dados do comprador digitados em formulário
     (razão social, endereço...); sem isso, um campo com `<script>` ou
     `<img onerror=...>` executa na prévia/PDF do contrato (XSS armazenado). */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* 15/09 — achado real (auditoria do tour.md): esta função era um
     placeholder fixo ('(valor por extenso)') desde sempre — todo
     contrato gerado saía com essa string literal no lugar do valor
     escrito por extenso, indo assim pro documento que o cliente assina.
     Implementado o algoritmo real de números por extenso em português
     (regra do "e"/vírgula entre grupos, "de" antes de reais quando o
     valor é um milhão/bilhão redondo) — testado contra 14 casos
     conhecidos (incluindo milhão redondo, grupos com centena exata,
     centavos) antes de entrar aqui. RG e endereço residencial continuam
     como lacunas editáveis de propósito — isso aqui não era o mesmo
     tipo de lacuna, era um valor 100% calculável a partir do próprio
     preço já digitado. */
  function extenso(n) {
    const valor = Number(n) || 0;
    const negativo = valor < 0;
    const abs = Math.abs(valor);
    const inteiro = Math.floor(abs);
    const centavos = Math.round((abs - inteiro) * 100);

    const UNIDADES = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
    const DEZ_A_DEZENOVE = ['dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
    const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
    const CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
    const ESCALAS = [
      null,
      { singular: 'mil', plural: 'mil' },
      { singular: 'milhão', plural: 'milhões' },
      { singular: 'bilhão', plural: 'bilhões' },
      { singular: 'trilhão', plural: 'trilhões' },
    ];

    function grupo3(g) {
      if (g === 0) return '';
      if (g === 100) return 'cem';
      const c = Math.floor(g / 100);
      const resto = g % 100;
      const partes = [];
      if (c > 0) partes.push(CENTENAS[c]);
      if (resto > 0) {
        if (resto < 10) partes.push(UNIDADES[resto]);
        else if (resto < 20) partes.push(DEZ_A_DEZENOVE[resto - 10]);
        else {
          const d = Math.floor(resto / 10);
          const u = resto % 10;
          partes.push(u === 0 ? DEZENAS[d] : DEZENAS[d] + ' e ' + UNIDADES[u]);
        }
      }
      return partes.join(' e ');
    }

    function numeroPorExtenso(num) {
      if (num === 0) return { texto: 'zero', escalaMaisAlta: 0, partesCount: 1 };
      const grupos = [];
      let n2 = num;
      while (n2 > 0) { grupos.unshift(n2 % 1000); n2 = Math.floor(n2 / 1000); }
      const total = grupos.length;
      const partes = [];
      grupos.forEach((g, idx) => {
        const escalaIdx = total - 1 - idx;
        if (g === 0) return;
        let texto = grupo3(g);
        if (escalaIdx === 1) {
          texto = (g === 1) ? 'mil' : texto + ' mil';
        } else if (escalaIdx >= 2) {
          const escala = ESCALAS[escalaIdx];
          texto = texto + ' ' + (g === 1 ? escala.singular : escala.plural);
        }
        partes.push({ texto, g, escalaIdx });
      });
      if (partes.length === 0) return { texto: 'zero', escalaMaisAlta: 0, partesCount: 1 };
      let resultado = partes[0].texto;
      for (let i = 1; i < partes.length; i++) {
        const isLast = i === partes.length - 1;
        const curr = partes[i];
        const usarE = isLast && (curr.g < 100 || curr.g % 100 === 0);
        resultado += (usarE ? ' e ' : ', ') + curr.texto;
      }
      return { texto: resultado, escalaMaisAlta: partes[0].escalaIdx, partesCount: partes.length };
    }

    function comSufixo(inteiroVal, singular, plural) {
      const r = numeroPorExtenso(inteiroVal);
      const label = inteiroVal === 1 ? singular : plural;
      const usaDe = r.escalaMaisAlta >= 2 && r.partesCount === 1;
      return `${r.texto}${usaDe ? ' de' : ''} ${label}`;
    }

    let resultado = comSufixo(inteiro, 'real', 'reais');
    if (centavos > 0) {
      resultado += ' e ' + comSufixo(centavos, 'centavo', 'centavos');
    }
    resultado = (negativo ? 'menos ' : '') + resultado;
    return resultado.charAt(0).toUpperCase() + resultado.slice(1);
  }

  function descEquipamento(f) {
    if (!f || !f.tipoEquip) return '—';
    const e = EQUIPAMENTOS[f.tipoEquip];
    const qtd = f.qtd || 1;
    if (f.tipoEquip === 'ELEVADOR') {
      const p = f.paradas ? `, ${f.paradas} paradas` : '';
      const c = f.carga ? `, ${f.carga}kg` : '';
      const m = f.modelo ? ` ${f.modelo}` : '';
      return `${qtd}× Elevador ${f.tipo || ''}${m}${c}${p}`.replace(/\s+/g, ' ').trim();
    }
    const m = f.modelo ? ` ${f.modelo}` : '';
    const l = f.largura ? `, ${f.largura}` : '';
    return `${qtd}× ${e.label}${m}${l}`.replace(/\s+/g, ' ').trim();
  }

  /* Nº do contrato exibido no documento = o número do sistema, herdado da
     cotação/proposta (VPCV-0955; aditivo VPCV-0955-2). Rascunho sem número
     definitivo → VPCV-XXXX; formato legado (VPVE.../VPNI...) → valor cru. */
  function numeroExibicao(numero) {
    const n = String(numero || '');
    if (/^VPCV-\d+/.test(n)) return n;
    if (!n || /^VPVE_+$/.test(n)) return 'VPCV-XXXX';
    return n;
  }

  /* Nº da Proposta de origem (Anexo I): mesmo inteiro da cotação, prefixo VPPR. */
  function propostaExibicao(numero) {
    const m = /^VPCV-(\d+)/.exec(String(numero || ''));
    return m ? 'VPPR-' + m[1] : 'VPPR-XXXX';
  }

  function defaultState() {
    return {
      dossier_id: null,  // ISSUE #6: Vinculação ao Dossier da Obra
      masterId: null, propostaId: null,  // Master ID Fase 2 — herda da Proposta selecionada
      comprador: {
        /* 'PJ' (padrão) ou 'PF'. PF: razao = nome completo, repCpf = CPF do
           próprio comprador, sem representante/RG/estado civil (decisão do
           Gelson, 17/11/2026: só endereço, CPF, e-mail e telefone). */
        tipoPessoa: 'PJ',
        razao: '', cnpj: '', endereco: '',
        rep: '', repCargo: '', repCpf: '', email: '', tel: '',
        /* Qualificação do representante — cláusula do preâmbulo (minuta oficial) */
        repNacionalidade: '', repEstadoCivil: '', repProfissao: '', repRg: '', repEnderecoResidencial: '',
      },
      tipoEquip: 'ELEVADOR', qtd: 1,
      tipo: 'Social', carga: '', paradas: '10', cargaEspecial: false,
      modelo: '', largura: '', velocidade: '0,5 m/s', desnivel: '',
      distancia: '', localObra: '',
      descProposta: '',
      equipamentosIds: [],   // identificadores herdados da Proposta (VPEL-EL0955-1, -2...)
      valor: '', sinalPct: 30, parcelas: 5,
      /* Discriminação informativa por equipamento (Fase 2 da granularidade
         de valor) — herdada de elevador.valores.itens[] da Proposta quando
         há mais de 1 equipamento na cotação. Não afeta a cláusula 3.1, que
         continua falando em valor total único (decisão de escopo do
         usuário — ver Projeto_Granularidade_Equipamentos_por_Cotacao.md). */
      itensEquipamento: [],
      checklist: { proposta: false, nrs: false },
      d0_entrada: null,      // ISSUE #6: Data de pagamento da entrada
      d0_assinatura: null,   // ISSUE #6: Data de assinatura do contrato
      d0_projeto: null,      // ISSUE #6: Data de aprovação do projeto
    };
  }

  /* ---------- Builder do documento ---------- */
  function buildContract(ctx) {
    const f = ctx.form || {};
    const c = (ctx.comprador || f.comprador) || {};
    const V = VENDEDORA;
    const valor = ctx.valor || 0;
    const sinalPct = ctx.sinalPct != null ? ctx.sinalPct : 30;
    const parcelas = ctx.parcelas != null ? ctx.parcelas : 5;
    const numero = ctx.numero || 'VPVE________';
    /* Nº exibido no documento = formato da minuta ("XXXX/AAAA"); o número interno (numero_documento) segue como chave. */
    const numeroExib = numeroExibicao(numero);
    const propostaExib = propostaExibicao(numero);

    const cargaNum = parseFloat(String(f.carga || '0').replace(',', '.')) || 0;
    const isElevador = f.tipoEquip === 'ELEVADOR';
    const especial = isElevador && (cargaNum >= 1000 || f.cargaEspecial);
    const dist = parseFloat(String(f.distancia || '0').replace(',', '.')) || 0;
    const longa = dist >= 100;
    const descEq = descEquipamento(f);
    /* Complemento da cláusula 1.1 — texto livre digitado no Passo 2; vazio mantém o marcador da minuta */
    /* tira a redundância "Passageiros, 14 Passageiros x…" (tipo repetido na capacidade) */
    const descProposta = (f.descProposta || '').trim().replace(/^([^,\d]+),\s*(\d+\s+\1)/i, '$2') || 'DESCREVER CONFORME PROPOSTA COMERCIAL';
    const idsLista = (Array.isArray(f.equipamentosIds) ? f.equipamentosIds : []).map((x) => String(x || '').trim()).filter(Boolean);
    const idsEquip = idsLista.length > 1 ? idsLista.slice(0, -1).join(', ') + ' e ' + idsLista[idsLista.length - 1] : idsLista[0] || '';
    const localObra = f.localObra || '(ENDEREÇO COMPLETO DO LOCAL DE ENTREGA)';

    /* Tabela de parcelas */
    const sinalValor = valor * (sinalPct / 100);
    const saldo = valor - sinalValor;
    const parcValor = parcelas > 0 ? saldo / parcelas : 0;
    const tabela = [{ label: 'Sinal / entrada', quando: 'Na assinatura', pct: sinalPct, valor: sinalValor }];
    /* Cronograma herdado da Proposta (ex.: 20/15/15/10) — `parcelasDetalhe` =
       valores em R$ de cada parcela do saldo, na ordem. Só vale enquanto
       bate com o que está na tela (mesma quantidade de parcelas e
       sinal + parcelas = total, tolerância de 2 centavos): se o usuário
       mexer no valor, no sinal ou no nº de parcelas, cai na divisão em
       parcelas iguais de antes (sem valor "fantasma" desatualizado). */
    const detalhe = Array.isArray(f.parcelasDetalhe) ? f.parcelasDetalhe.map(Number) : null;
    const usaDetalhe = !!detalhe && detalhe.length === parcelas && parcelas > 0
      && detalhe.every((v) => Number.isFinite(v) && v > 0)
      && Math.abs(sinalValor + detalhe.reduce((t, v) => t + v, 0) - valor) < 0.02;
    for (let i = 1; i <= parcelas; i++) {
      const vi = usaDetalhe ? detalhe[i - 1] : parcValor;
      tabela.push({
        label: `Parcela ${i} de ${parcelas}`, quando: `${i * 30} dias`,
        pct: usaDetalhe ? (valor > 0 ? (vi / valor) * 100 : 0) : (100 - sinalPct) / parcelas,
        valor: vi,
      });
    }

    /* Discriminação informativa por equipamento — só quando a cotação tem
       mais de 1 equipamento. Puramente informativa: não substitui nem
       altera a cláusula 3.1 (que segue com o valor total único). */
    const itensEquip = Array.isArray(f.itensEquipamento) ? f.itensEquipamento : [];
    const tabelaEquipamentos = itensEquip.length > 1
      ? itensEquip.map((it) => ({
          label: it.equipamento || it.id || 'Equipamento',
          valor: (Number(it.valorUnit) || 0) * (Number(it.quantidade) || 1),
        }))
      : null;

    const ehPF      = c.tipoPessoa === 'PF';
    const compRazao = c.razao || (ehPF ? 'NOME COMPLETO' : 'RAZÃO SOCIAL');
    const compCnpj  = ehPF ? '' : (c.cnpj  || 'XX.XXX.XXX/XXXX-XX');
    const compEnd   = c.endereco || 'Rua XXX, nº XXX, bairro, cidade/estado, CEP XX.XXX-XX';
    const compRep   = ehPF ? compRazao : (c.rep || 'NOME DO RESPONSÁVEL');
    const compCpf   = c.repCpf || (ehPF ? 'XXX.XXX.XXX-XX' : 'XXX');
    const compNac   = c.repNacionalidade || 'nacionalidade';
    const compEstCivil = c.repEstadoCivil || 'estado civil';
    const compProf  = c.repProfissao || 'profissão';
    const compRg    = c.repRg || 'XXX';
    const compEndResp = c.repEnderecoResidencial || 'Rua XXX, nº XXX, bairro, cidade/estado, CEP XX.XXX-XX';

    const sections = [];
    const p = (text, opts = {}) => ({ text, ...opts });

    /* Preâmbulo */
    sections.push({
      id: 'preambulo', kind: 'preamble',
      body: [
        p('Pelo presente instrumento particular e na melhor forma de direito, as partes a seguir nomeadas:'),
        p(`<b>VENDEDORA:</b> ${esc(V.razao)}, inscrita no CNPJ sob o nº ${esc(V.cnpj)}, com sede à ${esc(V.endereco)}, neste ato representada nos termos de seu Contrato social por <b>${esc(V.rep)}</b>, ${esc(V.repQualif)}, com escritório no endereço acima mencionado e;`, { html: true }),
        ehPF
          ? p(`<b>COMPRADOR:</b> <b>${esc(compRazao)}</b>, inscrito(a) no CPF sob o nº ${esc(compCpf)}, residente e domiciliado(a) na ${esc(compEnd)}.`, { html: true })
          : p(`<b>COMPRADOR:</b> ${esc(compRazao)}, inscrito no CNPJ sob o nº ${esc(compCnpj)}, com sede à ${esc(compEnd)}, neste ato representada nos termos de seu ato constitutivo por <b>${esc(compRep)}</b>, ${esc(compNac)}, ${esc(compEstCivil)}, ${esc(compProf)}, portador da cédula de identidade RG de nº ${esc(compRg)}, inscrito no CPF nº ${esc(compCpf)}, residente e domiciliado na ${esc(compEndResp)}.`, { html: true }),
        p('Têm, entre si, certo e ajustado o presente Contrato de compra e venda de equipamento, o qual se regerá pelas disposições do Código Civil e demais condições abaixo, às quais as partes mutuamente se obrigam.'),
      ],
    });

    /* 1. OBJETO */
    sections.push({
      id: 's1', num: '1', title: 'OBJETO DO CONTRATO',
      body: [
        p('<b>1.1 Objeto.</b> O objeto deste Contrato consiste no fornecimento de equipamento com serviço de instalação e garantia, observados e respeitados os termos e as condições estabelecidos neste instrumento contratual:', { html: true }),
        p(`Compra e venda de <b>${esc(descEq)}</b> (${esc(descProposta)})${idsEquip ? `, identificados como <b>${esc(idsEquip)}</b>` : ''}, denominado equipamentos, conforme especificações do Anexos I e II.`, { html: true, li: true }),
        p('Instalação dos equipamentos mencionados acima de forma a entregá-los ao COMPRADOR em condições de uso imediato (“turn key”). A instalação compreende as seguintes atividades:', { li: true }),
        p('Frete e seguro (transporte e desembarque);', { li: true, indent: true }),
        p('Entrega, Instalação e montagem dos equipamentos ocorrerão no endereço abaixo e qualquer alteração no CEP do local de entrega poderá sofrer reajuste de preço.', { li: true, indent: true }),
        p(`<b>LOCAL DE ENTREGA:</b> ${esc(localObra)}`, { html: true, callout: true }),
        p('<b>1.1.1</b> Os seguintes anexos a este Contrato constituem parte indissociável e podem servir para complementar os termos e as condições firmadas neste instrumento contratual.', { html: true }),
        p(null, { anexos: [
          ['Anexo I', 'Proposta Comercial nº ' + propostaExib],
          ['Anexo II', 'Desenho(s) Técnico(s)'],
        ] }),
        p('<b>1.1.2</b> Os Desenhos Técnicos referidos no Anexo II acima (Projeto de Instalação) não serão entregues fisicamente na data de assinatura deste Contrato. A VENDEDORA fornecê-los-á separadamente ao COMPRADOR em até 10 (dez) dias úteis, contados da assinatura deste Contrato, desde que estiverem cumpridas, cumulativamente, as seguintes condições: (i) o pagamento do sinal, mediante confirmação pelo setor Financeiro da VENDEDORA; e (ii) a aprovação pelo setor Jurídico da VENDEDORA.', { html: true, indent: true }),
      ],
    });

    /* 2. ENTREGA E INSTALAÇÃO */
    const s2 = {
      id: 's2', num: '2', title: 'INFORMAÇÕES SOBRE A ENTREGA E A INSTALAÇÃO DOS EQUIPAMENTOS',
      body: [
        p('<b>2.1 Instalação e funcionamento dos equipamentos.</b> A instalação dos equipamentos a serem entregues ao COMPRADOR observarão as normas técnicas pertinentes à natureza do trabalho. O COMPRADOR declara ciência de que o funcionamento definitivo desses equipamentos dependerá das boas condições do local em que serão montados e ainda das instalações elétricas adequadas e permanentes que os alimentarão.', { html: true }),
        p('<b>2.1.1</b> As instalações elétricas deverão ser providenciadas, antecipada e exclusivamente, pelo COMPRADOR, seguindo as especificações técnicas contidas nos Anexos I e II, para que após aprovação seja iniciada produção dos equipamentos, vide cláusula 2.8.', { html: true, indent: true }),
        p('<b>2.2 Guarda e manutenção.</b> O COMPRADOR se obriga a receber os equipamentos, dentro do prazo acordado para a entrega, vide cláusula 2.5 e a mantê-los devidamente protegidos contra qualquer tipo de avaria, dano e/ou deterioração, incluindo a proteção contra detritos originados das obras civis, como por exemplo: cimento, gesso, massa corrida, poeira, tinta, umidade, chuva, entre outros.', { html: true }),
        p('<b>2.2.1</b> Essa obrigação perdurará do ato de entrega dos equipamentos no local da instalação até a vistoria final e a efetiva entrega dos mesmos em pleno funcionamento. Ocasião na qual deverá ser assinado o Termo de Conclusão da Instalação pelas partes deste Contrato e pela empresa designada para a manutenção dos equipamentos.', { html: true, indent: true }),
        p('<b>2.2.2</b> Caso a obra não esteja apta ao recebimento dos equipamentos até a data de entrega, o COMPRADOR deverá indicar um local para a entrega, vide cláusula 1.1, se o COMPRADOR não indicar o local, os equipamentos serão armazenados em local de terceiros e todos os custos decorrentes da armazenagem e posterior movimentação dos equipamentos para a obra, serão de total responsabilidade do COMPRADOR.', { html: true, indent: true }),
        p('<b>2.3 Autorização para descarga.</b> A descarga dos equipamentos será realizada diretamente no local da obra indicado na cláusula 1.1. O COMPRADOR se obriga a providenciar junto às autoridades competentes a autorização para descarga no endereço da obra dos equipamentos em dia e horário previamente agendado entre as Partes.', { html: true }),
        p('<b>2.4 Frete.</b> A entrega dos equipamentos no local da obra está incluída no preço, desde que a obra esteja pronta na data de entrega (cláusula 2.5). Caso contrário, serão de inteira responsabilidade do COMPRADOR os custos adicionais de frete, descarga e armazenamento dos equipamentos.', { html: true }),
        p('<b>2.5 Prazo de entrega na obra.</b> A VENDEDORA se compromete a entregar os equipamentos adquiridos no prazo de 120 (cento e vinte) a 150 (cento e cinquenta) dias, a contar da data que o último requisito for preenchido, quais sejam: assinatura do Contrato, pagamento do sinal e aprovação do projeto. A conclusão desses 03 (três) requisitos são condições essenciais e indispensáveis para o início da contagem do prazo de entrega dos equipamentos.', { html: true }),
        p('<b>2.5.1</b> Caso a VENDEDORA não realize a entrega dos equipamentos na obra no prazo convencionado, ficará sujeita ao pagamento da multa moratória diária de 0,05% (cinco centésimos por cento) limitado até 2% (dois por cento) sobre o valor do(s) equipamento(s) em atraso.', { html: true, indent: true }),
        p('<b>2.6 Cronograma de Obra.</b> O COMPRADOR deverá apresentar à validação da VENDEDORA o cronograma de obra contendo as datas de liberação para início das montagens e datas finais de entrega.', { html: true }),
        p('<b>2.6.1 Procedimento e Prazos para Instalação:</b> O processo de instalação dos equipamentos, se a obra não estiver pronta na data da entrega dos equipamentos, seguirá conforme abaixo:', { html: true, indent: true }),
        p('<b>a)</b> O COMPRADOR deverá notificar a VENDEDORA por escrito para que esta inicie a instalação dos equipamentos, respeitado o cronograma de obras, e em prazo que não poderá ser superior a 90 (noventa) dias após a entrega, sob pena da resolução deste contrato aplicando-se o disposto na alínea “b” do item 8.2.2 do contrato;', { html: true, indent: true }),
        p('<b>b)</b> Em até 05 (cinco) dias após a notificação do COMPRADOR, a VENDEDORA apresentará a relação de atividades a serem realizadas e os respectivos prazos, podendo a disponibilização da equipe de montagem — e, consequentemente, o início das atividades — ocorrer em até 90 (noventa) dias, conforme a disponibilidade das equipes;', { html: true, indent: true }),
        p('<b>c)</b> A VENDEDORA iniciará a instalação dos equipamentos de acordo com o cronograma apresentado ao COMPRADOR.', { html: true, indent: true }),
        p('<b>2.6.2</b> A VENDEDORA compromete-se a realizar a instalação e a montagem de cada equipamento em até 30 (trinta) dias após sua entrega, desde que a obra esteja concluída na data de entrega dos equipamentos, podendo os prazos de instalação serem cumulativos conforme o número de equipamentos.', { html: true, indent: true }),
        p('<b>2.6.2.1</b> Para fins da cláusula 2.6, considera-se a obra concluída quando:', { html: true, indent: true }),
        p('a) no caso de elevadores, o(s) poço(s) estiver(em) devidamente liberado(s) para instalação;', { indent: true }),
        p('b) no caso de escadas ou esteiras rolantes, os “berços” (inferior e superior) estiverem totalmente finalizados.', { indent: true }),
        p('<b>2.6.3</b> A VENDEDORA não se responsabiliza por eventual atraso na instalação e montagem dos equipamentos por alterações no cronograma de obra ou por motivos a que o COMPRADOR der causa.', { html: true, indent: true }),
        p('<b>2.7 Alterações nos prazos acordados.</b> Todos os prazos com os quais a VENDEDORA se compromete estão sujeitos a alterações em caso de eventuais paralisações, interrupções ou atrasos decorrentes de situações imprevisíveis, irresistíveis e/ou inevitáveis (“Caso Fortuito ou Força Maior”). Este rol inclui, mas não se limita a: Eventos Climáticos e Sanitários: Pandemias, epidemias, calamidades públicas e desastres naturais; Instabilidade Política e Social: Guerras, conflitos armados, embargos comerciais, revoluções, atos de terrorismo e greves de categorias alheias às partes (portuárias, de transportes, de órgãos públicos); atrasos de transporte ou de liberação por autoridades públicas, alheios à vontade da VENDEDORA e devidamente comprovados, que impeçam ou dificultem o cumprimento do cronograma originalmente acordado.', { html: true }),
        p('<b>2.8 Condições importantes.</b> O cumprimento dos prazos acordados também está condicionado à permissão de acesso à VENDEDORA ao local de execução dos serviços, à existência de um ambiente de trabalho seguro conforme as normas aplicáveis e à disponibilidade no mercado de Equipamento de Proteção Individual, mão-de-obra e material necessários para o devido cumprimento do Contrato.', { html: true }),
      ],
    };
    sections.push(s2);

    /* 3. PREÇO E PAGAMENTO */
    sections.push({
      id: 's3', num: '3', title: 'PREÇO E CONDIÇÕES DE PAGAMENTO',
      body: [
        p(`<b>3.1 Preço.</b> Pela compra dos equipamentos e prestação dos serviços de instalação e montagem, o COMPRADOR pagará à VENDEDORA o valor total de <b>${brl(valor)} (${extenso(valor)})</b>. O pagamento deverá ser efetuado conforme cronograma abaixo:`, { html: true }),
        p('__TABELA_PARCELAS__', { table: tabela }),
        ...(tabelaEquipamentos ? [
          p('<b>3.1.1</b> O valor total acima discrimina-se, a título informativo, por equipamento conforme tabela a seguir — a obrigação de pagamento permanece única e integral nos termos da cláusula 3.1.', { html: true, indent: true }),
          p('__TABELA_EQUIPAMENTOS__', { equipamentos: tabelaEquipamentos }),
        ] : []),
        p('<b>3.2 Serviços.</b> A parcela correspondente a serviços será de 30% (trinta por cento) do preço total do fornecimento.', { html: true }),
        p('<b>3.3 Formas de pagamento.</b> Todos os valores mencionados neste Contrato deverão ser pagos pelo COMPRADOR à VENDEDORA por meio de boleto bancário, depósito bancário ou transferência eletrônica (TED, DOC ou PIX), mediante crédito na conta corrente de titularidade da Vertical Parts Ltda., conforme os dados bancários abaixo:', { html: true }),
        p(`Banco: ${esc(V.banco)}<br/>Agência: ${esc(V.agencia)}<br/>Conta Corrente: ${esc(V.contaCorrente)}<br/>Chave PIX: ${esc(V.cnpj)}`, { html: true, callout: true, bancario: true }),
        p('<b>Parágrafo Único:</b> As partes poderão, mediante comum acordo por escrito, ajustar outras formas de pagamento que julguem convenientes.', { html: true }),
        p('<b>3.4 Penalidades por atraso no pagamento.</b> Caso o COMPRADOR não realize qualquer pagamento na data prevista, sobre o valor em atraso incidirá multa de 2% (dois por cento), juros moratórios de 1% (um por cento) ao mês, calculado por dia de atraso (pro rata die) e correção monetária pelo índice IGPM ou outro que o substitua.', { html: true }),
        p('<b>3.4.1</b> Além das penalidades previstas acima, o atraso no pagamento de qualquer valor por mais de 30 (trinta) dias importará no vencimento integral e antecipado do débito total vincendo, sujeitando o COMPRADOR ao protesto extrajudicial, à negativação nos órgãos de proteção ao crédito e à execução imediata do presente instrumento, independentemente de notificação, intimação, interpelação ou qualquer outra formalidade.', { html: true, indent: true }),
        p('<b>3.4.2</b> Também será caso de vencimento antecipado a falência, a recuperação judicial, a alteração societária, a dissolução ou o encerramento de fato das atividades (apurado pela verificação do fechamento do estabelecimento comercial) do COMPRADOR.', { html: true, indent: true }),
        p('<b>3.4.3</b> Não será concedido ao COMPRADOR qualquer prorrogação, novação ou prazo de carência. Porém, qualquer concessão ou outro benefício dado ao COMPRADOR pela VENDEDORA não implicará em novação da dívida ou alteração das condições pactuadas neste Contrato, sendo mera liberalidade e, portanto, mantendo-se o pactuado inalterado, válido e exigível.', { html: true, indent: true }),
        p('<b>3.5 Tributos e Contribuições:</b> Os impostos serão lançados na época de sua exigibilidade e serão calculados e lançados em função do objeto e/ou serviço fornecido, na forma legal própria.', { html: true }),
        p('<b>3.5.1</b> Estão inclusos no preço todos os impostos decorrentes de emissão de Notas Fiscais de venda/serviços, montagem, instalação dos equipamentos, bem como ART’S.', { html: true, indent: true }),
        p('<b>3.5.2</b> Não estão inclusos no preço taxas de alvará de funcionamento ou outras licenças de qualquer natureza vinculadas às obrigações do COMPRADOR. Caso, após a assinatura deste Contrato, sejam criados ou majorados tributos incidentes sobre a venda dos equipamentos ou sobre os serviços objeto deste Contrato, a exemplo do DIFAL de ICMS, o preço será revisto na proporção do impacto comprovado.', { html: true, indent: true }),
        p('<b>3.6 Aquisição dos equipamentos e natureza do sinal.</b> A VENDEDORA adquire os equipamentos de seus fornecedores em nome próprio, por sua conta e risco e com recursos próprios, sem qualquer participação do COMPRADOR nessa aquisição. Os valores pagos pelo COMPRADOR antes da entrega constituem arras e princípio de pagamento do preço, nos termos dos arts. 417 a 420 do Código Civil.', { html: true }),
      ],
    });

    /* 4. OBRIGAÇÕES DA VENDEDORA */
    sections.push({
      id: 's4', num: '4', title: 'OBRIGAÇÕES DA VENDEDORA',
      body: [
        p('<b>4.1 Normas seguidas.</b> A VENDEDORA se obriga a adotar todas as disposições das Normas Regulamentadoras de Segurança e Saúde no Trabalho do Ministério do Trabalho e Emprego referentes aos serviços prestados, responsabilizando-se pelo fornecimento e uso adequado e regular de Equipamentos de Proteção Individuais (EPIs) e coletivos (EPCs) por sua equipe de profissionais.', { html: true }),
        p('<b>4.2 Providência de material e pessoal.</b> A VENDEDORA providenciará todo o material e a mão-de-obra necessários à execução dos serviços contratados. Igualmente, a VENDEDORA manterá a sua equipe de profissionais devidamente uniformizada e identificada por crachás de fácil visualização durante a permanência deles nas dependências do COMPRADOR.', { html: true }),
        p('<b>4.3 Responsabilidade por funcionários.</b> A VENDEDORA é a única e integral responsável por seus funcionários e/ou prepostos, seja pela segurança deles, seja por seus atos ou omissões. A VENDEDORA arcará, inclusive, em caráter de exclusividade, com todas as responsabilidades trabalhistas, previdenciárias e sociais advindas da relação estabelecida com os empregados contratados, isentando o COMPRADOR de qualquer responsabilidade daí decorrente.', { html: true }),
        p('<b>4.4 Indenização por danos.</b> Na hipótese de danos materiais ou morais comprovadamente causados por dolo ou culpa grave dos profissionais da VENDEDORA durante a execução dos serviços no estabelecimento do COMPRADOR, esta será indenizada exclusivamente por danos diretos, limitados ao valor total do Contrato, mediante nexo causal apurado em juízo. Reciprocamente, o COMPRADOR indenizará a VENDEDORA por danos causados por atos ou omissões de seus prepostos ou instalações inadequadas. A parte responsável arcará com custos, despesas e honorários advocatícios comprovados.', { html: true }),
      ],
    });

    /* 5. OBRIGAÇÕES DO COMPRADOR */
    sections.push({
      id: 's5', num: '5', title: 'OBRIGAÇÕES DO COMPRADOR',
      body: [
        p('<b>5.1. Cumprimento de obrigações.</b> O COMPRADOR se obriga a cumprir as suas obrigações contratuais, principalmente no que se refere ao pagamento em dia do preço previsto em Contrato e aos prazos de execução das obras civis e elétricas de sua responsabilidade.', { html: true }),
        p('<b>5.2 Colaboração.</b> O COMPRADOR se obriga a propiciar à VENDEDORA as condições necessárias para que esta execute os serviços contratados, notadamente no que se refere a acesso e a movimentação externa e interna no local de instalação dos equipamentos.', { html: true }),
        p('<b>5.3 Armazenamento de peças e ferramentas.</b> O COMPRADOR se obriga a oferecer à VENDEDORA um local fechado adequado para o armazenamento de peças e ferramentas utilizadas na execução dos serviços. O COMPRADOR declara ciência de que se responsabilizará pela guarda desses materiais enquanto os tiver em suas dependências.', { html: true }),
        p('<b>5.3.1</b> Caso o COMPRADOR não cumpra com a obrigação acima, deverá ressarcir a VENDEDORA por todos os custos que forem necessários para o armazenamento dos equipamentos em local seguro e apropriado.', { html: true, indent: true }),
        p('<b>5.4 Custeio de valores extras.</b> O COMPRADOR deverá custear qualquer obra, projeto civil ou reforma que se faça necessário para a instalação dos equipamentos, conforme projeto executivo entregue pela VENDEDORA. Igualmente, o COMPRADOR deverá arcar com quaisquer custos que não estejam abarcados pelo preço deste Contrato, mesmo que sejam necessários à execução do serviço pela VENDEDORA.', { html: true }),
        p('<b>5.5 Providências necessárias.</b> O COMPRADOR se obriga a providenciar, custear e executar, sem atraso, todas as obras civis e elétricas de sua responsabilidade no que dizem respeito à instalação, ao funcionamento, ao acabamento e à decoração externa final dos equipamentos adquiridos, bem como a providenciar os pontos para o içamento, sob pena de adiamento da data de entrega final, sem que isso configure quebra de Contrato.', { html: true }),
        p('<b>5.6 Proibições.</b> É vedado ao COMPRADOR a instalação de equipamentos elétricos e extensões nos pontos de energia destinados à utilização da montagem do(s) equipamento(s) da VENDEDORA que sejam estranhas à instalação dos equipamentos ora adquiridos.', { html: true }),
      ],
    });

    /* 6. GARANTIAS */
    sections.push({
      id: 's6', num: '6', title: 'GARANTIAS',
      body: [
        p('<b>6.1 Prazo de garantia.</b> Os equipamentos da VENDEDORA terão garantia das peças de 90 (noventa) dias a contar da data de assinatura do Termo de Conclusão da Instalação. Esse prazo poderá ser estendido por mais 9 (nove) meses, desde que os equipamentos estejam sob assistência técnica da VENDEDORA ou de empresa por esta homologada.', { html: true }),
        p('<b>6.2 Cobertura da garantia.</b> Durante o prazo de garantia acima estipulado, a VENDEDORA ou empresa por ela autorizada e homologada, realizará o reparo gratuito de defeito de fabricação ou instalação nos equipamentos.', { html: true }),
        p('<b>6.2.1</b> A garantia não abrangerá reparos necessários por: desgastes normais do uso e/ou do tempo; mau uso ou vandalismo de terceiros ou do COMPRADOR; infiltração de água na casa de máquina e/ou no poço; utilização inadequada do equipamento com carga acima da permitida e/ou para fins diferentes do previsto; quedas ou sobrecarga de tensão elétrica e/ou frequência diferindo mais de 5% (cinco por cento) dos valores nominais; falta de energia elétrica; deficiência no sistema de proteção elétrica e para-raios; uso de extintores ou qualquer líquido nos equipamentos; casos fortuitos ou de força maior; deficiências de construção civil ou alterações da estrutura do edifício posteriores à instalação dos equipamentos; incêndio; ou ausência de manutenção ou manutenção inadequada. Caso ocorra alguma das situações acima mencionadas, a garantia será perdida.', { html: true, indent: true }),
        p('<b>6.2.2</b> A garantia também não se estenderá a materiais de concepção frágil, a exemplo de lâmpadas, acabamentos, fusíveis, micros de qualquer natureza, sensores de qualquer natureza.', { html: true, indent: true }),
        p('<b>6.3 Autorização de inspeções.</b> O COMPRADOR autoriza a VENDEDORA a realizar inspeções, dentro do prazo de garantia, com o objetivo de avaliar as condições técnicas e mecânicas dos equipamentos, bem como para verificar se as manutenções preventivas estão sendo realizadas. exceto quando o COMPRADOR realizar as manutenções preventivas com a empresa por ela autorizada e homologada. Fica acordado entre as partes que as inspeções deverão ser agendadas e acompanhadas por um preposto definido pelo COMPRADOR.', { html: true }),
      ],
    });

    /* 7. PENALIDADES */
    sections.push({
      id: 's7', num: '7', title: 'PENALIDADES POR DESCUMPRIMENTO',
      body: [
        p('<b>7.1 Multa por descumprimento do Contrato.</b> Convencionam as partes que, no caso de descumprimento de qualquer cláusula deste Contrato, para a qual não seja prevista multa específica, arcará a parte infratora com multa no valor de 2% (dois por cento) sobre o valor do Contrato.', { html: true }),
        p('<b>7.1.1</b> O pagamento da multa deverá ser realizado de forma integral, à vista, dentro do prazo de 10 (dez) dias a contar da data violação do Contrato, mesmo sem a interposição de medida judicial ou extrajudicial pela parte prejudicada.', { html: true, indent: true }),
        p('<b>7.1.2</b> Se parte infratora não cumprir com o pagamento da multa estipulada, seja nesta cláusula ou em cláusula específica, de forma que a parte prejudicada precise tomar alguma medida, a parte infratora também deverá arcar com os custos suportados pela parte prejudicada, incluindo emolumentos, taxas, custas processuais e honorários advocatícios em 20% (vinte por cento).', { html: true, indent: true }),
      ],
    });

    /* 8. ENCERRAMENTO */
    sections.push({
      id: 's8', num: '8', title: 'CONDIÇÕES DE ENCERRAMENTO DO CONTRATO',
      body: [
        p('<b>8.1 Encerramento por falta de pagamento.</b> Fica expressamente convencionado que, decorrido 30 (trinta) dias de atraso no pagamento de qualquer quantia integrante do preço ajustado, sem justificativa por parte do COMPRADOR, a VENDEDORA notificará o COMPRADOR por escrito, concedendo-lhe prazo de 5 (cinco) dias úteis para regularizar a obrigação. Não efetuado o pagamento nesse prazo, o presente Contrato estará rescindido de pleno direito, de forma automática e irrevogável, sem necessidade de interpelação judicial ou extrajudicial adicional.', { html: true }),
        p('<b>8.1.1</b> O encerramento do Contrato nessa situação não impedirá que a VENDEDORA utilize de medidas judiciais e extrajudiciais cabíveis, incluindo a retenção e/ou busca e apreensão dos equipamentos já instalados ou a instalar, bem como a retenção de todos os valores já pagos e a busca por indenização em perdas e danos, sem prejuízo da aplicação das demais penalidades previstas neste contrato.', { html: true, indent: true }),
        p('<b>8.2 Encerramento por desistência ou arrependimento do Comprador.</b> Em caso de arrependimento ou desistência deste Contrato pelo COMPRADOR, serão aplicadas as seguintes disposições:', { html: true }),
        p('<b>8.2.1 Desistência do Comprador Antes da Ordem de Fabricação dos Equipamentos:</b> Caso o COMPRADOR desista deste contrato antes do pagamento da entrada/da ordem de fabricação dos equipamentos, o COMPRADOR deverá indenizar a VENDEDORA pelos serviços que já tiverem sido prestados.', { html: true, indent: true }),
        p('<b>8.2.2 Desistência do Comprador Após a Ordem de Fabricação dos Equipamentos:</b> Caso o COMPRADOR desista deste contrato após o pagamento da entrada/da ordem de fabricação dos equipamentos, serão aplicadas as penalidades seguintes:', { html: true, indent: true }),
        p('<b>a) Manutenção do Pagamento Referente à Aquisição dos Equipamentos:</b> Permanecerão devidos à VENDEDORA o valor proporcional a 70% (setenta por cento) do valor total do contrato, que são referentes à fabricação e entrega dos equipamentos fabricados sob medida para o COMPRADOR, que serão entregues ao COMPRADOR pela VENDEDORA, mesmo na hipótese de desistência deste contrato pelo COMPRADOR;', { html: true, indent: true }),
        p('<b>b) Indenização Sobre o Valor Referente aos Serviços de Instalação e Montagem dos Equipamentos:</b> Além da aplicação da alínea “a” deste item, o COMPRADOR deverá pagar à VENDEDORA, a título de indenização, o valor proporcional a 50% (cinquenta por cento) do valor deduzido do percentual previsto na referida alínea.', { html: true, indent: true }),
        p('<b>8.3 Encerramento por descumprimento da VENDEDORA.</b> O COMPRADOR poderá considerar encerrado o presente Contrato, após prévia notificação de 30 (trinta) dias à VENDEDORA, nas seguintes hipóteses:', { html: true }),
        p('<b>i.</b> Se a VENDEDORA paralisar, interromper ou suspender a execução dos serviços contratados sem justificativa respaldada por este Contrato ou pela lei;', { html: true, indent: true }),
        p('<b>ii.</b> Se a VENDEDORA, comprovadamente, não realizar os serviços de acordo com este Contrato ou em desacordo com as regras técnicas em vigor.', { html: true, indent: true }),
        p('<b>8.4 Encerramento em comum acordo.</b> O presente Contrato poderá ser encerrado em comum acordo, situação em que as partes deverão manifestar à vontade por escrito e estipular a data para o encerramento do Contrato, caso não seja de efeito imediato.', { html: true }),
        p('<b>8.5 Encerramento por condições específicas.</b> O Contrato será considerado encerrado caso qualquer das partes suporte falência, recuperação judicial, dissolução ou encerramento de fato das atividades (apurado pela verificação do fechamento do estabelecimento comercial). Nessas situações, a outra parte poderá requerer qualquer indenização a que tenha direito, nos termos da lei.', { html: true }),
      ],
    });

    /* 9. CASO FORTUITO */
    sections.push({
      id: 's9', num: '9', title: 'CASO FORTUITO E FORÇA MAIOR',
      body: [
        p('<b>9.1 Limitação da responsabilidade.</b> As partes não serão responsáveis por eventual descumprimento deste Contrato em decorrência de situações imprevisíveis, irresistíveis e/ou inevitáveis (“caso fortuito ou de força maior”), as quais, comprovadamente, impeçam a execução do Contrato ou a tornem extremamente onerosa para alguma das partes, nos termos do artigo 393, parágrafo único, do Código Civil Brasileiro.', { html: true }),
        p('<b>9.2 Suspensão do Contrato.</b> Na hipótese de o evento decorrente de caso fortuito ou de força maior impossibilitar a qualquer das partes o cumprimento das obrigações previstas neste Contrato, o instrumento contratual permanecerá em vigor, mantendo-se suspensas as obrigações afetadas, enquanto perdurarem as causas que impedem o seu devido cumprimento.', { html: true }),
        p('<b>9.2.1</b> Caso as partes assim acordem, em vez de prosseguirem com a suspensão do Contrato, poderão optar pelo seu encerramento ou pela renegociação dos seus termos e condições.', { html: true, indent: true }),
        p('<b>9.3 Exceção.</b> As partes expressamente anuem que não serão consideradas hipóteses de caso fortuito ou de força maior as seguintes situações:', { html: true }),
        p('<b>i.</b> Problemas e/ou dificuldades de ordem econômico-financeira de qualquer das partes;', { html: true, indent: true }),
        p('<b>ii.</b> Ação de Autoridade Governamental que pudesse ser evitada se a parte responsável tivesse cumprido com as suas obrigações legais;', { html: true, indent: true }),
        p('<b>iii.</b> Insolvência, liquidação, falência, reorganização, encerramento, término ou evento semelhante de uma parte ou de terceiros;', { html: true, indent: true }),
        p('<b>iv.</b> Perda de mercado;', { html: true, indent: true }),
        p('<b>v.</b> Greve de pessoal e/ou interrupções trabalhistas ou medidas semelhantes, seja de empregados e contratados diretos de uma das partes e/ou de terceirizadas;', { html: true, indent: true }),
        p('<b>vi.</b> Condições climáticas adversas que, considerando a história climática local, pudessem ser anteriormente previstas.', { html: true, indent: true }),
      ],
    });

    /* 10. DISPOSIÇÕES FINAIS */
    const contatoCompradorNome = c.rep || '(nome completo)';
    const contatoCompradorCargo = c.repCargo || '(descrição)';
    /* Dados do COMPRADOR: só e-mails do cliente — a Proposta herda também o e-mail
       do vendedor da VerticalParts em cópia, que não pode aparecer como contato do Comprador. */
    const emailsCliente = String(c.email || '').split(/[,;\s]+/).map((x) => x.trim())
      .filter((x) => x && !/@verticalparts\.com\.br$/i.test(x)).join(', ');
    const contatoCompradorEmail = emailsCliente || '(de preferência, ter mais de um contato)';
    const contatosVpHtml = CONTATOS_VP.map((p2) =>
      `Nome: ${p2.nome}<br/>${p2.cargo ? `${p2.rotulo}${p2.cargo}<br/>` : ''}Tel.: ${p2.tel}<br/>E-mail: ${p2.email}${p2.fim || ''}`
    ).join('<br/><br/>');

    sections.push({
      id: 's10', num: '10', title: 'DISPOSIÇÕES FINAIS',
      body: [
        p('<b>10.1 Dados para comunicação.</b> Fica estabelecido que o relacionamento entre as Partes, visando resguardar responsabilidades, será normalmente pela forma escrita (inclusive via e-mail) através de consultas e respostas. As partes deverão utilizar os dados para contato dispostos abaixo a fim de manterem comunicação entre si. É de responsabilidade de cada parte manter os seus dados atualizados e informados à outra parte.', { html: true }),
        p(`<b>Dados do COMPRADOR:</b><br/>Nome: ${esc(contatoCompradorNome)}<br/>Cargo: ${esc(contatoCompradorCargo)}<br/>E-mail: ${esc(contatoCompradorEmail)}`, { html: true, callout: true }),
        p(`<b>Dados da VENDEDORA</b><br/>${contatosVpHtml}`, { html: true, callout: true }),
        p('<b>10.2 Manutenção do direito e novação.</b> A tolerância de qualquer das Partes quanto a qualquer violação a dispositivos deste contrato será sempre entendida como mera liberalidade, não constituindo ou configurando desistência, transigência ou novação, podendo, a qualquer momento, exercer a plenitude de seus direitos.', { html: true }),
        p('<b>10.3 Cessão do Contrato.</b> O COMPRADOR não poderá ceder ou transferir, a qualquer título, os direitos e obrigações decorrentes deste Contrato sem a prévia e expressa anuência por escrito da VENDEDORA, e desde que esteja em dia com todas as obrigações assumidas.', { html: true }),
        p('<b>10.4 Responsabilização Perante Terceiros:</b> Cada parte será única e exclusivamente responsável, em qualquer esfera, por quaisquer danos causados pela respectiva parte a terceiros, oriundas da execução das suas atividades, incluindo condutas de seus prepostos, dolosa ou culposamente, ainda que praticados pelos seus auxiliares.', { html: true }),
        p('<b>10.5 Sucessão contratual.</b> O presente Contrato vincula e obriga as partes, bem como os seus respectivos herdeiros ou sucessores, na forma da lei.', { html: true }),
        p('<b>10.6 Vínculos.</b> As Partes reconhecem que não existe entre elas qualquer relação de sociedade, associação, agenciamento ou vínculo trabalhista em decorrência deste Contrato e que nenhuma parte terá qualquer direito, poder ou autoridade de agir ou vincular a outra, de qualquer maneira e a qualquer título, exceto na medida em que esteja expressamente previsto neste instrumento.', { html: true }),
        p('<b>10.7 Validade contratual.</b> Se qualquer disposição do presente contrato for declarada inválida, ilegal ou inexequível de qualquer forma, a validade, legalidade ou exequibilidade das demais disposições não serão afetadas ou prejudicadas de qualquer maneira em virtude do referido fato. As Partes negociarão de boa-fé a substituição das disposições inválidas, ilegais ou inexequíveis por disposições válidas, cujo efeito econômico se aproxime o máximo possível do efeito econômico das disposições invalidadas.', { html: true }),
        p('<b>10.8 Declarações do Comprador Acerca de seus Poderes de Representação:</b> O COMPRADOR, por meio do seu representante legal qualificado neste contrato, declara que o representante legal nomeado possui, na data de assinatura deste contrato, os regulares poderes legais de representação do COMPRADOR, necessários para formalizar e conferir os efeitos jurídicos a este instrumento em nome do COMPRADOR, sob pena da aplicação do disposto no artigo 299 do Decreto-Lei n.º 2.848/40, e a responsabilização pessoal do representante qualificado perante quaisquer prejuízos que a VENDEDORA venha a sofrer em razão da falsidade da presente declaração.', { html: true }),
        p('<b>10.8.1</b> O COMPRADOR não poderá, futuramente, questionar a regularidade ou validade deste contrato e dos direitos e obrigações dele decorrentes para qualquer uma das partes, ou sustar quaisquer pagamentos devidos à VENDEDORA em razão da falsidade das declarações prestadas no item 10.8 deste contrato, responsabilizando-se o COMPRADOR e seu representante perante quaisquer prejuízos a VENDEDORA venha a sofrer em razão da falsidade dessas declarações, na forma do parágrafo segundo do artigo 167 da Lei n.º 10.406/2002.', { html: true, indent: true }),
        p('<b>10.9 Título Executivo Extrajudicial:</b> As Partes reconhecem o presente contrato enquanto título executivo extrajudicial, na forma do inciso III do artigo 784 do Código de Processo Civil.', { html: true }),
        p('<b>10.10 Ciência inequívoca.</b> As partes contratantes declaram expressamente que leram e entenderam o conteúdo do presente contrato, ficando vedada qualquer arguição quanto à validade de todas as suas cláusulas e condições aqui ajustadas.', { html: true }),
        p('<b>10.11 Ato Jurídico Perfeito:</b> Este contrato representa um ato jurídico perfeito firmado entre as partes, sem que haja ou tenha havido, nas negociações preliminares, qualquer das hipóteses de anulabilidade ou nulidade do negócio jurídico ora firmado.', { html: true }),
        p('<b>10.12 Foro.</b> Fica eleito o Foro da Comarca de Guarulhos, Estado de São Paulo, prevalecendo sobre qualquer outro, por mais privilegiado que seja, para dirimir eventuais dúvidas ou controvérsias judiciais ou extrajudiciais oriundas do presente Contrato.', { html: true }),
        p('<b>10.13 Assinatura digital.</b> As Partes desde já estabelecem que o presente contrato ou outros instrumentos necessários à sua continuação poderão ser firmados por meios eletrônicos, digitais e informáticos, com uso de assinatura eletrônica, e que as testemunhas, reconhecem a forma de contratação por meios eletrônicos, digitais e informáticos com válida e plenamente eficaz, constituindo título executivo extrajudicial para todos os fins de direito, ainda que seja estabelecida com assinatura eletrônica ou certificado fora dos padrões ICP – BRASIL, conforme disposto pelo art. 10 da Medida Provisória n. 2.200-2 em vigor no Brasil.', { html: true }),
        p(`Guarulhos, ${dataBR(new Date())}.`, { center: true, sign: true }),
      ],
    });

    const doc = {
      sections,
      /* textoFixo (25/12/2026): contrato gerado daqui em diante passa a exibir o texto GRAVADO depois de enviado (ver documentoVigente). */
      meta: { especial, longa, dist, descEq, numero, valor, compRazao, compRep, compCpf, textoFixo: true },
      contratante: V,
      comprador: { tipoPessoa: ehPF ? 'PF' : 'PJ', razao: compRazao, cnpj: compCnpj, endereco: compEnd, rep: compRep, repCpf: compCpf, repCargo: c.repCargo },
      titulo: 'CONTRATO DE COMPRA E VENDA DE EQUIPAMENTOS E PRESTAÇÃO DE SERVIÇOS DE INSTALAÇÃO & GARANTIA',
      numero: numeroExib,
      numeroInterno: numero,
      /* Bloco de assinaturas + testemunhas — renderizado à parte pelo preview,
         não como cláusula numerada (mesma estrutura da minuta oficial). */
      assinatura: {
        vendedora: { nome: V.rep, cpf: V.repCpf },
        comprador: { razaoLabel: compRazao, nome: ehPF ? (c.razao || '') : (c.rep || ''), cpf: c.repCpf || '', pf: ehPF },
      },
    };
    return aplicarAlteracoes(doc, f.clausulasAlteradas, f.padrao);
  }

  /* Alterações de cláusula do Jurídico neste contrato. Sem o arquivo de regras, falha alto. */
  function aplicarAlteracoes(doc, alteracoes, padrao) {
    const doPadrao = (padrao && padrao.alteracoes) || [];
    if (!doPadrao.length && !(alteracoes && alteracoes.length)) return doc;
    const calc = window.CVClausulasCalc || (typeof require === 'function' ? require('./contrato-venda-clausulas-calc.js') : null);
    if (!calc) throw new Error('Alterações de cláusula não carregadas — recarregue a página.');
    return calc.aplicar(calc.aplicarPadrao(doc, doPadrao), alteracoes);
  }

  /* Regravar um contrato ANTIGO já fora do rascunho (ex.: salvar os marcos do D0) não pode torná-lo de texto fixo. */
  function manterOrigemDoTexto(docNovo, rec) {
    const antigo = rec && rec.status !== 'rascunho' && rec.status !== 'em_preenchimento' && !(rec.doc && rec.doc.meta && rec.doc.meta.textoFixo);
    if (antigo && docNovo.meta) delete docNovo.meta.textoFixo;
    return docNovo;
  }

  /* O documento que um contrato já gravado exibe. Os de antes de 25/12/2026 (sem textoFixo) continuam remontados, como sempre
     foram (decisão do Gelson); os novos, depois de sair do rascunho, mostram exatamente o texto gravado. */
  function documentoVigente(rec) {
    const fs = (rec && rec.form_state) || {};
    const fixo = rec && rec.doc && rec.doc.sections && rec.doc.meta && rec.doc.meta.textoFixo;
    if (fixo && rec.status !== 'rascunho' && rec.status !== 'em_preenchimento') return rec.doc;
    return buildContract({
      form: fs, comprador: fs.comprador,
      valor: (rec.valor_total_num != null) ? rec.valor_total_num : parseMoney(fs.valor),
      sinalPct: fs.sinalPct, parcelas: fs.parcelas, numero: rec.numero_documento,
    });
  }

  /* ---------- ISSUE #6: Calcular D0 ---------- */
  function calcularD0(d0_entrada, d0_assinatura, d0_projeto) {
    // D0 é o MÁXIMO entre:
    // 1. Data de pagamento da entrada
    // 2. Data de assinatura do contrato
    // 3. Data de aprovação do projeto
    const datas = [];
    if (d0_entrada) datas.push(new Date(d0_entrada).getTime());
    if (d0_assinatura) datas.push(new Date(d0_assinatura).getTime());
    if (d0_projeto) datas.push(new Date(d0_projeto).getTime());

    if (datas.length === 0) return null;
    const d0Timestamp = Math.max(...datas);
    return new Date(d0Timestamp).toISOString().split('T')[0];  // retorna YYYY-MM-DD
  }

  /* ISSUE #6: prazo de entrega = D0 + N dias (contrato cita 120 a 150 — usamos
     120, o mínimo contratual, como data prevista de referência). */
  function addDias(dataISO, dias) {
    if (!dataISO) return null;
    const d = new Date(dataISO + 'T00:00:00');
    d.setDate(d.getDate() + dias);
    return d.toISOString().split('T')[0];
  }

  /* ---------- Exporta tudo em window.CV ---------- */
  window.CV = {
    VENDEDORA, EQUIPAMENTOS, CONTATOS_VP,
    onlyDigits, isCPFValid, documentoDoCliente, clienteComCadastro, cronogramaDaProposta, paradasDaEspecificacao, papelAssinaturaComprador, montarEndereco, maskCNPJ, maskCPF, maskPhone, maskCEP, maskMoney, parseMoney, brl, dataBR,
    descEquipamento, defaultState, numeroExibicao, propostaExibicao,
    buildContract, documentoVigente, manterOrigemDoTexto,
    calcularD0, addDias,  // ISSUE #6
  };
}());
