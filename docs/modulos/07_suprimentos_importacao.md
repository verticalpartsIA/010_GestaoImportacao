# 7 Suprimentos & Importação — documento do módulo (REAL, fonte da verdade — 31/10/2026)

> **Status: REAL (documento oficial do módulo 7), aprovado pelo Gelson em 31/10/2026**, no molde de `01_geral.md` a `06_contratos_juridico.md`. Histórico de entrega (PR, hash, `?v=`) não se repete aqui: o Git guarda.
>
> **Por que este módulo pede cuidado:** é onde a empresa **compra do exterior** (P.I., RFQ, embarque, desembaraço) e **repõe o estoque de revenda importada** (Importação Varejo e Cotações de Varejo). Mexe com dinheiro em moeda estrangeira, com o Omie (requisição de compra) e com prazos de ~180 dias. Várias telas gravam em tabelas abertas à chave pública (PC-6).
>
> **Fonte da verdade:** o código e o banco, conferidos em 31/10/2026 (`origin/main` `fe50b5b`). **Conferido** = lido no código ou consultado no banco (só SELECT) nesta data; **Herdado** = veio do `CLAUDE.md`, de uma spec ou do documento de outro módulo e **não** foi reconferido; **Não verificado** = não consegui conferir (e o texto diz). Sem selo vale como Não verificado.
>
> **Revisão de 31/12/2026 (auditoria de documentação):** o que mudou no código desde 31/10/2026 foi conferido **no repositório** (código, migrations e testes). O banco de produção e as telas no navegador **não** foram conferidos nesta revisão; as contagens de linhas continuam sendo as de 31/10/2026.
>
> **Escopo do módulo:** as **doze** telas do grupo "Suprimentos & Importação" do menu (`NAV_GROUPS` em `shell.jsx`, subtítulo "Siscomex & Compras"): sob o subtítulo **Gestão Importação** — Compras: pendentes e a caminho (no lugar do Painel), P.I., RFQ, IMS, Embarques, **Embarques Aéreo (7.12, versão 1, na `main` desde 04/12/2026)**, Rastreio Marítimo, Análise de Preços, Catálogo Siscomex — e, fora do subtítulo, **Importação Varejo**, **Cotações de Varejo** e **Pedidos**. O Detalhe de Embarque (`importacao-detail`) e o Mapa de navios (`importacao-rastreamento`) não têm item de menu: pertencem ao 7.6. **Não são deste módulo:** o Almoxarifado e as "compras internas" (`pedidos-varejo-store.js`, tabela `pedidos_compra_varejo`, módulo 12); o Kanban "Solicitações NCM" (`ncm-kanban`, `ncm-detail`, rotas `/engenharia/…`, módulo 8); o Inbox e o envio de e-mail (módulo 1, área blindada); a Tratativa com o fornecedor de equipamento (4.3); a Precificação (5.2).
>
> **Onde moram arquivos do módulo que não têm nome óbvio (Conferido):** o Rastreio Marítimo, o Detalhe de Embarque e o Mapa de navios estão **dentro de `logistica.jsx`** (`ImportacaoPage`, `ImportacaoDetail`, `ImportacaoRastreamento`); a Análise de Preços mora em `gestao-importacao-painel.jsx` (o nome é herança do Painel antigo); o Catálogo Siscomex e o Kanban NCM dividem `ncm-catalogo.jsx`; a lista de lotes de varejo da RFQ vive em `rfq-varejo.jsx`, e o mapa comparativo em `cotacoes-varejo.jsx`.

## Como esta numeração funciona
- A regra de numeração (móvel, como cláusula de contrato) e os 11 temas de cada tela moram **uma vez só**, em `docs/modulos/01_geral.md`. Aqui vale a mesma: módulo = **7**; telas filhas = **7.1 a 7.12**, na ordem do menu (**exceção registrada em 03/12/2026:** a 7.12 Embarques Aéreo aparece no menu logo depois da 7.5, mas foi numerada no fim para não renumerar 7.6–7.11 e as referências de outros documentos; a decisão de mover é do Gelson); o conteúdo comum fica na **Parte comum** (PC-), sem número de tela.
- **Tudo o que é janela, aba, gaveta ou assistente de uma tela pertence a ela.** Na 7.2 estão as quatro abas do formulário e a janela de vínculo com o embarque; na 7.5 as sete abas do formulário e o bloco de cotações de frete; na 7.6 o Detalhe do embarque e o Mapa de navios; na 7.10 o mapa comparativo e a aprovação.
- Mudou algo? Escreva no tema certo da tela e **reescreva o Índice e o Glossário** na mesma sessão.

## Índice
7. **Suprimentos & Importação**
   7.1 Compras: pendentes e a caminho · 7.2 P.I. · 7.3 RFQ · 7.4 IMS · 7.5 Embarques · 7.6 Rastreio Marítimo (Detalhe e Mapa de navios) · 7.7 Análise de Preços · 7.8 Catálogo Siscomex · 7.9 Importação Varejo · 7.10 Cotações de Varejo · 7.11 Pedidos · 7.12 Embarques Aéreo
   &nbsp;&nbsp;&nbsp;Cada tela tem os temas: x.1 O que é · x.2 Rota e arquivos · x.3 Perfil e acesso · x.4 O que a tela mostra · x.5 Botões e controles · x.6 Comportamento · x.7 Dados (lê/grava) · x.8 Regras e armadilhas · x.9 Testes · x.10 Pendências e decisões · x.11 Histórico
   Parte comum de Suprimentos & Importação (sem número de tela)
   &nbsp;&nbsp;&nbsp;PC-1 Mapa de ligações · PC-2 Do pedido de cotação ao embarque (o fluxo de ponta a ponta) · PC-3 O Nº da cotação: equipamento × varejo · PC-4 Estoque, sugestão de compra e Dia D · PC-5 Moeda, câmbio e totais · PC-6 Identidade, alçadas e segurança · PC-7 Gatilhos e rotinas · PC-8 Tabelas · PC-9 Navegação, cache e testes · PC-10 Menu "?" e tutoriais · PC-11 Documentos soltos e destino do que foi concatenado · PC-12 Benefícios trocados com os outros módulos
8. Engenharia & Produto → `08_engenharia_produto.md` (REAL)

## Glossário (módulo Suprimentos & Importação)
Termos gerais (alçada, soft-delete, alerta, Nº da cotação, evento de fluxo) estão em `01_geral.md`; **Aval de Pagamento**, **Aval Jurídico** e **Aval Engenharia** em `05_financeiro_precos.md` e `06_contratos_juridico.md`. Não se repetem aqui.
- **P.I. (Proforma Invoice):** a fatura proforma do fornecedor estrangeiro; é o documento de compra. Tabela `pi_importacao`. **Rascunho automático:** P.I. criada pelo sistema com número provisório `RASCUNHO-…` quando uma compra é liberada ou um lote de varejo é aprovado; a pessoa informa o número real depois.
- **RFQ (Request for Quotation):** cotação comparativa com fornecedores. Há **dois mundos** sob o mesmo item de menu: a RFQ antiga (`rfq_importacao`, vazia hoje) e os **lotes de varejo** (`COTV-xxxx`, `iv_cotacao_*`).
- **IMS:** solicitação de recursos operacionais por projeto (transporte, munck, empilhadeira, andaime, mão de obra). Tabela `ims_importacao`.
- **Embarque:** o carregamento físico (navio, contêineres, BL). Duas tabelas: `embarques_importacao` (a **fonte da verdade**, formulário de sete abas) e `embarques` (o **espelho** que o Rastreio Marítimo lê).
- **Embarque aéreo / Regime (Formal × Courier) / AWB (7.12):** carga que viaja de avião. **Formal** = nacionalização como a marítima. **Courier** = importação **simplificada** por transportadora expressa (DHL, FedEx…), para compras de **até USD 3.000**: a transportadora entrega direto na Vertical, sem DUIMP nem desembaraço, e cobra os tributos já calculados. **AWB (Air Waybill)** = identificador do embarque aéreo e código de rastreio, como o BL no marítimo. Termos **respondidos pelo time de Compras em 03/12/2026**; regra fiscal **Não verificada** com o despachante.
- **ETD / ETA / rolagem:** data de saída / de chegada previstas; "rolagem" é o armador empurrar o ETD.
- **Presença de carga:** a chegada **real** da carga ao porto; fecha a etapa "Chegou ao Brasil" da Evolução dos Equipamentos.
- **DUIMP / DI / canal:** declaração de importação e a cor da parametrização aduaneira (Verde, Amarelo, Vermelho, Cinza).
- **Catálogo Siscomex / operador estrangeiro:** produtos (NCM) e fabricantes/exportadores cadastrados no Portal Único para uso na DUIMP.
- **Importação Varejo:** a tela de reposição de estoque de **revenda importada** (produtos com origem fiscal "1 — Estrangeira, importação direta" no Omie).
- **Curva A/B/C/D:** classificação por volume faturado desde 01/01/2024; **D = sem venda no período**.
- **Posição (do estoque):** disponível + pendente + comprado + a caminho; é o que a regra de compra compara com o mínimo.
- **Prazo e previsão da compra (7.1):** prazo = 1º pagamento + 120 dias (marítimo) ou 30 (aéreo), sugestão; previsão = data provável da **nota** de importação, com a origem ao lado (rastreio, digitada ou estimada).
- **Dia D:** data-limite para decidir o pedido (hoje + cobertura em dias − prazo total).
- **Lote de cotação (COTV):** conjunto de produtos que o comprador pede para cotar; **convite** = o fornecedor chamado; **resposta** = o que ele devolveu pelo portal; **rodada** = cada negociação.
- **Cesta / solicitação de compra:** a **cesta** é o envio de produtos marcados na Importação Varejo para um lote (novo ou aberto); a **solicitação** (`SOL-`) é o pedido do vendedor ao comprador, tratado em 7.11.
- **Produto manual:** produto incluído na Importação Varejo por **Buscar no Omie** (`importacao_varejo_produtos.manual`); o sync diário não o desativa.
- **Pergunta por item:** pergunta do comprador a um fornecedor sobre um item do lote (`iv_cotacao_perguntas`), com prazo e selo 💬 no mapa.
- **Mapa comparativo:** produto × fornecedor, onde o comprador digita a quantidade a comprar de cada um. (19/11/2026, pedido do Gelson; **Não verificado** no navegador, só compilação do JSX) Cabeçalho preto com borda amarela como o portal do fornecedor; nome do fornecedor quebra linha (colunas de 200 px, `table-layout: fixed`); a descrição do produto aparece acima da obs. VerticalParts; clicar no título de Código, Descrição, Qtd. pedida, Comprar ou de um fornecedor ordena ▲ → ▼ → ordem original (por fornecedor = menor preço para a quantidade de referência; sem preço vai ao fim). Ordenação só em memória.

---

## 7.1 Compras: pendentes e a caminho

> **Nova em 02/01/2027 (pedido do Gelson), no lugar do Painel.** A rota e a alçada continuam `gi-painel`. **Estado: migration aplicada em 02/01/2027 com o "Confirmo" do Gelson; a tela entra em produção com o merge, que tem "Confirmo" próprio** (Art. 14). Os prazos marcados como **sugestão** ainda não foram aprovados (7.1.10).

### 7.1.1 O que é
**Specify.** Uma tela só, de leitura, com **uma linha por compra** de importação. Responde a três perguntas: o que falta comprar, o que já foi comprado e está no prazo, e quando chega.
- **FR01** Mostrar o que falta comprar: solicitação sem lote, lote de cotação em andamento, lote aprovado sem P.I. e P.I. em rascunho.
- **FR02** Mostrar o que foi comprado e ainda não chegou, com onde está, prazo, previsão e a origem da previsão.
- **FR03** Mostrar o que parece ter chegado com outro código, para a pessoa conferir.
- **FR04** Dar a situação de cada compra contra o prazo, com a mais urgente primeiro.
- **FR05** Abrir os itens na própria linha e levar à tela onde se age (P.I., lote, solicitações, embarques).
- **FR06** Nunca mostrar falha de leitura como zero.

**Fora do escopo desta versão:** gravar qualquer coisa (inclusive confirmar recebimento), preço, nome de fornecedor, compras nacionais (VPRequisições, pedidos de compra do Omie), aviso automático e histórico do prazo.

### 7.1.2 Rota e arquivos
- Rota `gi-painel`; URL `/gestao-importacao/gi-painel?ver=<bloco>&q=<busca>`. Item **"Compras em aberto"** (ícone navio), primeiro do subtítulo Gestão Importação (o nome não começa por "Pendentes" para não se confundir com a aba Pendentes da Central de Decisões). A rota não mudou de nome para não quebrar link salvo nem alçada já concedida. **Conferido** (código, 02/01/2027).
- Arquivos: `src/acompanhamento-compras.jsx` (`window.ComprasAcompanhamentoPage`), `src/acompanhamento-compras-calc.js` (regra pura, `window.AcompanhamentoComprasCalc`), `src/acompanhamento-compras-store.js` (leitura), `styles/acompanhamento-compras.css`. O Painel antigo (`GIPainelPage`) saiu de `gestao-importacao-painel.jsx`, que ficou só com a Análise de Preços (7.7).
- Banco: `supabase/migrations/20270102120000_compras_acompanhamento.sql`.

### 7.1.3 Perfil e acesso
- O item de menu aparece para todos, como antes. Quem decide é o banco: `compras_acompanhamento()` só responde a **usuário ativo** com **"Ver"** em `gi-painel`, `pi-importacao` ou `importacao` (Administrador sempre). Sem isso a tela diz "Você ainda não tem acesso a esta tela". **Muda em relação ao Painel antigo**, que abria para qualquer um. **Conferido** (SQL); negação na tela provada com resposta simulada.
- Preço e fornecedor **não saem do banco**: a função devolve só um número (`forn`) para saber se a nota e a P.I. são do mesmo fornecedor, e só o **número** do embarque, porque o nome digitado costuma trazer fornecedor e cliente.

### 7.1.4 O que a tela mostra
Cabeçalho "IMPORTAÇÃO · GESTÃO IMPORTAÇÃO" / **Compras: pendentes e a caminho**. Quatro cartões (Falta comprar; Comprado, a receber; Atrasadas ou em risco; Chegou, conferir) e os blocos:
- **Falta comprar** — Compra · Próximo passo · Parada desde · Prazo · Situação.
- **Comprado, a receber** — Compra · Onde está · Prazo (com a data do pagamento) · Previsão de chegada (com a origem) · Situação.
- **Chegou, conferir** — Compra · Onde está · Nota do mesmo fornecedor · Por que conferir · Situação.
- **Recebidas** (só pelo filtro) — Compra · Chegada · Levou · Prazo · Embarque ("Ainda aberto" quando a nota entrou e o embarque não foi encerrado).
- Rodapé: produtos para repor (conta da Importação Varejo, 7.9, com link), P.I. abertas, lotes em andamento, IMS pendentes, embarques ativos, registros de teste fora da conta e a hora da última leitura das notas.

### 7.1.5 Botões e controles
Cartões e botões de filtro (Tudo em aberto, Atrasadas ou em risco, Falta comprar, A receber, Conferir, Recebidas); busca por P.I., lote, embarque, código ou item; **Baixar planilha** (CSV com as três listas abertas; célula iniciada por `=`, `+`, `-` ou `@` vira texto); a linha abre os itens, com **Abrir a P.I.** / **Abrir o lote** / **Abrir as solicitações** e **Ver os embarques**.

### 7.1.6 Comportamento
Uma chamada ao banco ao abrir; a contagem de produtos para repor carrega depois, sem segurar a tela. Falha mostra o erro e **Tentar de novo**. Sem Realtime. Filtro e busca ficam na URL. No celular cada linha vira um cartão.

### 7.1.7 Dados
**Lê** (por `compras_acompanhamento()`, `SECURITY DEFINER`, sem gravação): `pi_importacao`, `iv_cotacao_lotes`/`_itens`/`_convites`/`_decisoes`, `iv_solicitacoes`/`_itens`, `embarques_importacao`, `embarques` (ETA do rastreio), `embarques_aereos`/`_pi`, `importacao_varejo_nf_import`, `ims_importacao`, `calendario_feriados`. **Não grava nada.** Não usa `importacao_varejo_comprado`: a previsão dela é só a criação + 90 dias e nenhuma linha foi marcada como recebida. **Conferido no banco, 02/01/2027.**

### 7.1.8 Regras e armadilhas
**De um bloco para outro.** P.I. com número `RASCUNHO…`, ou sem abertura, pagamento e embarque, **falta comprar**. Com número real e uma dessas datas, está **comprada**. Está **recebida** quando todos os itens com código entraram em nota de importação, ou o embarque foi concluído/entregue.

**Prazos** (`PRAZOS` no `-calc.js`, um lugar só):

| Trecho | Prazo | Estado |
|---|---|---|
| Solicitação → entrar num lote | 2 dias úteis | **Sugestão** |
| Lote em rascunho → enviado | 3 dias úteis | **Sugestão** |
| Cotação enviada → aprovada | 10 dias úteis | **Sugestão** |
| Compra aprovada → P.I. confirmada | 7 dias úteis | Já era regra (`NEGOCIACAO_COMPRA`) |
| 1º pagamento → nota, marítimo | 120 dias corridos | **Sugestão**: 24 de 29 P.I.s cumpriram |
| 1º pagamento → nota, aéreo | 30 dias corridos | **Sugestão**: poucos casos, de 15 a 34 dias |

Dia útil segue `calendario_feriados`. Sem 1º pagamento, conta da abertura e a linha avisa. `EMBARQUE_CHEGADA` (90 dias, motor de gatilhos) **não foi alterado**: mede outro trecho, até a chegada ao Brasil.

**Previsão da nota**, pela melhor data que existir: chegada real ou ETA do rastreio + 9 dias (erro médio de 2,7 dias em 9 embarques); ETA digitado + 9; prontidão + 85; 1º pagamento + 98 (erro médio de cerca de 15 dias). Aéreo sem ETA fica "Sem data". **Conferido no banco, 02/01/2027; amostra pequena.**

**Situação:** passou do prazo = atrasada; previsão depois do prazo = deve atrasar; folga de até 7 dias = no limite. Previsão vencida sem nota vale como hoje.

**Armadilhas:**
- **Nota × P.I.:** a nota mais antiga atende a P.I. mais antiga, por código e quantidade, e só se for possível (nunca antes da chegada do navio menos 5 dias; sem data de chegada, só depois de 60 dias no marítimo). Sem isso, nota de uma compra dava baixa em outra. Esta conta é mais estrita que a da view `importacao_varejo_a_caminho` (7.9), que **não foi alterada**: as duas podem divergir. **Achado.**
- **Código com TAB ou espaço** na P.I. nunca casava com a nota; aqui a comparação ignora espaços.
- **Kit** entra na nota separado em componentes: cai em "Chegou, conferir".
- **A etapa digitada do embarque não prova chegada:** há embarque com nota e ainda aberto. Por isso a tela se apoia na nota.
- **ETA guardado em embarque encerrado** pode ser de outra viagem do navio; é ignorado.
- **Teste** = título do lote, fornecedor da P.I. ou fornecedor escolhido que começa por "Teste".

### 7.1.9 Testes
`src/acompanhamento-compras-calc.test.js` (17 testes da regra) e `e2e/acompanhamento-compras.spec.js` (4 cenários com banco simulado: listas, filtro na URL, sem acesso × falha, celular). **O e2e não foi rodado aqui** (roda no CI). O SELECT da função rodou no banco de produção, só leitura, em 02/01/2027, e a tela foi montada com esse resultado fora do navegador: 8 pendentes, 12 a receber, 4 a conferir e 31 recebidas. **A função em si, com a trava de acesso, ainda não foi executada** (só existe depois da migration).
- *Dado* um lote em rascunho há 14 dias, *quando* abro a tela, *então* ele aparece em "Falta comprar" como atrasado, com "Enviar aos fornecedores".
- *Dado* uma P.I. paga e um navio com ETA do rastreio, *quando* abro a tela, *então* a previsão é o ETA + 9 dias e diz "pelo rastreio".
- *Dado* que o banco recusou ou falhou, *quando* abro a tela, *então* vejo o motivo, nunca zeros.

### 7.1.10 Pendências e decisões
**Decidido (Gelson, 02/01/2027):** a tela entra **no lugar do Painel**.

**À espera do Gelson** (o código já usa a sugestão; mudar é trocar um valor):
1. Prazos da tabela acima.
2. O que conta como comprado. Sugestão: 1º pagamento (ou abertura, com aviso).
3. Fornecedor na tela. Sugestão: fora no começo.
4. Compras nacionais. Sugestão: numa etapa seguinte.
5. Quem confirma a chegada quando a nota não casa.

**Plan / Tasks:** T001 função de leitura (migration, **falta aplicar**) · T002 regra pura e testes (feito) · T003 tela, menu, estilo (feito) · T004 e2e no CI · T005 conferir em produção com sessão real · depois: confirmar recebimento, avisos, compras nacionais.

**Analyze:** RLS de nenhuma tabela muda; a leitura das tabelas de embarque segue como descrito em PC-6. A regra de reposição não foi copiada: a contagem chama a da 7.9 (Art. 44). O valor em moeda das P.I. abertas, que o Painel antigo somava, **deixou de aparecer** (decisão de não mostrar preço).

### 7.1.11 Histórico
O **Painel** (quatro contadores não clicáveis e "Embarques por etapa") nasceu em agosto/2026 (**Herdado**) e foi substituído nesta entrega; falha de leitura virava zero em silêncio, o que esta tela corrige.

---

## 7.2 P.I.

### 7.2.1 O que é
A tela das **Proforma Invoices**: lista todas, cria e edita (formulário de quatro abas), calcula total, taxas, % paga e transferências entre P.I., registra a produção e **vincula a P.I. a um embarque, marítimo ou aéreo** (o vínculo é feito só aqui). Também recebe as **P.I. em rascunho** criadas automaticamente. **Conferido** em `pi.jsx` e `pi-store.js`, 31/10/2026.

**Fora do escopo:** o pagamento real (Financeiro/Omie); a decisão de comprar (Central de Decisões e gate de avais, 5.3 e 6.2); o embarque em si (7.5 e 7.12).

### 7.2.2 Rota e arquivos
- Rota `pi-importacao`; URL `/gestao-importacao/pi-importacao[/novo | /<id> | /<id>/vincular]`: **Nova**, **Editar** e a **janela de vínculo** refletem a URL (F5 e link direto funcionam). **Conferido.**
- Arquivos: `src/pi.jsx` (`window.PIPage`, 859 linhas), `src/pi-store.js` (`window.PIStore`, 346 linhas).

### 7.2.3 Perfil e acesso
- Sem `restrict`, fora de `RESTRICTED`, **sem `temCapacidade`** na tela: quem vê o menu cria, edita e pede a exclusão. Alçada `pi-importacao` no catálogo. A migration `20261120100000_r3_pi_importacao_rls.sql` (no repositório) fecha a tabela à chave pública e passa a exigir Administrador ou `pi-importacao.excluir` para apagar; se ela está aplicada em produção: **Não verificado** (em 31/10/2026 a tabela estava aberta, PC-6).

### 7.2.4 O que a tela mostra
Cabeçalho "IMPORTAÇÃO · GESTÃO IMPORTAÇÃO" / **Proforma Invoices (P.I.)** / "Gerencie todas as P.I. e vincule-as aos embarques." Barra "Buscar por nº PI, nº/Master ID da cotação, fornecedor ou embarque…" e filtro de status ("Todos os status", Em andamento, Concluída, Aguardando documentos, Cancelada).

**Tabela** (colunas ordenáveis; cabeçalho fixo): Nº P.I. (com o selo **"Rascunho automático"**), Nº Cotação (Master ID, ou "—"), Fornecedor, Abertura, **Status** (semáforo: verde Concluída, amarelo Em andamento, vermelho Aguardando documentos, cinza Cancelada), Produção, Valor total, Itens, % paga, **Marítimo**, **Aéreo Formal**, **Aéreo Courier** (o nome do embarque na coluna da modalidade) e três ícones por linha. A busca acha também o nome do embarque aéreo. **Conferido 31/12/2026 (código)**.

**Formulário (Nova/Editar) — 4 abas:**
- **Identificação:** Número da P.I.*, "Nº Cotação — só para equipamento (vazio = varejo/estoque)", Data de abertura*, Status, Data de prontidão do pedido, Moeda (USD, EUR, BRL, CNY, GBP), "Vincular ao embarque" (**um select só**, com os grupos Marítimo, Aéreo — Formal e Aéreo — Courier); bloco Fornecedor (lista do cadastro), Incoterms (EXW, FCA, FAS, FOB, CFR, CIF, CPT, CIP, DAP, DPU, DDP), Data da solicitação de pagamento, Nº da requisição, Nºs de série, Categorias. Um aviso mostra se a cotação digitada existe (com o Master ID) ou não.
- **Produtos:** "Itens da P.I." (Descrição do produto*, Código, Quantidade*, Unidade, NCM, Valor unitário*, "Total do item", "Adicionar item", "Valor total da P.I."); o **Código** puxa descrição, unidade e NCM do cadastro (mensagens "✓ Campos vazios preenchidos pelo cadastro" / "Código não encontrado — preencha à mão"); bloco **Taxas adicionais** ("Adicionar Taxas": Tipo de taxa* — %, R$ ou US$ —, "Qual taxa?*", valor; editar e remover por linha).
- **Pagamento:** **1º Pagamento** e **2º Pagamento** (Data, Valor, Cotação USD (R$)), **Pagamentos adicionais** ("Além do 1º e 2º pagamento"), **Transferência de pagamento entre P.I.s** (Sentido: "Recebida (outra P.I. pagou esta)" ou "Enviada (paguei aqui algo de outra P.I.)"; Nº da outra P.I.; Valor; Data do pagamento original; Observação) e o resumo "Total dos itens / Taxas / Total da P.I. / Total pago / Transferências".
- **Produção:** Status da produção, Data de início, Previsão de conclusão, Data de conclusão, "Cargo Ready (mercadoria pronta)", "Observações da produção", "Anexos (fotos, relatórios, certificados)" (envio ao Storage).
- Rodapé: "Observações gerais", **Cancelar** e salvar.

### 7.2.5 Botões e controles
**Nova P.I.** (abre o formulário na URL `/novo`); por linha: **Editar** (ícone lápis), **Vincular embarque** (ícone elo, abre a janela "Vincular P.I. {nº} a Embarque" com o mesmo select em grupos, "Nenhum (desvincular)" e **Cancelar**; P.I. que conste nos dois mostra "⚠" e, ao salvar, fica só o escolhido) e **Excluir** (ícone lixeira, `confirm`: "Excluir a P.I. …? Esta ação não pode ser desfeita."). No formulário: abas, "Adicionar item", "Adicionar Taxas", "Adicionar pagamento", "Adicionar transferência", "+ Adicionar anexos", **Cancelar**, salvar. Passar o mouse no semáforo mostra uma **instrução** montada com os dados reais (o que falta em cada status).

### 7.2.6 Comportamento
- **Nº da cotação é conferido** ao digitar: existe? mostra o Master ID e o cliente; na criação, **herda os produtos** da Precificação (modelos, quantidade, valor unitário em USD). Na **edição** os itens nunca são sobrescritos.
- **Gate de compra:** em P.I. **nova** com Nº de cotação, o salvar roda `DecisoesStore.verificarGateCompra` (avais e, se a margem pede, o CEO); bloqueado, mostra o motivo. A prévia roda parada ~0,5 s depois da digitação e **não cria decisão** (só o salvar cria).
- **Aviso de NCM (Soft Gate, `08_engenharia_produto.md` PC-13):** banner amarelo no formulário quando algum item tem NCM **pendente** ou com **revisão solicitada**; itens sem NCM ou sem Ficha Técnica aparecem à parte; falha na consulta diz "Não foi possível conferir". **Nunca impede salvar.** **Conferido 31/12/2026 (código)** (`ncm-warning-banner.jsx`).
- **Vínculo com embarque:** `PIStore.definirEmbarque` recusa as duas modalidades ao mesmo tempo; a exclusividade é garantida **só pelo app** (sem trava no banco). A P.I. vinculada a embarque aéreo não pode ser apagada (chave estrangeira `ON DELETE RESTRICT`, 7.12.7).
- **Nº da cotação trava depois de gravado**; P.I. salva sem Nº pode recebê-lo na edição (e o Nº segue para o embarque vinculado).
- **Rascunho automático:** ao abrir a tela, `sincronizarRascunhosAutomaticos` cria P.I. para compra já liberada (etapa `COMPRA_LIBERADA` pendente) e ainda sem P.I.; avisa "N P.I. automática(s) criada(s)…". Confirmar o número real tira o selo.
- **Total gravado** = itens + taxas aplicáveis. Taxa em moeda **diferente** da P.I. fica visível mas **não** soma (sem câmbio confiável). A **% paga** = pagamentos próprios + transferências recebidas − enviadas (`PIStore.calcValorQuitado`; lista e formulário usam a mesma função).

### 7.2.7 Dados
- **Lê/grava:** `pi_importacao` (colunas jsonb `itens`, `taxas`, `pagamentos_adicionais`, `transferencias_pagamento`, `producao`, `numeros_serie`, `categorias`); lê `embarques_importacao` e `embarques_aereos` (lista do seletor), grava `embarques_aereos_pi` (vínculo aéreo), lê `importacao_varejo_produtos`, `pcp_produtos` e `fichas_tecnicas` (cadastro do item), `gatilhos` (compra liberada), `precificacoes_elevador`/`PropostaHeranca` (herança). Anexos: bucket `engenharia`.
- **Eventos** (`EventosFluxo`): criação com Nº de cotação (`PI_CRIADA`, **Herdado** o nome), confirmação do rascunho e ganho do Nº. **Log:** `VPLog` só no rascunho automático e no rascunho de lote ("Criou P.I. …"); salvar/excluir pelo formulário **não** loga (**achado**).
- **Doa para:** Embarques (`numero_cotacao`, pagamentos agregados), Importação Varejo (fornecedor/preço e "a caminho", PC-4), Dashboard/Prazos (eventos).

### 7.2.8 Regras e armadilhas
- **`remover` é `DELETE` físico** e **não confere quantas linhas foram apagadas**: se a política do banco barrar (migration R3, 7.2.3), o delete volta sem erro e a tela segue como se tivesse apagado. Isso vale também para `removerRascunhoDeLote` (ajuste de pedido aprovado, 7.10.8). Exclusão não é "soft" (Art. 27, Meta). **Achado, sem correção.** **Conferido 31/12/2026 (código)**.
- `listarTodas` sem `.range()` (31 linhas hoje). **Achado.**
- O `console.log` da página ainda diz "PI PAGE LOADED - v13" (texto velho, inofensivo).
- Códigos de item com espaço no fim (`"VPER-675 "`) existem nos dados reais; o cruzamento com o catálogo usa `trim()` (**Herdado** de 01/10).
- A P.I. **sem Nº de cotação é legítima** (varejo/estoque); só equipamento entra pela cotação (PC-3).
- `sync-pi-omie-pagamentos` (leitura de pagamentos no Omie) **está ACTIVE (v7) no banco e tem pasta no repositório**, mas o `CLAUDE.md` diz que foi **apagada em 01/10/2026**. Divergência, **sem correção**: qual vale? (Art. 12.) **Conferido** (`list_edge_functions` e `ls supabase/functions`).

### 7.2.9 Testes
Nenhum teste de unidade do formulário da P.I. (`pi-store.js` não tem `*.test.js` próprio; a escolha marítimo × aéreo é testada em `embarques-aereo-calc.test.js`); a rota entra no teste de fumaça (não rodei o e2e). **Cenários de aceitação (sem teste automatizado):** (1) *Dado* itens US$ 2×100 e taxa de 5%, *quando* salvo, *então* o total é US$ 210,00 (**Herdado**, testado ao vivo em 29/09). (2) *Dado* uma transferência "Enviada" de US$ 10.630,75, *então* a % paga da P.I. de origem sobe e a da destino também (**Herdado**).

### 7.2.10 Pendências e decisões
- Hard delete e ausência de alçada (7.2.8, PC-6). Sem log no salvar/excluir. *(R3 PR-A — Conferido no código em 21/11/2026; RLS testado apenas no esquema mínimo do branch `teste-r3`; migration `20261120100000_r3_pi_importacao_rls.sql` ainda não aplicada: 1ª tabela do PR-A; fecha `anon`, revoga privilégios extras de `authenticated` e corrige `vp_int_del` para exigir Administrador ou `pi-importacao.excluir`.)* **31/12/2026:** o código está na `main`; a aplicação desta migration em produção **não foi conferida** (as irmãs dos avais constam como aplicadas em `01_geral.md`).
- **Ideia em aberto (Herdada):** coluna na lista que consulta o Contas a Pagar do Omie pelo nº da P.I. e mostra se foi paga.
- Transferência entre P.I. é **lançada à mão nas duas pontas** (sem espelho automático).

- **Vínculo P.I. ↔ embarque feito só aqui, marítimo e aéreo (10/12/2026, pedido do Gelson; Conferido no código, não testado com clique real):** a tabela tem três colunas — **Marítimo**, **Aéreo Formal** e **Aéreo Courier** (o vínculo aéreo mora em `embarques_aereos_pi`; o marítimo, em `pi_importacao.embarque_id`). A janela "Vincular a embarque" e o campo "Vincular ao embarque" do formulário são **um select só com grupos** (Marítimo / Aéreo — Formal / Aéreo — Courier): a P.I. é de **uma modalidade só**, então escolher um desfaz o outro (`PIStore.definirEmbarque`, `EmbarquesAereoStore.definirEmbarqueDaPI`). A exclusividade é garantida **só pelo app** (sem trigger no banco); P.I. legada que conste nos dois mostra "⚠" e a janela avisa. Vínculos já existentes não foram migrados: só passaram a aparecer aqui.

### 7.2.11 Histórico
Taxas ("Adicionar Taxas", 29/09) e transferências entre P.I. (30/09) nasceram de casos reais (fatura da ELESpares; SCVP260522). A P.I. em rascunho a partir de lote de varejo vem de 25/10/2026 (7.10). **Herdado.**

---

## 7.3 RFQ

### 7.3.1 O que é
O item do menu "RFQ" reúne **dois mundos**: (a) a **RFQ antiga** — cotação comparativa com fornecedores, itens e preços, com "vencedor" (tabela `rfq_importacao`, **0 linhas**); (b) a **lista dos lotes de varejo** (`COTV-xxxx`, vindos de 7.10) e o **lote aberto**, com abas de **tratativas por fornecedor**, **comparar e escolher vencedor** e **P.I. deste lote**. **Conferido** em `rfq.jsx`, `rfq-varejo.jsx`, `rfq-store.js`, `rfq-varejo-store.js`.

**Atualização de 29/11/2026 (T01, decisão do Gelson; código local, **Não verificado** no navegador — só compilação e renderização no servidor):** a **RFQ antiga saiu da tela**. `RFQPage` mostra só a lista dos lotes COTV e o lote aberto: sumiram o botão "Nova RFQ", o formulário, a lista e o filtro de status da RFQ antiga. Nada foi apagado: a tabela `rfq_importacao` (**0 linhas**, conferido no banco em 29/11/2026), `rfq-store.js`, `RFQForm` e `RFQStore` continuam, e voltar é trocar `RFQ_ANTIGA_NA_TELA` para `true` em `rfq.jsx`.

**Fora do escopo:** o portal público do fornecedor (7.10); o Inbox (módulo 1); a Tratativa do RFQ de **equipamento** (4.3).

### 7.3.2 Rota e arquivos
- Rota `rfq-importacao`; URL `/gestao-importacao/rfq-importacao[/<lote>[/<aba>]]`, onde `<aba>` é `comparar`, `pi` ou o **id de um fornecedor** (tratativa). O link antigo `/logistica/cotacoes-varejo/<lote>` redireciona para `…/rfq-importacao/<lote>/comparar`. **Conferido.**
- Arquivos: `src/rfq.jsx` (`window.RFQPage`), `src/rfq-store.js`, `src/rfq-varejo.jsx` (`RFQVarejoLinha`, `RFQVarejoDetalhe`, `RFQVarejoPIs`), `src/rfq-varejo-store.js`.

### 7.3.3 Perfil e acesso
Sem `restrict`, sem `temCapacidade`. Alçada `rfq-importacao` no catálogo. **Conferido.**

### 7.3.4 O que a tela mostra
**Lista:** cabeçalho "Importação · Gestão Importação" / **RFQ** / "Lotes de cotação pedidos na Importação Varejo: abra um lote para ver as tratativas com cada fornecedor, comparar preços e escolher o vencedor."; busca "Buscar lote por número…"; acima dos cartões, "N cotação(ões) de varejo — tratativas com os exportadores (vêm de Cotações de Varejo)". Sem filtro de status. Vazio: "Nenhum lote de cotação encontrado. Na Importação Varejo, marque os produtos e clique em \"Pedir cotação\"." **Conferido 31/12/2026 (código)** (`rfq.jsx`, `RFQ_ANTIGA_NA_TELA = false`).
**Formulário da RFQ antiga (fora da tela desde 29/11/2026; o código continua):** Nº RFQ, "Nº Cotação — só se for de equipamento (vazio = varejo/estoque)", Data*, Validade, Status; **Fornecedores participantes** (nome do cadastro e moeda); **Itens** (nome, Código/ref., Qtd*, Unidade, Observação); **Comparativo de preços** (preço unitário por item e fornecedor, caixa "Vencedor único para todos os itens", "Totais por fornecedor", "Vencedor global"); Observações.
**Lote aberto (eyebrow "Importação · Gestão Importação · RFQ · Varejo"):** botões **← Lotes**, **Pedir cotação ao fornecedor**, **Aprovar vencedor e pedir P.I.**, **Cancelar lote**; abas **Fornecedores e tratativas**, **Comparar e escolher vencedor** (o mapa de 7.10) e **P.I. deste lote**. Na tratativa: tabela das respostas (Código, Descrição, Qtd. pedida, Prazo (dias), MOQ, Obs. do fornecedor), a conversa (e-mails do Inbox e mensagens), **Anexar arquivo**, **Abrir no Inbox**, **Abrir tratativas**; na aba P.I.: **Abrir P.I.**.

### 7.3.5 Botões e controles
Na lista, só a busca e a abertura do lote. **Nova RFQ**, **Editar** e **Excluir** pertencem à RFQ antiga e não aparecem. Os botões do lote estão acima; os cartões de fornecedor têm os botões descritos em 7.10.5. Na aba **P.I. deste lote** há também **Reenviar pedido de Proforma (EN)** (7.10.6).

### 7.3.6 Comportamento
A lista de lotes é lida de `CotacoesVarejoStore.listarLotes` e recarrega ao entrar/sair de um lote. A tratativa e o lote aberto releem a cada 60 s, **sem consultar com a aba do navegador escondida** (e releem ao voltar). O código da RFQ antiga (numeração `RFQStore.gerarNumero`, evento `RFQ_FRETE_ENVIADO` ao ganhar o Nº) continua no arquivo, mas não é alcançável pela tela.

### 7.3.7 Dados
`rfq_importacao` (antiga); `iv_cotacao_lotes/_itens/_convites/_respostas/_tratativas` (varejo); `emails_projeto` (leitura, para a conversa); `tratativas`. Detalhes em 7.10 e PC-8.

### 7.3.8 Regras e armadilhas
- **A RFQ antiga está vazia (0 linhas) e fora da tela**; Compras: pendentes e a caminho (7.1) e Análise de Preços (7.7) leem os lotes de cotação. O trabalho é o lote de varejo. **Conferido 31/12/2026 (código)**.
- `remover` da RFQ antiga é `DELETE` físico; policies abertas ao público. **Achado.**
- Fornecedor removido ou substituído do lote continua visível em modo leitura (histórico não morre) — **Herdado**, ver 7.10.8.

### 7.3.9 Testes
Sem teste da RFQ antiga. Regras puras do lote em `cotacoes-varejo-calc.test.js` (7.10.9). Não rodei o e2e.

### 7.3.10 Pendências e decisões
- **Feito em 29/11/2026 (decisão do Gelson):** a RFQ antiga saiu da tela (ver 7.3.1). A Análise de Preços (7.7) passou a ler os lotes de cotação em 29/11/2026.
- Resposta de fornecedor **por e-mail** ainda não preenche o mapa; só o portal (**Herdado**).

### 7.3.11 Histórico
O lote de varejo passou a morar aqui em 25/10/2026 (spec `docs/superpowers/specs/2026-10-25-rfq-importacao-vencedor-pi/`, PC-11).

---

## 7.4 IMS

### 7.4.1 O que é
Controle de **recursos operacionais e transportes por projeto**: cada solicitação lista recursos (Transporte, Munck, Empilhadeira, Andaime, Mão de obra, Outros Equipamentos), fornecedores cotados, aprovação e execução (check-in/out, avaliação). **Conferido** em `ims.jsx` e `ims-store.js`. Tabela `ims_importacao`: **1 linha**.

**Fora do escopo:** contratação de instalador (módulo 11); o pagamento do serviço.

### 7.4.2 Rota e arquivos
Rota `ims-importacao`; URL `/gestao-importacao/ims-importacao` (sem aba nem item na URL). Arquivos `src/ims.jsx` (`window.IMSPage`), `src/ims-store.js`. **Conferido.**

### 7.4.3 Perfil e acesso
Sem `restrict`, sem `temCapacidade`; alçada `ims-importacao` no catálogo. Tabela aberta ao público (PC-6). **Conferido.**

### 7.4.4 O que a tela mostra
Cabeçalho **IMS** / "Controle de recursos operacionais e transportes por projeto."; busca "Buscar por nº, projeto ou solicitante…", filtros "Todos os status" (Solicitado, Em análise, Aprovado, Agendado, Em execução, Finalizado, Atrasado, Cancelado) e "Todos os tipos"; cartão por solicitação com selos "✓ Aprovado" e "Arquivado" e "Observações finais".
**Formulário:** Nº embarque (opcional); "Nº Cotação — só se for de equipamento (vazio = varejo/estoque)"; Status; Solicitante*; Projeto*; Responsável interno; Data início*; Data fim*; Local da execução; Cidade; Observações operacionais; **Recursos operacionais** ("Adicionar recurso": Tipo de recurso* e **Especificações** que mudam por tipo — Munck: peso da carga, altura de içamento, raio de operação; Empilhadeira: capacidade, altura de elevação, tipo de piso; Andaime: altura total, tipo, "Necessita ART?"; Transporte: tipo de carga, peso aproximado, "Necessita escolta?"); **Fornecedores cotados** ("Adicionar fornecedor": Nome, Status — Cotado, Aprovado, Em execução, Finalizado —, Valor (R$), Observações) e "Valor total previsto"; "Nº pedido de compra"; **Aprovação** (Aprovador, Data da aprovação, "Aprovado?", Observação); execução (Check-in, Check-out, "Serviço concluído?", "Avaliação do serviço (1 a 5)", "Observações finais").

### 7.4.5 Botões e controles
**Nova solicitação**; por cartão **Editar** e **Excluir**; no formulário **Adicionar recurso**, **Adicionar fornecedor**, **Cancelar** e salvar.

### 7.4.6 Comportamento
"Atrasado" é **calculado** (`IMSStore.estaAtrasado`: `data_fim` passou e o serviço não foi concluído), não gravado. Ao gravar uma IMS com Nº de cotação (criação ou ganho do Nº na edição) emite `IMS_CONTRATADO`.

### 7.4.7 Dados
Lê/grava `ims_importacao`. Alimenta o cartão "IMS pendentes" (7.1) e o evento `IMS_CONTRATADO` (Prazos & Pendências).

### 7.4.8 Regras e armadilhas
`remover` é `DELETE` físico; sem log. Sem alçada. IMS sem Nº de cotação é legítima (importação de varejo). **Achados.**

### 7.4.9 Testes
Nenhum teste da IMS. Não rodei o e2e.

### 7.4.10 Pendências e decisões
O fluxo "contratação de recurso" pode se sobrepor ao Contrato do Instalador/Pagamentos (módulo 11): **Não verificado**, fica para o 11.

### 7.4.11 Histórico
Uma das quatro telas trazidas da solução de importação da equipe (agosto/2026, **Herdado**). 1 solicitação em produção.

---

## 7.5 Embarques

### 7.5.1 O que é
O cadastro e o acompanhamento de cada **embarque de importação**, em um formulário de **sete abas**: Identificação, Pagamentos, Frete, Embarque, Aduaneiro, Faturamento, Entrega. É a **fonte da verdade** (`embarques_importacao`); um espelho em `embarques` alimenta o Rastreio Marítimo (7.6). **Conferido** em `embarques-importacao.jsx` (810 linhas), `embarques-frete-cotacoes.jsx`, `embarques-importacao-store.js`, `embarques-frete-calc.js`, `embarques-sugestoes-calc.js`, `rolagens-calc.js`.

**Fora do escopo:** a posição do navio (7.6); o pagamento da P.I. (7.2); a Evolução dos Equipamentos e a Linha do Tempo (módulos 9 e 8), que **leem** estes dados.

### 7.5.2 Rota e arquivos
- Rota `embarques-importacao`; URL `/gestao-importacao/embarques-importacao[/<aba>]`; a aba ativa vai na URL (`identificacao` é a padrão e deixa a URL limpa). **Limite:** o formulário abre por clique (`showForm`/`editing`), não pela URL: F5 em `…/frete` mostra a **lista**. **Conferido.**
- Arquivos: `src/embarques-importacao.jsx` (`window.EmbarquesImportacaoPage`), `src/embarques-frete-cotacoes.jsx` (`window.EIFreteCotacoes`), `src/embarques-importacao-store.js`, `src/embarques-frete-calc.js` (`EmbFreteCalc`), `src/embarques-sugestoes-calc.js` (`EmbSugestoesCalc`), `src/rolagens-calc.js` (`RolagensCalc`).

### 7.5.3 Perfil e acesso
Sem `restrict`, sem `temCapacidade`; alçada `embarques-importacao`. A tabela `embarques_importacao` e o espelho `embarques` estão **abertos ao público** (PC-6). Alçadas de e-mail valem para o envio do pedido de frete (módulo 1). **Conferido.**

### 7.5.4 O que a tela mostra
Cabeçalho **Embarques**; busca "Buscar por PI, fornecedor, referência ou nome…", filtro de etapa (Pagamento, Produção, Embarque, Desembaraço, Entrega, Concluído) e botão **Mostrar/Ocultar arquivados**; "N embarque(s) encontrado(s)". Cada **cartão** mostra nome, etapa, P.I. vinculadas e resumo (fornecedores, incoterms, contêineres), com **Editar**, **Arquivar/Desarquivar** (só com a etapa "Concluído") e **Excluir**; o cartão em edição fica destacado ("✎ Em edição no formulário acima") e a tela rola até o formulário.

**As sete abas (campos principais, rótulos reais):**
- **Identificação:** "Nome do embarque (destaque)", "Status da etapa"; lista das **P.I. vinculadas** (Nº P.I., Status, Valor; resumo de fornecedores, incoterms, categorias, séries, requisição, data); a vinculação é feita **na tela de P.I.** ("Salve o embarque para poder vincular P.I. a ele").
- **Pagamentos:** total do embarque, pago, "Falta pagar" por P.I. (usa `calcValorQuitado`).
- **Frete:** "Tipo de frete" (Marítimo, Aéreo, Rodoviário), "Modalidade" (FOB, FCA, EXW), "Cotação frete", "Moeda frete", "Transit time (dias)", "Free time (dias)", "Pedido de booking", "Aprovação do frete", "Agente de carga / freight forwarder" e o bloco de **até 4 cotações de frete** (7.5.6).
- **Embarque:** Ref. embarque, Porto de origem, Porto de destino, Navio, AWB/BL, "Armador (SCAC) — p/ rastreio automático", Redestinação, "Data pedido redestinação", "Data carregamento (prontidão da carga)"; **ETD** (original, atual, "Registrar rolagem pelo armador" com Nova data, Data comunicação, Motivo; tabela com **Corrigir**); **Containers** ("Adicionar container": Número, Tipo/tamanho, Lacre, Peso (kg), Data embarque, Data chegada) e o bloco "Containers informados na cotação" com **Atualizar**.
- **Aduaneiro:** Ref. despachante, "Custos/estimativa (R$)", "Docs Marimex", "TT total (dias)", DUIMP, "Data registro DUIMP", "Canal parametrização" (Verde, Amarelo, Vermelho, Cinza), "Última data free time", **PRESENÇA DE CARGA**, "Status da conferência" (Não se aplica … "Concluída — com exigência"), "Data da conferência", "Motivo / exigência"; **ETA** (original, atual, "Registrar alteração": Nova data ETA, Data comunicação, Motivo; tabela com ETA anterior, Novo ETA, Dias, Motivo, Comunicação, Registrado por).
- **Faturamento:** "Empresa de desembaraço", "Valor do faturamento (R$)", "Valor do numerário (R$)", reembolso (Valor, Status — Não solicitado … Cancelado —, datas), **Notas fiscais** ("Adicionar NF-e": Número, Chave de acesso, Data emissão, Cliente/destinatário, Valor, Status — Autorizada, Cancelada, Denegada) e "Observações financeiras"; mostra o **frete vencedor** (só leitura).
- **Entrega:** "Data limite entrega", "Local de entrega", "Data entrega", "Devolução container", com o texto "As datas de entrega alimentam a etapa 'Chegou na obra' da Evolução dos Equipamentos."; "Observações gerais".

### 7.5.5 Botões e controles
**Novo embarque**; por cartão Editar / Arquivar / Excluir; no formulário **Cancelar**, salvar, "Adicionar container", "Adicionar NF-e", "Registrar rolagem", "Registrar alteração", **Aplicar** (sugestões), **Atualizar** (containers da cotação); na aba Frete os botões das cotações (7.5.6).

### 7.5.6 Comportamento
- **Cotações de frete marítimo:** até **4 cotações** de agentes (fornecedor do Cadastro, taxas em USD/BRL, prazos, anexos, "vencedora"). Uma única vencedora (clicar de novo desmarca); com vencedora, **agente, cotação (total em USD; só BRL se não há USD), transit time e free time ficam travados** e preenchem os campos únicos no salvar (espelho, Precificação e Evolução seguem lendo esses campos). **Pedido por e-mail** pelo helper de e-mail existente (`referenciaTipo = 'cotacao_frete'`), mensagem **só em PT-BR**, anexos ≤ 2,5 MB no e-mail (o resto vai como link); **"✉ Pedir a vários agentes"** envia 1 e-mail por agente, em sequência, sem `mailto:` de reserva. Anexo e envio exigem o **embarque já salvo**. **Herdado** (CLAUDE.md); o código da aba foi lido, o **envio real não foi testado**.
- **Sugestões com botão "Aplicar"** (nunca gravam sozinhas; `EmbSugestoesCalc`): modalidade pelo incoterm da P.I., tipo "Marítimo" quando há cotação de frete, última data de free time = presença de carga + dias, status da etapa pelos campos preenchidos (só avança), TT total (ETD atual → presença de carga), ETA +N dias ao registrar rolagem (com `confirm`), numerário e faturamento a partir do frete vencedor (só em BRL).
- **Rolagens e ETA:** `RolagensCalc` **só avisa** (nova data anterior à prevista, comunicação anterior à da rolagem anterior), com **Corrigir** por linha; mudar o ETA de um embarque salvo grava a mudança em `historico_eta`.
- **Aviso de NCM (Soft Gate, `08_engenharia_produto.md` PC-13):** o formulário mostra o banner dos itens das P.I. vinculadas; se houver NCM **pendente** ou em **revisão**, o salvar abre "Confirma com NCMs pendentes?" (**Voltar** ou **Confirmar mesmo assim**). **Nunca bloqueia.** **Conferido 31/12/2026 (código)**.
- **Atualização das respostas de frete:** a cada 60 s, sem consultar com a aba do navegador escondida. A resposta vem de `emails_projeto`, que a migration `20261227220000` deixa legível só a usuário ativo com sessão (PC-6).
- **Containers da cotação:** `EIContainersMudou` compara com a Precificação ("mudou: 2×40'HC → 1×40'HC — Atualizar"), preserva número/lacre/peso dos que continuam e confirma antes de retirar um preenchido.
- **Ao salvar:** grava `embarques_importacao` e atualiza o espelho `embarques` (inclusive `containers_lista`); emite `EMBARQUE_CRIADO`/`EMBARQUE_ATUALIZADO` e eventos de campo (agente de carga, cargo ready, canal, entrega); com **Nº de cotação ganho depois**, repete os eventos já cabíveis (`aoGanharCotacao`).
- **ETA do AIS:** `_sincronizarRastreio` **não sobrescreve `embarques.eta`** se o AIS atualizou depois do último ETA do histórico.

### 7.5.7 Dados
- **Lê/grava:** `embarques_importacao` (jsonb `containers`, `historico_rolagens`, `historico_eta`, `cotacoes_frete`, NF-e), `embarques` (espelho, com `containers_lista`), `pi_importacao` (vínculo); lê `precificacoes_elevador`, `formularios_elevador`, `cotacoes_elevador_fornecedor` (containers e Nº), `emails_projeto` (resposta do frete); Storage `engenharia` (anexos de frete). **Doa para:** Rastreio (7.6), Evolução dos Equipamentos, Linha do Tempo da Cotação, Prazos & Pendências (eventos), Importação Varejo (a caminho).

### 7.5.8 Regras e armadilhas
- **`remover` é `DELETE` físico** (policy aberta); há `arquivar` (só concluído). Sem alçada. **Achado.**
- O **espelho `embarques` tem 8 linhas e `embarques_importacao` 11**: a diferença não foi investigada (o espelho só nasce em certas condições). **Não verificado.**
- A etapa de cada aba não impede avançar: nada obriga preencher Pagamentos antes de Frete.
- Aba nova precisa entrar na lista de abas válidas de `useRouteTab`, senão o link cai na padrão.
- `valor_total` de várias P.I. em moedas diferentes: o embarque soma só as da moeda da primeira e **avisa** (aviso amarelo em Identificação e Pagamentos); guarda **um** Nº de cotação (o da primeira P.I. que tem).
- **Presença de carga = chegada real** (decisão do Gelson); o ETA vencido sem presença **não** vale como chegada (a Evolução mostra "estimado").

### 7.5.9 Testes
Unitários (linhas `test(`/`it(`, **Conferido**): `embarques-frete-calc.test.js` (6), `embarques-importacao-resumo.test.js` (5), `embarques-sugestoes-calc.test.js` (8), `rolagens-calc.test.js` (3). `npm test` em 31/10/2026: **931 passaram, 0 falharam**. e2e: `e2e/embarques-frete.spec.js` (nova cotação, totais, limite de 4, vencedora, trava, aba na URL) — **não rodei** (roda no CI). **Cenários de aceitação:** *Dado* 2 cotações de frete, *quando* marco uma vencedora e clico em outra, *então* só a última fica vencedora; *Dado* vencedora, *então* agente e frete ficam travados (testes do `embarques-frete-calc` e e2e).

### 7.5.10 Pendências e decisões
- **Não testado com dado real (Herdado):** upload de anexo de frete, envio real do pedido, resposta no Inbox e gravação das cotações com embarque salvo. As 4 decisões adotadas sem resposta do Gelson (total em USD; aprovação do frete manual; gravar no "Salvar"; agente da vencedora dispara `AGENTE_CARGA_DEFINIDO`) seguem pendentes de confirmação.
- Extrair os valores da resposta do e-mail para as taxas (hoje a pessoa digita).
- Formulário não abre por URL (F5 volta à lista).
- Tutoriais de Embarques/Mapa de Obras podem estar desatualizados (**Herdado**).

### 7.5.11 Histórico
Conectividade entre as abas em três ondas (30–31/10/2026, spec `2026-10-30-embarques-conectividade-abas.md`); formulário sempre visível (spec `2026-10-31-embarques-edicao-visivel.md`); frete em 29/10. Ver PC-11.

---

## 7.6 Rastreio Marítimo

### 7.6.1 O que é
A visão **logística** dos embarques em trânsito: lista com ETA e progresso, abas de documentos e aduana, o **Detalhe do embarque** (linha do tempo, posição do navio, aduana, datas) e o **Mapa de navios**. Lê o espelho `embarques`, atualizado pelo robô `ais-sync` (rastreio Sinay/Safecube). **Conferido** em `logistica.jsx` (`ImportacaoPage` linha 323, `ImportacaoDetail` 591, `ImportacaoRastreamento` 970).

**Fora do escopo:** o cadastro do embarque (7.5); o Inbox.

### 7.6.2 Rota e arquivos
Rotas `importacao` (`/gestao-importacao/importacao[/embarques|documentos|aduana]`), `importacao-detail` (`/gestao-importacao/importacao-detail/<id>`, **busca no banco pelo id**) e `importacao-rastreamento` (`/gestao-importacao/importacao-rastreamento`). Item de menu "Rastreio Marítimo". Arquivos: `src/logistica.jsx` (e `ais-sync` em `supabase/functions/ais-sync`). **Conferido** (`MAPA_DE_ROTAS.md`).

### 7.6.3 Perfil e acesso
Sem `restrict`/`RESTRICTED`/`temCapacidade`; alçada `importacao`. `embarques` é **aberta ao público** (PC-6). **Conferido.**

### 7.6.4 O que a tela mostra
**Lista** ("LOGÍSTICA · RASTREIO MARÍTIMO" / "Embarques em trânsito + rastreamento marítimo por AIS"): botões **Inbox**, **Mapa de navios**, **Novo embarque**; quadro **"Compras aguardando embarque (N)"** (compra confirmada sem embarque, com **Criar embarque**); cartões **Em trânsito**, **Aguard. liberação**, **Alertas ETA**, **Valor em trânsito**; abas **Embarques**, **Documentos & BL** (Embarque, Nº Invoice, BL, documentos anexados) e **Aduana** (Embarque, Canal, Status Siscomex, DI). Aba Embarques: filtros de status (Todos, Em trânsito, Aguardando liberação, Entregue), Porto, Linha, busca "Buscar embarque, cliente, navio, BL ou linha…"; tabela Embarque, Navio / BL, Rota, ETA ("antes: …" se mudou), Progresso, Aduana, Status. Clicar na linha abre o Detalhe.
**Detalhe:** botões **Voltar para Importação**, **Ver mapa**, **Email fornecedor** (desabilitado: "Em desenvolvimento"), **Reportar chegada**; cartões "Linha do tempo de eventos" (rastreio, com "Mostrar mais"), "Posição atual do navio" (mapa, **Atualizar**, aviso "Rastreio parado"), Documentos (`DocsCard`), "Navio & Container", "Invoice & Fornecedor", "Aduana" (alerta por canal), "Datas" (alerta "Atraso detectado") e "Trigger Financeiro" (texto: não existe gatilho financeiro; botão **Ver no Financeiro**).
**Mapa de navios:** **Voltar para Importação**, **Atualizar**, **Exportar relatório** (CSV), filtros de ETA (Todos, Próximos 7 dias, Próximos 30 dias, Atrasados (N)), cartões por grupo, painel "Detalhe" (Navio, Armador, BL / Container, ETA, "Situação do ETA", "Última leitura real", "Última tentativa do robô" com ⚠ depois de 26 h), **Mapa grande** e **Abrir embarque**.

### 7.6.5 Botões e controles
Listados em 7.6.4. **Reportar chegada** pede confirmação e faz três gravações: `embarques.chegada_confirmada_em` e **duas tarefas** (`tarefas`, módulos "Engenharia" e "Instalação", prioridade alta, `role: admin`).

### 7.6.6 Comportamento
**Realtime** na lista e no detalhe (assinatura em `embarques`, que está na publicação `supabase_realtime`); só rechama a leitura. "Atualizar" chama `ais-sync` na hora. O robô roda **1×/dia** (`ais-sync-daily`, 06:00 UTC) e **nunca simula posição** (06/10/2026): sem leitura real mantém a última e grava o motivo (`tracking_erro`). A lista **exclui embarques de teste** (`teste = false`).

**Posição e progresso (03/11/2026, **Conferido 31/12/2026 (código)** em `ais-sync` e `logistica.jsx`; versão publicada da função **Não verificada**):** o robô consulta a Sinay **pelo contêiner primeiro** e só cai para o BL se a consulta falhar. A posição do navio é a AIS (`routeData.ais.data.lastVesselPosition`, senão `routeData.coordinates`), **nunca** a do porto ou do último evento; o progresso é o ponto mais próximo da posição no trajeto da Sinay (`routeSegments`), 0 = origem e 1 = destino; sem trajeto, o progresso gravado não muda. A coluna **Progresso** mostra 100% quando a chegada está confirmada ou o status é "Entregue".

### 7.6.7 Dados
Lê `embarques`, `dossier_obra` (cliente/obra), `cotacoes_elevador_fornecedor` (compras aguardando embarque); grava `embarques` (`docs`, `chegada_confirmada_em`) e `tarefas`; chama `ais-sync`. Cron `embarques-alerta-chegada` (10:50 UTC seg–sex) e `embarques-alerta-rastreio-diario` (10:40 UTC) geram avisos (**Conferido** o agendamento; o texto dos avisos **não** foi lido).

### 7.6.8 Regras e armadilhas
- **Duas tabelas de embarque** (`embarques` e `embarques_importacao`): a dos dados é a segunda; esta tela lê a primeira (espelho).
- O **botão "Email fornecedor" é um esboço desabilitado** e o cartão "Trigger Financeiro" diz que o gatilho não existe. **Achados.**
- Datas "verde/amarelo/vermelho" do canal são rótulos do embarque, não cálculo.
- ETA vencida **e** ETA adiada contam como "atraso" no filtro "Atrasados".

### 7.6.9 Testes
Sem teste de unidade da tela. As funções `rt*` (ETA, atraso) estão no próprio `logistica.jsx`, sem teste. Não rodei o e2e. **Cenário (sem teste):** *Dado* ETA anterior à data de hoje e embarque não entregue, *então* aparece "ETA vencida há N dia(s)".

### 7.6.10 Pendências e decisões
Atualizar a sobreposição entre esta tela, o Detalhe e o formulário de Embarques (7.5): a "Fase 2 da reorganização" citada no menu **não foi resolvida** (**Herdado**, comentário em `shell.jsx`). Habilitar ou retirar o botão "Email fornecedor".

### 7.6.11 Histórico
Pente fino do rastreio em 06/10/2026 (mapa real com Leaflet, nunca simula, exporta CSV); Realtime em 28/09 (**Herdado**).

---

## 7.7 Análise de Preços

### 7.7.1 O que é
Comparativo de preço **por produto**, montado com as **respostas dos lotes de cotação** (`iv_cotacao_respostas`): agrupa pelo **código** do produto e lista fornecedor, preço de **1 unidade**, prazo, MOQ, lote e data, marcando o **menor preço dentro da mesma moeda**. **Resolvido em 29/11/2026** (decisão do Gelson; código local, **Não verificado** no navegador — só compilação, renderização e testes da regra); antes lia só a RFQ antiga (`rfq_importacao`, 0 linhas) e ficava vazia. **Conferido** em `gestao-importacao-painel.jsx`, `analise-precos-calc.js`, `cotacoes-varejo-store.js` (`historicoDePrecos`).

**Fora do escopo:** custo e margem (módulo 5); a RFQ antiga.

### 7.7.2 Rota e arquivos
Rota `gi-analise-precos`; URL `/gestao-importacao/gi-analise-precos`; arquivo `gestao-importacao-painel.jsx` (`window.GIAnalisePrecosPage`); regra pura em `analise-precos-calc.js` (`window.AnalisePrecosCalc`). **Conferido.**

### 7.7.3 Perfil e acesso
Sem `restrict`, sem `temCapacidade`; alçada `gi-analise-precos`. **Conferido.**

### 7.7.4 O que a tela mostra
Cabeçalho **Análise de Preços** / "Preço de 1 unidade que cada fornecedor deu por produto, a partir das respostas dos lotes de cotação. O menor preço é marcado dentro da mesma moeda."; busca "Buscar por código ou descrição do produto…"; um cartão por produto ("CÓDIGO — descrição", "N cotação(ões) de 1 unidade" e, quando houver, "M resposta(s) sem preço para 1 un. (só faixas maiores)") com tabela Fornecedor ("· rodada N" quando passou da 1ª), Preço (1 un.) ("· menor preço" em verde), Prazo, MOQ, Lote, Data (colunas ordenáveis). Vazio: "Nenhuma resposta de fornecedor ainda — a análise usa os preços recebidos nos lotes de cotação."

### 7.7.5 Botões e controles
Só a busca e a ordenação por coluna.

### 7.7.6 Comportamento
Agrupa por **código** (maiúsculo); só entra a **faixa de 1 unidade** (`min` = 1); resposta cujas faixas começam acima de 1 não entra e é contada no cartão; resposta sem preço é ignorada; produto só com faixas maiores aparece só com a contagem. Nada é convertido de moeda: o "menor preço" vale por moeda. O mesmo fornecedor em lotes diferentes aparece em linhas separadas (é histórico). A **data** é a em que o fornecedor respondeu (`respondido_em` do convite; na falta, a última atualização da linha). Se o mesmo produto tem duas faixas de 1 unidade, vale a **menor**.

### 7.7.7 Dados
Lê `iv_cotacao_respostas` com junção a item, convite e lote (`CotacoesVarejoStore.historicoDePrecos`, paginado por `.range()`); ignora item e convite removidos e lote cancelado. Não grava. **Conferido** no banco em 29/11/2026: 496 cotações de 1 unidade em 145 produtos e 23 respostas só com faixas maiores (SQL equivalente).

### 7.7.8 Regras e armadilhas
Os preços de todos os fornecedores ficam visíveis a quem tem o menu `gi-analise-precos`; a trava é só no front (Art. 25). Moedas diferentes não se comparam entre si.

### 7.7.9 Testes
`analise-precos-calc.test.js` (faixa de 1 un., agrupamento por código, menor preço por moeda, resposta sem faixa de 1 un., busca). **Cenário:** *Dado* dois fornecedores com preço de 1 un. para VPEL-465, *então* um cartão com as duas cotações e a menor marcada.

### 7.7.10 Pendências e decisões
**Resolvido em 29/11/2026** (ver 7.7.1). Em aberto: mostrar também as faixas de quantidade maiores (decisão do Gelson: só 1 unidade por enquanto); converter moedas com a PTAX; filtro por fornecedor ou período.

### 7.7.11 Histórico
Criada junto com o Painel (agosto/2026, **Herdado**); ordenação por coluna em 23/10/2026.

---

## 7.8 Catálogo Siscomex

### 7.8.1 O que é
O catálogo de **produtos (NCM)** e **operadores estrangeiros** do Portal Único Siscomex, usado na DUIMP, mais a geração de **pedidos a fornecedor**. Os produtos **vêm da Ficha Técnica** (a tela não cria produto). **Conferido** em `ncm-catalogo.jsx` (891 linhas).

**Fora do escopo:** o Kanban "Solicitações NCM" (mesmo arquivo, rotas `/engenharia/ncm-kanban` e `ncm-detail`, módulo 8); a Ficha Técnica (8); a função `ncm-duimp-assist` (assistente de DUIMP, módulo 8, **Não verificado** o uso).

### 7.8.2 Rota e arquivos
Rota `ncm-catalogo`; URL `/gestao-importacao/ncm-catalogo[/produtos|operadores|pedidos]` (a rota **não mudou** ao mudar de grupo: `/cadastros/ncm-catalogo` ainda abre). Arquivo `src/ncm-catalogo.jsx` (`NcmCatalogoPage`), `src/ncm-data.js`. **Conferido.**

### 7.8.3 Perfil e acesso
Sem `temCapacidade`. A alçada `ncm-catalogo` está mapeada em **dois grupos da sidebar** (`Suprimentos & Importação` e `Engenharia & Produto`, em `MODULOS_POR_GRUPO_SIDEBAR`). Tabelas `catalogo_produtos` e `operadores_estrangeiros` **abertas ao público**; `catalogo_produtos` também permite DELETE. **Conferido.**

### 7.8.4 O que a tela mostra
Cabeçalho **Catálogo Siscomex** / "Catálogo do Portal Único Siscomex — produtos e operadores estrangeiros usados na DUIMP. Cadastro obrigatório antes do registro da declaração." Abas **Produtos** (contagem), **Operadores estrangeiros**, **Pedidos a fornecedor**. Cartões de **Produtos**: Produtos ativos, Rascunhos, Desativados, NCMs distintas; de **Operadores**: Operadores ativos, Países, Desativados, Total. Busca "Buscar produto, NCM, código…" / "Buscar operador, país…", chips Todos/Ativados/Rascunhos/Desativados e a caixa "Mostrar arquivados (N)". Tabela de produtos (Produto, Código, Cód. interno, Versão, Situação) e painel de detalhe à direita (NCM, Descrição da NCM, Modalidade, CNPJ raiz, Unidade estatística, Código interno, "Detalhamento complementar", "Atributos da NCM", "Fabricantes / produtores"); tabela de operadores (Operador estrangeiro, País, Cidade, Código, TIN) e detalhe (País, Cidade, Logradouro, Subdivisão, Código postal, TIN, E-mail, CNPJ raiz, Código interno).

### 7.8.5 Botões e controles
Na aba Produtos o cabeçalho diz "📋 Produtos vêm da Ficha Técnica" (sem botão de novo). **Novo operador** (janela "Novo Operador Estrangeiro"); no detalhe do produto **Ativar**, **Gerar nova versão**, **Desativar**, **Reativar (nova versão)**, o lápis que abre a Ficha Técnica vinculada e a lixeira (**Excluir produto do catálogo**, janela com motivo); no detalhe do operador **Gerar nova versão**, **Desativar**, **Reativar (nova versão)**. Seleção múltipla de produtos → barra "N produtos selecionados" com **Limpar** e **Gerar pedido a fornecedor** (abre `PedidoBuilderModal` e `PedidoPreviewOverlay`).

### 7.8.6 Comportamento
Mudança de situação grava `VPLog` (módulo "Catálogo"). A exclusão de produto **apaga também as fichas técnicas vinculadas** (a janela lista as fichas; exige motivo).

### 7.8.7 Dados
Lê `catalogo_produtos` (**400 linhas**), `operadores_estrangeiros` (**3**), `fichas_tecnicas` (vínculo); grava as mesmas e os pedidos a fornecedor. O catálogo é **sincronizado da Ficha Técnica** (395 de 400 em 30/10, **Herdado**).

### 7.8.8 Regras e armadilhas
- **Achado grave, sem correção:** excluir um produto do catálogo faz `DELETE` em `catalogo_produtos` **e em `fichas_tecnicas`** (`delete().eq('produto_id', …)`). Fichas técnicas são **dados reais protegidos** (memória do projeto) e a policy de DELETE é aberta ao público. Há confirmação com motivo, mas nenhuma trava de alçada. **Conferido** no código.
- A leitura `select("*")` do catálogo não usa `.range()` (400 linhas hoje; corte em 1.000). **Achado.**
- **Não existe caminho de digitar produto direto** aqui (só pela Ficha Técnica); religar um botão "Novo produto" exige pedido.

### 7.8.9 Testes
Nenhum teste de unidade da tela. Não rodei o e2e. **Cenário (sem teste):** *Dado* um produto com ficha vinculada, *quando* confirmo a exclusão, *então* a janela lista a ficha e ambas são removidas.

### 7.8.10 Pendências e decisões
Travar a exclusão (alçada ou soft-delete) por causa das fichas técnicas — **decisão do Gelson**. O nome "Siscomex" no menu e "Catálogo" nos logs ("Catálogo") divergem (só texto).

### 7.8.11 Histórico
Renomeado e movido para Gestão Importação em 30/10/2026 (**Herdado**).

---

## 7.9 Importação Varejo

### 7.9.1 O que é
A tela de **reposição de estoque de revenda importada**: lista os ~1.800 produtos de importação do Omie com estoque, curva, mínimo/máximo sugeridos, tendência, Dia D, último fornecedor e preço, e deixa o comprador **pedir cotação** ou **comprar direto no Omie**. **Conferido** em `importacao-varejo.jsx` (1.044 linhas) e `importacao-varejo-store.js`.

**Fora do escopo:** o app de contagem física (`013_Estoque`); o Almoxarifado (módulo 12); a aprovação da compra (7.10); a P.I. (7.2).

### 7.9.2 Rota e arquivos
Rota `compras`; URL **`/logistica/compras`** (o menu mostra "Importação Varejo" mas o id e a URL são `compras`: "rótulo diferente do nome na URL"). Os modais "Lote de compra" e "Comprado" refletem a URL (`<ação>:<id>` no 2º segmento). Arquivos: `src/importacao-varejo.jsx`, `src/importacao-varejo-store.js`; Edge Functions em PC-7. **Conferido.**

### 7.9.3 Perfil e acesso
Sem `restrict`. A tela confere alçada: `PropostaStore.temCapacidade('compras','criar')` libera os botões de gravação (selecionar, pedir cotação, comprar direto, sincronizar, **Buscar no Omie**, editar endereço/contagem); `compras.solicitar` libera selecionar e enviar solicitação (7.9.4). Quem não tem nenhuma só consulta. **Conferido.**

### 7.9.4 O que a tela mostra
Cabeçalho "LOGÍSTICA · IMPORTAÇÃO VAREJO" / **Importação Varejo** / "Estoque (sincronizado 4x/dia), vendas reais do Omie (atualizadas todo dia) e Sugestão de Compra dos produtos importados vendidos avulsos…". Alertas: "Erro ao consultar", "Catálogo vazio", "Contagens físicas indisponíveis", "N produto(s) com mercadoria por chegar" (**Ver quais**), "N produto(s) de venda esporádica aguardam revisão" (**Ver a fila**). **Cinco cartões:** Precisa comprar (clicável, filtra), Alerta (no mínimo) (clicável), Sugestão total, Curva D com estoque parado, **Valores a pagar (estimado)** (soma só os selecionados quando há seleção). Busca "Buscar por código, descrição ou fornecedor…", e chips: **Todas / Precisa comprar / Alerta / Ok**, **Curva A–D**, **⚑ Para revisar**, **⏰ Dia D**, **▲ Em alta**, **▼ Em baixa**, **📦 Comprado**, **🚢 A caminho**, **⚑ Chegou, falta a nota**, **Divergentes**, **Saldo não conferido**.
**Tabela "Produtos importados"** (cabeçalho fixo): caixa de seleção (marca todos os filtrados), Código, Descrição, Endereço, Curva, Físico, Reservado, Disponível, Contado, Acuracidade, **Mín. Omie, Mín. sug., Máx. sug.**, Pendente, Comprado, A caminho, Sugestão, Dia D, Tendência (12 meses) com gráfico, Último Fornecedor (selo "exterior"; selo "P.I." quando vem de P.I.), Último Preço Unit.; no rodapé do cartão "Estoque sincronizado em …, Giro/Curva calculados em …, Acuracidade da contagem …".

**Buscar no Omie (10/11/2026, **Conferido 31/12/2026 (código)**; função e migrations no repositório, produção **Não verificada**):** ao lado da busca, só para quem tem `compras.criar`, o campo "Não achou? Código p/ buscar no Omie" e o botão **Buscar no Omie** trazem para a lista um produto que o sync diário não traz (ex.: outra origem fiscal).

**Solicitação do vendedor (17/11/2026):** quem tem `compras.solicitar` (ou `compras.criar`) também seleciona produtos, mas o botão dele é **Enviar solicitação (N)**, não a cesta. A alçada `compras.tratar_solicitacoes` (ou `cotacoes-varejo.criar`) é a do comprador que trata as solicitações em 7.11. Catálogo de alçadas: `colaboradores-admin-store.js`. Código na `main`; a aplicação da migration `20261117100000_solicitacoes_compra.sql` em produção é **Não verificada**.

### 7.9.5 Botões e controles
No cabeçalho: **Sincronizar estoque agora**, **Forçar sincronização de catálogo/giro** (ambos só com alçada), **Atualizar**. Com itens marcados: **Adicionar à cesta (N)** (botão com ícone de cesta: a janela pergunta se é **lote novo** — com nome opcional — ou **um lote já aberto**; nada vai ao Omie; produto que já está em outro lote aberto só gera aviso) e **Comprar direto no Omie (N)** (janela "Enviar requisição de compra em massa", com fornecedor e preço editáveis por item e o valor total estimado). Por linha: editar **Endereço** (placeholder "ex.: R2I8 / R2H8 / H23", validado pela regra do galpão), digitar **Contado** ("contar"), editar mínimo/máximo e revisar ("Revisar lote de compra", com aprovar, ajustar ou "não repor" e motivo), lançar **Comprado**, configurar lote/múltiplo ("ex.: 700 (bobina)"), selo "em cotação" (clicável, abre o lote).

**Enviar solicitação (N)** (17/11/2026): abre a janela com código, descrição, **quantidade** (da sugestão de compra, editável; obrigatória > 0), observação por item, urgência, "preciso para", nº do pedido de venda e da cotação/proposta (opcionais) e o motivo. Grava por `iv_solicitacao_enviar` e leva o vendedor a Pedidos › Solicitações. Nada vai ao Omie nem cria lote. **Não verificado** em produção.

**Buscar no Omie:** digite o código e confirme. Respostas possíveis: "Produto não cadastrado no Omie!"; inativo no Omie (não entra); já está na lista (a busca é preenchida com o código); ou incluído (`manual = true`), seguido de uma sincronização de estoque na hora. O giro e a curva entram no próximo sync de catálogo/giro. A consulta ao Omie é **só leitura** (`ConsultarProduto`, tenta o código como digitado e depois em maiúsculas); a inclusão grava `VPLog`.

### 7.9.6 Comportamento
- **Carga em uma chamada** (`iv_compras_carga()` no banco: itens + contagens + sugestões + revisões + "a caminho" + mínimo do Omie); se falhar, cai sozinho no caminho antigo (Edge Function `list-importacao-varejo` + 5 consultas). **Não apague** a Edge Function antiga nem o caminho de reserva.
- **Regra de compra:** compra-se quando a **posição** (disponível + pendente + comprado + a caminho) ≤ **mínimo sugerido**; quantidade = **máximo − posição**, ajustada por lote/múltiplo. Produto de **confiança baixa** (vende em ≤ 2 dos 6 meses) **não gera compra** até ser revisado. Item sem giro mostra "sob demanda". Detalhes de cálculo em PC-4.
- **Contagem física** vale 30 dias: dentro do prazo o disponível = contado − reservado do Omie; vencida ou ausente, usa o Omie e marca "saldo não conferido".
- **Estoque** sincroniza 4×/dia (07h, 11h, 15h, 19h de Brasília); o botão "Sincronizar estoque agora" pede uma rodada extra.
- **Produto manual:** o sync diário de catálogo não o desativa (filtro `manual = false` na função `sync-importacao-varejo` e gatilho `trg_iv_produtos_manual_nao_desativa`); para tirá-lo da lista é preciso gravar `manual = false` e `ativo = false` juntos, e **não há botão para isso**.

### 7.9.7 Dados
Lê `importacao_varejo_produtos` (**1.883**), `_giro`, `_estoque`, `_fornecedor`, `_comprado` (**3**), `_lote_config`, `_revisao`, `_contagem` (**952**), `_sugestao_estoque` (**1.877**), `_mov` (12.130 estimadas; **sem política: só o servidor lê**), `iv_cotacao_lotes` (selo "em cotação"), `pi_importacao` (a caminho). Grava `_comprado`, `_lote_config`, `_revisao`, `_contagem` e `_contagem_hist`, `iv_cotacao_lotes/_itens` (ao pedir cotação). Escrita **no Omie** só na compra direta (`criar-requisicao-compra-importacao-varejo`, categoria `2.01.95`). **Buscar no Omie** grava `importacao_varejo_produtos` (`manual`, `manual_por`, `manual_em`) pela função `buscar-produto-importacao-varejo`; a solicitação grava `iv_solicitacoes`/`_itens`/`_hist` pelas funções `iv_solicitacao_*`. **Doa para:** Requisição de Compra no Omie, alerta Dia D (Central de Notificações), app de contagem, 7.10.

### 7.9.8 Regras e armadilhas
- **Contrato com o app de contagem:** `importacao_varejo_contagem` e `_contagem_hist` são a ponte com o app externo; **não renomeie colunas**, código em MAIÚSCULAS (**Herdado**).
- **Nunca faça `select` sem paginação** nas tabelas `importacao_varejo_produtos/_giro/_estoque`: o banco corta em 1.000 linhas e produtos somem em silêncio (já aconteceu). Use `buscarTodasAsLinhas`/`.range()` (**Herdado**).
- Três sinais de preço diferentes: preço de **venda** (`estoque.preco_unitario`), **CMC** e **último preço pago** (`_fornecedor.preco_unitario`); só o último tem fornecedor junto. Pedido de Compra do Omie não carrega moeda: todo valor já vem em R$.
- A cobertura de fornecedor/preço é **parcial** (~275 de ~1.800 itens com fornecedor conhecido, **Herdado** de 12/10); o comprador preenche à mão o resto.
- A compra **não vira P.I. nem embarque** automaticamente quando é "direta"; só o fluxo de cotação gera P.I. (PC-2). "Comprado" só baixa pela previsão (+90 d, editável).
- **Achado, sem correção:** a função `buscar-produto-importacao-varejo` grava com a chave de serviço e **não confere alçada nem limite de chamadas** no servidor (a trava é só o botão). Cada código inexistente é um erro no Omie (dois, se digitado em minúsculas), e o Omie bloqueia a API inteira após cerca de 10 erros seguidos (Art. 30). **Conferido 31/12/2026 (código)**.
- Edição de **endereço** usa `validarEnderecoNovo`: endereço antigo gravado (ex.: "G13") passa; trocar por outro inexistente é recusado.

### 7.9.9 Testes
Unitários (**Conferido**): `importacao-varejo-contagem.test.js` (18 linhas `test`/`it`), `importacao-varejo-requisicao.test.js` (5). `npm test`: 931/931 passaram. Não rodei o e2e. **Cenários de aceitação:** *Dado* contagem com mais de 30 dias, *então* o saldo usa o Omie e o item aparece em "Saldo não conferido" (contagem); *Dado* envio ao Omie com erro em um fornecedor, *então* itens com erro **não** são registrados como comprados (requisição).

### 7.9.10 Pendências e decisões
- **Os 45 dias** de "criar o pedido" no Dia D são uma média informada, não medida (trocar por regra de calendário quando o Gelson definir). **Herdado.**
- Lacunas conhecidas (**Herdado**): a compra não vira P.I./embarque; o "comprado" não baixa quando a carga chega; nada com Prazos & Pendências/Decisões; `list-importacao-varejo` ainda calcula a sugestão antiga (o front a recalcula); `criar-requisicao-compra-importacao-varejo` pode ficar sem uso.
- **Migrations de `iv_alertar_dia_d` e dos crons de ruptura/alerta foram aplicadas só no banco, sem arquivo em `supabase/migrations/`** (**Herdado**, 13/10) — salvar se recriar o ambiente.
- Conferir a **1ª execução automática** dos crons de sugestão/ruptura/Dia D: o agendamento existe (PC-7); o resultado **não** foi lido.

### 7.9.11 Histórico
Nasceu em 30/09/2026 da limpeza de "Compras Nacional" (a casca vazia); depois ganhou cache de estoque, fornecedor/preço, contagem física, sugestão por consumo, ruptura, Dia D e cotação (12–16/10). Ver PC-11.

---

## 7.10 Cotações de Varejo

### 7.10.1 O que é
A lista dos **lotes de cotação** que o comprador pediu na Importação Varejo e o **mapa comparativo** (produto × fornecedor) onde ele escolhe vencedores e quantidades. Aprovar o vencedor **cria uma P.I. em rascunho por fornecedor** (nada vai ao Omie). O lote em si abre dentro de 7.3 (RFQ). **Conferido** em `cotacoes-varejo.jsx` (798 linhas), `cotacoes-varejo-store.js`, `cotacoes-varejo-calc.js` e `cotacao-varejo.html` (portal).

**Fora do escopo:** a Requisição de Compra no Omie (só na compra direta de 7.9); o Cadastro de Fornecedores (3.2).

### 7.10.2 Rota e arquivos
Rota `cotacoes-varejo`; URL `/logistica/cotacoes-varejo[/<lote>]` (com lote, **redireciona** para `/gestao-importacao/rfq-importacao/<lote>/comparar`). Portal público: `cotacao-varejo.html` + `src/cotacao-varejo-portal.jsx` (`/cotacao-varejo/<token>`). Arquivos: `src/cotacoes-varejo.jsx`, `-store.js`, `-calc.js` e, desde 29/11/2026, o mapa comparativo compacto em `src/cotacoes-varejo-mapa.jsx` (`window.CVMapaCompacto`, só apresentação) com a lógica pura em `src/cotacoes-varejo-mapa-calc.js` (`window.CVMapaCalc`). **Conferido** (código lido, 29/11/2026).

### 7.10.3 Perfil e acesso
`PropostaStore.temCapacidade('cotacoes-varejo','criar')` libera as ações de gravação; **sem `criar` a página só lê**. Alçada `cotacoes-varejo`. Tabelas `iv_cotacao_*`, `fornecedor_avaliacoes`, `produto_fotos`, `produto_descricoes_exportacao`, `cambio_diario` **nascem fechadas** (só usuário ativo logado). O fornecedor fala só por funções com token. **Conferido.**

### 7.10.4 O que a tela mostra
**Lista:** "SUPRIMENTOS · COTAÇÕES DE VAREJO" / **Cotações de Varejo**, botão **Ir para Importação Varejo**, **Atualizar**, busca "Buscar por nº do lote, descrição ou quem criou…"; vazio: "Nenhum lote ainda. Na Importação Varejo, marque os produtos e clique em 'Pedir cotação'."
**Detalhe do lote (mapa):** cartão **Fornecedores convidados** (linha do dólar: **PTAX de compra do Banco Central** usada nas contas, com a data da cotação, e o dólar fixado no 1º envio só como referência; por fornecedor E-mail / WhatsApp / Link, **Nova rodada**, **Substituir**, **Remover fornecedor**, NPS ★, "Convidar fornecedor cadastrado…" + **Convidar**; histórico de removidos), **Mapa comparativo** (busca "Buscar produto por código ou descrição…"; colunas Foto, Código, Descrição, Qtd. pedida, uma por fornecedor e **Comprar**; preço, prazo, "Obs. do fornecedor", fotos e certificado; campo "Obs. VerticalParts (o fornecedor lê no portal)"; botão de descrição técnica em inglês (e português) com IA; "Total por fornecedor"). Janelas: **Pedir cotação ao fornecedor** (E-mail, WhatsApp, Copiar link), **NPS** (6 notas 0–5 + comentário + histórico), **Descrição técnica com IA** ("Ficha técnica / texto do fabricante (cole aqui — é a melhor fonte para a IA)", "O que a IA respondeu"), **Aprovar vencedor e pedir P.I.** ("Será criada … Nada vai ao Omie.").

### 7.10.5 Botões e controles
Em 7.10.4. Na aprovação: **Voltar** e o botão que confirma; **Cancelar lote** pede confirmação. *(11/11/2026, pedido do Gelson; **Não verificado** com clique, só compilação da tela no localhost)* **Lista:** coluna final com **lixeira** ("Excluir lote") só em lote `rascunho` ou `em_cotacao` e só com a alçada `criar`; abre a janela "Tem certeza que quer excluir o lote …?" e, no "Sim, excluir o lote", chama `cancelarLote` (o lote vira `cancelado` e sai da lista; nada é apagado, Art. 27). **Mapa:** o texto "tirar" virou **lixeira** com a dica "Remover produto do lote" (continua pedindo confirmação); as fotos do banco (1ª e 2ª) ganharam o **×** vermelho, como as fotos manuais, e perguntam antes de remover.

### 7.10.6 Comportamento
- **Fluxo (Herdado, spec de 25/10):** rascunho → em cotação (1º envio) → aprovado ou cancelado. Cada fornecedor **só do Cadastro** recebe link próprio e nunca vê os outros; responde com **um preço unitário** por item, lead time, observação, fotos do produto dele (até 5 por item; o portal pergunta antes de enviar item com preço e sem foto) e certificado quando exigido (detalhes abaixo; o banco continua aceitando até 6 faixas, usadas por respostas antigas e pelo Inbox). **Nova rodada** reabre o convite e guarda o valor anterior em `historico`.
- **Decisão:** em cada célula o comprador digita a quantidade a comprar **daquele** fornecedor (divisão permitida; ★ = pedida); o preço aplicado é o da faixa da quantidade (`precoNaQuantidade`). Abaixo da 1ª faixa, só avisa.
- **Coluna "Total" e "★ comprar tudo" (28/11/2026, pedido do Gelson; **Conferido** em 28/11 no navegador local com Supabase simulado — 2 itens × 40 un., Guangzhou US$ 2,10 e US$ 21,60 → US$ 84,00 + US$ 864,00 = US$ 948,00 ≈ R$ 4.740,00 a R$ 5; **Não verificado** em produção):** a última coluna do mapa, **Total**, é preço unitário × quantidade (`CotacoesVarejoCalc.totalDaLinha`). Com quantidade decidida aparece em **negrito**, somando cada parte comprada no preço da faixa da sua quantidade (compra dividida entre fornecedores = uma linha pequena por fornecedor), com ≈ R$ pelo câmbio do lote. Sem decisão aparece em **cinza/itálico** como **prévia** = menor preço para a qtd. pedida × qtd. pedida, citando o fornecedor; a coluna é ordenável. O rodapé da coluna mostra o **Total decidido** (R$) e a **prévia** do lote nos itens ainda sem decisão. No cabeçalho de cada fornecedor (só com `criar` e lote aberto), **★ comprar tudo** preenche a qtd. pedida com aquele fornecedor em todos os itens em que ele deu preço, **sem mexer** em item já decidido com outro fornecedor; pede confirmação e **nada grava** até "Salvar decisões". Caso que motivou: COTV-0027 (129 itens, 0 decisões em 28/11), vencedor Guangzhou.
- **Sempre USD e sempre a PTAX atualizada (29/11/2026, pedido do Gelson; **Conferido** em 29/11 no navegador local com Supabase simulado e a PTAX do Banco Central simulada, e em teste de unidade; **Não verificado** em produção):** a cotação de varejo é **sempre em dólar** e as contas em R$ usam **sempre a PTAX de compra mais recente do Banco Central** (`CambioAPI.buscarUsdBrl`), buscada ao abrir o mapa e de novo no clique em "Aprovar". O campo editável "Câmbio USD/BRL do lote" **saiu**: nada de dólar digitado nem congelado nas contas. O dólar fixado no 1º envio (`lote.cambio_usd_brl`) continua gravado e aparece só como **referência** ("PTAX de hoje +x%"). Sem PTAX (Banco Central fora do ar) o mapa avisa, mantém os valores em US$ e **não calcula R$**, e a **aprovação fica bloqueada**. Ao aprovar, cada registro de `lote.requisicoes` guarda `ptax` e `ptax_em`. O registro diário (`cambio_diario`) passa a gravar `dia` = dia da própria PTAX e `fonte='ptax'` (antes `dia` = hoje e `fonte='awesomeapi'`; linhas antigas ficam como estão). O portal do fornecedor e a tela de preço por e-mail do Inbox deixaram de oferecer outras moedas (só USD; `registrarRespostaPorEmail` grava sempre `USD`). Exemplo: COTV-0027 tinha R$ 5,7318 fixado em 17/11 e a PTAX gravada de 28/11 era R$ 5,5424 (~3,3% de diferença).
- **Moedas misturadas no mapa (28/11/2026, pedido do Gelson, a partir da revisão do Codex no PR #1475; **Conferido** em 28/11 no navegador local com Supabase simulado e em teste de unidade; **Não verificado** em produção):** o "menor preço" (célula verde e prévia da coluna Total, `melhorConvite`) não compara mais o número cru entre moedas: com todas as cotações na mesma moeda compara direto; misturadas, compara em R$ pelo câmbio do lote (`paraReais`); se alguma não converte (sem câmbio, ou RMB/CNY/EUR), **não aponta vencedor** e a prévia fica "—". A ordenação da coluna Total usa o mesmo critério (`valorOrdenavel`; sem conversão vai ao fim). Valores em RMB/CNY passam a aparecer com **¥** (`simboloMoeda`; antes saíam como US$, inclusive nas células de preço).
- **Aprovar:** cria **1 P.I. rascunho por vencedor** (`RASCUNHO-COTV-xxxx-n`, **sem Nº de cotação**), lança "Comprado" (+90 d, editável), pede a **Proforma** na tratativa **só em inglês** (30/11/2026, Gelson: o pedido saiu com as descrições em português; agora cada item usa o 1º bloco, em inglês, de `obs_vp`, e o cabeçalho do e-mail da tratativa também é só em inglês; botão **"Reenviar pedido de Proforma (EN)"** na aba P.I. do lote (não envia se algum item estiver sem descrição em inglês em "Obs. VerticalParts" ou com texto que pareça português; na aprovação o pedido também deixa de sair nesse caso e o aviso manda usar o botão; o reenvio relê o lote antes de gravar e avisa o fornecedor de que substitui o pedido anterior). **E-mail do pedido de Proforma em tabela (30/11/2026, Gelson):** os itens saem em HTML, em formato de planilha (Code · Description · Qty · Unit · Unit price · Total, com linha de TOTAL); o texto simples continua como reserva e como registro da tratativa. `send-email` já aceitava `html`; só o `email-envio-helper.js` passou a repassá-lo — **Conferido** no código; **Não verificado** com envio real — **Conferido** no código, 30/11/2026; **Não verificado** com envio real) e guarda em `lote.requisicoes`; **idempotente** por convite.
- **Quantidade "a definir"** (0, campo amarelo) **bloqueia o envio** ao fornecedor. **Dólar:** a resposta herda o dólar do dia por gatilho (`cambio_diario`); o dólar fixado no 1º envio fica no lote só como referência (ver a regra "sempre USD + PTAX" acima).
- Faixa de preço que **sobe** com a quantidade gera aviso (não bloqueia).
- **Descrição manual (11/11/2026, Gelson):** ao abrir o lote, a descrição técnica guardada do produto **não entra mais sozinha** no campo "Obs. VerticalParts"; o operador digita (ou usa o botão "descrição em inglês"). `aplicarDescricoesGuardadas` continua no store, sem chamador na tela. Itens que já tinham o texto preenchido antes da mudança **não foram alterados**. **Atualização (11/11/2026, mesmo dia):** o nome do produto vindo do Omie (ex.: "CINTA DE TRACAO PLANA 32KN LISA") **deixou de aparecer na linha do mapa**; fica gravado em `iv_cotacao_itens.descricao` e ainda alimenta o portal do fornecedor, o resumo de aprovação, o texto do pedido e a P.I. (**Não verificado** se o fornecedor precisa dele no portal). **Chinês fora da descrição técnica:** a janela e a IA geram só **inglês** (e o português interno); o campo `texto_zh` não é mais mostrado, salvo nem enviado ao fornecedor (colunas e textos antigos ficam no banco). **Continua com chinês** (decisão pendente): o portal do fornecedor (EN·PT·中文) (a mensagem do pedido de Proforma passou a ser só em inglês em 30/11/2026).
- **Portal do fornecedor: tela cheia, só inglês e certificado (11/11/2026, Gelson; *Não verificado* em produção, testado só com resposta simulada no navegador):** a página `/cotacao-varejo/<token>` ocupa 100% da largura (sem margens laterais), todos os textos, o CSV, os avisos e as mensagens de convite e de pedido de Proforma ficam **só em inglês** (saíram PT e 中文). A coluna **MOQ saiu de vez** do portal, do CSV e do mapa (aviso "abaixo do MOQ"); o valor antigo continua no banco e a resposta registrada por e-mail no Inbox ainda aceita `moq` (não mexido). No lugar entrou **Certificate**: o comprador marca a caixa da coluna **Certificado** do mapa (uma por item, entre os fornecedores e "Comprar") (`iv_cotacao_itens.exige_certificado`); no portal o item marcado mostra **"Attach certificate"** (PDF ou imagem, até 10 MB, bucket `engenharia`) e **só aceita o preço com o certificado anexado** (trava na tela e no servidor: a RPC `public_ivc_responder` recusa com `certificado_obrigatorio:<código>` e nada é gravado). O arquivo fica em `iv_cotacao_respostas.certificado_url/_nome` e o mapa mostra o link 📎 na célula do fornecedor. Migration `20261111180000_cotacoes_varejo_certificado.sql` (aditiva; recria `public_ivc_obter/_responder`). **Achado:** o certificado de uma resposta antiga (rodada anterior) não é exigido de novo se o fornecedor já tinha anexado; a trava só olha preço + ausência de arquivo.
- **Portal: um preço só e total automático (11/11/2026, Gelson; testado só com resposta simulada):** cada item tem **3 células de valor**: (1) **Unit price (moeda)**, onde o fornecedor digita o preço de UMA peça; (2) **Total (moeda)**, somente leitura, = preço unitário × a quantidade que pedimos (aparece "—" sem preço); (3) **Lead time (days)**. Saíram o "from" e o campo da quantidade mínima, as linhas 2 e 3 (faixas) e as colunas de faixa do CSV (agora `unit_price`); o preço sempre vai ao banco como faixa "a partir de 1". O banco e o mapa continuam aceitando até 6 faixas (respostas antigas e Inbox). **Achado:** ao reabrir uma resposta antiga com 2+ faixas, o portal mostra só a 1ª (com mínimo 1) e, ao reenviar, as demais são substituídas.
- **Foto removida de propósito (11/11/2026):** remover a foto do banco num item grava `foto_url`/`foto_url2` = `''` (texto vazio) só naquele item; `resolverFotos` não a traz de volta e o portal ignora o vazio. O banco de fotos do produto não é mexido. **Achado:** `''` é um marcador sem coluna própria; uma coluna "foto removida" seria mais limpa (exige migration).

- **Mensagem e arquivos do fornecedor no portal (19/11/2026, Gelson; em preparação, Não verificado):** o portal ganhou o bloco "Messages and files for VerticalParts" (texto + até 5 arquivos de 25 MB, bucket `engenharia`); entra nas Tratativas da RFQ com o selo "Portal do fornecedor" e avisa o comprador que criou o lote. Depende da migration `20261119140000_ivc_portal_mensagens_fornecedor.sql` (**ainda NÃO aplicada**, aguarda "Confirmo"): coluna `iv_cotacao_tratativas.origem` e RPCs `public_ivc_tratativas_listar/_tratativa_enviar`. **Migration aplicada em 19/11/2026 (Confirmo do Gelson; testada em transação desfeita: mensagem aceita, anexo fora do storage descartado, aviso ao comprador criado).** **Excel com fotos (19/11/2026, Gelson autorizou a biblioteca, Art. 18):** o portal ganhou "Download Excel (with photos)": `.xlsx` com a miniatura de cada item embutida, via ExcelJS 4.4.0 (cdnjs, carregado só quando se pede o Excel). O import aceita `.xlsx` e `.csv`, casando pela coluna `ref` (não pela posição) e ignorando as colunas `photo`/`photo_url`; o CSV continua disponível. Foto que não carrega (outro formato/host sem CORS) sai só com o link na coluna `photo_url`. Conferido em Node: ida e volta do .xlsx com imagem; **não testado no navegador com o portal real nem aberto no Excel**. **Ajuste de 19/11/2026 (achado pelo Gelson no Excel real):** com "ajustar largura das colunas" a coluna A encolhia ao tamanho da palavra `photo` e a foto, de tamanho fixo, cobria o `ref`. Agora o título da coluna A leva espaços no fim (o autoajuste não a encolhe), a foto é centrada na célula com proporção original e posição em EMU exato (o ExcelJS erra posição fracionada), e toda foto é convertida para JPEG de até 300 px (inclui `.webp`, que antes saía sem imagem). Conferido renderizando um .xlsx de teste no LibreOffice; **não reconferido no Excel do Gelson**. **Confirmado pelo Gelson em 19/11/2026:** as fotos do Excel saíram certas no COTV-0027. **CSV todo em inglês (19/11/2026, Gelson):** a coluna `description` do "Download spreadsheet (CSV)" passa a ser o texto técnico em inglês da VerticalParts (`obs_vp`; no COTV-0027 os 129 itens têm), com a descrição do cadastro em português só como reserva quando o item não tem texto em inglês; a unidade sai em inglês (`PC`→`pcs`, `UN`→`unit`, `PAR`/`PR`→`pair`, `M`→`m`, `KIT`→`kit`; sigla fora da lista segue como está). O import ignora `description` e `unit`, então a planilha preenchida continua voltando igual. **O Excel com fotos recebe a mesma regra** (descrição em inglês e unidades em inglês; conferido no arquivo real do COTV-0027, que antes saía com `Conjunto Esticador…`, `PC`, `M`, `UN`). O import do `.xlsx` também ignora `description` e `unit`.
- **Lote aberto / cesta (09/11/2026, Gelson):** o lote em `rascunho` fica aberto e **compartilhado entre compradores** até a cotação ser enviada; `adicionarItens` só aceita lote em rascunho, ignora produto já presente (a quantidade que estava no lote não é sobrescrita) e **a checagem do status não é atômica** (risco aceito: se outro comprador enviar o lote no mesmo instante, o item entra num lote fechado). O 1º envio por **e-mail, WhatsApp ou link** pergunta "quer mesmo fechar o lote agora?" e, ao enviar, o lote passa a `em_cotacao` e não aceita mais produtos. **"Copiar link" também pergunta e fecha o lote** (registra envio; decisão de 09/11/2026, o link passou a ser o canal real de envio), porque o portal recusa link de lote em rascunho (`public_ivc_obter`). **Decisão do Gelson (09/11/2026):** o link **fica como está** (a migration para abrir o link em modo só leitura durante o rascunho foi descartada, nada foi aplicado). Motivo: a cotação é com a China e o histórico completo precisa ficar no sistema (portal e Tratativas); o e-mail deixa de ser o canal de envio, e o Inbox com Outlook está em atualização à parte (módulo 1/16). **Conferido em 09/11/2026** por código e testes de unidade; **não testado com clique** criando/adicionando de verdade (o usuário local é `anon`, sem acesso às tabelas `iv_cotacao_*`).

### 7.10.7 Dados
`iv_cotacao_lotes` (**20**), `_itens` (**38**), `_convites` (**22**), `_respostas` (**41**), `_decisoes`, `_tratativas`, `_perguntas` (migrations de 21/12/2026); lê `iv_solicitacao_itens` (origem do vendedor); `produto_fotos` (766), `produto_descricoes_exportacao`, `fornecedor_avaliacoes`, `cambio_diario`; grava `pi_importacao` (rascunho) e `importacao_varejo_comprado`. Portal: RPCs `public_ivc_obter/_visualizado/_responder`. Envio de e-mail pelo helper existente (área blindada). IA: `https://copiloto.vpsistema.com/perguntar` (Copiloto da VPS; `mode: 'chat'` + `novaConversa: true` **reinicia a conversa da bolinha** de quem pediu).

### 7.10.8 Regras e armadilhas
- Convite ou item removido é **soft-delete** (`removido_em`); o token do convite é trocado por gatilho (o link morre) mas o histórico fica visível em modo leitura.
- O comentário de cabeçalho de `cotacoes-varejo.jsx` ainda diz que aprovar manda a Requisição ao Omie; **o comportamento atual é a P.I. em rascunho** (a tela diz "Nada vai ao Omie."). Texto velho, **achado**.
- Existem **duas avaliações de fornecedor**: `fornecedor_avaliacoes` (NPS 0–5, novo) e `fornecedores_avaliacoes` (nota única, tela Avaliações do cadastro). Não unificadas.
- Texto de IA **nunca** é confiado sem revisão do comprador; a ficha colada **não é guardada**.

**Mapa comparativo compacto (29/11/2026, pedido do Gelson a partir de prints da aba Comparar; desenho aprovado em protótipo `docs/superpowers/specs/2026-11-29-comparar-compacto-prototipo.html`; **Não verificado** no navegador — só compilação do JSX, renderização no servidor com dados de exemplo e testes da lógica):** a tabela da aba Comparar ficou em linha compacta (~64 px) em vez de ~265 px. **Fixas à esquerda:** Foto (miniatura com "+n"), Código, Descrição (2 linhas) e Qtd. pedida; **fixas à direita:** Comprar e Total. **Célula do fornecedor:** preço da faixa aplicada, prazo, número de faixas, campo de quantidade e ★, mais ícones 💬 (obs. do fornecedor), 📷 (fotos), 📎 (certificado), R2 (rodada) e ⚠ (vende a partir de N / preço sobe com a quantidade), todos com dica. **"detalhes ▾"** por linha abre faixas, histórico, fotos do fornecedor, obs. e a gestão de fotos e da "Obs. VerticalParts" do produto; o menu **⋯** guarda "Descrição em inglês", "Mover para outro lote" e "Remover do lote" (a lixeira e o ↪ saíram da coluna). **Filtros:** Todos, Sem decisão, Só com preço, Com obs. do fornecedor, Com aviso (`CVMapaCalc.FILTROS`/`itemPassa`). **Fornecedor sem preço em nenhum item fica recolhido** (caixa "recolher…" desmarcável) **só depois que algum outro já deu preço** (`convitesSemPreco`; antes de qualquer resposta todas as colunas aparecem). A faixa de preço, o menor preço, os totais, a prévia, a decisão e a gravação **não mudaram** (continuam em `CotacoesVarejoCalc`/`CotacoesVarejoStore`). O botão "★ comprar tudo" por fornecedor e a ordenação por coluna continuam. O total da linha mostra o detalhe por fornecedor só na dica (antes ficava escrito na célula).

**Ajuste de altura e menor preço (29/11/2026, pedido do Gelson; **Não verificado** no navegador — só compilação do JSX e testes da lógica):** (1) a linha passou a ~44 px por padrão (**Linhas: compactas**): foto de 32 px, descrição em 1 linha (texto inteiro na dica) e a célula do fornecedor numa linha só (preço · prazo à esquerda; quantidade, ★ e ícones à direita; coluna do fornecedor de 150 para 225 px). O botão **Linhas: compactas/confortáveis** volta à altura anterior (~64 px); a escolha fica guardada no navegador (`localStorage cvm_linhas`). (2) **Menor preço:** o fornecedor mais barato ganha o selo **menor** (além do verde); o botão **🏷** na coluna Comprar preenche a quantidade pedida do item nesse fornecedor e zera as quantidades dos outros (pede confirmação se o item já tinha decisão); o botão do topo **Menor preço nos sem decisão** faz o mesmo em todos os itens ainda sem decisão e com preço, com confirmação, sem tocar nos já decididos. A regra de "quem é o menor" é a mesma `melhorConvite` de antes (moeda/câmbio); o plano de quem recebe o quê é `CVMapaCalc.planoMenorPreco` (testado). Só preenche a tela; nada é gravado até **Salvar decisões**. **Colunas fixas (30/11/2026, print do Gelson; **Não verificado** no navegador):** as colunas fixas (Foto, Código, Descrição, Qtd. pedida, Comprar e Total) têm fundo **opaco** também nas linhas pares e no hover; antes o fundo translúcido da listra do app (`styles/app.css`) deixava o conteúdo dos fornecedores aparecer por baixo ao rolar para os lados.

**Ajustar o pedido já aprovado, baixar o pedido e "tenho o certificado" (02/12/2026, pedido da compradora do lote COTV-0027; no ar desde 02/12/2026 (PR #1487; complemento da planilha e do Inbox no PR seguinte); **Conferido** em 02/12/2026 com e2e no navegador contra dados simulados, testes de unidade e, no banco, a migration aplicada e testada; **Não verificado** com clique real em produção):**
- **Ajustar pedido aprovado:** em lote `aprovado`, quem tem a alçada `cotacoes-varejo.criar` vê o botão **Ajustar pedido aprovado**; ele libera só as células de quantidade por fornecedor (mudar quantidade ou trocar o fornecedor de um item = zerar um e digitar no outro). **Revisar e aplicar ajustes** salva as decisões, compara com as P.I. do lote (`CotacoesVarejoCalc.planoAjuste`, `CotacoesVarejoStore.planejarAjuste`) e abre uma janela com o que vai mudar antes de aplicar (`aplicarAjuste`): P.I. **atualizada** (só `PIStore.atualizarItensDeRascunhoDeLote`), **nova** (`criarRascunhoDeLote`) ou **excluída** (`removerRascunhoDeLote`). **Só mexe em P.I. ainda rascunho automático com número `RASCUNHO-…` e sem embarque**; P.I. confirmada é listada como "não será mexida" e o ajuste é manual nela. O "Comprado" antigo só é apagado quando o id foi guardado (`requisicoes[].comprado_ids`, lotes aprovados daqui em diante) ou quando há exatamente **uma** linha candidata (mesmo código e quantidade, origem manual, criada até 6 h da aprovação); senão o sistema avisa e o ajuste é manual em Importação Varejo › Comprado. A **Proforma** só é reenviada se a pessoa deixar marcado na janela (manda e-mail de verdade; texto "Updated order … replaces our previous request"); o registro do fornecedor fica com `proforma_desatualizada` até o reenvio. Fornecedor que saiu não recebe aviso automático (avisar pela tratativa). O ajuste fica em `lote.requisicoes[].ajustes` e em `vp_logs`. **`salvarDecisoes` agora recusa lote não aberto**, salvo `{ pedidoAprovado: true }` (antes só a tela impedia).
- **Baixar o pedido:** botões **Baixar Excel** e **Baixar PDF** no lote (qualquer status, com quantidades decididas; incluem o que está na tela mesmo sem salvar e avisam disso). `cotacoes-varejo-export.js` (`window.CotacoesVarejoExport`): Excel com aba "Geral" e uma aba por fornecedor, totais por moeda; PDF paisagem por fornecedor. Linhas vêm de `CotacoesVarejoCalc.linhasDoPedido`. **Fornecedor que respondeu mas não tem quantidade decidida** não gera linha de pedido; desde 11/12/2026 aparece como aviso na aba Geral (e no PDF) e ganha aba própria com o que ele cotou (quantidade pedida do lote, sem totais) (**Conferido** em 11/12/2026 no lote COTV-0027: Ningbo Senchen respondeu 129 itens com 0 quantidade e sumia do Excel; teste por clique real não feito).
- **Certificado "tenho o certificado":** no portal do fornecedor, item que exige certificado ganha a caixa **I have the certificate**; marcar abre o pop-up de compromisso em inglês e só **I agree** confirma. **Texto aprovado pelo Gelson em 02/12/2026** (texto exato): "By confirming that you possess the required certificate, you agree to provide it to VerticalParts. Please note that the purchase can only be finalized once the certificate has been received and validated. Failure to provide the certificate may result in the cancellation of your purchase, even if your quote has already been approved." O anexo continua possível e agora é **opcional**; vale "sinalizou" **ou** "anexou". O comprador vê "✔ cert." no mapa (verde, com o dia do aceite) e "✔ cert.*" (âmbar) quando não há aceite do portal.
  - **Planilha (02/12/2026):** CSV e Excel ganharam a coluna `has_certificate` (yes/no, só nos itens que exigem). Ao importar com `yes`, o portal **não marca sozinho**: abre o mesmo pop-up (lista os itens, se forem vários) e só "I agree" marca; "Cancel" deixa tudo desmarcado e avisa quantos ficaram sem. Regra pura em `CotacoesVarejoCalc.itensParaConfirmarCertificado`; a página `cotacao-varejo.html` passou a carregar `cotacoes-varejo-calc.js`.
  - **Inbox (02/12/2026):** na janela "Preço do e-mail → Cotação de Varejo" (`inbox-preco-varejo.jsx`), os itens que exigem certificado ganham a caixa **disse que tem**. Grava `tem_certificado = true` **sem** `compromisso_certificado_em` (é declaração por e-mail, sem o pop-up); desmarcar não apaga o que já estava marcado; item que exige e não vem marcado só gera aviso, não bloqueia. `send-email`, `read-inbox`, vínculo e soft-delete não foram alterados.
  - **Aceite formal depois do e-mail (02/12/2026, achado do Codex no PR #1489; **Conferido** num Postgres local descartável e em produção, em transação desfeita):** certificado declarado por e-mail (ou anterior ao aceite) **não vem marcado** no portal; a célula mostra "Declared by e-mail — tick the box above to confirm your commitment". Reenviar sem confirmar **não altera** o certificado (o portal omite o campo e o servidor mantém o declarado); marcar e aceitar o pop-up envia `tem_certificado = true` e o servidor **carimba o aceite** (`compromisso_certificado_em`) sempre que ele ainda não existe. `public_ivc_obter` passou a devolver `compromisso_certificado_em`. Migration `20261202110000_cotacoes_varejo_aceite_portal.sql` (só recria as duas funções; **aplicada em produção em 02/12/2026**, com "Confirmo" do Gelson, antes de publicar o portal novo; **Conferido** no banco: a função de leitura devolve o aceite, o reenvio sem o campo mantém o declarado sem carimbar, confirmar grava o aceite e a chave pública segue executando as duas funções). O rascunho guardado no navegador do fornecedor não desfaz a declaração do Inbox: ao restaurá-lo, o item declarado e não confirmado continua "declarado" (**Conferido** em 02/12/2026 por e2e).
  - **Medida por peça (02/12/2026, pedido da compradora; código pronto, migration `20261202120000` aplicada em produção em 03/12/2026 com "Confirmo" do Gelson e conferida no banco):** além da quantidade de peças (`quantidade_pedida`), o item do lote ganha `medida` e `medida_unidade` (opcionais; itens existentes ficam sem). Ex.: trilho de 4 m, 8 peças de 4 m = quantidade 8, medida 4 m. O comprador preenche no mapa (campo "× medida" + unidade abaixo da quantidade, mesma regra de quem edita quantidade); o portal mostra "8 pcs × 4 m each" e o fornecedor cota **por peça**; a planilha do portal ganhou as colunas `piece_size` e `piece_size_unit` (a importação lê por nome de coluna, planilhas antigas seguem valendo); o Excel/PDF do pedido, a Proforma e a descrição da P.I. rascunho carregam a medida. Total = preço por peça × peças. Não há conversão entre unidades (m, cm, mm, kg…): a unidade é só um rótulo.
  - **Unidade da quantidade × medida (03/12/2026, retorno da compradora; **Conferido** por e2e com Supabase simulado, sem clique real em produção):** a quantidade ganhou a sua unidade de **contagem** no mapa (seletor ao lado da quantidade: un, pç, par, kit, jg, cj, cx, pct, rol; grava `iv_cotacao_itens.unidade`, que já vinha do Omie), e a **medida** só mostra o seletor da unidade da medida (m, cm, mm, pol, kg, g, L, mL) quando há medida preenchida; com medida, o mapa e o portal mostram "= 32 m no total". Item vendido por unidade (ex.: microrruptor) fica sem medida. Sem mudança de banco.
  - **Reaproveitar cotação (03/12/2026, pedido da compradora; **Conferido** por testes unitários e e2e com Supabase simulado, sem clique real em produção):** botão "Reaproveitar cotação" no topo do lote (e um ícone de copiar na lista de lotes), para quem tem a alçada `cotacoes-varejo.criar` (a Andreia e os compradores), em lote de qualquer situação. Abre uma janela com todos os produtos do lote original: desmarcar os que não entram, ajustar a quantidade, dar nome e escolher se convida os mesmos fornecedores (marcado por padrão). Ao confirmar nasce um lote **novo**, em **rascunho**, com o próximo número da sequência (`COTV-` seguinte) e a observação "Reaproveitada da cotação COTV-xxxx". Copia o que descreve o produto (código, descrição, unidade, quantidade escolhida, medida por peça, exige certificado, descrição em inglês e fotos) e, se marcado, os fornecedores já cadastrados como convidados **novos** (link novo, sem enviar nada; fornecedor sem cadastro não é convidado). **Não vão:** preços, respostas, decisões, P.I., "comprado", tratativas e NPS do lote original, que não muda. Falha no meio apaga o lote novo. Depois de criado, é um rascunho comum (tirar produto, acrescentar da Importação Varejo, convidar mais fornecedores). Sem mudança de banco.
  - **Migration `20261202100000_cotacoes_varejo_tem_certificado.sql` (colunas `tem_certificado` e `compromisso_certificado_em`; recria `public_ivc_obter`/`public_ivc_responder`): aplicada em produção em 02/12/2026, com "Confirmo" do Gelson (**Conferido** no banco em 02/12/2026: colunas criadas, as 72 respostas que já tinham arquivo anexado passaram a contar como "tem certificado" sem data de aceite, funções executáveis pela chave pública). Teste em transação desfeita: sem sinalizar e sem anexo o servidor recusa (`certificado_obrigatorio`); sinalizando sem anexo aceita e grava a data; reenviar sem o campo mantém o aceite.**
- Testes: `cotacoes-varejo-calc.test.js` (plano de ajuste, "Comprado", linhas do pedido), `cotacoes-varejo-mapa-calc.test.js`, `cotacoes-varejo-store.test.js` (certificado por e-mail), e2e `cotacoes-varejo-ajuste-aprovado.spec.js` e `cotacao-varejo-certificado.spec.js` (caixa, pop-up e planilha). Não testado: aplicar o ajuste de verdade (grava P.I., "Comprado" e e-mail) e a janela do Inbox com e-mail real (só a gravação, com Supabase simulado).

### 7.10.9 Testes
`cotacoes-varejo-mapa-calc.test.js` (29/11/2026: resumo da célula, os cinco filtros e os fornecedores recolhíveis, inclusive o que tem decisão e nunca recolhe) e `cotacoes-varejo-calc.test.js` (faixas, preço na quantidade, ordem das faixas, a cesta: `itensParaAdicionar`, `loteAceitaItens`, e — 28/11/2026 — `totalDaLinha`: prévia, decisão dividida em faixas, decisão sem preço; `melhorConvite` com moedas misturadas, `valorOrdenavel`, `simboloMoeda` e — 29/11/2026 — `dataDaPtax`). `npm test` 1083/1083 em 09/11/2026. Não rodei o e2e. **Cenário:** *Dado* faixas 1–99 a US$ 10 e 100+ a US$ 8, *quando* compro 100, *então* o preço é US$ 8 (teste de `precoNaQuantidade`).

**Origem do vendedor (17/11/2026):** item que veio de uma solicitação mostra, abaixo da descrição, "Pedido de <vendedor> (SOL-xxxx, qtd)" (lido de `iv_solicitacao_itens.lote_item_id`; falha de leitura = sem selo). A quantidade pedida salva no `onBlur` agora avisa "Quantidade de X salva." **Achado (Conferido no banco em 17/11/2026):** salvar só com quantidade, sem fornecedor, já funcionava (COTV-0036: 2 itens, 10 un. cada, 0 convites); o que faltava era o aviso e a origem do pedido. **Não verificado** (selo depende da migration).

**Mover, devolver e renomear (19/11/2026, pedido do Gelson; código local, **Não verificado** em produção — a migration `20261119100000_cotacoes_mover_devolver_item.sql` ainda não foi aplicada, depende do "Confirmo"):** no lote em `rascunho`, o comprador (`cotacoes-varejo.criar`) tem por produto **↪ mover** (para outro lote em rascunho ou lote novo; produto repetido no destino soma a quantidade) e a lixeira passa a **devolver à fila de Solicitações** o produto que veio de pedido de vendedor (a solicitação volta de `alocada` para `em_analise`; antes o item ficava "alocado" para sempre). No cabeçalho, **✎ renomear** o lote (título até 80 letras; vale também em `em_cotacao`). Funções `iv_cotacao_mover_item` e `iv_cotacao_devolver_item` (exigem `iv_solicitacao_pode_tratar()`, só lote `rascunho`; nada é apagado, o histórico da solicitação registra `realocou`/`devolveu_fila`). Em lote já enviado ao fornecedor a lixeira continua só removendo o produto (`removerItem`). **Achado (Conferido no banco em 19/11/2026):** quem tem `compras.criar` (ex.: Guilherme, antes de a alçada ser retirada) é tratado como comprador por `iv_solicitacao_pode_solicitar`/cesta, mas só edita quantidade no lote com `cotacoes-varejo.criar`; o vendedor puro (`compras.solicitar`) informa a quantidade ao enviar a solicitação e a corrige em Pedidos › Solicitações até o comprador alocar.

**Vendedor edita a quantidade dos itens que pediu (19/11/2026, pedido do Gelson; código local, **Não verificado** em produção — migration `20261119120000_cotacoes_vendedor_edita_quantidade.sql` ainda não aplicada, depende do "Confirmo"):** quem não tem alçada de comprador passa a ver o campo "Qtd. pedida" editável **só nos produtos dele** e só com o lote em `rascunho` ou `em_cotacao`; o comprador (`cotacoes-varejo.criar`) edita qualquer um. "Produto dele" = todas as solicitações ligadas ao item são dele, ou item de cesta em lote criado por ele; produto somado de vários vendedores não é editável por vendedor. A tela pergunta ao banco quais itens liberar (`iv_cotacao_itens_editaveis`) e grava por `iv_cotacao_ajustar_quantidade`, que confere a regra de novo, acompanha a quantidade da solicitação e, com o lote já em cotação, **avisa o comprador** na Central de Notificações (o fornecedor já recebeu a quantidade antiga). **Limite (Conferido):** a política `vp_int_upd` de `iv_cotacao_itens` ainda aceita qualquer usuário ativo na API direta; a regra vale pela tela/RPC (issue #571).

### 7.10.10 Pendências e decisões
Não testados com clique real (Herdado): criar lote → convidar → responder pelo portal → aprovar → P.I./Proforma; IA com ficha colada; NPS gravando; importar planilha. **Já resolvidos desde 31/10/2026:** Excel de verdade (planilha do portal e "Baixar Excel/PDF" do pedido) e preço vindo por e-mail (janela "Preço do e-mail → Cotação de Varejo" do Inbox, `inbox-preco-varejo.jsx`, com confirmação da pessoa). Em aberto: unificar NPS com `fornecedores_avaliacoes`; modo da IA sem memória; guardar a ficha por produto; alerta de lote parado (há prazo só para as perguntas por item); foto do Omie.

**Perguntas por item aos fornecedores escolhidos (21/12/2026, pedido da Andreia da Importação; especificação abaixo e, depois dela, as fases A a B4 já implementadas):**
- **Origem:** duas specs da Andreia (envio seletivo; resposta do fornecedor), reduzidas ao que **ainda não existe** (convite por fornecedor, Tratativas, vínculo por Message-ID, "Extrair preço" e portal já cobrem o resto). Plano completo fora do repositório (sessão de 21/12/2026).
- **O que entra:** (1) checkbox por célula produto × fornecedor no mapa (desabilitado quando o fornecedor não cotou o item), "todos deste item" e "coluna do fornecedor"; (2) barra fixa "Perguntar aos selecionados (N)" e janela com os destinatários, **quem ficou de fora**, texto e anexo (acordeão com vários itens); (3) **uma mensagem por fornecedor** pela tratativa existente, citando os códigos dos itens, e **uma pergunta gravada por item × fornecedor**; (4) selo 💬 na célula (cinza aguardando, verde respondeu, vermelho preço divergente); (5) barra de pendências com prazo (verde < 3 dias, amarelo 3–7, vermelho > 7 — **valores da spec, não confirmados**, constante editável); (6) ações sobre a resposta: aplicar preço (com confirmação e histórico), confirmar certificado (reaproveita `tem_certificado`), **responder de volta só àquele fornecedor** e marcar resolvido.
- **Decisões da Andreia (21/12/2026):** a pergunta é **por item**; o aviso de resposta vai para **quem fez a pergunta**, não para quem abriu o lote; login do fornecedor **não é necessário**; a melhoria visual do mapa virá em documento à parte.
- **Regras:** resposta de um fornecedor **nunca** aparece para outro; reply-all do fornecedor não vaza; resposta **não** sobrescreve preço sem confirmação; preço extraído diferente do atual marca "divergente"; pergunta e resposta ficam registradas com data e hora (auditoria).
- **Fora (fase 2):** ID de conversa no assunto e caixa "não vinculada" nova (exigem mexer em `send-email`/`read-inbox`, área blindada; hoje valem Message-ID e o "Vincular" manual do Inbox), NLP, WhatsApp, follow-up automático.
- **Cenário:** *Dado* que o item X foi cotado por 4 fornecedores, *quando* marco 2 e envio a pergunta, *então* só esses 2 recebem, a janela mostra os 2 que ficaram de fora e a resposta de um não aparece no outro.
- **Fase A (21/12/2026; **Conferido** por teste de unidade; **Conferido** no banco em 21/12/2026):** arquivo `supabase/migrations/20261221100000_iv_cotacao_perguntas.sql` (**aplicado em produção em 21/12/2026**, com "Confirmo" do Gelson; nasce fechada, sem DELETE, texto e autor imutáveis; só com "Confirmo"); regras puras de prazo, selo, divergência, pendências e agrupamento por fornecedor em `cotacoes-varejo-calc.js`, com testes. **Fase B1 (21/12/2026; **Conferido** em navegador com Supabase simulado, e2e `cotacoes-varejo-perguntas-selecao.spec.js`; **Não verificado** em produção):** no mapa, quem tem a alçada `cotacoes-varejo.criar` e lote `em_cotacao` ou `aprovado` vê um checkbox por célula produto × fornecedor (desabilitado quando o fornecedor não cotou o item), "todos" por item, "perguntar" no cabeçalho de cada fornecedor (marca só quem deu preço, nos itens da lista filtrada) e a barra "Seleção ativa" com **Limpar seleção**. A seleção é da sessão (não vai para URL nem banco). O botão **Perguntar aos selecionados (N)** só aparece quando a janela de pergunta existir; hoje não aparece de propósito. Código em `cotacoes-varejo-selecao.jsx` (separado do mapa para facilitar o novo visual da Andreia). **Fase B2 (21/12/2026; **Conferido** em navegador com Supabase simulado, no mesmo e2e; **Não verificado** com envio real e no banco):** o botão **Perguntar aos selecionados (N)** abre a janela (`cotacoes-varejo-perguntar.jsx`): por item, quem recebe, **quem ficou de fora**, a pergunta (acordeão com vários itens; **todo item marcado precisa de texto**, mínimo 3 letras) e anexo (até 5 arquivos de 25 MB). O texto vai **em inglês, como digitado**. Envio em `cotacoes-varejo-perguntas-store.js`: confere a tabela **antes** de enviar (sem ela, nada sai), manda **1 mensagem por fornecedor** pela tratativa existente (`RFQVarejoStore.enviar`, e-mail em tabela Code/Description/Question; `send-email`/`read-inbox` não alterados) e só então grava 1 linha por item × fornecedor em `iv_cotacao_perguntas` com `criado_por` = quem perguntou. Se o registro falhar depois do e-mail, a janela diz que a mensagem **já saiu**. Fornecedor que dá erro não derruba os outros; o resultado de cada um aparece e a seleção limpa só os que deram certo. **Migration `20261221100000_iv_cotacao_perguntas.sql` aplicada em produção em 21/12/2026.** **Fase B3 (21/12/2026; **Conferido** em navegador com Supabase simulado, no mesmo e2e; **Não verificado** em produção e com dados reais):** o mapa lê `iv_cotacao_perguntas` do lote e mostra (a) o **selo 💬** em cada célula com pergunta aberta, com o estado mais urgente (cinza aguardando, verde respondeu, vermelho preço divergente; número quando há mais de uma) e a dica com os dias sem resposta; e (b) acima da tabela a **barra de pendências** ("N perguntas enviadas · M respondidas (K com preço divergente) · X aguardando há D dias ⚠️") com **Ver pendências**: lista as perguntas abertas da mais antiga para a mais nova, com prazo em cores (verde < 3 dias, amarelo 3 a 7, vermelho > 7, com o aviso "reenviar ou descartar"). Pergunta resolvida some. Código em `cotacoes-varejo-pendencias.jsx`; regras em `CotacoesVarejoCalc` (`seloDaCelula`, `listaPendencias`, `resumoPendencias`). **Decisão escrita:** se a leitura da tabela falhar (migration ainda não aplicada), o mapa fica sem selo e sem barra e o motivo vai para o console — recurso ainda desligado, não erro de gravação. **Nada marca "respondido" ou "divergente" ainda:** isso depende da B4. **Fase B4 (21/12/2026; **Conferido** em Postgres 16 local descartável (cenários da função, com asserções) e em navegador com Supabase simulado; **Não verificado** no banco de produção e com e-mail real):** (a) **detecção e aviso** — `iv_perguntas_conferir_respostas()` (migration `20261221110000`, **aplicada em 21/12/2026**) lê `emails_projeto` (só leitura, sem tocar na área blindada), `iv_cotacao_tratativas` e `iv_cotacao_respostas` e marca `respondido_em` quando há e-mail de entrada ligado ao fornecedor (`cotacao_varejo` + id do convite), mensagem do fornecedor no portal ou preço dele alterado depois da pergunta; grava `resposta_preco`, `resposta_email_id` e `divergente` (preço atual ≠ `preco_na_pergunta`, tolerância de 1 centavo) e cria **1 aviso por quem perguntou × fornecedor**, com link para a conversa. Cron de 10 em 10 minutos em arquivo separado (`20261221125000`, **aplicado em 21/12/2026**, job `iv-perguntas-conferir-respostas` ativo). **Limite aceito:** o e-mail é por fornecedor, não por item; uma resposta por e-mail marca como respondidas **todas** as perguntas abertas daquele fornecedor feitas antes dela. (b) **ações na barra de pendências** (por linha): **Abrir conversa**, **Ver e-mail no Inbox** (lá o "Extrair preço" já aplica o preço com confirmação e histórico e tem "disse que tem" para o certificado — o parser não foi duplicado), **Perguntar de novo / Reenviar / Responder de volta** (reabre a janela só com aquele item e fornecedor) e **Marcar resolvido** (grava só `resolvido_em/por`; nada é apagado); item que exige certificado mostra se o fornecedor já confirmou. O preço do momento é guardado no envio (`preco_na_pergunta`). **As 3 migrations de perguntas foram aplicadas em produção em 21/12/2026** (Confirmo do Gelson). **Conferido** no banco: tabela fechada (RLS e 3 políticas só para `authenticated`), função de conferência executável só pelo `service_role`, cron ativo, e um teste de fumaça da função com dado descartável, desfeito no fim (marcou 1 pergunta, 1 aviso para quem perguntou, sem repetir, trava do texto funcionando; nada ficou gravado). **Achado:** o papel `authenticated` ficou com DELETE/TRUNCATE na tabela nova (o Supabase concede tudo por padrão e a migration só soma `grant`); o DELETE é barrado pela RLS, o TRUNCATE não. **Corrigido em 21/12/2026** (Confirmo do Gelson): o arquivo da migration usa `revoke all ... from anon, authenticated` antes dos `grant`, e em produção a migration `iv_cotacao_perguntas_revoke_extras` deixou `authenticated` só com INSERT, SELECT e UPDATE (**Conferido** no banco; RLS, 3 políticas e o gatilho intactos; **Não verificado** com um login real de usuário). O mesmo excesso existe, desde antes, em todas as tabelas `iv_cotacao_*` (padrão do projeto; só relatado).

**Barra lateral do item — U1 (22/12/2026, UX pedida pela Andreia; **Conferido** em navegador com Supabase simulado, e2e `cotacoes-varejo-drawer.spec.js`, e testes de unidade da ordem; **Não verificado** em produção com o lote real de 129 itens):**
- **O que é:** no mapa, o botão **painel ▸** de cada item abre uma barra lateral (`cotacoes-varejo-drawer.jsx`, fecha com ESC, ✕ ou clique fora) com o resumo do item: **menor preço**, **menor prazo**, aviso de **empate técnico**, um cartão por fornecedor (do mais barato ao mais caro; dentro do empate, o menor prazo vem primeiro), a **observação do fornecedor em destaque**, o certificado (quando o item exige), as faixas/avisos de quantidade e as **perguntas abertas** do item, com o botão de perguntar àquele fornecedor.
- **Decisão:** a barra edita a **quantidade por fornecedor** pelos mesmos controles do mapa (`setQ`, "★ pedida" e **Escolher só este**, que zera os outros do item e pergunta antes de trocar uma decisão existente). Nada é gravado até **Salvar decisões**. A barra **não escolhe nada sozinha**.
- **Regra de ordem (`CotacoesVarejoCalc.ordenarCotacoesDoItem`):** preço ascendente; moedas diferentes comparam em R$ pela PTAX; sem câmbio a moeda estrangeira vai ao fim; **empate técnico = diferença de preço abaixo de 2%** (`TOLERANCIA_EMPATE_PCT`). **Esse 2% veio da conversa da Andreia e NÃO foi confirmado**; só muda a ordem dos cartões e um aviso.
- **Fica como estava:** a expansão **detalhes** (fotos, observação da VerticalParts, faixas) continua igual; a barra não a substitui. O estado da barra é de tela (não vai para a URL).
- **Descartado de propósito** (o material recebido veio de uma conversa com outra IA, sem conhecer o sistema): coluna "Sugestão" e pré-marcar quantidades; justificativa obrigatória ligada ao Gate de Compra (o gate é de avais, não da escolha do fornecedor); modal de revisão novo (já existe a janela "Aprovar"); filtros "Prazo longo" e "preço acima da última compra" (limites não definidos); o código e os caminhos do material.
- **U2 — filtro "Empate técnico" (22/12/2026; **Conferido** em teste de unidade e e2e):** novo botão entre os filtros do mapa. Deixa só os itens em que **dois ou mais fornecedores** têm preço com diferença abaixo de 2% (a mesma regra e o mesmo valor da barra lateral; moedas diferentes comparam em R$ pela PTAX, e sem PTAX não comparam). Quem não cotou não conta. O filtro vale para a foto das decisões salvas, como os outros. O 2% continua **não confirmado** pela Andreia.

### 7.10.11 Histórico
Criada em 16/10/2026 como "cotação antes da compra" e reformulada em 25/10/2026 (aprovar gera P.I.). Spec completa em `docs/superpowers/specs/2026-10-25-rfq-importacao-vencedor-pi/`. Mapa comparativo compacto em 29/11/2026 (ver 7.10.8).

---

## 7.11 Pedidos

### 7.11.1 O que é
**Resolvido em 29/11/2026** (decisão do Gelson; na `main`; **Não verificado** no navegador — só compilação, renderização com dados de exemplo e testes da regra): a tela tem a aba **Solicitações** dos vendedores (7.11.4) e mostra os **Pedidos de Compra do Omie**, separados em **Nacional** e **Importação**: número, fornecedor, itens, situação (pendente, parcial, recebido), datas e valor. Une as duas cópias já sincronizadas (PCP e Importação Varejo) por nº do pedido. Antes era um cadastro manual (`pedidos_acompanhamento`, **0 linhas** conferido em 29/11/2026). **Conferido** em `pedidos-acompanhamento.jsx`, `pedidos-acompanhamento-store.js` (`listarOmie`) e `pedidos-omie-calc.js`.

**Fora do escopo:** o Pedido de Compra do Omie (lido por 7.9); as compras internas do Almoxarifado (`pedidos_compra_varejo`, módulo 12); o "Pedido a Fornecedor" do Catálogo (7.8) e o RFQ de equipamento (4.3).

### 7.11.2 Rota e arquivos
Rota `pedidos-acompanhamento`; URL `/logistica/pedidos-acompanhamento[/Nacional|Importação]` (a aba vai na URL). Arquivos `pedidos-acompanhamento.jsx`, `-store.js` e a regra pura `pedidos-omie-calc.js` (`window.PedidosOmieCalc`). **Conferido.**

### 7.11.3 Perfil e acesso
Alçada de menu `pedidos-acompanhamento`; as abas Nacional e Importação não conferem alçada. Na aba Solicitações valem `compras.solicitar`/`compras.criar` (vendedor) e `compras.tratar_solicitacoes` ou `cotacoes-varejo.criar` (comprador), conferidas também pelas funções `iv_solicitacao_*` no banco; as tabelas `iv_solicitacao*` só dão `SELECT` a `authenticated`, por política. A tabela antiga `pedidos_acompanhamento` (cadastro manual, fora da tela) continua aberta ao público. **Conferido 31/12/2026 (código)** (migration).

### 7.11.4 O que a tela mostra
Cabeçalho "IMPORTAÇÃO · SUPRIMENTOS" / **Pedidos** / "Pedidos de compra lidos do Omie (PCP e Importação Varejo), separados em Nacional e Importação, e as solicitações dos vendedores."; abas **Solicitações**, **Nacional** e **Importação** (com contagem); aviso sobre como se separa Nacional × Importação; busca "Buscar por nº, fornecedor ou código do produto…" e filtro de situação (Pendente, Parcial, Recebido); tabela Nº pedido, Fornecedor (nome ou "Fornecedor Omie nº <código>", com "· não classificado" quando o Omie não diz se é do exterior), Itens (a dica lista código × quantidade), Situação, Data pedido, Previsão, Valor, Origem (PCP, Varejo ou as duas).

### 7.11.5 Botões e controles
Nas abas Nacional e Importação, só a busca e o filtro de situação (as ações da aba Solicitações estão em 7.11.10). **Sem** Novo, Editar e Excluir: o cadastro manual saiu da tela (`PEDIDOS_MANUAL_NA_TELA = false` em `pedidos-acompanhamento.jsx`; formulário e store continuam no código e voltam trocando a constante para `true`).

### 7.11.6 Comportamento
Pedido nas duas cópias aparece uma vez (vale o do PCP: valor e situação; os itens se unem por código). **Situação**: recebido = todos os itens receberam a quantidade; parcial = algum recebeu; pendente = nenhum. **Nacional × Importação:** `exterior = true` no cadastro do fornecedor no Omie (`importacao_varejo_fornecedor.fornecedor_exterior`) = Importação; senão Nacional, e sem essa informação o pedido fica em Nacional com o selo "não classificado". Valor só existe na cópia do PCP ("—" nos demais). Nada é gravado nem emite evento.

### 7.11.7 Dados
Lê `pcp_compras_itens`, `importacao_varejo_pedidos_hist` e `importacao_varejo_fornecedor` (paginado por `.range()` com ordem estável); não grava. Falha de leitura vira aviso na tela (não lista vazia). **Atenção (achado da revisão do PR #1479, 29/11/2026):** `importacao_varejo_pedidos_hist` tinha RLS ligada e **nenhuma política**, então o navegador lia 0 linhas sem erro e escondia os pedidos do varejo; a migration `20261129150000_pedidos_hist_leitura.sql` dá leitura a usuário autenticado e ativo (**vale só depois de aplicada no banco, com "Confirmo"**; sem ela a tela mostra só os pedidos do PCP). **Conferido** no banco (acesso de serviço, que ignora a RLS) em 29/11/2026: 41 pedidos no PCP e 80 no varejo, 4 em comum → **117 pedidos**; nome de fornecedor resolvido só para 3 de 21 fornecedores do PCP e 22 de 40 do varejo.

### 7.11.8 Regras e armadilhas
Três coisas se chamam "pedido" no sistema (esta tela, `pedidos_compra_varejo` e os pedidos de venda do PCP): confunde. **Limite:** o cadastro de fornecedores não tem o código do Omie, então muitos pedidos ficam "Nacional / não classificado" até o nome e o "exterior" dos demais fornecedores serem sincronizados. A situação do pedido que só existe na cópia do varejo é **derivada** das quantidades recebidas, não vem do Omie.

### 7.11.9 Testes
`pedidos-omie-calc.test.js` (união das cópias, situação, setor, valor e exterior) e `solicitacoes-compra-calc.test.js` (regras das solicitações). **Cenário:** *Dado* um pedido com fornecedor do exterior, *então* aparece na aba Importação com o nome; sem a informação, em Nacional com "não classificado".

### 7.11.10 Pendências e decisões
**Feito em 29/11/2026** (ver 7.11.1). Em aberto: sincronizar o nome e o "exterior" dos fornecedores que faltam (exige mudar a Edge Function de sincronização do Omie, com "Confirmo"); valor dos pedidos que só existem na cópia do varejo; itens abertos por pedido; mostrar os pedidos de compra feitos à mão se algum dia voltarem a ser necessários.

**Aba Solicitações (17/11/2026; na `main`, aplicação da migration em produção **Não verificada**; rota `/logistica/pedidos-acompanhamento/Solicitacoes`, aba padrão):** o vendedor envia em 7.9; aqui o **vendedor** acompanha as suas (editar/cancelar enquanto nada foi alocado; **corrigir e reenviar** se devolvida) e o **comprador** vê todas, marca itens e **aloca em cotação** (lote novo ou rascunho já aberto; produto repetido soma a quantidade), **devolve ao vendedor** (motivo obrigatório; vendedor recebe aviso) e **realoca** enquanto o lote for rascunho. Status: enviada → em análise → alocada | devolvida | cancelada. Dados: `iv_solicitacoes`, `iv_solicitacao_itens`, `iv_solicitacao_hist` (tabelas **fechadas**; só as funções `iv_solicitacao_*` gravam e conferem alçada). Aviso ao comprador na Central de Notificações. Arquivos: `solicitacoes-compra-calc.js` (regras, com teste), `-store.js`, `solicitacoes-compra.jsx`. As abas Nacional e Importação (planilha manual) **não mudaram**. Limite: a RLS isola por `solicitante_email` só para quem fala pelo app autenticado (depende da #571 para o resto). **Não verificado** em produção (só a regra pura tem teste).

### 7.11.11 Histórico
Citada no menu desde a primeira organização de Suprimentos (**Herdado**). 1 pedido em produção.

---

## 7.12 Embarques Aéreo

> **Status: VERSÃO 1 na `main` desde 04/12/2026** (**Conferido 31/12/2026 (código)**: arquivos, rota e menu presentes). Spec de 03/12/2026 (método Specify → Clarify → Plan → Tasks, Art. 37); banco aplicado conforme o registro de 03/12/2026 (tabela, ligação com P.I., guarda de valores, vínculo de fornecedores). **Verificado (04/12/2026):** 24 testes de unidade da regra, 2 cenários e2e num Chromium real (Courier e Formal) e um roteiro manual com **dados fictícios interceptados** (25 verificações: lista, P.I., pagamentos, aviso do limite, cotações, histórico de ETA, PATCH e POST). **NÃO verificado:** gravação real no banco com usuário autenticado (RLS, guarda de valores), upload real de anexo e uso por pessoa da equipe.

### 7.12.1 O que é
Tela nova, **independente de 7.5**, para os embarques de importação **aérea**, em dois regimes: **Formal** e **Courier**. **Decisão do Gelson (03/12/2026): não tocar no marítimo**; por isso a tela tem **tabela própria** (`embarques_aereos`) e nenhum arquivo da 7.5 muda. A importação aérea formal segue "praticamente o mesmo fluxo documental e operacional" da marítima, **sem contêiner, devolução de equipamento nem free time**.

**Regras respondidas pelo time de Compras (03/12/2026) — selo: Informado, Não verificado com o despachante:**
- **Courier = importação simplificada para compras abaixo de USD 3.000.** Contratam a transportadora (DHL, FedEx etc.); depois de contratar, gera-se o **AWB**, que identifica e rastreia a encomenda como o BL. **Não geram documentos de desembaraço nem DUIMP**: a transportadora entrega direto na Vertical. A Vertical **paga à transportadora**, e na entrega o volume já vem **com os tributos calculados** (a equipe citou II 60% e ICMS 17%; **o sistema não calcula nenhum tributo**, só registra o valor pago).
- **Formal = o mesmo processo do marítimo** (documentos, nacionalização, despachante, estimativa de custos e numerário), **sem contêiner, devolução de equipamento nem free time**. As seis etapas do marítimo (Pagamento, Produção, Embarque, Desembaraço, Entrega, Concluído) **valem só para o Formal**.
- **P.I. vinculada ao embarque** (histórico, rastreabilidade, controle). Em regra **uma P.I. por embarque**. A P.I. aérea **"já nasce" aérea**: são peças e pedidos urgentes (ver decisão F em 7.12.10).
- **Cotação do frete simplificada, na versão 1:** a equipe cota **no site da transportadora** (em regra com **3**) informando peso, cubagem e nº de volumes; o sistema só **registra e compara**: transportadora, **data da cotação**, **valor**, **ETA**, **observações** (e anexo, se houver). Sem limite de quatro como no marítimo. A contratação é decidida pela equipe.
- **Transportadoras não estão cadastradas** e o time **aceita cadastrá-las** em Cadastros › Fornecedores, na categoria **"Transportador"** (já existe).
- **Aviso de chegada:** hoje vem por **e-mail da própria transportadora**, e a equipe acompanha o rastreio pelo **AWB**. Nada automático na versão 1.
- **Na lista basta ver:** AWB, transportadora, ETA e etapa.
- **Alçada: sem conferência**, como no marítimo (decisão do Gelson, 03/12/2026, "Confirmo sem alçada").
- **Terrestre fora de escopo.**

**Pedido de uso futuro (respondido pelo time):** os embarques aéreos são **majoritariamente peças de reposição**, então **não** entram na Evolução dos Equipamentos (obras), mas **a Importação Varejo e o Almoxarifado devem mostrar os itens e a data provável de chegada**. Isso é a **fase 2** (7.12.10): não faz parte da versão 1.

**Fora do escopo (versão 1):** qualquer mudança no marítimo (7.5, 7.6, `embarques_importacao`, `embarques`); rastreio por API (AfterShip, FlightAware) e aviso automático de chegada; **cálculo** de tributos, peso cubado ou taxável (a transportadora calcula); a leitura dos embarques aéreos pela **Importação Varejo e pelo Almoxarifado (fase 2)**; a **Evolução dos Equipamentos** e a Linha do Tempo (o time disse que **não** precisa); Painel (7.1); eventos de fluxo (`EMBARQUE_*`) e Prazos & Pendências; carga mista aérea + marítima.

### 7.12.2 Rota e arquivos
- Rota `embarques-aereo`; URL `/gestao-importacao/embarques-aereo[/<aba>]`, aba na URL (`useRouteTab`). Item de menu **"Embarques Aéreo"** (ícone `send`) logo depois de "Embarques", no grupo "Suprimentos & Importação" (por isso **não** foi preciso mexer em `colaboradores-admin-store.js`: o menu é por grupo alocado). **Limite:** o formulário abre por clique, não pela URL (F5 volta à lista), como no marítimo.
- Arquivos novos (Art. 21): `src/embarques-aereo.jsx` (`window.EmbarquesAereoPage`: lista, cartões, formulário, P.I., pagamentos, histórico), `src/embarques-aereo-frete.jsx` (`window.EAFreteCotacoes`), `src/embarques-aereo-store.js` (`window.EmbarquesAereoStore`), `src/embarques-aereo-calc.js` (`window.EmbAereoCalc`, regra pura). **Acréscimos** (nenhuma linha removida) em `router.js` (`KNOWN_ROUTES`), `shell.jsx` (menu e `BREADCRUMB_MAP`), `app.jsx` (título e `case`), `index.html` (scripts e `?v=`), `docs/MAPA_DE_ROTAS.md` (regerado: 94 rotas, 0 inconsistência). **Reuso por leitura, sem editar:** `PIField`/`PIInput`/`PISelect` (de `pi.jsx`), `PIStore.calcValorQuitado`, `RolagensCalc.registrarMudancaEta`, `CadastrosFornecedoresStore.listarAtivos`. **Nenhum arquivo do marítimo foi alterado.** **Conferido** (04/12/2026).

### 7.12.3 Perfil e acesso
**Sem conferência de alçada**, igual à tela marítima (**decisão do Gelson, 03/12/2026: "Confirmo sem alçada"**). A tabela nasce **fechada à chave pública**: só usuário **logado e ativo** (`vp_usuario_ativo()`) lê e grava; não confere `ver`/`criar`/`editar`/`excluir`. **Diferença consciente em relação ao marítimo:** a tabela marítima também está aberta ao público (PC-6); a nova não. **Conferido no banco em 03/12/2026:** os 11 perfis com `ver` em `embarques-importacao` têm sessão em `auth.users`, então nenhum fica sem acesso; **perfil ativo sem sessão nativa (acesso pela chave pública) não vê o aéreo** até entrar pelo portal. Quem controla o item de menu continua sendo o grupo "Suprimentos & Importação" (alocação de menu), como hoje.

### 7.12.4 O que a tela mostra
**Lista** com busca e filtro de regime (Formal, Courier) e de etapa. Cada cartão mostra, de relance: **AWB, transportadora, ETA e etapa** (a equipe disse que, por ora, basta isso), com o regime e a P.I.

**Formulário no Formal** — as sete abas do marítimo, **sem** contêiner nem free time:
- **Identificação:** nome, **Regime**, status da etapa, P.I. vinculada (Nº, status, valor) e Nº da cotação.
- **Pagamentos:** total, pago e "falta pagar" por P.I. (`calcValorQuitado`).
- **Frete aéreo:** cotações (abaixo).
- **Embarque:** **AWB**, companhia aérea, nº do voo, aeroportos de origem e destino (código IATA de 3 letras), data de carregamento, **ETD** e **ETA** (original, atual, histórico de alterações), **presença de carga** (chegada real), **peso bruto, cubagem e nº de volumes** (informativos).
- **Aduaneiro:** ref. despachante, DUIMP, data de registro, canal (Verde, Amarelo, Vermelho, Cinza), custos/estimativa, conferência.
- **Faturamento:** empresa de desembaraço, valores, notas fiscais.
- **Entrega:** data limite, local, data de entrega, observações.

**Formulário no Courier** — fluxo curto, **sem Aduaneiro e sem Faturamento** (não há desembaraço): **Identificação**, **Pagamentos** (da P.I.), **Frete aéreo** (cotações e o **valor pago à transportadora**, que já inclui os tributos), **Embarque** (AWB, transportadora, ETA, peso, cubagem, volumes) e **Entrega** (data de entrega, observações). Etapas do courier: **Cotação → Contratado → Em trânsito → Entregue** (**suposição minha**, a equipe só definiu as etapas do Formal; decisão E).

**Cotações de frete (os dois regimes):** lista simples, sem limite de quatro: **transportadora** (do Cadastro, categoria "Transportador", com "mostrar todos" como no marítimo), **data da cotação**, **valor** e moeda, **ETA**, **observações**, anexo opcional e a marca **"Contratada"** (uma só); a contratada preenche transportadora, valor e moeda do embarque ao salvar. **Alerta (não bloqueia):** Courier com a P.I. acima de **USD 3.000**, porque o time usa courier só abaixo desse valor.

### 7.12.5 Botões e controles
Novo embarque, Editar, Arquivar/Desarquivar (só "Concluído"), **Excluir (soft)**; no formulário Cancelar, Salvar, "Registrar alteração" de ETD/ETA; na aba Frete, "Nova cotação", anexar, marcar vencedora. **Sem** envio de e-mail na versão 1 (as cotações são digitadas).

### 7.12.6 Comportamento
- **Regime** define as abas e as etapas (formal: seis; courier: quatro). Mudar o regime de um embarque salvo muda o conjunto de abas; **não** apaga dados já gravados.
- Uma única cotação "contratada" (clicar de novo desmarca); com contratada, transportadora, valor e moeda do embarque refletem ela.
- **Alerta do limite:** Courier com valor da P.I. acima de USD 3.000 mostra aviso amarelo; só avisa, nunca bloqueia (a decisão é da equipe).
- ETD/ETA: a mudança em embarque salvo grava no histórico; `RolagensCalc` só **avisa**.
- **Presença de carga = chegada real** (mesma decisão da 7.5.8).
- **Não há** cálculo de peso cubado, de taxável nem de tributos.
- Erro de gravação vira aviso na tela (Art. 9).

### 7.12.7 Dados
- **Grava:** `embarques_aereos` (`20261203100000_embarques_aereos.sql`). **Nasce fechada** (RLS, sem política para a chave pública); soft-delete (`excluido_em`/`excluido_por`), sem DELETE; trigger que impede trocar `id`/`created_at` e exige `excluir` para marcar exclusão.
- **Vínculo com a P.I. (desde 10/12/2026 feito só na tela de P.I., 7.2; decisão F em 7.12.10):** a primeira migration guardava `pi_ids uuid[]` no embarque (**Opção 1**), **sem integridade**: a P.I. é apagada fisicamente (`PIStore.excluir`) e o id ficaria solto (**achado do Codex no PR #1495, procedia**). **Corrigido e APLICADO em 03/12/2026** (`20261203110000_embarques_aereos_integridade.sql`, "Confirmo migration" do Gelson): a coluna `pi_ids` foi removida (tabela vazia) e o vínculo é a tabela `embarques_aereos_pi` com chave estrangeira `ON DELETE RESTRICT` (a P.I. vinculada não pode ser apagada; o erro na tela de P.I. será a mensagem do banco; `pi_importacao` não mudou). **Conferido** no banco: sem a coluna, RLS ligada, 3 políticas só para `authenticated`, privilégios SELECT/INSERT/DELETE, FK `restrict`. A **Opção 2** (`pi_importacao.modalidade`) segue pendente; **não escrevi essa migration**.
- **Guarda de valores (achado do Codex, procede):** `embarques_aereos` tem valores em R$ (`valor_pago_rs`, `valor_frete`, `custos_estimativa_rs`, faturamento) e **não estava** em `vp_valores_regra` como o marítimo (`mista`, etiqueta `embarques-importacao.valores_embarque`). A mesma migration a incluiu, com a mesma regra (`mista`) e a mesma etiqueta do marítimo, e criou o gatilho `vp_valores_guarda`. **APLICADA em 03/12/2026 e Conferida** no banco (regra e gatilho ativos). **Não testado** gravar valor com um usuário sem a liberação de valores.
- **Lê:** `pi_importacao`, `fornecedores` (transportadora, categoria "Transportador"; empresa de desembaraço; `on delete restrict`), Storage `engenharia` (anexos). **Não doa** para nenhuma outra tela na versão 1 (a Importação Varejo e o Almoxarifado são a fase 2).
- **Cadastro de Fornecedores (Art. 16, área blindada) — AUTORIZADO pelo Gelson em 03/12/2026** ("cadastro vinculado e continua valendo, fornecedor com alguma transação não pode mais sair"): a função `cadastro_vinculos` passa a contar o embarque aéreo (transportadora, empresa de desembaraço ou cotação de frete, **inclusive os excluídos**). Mudança **só de acréscimo** (um bloco no ramo `fornecedor`), em `20261203100100_cadastro_vinculos_embarques_aereos.sql`; a versão de produção foi **conferida** igual à do repositório (22 fontes, 03/12/2026). Os gatilhos `trg_fornecedores_bloquear_exclusao` e a chave estrangeira `restrict` seguem valendo. O cabeçalho da migration registra a aplicação autorizada pelo Gelson em 03/12/2026 ("Confirmo migration").

### 7.12.8 Regras e armadilhas
- Não confundir com o `tipo_frete` "Aéreo" do formulário marítimo (7.5.4): continua sendo só um rótulo, **sem efeito**, e **nenhum dos 13 embarques existentes o usa** (conferido: "Marítimo" ou vazio). Não é alterado.
- Os embarques aéreos **não aparecem** no Rastreio Marítimo, na Evolução nem na Importação Varejo até cada um ser religado. Em Compras: pendentes e a caminho (7.1) **aparecem**.
- Alíquotas do courier mudam por norma: por isso a versão 1 só registra o valor.

### 7.12.9 Testes
`src/embarques-aereo-calc.test.js` (24: etapas e abas por regime, aba inválida cai em Identificação, troca de regime sem etapa inválida, IATA, uma só contratada, normalização de cotações do banco, menor valor por moeda, limite de USD 3.000, avisos de vínculo, validação, payload sem apagar dado do outro regime, datas e moeda, e — achados do Codex no PR #1497, corrigidos — valor com lixo no fim (`123abc`) rejeitado em vez de salvo como `123`, e nº de volumes fracionado rejeitado em vez de arredondado em silêncio); `e2e/embarques-aereo.spec.js` (2: Courier sem Aduaneiro/Faturamento, etapas, cinco cotações sem limite, uma só contratada, campo de valor pago, aba Embarque sem voo, URL da aba; Formal com sete abas, IATA que normaliza, validação do nome sem gravar). **Conferido** em 04/12/2026: `npm test` 1.372 de 1.372, lint limpo, `check-cache-bust` ok; e2e rodado com config temporário fora do repositório (o sandbox tem o Chromium 1243, não o 1194). **Verificação manual** com respostas fictícias interceptadas: 25 de 25 (o cartão mostra AWB, transportadora, ETA, P.I. e frete; aviso do limite; pagamentos pago/falta; "menor valor"; PATCH com historico_eta 10/12 → 14/12 e sem `pi_ids`; POST com regime e etapa; ligação com a P.I. na tabela própria). **Não testado:** gravação real com usuário autenticado e a guarda de valores; anexo real.
**Cenários de aceitação:** *Dado* um embarque Courier, *então* não há abas Aduaneiro nem Faturamento e as etapas são Cotação, Contratado, Em trânsito e Entregue (e2e). *Dado* um embarque Formal, *então* há as sete abas, sem contêiner nem free time (e2e). *Dado* 3 cotações, *quando* marco uma como contratada e depois outra, *então* só a última fica contratada e o frete do embarque a reflete (unidade e e2e). *Dado* um Courier cuja P.I. passa de USD 3.000, *então* aparece o aviso e o salvar continua permitido (unidade e roteiro manual). *Dado* um fornecedor usado como transportadora num embarque aéreo (mesmo excluído), *então* o cadastro mostra o vínculo e não permite excluí-lo (**não testado**: depende de dado real). *Dado* um embarque marítimo existente, *então* nada nele muda (nenhum arquivo marítimo foi alterado; o e2e de fumaça abre as telas).

### 7.12.10 Pendências e decisões
- **Vínculo com P.I. só na tela de P.I. (10/12/2026, pedido do Gelson; reverte o "a tela de P.I. não muda" de 03/12):** o formulário do embarque aéreo (aba Identificação) passou a **listar só em leitura** as P.I. vinculadas, com link para a tela de P.I.; sem busca nem "Vincular". `criar`/`atualizar` do store **não mexem mais em vínculos** (antes `sincronizarVinculos` apagaria as ligações a cada salvar). A aba Pagamentos continua lendo as P.I. vinculadas. Pendência opcional: trigger no banco para impedir P.I. em marítimo e aéreo ao mesmo tempo (exige migration e "Confirmo", Art. 14).
**Respostas do time de Compras (03/12/2026):** incorporadas em 7.12.1 e 7.12.4. **Decisões do Gelson (03/12/2026):** tela e tabela próprias, sem tocar no marítimo; **sem alçada**; **cadastro de Fornecedores vinculado** (fornecedor com transação não sai mais).
**Decisões que ainda dependem do Gelson:**
- **F) P.I. aérea ("já nasce aérea") — na prática resolvida em 10/12/2026** (o vínculo passou para a tela de P.I., com um select único por modalidade, sem coluna `modalidade`): **Opção 1** (recomendada para a versão 1) — o embarque aéreo escolhe a P.I. numa lista e a P.I. **não muda**; risco: alguém vincular uma P.I. aérea a um embarque marítimo pelo campo "embarque" da tela de P.I. (só o lado aéreo avisa). **Opção 2** — a P.I. ganha `modalidade` (padrão Marítima) escolhida na criação; o campo de vínculo da P.I. passa a listar só os embarques da mesma modalidade. Mexe na **tela e na tabela de P.I. (7.2, não no marítimo)**, é mais fiel ao que o time descreve e prepara a fase 2, mas amplia o escopo.
- **E) Etapas do Courier:** Cotação → Contratado → Em trânsito → Entregue é suposição minha.
**Fase 2 — Importação Varejo, Separação e Almoxarifado leem o aéreo (EM ESPECIFICAÇÃO, 04/12/2026: só Specify e Clarify; nenhum código nem migration).** A versão 1 foi testada e aprovada pelo Gelson em 04/12/2026 ("testado e aprovado, pode ir pra fase 2").

*Specify — o que o time pediu (resposta 14, 03/12/2026):* os embarques aéreos são majoritariamente **peças de reposição**; não entram na Evolução de obras, mas a **Importação Varejo** e o **Almoxarifado** devem **visualizar os itens e a data provável de chegada**.

*Fatos que mudam o desenho (Conferido em 04/12/2026, código e banco, só leitura):*
- A view `importacao_varejo_a_caminho` liga a P.I. ao embarque **só** por `pi_importacao.embarque_id` → `embarques_importacao` (etapa → estágio: Embarque/Desembaraço/Entrega = a caminho; Concluído = chegou, falta a nota; o resto = comprado/P.I.; ETA = `eta_santos`). Uma P.I. aérea (vínculo por `embarques_aereos_pi`) tem `embarque_id` vazio e **fica para sempre em "comprado (P.I.)"**, mesmo com a carga em trânsito ou entregue.
- Essa view tem **três leitores**: a tela da Importação Varejo (direto e por `iv_compras_carga()`) e `estoque_separacao_chegadas` (fila de separação do hub e do celular: "o que está por chegar e a data prevista"). Mudar a view dá o aéreo às três de uma vez, **inclusive ao celular**.
- O **Almoxarifado** (aba Estoque, Reposição, Necessidade) **não** usa essa view: o "a caminho" dele vem de `pcp_compras_itens` (pedidos de compra do Omie, `data_previsao`) e ele só lista os `pcp_produtos` ativos (156).
- Dos **306** códigos que aparecem em P.I. não canceladas, **301** estão no catálogo da Importação Varejo e só **8** no PCP (e esses 8 também estão no varejo). Logo, o Almoxarifado atual **mal mostraria** itens aéreos (peças de reposição quase não são itens do PCP).
- A posição de compra da Importação Varejo soma os três estágios (`caminhoTotal`); mover uma P.I. aérea de "comprado" para "a caminho" **não deveria** mudar a quantidade sugerida de compra, só o rótulo e os filtros. **Não verificado** (a conferir no Analyze, antes de qualquer código).

*Requisitos (rascunho, sujeitos às respostas abaixo):* FR01 a view passa a reconhecer o embarque aéreo (não excluído) de uma P.I. e usar a etapa e o ETA dele; FR02 etapa aérea → estágio (tabela a confirmar); FR03 data mostrada = ETA atual, e "chegou" quando houver chegada real; FR04 o modal "por chegar" da Importação Varejo indica "✈ Aéreo" (AWB e regime); FR05 Almoxarifado conforme a resposta 1; **não muda:** nada do marítimo (embarque, tela, view para P.I. marítima), nem a conta de sugestão de compra. **Fora do escopo:** Evolução dos Equipamentos; cálculo de Reposição/Necessidade (se a resposta 2 for "só mostrar"); qualquer alteração em `pi_importacao`.

*Clarify — perguntas numeradas (cada uma com a minha recomendação):*
1. **Almoxarifado: qual tela e quais itens?** O Almoxarifado de hoje lista só o cadastro do PCP, onde há 8 dos 306 códigos. Quando o time diz "Almoxarifado", abre qual tela para ver o que está chegando, e para quais produtos (os de varejo)? *Recomendo:* entregar primeiro pela view (Importação Varejo e Separação cobrem 301 de 306 códigos) e decidir o Almoxarifado depois de ver o que a equipe realmente abre.
2. **O aéreo entra na conta de Reposição/Necessidade do Almoxarifado?** Risco de contar em dobro quando o mesmo item já tem pedido de compra no Omie. *Recomendo:* só **mostrar**, sem entrar na conta, nesta fase.
3. **Etapa → estágio.** Formal igual ao marítimo. Courier: Cotação e Contratado = comprado; **Em trânsito = a caminho**; **Entregue = chegou, falta a nota**. Confirma? (Para o time: no courier a nota de importação também é lançada no Omie depois da entrega?)
4. **Data.** Mostrar o **ETA atual** do embarque aéreo; com a presença de carga (formal) preenchida, mostrar "chegou em dd/mm". O courier não tem presença de carga: usar a **data de entrega**. Confirma?
5. **P.I. ligada a embarque marítimo e aéreo ao mesmo tempo** (a tela aérea avisa, mas permite). Qual vale? *Recomendo:* o **marítimo prevalece**, para nada mudar no que já existe.
6. **Separação e celular.** Como a view é compartilhada, o item aéreo passa a aparecer também na fila de separação (hub e celular, `estoque_separacao_chegadas`). É isso que querem, ou só a Importação Varejo? *Recomendo:* sim, é o que o almoxarife precisa para saber o que está chegando.

*Próximos passos (Art. 37):* respostas → Plan (a mudança é **uma view compartilhada por 3 leitores**: migration só com "Confirmo", partindo da definição **viva** do banco, conferida em 04/12/2026) → Tasks → Analyze → Implement.

**Pedido do Gelson (04/12/2026), a registrar: "quando possível, utilizar tecnologia Rust".** *Avaliação para a fase 2:* **não se aplica**: o trabalho é uma view em SQL e ajustes de tela em JSX, sem lógica pura nova. *Fatos (Conferido em 04/12/2026):* o sandbox tem `rustc`/`cargo` 1.97, mas só o alvo `x86_64-unknown-linux-gnu` (sem `wasm32`, sem `wasm-pack` nem `wasm-bindgen`); o CI usa só Node (`setup-node`), sem Rust; o projeto não tem etapa de build, exceto os bundles de PDF (`pdf-bundle/`, arquivo gerado e **versionado**, que o CI confere). *Consequência:* Rust no navegador ou numa Edge Function significa **WebAssembly**, ou seja, uma cadeia de build nova (alvo wasm, ferramenta, CI), e o **Art. 18 exige justificativa escrita e confirmação** para isso. *Onde faria sentido (hipótese, **Não verificado**):* motores puros pesados (`*-calc.js` com muitos itens, como sugestão de estoque, Necessidade, Reposição), compilados para WASM com o mesmo teste de unidade. *Registro permanente:* **emenda de 04/12/2026 ao Art. 18 do `CLAUDE.md`**, aprovada pelo Gelson ("Confirmo alterar o CLAUDE.md com este texto"); o texto da regra mora lá, não se repete aqui (Art. 44).
**Tarefas da versão 1** (cada uma verificável):
- T001 Decidir F; aplicar as migrations (tabela e vínculo de fornecedores, mais a da P.I. se for a Opção 2), com **"Confirmo"** sobre o texto, e conferir colunas, RLS, políticas e a função no banco.
- T002 `embarques-aereo-calc.js` + testes. **Feito (04/12/2026).**
- T003 `embarques-aereo-store.js` (lista, criar, atualizar com erro explícito, arquivar, excluir soft). **Feito**; não exercitado contra o banco real.
- T004 Rota, menu e `app.jsx` (só acréscimos); `?v=` e mapa de rotas. **Feito.**
- T005 Tela: lista + formulários Formal e Courier. **Feito.**
- T006 Cotações de frete (registro, contratada, alerta de USD 3.000). **Feito.**
- T007 Abrir a tela no navegador e rodar `npm test`, o cache-bust e o e2e. **Feito** (ver 7.12.9); falta o e2e completo do CI no PR.
- T008 Atualizar este documento e `npm run rag` (**feito**); ajuda do "?" e tutorial **deixaram de ser exigidos** (projeto descontinuado em 26/12/2026, Art. 46).
**Analyze (a fazer antes do código):** conferir o que o `vp_valores_guarda` faz em `embarques_importacao` e decidir se a tabela nova deve ter essa guarda (guarda valores monetários).

### 7.12.11 Histórico
Especificada em 03/12/2026 e implementada (versão 1) em 04/12/2026, hoje na `main`; o vínculo com a P.I. passou para a tela de P.I. em 10/12/2026. Ver PC-11.

---

## Parte comum de Suprimentos & Importação

### PC-1 Mapa de ligações
- **Entra:** Cotação/Precificação/Proposta (4 e 5) → compra liberada (avais, 5.3/6.2) → **P.I.** (7.2). Estoque, vendas e NF do Omie → **Importação Varejo** (7.9). Cadastro de Fornecedores (3.2) → convites (7.10), P.I., Embarques (7.5 e 7.12), frete. Solicitação do vendedor (7.9) → Pedidos (7.11) → lote (7.10). Ficha Técnica/Gate de NCM (8) → aviso em P.I. e Embarques.
- **Sai:** Embarques → Rastreio (7.6), Evolução dos Equipamentos e Linha do Tempo (8 e 9), Prazos & Pendências (1.4). Importação Varejo → Requisição de Compra no Omie, alerta Dia D (Notificações), app de contagem. Cotações de Varejo → P.I. rascunho e "Comprado".

### PC-2 Do pedido de cotação ao embarque (ponta a ponta)
1. 7.9: o comprador marca produtos → **Adicionar à cesta** (lote `COTV` novo ou aberto); o vendedor, sem alçada de comprador, envia uma **solicitação** que o comprador aloca em 7.11. 2. 7.3/7.10: convida fornecedores do Cadastro; eles respondem pelo portal; o comprador compara, pergunta por item se precisar e **aprova**. 3. 7.2: nasce uma **P.I. em rascunho** por vencedor; o comprador informa o número real e os dados. 4. A P.I. é **vinculada, na tela de P.I., a um embarque** marítimo (7.5) ou aéreo (7.12). 5. 7.6: o navio é rastreado até a chegada (o aéreo não tem rastreio). 6. O Omie recebe a **nota de importação** (o estoque só entra com a nota) e a 7.9 passa a ver o estoque. **Herdado** (spec de 25/10/2026 e `CLAUDE.md`).

### PC-3 O Nº da cotação: equipamento × varejo
**Regra do Gelson (12/10/2026, Herdada):** P.I., RFQ e IMS **sem Nº de cotação são legítimos** (importação de varejo para suprir estoque não é equipamento). **Só equipamento entra pela cotação** (Nº informado → gate de compra, eventos e Prazos & Pendências). Não obrigue o Nº. O Nº, depois de gravado, **trava** na P.I.; ao ganhá-lo na edição, ele segue para o embarque vinculado e os eventos já cabíveis são emitidos.

**Gate de NCM (implementado, 09/12/2026):** P.I. (7.2) e Embarque marítimo (7.5) mostram um banner amarelo quando algum item tem NCM pendente ou em revisão, e o Embarque pede ciência ao salvar. **Soft Gate: nunca bloqueia.** A regra e o status moram em `08_engenharia_produto.md` PC-13. O Embarque Aéreo (7.12) não tem o aviso. **Conferido 31/12/2026 (código)**.

### PC-4 Estoque, sugestão de compra e Dia D (regras de 7.9)
**Herdado** de `CLAUDE.md` (12–13/10/2026); a função `iv_calcular_sugestao_estoque()` e as colunas existem no banco (**Conferido** a tabela `importacao_varejo_sugestao_estoque`, 1.877 linhas), mas **não reconferi a fórmula**.
- **Demanda:** venda líquida (VEN+CVP+DVP+CDV), 6 meses completos, pico de mês limitado a 3× a mediana, média ponderada (últimos 3 meses peso 2); meses com ≥ 30% dos dias **sem estoque** têm a venda corrigida (ruptura).
- **Prazo:** o **p80 do histórico real** (produto ≥ 2 amostras; categoria ≥ 3; senão 90 d importado / 15 d nacional; "n" minúsculo no fim do código = nacional). **Atraso de decisão** de 50 d (45 + 5), só importados.
- **Segurança** z×σ×√(prazo/30) por curva (A 1,65 · B 1,28 · C 1,04 · D 0), zerada se vendeu em < 3 dos 6 meses. **Mínimo** = demanda diária × prazo + segurança; **máximo** = mínimo + demanda diária × 60 d.
- **Venda rara** só mantém estoque se o custo de manter 1 unidade até vender couber na margem (premissas 2% + 1% ao mês, margem padrão 30%, em `importacao_varejo_sugestao_config`).
- **Dia D** = hoje + (cobertura da posição em dias − prazo total); alerta diário seg–sex para curva A/B de confiança alta/média.
- **Premissas escolhidas por sessão do Claude** (2%+1%, 30%, 0,5, 60 d de ciclo) **não foram confirmadas pelo Gelson**; estão no banco e são editáveis.

### PC-5 Moeda, câmbio e totais
- P.I.: total gravado = itens + taxas aplicáveis na moeda da P.I.; transferências entre P.I. entram na % paga. Embarque: soma só as P.I. na moeda da primeira (avisa). Frete: total em **USD** (BRL só se não há USD).
- Cotações de Varejo: sempre USD; as contas em R$ usam a PTAX de compra mais recente do Banco Central (7.10.6); o dólar fixado no 1º envio é só referência; Pedido de Compra do Omie vem em R$. **Não existe câmbio central** do módulo: cada tela usa o seu (`CambioAPI` e `cambio_diario`).

### PC-6 Identidade, alçadas e segurança
- **Mudanças no repositório depois de 31/10/2026** (aplicação em produção não reconferida aqui): `20261101002348` tira o DELETE da chave pública de várias tabelas, entre elas `operadores_estrangeiros` e `importacao_varejo_produtos`/`_estoque`/`_giro`/`_fornecedor`/`_lote_config` (aplicada, conferida em `01_geral.md`); `20261120100000` fecha `pi_importacao` à chave pública; `20261227220000` deixa `emails_projeto` e o bucket `emails-anexos` só para usuário ativo (módulo 1); `20261203100000`/`110000` criam as tabelas do aéreo fechadas. A lista de políticas abaixo é a de 31/10/2026.
- **`importacao_varejo_fornecedor` e `importacao_varejo_nf_import` fechadas à chave pública (31/12/2026, Conferido no banco):** migration `20261231120000_fecha_fornecedor_custo_importacao_varejo.sql`, classe `leitura_interna`. Usuário ativo com sessão lê; só as funções do servidor gravam. Conferido depois: a carga da Importação Varejo (`iv_compras_carga`) e a leitura da tela Pedidos seguem respondendo com sessão.
- **Estado real das políticas (Conferido, 31/10/2026, `pg_policies`):** `pi_importacao`, `rfq_importacao`, `ims_importacao`, `embarques_importacao`, `pedidos_acompanhamento` — leitura, inserção, atualização **e exclusão** abertas ao público. `embarques` — leitura, inserção e atualização abertas (sem DELETE). `catalogo_produtos` — as quatro abertas, **inclusive DELETE**. `operadores_estrangeiros`, `importacao_varejo_produtos` — leitura/inserção/atualização abertas. `importacao_varejo_comprado` — as quatro abertas. `importacao_varejo_sugestao_estoque` — só leitura. `importacao_varejo_mov` — RLS ligada **sem política** (só servidor). `iv_cotacao_*`, `fornecedor_avaliacoes`, `produto_fotos`, `produto_descricoes_exportacao`, `cambio_diario` — **só usuário logado**.
- **Função `compras_acompanhamento()` (7.1, 02/01/2027):** `SECURITY DEFINER`, sem `EXECUTE` para a chave pública; exige usuário ativo com "ver" em `gi-painel`, `pi-importacao` ou `importacao`. Aplicada em 02/01/2027 com o "Confirmo" do Gelson.
- **Alçadas:** conferem 7.9 (`compras.criar`/`solicitar`), 7.10 (`cotacoes-varejo.criar`) e a aba Solicitações de 7.11. As demais telas dependem do menu. O e-mail do usuário vem do navegador (Art. 25): a trava na tela é organização, não segurança.
- Escrita real no Omie (Art. 30): somente a compra direta de 7.9, mediante clique e confirmação do comprador.

### PC-7 Gatilhos e rotinas
- **Crons (Conferido o agendamento em `cron.job`, 31/10/2026, UTC):** `ais-sync-daily` 06:00; `sync-estoque-omie-4x-dia` 10/14/18/22h; `sync-importacao-varejo-daily` 12:00 (catálogo/giro); `-fornecedor-diario` 02:00; `-vendas-diario` 03:10; `-prazo-pedidos-diario` 03:20; `importacao-varejo-prazo-real-diario` 03:25; `-ruptura-diario` 03:27; `-sugestao-estoque-diario` 03:30; `-alerta-dia-d` 03:40 (seg–sex); `sync-importacao-varejo-nf-importacao-diario` 04:00; `embarques-alerta-rastreio-diario` 10:40; `embarques-alerta-chegada` 10:50 (seg–sex). **Desde 21/12/2026:** `iv-perguntas-conferir-respostas` a cada 10 min (7.10.8). Se o resultado de cada um é correto: **Não verificado** (só o agendamento).
- **Gatilhos de banco:** `trg_embarques_status_chegada` (em `embarques`), `trg_iv_convite_removido` e `trg_iv_resposta_cambio` (cotação de varejo), `trg_estoque_mov_de_contagem` (livro-razão, módulo 12), `vp_valores_guarda` (em P.I., IMS e embarques_importacao: guarda de acesso a valores, **Herdado** — não li a função).
- **Edge Functions do módulo (Conferido ACTIVE):** `ais-sync` (v25), `sync-importacao-varejo` (v9), `-fornecedor` (v13), `-vendas` (v4), `-prazo` (v5), `-nf-importacao` (v1), `sync-estoque-omie` (v1), `list-importacao-varejo` (v10), `criar-requisicao-compra-importacao-varejo` (v6), `sync-pi-omie-pagamentos` (v7), `ncm-duimp-assist` (v27). Desde 10/11/2026 há também `buscar-produto-importacao-varejo` (no repositório; publicação **Não verificada**). Função **nova** fala com o banco por `fetch` + PostgREST (Art. 23); **não redeploye** as antigas sem comparar e testar numa cópia.

### PC-8 Tabelas
`pi_importacao` (31), `rfq_importacao` (0), `ims_importacao` (1), `embarques_importacao` (11), `embarques` (8), `pedidos_acompanhamento` (1), `embarques_aereos` e `embarques_aereos_pi` (7.12, criadas em 03/12/2026), `iv_cotacao_perguntas`, `catalogo_produtos` (400), `operadores_estrangeiros` (3), `importacao_varejo_produtos` (1.883), `_giro`, `_estoque`, `_fornecedor`, `_comprado` (3), `_lote_config`, `_revisao`, `_contagem` (952) e `_contagem_hist`, `_sugestao_estoque` (1.877), `_mov`, `iv_cotacao_lotes` (20), `_itens` (38), `_convites` (22), `_respostas` (41), `_decisoes`, `_tratativas`, `produto_fotos`, `produto_descricoes_exportacao`, `fornecedor_avaliacoes`, `cambio_diario`; `pedidos_compra_varejo` (0, módulo 12). Contagens **Conferidas** por `count(*)` em 31/10/2026. **Realtime:** só `embarques`.

**Solicitações de compra (17/11/2026):** `iv_solicitacoes`, `iv_solicitacao_itens`, `iv_solicitacao_hist` (migration `20261117100000`, escrita só por função) e a coluna `iv_cotacao_itens.solicitacao_item_id`. Aplicação em produção **Não verificada**.

### PC-9 Navegação, cache e testes
Regras de URL, `?v=` e testes: `01_geral.md` PC-9. Específico: aba por `useRouteTab` (P.I. e Embarques: aba/registro na URL; Embarques não abre o formulário pela URL); `compras` divide o 2º segmento em `<ação>:<id>`. `node scripts/check-cache-bust.js origin/main`: **ok** em 31/10/2026. `npm test`: **931 passaram, 0 falharam**. e2e: **não rodei**.

### PC-10 Menu "?" e tutoriais
O projeto de tutoriais e textos de ajuda foi descontinuado em 26/12/2026 (Art. 46, emenda): tela nova ou alterada não ganha tutorial nem texto de "?". Estado herdado: o texto do "?" (`HELP_TOPICS` em `shell.jsx`) existe **só para** `cotacoes-varejo`, `ncm-catalogo` e `importacao`. **Não há texto de ajuda** para Painel, P.I., RFQ, IMS, Embarques, Análise de Preços, Importação Varejo nem Pedidos, e **não há tutorial** do módulo em `TreinamentoVP/` nem entrada de `TUTORIAIS` para estas rotas. **Conferido.** Os textos de ajuda existentes (`ncm-catalogo` fala em "Solicitações NCM"; `importacao` fala em "Inbox") merecem revisão.

### PC-11 Documentos soltos e destino do que foi concatenado
| Arquivo / seção | O que é | Destino |
|---|---|---|
| `CLAUDE.md` — "Embarques de Importação — aba do formulário na URL" (29/10), "Embarques — aba Frete" (29/10, com o envio múltiplo), "Embarques — conectividade, Ondas 1 a 3" (30–31/10), "formulário de edição sempre visível" (31/10) | Embarques | **Concatenado em 7.5** (regras e pendências); a seção fica até o Gelson aprovar e decidir retirá-las |
| `CLAUDE.md` — "P.I. — Adicionar Taxas", "P.I. — transferência de pagamento", "P.I. — código do item puxa descrição" | P.I. | Concatenado em 7.2 |
| `CLAUDE.md` — "Importação Varejo": Curva ABC-D, estoque cacheado, cartões KPI, selecionar todos, fornecedor/preço, cruzamento com P.I., contagem física, mín./máx., ruptura e Dia D, ligações | Importação Varejo | Concatenado em 7.9 e PC-4 |
| `CLAUDE.md` — "Cotações de Varejo → RFQ → P.I." e "Cotações de Varejo — cotação antes da compra" | Cotações | Concatenado em 7.3, 7.10 e PC-2 |
| `CLAUDE.md` — "Catálogo Siscomex — renomeado e movido", "Compras Nacional — tela limpa" | Catálogo / histórico | Concatenado em 7.8 e 7.9.11 |
| `CLAUDE.md` — "Edge Functions: órfãs apagadas… como redeployar" | **Mista** (módulos 7 e 14) | **Fica**; nota de ponteiro quando o Gelson autorizar. Divergência de `sync-pi-omie-pagamentos` em 7.2.8 |
| `CLAUDE.md` — "Estoque — organização, menu Fabricação, carga única…" e "Auditoria de amarrações" (itens 4 e 12) | **Mista** (7 e 12; 7 e 4/5) | Ficam; o que é de 7 está em 7.9 e PC-3 |
| `CLAUDE.md` — "Realtime (28/09)" | Mista (1, 4, 7, 9) | Fica; a parte de Embarques está em 7.6 |
| `docs/superpowers/specs/2026-10-25-rfq-importacao-vencedor-pi/` (6 arquivos) | Spec completa do fluxo cotação → P.I. | **Histórico dentro do módulo** (7.10.11); fica onde está |
| `docs/superpowers/specs/2026-10-30-embarques-conectividade-abas.md`, `…-31-embarques-edicao-visivel.md` | Specs de Embarques | Histórico (7.5.11); ficam |
| `docs/superpowers/specs/2026-10-31-mapa-de-destino-docs-soltos.md` | Mapa de destino geral | Já aponta estes três para o módulo 7 |
| `docs/MAPA_DE_ROTAS.md` | Gerado | Fonte das URLs (Conferido) |
| `docs/seguranca/matriz-acesso-rls.md` | Matriz de RLS | Do módulo 15; PC-6 traz o estado destas tabelas |
| `docs/superpowers/specs/2026-10-17-modulo-etiquetas-design.md` | Etiquetas (recebimento por P.I.) | Módulo 12; **não copiado** |
| `docs/PROJETO_INCRIVEL.md`, `.claude/2026_08_20_relatorio.md`, `docs/relatorios/2026_05_29_relatorio.md` | Citam importação/embarque | **Não li por inteiro**; histórico, ficam. **Não verificado** se trazem algo vivo |
| `supabase/functions-removidas/` | Backups de funções apagadas | Histórico; não redeployar |
Nenhum arquivo foi apagado. **Parece obsoleto (decisão do Gelson):** o comentário de cabeçalho de `cotacoes-varejo.jsx` (aprovar = Requisição ao Omie) e o `console.log` "PI PAGE LOADED - v13".

### PC-12 Benefícios trocados com os outros módulos

- **Recebido de Quadros de Comando (04/11/2026, texto em `14_quadros_comando.md` PC-12, Art. 49):** (a) o Omie repete a linha do item com **quantidade 0** — somar por código e ignorar o zero antes de contar linhas ou unidades; (b) **metro e peça nunca se somam** — total por unidade de medida; (c) a caixa de uma tabela longa deve ter a **altura da janela**, para a barra de rolagem lateral ficar à vista; (d) função de banco nova se testa **numa transação que se desfaz**, incluindo um usuário ativo **sem** a alçada (a recusa por "sem sessão" não prova a trava de alçada); (e) a **observação do item** do pedido do Omie (`pcp_pedido_itens.obs_item`) guarda o que a proposta mostra dentro do item. **Conferido** (04/11/2026).
- **Recebido:** o método de achados "linha zerada ≠ defeito" e a conferência de **nome de alçada** × política do banco (de 6); o cuidado de **paginar** leituras acima de 1.000 linhas (do Geral/CRM); o selo de verificação em tudo; "rótulo do menu ≠ nome na URL" (`compras`, `importacao`).
- **Doado** (texto completo aqui; os outros apontam): (1) **leitura que falha vira zero em silêncio** (`catch → []`), como no Painel antigo (substituído em 7.1): vale conferir nas telas de leitura dos outros módulos; (2) **exclusão em cascata de dado protegido** (excluir produto do catálogo apaga a ficha técnica, 7.8.8): procurar `delete()` em cadeia; (3) **duas fontes da mesma coisa** (`embarques`/`embarques_importacao`; RFQ antiga × lote; duas avaliações de fornecedor): registrar qual manda; (4) **comentário de código que contradiz o comportamento** (7.10.8): procurar nos módulos; (5) **telas que leem só a tabela antiga e ficam vazias** (7.1.10, 7.7.10). Registrado nos documentos 1 a 6.
- **Recebido de Engenharia & Produto (01/11/2026, texto em `08_engenharia_produto.md` PC-12):** a exclusão da Ficha Técnica apaga também a linha do catálogo (mesma tabela de 7.8) com `DELETE` físico aberto ao público; o selo "avais OK" depende do Projeto de Instalação assinado (8.1); a foto das Cotações de Varejo (7.10) vem da Ficha. Mesmos padrões de achado: coluna inexistente no payload, alçada declarada e não lida, filtro com valor antigo.
- **Recebido de Obras & Instalação (01/11/2026, texto em `09_obras_instalacao.md` PC-12):** a Evolução dos Equipamentos (9.5) liga cada equipamento ao embarque pelo **Nº da cotação** e, nas obras antigas, **temporariamente** pelo nº de série da P.I.; usa a **presença de carga** como chegada real, as rolagens de ETD e o histórico de ETA do embarque (7.5). Mudar esses campos muda a Evolução. **Conferido** no código.
- **Recebido de Entrega & Documentação (01/11/2026, texto em `10_entrega_documentacao.md` PC-12):** os nós `PAGAMENTO_1_SOLICITADO` e `PAGAMENTO_1_CONFIRMADO` (pagamento da P.I.) caem no ramo padrão **"Comercial"** em `_evt_modulo_etapa`; conferir se é a intenção. O **fato** foi **Conferido** (função no banco comparada com os nós do motor, 01/11/2026); a **intenção**, **Não verificada**.
- **Recebido de Parceiros & Instaladores (01/11/2026, texto em `11_parceiros_instaladores.md` PC-12):** nada específico de Suprimentos & Importação; vale o bloco do `01_geral.md`.
- **Recebido de Logística Interna (01/11/2026, texto em `12_logistica_interna.md` PC-12):** a **Compras** (7.9) e o Almoxarifado leem o **mesmo** sincronizador de estoque e gravam a contagem na **mesma** tabela; "a caminho" é o que falta chegar nos pedidos de compra (não o `nPendente` do Omie); a Reposição do Almoxarifado (consumo × prazo) e a sugestão da Compras (venda) são contas diferentes — decidir qual manda é pendência do Gelson (12.1.10). **Conferido** no código, 01/11/2026.
- **Recebido de Fabricação (01/11/2026, texto em `13_fabricacao.md` PC-12):** a Necessidade e a Reposição (12.1) leem a estrutura e a carteira que o PCP (13.1) mantém; a regra de matéria-prima `VPMP%` é única. **Herdado.**
- **Recebido de Administração (01/11/2026, texto em `15_administracao.md` PC-12):** o bucket `engenharia` (que guarda anexos de embarque e P.I.) segue **público**, contra a decisão D4 do plano de segurança. **Conferido** em `storage.buckets`.
- **Recebido de Serviços (01/11/2026, texto em `16_servicos.md` PC-2):** todo alerta com destinatário também vira WhatsApp pelo gi-avisos; para chegar certo, título curto com o essencial na frente, sem "teste", sem R$ no título e com o dia da semana por extenso, a obra ou o código do contrato quando houver vários no mesmo dia (o agrupamento de 24 h apaga números). **Conferido** no código do gi-avisos.
