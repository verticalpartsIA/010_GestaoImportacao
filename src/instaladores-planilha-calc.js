/* instaladores-planilha-calc.js — Empresas Instaladoras › Planilha (regras puras, sem rede).
   Uma linha por pessoa; empresa sem proprietário ganha uma linha própria, para o valor dela não sumir.
   Cada título do Omie entra em UMA linha só: pago direto no CPF de quem não é dono fica na linha da pessoa;
   o resto é da empresa e aparece no 1º proprietário (os outros mostram "somado em ..."). */
(function () {
  'use strict';
  const FUNCOES = ['Proprietário', 'Montador', 'Ajudante'];

  /* A coluna `funcao` vence; sem ela, "Proprietário"/"Sócio" do campo antigo tipo_vinculo valem como dono. */
  function funcaoDe(c) {
    if (c && FUNCOES.includes(c.funcao)) return c.funcao;
    return /propriet|s[óo]ci/i.test((c && c.tipo_vinculo) || '') ? 'Proprietário' : null;
  }

  /* Responsável legal (Contrato Instalador): proprietário não inativo, o 1º por ordem alfabética. */
  function responsavelLegal(colaboradores) {
    return (colaboradores || []).filter((c) => funcaoDe(c) === 'Proprietário' && c.status !== 'Inativo')
      .sort((a, b) => String(a.nome_completo || '').localeCompare(String(b.nome_completo || ''), 'pt-BR'))[0] || null;
  }

  function endereco(x) {
    const cidade = [x.endereco_cidade, x.endereco_estado].filter(Boolean).join('/');
    return [x.endereco_logradouro, x.endereco_complemento, x.endereco_bairro, cidade].filter(Boolean).join(' · ');
  }

  function juntar(mapa, chave, valor) {
    if (!chave || !valor) return;
    if (!mapa.has(chave)) mapa.set(chave, new Set());
    mapa.get(chave).add(valor);
  }

  function montarLinhas(dados) {
    const { empresas = [], colaboradores = [], dossiers = [], roster = [], equipamentos = [], pagamentos = [] } = dados;
    const obrasEmpresa = new Map(), obrasPessoa = new Map();
    dossiers.forEach((d) => juntar(obrasEmpresa, d.parceiro_instalador_id, d.id));
    roster.forEach((r) => juntar(obrasEmpresa, r.parceiro_instalador_id, r.dossier_id));
    equipamentos.forEach((e) => {
      juntar(obrasEmpresa, e.parceiro_instalador_id, e.dossier_id);
      juntar(obrasPessoa, e.montador_responsavel_id, e.dossier_id);
    });

    const pessoaPorId = new Map(colaboradores.map((c) => [c.id, c]));
    const valorPessoa = new Map(), valorEmpresa = new Map();
    let semDestino = 0;
    const somar = (mapa, k, v) => mapa.set(k, (mapa.get(k) || 0) + v);
    pagamentos.forEach((p) => {
      const v = Math.round((Number(p.valor_pago) || 0) * 100); // em centavos
      const pessoa = p.colaborador_id && pessoaPorId.get(p.colaborador_id);
      if (pessoa && funcaoDe(pessoa) !== 'Proprietário') somar(valorPessoa, pessoa.id, v);
      else if (p.empresa_id) somar(valorEmpresa, p.empresa_id, v);
      else semDestino += v;
    });

    const linhas = [];
    const porNome = (a, b) => String(a || '').localeCompare(String(b || ''), 'pt-BR');
    const peso = (c) => (funcaoDe(c) === 'Proprietário' ? (c.status === 'Inativo' ? 1 : 0) : 2);
    [...empresas].sort((a, b) => porNome(a.nome, b.nome)).forEach((emp) => {
      const equipe = colaboradores.filter((c) => c.empresa_id === emp.id)
        .sort((a, b) => peso(a) - peso(b) || porNome(a.nome_completo, b.nome_completo));
      const donos = equipe.filter((c) => funcaoDe(c) === 'Proprietário');
      const obras = [...(obrasEmpresa.get(emp.id) || [])];
      const valor = (valorEmpresa.get(emp.id) || 0) / 100;
      const base = { empresaId: emp.id, empresaNome: emp.nome || '' };
      const linhaPessoa = (c) => {
        const funcao = funcaoDe(c);
        const dono = funcao === 'Proprietário';
        const primeiro = dono && donos[0].id === c.id;
        return {
          ...base, key: c.id, id: c.id, colab: c, semDono: false,
          nome: c.nome_completo || '', doc: c.cpf || '', docTipo: 'CPF',
          email: c.email || '', whatsapp: c.whatsapp || '', endereco: endereco(c),
          funcao, status: c.status || 'Ativo',
          obras: dono ? obras : [...(obrasPessoa.get(c.id) || [])],
          valor: primeiro ? valor : (dono ? null : ((valorPessoa.get(c.id) || 0) / 100 || null)),
          somadoEm: dono && !primeiro ? donos[0].nome_completo : null,
        };
      };
      donos.forEach((c) => linhas.push(linhaPessoa(c)));
      if (!donos.length) {
        linhas.push({
          ...base, key: emp.id, id: emp.id, colab: null, semDono: true,
          nome: '', doc: emp.cnpj || '', docTipo: 'CNPJ',
          email: emp.email || '', whatsapp: emp.telefone || '', endereco: endereco(emp),
          funcao: null, status: 'Ativo', obras, valor, somadoEm: null,
        });
      }
      equipe.filter((c) => funcaoDe(c) !== 'Proprietário').forEach((c) => linhas.push(linhaPessoa(c)));
    });
    return { linhas, semDestino: semDestino / 100 };
  }

  /* Campos em branco. E-mail e WhatsApp da pessoa só contam depois que as colunas existem no banco. */
  function faltando(l, temContato) {
    const campos = ['doc', 'endereco'].concat(temContato || l.semDono ? ['email', 'whatsapp'] : []);
    return campos.filter((k) => !l[k]).concat(l.semDono ? ['proprietario'] : []);
  }

  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  function filtrar(linhas, f, temContato) {
    const q = semAcento(f.busca).trim();
    const qDig = q.replace(/\D/g, '');
    return linhas.filter((l) => {
      if (f.empresa && l.empresaId !== f.empresa) return false;
      if (f.funcao === 'sem' && (l.funcao || l.semDono)) return false;
      if (f.funcao && f.funcao !== 'sem' && l.funcao !== f.funcao) return false;
      if (f.status === 'ativos' && l.status === 'Inativo') return false;
      if (f.status === 'inativos' && l.status !== 'Inativo') return false;
      if (f.cadastro === 'incompletos' && !faltando(l, temContato).length) return false;
      if (!q) return true;
      if (qDig.length >= 3 && String(l.doc).replace(/\D/g, '').includes(qDig)) return true;
      return semAcento([l.id, l.nome, l.empresaNome, l.email].join(' ')).includes(q);
    });
  }

  /* Cada obra e cada valor uma vez só, sobre as linhas exibidas. */
  function totais(linhas, temContato) {
    const obras = new Set(), empresas = new Set();
    const funcoes = { 'Proprietário': 0, 'Montador': 0, 'Ajudante': 0 };
    let centavos = 0, incompletos = 0;
    linhas.forEach((l) => {
      l.obras.forEach((o) => obras.add(o));
      empresas.add(l.empresaId);
      if (l.funcao) funcoes[l.funcao] += 1;
      centavos += Math.round((l.valor || 0) * 100);
      if (faltando(l, temContato).length) incompletos += 1;
    });
    return { valor: centavos / 100, obras: obras.size, empresas: empresas.size, linhas: linhas.length, incompletos, funcoes };
  }

  /* CSV para o Excel em português: separador ";" e texto que começa com = + - @ não vira fórmula. */
  function csv(linhas, opcoes) {
    const semValores = !!(opcoes && opcoes.semValores);
    const cel = (v) => {
      let s = String(v == null ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const cab = ['ID', 'Nome', 'CPF/CNPJ', 'E-mail', 'WhatsApp', 'Endereço', 'Nome da empresa', 'Proprietário', 'Montador', 'Ajudante', 'Obras', 'Total recebido (R$)', 'Observação'];
    const corpo = linhas.map((l) => [
      l.id, l.semDono ? 'sem proprietário cadastrado' : l.nome, l.doc, l.email, l.whatsapp, l.endereco, l.empresaNome,
      ...FUNCOES.map((f) => (l.funcao === f ? 'X' : '')),
      l.obras.length, l.valor == null ? '' : (semValores ? 'restrito' : l.valor.toFixed(2).replace('.', ',')),
      l.somadoEm ? 'somado em ' + l.somadoEm : '',
    ]);
    return [cab, ...corpo].map((r) => r.map(cel).join(';')).join('\r\n');
  }

  const api = { FUNCOES, funcaoDe, responsavelLegal, montarLinhas, faltando, filtrar, totais, csv };
  if (typeof window !== 'undefined') window.InstaladoresPlanilhaCalc = api;
  if (typeof module !== 'undefined') module.exports = api;
}());
