/* O que o Copiloto alcança nas telas do Jurídico (regra pura; a leitura da tela fica em vp-copiloto.jsx).
   Lista de PERMITIDOS: escolhas do formulário e navegação dentro dele. O que não está aqui ele não clica
   (enviar, assinar, gerar, salvar, excluir, anular, rescindir, dar aval… continuam sendo da pessoa). */
(function (root) {
  const TELAS = /^\/juridico\/(contrato-venda-equipamentos|contrato-instalador|aval-juridico|juridico)(\/|$)/;
  /* controles de escolha: só mudam o formulário aberto */
  const ESCOLHAS = ['cv-eq-card', 'cv-check-row', 'cv-toggle', 'ci-radio-card', 'ci-seg', 'ci-check-row'];
  const NAVEGACAO = [/^Avançar( →)?$/, /^(← )?Voltar$/, /^\+ Adicionar (parcela|destinatário)$/, /^\+ (Parcela|Equipamento)$/,
    /^✎ Cláusulas$/, /^Novo contrato$/, /^Importar contrato assinado$/, /^↻ Calcular automaticamente/, /^Puxar dados$/];
  /* trocam de aba: com o formulário aberto perderiam o que não foi salvo */
  const TROCA_DE_ABA = [/^▦ Painel$/, /^\+ Novo contrato$/];

  const ehTelaJuridica = (caminho) => TELAS.test(String(caminho || ''));

  const ehEscolha = (classes) => String(classes || '').split(/\s+/).some((c) => ESCOLHAS.includes(c));

  /* devolve o rótulo que vai para o Copiloto, ou null se ele não pode clicar */
  function rotuloDoControle({ texto, classes, formularioAberto }) {
    const t = String(texto || '').replace(/\s+/g, ' ').trim();
    const cls = String(classes || '').split(/\s+/).filter(Boolean);
    if (cls.includes('ci-stepbar-item')) return t ? `Ir para o passo "${t}" (marque true)` : null;
    if (cls.some((c) => ESCOLHAS.includes(c))) {
      if (!t) return null;
      const marcada = cls.some((c) => c === 'on' || /--on$/.test(c));
      return `Opção "${t}" (${marcada ? 'marcada' : 'desmarcada'}; marque true para clicar)`;
    }
    const nav = NAVEGACAO.some((r) => r.test(t)) || (!formularioAberto && TROCA_DE_ABA.some((r) => r.test(t)));
    return nav ? `Botão "${t}" (marque true para clicar)` : null;
  }

  /* contrato inteiro na análise de erros: o texto de um contrato passa de 12 mil caracteres */
  const limiteDoDocumento = (caminho) => (ehTelaJuridica(caminho) ? 40000 : 12000);

  const api = { ehEscolha, ehTelaJuridica, rotuloDoControle, limiteDoDocumento };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VpcJuridico = api;
})(typeof window !== 'undefined' ? window : globalThis);
