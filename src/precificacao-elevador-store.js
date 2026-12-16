/* ============================================================
   precificacao-elevador-store.js
   CRUD da Precificação de Elevador (ADM/Financeiro) — herda o Cotação Nº
   do Formulário de Elevadores e os custos já respondidos pelo fornecedor,
   orquestra o motor de cálculo (PrecificacaoElevadorEngine) e o motor de
   DIFAL (DifalEngine). window.PrecificacaoElevadorStore
   ============================================================ */
(function () {
  'use strict';

  function sb() { return (window.__VP_SB || {}).sb; }

  /* Parse best-effort do texto livre respostas.container_no (ex.: "1x40HC +
     1x20GP") em linhas estruturadas pro card "Despesas Operacionais" —
     preço sempre nasce 0 (o fornecedor do elevador não cota frete, só
     tamanho/quantidade de container; o preço vem depois do despachante).
     GP (General Purpose) mapeia pro mesmo tipo que EI_CONTAINER_TIPOS
     (embarques-importacao.jsx) chama de "DV" (Dry Van) — mesmo vocabulário
     usado depois no embarque físico. Trecho sem match reconhecível vira
     "Outro" com quantidade 1, pro Financeiro corrigir na mão.
     Exportado (window.PrecificacaoElevadorStore.parseContainerNo) só pra
     permitir teste unitário isolado. */
  function parseContainerNo(raw) {
    const txt = String(raw || '').trim();
    if (!txt) return [];
    const SUFIXO = { GP: 'DV', DV: 'DV', HC: 'HC', RF: 'RF', OT: 'OT', FR: 'FR' };
    return txt.split(/\s*\+\s*/).filter(Boolean).map((parte) => {
      const m = parte.match(/(\d+)\s*[xX]\s*(\d+)\s*'?\s*([A-Za-z]+)/);
      if (!m) return { tipo_tamanho: 'Outro', quantidade: 1, preco_rs: 0 };
      const quantidade = Number(m[1]) || 1;
      const sufixo = SUFIXO[m[3].toUpperCase()];
      return { tipo_tamanho: sufixo ? `${m[2]}'${sufixo}` : 'Outro', quantidade, preco_rs: 0 };
    });
  }

  /* Mapa fixo ISO (tipo_tamanho, usado aqui e em EI_CONTAINER_TIPOS de
     embarques-importacao.jsx) → tipo real de custos_containers (texto
     livre, ver seed em supabase/migrations/20260828100000_cadastro_custos.sql).
     Pedido do usuário (28/09): "Preço (R$)" de Cadastros → Atualização de
     Custos → Containers precisa doar valor pro container da Precificação.
     Decisão explícita: NÃO trocar o vocabulário ISO da Precificação pelos
     nomes de Custos — esse tipo_tamanho também alimenta
     EmbarquesImportacaoStore.containersDaCotacao/expandirContainers (issue
     #384, já em produção), que só reconhece os códigos ISO. Este mapa é só
     uma tradução interna pra achar a linha certa em custos_containers — a
     Precificação continua salvando/mostrando "20'DV", "40'HC" etc. */
  const CONTAINER_ISO_PARA_CUSTOS = {
    "20'DV": '20GP (Padrão)', "40'DV": '40GP (Padrão)',
    "20'HC": '20HC (High Cube)', "40'HC": '40HC (High Cube)',
    "20'RF": '20 Reefer (Refrigerado)', "40'RF": '40 HC Reefer (Refrigerado Alto)',
    "20'OT": '20 Open Top (Teto aberto)', "40'OT": '40 Open Top (Teto aberto)',
    "20'FR": '20 Flat Rack (Sem laterais)', "40'FR": '40 Flat Rack (Sem laterais)',
  };

  /* Busca em custos_containers a linha que corresponde a um tipo_tamanho
     ISO da Precificação/Embarques — usada pra herdar o Preço(R$) sem tocar
     no vocabulário salvo (ver comentário do mapa acima). null quando não
     há mapeamento (ex. 'Outro') ou a tabela de Custos não tem essa linha
     ativa ainda. */
  function buscarContainerCustoPorIso(tipoTamanhoIso, custosContainers) {
    const tipoCustos = CONTAINER_ISO_PARA_CUSTOS[tipoTamanhoIso];
    if (!tipoCustos) return null;
    return (custosContainers || []).find((c) => c.tipo === tipoCustos && c.ativo !== false) || null;
  }

  /* Preenche preco_rs de cada container detectado no container_no do
     fornecedor com o valor já cadastrado em Atualização de Custos — só
     quando o container ainda não tem preço nenhum (preserva edição manual
     de uma precificação já existente/recarregada). */
  function enriquecerContainersComCusto(containers, custosContainers) {
    return (containers || []).map((ct) => {
      // Linha com ID-TAG (06/11/2026): os valores vieram do cadastro quando o ID-TAG foi escolhido
      // (aplicarIdTagNaLinha) e não são reaplicados por tipo ao abrir a tela.
      if (ct && ct.id_tag) return ct;
      const custo = buscarContainerCustoPorIso(ct.tipo_tamanho, custosContainers);
      if (!custo) return ct;
      const out = { ...ct };
      if (!(Number(ct.preco_rs) > 0)) out.preco_rs = Number(custo.preco_rs) || 0;
      // Capatazia (01/10/2026): mesma regra do preço — herda do cadastro só
      // quando a linha ainda não tem valor, nunca sobrescreve edição manual.
      if (!(Number(ct.capatazia_rs) > 0) && Number(custo.capatazia_rs) > 0) out.capatazia_rs = Number(custo.capatazia_rs);
      // GRI (01/10/2026): mesma regra da capatazia.
      if (!(Number(ct.gri_rs) > 0) && Number(custo.gri_rs) > 0) out.gri_rs = Number(custo.gri_rs);
      return out;
    });
  }

  /* Avisa (não bloqueia) quando o preço do container ou a capatazia lançados
     na Precificação divergem do cadastro de Containers (Atualização de
     Custos) — decisão do Financeiro (01/10/2026). Só compara campos já
     preenchidos dos dois lados. */
  function divergenciasContainerComCadastro(containers, custosContainers) {
    const out = [];
    (containers || []).forEach((ct, i) => {
      const custo = ct && ct.id_tag
        ? (custosContainers || []).find((c) => c.id_tag === ct.id_tag) || null
        : buscarContainerCustoPorIso(ct.tipo_tamanho, custosContainers);
      if (!custo) return;
      [['preco_rs', 'preço do container'], ['capatazia_rs', 'capatazia'], ['gri_rs', 'GRI'], ['taxa_porto_rs', 'taxa de porto']].forEach(([campo, rotulo]) => {
        const atual = Number(ct[campo]) || 0;
        const cadastro = Number(custo[campo]) || 0;
        if (atual > 0 && cadastro > 0 && Math.abs(atual - cadastro) > 0.01) out.push({ indice: i, campo, rotulo, atual, cadastro });
      });
    });
    return out;
  }

  /* ID-TAG do container (06/11/2026): na Precificação o Financeiro cita o ID-TAG (CONT-001…) + a
     quantidade e os valores do cadastro de Containers vêm sozinhos. Só precificações NOVAS (ou linhas
     em que alguém escolhe o ID-TAG) herdam; precificação salva guarda o snapshot. */

  // Tipo ISO a partir do nome do cadastro ("40HC (High Cube)" → "40'HC"). Sem equivalente → 'Outro'
  // (o Embarque lê só os códigos ISO; ver o comentário do mapa acima).
  function isoDoTipoCustos(tipoCustos) {
    const par = Object.entries(CONTAINER_ISO_PARA_CUSTOS).find(([, nome]) => nome === tipoCustos);
    return par ? par[0] : 'Outro';
  }

  // Aplica à linha da Precificação os valores da linha do cadastro escolhida pelo ID-TAG. Mantém a
  // quantidade. Devolve uma linha nova (não muta). Valor ausente no cadastro vira 0.
  function aplicarIdTagNaLinha(linha, custo) {
    const n = (v) => Number(v) || 0;
    return {
      ...linha,
      id_tag: custo.id_tag,
      porto: custo.porto || '',
      tipo_tamanho: isoDoTipoCustos(custo.tipo),
      preco_rs: n(custo.preco_rs),
      capatazia_rs: n(custo.capatazia_rs),
      gri_rs: n(custo.gri_rs),
      taxa_porto_rs: n(custo.taxa_porto_rs),
    };
  }

  // A linha tem valor digitado/herdado que DIFERE do que o ID-TAG escolhido traria? (a tela pede
  // confirmação antes de substituir.) Valor zero/vazio da linha não conta.
  function linhaTemValorDiferenteDoIdTag(linha, custo) {
    return ['preco_rs', 'capatazia_rs', 'gri_rs', 'taxa_porto_rs']
      .some((k) => Number(linha[k]) > 0 && Math.abs(Number(linha[k]) - (Number(custo[k]) || 0)) > 0.01);
  }

  /* ============================================================
     Busca automática de mão de obra (issue "Precificação real" Fase 3).
     custos_instalacao_elevador é indexada por tração × faixa de
     capacidade × paradas (ver cadastro-custos-store.js). Aqui só
     classificamos o resultado dessa busca: função pura, testável sem
     Supabase — window.PrecificacaoElevadorStore.classificarMaoDeObraUnidade.
     Situações seguem o vocabulário do documento de origem (regras_
     precificacao_real.json): confirmado (achou na tabela), pendente
     (falta tração/capacidade/paradas na Unidade) — projeto_especial=true
     quando a config existe mas caiu fora da cobertura da tabela (não
     retorna preço confirmado automaticamente, nunca extrapola). */
  function classificarMaoDeObraUnidade(modelo, custoTabela) {
    const unidadeId = modelo.unidadeId ?? null;
    const identificador = modelo.identificador ?? null;
    const tracao = modelo.tracao || null;
    const capacidadeKg = modelo.capacidadeKg != null && modelo.capacidadeKg !== '' ? Number(modelo.capacidadeKg) : null;
    const paradas = modelo.paradas != null && modelo.paradas !== '' ? Number(modelo.paradas) : null;
    const tipo = modelo.tipo || null;
    const passageiros = window.CapacidadePassageiros ? window.CapacidadePassageiros.passageiros(capacidadeKg, tipo) : null; // carga = null
    const base = { unidadeId, identificador, tracao, capacidadeKg, paradas, tipo, passageiros };

    if (!tracao || !paradas || !(capacidadeKg > 0)) {
      return {
        ...base, origem: 'manual', situacao: 'pendente', valorRs: 0,
        regraUsada: null, diasMontagem: null, qtdMontadores: null, dataBase: null,
        projetoEspecial: false,
        motivo: 'Falta tração, capacidade (kg) e/ou paradas na Unidade — preencha o Formulário de Elevadores.',
      };
    }
    if (!custoTabela) {
      return {
        ...base, origem: 'tabela_referencia', situacao: 'pendente', valorRs: 0,
        regraUsada: null, diasMontagem: null, qtdMontadores: null, dataBase: null,
        projetoEspecial: true,
        motivo: `Fora da cobertura da tabela de MO (tração ${tracao}, ${capacidadeKg}kg, ${paradas} paradas) — trate como projeto especial: exige estimativa versionada, justificativa e aprovação técnica/financeira antes de aprovar a precificação.`,
      };
    }
    /* 29/08 — is_estimativa (extrapolação estatística em Cadastros >
       Atualização de Custos, nunca uma cotação real de instalador) precisa
       do MESMO tratamento que projetoEspecial: não pode entrar sozinho na
       conta, exige aprovação antes de virar preço de venda. */
    if (custoTabela.is_estimativa) {
      return {
        ...base, origem: 'tabela_referencia', situacao: 'confirmado', estimativa: true,
        valorRs: Number(custoTabela.valor_reajustado_rs) || 0,
        regraUsada: `tração ${tracao} × até ${custoTabela.capacidade_max_kg}kg × ${paradas} paradas`,
        diasMontagem: custoTabela.dias_montagem ?? null,
        qtdMontadores: custoTabela.qtd_montadores ?? null,
        dataBase: custoTabela.atualizado_em || null,
        projetoEspecial: false,
        motivo: 'Valor de MO estimado por extrapolação estatística (Cadastros > Atualização de Custos), não é cotação real de instalador — exige a mesma aprovação técnica/financeira de um projeto especial antes de aprovar a precificação.',
      };
    }
    return {
      ...base, origem: 'tabela_referencia', situacao: 'confirmado', estimativa: false,
      valorRs: Number(custoTabela.valor_reajustado_rs) || 0,
      regraUsada: `tração ${tracao} × até ${custoTabela.capacidade_max_kg}kg × ${paradas} paradas`,
      diasMontagem: custoTabela.dias_montagem ?? null,
      qtdMontadores: custoTabela.qtd_montadores ?? null,
      dataBase: custoTabela.atualizado_em || null,
      projetoEspecial: false,
      motivo: null,
    };
  }

  /* Orquestra a busca real (CadastroCustosStore.buscarCustoElevador, já
     existe desde Cadastros → Atualização de Custos) unidade por unidade
     e devolve a lista classificada — pronta pra virar o card "Mão de
     obra" da Precificação (Fase 4) e pra alimentar o motor V2
     (custo_economico_completo). Nunca lança: unidade sem tabela vira
     projeto especial, não erro.

     28/09 — uma Unidade com quantidade > 1 (o vendedor cotou "2" no
     Formulário pra dois elevadores idênticos numa Unidade só, ver
     feNovaUnidade em formulario-elevador.jsx) representa N equipamentos
     físicos reais, cada um exigindo sua própria instalação — mas até aqui
     virava só 1 linha/1 valor de MO nesta tabela (achado real: cotação
     Nº 955 com quantidade=2 mostrava 1 linha em vez de 2, e a soma de MO
     em pzMoTotalRs/precificacao-elevador.jsx contava só 1x). Cada Unidade
     agora vira `quantidade` linhas (mesma classificação/valor — a tabela
     de custo é por especificação, não por unidade física).

     Numeração pedida explicitamente pelo usuário: renumerar de forma
     contínua a partir do próprio identificador da Unidade (ex.:
     "VPEL-EL0955-1" com quantidade=2 vira "VPEL-EL0955-1"/"VPEL-EL0955-2"),
     não um sufixo aninhado. Risco real avisado e aceito pelo usuário:
     como o número final de cada Unidade já é o índice de ativo real dela
     (indice_ativo, 1 por Unidade — ver migration
     master_id_elevador_fase1), renumerar pra cima pode bater em cima do
     identificador de OUTRA Unidade real da mesma cotação (confirmado em
     produção: cotação 957 tem Unidade índice 1 com quantidade=6 ao lado de
     Unidades reais nos índices 4/6/9). getIdentificadorFisico() below só
     usa a numeração contínua quando o número não está em uso por NENHUM
     identificador já visto nesta chamada — nem um real (outra Unidade da
     mesma cotação) nem um já gerado pela expansão de OUTRA Unidade com
     quantidade > 1 processada antes (achado ao testar com >1 Unidade de
     quantidade>1 na mesma cotação: checar só contra os identificadores
     reais não bastava — duas Unidades diferentes geravam o mesmo número
     "emprestado" uma da outra, ex. duas fileiras de "VPEL-EL0957-7"
     apontando pra equipamentos físicos diferentes). Quando colide (com o
     real ou com o já gerado), cai pra um sufixo aninhado (ex.
     "VPEL-EL0955-1-4") só pra não fabricar um rótulo idêntico ao de outro
     equipamento de verdade. Em ambos os casos, isso é só pra exibição/soma
     nesta tabela — nunca grava de volta em
     formularios_elevador_unidades.identificador.

     29/09 — achado real na cotação Nº 962 (Juliana): a instalação de um
     equipamento pode não ser por conta da VerticalParts (terceiro cuida da
     montagem) — o vendedor/financeiro precisa poder excluir SÓ a Mão de
     obra daquele equipamento físico, sem reduzir a quantidade cotada (isso
     afetaria "Unidades desta cotação"/VMLE e a proposta, que leem
     `modelos[i].quantidade` como a contagem real de equipamento vendido).
     `m.moExcluidos` (contagem, não índice — os equipamentos físicos de uma
     mesma Unidade são idênticos entre si) marca quantos dos `quantidade`
     equipamentos físicos deste grupo têm a MO excluída; os últimos
     `moExcluidos` viram `situacao: 'excluido'`/`valorRs: 0` em vez da
     classificação normal. Nunca decrementa `quantidade`. */
  /* 10/10 — regra do usuário (cotação Nº 963, 27 equipamentos em 10 linhas):
     quando uma Unidade com quantidade > 1 é explodida e a cotação tem 2+
     equipamentos físicos, os códigos passam a ser CORRIDOS de 1 a N
     (VPEL-EL0963-1 … VPEL-EL0963-27), ordenados da MENOR para a MAIOR
     quantidade de paradas — empate: menor capacidade (kg) pega o código
     mais baixo; persistindo o empate, vale a ordem original (o código/
     antiguidade). NUNCA existe sufixo aninhado (-1-2, -4-3) nem "-1-1":
     a única letra/sufixo permitida num código é a de REVISÃO (-A, ver
     master-id-engine.js), que é outra regra. Equipamento avulso
     ("Equipamento adicional N") não entra nessa numeração — continua só
     descritivo, no fim da lista. Cotação sem explosão (cada Unidade com
     1 equipamento) mantém os códigos reais das Unidades do Formulário. */
  function renumerarPorParadas(linhas) {
    const lista = Array.isArray(linhas) ? linhas : [];
    const numeraveis = lista.filter((l) => !l.avulso);
    // Cotação com UM equipamento: é o -1 e ponto final (mesmo que a Unidade do Formulário seja outro índice).
    if (numeraveis.length === 1) {
      const m1 = /^(.*)-(\d+)$/.exec(numeraveis[0].identificador || '');
      return m1 ? lista.map((l) => (l === numeraveis[0] ? { ...l, identificador: `${m1[1]}-1` } : l)) : lista;
    }
    const explodiu = numeraveis.some((l) => Number(l.equipamentoTotal) > 1);
    if (numeraveis.length < 2 || !explodiu) return lista;
    let prefixo = null;
    for (const l of numeraveis) {
      const m = /^(.*)-(\d+)$/.exec(l.identificador || '');
      if (m) { prefixo = m[1]; break; }
    }
    if (!prefixo) return lista;
    const chave = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? Infinity : Number(v));
    const ordenados = numeraveis
      .map((l, idx) => ({ l, idx }))
      .sort((a, b) => (chave(a.l.paradas) - chave(b.l.paradas)) || (chave(a.l.capacidadeKg) - chave(b.l.capacidadeKg)) || (a.idx - b.idx))
      .map((x, n) => ({ ...x.l, identificador: `${prefixo}-${n + 1}` }));
    return [...ordenados, ...lista.filter((l) => l.avulso)];
  }

  async function buscarMaoDeObraAutomatica(modelos) {
    const store = window.CadastroCustosStore;
    const lista = Array.isArray(modelos) ? modelos : [];

    /* Código provisório só pra dar identidade a cada equipamento físico;
       os definitivos saem de renumerarPorParadas() no fim. */
    function getIdentificadorFisico(identificadorBase, i, quantidade) {
      if (quantidade <= 1 || !identificadorBase) return identificadorBase;
      const m = /^(.*)-(\d+)$/.exec(identificadorBase);
      return m ? `${m[1]}-${Number(m[2]) + i}` : `${identificadorBase}-${i + 1}`;
    }

    const resultados = [];
    for (const m of lista) {
      const capacidadeKg = m.capacidadeKg != null && m.capacidadeKg !== '' ? Number(m.capacidadeKg) : null;
      let base;
      if (!store || !m.tracao || !m.paradas || !(capacidadeKg > 0)) {
        base = classificarMaoDeObraUnidade(m, null);
      } else {
        let custoTabela = null;
        try { custoTabela = await store.buscarCustoElevador(m.tracao, capacidadeKg, Number(m.paradas)); }
        catch (e) { console.warn('[PrecificacaoElevadorStore] buscarMaoDeObraAutomatica falhou pra unidade', m.unidadeId, e); }
        base = classificarMaoDeObraUnidade(m, custoTabela);
      }
      const quantidade = Math.max(1, Number(m.quantidade) || 1);
      const moExcluidos = Math.min(quantidade, Math.max(0, Number(m.moExcluidos) || 0));
      for (let i = 0; i < quantidade; i++) {
        const excluido = i >= quantidade - moExcluidos;
        const linha = excluido
          ? {
              ...base, origem: 'excluido_manual', situacao: 'excluido', valorRs: 0,
              estimativa: false, projetoEspecial: false,
              regraUsada: null, diasMontagem: null, qtdMontadores: null, dataBase: null,
              motivo: 'Instalação não é por conta da VerticalParts — Mão de obra excluída manualmente desta Precificação (o equipamento continua na cotação).',
            }
          : base;
        resultados.push({
          ...linha,
          identificador: getIdentificadorFisico(base.identificador, i, quantidade),
          equipamentoIndice: i + 1,
          equipamentoTotal: quantidade,
          avulso: !!m.avulso,
          moExcluido: excluido,
        });
      }
    }
    return renumerarPorParadas(resultados);
  }

  /* pz.modelos é um snapshot congelado em montarRascunho() na hora em que a
     precificação foi criada — igual pz.dados_envio congela o que foi
     mandado pro fornecedor. Uma precificação criada antes de tracao/
     capacidade_kg/paradas entrarem em montarRascunho (ou antes do vendedor
     preencher isso no Formulário) fica com esses campos ausentes pra
     sempre, mesmo que o Formulário seja completado depois — "Recalcular"
     rodando só em cima do snapshot nunca via o dado novo. Esta função
     busca o valor ATUAL direto em formularios_elevador_unidades (fonte
     viva, não o snapshot) casando por unidadeId, antes de rodar a busca de
     MO — é o que faz o botão "Recalcular" (e reabrir depois de editar o
     Formulário) realmente refletir o que está lá agora. */
  async function refrescarSpecUnidades(modelos) {
    const c = sb(); if (!c) return modelos;
    const unidadeIds = (modelos || []).map((m) => m.unidadeId).filter(Boolean);
    if (!unidadeIds.length) return modelos;
    const { data: unidadesForm, error } = await c.from('formularios_elevador_unidades')
      .select('id, tipo, tracao, capacidade_kg, paradas').in('id', unidadeIds);
    if (error) { console.warn('[PrecificacaoElevadorStore] refrescarSpecUnidades falhou', error); return modelos; }
    const porId = {}; (unidadesForm || []).forEach((u) => { porId[u.id] = u; });
    return modelos.map((m) => {
      const u = porId[m.unidadeId];
      if (!u) return m;
      return {
        ...m,
        tipo: u.tipo || null,
        tracao: u.tracao || null,
        capacidadeKg: u.capacidade_kg != null ? Number(u.capacidade_kg) : null,
        paradas: u.paradas != null ? Number(u.paradas) : null,
      };
    });
  }

  /* Re-roda a busca sob demanda (ex.: vendedor completou tração/capacidade/
     paradas no Formulário depois da precificação já criada, ou Financeiro
     atualizou a tabela de MO em Cadastros) — sem recriar tudo do zero.
     Também atualiza pz.modelos com a spec fresca (ver refrescarSpecUnidades)
     antes de buscar; não mexe em itens_instalacao_montagem (lista manual,
     V1) nem dispara recálculo de preço sozinho. */
  async function atualizarMaoDeObra(id) {
    const pz = await obter(id);
    const modelos = await refrescarSpecUnidades(pz.modelos || []);
    const moLookup = await buscarMaoDeObraAutomatica(modelos);
    await salvar(id, { modelos, mo_lookup: moLookup });
    return moLookup;
  }

  /* 28/09 — pedido do usuário: depois que a Proposta já foi enviada, o
     cliente às vezes pede pra acrescentar ou remover equipamento(s) do
     pedido. Isso NUNCA mexe em formularios_elevador_unidades (a Unidade
     original do Formulário, com seu indice_ativo/Master ID real) — só no
     snapshot `pz.modelos` desta Precificação, igual "Trocar" faz pra
     tração/capacidade/paradas só que ali sim grava na Unidade real (ver
     salvarSpecUnidade em precificacao-elevador.jsx). Um equipamento
     "novo" (specs diferentes de qualquer Unidade já cotada) nasce sem
     `unidadeId` real — ganha um id sintético (`avulso-...`) só pra ter
     uma chave única nesta lista, marcado `avulso: true`, e um
     identificador só descritivo (nunca um Master ID de verdade, pra não
     fingir que existe uma Unidade real por trás). */
  function novoIdSintetico() {
    return `avulso-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  async function acrescentarEquipamento(id, patch) {
    const pz = await obter(id);
    const modelos = [...(pz.modelos || [])];
    const quantidadeAdicional = Math.max(1, Number(patch.quantidadeAdicional) || 1);

    if (patch.modo === 'identico') {
      const idx = modelos.findIndex((m) => m.unidadeId === patch.unidadeId);
      if (idx === -1) throw new Error('Equipamento de referência não encontrado nesta precificação.');
      modelos[idx] = { ...modelos[idx], quantidade: (Number(modelos[idx].quantidade) || 1) + quantidadeAdicional };
    } else {
      const numeroAvulso = modelos.filter((m) => m.avulso).length + 1;
      modelos.push({
        unidadeId: novoIdSintetico(),
        identificador: `Equipamento adicional ${numeroAvulso}`,
        modelo: patch.modelo || '',
        quantidade: quantidadeAdicional,
        valorUnitarioUsd: 0,
        tracao: patch.tracao || null,
        capacidadeKg: patch.capacidadeKg != null && patch.capacidadeKg !== '' ? Number(patch.capacidadeKg) : null,
        paradas: patch.paradas != null && patch.paradas !== '' ? Number(patch.paradas) : null,
        avulso: true,
      });
    }
    const moLookup = await buscarMaoDeObraAutomatica(modelos);
    await salvar(id, { modelos, mo_lookup: moLookup });
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Formulário de Elevadores', acao: 'Acrescentou equipamento na Precificação',
      alvo: pz.numero_documento || id, alvo_id: id,
      detalhe: { modo: patch.modo, quantidadeAdicional, unidadeIdReferencia: patch.unidadeId || null, modelo: patch.modelo || null },
    });
    return moLookup;
  }

  /* 29/09 — corrigido depois de um achado real na cotação Nº 962: a
     versão anterior desta função decrementava (ou removia inteiro)
     `modelos[idx].quantidade` — o mesmo campo que "Unidades desta
     cotação"/VMLE (precificacao-elevador.jsx, tabela logo acima do card de
     Mão de obra) e a Proposta usam como a contagem real de equipamento
     vendido. Juliana clicou "Remover" só pra tirar a Mão de obra de um
     equipamento cuja instalação não é da VerticalParts — e o equipamento
     inteiro (goods, VMLE) sumiu da cotação junto. "Remover" agora só
     incrementa `moExcluidos` (nunca toca `quantidade`) — ver
     buscarMaoDeObraAutomatica. Ver restaurarEquipamentoMO() pra desfazer. */
  async function removerEquipamento(id, unidadeId) {
    const pz = await obter(id);
    let modelos = [...(pz.modelos || [])];
    const idx = modelos.findIndex((m) => m.unidadeId === unidadeId);
    if (idx === -1) throw new Error('Equipamento não encontrado nesta precificação.');
    const itemAlvo = modelos[idx];
    const quantidade = Math.max(1, Number(itemAlvo.quantidade) || 1);
    const atual = Math.min(quantidade, Math.max(0, Number(itemAlvo.moExcluidos) || 0));
    if (atual >= quantidade) throw new Error('Todos os equipamentos deste grupo já estão com a Mão de obra excluída.');
    modelos[idx] = { ...modelos[idx], moExcluidos: atual + 1 };
    const moLookup = await buscarMaoDeObraAutomatica(modelos);
    await salvar(id, { modelos, mo_lookup: moLookup });
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Formulário de Elevadores', acao: 'Removeu a Mão de obra de um equipamento na Precificação',
      alvo: pz.numero_documento || id, alvo_id: id,
      detalhe: { unidadeId, identificador: itemAlvo.identificador || null, modelo: itemAlvo.modelo || null, moExcluidosAntes: atual, moExcluidosDepois: atual + 1 },
    });
    return moLookup;
  }

  /* Desfaz removerEquipamento — devolve 1 equipamento físico do grupo pro
     cálculo normal de Mão de obra. */
  async function restaurarEquipamentoMO(id, unidadeId) {
    const pz = await obter(id);
    let modelos = [...(pz.modelos || [])];
    const idx = modelos.findIndex((m) => m.unidadeId === unidadeId);
    if (idx === -1) throw new Error('Equipamento não encontrado nesta precificação.');
    const itemAlvo = modelos[idx];
    const atual = Math.max(0, Number(itemAlvo.moExcluidos) || 0);
    if (atual <= 0) throw new Error('Este equipamento já está incluído no cálculo de Mão de obra.');
    modelos[idx] = { ...modelos[idx], moExcluidos: atual - 1 };
    const moLookup = await buscarMaoDeObraAutomatica(modelos);
    await salvar(id, { modelos, mo_lookup: moLookup });
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Formulário de Elevadores', acao: 'Restaurou a Mão de obra de um equipamento na Precificação',
      alvo: pz.numero_documento || id, alvo_id: id,
      detalhe: { unidadeId, identificador: itemAlvo.identificador || null, modelo: itemAlvo.modelo || null, moExcluidosAntes: atual, moExcluidosDepois: atual - 1 },
    });
    return moLookup;
  }

  async function listarParametrosFiscais() {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { data, error } = await c.from('parametros_fiscais_elevador').select('*').eq('id', 'default').single();
    if (error) throw error;
    return data;
  }

  async function salvarParametrosFiscais(patch) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { error } = await c.from('parametros_fiscais_elevador')
      .update({ ...patch, updated_at: new Date().toISOString(), updated_by: (window.__VP_USER || {}).email || null })
      .eq('id', 'default');
    if (error) throw error;
  }

  function paramsCamelCase(p) {
    return {
      regimeTributario: p.regime_tributario,
      icmsImportacaoPct: p.icms_importacao_pct, ipiImportacaoPct: p.ipi_importacao_pct,
      pisImportacaoPct: p.pis_importacao_pct, cofinsImportacaoPct: p.cofins_importacao_pct, iiImportacaoPct: p.ii_importacao_pct,
      icmsVendaPct: p.icms_venda_pct, ipiVendaPct: p.ipi_venda_pct, pisVendaPct: p.pis_venda_pct, cofinsVendaPct: p.cofins_venda_pct,
      irpjVendaPct: p.irpj_venda_pct, csllVendaPct: p.csll_venda_pct, irpjAdicionalPct: p.irpj_adicional_pct,
      impostosPagarServicosPct: p.impostos_pagar_servicos_pct, markUpPct: p.mark_up_padrao_pct,
      comissaoConsultoriaPct: p.comissao_consultoria_pct, comissaoVendedorPct: p.comissao_vendedor_pct, comissaoIndicacaoPct: p.comissao_indicacao_pct,
      margemMinimaPct: p.margem_minima_pct,
      // Reforma tributária 2027 (CBS/IBS). Colunas novas: ausentes = modelo antigo (PIS/COFINS).
      reformaAPartirDe: p.reforma_a_partir_de, cbsPct: p.cbs_pct, ibsPct: p.ibs_pct, cbsNaBaseIcms: p.cbs_na_base_icms,
    };
  }

  /* ---------- Lista de cotações de fornecedor já respondidas (fila da Precificação) ----------
     Inclui respondido/em_analise/aprovada — não só respondido — porque o time
     comercial/ADM pode avançar a decisão de compra (ver cotacoes-fornecedor.jsx)
     antes ou depois do Financeiro abrir a precificação. Filtrar só por
     "respondido" fazia a cotação sumir da fila assim que alguém decidia
     comprar, mesmo sem a precificação ter sido feita ainda (issue #161). */
  async function listarPendentes() {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { data: cots, error } = await c.from('cotacoes_elevador_fornecedor')
      .select('id, numero_documento, revisao, fornecedor, formulario_elevador_id, status, responded_at, categoria_produto')
      .in('status', ['respondido', 'em_analise', 'aprovada']).in('categoria_produto', ['elevador', 'escada_rolante', 'esteira_rolante']).order('responded_at', { ascending: false });
    if (error) throw error;

    /* "Direto pra Precificação" (pedido do usuário, 19/08): preço já veio
       combinado por fora, formulário nunca passa por Cotação a Fornecedor.
       São formulários marcados com envio_direto_precificacao_em que ainda
       não viraram uma precificacoes_elevador. */
    const { data: diretos } = await c.from('formularios_elevador')
      .select('id, numero_cotacao, cliente_id, clientes(razao_social, cnpj), envio_direto_precificacao_em')
      .not('envio_direto_precificacao_em', 'is', null).order('envio_direto_precificacao_em', { ascending: false });

    const formularioIds = [...new Set((cots || []).map((c2) => c2.formulario_elevador_id))];
    const { data: forms } = formularioIds.length
      ? await c.from('formularios_elevador').select('id, numero_cotacao, cliente_id, clientes(razao_social, cnpj)').in('id', formularioIds)
      : { data: [] };
    const { data: precificacoes } = await c.from('precificacoes_elevador').select('id, cotacao_fornecedor_id, formulario_elevador_id, status');
    /* 05/11 (cotação 1009) — escada/esteira também entram na fila, mas a precificação
       delas mora em tabela própria (sem motor: preço de venda lançado à mão). */
    let pzEscEst = [];
    try {
      const r = await c.from('precificacoes_escada_esteira').select('id, cotacao_fornecedor_id, formulario_elevador_id, categoria, status');
      if (!r.error) pzEscEst = r.data || [];
    } catch (e) { /* tabela ausente: tudo "não iniciada" */ }
    const pzEscEstPorCotacao = {}; (pzEscEst || []).forEach((p) => { if (p.cotacao_fornecedor_id) pzEscEstPorCotacao[p.cotacao_fornecedor_id] = p; });
    const formPorId = {}; (forms || []).forEach((f) => { formPorId[f.id] = f; });
    const pzPorCotacao = {}; (precificacoes || []).forEach((p) => { if (p.cotacao_fornecedor_id) pzPorCotacao[p.cotacao_fornecedor_id] = p; });
    const pzPorFormulario = {}; (precificacoes || []).forEach((p) => { if (!p.cotacao_fornecedor_id) pzPorFormulario[p.formulario_elevador_id] = p; });

    /* 20/10 — revisão mais nova do MESMO fornecedor/categoria (A, B…) marca a
       anterior como "substituída" na fila, pra ninguém precificar a versão
       velha sem perceber. Falha de leitura não derruba a fila. */
    const { data: irmas } = formularioIds.length
      ? await c.from('cotacoes_elevador_fornecedor').select('id, formulario_elevador_id, fornecedor, categoria_produto, numero_documento, revisao, created_at')
          .in('formulario_elevador_id', formularioIds).is('excluido_em', null)
      : { data: [] };
    const mesmaFamilia = (cot) => (irmas || []).filter((x) => x.id !== cot.id && x.formulario_elevador_id === cot.formulario_elevador_id
      && x.fornecedor === cot.fornecedor && x.categoria_produto === cot.categoria_produto);
    const substituidaPor = (cot, createdAt) => {
      const novas = mesmaFamilia(cot).filter((x) => String(x.created_at) > String(createdAt));
      novas.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      return novas[0] ? novas[0].numero_documento : null;
    };
    const criadoEm = {}; (irmas || []).forEach((x) => { criadoEm[x.id] = x.created_at; });

    /* 23/10 (pedido do usuário) — a letra de revisão é obrigatória em toda
       família com 2+ versões, mesmo na ORIGINAL: o 1º envio só passou a
       ganhar letra própria a partir de hoje (ver gerar() em
       cotacao-elevador-fornecedor-store.js); cotações já existentes com a
       original sem letra (revisao null) continuam gravadas exatamente como
       foram mandadas ao fornecedor por e-mail/WhatsApp — numero_documento
       NUNCA é reescrito aqui. Só o RÓTULO exibido nesta fila ganha "-A"
       quando a original não tem letra mas já tem uma irmã (nova versão
       existe de verdade). Família de 1 versão só continua sem letra.

       23/10 — achado real do Codex (PR #1073): numa família CRIADA ANTES
       desta mudança (regra antiga: original sem letra, 1º reenvio já
       nascia "A" — ver "RFQ ao fornecedor — letra de revisão em todo
       reenvio", 20/10), uma irmã de verdade pode JÁ ser "…-A". Forçar
       "-A" na original colidiria com o rótulo dela (duas linhas mostrando
       o mesmo número). Só sintetiza "-A" quando nenhuma irmã REAL já usa
       essa letra — caso colida, deixa a original sem letra (rótulo
       ambíguo é pior que nenhum). */
    const rotuloComLetra = (cot) => {
      if (cot.revisao) return cot.numero_documento;
      const irmasReais = mesmaFamilia(cot);
      if (!irmasReais.length || irmasReais.some((x) => x.revisao === 'A')) return cot.numero_documento;
      return `${cot.numero_documento}-A`;
    };

    const daCotacao = (cots || []).map((cot) => {
      const form = formPorId[cot.formulario_elevador_id] || {};
      const ehEscEst = cot.categoria_produto === 'escada_rolante' || cot.categoria_produto === 'esteira_rolante';
      const pz = ehEscEst ? pzEscEstPorCotacao[cot.id] : pzPorCotacao[cot.id];
      return {
        categoria: cot.categoria_produto || 'elevador',
        substituidaPor: criadoEm[cot.id] ? substituidaPor(cot, criadoEm[cot.id]) : null,
        cotacaoFornecedorId: cot.id, numeroDocumentoFornecedor: rotuloComLetra(cot), fornecedor: cot.fornecedor,
        /* 23/10 (pedido do usuário) — a letra desta LINHA (a revisão real
           deste documento, nunca sintetizada) passa a acompanhar o Nº da
           cotação ("mãe") exibido na fila, não só o numero_documento do
           fornecedor. Null quando o documento não tem letra própria (não
           inventa "-A" aqui — mesma cautela do rotuloComLetra acima). */
        revisao: cot.revisao || null,
        formularioElevadorId: cot.formulario_elevador_id, numeroCotacao: form.numero_cotacao ?? null,
        clienteNome: (form.clientes && form.clientes.razao_social) || null, clienteCnpj: (form.clientes && form.clientes.cnpj) || null,
        respondedAt: cot.responded_at, precificacaoId: pz ? pz.id : null, precificacaoStatus: pz ? pz.status : null,
        statusCotacao: cot.status, direto: false,
      };
    });
    const diretosResultado = (diretos || [])
      .filter((form) => !pzPorFormulario[form.id]) // já virou precificação → some daqui, aparece na lista normal de precificações
      .map((form) => ({
        cotacaoFornecedorId: null, numeroDocumentoFornecedor: null, fornecedor: null,
        formularioElevadorId: form.id, numeroCotacao: form.numero_cotacao ?? null,
        clienteNome: (form.clientes && form.clientes.razao_social) || null, clienteCnpj: (form.clientes && form.clientes.cnpj) || null,
        respondedAt: form.envio_direto_precificacao_em, precificacaoId: null, precificacaoStatus: null,
        statusCotacao: null, direto: true,
      }));
    /* 06/11/2026 — "Alterar valor" da Proposta: cotação com pedido de aumento aberto ganha a marca
       `revisaoValor` (lista de pedidos) para o Financeiro ver na fila. Só leitura; falha não derruba a fila. */
    let pedidosAumento = {};
    try {
      if (window.PropostaAumentoStore) {
        const nums = [...diretosResultado, ...daCotacao].map((r) => r.numeroCotacao).filter((n) => n != null);
        pedidosAumento = await window.PropostaAumentoStore.pendentesPorCotacao(nums);
      }
    } catch (e) { console.warn('[PrecificacaoElevadorStore] pedidos de aumento indisponíveis', e); }
    return [...diretosResultado, ...daCotacao].map((r) => ({ ...r, revisaoValor: (r.numeroCotacao != null && pedidosAumento[String(r.numeroCotacao)]) || null }));
  }

  /* Quantidade por unidade (13/11/2026, decisão do Gelson: "o formulário do vendedor manda"). Caso real: o vendedor enviou 1 equipamento,
     o fornecedor cotou 2 e a precificação nasceu com 2. Compara, UNIDADE A UNIDADE, a quantidade dos modelos com a da Unidade do
     Formulário (mesmo id). Não compara totais: uma cotação PARCIAL (um fornecedor só cota algumas unidades — VPPC-1009-A/1011-A) é legítima.
     Unidade que não está no Formulário (equipamento acrescentado à mão, id 'avulso-…') não entra. Função pura. */
  function divergenciasQuantidade(modelos, unidadesFormulario) {
    const porId = {};
    (unidadesFormulario || []).forEach((u) => { porId[String(u.id)] = u; });
    const out = [];
    (modelos || []).forEach((m) => {
      const u = porId[String(m.unidadeId)];
      if (!u) return;
      const qm = Number(m.quantidade) || 0, qf = Number(u.quantidade) || 1;
      if (qm !== qf) out.push({ unidadeId: m.unidadeId, identificador: m.identificador || u.identificador || '', quantidadePrecificacao: qm, quantidadeFormulario: qf });
    });
    return out;
  }
  function mensagemQuantidadeDivergente(divs) {
    return 'A quantidade de equipamentos não bate com o Formulário do vendedor (o Formulário manda): ' +
      divs.map((d) => `${d.identificador || 'unidade'} — precificação ${d.quantidadePrecificacao}, Formulário ${d.quantidadeFormulario}`).join('; ') +
      '. Peça ao Vendas/Compras para acertar a cotação do fornecedor ou o Formulário antes de continuar.';
  }
  async function conferirQuantidadeComFormulario(c, formularioElevadorId, modelos) {
    const { data, error } = await c.from('formularios_elevador_unidades').select('id, identificador, quantidade').eq('formulario_id', formularioElevadorId);
    if (error) throw error; // falha ao conferir = não segue (Art. 9)
    const divs = divergenciasQuantidade(modelos, data || []);
    if (divs.length) { const err = new Error(mensagemQuantidadeDivergente(divs)); err.quantidadeDivergente = divs; throw err; }
  }

  /* ---------- Monta o snapshot inicial (modelos, quantidade, VMLE) a partir do
     Formulário + resposta do fornecedor — ponto de entrada "herdar o Cotação Nº".
     cotacaoFornecedorId nulo = caminho "direto pra Precificação" (pedido do
     usuário, 19/08): preço já veio combinado por fora (CEO/Financeiro por
     e-mail, telefone etc.), não faz sentido esperar resposta de fornecedor
     que nunca vai chegar. Modelos nascem das próprias unidades do
     Formulário, com valor zerado — o Financeiro digita à mão na tela de
     cálculo de sempre, igual já faz com VMLE/frete quando falta algo. */
  async function montarRascunho(formularioElevadorId, cotacaoFornecedorId) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { data: formulario, error: e1 } = await c.from('formularios_elevador').select('*').eq('id', formularioElevadorId).single();
    if (e1) throw e1;

    let modelos, vmleUsd, freteSeguroCapataziaUsd, containersSeed = [];
    if (!cotacaoFornecedorId) {
      const { data: unidadesForm, error: e3 } = await c.from('formularios_elevador_unidades')
        .select('id, identificador, modelo, quantidade, tipo, tracao, capacidade_kg, paradas').eq('formulario_id', formularioElevadorId).order('indice_ativo');
      if (e3) throw e3;
      modelos = (unidadesForm || []).map((u) => ({
        unidadeId: u.id, identificador: u.identificador,
        modelo: u.modelo || '', quantidade: Number(u.quantidade) || 1,
        valorUnitarioUsd: 0,
        tipo: u.tipo || null,
        tracao: u.tracao || null,
        capacidadeKg: u.capacidade_kg != null ? Number(u.capacidade_kg) : null,
        paradas: u.paradas != null ? Number(u.paradas) : null,
      }));
      vmleUsd = 0;
      freteSeguroCapataziaUsd = 0;
    } else {
      const { data: cotFornecedor, error: e2 } = await c.from('cotacoes_elevador_fornecedor').select('*').eq('id', cotacaoFornecedorId).single();
      if (e2) throw e2;
      var cambioNaCotacao = cotFornecedor.cambio_na_resposta_usd_brl ?? null;

      const unidades = (cotFornecedor.dados_envio && cotFornecedor.dados_envio.unidades) || [];
      const itensResposta = (cotFornecedor.respostas && cotFornecedor.respostas.itens) || [];
      const itemPorUnidade = {}; itensResposta.forEach((it) => { itemPorUnidade[it.unidade_id] = it; });

      modelos = unidades.map((u) => {
        const item = itemPorUnidade[u.unidade_id] || {};
        return {
          unidadeId: u.unidade_id, identificador: u.identificador,
          modelo: item.modelo_fornecedor || u.modelo || '',
          quantidade: Number(u.quantidade) || 1,
          valorUnitarioUsd: window.parseMoeda(item.preco_unitario),
          tipo: u.tipo || null,
          tracao: u.tracao || null,
          capacidadeKg: u.capacidade_kg != null ? Number(u.capacidade_kg) : null,
          paradas: u.paradas != null ? Number(u.paradas) : null,
        };
      });
      vmleUsd = itensResposta.reduce((s, it) => s + window.parseMoeda(it.preco_total), 0);

      /* Frete internacional + outras taxas informados pelo fornecedor (USD) —
         agora campos estruturados na resposta — herdam pra o bucket USD de
         frete/seguro/capatazia da precificação (antes vinham zerados e o
         precificador tinha que digitar à mão, no campo errado). */
      const respostas = cotFornecedor.respostas || {};
      const freteInternacionalUsd = Number(respostas.frete_internacional_usd) || 0;
      const taxasExtrasUsd = Number(respostas.taxas_extras_usd) || 0;
      freteSeguroCapataziaUsd = freteInternacionalUsd + taxasExtrasUsd;

      containersSeed = parseContainerNo(respostas.container_no);
      if (containersSeed.length) {
        const custosContainers = await window.CadastroCustosStore?.listarContainers();
        containersSeed = enriquecerContainersComCusto(containersSeed, custosContainers);
      }
    }

    if (cotacaoFornecedorId) await conferirQuantidadeComFormulario(c, formularioElevadorId, modelos);

    const parametros = await listarParametrosFiscais();
    const moLookup = await buscarMaoDeObraAutomatica(modelos);

    return {
      formulario_elevador_id: formularioElevadorId,
      numero_cotacao: formulario.numero_cotacao ?? null,
      cotacao_fornecedor_id: cotacaoFornecedorId || null,
      cambio_na_cotacao_usd_brl: typeof cambioNaCotacao !== 'undefined' ? cambioNaCotacao : null,
      vmle_usd: vmleUsd,
      frete_seguro_capatazia_usd: freteSeguroCapataziaUsd,
      containers: containersSeed,
      modelos,
      mo_lookup: moLookup,
      percentual_servicos: 0.30,
      parametros_fiscais_snapshot: parametros,
      mark_up_pct: parametros.mark_up_padrao_pct,
      // Card 90d tem markup padrão próprio (Financeiro, 01/10/2026): 40,5% (120d) × 38,1% (90d).
      mark_up_pct_expresso: parametros.mark_up_padrao_expresso_pct ?? null,
      // V2 (custo econômico completo) — motor oficial desde 29/08 (decisão
      // registrada em conversa, sem necessidade de aval formal do
      // Financeiro por enquanto). Nasce em modo markup_sobre_custo: mesma
      // alavanca de sempre (Markup sobre o custo, acima), só que aplicada
      // sobre o custo completo em vez de só a mercadoria — "aplicar 22%
      // precisa ser real". margem_desejada_pct fica preenchida como
      // referência caso o Financeiro troque de modo na tela.
      modo_formacao_preco: 'planilha',
      // Margem mínima/desejada não existe na planilha (Gelson, 13/11/2026): desconto = pedir reprecificação. Fica vazio.
      margem_desejada_pct: null,
      // 10/10/2026 — OBRIGATÓRIO e do Financeiro: nasce em branco (null) e a tela exige digitar de 0% a 5% (0 vale)
      // antes de Calcular. Precificações já existentes mantêm o valor que têm.
      comissao_consultoria_pct: null,
      comissao_vendedor_pct: parametros.comissao_vendedor_pct,
      comissao_indicacao_pct: parametros.comissao_indicacao_pct,
      _formulario: formulario, // usado só em memória p/ montar o DIFAL — não é persistido
    };
  }

  /* Nº do documento (revisão 27/08): a Precificação NÃO tem mais numeração
     própria (RPC gerar_numero_precificacao_elevador, sequência independente
     "VPPZ-000X") — reaproveita o MESMO Nº da Cotação, só trocando o
     prefixo de etapa (VPPC-0950). Um único número acompanha o negócio do
     início ao fim; a sequência antiga fica só como fallback raríssimo
     (formulário sem numero_cotacao, o que não deveria acontecer). */
  async function criar(formularioElevadorId, cotacaoFornecedorId) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const rascunho = await montarRascunho(formularioElevadorId, cotacaoFornecedorId);
    delete rascunho._formulario;

    if (rascunho.numero_cotacao == null) {
      const { data, error } = await c.rpc('gerar_numero_precificacao_elevador');
      if (error) throw error;
      const { data: pz, error: e2 } = await c.from('precificacoes_elevador').insert({ ...rascunho, numero_documento: data }).select().single();
      if (e2) throw e2;
      return pz;
    }

    /* 22/10 — cada revisão do fornecedor (A, B…) ganha sua PRÓPRIA precificação:
       reaproveita a mesma letra já atribuída à cotação do fornecedor
       (cotacoes_elevador_fornecedor.revisao). Sem isso "VPPC-0990" colide
       (numero_documento é UNIQUE) assim que a 990 original já tem precificação
       e o fornecedor responde de novo — achado real: a cotação virou revisão B,
       o Financeiro clicava pra abrir e levava erro, nunca conseguindo reavaliar
       o preço com os novos valores. O retry (próxima letra livre) é só defesa
       de corrida/caso legado — na prática já nasce certo na 1ª tentativa. */
    let revisaoCotacao = null;
    if (cotacaoFornecedorId) {
      const { data: cf } = await c.from('cotacoes_elevador_fornecedor').select('revisao').eq('id', cotacaoFornecedorId).maybeSingle();
      revisaoCotacao = (cf && cf.revisao) || null;
    }
    let letra = revisaoCotacao;
    let ultimoErro = null;
    for (let tentativa = 0; tentativa < 30; tentativa++) {
      const numero_documento = window.MasterIdEngine.etapaId('precificacao', rascunho.numero_cotacao, letra);
      const { data: pz, error } = await c.from('precificacoes_elevador').insert({ ...rascunho, numero_documento }).select().single();
      if (!error) return pz;
      ultimoErro = error;
      if (error.code !== '23505') throw error;   // só repete em duplicidade de numero_documento

      /* 23/10 (achado de review, corrigido antes de reportar) — corrida real:
         2 usuários clicam "Abrir" na mesma linha ao mesmo tempo (ou
         duplo-clique), ambos leem o mesmo revisaoCotacao e tentam o MESMO
         numero_documento; o 1º cria a precificação desta cotação/formulário,
         o 2º colide (23505). Sem esta checagem, o 2º avançava direto pra
         próxima letra livre e criava uma 2ª precificação pra MESMA cotação a
         fornecedor/formulário direto — listarPendentes() indexa por
         cotacao_fornecedor_id/formulario_elevador_id sem ordenação (última
         linha lida vence), então o trabalho feito na 1ª podia sumir da fila
         sem aviso. Sempre reaproveitar a que já existe pra esta MESMA
         entidade antes de tentar outra letra — só avança quando a colisão é
         de outra cotação de verdade (nunca visto em produção). */
      const { data: existente } = cotacaoFornecedorId
        ? await c.from('precificacoes_elevador').select('*').eq('cotacao_fornecedor_id', cotacaoFornecedorId).order('created_at', { ascending: true }).limit(1).maybeSingle()
        : await c.from('precificacoes_elevador').select('*').eq('formulario_elevador_id', formularioElevadorId).is('cotacao_fornecedor_id', null).order('created_at', { ascending: true }).limit(1).maybeSingle();
      if (existente) return existente;

      letra = window.MasterIdEngine.proximaRevisao(letra);
    }
    throw ultimoErro || new Error('Não foi possível gerar um número de precificação livre.');
  }

  async function obter(id) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { data, error } = await c.from('precificacoes_elevador').select('*').eq('id', id).single();
    if (error) throw error;
    return data;
  }

  async function salvar(id, patch) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const { error } = await c.from('precificacoes_elevador').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw error;
  }

  /* Data de referência do modelo CBS/IBS (16/12/2026, decisão do Gelson: vale para toda precificação calculada a partir da vigência,
     sem exigir a data de chegada). Ordem:
     1) já calculada com a data gravada em resultado_v2.dataReferencia → usa EXATAMENTE ela (salvar/aprovar depois não muda o modelo);
     2) calculada antes de a data ser gravada → deriva do flag salvo (resultado_v2.importacao.reformaAtiva): ligado = maior entre a
        chegada e a vigência do snapshot; desligado = a chegada se for anterior à vigência, senão nenhuma (modelo antigo);
     3) nunca calculada → a MAIOR entre a chegada prevista e hoje. Função pura, com `hoje` injetável nos testes. */
  function dataLocalISO(d) {
    const dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return null;
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  }
  function dataReferenciaCalculo(pz, hoje) {
    const dia = (v) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v || '')); return m ? m[1] : null; };
    const chegada = dia(pz && pz.data_chegada_prevista);
    const rv2 = pz && pz.resultado_v2;
    if (rv2 && dia(rv2.dataReferencia)) return dia(rv2.dataReferencia);
    const flag = rv2 && rv2.importacao ? rv2.importacao.reformaAtiva : undefined;
    if (typeof flag === 'boolean') {
      const vig = dia(pz.parametros_fiscais_snapshot && pz.parametros_fiscais_snapshot.reforma_a_partir_de);
      if (flag) return vig && (!chegada || vig > chegada) ? vig : chegada;
      return chegada && vig && chegada < vig ? chegada : null;
    }
    const calculo = dataLocalISO(hoje || new Date());
    return chegada && chegada > calculo ? chegada : calculo;
  }

  /* Recálculo: a vigência do snapshot passa a ser a do parâmetro vigente (um rascunho criado com a vigência antiga, 01/01/2027, não pode
     ficar preso a ela). Alíquotas CBS/IBS e a base do ICMS continuam as do snapshot (editáveis por precificação). Função pura. */
  function refrescarVigenciaReforma(snapshot, parametros) {
    const vig = parametros && parametros.reforma_a_partir_de;
    return vig ? { ...(snapshot || {}), reforma_a_partir_de: vig } : (snapshot || {});
  }

  /* Insumos do motor a partir de uma precificação (função pura — também usada pela
     "Memória de cálculo" da tela, que recalcula o método da planilha ao vivo).
     Card base = 120 dias (container compartilhado). Com 1 equipamento o
     container (+ capatazia) é dividido pelos equipamentos que o dividem
     (padrão 2, editável — regra do Financeiro 01/10/2026, vem da planilha
     FIN (120)); com 2+ o container é pago uma vez só pra cotação inteira,
     então não divide (preço por equipamento já cai por total ÷ quantidade).
     Um container comporta no máximo 2 elevadores (regra física, Financeiro 01/10):
     o equipamento sozinho em 120d viaja com outro, então divide o container por 2
     — fixo, sem campo na tela. */
  function montarBaseInputs(pz) {
    const params = paramsCamelCase(pz.parametros_fiscais_snapshot || {});
    const qtdEquipamentos = (pz.modelos || []).reduce((s, m) => s + (Number(m.quantidade) || 0), 0) || 1;
    const divisor120 = qtdEquipamentos <= 1 ? 2 : 1;
    const baseInputs = {
      containerRateioDivisor: divisor120,
      vmleUsd: pz.vmle_usd, seguroUsd: pz.seguro_usd, freteSeguroCapataziaUsd: pz.frete_seguro_capatazia_usd,
      siscomexRs: pz.siscomex_rs, txCambial: pz.tx_cambial, outrasDespesasImportacaoRs: pz.outras_despesas_importacao_rs,
      despachanteDesembaracoRs: pz.despachante_desembaraco_rs, demurrageRs: pz.demurrage_rs,
      freteInternoRs: pz.frete_interno_rs, armazenagemRs: pz.armazenagem_rs,
      itensInstalacaoMontagem: pz.itens_instalacao_montagem || [],
      containers: pz.containers || [],
      itensDespesasExtras: pz.itens_despesas_extras || [],
      quantidadeEquipamentos: qtdEquipamentos,
      percentualServicos: pz.percentual_servicos, modelos: pz.modelos || [],
      markUpPct: pz.mark_up_pct, comissaoConsultoriaPct: pz.comissao_consultoria_pct,
      comissaoVendedorPct: pz.comissao_vendedor_pct, comissaoIndicacaoPct: pz.comissao_indicacao_pct,
      parametros: params,
      // Modelo CBS/IBS (reforma tributária): vale a MAIOR entre a chegada prevista (NF de entrada) e a data do cálculo — ver dataReferenciaCalculo.
      dataReferencia: dataReferenciaCalculo(pz),
      // Resultado salvo no modelo CBS/IBS ANTES da regra "ICMS sobre o total da nota" (16/12/2026): a Memória reproduz a fórmula daquele cálculo
      // até alguém clicar em Calcular (o cálculo novo chama com resultado_v2 nulo e grava icmsSobreTotalNota: true).
      icmsSobreTotalNota: !(pz.resultado_v2 && pz.resultado_v2.importacao && pz.resultado_v2.importacao.reformaAtiva
        && pz.resultado_v2.precificacao && pz.resultado_v2.precificacao.icmsSobreTotalNota !== true),
    };
    return { baseInputs, params, qtdEquipamentos, divisor120 };
  }

  /* ---------- Calcula (2 passadas por causa do DIFAL — ver nota abaixo) e salva ---------- */
  /* ---------- Alçadas de Calcular e Aprovar (07/11/2026, pendência 4 de 5.2.10) ----------
     Duas ações novas no módulo `precificacao`: `calcular` e `aprovar`. Quem concede é o vpsistema.com/administracao
     (o hub só lê `alcadas_capacidade`); Administrador sempre passa (PropostaStore.temCapacidade).
     REGRA DE TRANSIÇÃO (para ninguém perder o acesso no deploy): enquanto NINGUÉM tiver a ação concedida, a conferência
     fica DESLIGADA (todos que abrem a tela fazem tudo, como antes); assim que alguém recebe a ação, ela passa a valer
     para todos. Falha ao consultar a alçada = recusa (nunca libera por erro, Art. 9). A trava é do front (o banco segue
     aberto até a #571): é organização, não segurança. */
  const ACOES_ALCADA = { calcular: 'Calcular a precificação', aprovar: 'Aprovar a precificação' };
  function avaliarAlcada({ temAlcada, existeConcessao }) {
    if (!existeConcessao) return { pode: true, ativa: false };
    return { pode: !!temAlcada, ativa: true };
  }
  async function conferirAlcada(acao) {
    const rotulo = ACOES_ALCADA[acao] || acao;
    const falha = (motivo) => ({ pode: false, ativa: true, erro: true, motivo });
    try {
      const c = sb(); const PS = window.PropostaStore;
      if (!c || !PS || typeof PS.temCapacidade !== 'function') return falha('Não foi possível conferir a alçada agora. Tente de novo.');
      const { data, error } = await c.from('alcadas_capacidade').select('id').eq('modulo', 'precificacao').eq('capacidade', acao).limit(1);
      if (error) return falha('Não foi possível conferir a alçada agora. Tente de novo.');
      const temAlcada = await PS.temCapacidade('precificacao', acao);
      const r = avaliarAlcada({ temAlcada, existeConcessao: (data || []).length > 0 });
      return r.pode ? r : { ...r, motivo: `Você não tem a alçada "${rotulo}" na Precificação. Peça em vpsistema.com/administracao.` };
    } catch (e) {
      return falha('Não foi possível conferir a alçada agora. Tente de novo.');
    }
  }
  async function exigirAlcada(acao) {
    const r = await conferirAlcada(acao);
    if (!r.pode) { const err = new Error(r.motivo); err.semAlcada = true; throw err; }
    return r;
  }

  async function calcularEsalvar(id) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    await exigirAlcada('calcular');
    const pz = await obter(id);
    const { data: formulario, error: e1 } = await c.from('formularios_elevador').select('*').eq('id', pz.formulario_elevador_id).single();
    if (e1) throw e1;
    // contribuinte_icms e o UF fiscal do cliente ficam em `clientes`, não em formularios_elevador.
    let cliente = null;
    if (formulario.cliente_id) {
      const { data } = await c.from('clientes').select('contribuinte_icms, endereco_estado').eq('id', formulario.cliente_id).maybeSingle();
      cliente = data;
    }

    /* 19/10/2026 — UF sempre normalizada (sem espaço, maiúscula): a cotação 988 tinha "BA " (espaço no fim)
       em local_obra_estado, o DIFAL não achava o estado na tabela e saía "não encontrado" mesmo sendo devido
       (cliente não contribuinte, uso e consumo). */
    const normUf = (v) => (v ? String(v).trim().toUpperCase() : null) || null;
    const ufFaturamento = normUf(cliente ? cliente.endereco_estado : null);
    const ufEntregaNorm = normUf(formulario.local_obra_estado);
    const ufDestino = ufEntregaNorm || ufFaturamento;

    /* 15/10/2026 — ICMS da venda vem da regra por UF de destino (Atualização de Custos › Regras de ICMS),
       não mais do 4% global (alíquota interestadual de importado; SP→SP é 12%). Resolvida ANTES da 1ª
       passada pra o preço usado como base do DIFAL já ter a alíquota certa. Falha ao consultar a regra
       interrompe o cálculo (nunca cai em silêncio no 4%). Sem regra: se o snapshot veio de uma regra
       (hoje desativada ou UF trocada), volta ao % global dos Parâmetros Fiscais; senão mantém o que está
       no snapshot (inclusive ajuste manual). A alíquota e a regra usadas ficam no snapshot (Memória de cálculo). */
    const ufDestinoUp = ufDestino ? String(ufDestino).toUpperCase() : null;
    let regraIcms = null;
    if (ufDestinoUp) {
      if (!window.CadastroCustosStore) throw new Error('Regras de ICMS indisponíveis (CadastroCustosStore não carregou).');
      regraIcms = await window.CadastroCustosStore.buscarRegraIcmsVenda({ ufDestino: ufDestinoUp });
    }
    const snapshotBase = pz.parametros_fiscais_snapshot || {};
    let snapshotIcms;
    if (regraIcms) {
      snapshotIcms = { ...snapshotBase, icms_venda_pct: Number(regraIcms.aliquota_pct), icms_venda_regra: { id: regraIcms.id, uf_origem: regraIcms.uf_origem, uf_destino: regraIcms.uf_destino, ncm: regraIcms.ncm || null, fundamento: regraIcms.fundamento || null } };
    } else {
      const vinhaDeRegra = !!(snapshotBase.icms_venda_regra && snapshotBase.icms_venda_regra.id);
      const icmsFallback = vinhaDeRegra ? (await listarParametrosFiscais()).icms_venda_pct : snapshotBase.icms_venda_pct;
      snapshotIcms = { ...snapshotBase, icms_venda_pct: icmsFallback, icms_venda_regra: { sem_regra: true, uf_destino: ufDestinoUp } };
    }

    // Snapshots antigos não têm os campos da reforma (CBS/IBS 2027): completa com o padrão do sistema, sem sobrescrever o que já existe.
    const camposReforma = ['reforma_a_partir_de', 'cbs_pct', 'ibs_pct', 'cbs_na_base_icms'];
    const pfReforma = await listarParametrosFiscais();
    snapshotIcms = { ...snapshotIcms };
    camposReforma.forEach((k) => { if ((snapshotIcms[k] === undefined || snapshotIcms[k] === null) && pfReforma[k] !== undefined) snapshotIcms[k] = pfReforma[k]; });
    snapshotIcms = refrescarVigenciaReforma(snapshotIcms, pfReforma); // vigência antiga do snapshot é substituída pela vigente
    // resultado_v2 anterior fora: o recálculo decide a data de referência agora (hoje/chegada), não pela data do cálculo antigo.
    const { baseInputs, params, qtdEquipamentos } = montarBaseInputs({ ...pz, resultado_v2: null, parametros_fiscais_snapshot: snapshotIcms });

    // 1ª passada — sem DIFAL, só pra ter um "Valor da Operação" de referência.
    const pass1 = window.PrecificacaoElevadorEngine.calcular({ ...baseInputs, difalCustoRs: 0 });
    /* 10/10/2026 — BUG real (cotação Nº 963): o "Valor da Operação" do DIFAL vinha do preço do V1,
       que dá R$ 0,00 quando o mark-up é "sobre o custo" (90,83% estoura o divisor do V1) — o DIFAL
       saía R$ 0,00 mesmo sendo devido (SP → DF, uso e consumo, base única 20% − 4%). A planilha usa
       preço × (alíquota interna − interestadual) = R$ 1.433.824,40. Agora a base é o preço do MODO
       ESCOLHIDO (V2/planilha). O DIFAL só abate do lucro, nunca forma o preço nesses modos, então
       uma passada já dá o valor exato. V1 fica só de reserva (precificação antiga sem V2). */
    const pass1V2 = window.PrecificacaoElevadorEngine.calcularV2({
      ...baseInputs, difalCustoRs: 0, modoFormacaoPreco: 'planilha',
      margemDesejadaPct: pz.margem_desejada_pct != null ? pz.margem_desejada_pct : 0,
      contingenciaValor: pz.contingencia_valor, outrosCustosNaoRecuperaveisRs: pz.outros_custos_nao_recuperaveis_rs,
    });
    /* 19/10/2026 — REGRA do Financeiro (cotação 988): o DIFAL incide SÓ no preço do EQUIPAMENTO (produto),
       nunca no total nem em equipamento + serviço. A base é o preço de venda × (1 − % de serviços),
       o mesmo `precoVendaProduto` que o motor já separa (30% de serviços ⇒ DIFAL sobre 70% do preço). */
    const pv2 = pass1V2.precificacao, pv1 = pass1.precificacao;
    const valorOperacaoDifal = pv2.precoVendaProposta > 0 ? pv2.precoVendaProduto : pv1.precoVendaProduto;

    // ufFaturamento/ufDestino e a regra de ICMS já foram resolvidos acima, antes da 1ª passada.
    /* 13/11/2026 (Gelson): o ICMS interestadual (4%) tem UMA fonte só — a alíquota da venda já resolvida acima (regra por UF de destino em
       Atualização de Custos › Regras de ICMS, ou o % global dos Parâmetros Fiscais como reserva). O DIFAL usa essa mesma alíquota, em vez
       da coluna aliquota_interestadual_* de difal_estados (que continua cadastrada, mas não manda mais no cálculo da Precificação). */
    const estadoDestinoTabela = await window.DifalEngine.buscarEstado(ufDestino);
    const icmsInterestadualUnico = Number(snapshotIcms.icms_venda_pct);
    const estadoDestino = estadoDestinoTabela && isFinite(icmsInterestadualUnico)
      ? { ...estadoDestinoTabela, aliquota_interestadual_estrangeira: icmsInterestadualUnico, aliquota_interestadual_nacional: icmsInterestadualUnico }
      : estadoDestinoTabela;
    const calcularDifal = (valorOperacao) => window.DifalEngine.calcular({
      ufFaturamento, ufEntrega: ufEntregaNorm,
      finalidadeCompra: formulario.finalidade_compra, contribuinteIcms: cliente ? cliente.contribuinte_icms : null,
      valorOperacao, estadoDestino,
    });
    let difal = calcularDifal(valorOperacaoDifal);
    let difalCustoRs = difal.responsavel_recolhimento === 'emitente_verticalparts' ? difal.valor_difal : 0;

    // 2ª passada — já com o custo do DIFAL (quando é da VerticalParts) refletido no lucro.
    let resultado = window.PrecificacaoElevadorEngine.calcular({ ...baseInputs, difalCustoRs });

    // V2 (custo econômico completo) roda lado a lado, mesmo baseInputs +
    // DIFAL da 2ª passada — nunca substitui o V1 (`resultado`, ainda o
    // motor oficial), só grava pra comparação/auditoria (Fase 4/5).
    // margem_desejada_pct fica null em toda precificação criada antes desta
    // coluna existir (a migration não tem default — só montarRascunho seta
    // pra registro novo); sem este fallback, calcularV2 tratava null como
    // 0% de margem desejada (Number(null)||0) e o preço/margem V2 saía
    // artificialmente baixo, sem o usuário nunca ter escolhido isso.
    const margemDesejadaPct = pz.margem_desejada_pct != null ? pz.margem_desejada_pct : 0;
    const v2Extras = {
      modoFormacaoPreco: 'planilha',
      margemDesejadaPct,
      contingenciaValor: pz.contingencia_valor,
      outrosCustosNaoRecuperaveisRs: pz.outros_custos_nao_recuperaveis_rs,
    };
    let resultadoV2 = window.PrecificacaoElevadorEngine.calcularV2({ ...baseInputs, difalCustoRs, ...v2Extras });

    /* 19/10/2026 — o DIFAL incide EXATAMENTE no preço do equipamento FINAL (cotação 988: R$ 10.684.587,30). Na planilha o DIFAL NÃO entra no
       preço (só abate do lucro, U71), então o preço não depende do DIFAL e este laço fecha na 1ª volta; fica como proteção caso a base mude
       (revisado em 13/11/2026). DIFAL: cliente contribuinte = custo 0 para a VerticalParts (recolhe o próprio cliente); não contribuinte = a
       VerticalParts absorve, abatido do lucro, e só aparece na tela (nada é doado a Proposta/Contrato). */
    let baseDifal = valorOperacaoDifal;
    for (let it = 0; it < 30; it++) {
      const equipFinal = resultadoV2.precificacao.precoVendaProduto;
      if (!(equipFinal > 0) || Math.abs(equipFinal - baseDifal) < 0.005) break;
      baseDifal = equipFinal;
      difal = calcularDifal(baseDifal);
      difalCustoRs = difal.responsavel_recolhimento === 'emitente_verticalparts' ? difal.valor_difal : 0;
      resultadoV2 = window.PrecificacaoElevadorEngine.calcularV2({ ...baseInputs, difalCustoRs, ...v2Extras });
    }
    resultado = window.PrecificacaoElevadorEngine.calcular({ ...baseInputs, difalCustoRs });

    /* 06/11/2026 — coluna "Alterar valor" (Gelson): diferenças em R$ por equipamento digitadas pelo Financeiro.
       Total = preço base (no mark-up digitado) + soma das diferenças. O MARK-UP EFETIVO que fecha nesse total vem da
       conta inversa do motor (alavancaParaPreco) e o V2 roda de novo com ele, então impostos, comissões e DIFAL
       recalculam sobre o novo total. Os modelos ficam no rateio do preço BASE: a Proposta soma a diferença de cada
       equipamento por cima (os outros equipamentos não mudam). O mark-up digitado NÃO é sobrescrito. */
    const AJ = window.PrecificacaoAjustes;
    const ajustes = AJ ? AJ.normalizar(pz.ajustes_valor) : {};
    if (AJ && Object.keys(ajustes).length) {
      const E = window.PrecificacaoElevadorEngine;
      const precoBase = resultadoV2.precificacao.precoVendaProposta;
      const modelosBase = E.ratearPorModelo(baseInputs.modelos, precoBase);
      const alvo = AJ.totalComAjustes(precoBase, ajustes);
      const al = E.alavancaParaPreco(resultadoV2, alvo);
      if (!al || !al.valido) throw new Error('Os ajustes de valor levam o preço a um ponto que o cálculo não alcança (abaixo do custo + impostos). Revise a coluna "Alterar valor".');
      const rodar = (mk) => {
        let r = E.calcularV2({ ...baseInputs, difalCustoRs, ...v2Extras, markUpPct: mk });
        let bd = valorOperacaoDifal;
        for (let it = 0; it < 30; it++) {
          const eq = r.precificacao.precoVendaProduto;
          if (!(eq > 0) || Math.abs(eq - bd) < 0.005) break;
          bd = eq;
          difal = calcularDifal(bd);
          difalCustoRs = difal.responsavel_recolhimento === 'emitente_verticalparts' ? difal.valor_difal : 0;
          r = E.calcularV2({ ...baseInputs, difalCustoRs, ...v2Extras, markUpPct: mk });
        }
        return r;
      };
      resultadoV2 = rodar(al.valor);
      resultado = E.calcular({ ...baseInputs, difalCustoRs });
      resultadoV2.modelos = modelosBase;
      resultadoV2.ajustes = { porEquipamento: ajustes, total: AJ.soma(ajustes), precoBase, markUpBase: Number(pz.mark_up_pct) || 0, markUpEfetivo: al.valor };
    }

    /* Duas modalidades de entrega (issue "Precificação real"): 90 dias
       (container exclusivo, frete mais caro) × 120 dias (container
       compartilhado, o frete_seguro_capatazia_usd de sempre). Só o frete
       muda — reaproveita o mesmo custoEconomicoCompleto/markup/comissões
       via calcularV2, só trocando freteSeguroCapataziaUsd. DIFAL não é
       recalculado pro cenário expresso (a diferença de preço não muda o
       UF/regra de DIFAL, só o valor-base — aproximação aceitável pra uma
       cotação comparativa, não uma aprovação final). Sem frete expresso
       preenchido, resultado_v2_expresso fica vazio — não força a
       modalidade pra quem não precisa dela. */
    // 01/10/2026 — o card de 90 dias (container exclusivo) só existe com 1 equipamento
    // e paga o container + capatazia inteiros (rateio 1). O antigo frete expresso digitado
    // (frete_seguro_capatazia_usd_expresso) foi removido do banco em 01/10/2026.
    // 10/10/2026 — o cenário de 90 dias (container exclusivo) saiu por decisão do Financeiro: só existe o de 120 dias.
    // resultado_v2_expresso fica vazio; sem ele a Proposta também não oferece a modalidade de 90 dias.
    const resultadoV2Expresso = {};

    /* 10/10/2026 — o método da planilha do Financeiro é o ÚNICO método de formação de preço; precificação antiga
       (markup sobre o custo / margem sobre a venda) é convertida ao calcular de novo. */
    resultadoV2 = { ...resultadoV2, dataReferencia: baseInputs.dataReferencia }; // data usada: a Memória e a Proposta não trocam de modelo depois
    await salvar(id, { resultado, resultado_v2: resultadoV2, resultado_v2_expresso: resultadoV2Expresso, difal, parametros_fiscais_snapshot: snapshotIcms, modo_formacao_preco: 'planilha', status: 'calculado' });
    /* 06/11/2026 — pedido de aumento de valor da Proposta: se o preço mudou, avisa quem pediu (best-effort, não espera). */
    try { if (window.PropostaAumentoStore) window.PropostaAumentoStore.aoSalvarPrecificacao(formulario.numero_cotacao); } catch (_) { /* aviso nunca impede o cálculo */ }
    return { resultado, resultadoV2, resultadoV2Expresso, difal };
  }

  /* ---------- Aprovação (issue #4) ----------
     "Calcular" só grava o resultado — nada travava preço abaixo da margem
     mínima nem campo obrigatório vazio, e a Proposta puxava a última
     precificação encontrada (calculada ou não) sem revisão nenhuma. Aprovar
     congela o snapshot que a Proposta vai usar (ver proposta-heranca.js,
     que agora prioriza status 'aprovado'). */
  function camposObrigatoriosFaltando(pz) {
    const faltando = [];
    if (!(Number(pz.vmle_usd) > 0)) faltando.push('VMLE (USD)');
    if (!(Number(pz.tx_cambial) > 0)) faltando.push('Câmbio (R$/US$)');
    if (!(pz.modelos || []).length) faltando.push('Unidades/modelos');
    /* 23/08 (Gelson): o custoTotalMercadorias calculado aqui vira o "teto de
       custo" que o CEO aprova mais adiante (ver aval-financeiro-store.js) —
       se a lista de custos de instalação/montagem estiver vazia, o teto
       fica artificialmente baixo (ART, Andaime/Munck, Frete etc. nunca
       entraram na conta), e o alerta de estouro vira ruído. Por isso passa
       a ser obrigatório listar pelo menos 1 item aqui antes de aprovar. */
    if (!(pz.itens_instalacao_montagem || []).length) faltando.push('Custos de instalação/montagem (ART, andaime/munck, frete, instalador…)');
    /* 23/08 (Gelson): comissão de vendedor é regra clara (padrão 2%, ver
       parametros_fiscais_elevador), mas nada impedia zerar sem querer —
       e ela agora conta pro teto de custo do CEO (ver
       aval-financeiro-store.js), então precisa estar preenchida. */
    if (!(Number(pz.comissao_vendedor_pct) > 0)) faltando.push('Comissão do vendedor (%)');
    // Comissão de consultoria: o Financeiro precisa ter digitado um valor de 0% a 5% (0 vale; vazio não).
    const cons = pz.comissao_consultoria_pct;
    if (cons === null || cons === undefined || cons === '' || Number(cons) < 0 || Number(cons) > 0.05 + 1e-9) faltando.push('Comissão de consultoria (%) — de 0% a 5%');
    return faltando;
  }

  /* DIFAL pendente (07/11/2026, spec de 15/10/2026 e pendência 3 de 5.2.10): o cadastro do cliente não diz se ele é
     Contribuinte de ICMS, então o DIFAL não pôde ser calculado (mensagem do DifalEngine "Informe se o cliente é
     Contribuinte de ICMS…"). Enquanto estiver assim, NÃO se aprova a precificação (e, como a Proposta nasce ao aprovar,
     nem se gera a Proposta). Outros avisos do DIFAL (UF ausente, UF sem linha na tabela, revenda com cliente não
     contribuinte) continuam só avisos. Função pura, usada pelo aprovar() e pela tela. */
  const MOTIVO_DIFAL_PENDENTE = 'DIFAL pendente: o cadastro do cliente não informa se ele é Contribuinte de ICMS. Devolva ao Vendas para completar o cadastro e clique em Calcular antes de aprovar.';
  function difalPendente(difal) {
    if (!difal || typeof difal !== 'object') return false;
    if (difal.contribuinte_icms === true || difal.contribuinte_icms === false) return false;
    return /^Informe se o cliente/.test(difal.mensagem || '');
  }

  async function aprovar(id) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    await exigirAlcada('aprovar');
    const pz = await obter(id);
    if (!pz.resultado) throw new Error('Calcule a precificação antes de aprovar.');
    const faltando = camposObrigatoriosFaltando(pz);
    if (faltando.length) throw new Error(`Campos obrigatórios sem valor: ${faltando.join(', ')}.`);
    if (difalPendente(pz.difal)) {
      const err = new Error(MOTIVO_DIFAL_PENDENTE);
      err.difalPendente = true; // bloqueio absoluto: "aprovar mesmo assim" (margem) não vale aqui
      throw err;
    }
    /* 13/11/2026 (Gelson): a "margem mínima" saiu da precificação (não consta da planilha). Preço não se aprova nem se trava por ela;
       desconto na Proposta volta para a Precificação e recalcula tudo. */
    await conferirQuantidadeComFormulario(c, pz.formulario_elevador_id, pz.modelos);
    const now = new Date().toISOString();
    // status usa o enum já existente na tabela ('rascunho'|'calculado'|'finalizado') — 'finalizado' é o estado de aprovado.
    const { error } = await c.from('precificacoes_elevador').update({
      status: 'finalizado', aprovado_em: now, aprovado_por: (window.__VP_USER || {}).email || null, updated_at: now,
    }).eq('id', id);
    if (error) throw error;
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Formulário de Elevadores', acao: 'Aprovou a precificação',
      alvo: pz.numero_documento || id, alvo_id: id,
      detalhe: { margemFinal: (pz.resultado_v2 && pz.resultado_v2.precificacao) ? Number(pz.resultado_v2.precificacao.margemEfetivaPct) : null },
    });

    /* Proposta nasce sozinha ao aprovar (pedido do usuário, 27/08) — puxa
       Lead/Cliente + o preço já calculado na Precificação (resultado.
       precoVendaPorEquipamento, via PropostaHeranca.montarPrefill, que já
       fazia isso pro fluxo manual). Nasce EDITÁVEL, pronta pra o vendedor
       revisar/ajustar e disparar manualmente — a trava (won_editable/
       destravada_em) só entra quando a PROPOSTA em si for aprovada, igual
       já funciona hoje. Idempotente: não duplica se já existe proposta
       pra esse Nº de Cotação (ex.: alguém já criou manualmente antes).
       Falha aqui não desfaz a aprovação da Precificação — só avisa. */
    try {
      await criarPropostaAutomatica({ ...pz, numero_cotacao: pz.numero_cotacao });
    } catch (e) {
      console.warn('[PrecificacaoElevadorStore] Falha ao criar proposta automática ao aprovar:', e);
      /* Art. 9 (erro nunca é silencioso): a Precificação fica aprovada, mas quem aprovou fica sabendo que a Proposta não acompanhou. */
      try { window.toast?.(`Precificação aprovada, mas a Proposta não foi criada/atualizada: ${(e && e.message) || e}. Abra a Proposta e confira o valor.`, 'warning'); } catch (_) {}
    }
  }

  async function criarPropostaAutomatica(pz) {
    const c = sb();
    if (!c || pz.numero_cotacao == null || !window.PropostaHeranca || !window.PropostaStore || !window.MasterIdEngine) return;

    /* 23/10 — mesma letra de revisão que criar() já usa pra dar Nº próprio à
       Precificação (cotacoes_elevador_fornecedor.revisao) agora também vira
       o sufixo da Proposta (VPPR-0990-B) — pedido do usuário: depois de
       instalado, a Proposta tem que dizer qual revisão de preço venceu.
       Sem letra (cotação original, ou direto-pra-precificação sem
       cotacao_fornecedor_id) o Nº sai igual a sempre: VPPR-0990. */
    let letra = null;
    if (pz.cotacao_fornecedor_id) {
      const { data: cf } = await c.from('cotacoes_elevador_fornecedor').select('revisao').eq('id', pz.cotacao_fornecedor_id).maybeSingle();
      letra = (cf && cf.revisao) || null;
    }

    /* "Já tem proposta" agora é escopado POR REVISÃO, não só pelo Nº da
       cotação — senão a revisão B nunca criaria a Proposta dela, barrada
       pela Proposta já existente da revisão original/anterior. */
    const { data: existentes } = await c.from('propostas').select('id, numero_documento')
      .eq('numero_cotacao', pz.numero_cotacao).eq('proposal_type', 'elevador');
    const daRevisao = (existentes || []).find((p) => (window.MasterIdEngine.parseRevisao(p.numero_documento) || null) === letra);
    if (daRevisao) {
      /* 26/11/2026 (VPPR-1052-E): a Precificação desta revisão foi recalculada e aprovada de novo depois que a Proposta
         nasceu. Antes saía daqui sem fazer nada e a Proposta ficava com o preço da 1ª aprovação. Agora aplica a regra
         "reprecificou, a proposta herda" (rascunho recebe o preço novo; proposta que o cliente já viu só fica marcada). */
      if (window.PropostaAumentoStore && window.PropostaAumentoStore.sincronizarPreco) {
        await window.PropostaAumentoStore.sincronizarPreco(pz.numero_cotacao, daRevisao.id);
      }
      return;
    }

    /* precificacaoId: pz.id — pina NESTA precificação (achado real do Codex,
       23/10): sem isso, prefillPorNumeroCotacao() prefere qualquer
       precificação 'finalizado' da família, e se a original já estava
       finalizada quando esta (revisão B) acabou de ser aprovada, o prefill
       podia devolver os preços da original mesmo a Proposta nascendo
       rotulada "-B". */
    const r = await window.PropostaHeranca.prefillPorNumeroCotacao(pz.numero_cotacao, { precificacaoId: pz.id });
    if (!r.encontrado) return;
    const numero = window.MasterIdEngine.etapaId('proposta', pz.numero_cotacao, letra);
    /* deepMergeProposta (não deepMergeHeranca): proposta nova (editId: null),
       sem digitação de vendedor pra proteger. deepMergeHeranca tratava o
       placeholder do makeDefaultProposta() como conteúdo real e descartava a
       herança quando havia mais de 1 equipamento (achado na cotação 950). */
    const dadosCompletos = window.deepMergeProposta(window.makeDefaultProposta(), { ...r.prefill, numero });
    /* 26/11/2026: o valor vem em texto pt-BR ("351019,05"); Number() dava NaN e a proposta nascia com valor_total 0.
       totalOficial é a mesma soma do editor (lista de equipamentos ou valorUnit × quantidade). */
    const valorTotal = window.PropostaOpcoes && window.PropostaOpcoes.totalOficial
      ? Math.round(window.PropostaOpcoes.totalOficial(dadosCompletos, 'elevador') * 100) / 100 : 0;
    const salvo = await window.PropostaStore.salvar({ data: dadosCompletos, eq: 'elevador', editId: null, valorTotal });
    if (salvo && salvo.erro) throw new Error(salvo.erro);
  }

  /* ---------- Ressincroniza modelos/vmle a partir da resposta do fornecedor ----------
     Cobre o caso comum: a precificação nasceu ANTES do fornecedor responder
     (ou a resposta veio em formato de texto tipo "$18,990" — bug corrigido
     27/08, ver window.parseMoeda), então valorUnitarioUsd ficou zerado e
     nunca foi atualizado sozinho depois. Só reescreve valorUnitarioUsd (por
     unidade, casando por unidadeId) e vmle_usd — preserva tudo mais que o
     Financeiro já tenha digitado (câmbio, frete, percentuais). Sem
     cotacao_fornecedor_id (fluxo "direto pra Precificação") não há o que
     ressincronizar — lança erro claro em vez de silenciar. */
  /* 15/09 — achado real (auditoria do tour.md): esta função sobrescrevia
     modelo/valorUnitarioUsd/vmle_usd incondicionalmente, mesmo quando o
     Financeiro já tinha corrigido esses valores manualmente na tela — sem
     diff, sem aviso, sem chance de cancelar. Agora sempre calcula o diff
     contra os valores atuais; com dryRun:true (default) só retorna o que
     mudaria, sem gravar — o chamador decide se avisa o usuário antes de
     confirmar a gravação de verdade (dryRun:false). */
  async function ressincronizarDoFornecedor(precificacaoId, { dryRun = true } = {}) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const pz = await obter(precificacaoId);
    if (!pz.cotacao_fornecedor_id) throw new Error('Esta precificação não veio de uma Cotação a Fornecedor — nada para ressincronizar.');
    const { data: cotFornecedor, error } = await c.from('cotacoes_elevador_fornecedor').select('*').eq('id', pz.cotacao_fornecedor_id).single();
    if (error) throw error;
    const itensResposta = (cotFornecedor.respostas && cotFornecedor.respostas.itens) || [];
    if (!itensResposta.length) throw new Error('O fornecedor ainda não respondeu esta cotação.');
    const itemPorUnidade = {}; itensResposta.forEach((it) => { itemPorUnidade[it.unidade_id] = it; });

    const diffs = [];
    const modelos = (pz.modelos || []).map((m) => {
      const item = itemPorUnidade[m.unidadeId];
      if (!item) return m;
      const modeloNovo = item.modelo_fornecedor || m.modelo;
      const valorNovo = window.parseMoeda(item.preco_unitario);
      if (modeloNovo !== m.modelo || valorNovo !== m.valorUnitarioUsd) {
        diffs.push({ unidadeId: m.unidadeId, de: { modelo: m.modelo, valorUnitarioUsd: m.valorUnitarioUsd }, para: { modelo: modeloNovo, valorUnitarioUsd: valorNovo } });
      }
      return { ...m, modelo: modeloNovo, valorUnitarioUsd: valorNovo };
    });
    const vmleUsd = itensResposta.reduce((s, it) => s + window.parseMoeda(it.preco_total), 0);
    if (vmleUsd !== (Number(pz.vmle_usd) || 0)) {
      diffs.push({ unidadeId: null, de: { vmle_usd: pz.vmle_usd }, para: { vmle_usd: vmleUsd } });
    }
    // Câmbio congelado: só preenche se ainda não tinha (precificação nasceu
    // antes dessa coluna existir, ou antes do fornecedor ter câmbio salvo) —
    // depois de setado uma vez, nunca reescreve (é congelado por definição).
    const patch = { modelos, vmle_usd: vmleUsd };
    if (pz.cambio_na_cotacao_usd_brl == null && cotFornecedor.cambio_na_resposta_usd_brl != null) {
      patch.cambio_na_cotacao_usd_brl = cotFornecedor.cambio_na_resposta_usd_brl;
    }
    if (dryRun) return { modelos, vmle_usd: vmleUsd, diffs };
    await salvar(precificacaoId, patch);
    return { modelos, vmle_usd: vmleUsd, diffs };
  }

  /* 16/10/2026 — Dados fiscais do cliente incompletos (Contribuinte de ICMS não informado): quem preenche é o
     Vendas (Formulário/Cadastro de Clientes), nunca o Financeiro. O Financeiro devolve a Precificação ao vendedor
     dono da cotação: aviso individual na Central de Notificações (link direto p/ o cadastro do cliente) + log. */
  async function devolverParaVendas(id, motivo) {
    const c = sb(); if (!c) throw new Error('Supabase não carregado');
    const pz = await obter(id);
    const { data: f, error: errForm } = await c.from('formularios_elevador')
      .select('id, numero_cotacao, created_by, vendedor, cliente_id').eq('id', pz.formulario_elevador_id).maybeSingle();
    if (errForm) throw errForm;
    const quem = ((window.__VP_USER || {}).email || '').toLowerCase();
    const destinatario = f && f.created_by ? String(f.created_by).toLowerCase() : null;
    const cot = (f && f.numero_cotacao) || pz.numero_cotacao;
    const texto = (motivo || '').trim() || 'Contribuinte de ICMS não informado no cadastro do cliente.';
    const rota = f && f.cliente_id ? '/cadastros/cadastro-clientes/' + encodeURIComponent(f.cliente_id) : '/comercial/formulario-elevador';
    // Sem dono gravado (cotação antiga): não publica aviso global (todos veriam dados do cliente) — o Financeiro avisa o Vendas manualmente.
    if (!destinatario) {
      if (window.VPLog) window.VPLog.registrar({ modulo: 'Formulário de Elevadores', acao: 'Devolveu a precificação ao Vendas (sem vendedor identificado)', alvo: pz.numero_documento || id, alvo_id: id, detalhe: { texto, por: quem } });
      return { para: null };
    }
    const { error } = await c.from('alertas').insert({
      id: `prec-devolvida-${id}-${Date.now()}`, level: 'warning', module: 'Comercial', resolved: false,
      title: `Cotação Nº ${cot} — Precificação devolvida ao Vendas`,
      sub: `${texto} Complete o cadastro do cliente (Cadastros → Clientes) e avise o Financeiro para recalcular.`,
      destinatario_email: destinatario, rota,
    });
    if (error) throw error;
    if (window.VPLog) window.VPLog.registrar({
      modulo: 'Formulário de Elevadores', acao: 'Devolveu a precificação ao Vendas',
      alvo: pz.numero_documento || id, alvo_id: id, detalhe: { texto, para: destinatario, por: quem },
    });
    return { para: destinatario };
  }

  window.PrecificacaoElevadorStore = {
    devolverParaVendas,
    listarParametrosFiscais, salvarParametrosFiscais,
    listarPendentes, criar, obter, salvar, calcularEsalvar,
    camposObrigatoriosFaltando, divergenciasQuantidade, aprovar, criarPropostaAutomatica, ressincronizarDoFornecedor,
    parseContainerNo, buscarContainerCustoPorIso, enriquecerContainersComCusto, divergenciasContainerComCadastro,
    isoDoTipoCustos, aplicarIdTagNaLinha, linhaTemValorDiferenteDoIdTag, difalPendente, MOTIVO_DIFAL_PENDENTE, avaliarAlcada, conferirAlcada, exigirAlcada,
    classificarMaoDeObraUnidade, buscarMaoDeObraAutomatica, atualizarMaoDeObra, renumerarPorParadas, montarBaseInputs, dataReferenciaCalculo, refrescarVigenciaReforma,
    acrescentarEquipamento, removerEquipamento, restaurarEquipamentoMO,
  };
}());
