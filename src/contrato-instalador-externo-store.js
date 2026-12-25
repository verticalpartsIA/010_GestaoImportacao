/* ============================================================
   contrato-instalador-externo-store.js
   Contrato do Instalador assinado fora do sistema (vpsistema#93). PDF no bucket PRIVADO
   `contratos-instalador-externos`; gravação só pelas funções do banco. Nenhum link ou aviso é enviado.
   window.CIExternoStore
   ============================================================ */
(function () {
  'use strict';
  const BUCKET = 'contratos-instalador-externos';
  const sb = () => (window.__VP_SB || {}).sb;

  const ERROS = {
    sem_sessao: 'Sua sessão expirou. Entre de novo pelo portal.',
    sem_permissao: 'Você não tem a permissão "Sobe contrato assinado fora do sistema". Peça ao administrador.',
    numero: 'O número precisa começar com VPNI- e não ter espaços.',
    numero_repetido: 'Já existe um contrato com esse número.',
    modalidade: 'Escolha o tipo de serviço.', objeto: 'Descreva o objeto.', valor: 'Informe o valor do contrato.',
    data: 'A data da assinatura não pode ser futura.', instalador: 'Empresa instaladora não encontrada.',
    dossie: 'Dossiê não encontrado.', arquivo: 'O PDF não chegou ao sistema. Anexe de novo.',
    parcelas: 'Confira os valores e as datas das parcelas.', soma: 'As parcelas somam diferente do valor do contrato.',
    motivo_curto: 'Escreva o motivo (ao menos 10 letras).', encerrado: 'Este contrato já está encerrado.',
    parcela_paga: 'Há parcela paga depois da importação: não dá para cancelar. Use a rescisão.',
    recibo_ativo: 'Há recibo ativo neste contrato. Cancele o recibo antes.', nao_encontrado: 'Contrato externo não encontrado.',
  };
  const erro = (d) => new Error(ERROS[d && d.erro] || 'Não foi possível concluir (' + ((d && d.erro) || 'sem resposta') + ').');

  async function ler(consulta) {
    const { data, error } = await consulta;
    if (error) throw new Error(error.message);
    return data;
  }

  /* Listas do formulário. */
  async function opcoes() {
    const c = sb(); if (!c) throw new Error('Sem conexão com o banco.');
    const [parceiros, dossies, numeros] = await Promise.all([
      ler(c.from('parceiros_instaladores').select('id, nome, cnpj').order('nome')),
      ler(c.from('dossier_obra').select('id, client_name, building_name, equip_type, parceiro_instalador_id').order('id')),
      ler(c.from('contratos_instalador').select('numero_documento')),
    ]);
    return { parceiros: parceiros || [], dossies: dossies || [], numeros: (numeros || []).map((x) => x.numero_documento) };
  }

  async function sha256(file) {
    const h = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /* Sobe o PDF e grava numa única função do banco. Se ela recusar, o PDF enviado é apagado. */
  async function importar(payload, file) {
    const c = sb(); if (!c) throw new Error('Sem conexão com o banco.');
    const path = crypto.randomUUID() + '/' + file.name.replace(/[^\w.\-]/g, '_');
    const up = await c.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: 'application/pdf' });
    if (up.error) throw new Error(up.error.message);
    try {
      const arquivo = { path, nome: file.name, bytes: file.size, sha256: await sha256(file) };
      const { data, error } = await c.rpc('importar_contrato_instalador', { p: Object.assign({}, payload, { arquivo }) });
      if (error) throw new Error(error.message);
      if (!data || !data.ok) throw erro(data);
      return data;
    } catch (e) {
      await c.storage.from(BUCKET).remove([path]).catch(() => {});
      throw e;
    }
  }

  async function obter(contratoId) {
    const d = await ler(sb().from('contratos_instalador_externos').select('*').eq('contrato_id', contratoId).limit(1));
    return (d && d[0]) || null;
  }

  async function urlDoArquivo(contratoId) {
    const reg = await obter(contratoId);
    if (!reg || !reg.arquivo || !reg.arquivo.path) throw new Error('Sem permissão para abrir o arquivo, ou arquivo não encontrado.');
    const { data, error } = await sb().storage.from(BUCKET).createSignedUrl(reg.arquivo.path, 300, { download: false });
    if (error) throw new Error(error.message);
    return { url: data.signedUrl, nome: reg.arquivo.nome };
  }

  async function abrir(contratoId) {
    const { url } = await urlDoArquivo(contratoId);
    window.open(url, '_blank', 'noopener');
  }

  async function baixar(contratoId, numero) {
    const { url } = await urlDoArquivo(contratoId);
    const r = await fetch(url);
    if (!r.ok) throw new Error('Não foi possível baixar o arquivo (' + r.status + ').');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await r.blob());
    a.download = (numero || 'contrato') + '.pdf';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  async function cancelar(id, motivo) {
    const { data, error } = await sb().rpc('cancelar_importacao_instalador', { p_id: id, p_motivo: motivo });
    if (error) throw new Error(error.message);
    if (!data || !data.ok) throw erro(data);
  }

  async function podeImportar() {
    return !!(window.PropostaStore && await window.PropostaStore.temCapacidade('contrato-instalador', 'importar'));
  }

  window.CIExternoStore = { opcoes, importar, obter, abrir, baixar, cancelar, podeImportar };
})();
