# 2 CRM — documento do módulo (REAL, fonte da verdade — 31/10/2026)

> **Status: REAL (documento oficial do módulo 2), aprovado pelo Gelson em 31/10/2026.** Substituiu a "especificação técnica" de 30/10/2026 (que continua no histórico do Git) e traz tudo o que o `CLAUDE.md` guardava sobre o CRM. O documento está no repositório (`main`). **Auditado em 31/12/2026** contra o código da `main` (telas, arquivos, migrations e Edge Functions); banco de produção e telas no navegador **não** foram reconferidos nessa rodada.
>
> **Fonte da verdade:** o código e o banco, conferidos em 31/10/2026 (`origin/main` `5d62c56`). O que veio de documento anterior e **não** foi reconferido agora está marcado **Herdado**; o que não foi possível conferir está marcado **Não verificado** (Art. 6 da Constituição). Sem selo, vale como Não verificado. Sem número de linha (envelhece): cita-se arquivo e função.

## Como esta numeração funciona
- A regra de numeração (móvel, como cláusula de contrato) e os 11 temas de cada tela moram **uma vez só**, em `docs/modulos/01_geral.md` ("Como esta numeração funciona"). Aqui vale a mesma: módulo = **2**; telas filhas = **2.1 a 2.7** (na ordem em que o documento cresceu, não na do menu); o conteúdo comum do módulo fica na **Parte comum**, com prefixo PC-.
- **O Detalhe do Lead e as três janelas do Lead (Novo/Editar, Lead criado e Excluir) pertencem à tela 2.1**: não são telas à parte, mas cada uma está descrita nos temas da 2.1.
- **Ordem no menu "CRM"** (`NAV_GROUPS`, `src/shell.jsx`): Leads (2.1), Vendas (2.6), Canais (2.2), Propostas & Conversão (2.3), Metas (2.7), Análise (2.5). A numeração do documento foi mantida porque o código cita os temas (ex.: `2.5.12`). **Conferido** 31/12/2026 (código).
- Mudou algo? Escreva no tema certo da tela e **reescreva o Índice e o Glossário** na mesma sessão.

## Índice
2. **CRM**
   2.1 Leads (lista, Kanban, Detalhe do Lead e janelas)
   &nbsp;&nbsp;&nbsp;2.1.1 O que é · 2.1.2 Rota e arquivos · 2.1.3 Perfil e acesso · 2.1.4 O que a tela mostra · 2.1.5 Botões e controles · 2.1.6 Comportamento · 2.1.7 Dados (lê/grava) · 2.1.8 Regras e armadilhas · 2.1.9 Testes · 2.1.10 Pendências e decisões · 2.1.11 Histórico
   2.2 Canais
   &nbsp;&nbsp;&nbsp;2.2.1 O que é · 2.2.2 Rota e arquivos · 2.2.3 Perfil e acesso · 2.2.4 O que a tela mostra · 2.2.5 Botões e controles · 2.2.6 Comportamento · 2.2.7 Dados (lê/grava) · 2.2.8 Regras e armadilhas · 2.2.9 Testes · 2.2.10 Pendências e decisões · 2.2.11 Histórico
   2.3 Propostas & Conversão (painel "Propostas & SLA" + aba "Origem dos Leads")
   &nbsp;&nbsp;&nbsp;2.3.1 O que é · 2.3.2 Rota e arquivos · 2.3.3 Perfil e acesso · 2.3.4 O que a tela mostra · 2.3.5 Botões e controles · 2.3.6 Comportamento · 2.3.7 Dados (lê/grava) · 2.3.8 Regras e armadilhas · 2.3.9 Testes · 2.3.10 Pendências e decisões · 2.3.11 Histórico
   2.4 Automação (hoje é a aba "Lead → Cliente" da 2.3; a rota virou a tela Metas, 2.7)
   &nbsp;&nbsp;&nbsp;2.4.1 O que é · 2.4.2 Rota e arquivos · 2.4.3 Perfil e acesso · 2.4.4 O que a tela mostra · 2.4.5 Botões e controles · 2.4.6 Comportamento · 2.4.7 Dados (lê/grava) · 2.4.8 Regras e armadilhas · 2.4.9 Testes · 2.4.10 Pendências e decisões · 2.4.11 Histórico
   2.5 Análise
   &nbsp;&nbsp;&nbsp;2.5.1 O que é · 2.5.2 Rota e arquivos · 2.5.3 Perfil e acesso · 2.5.4 O que a tela mostra · 2.5.5 Botões e controles · 2.5.6 Comportamento · 2.5.7 Dados (lê/grava) · 2.5.8 Regras e armadilhas · 2.5.9 Testes · 2.5.10 Pendências e decisões · 2.5.11 Histórico · 2.5.12 Especificação, plano e andamento da Análise financeira
   2.6 Vendas (antes "Vendas e Metas"; rota `crm-metas`)
   2.7 Metas (rota `crm-automacao`; só a gestão) — inclui 2.7.12 Forecast em Vendas
   &nbsp;&nbsp;&nbsp;2.7.1 O que é · 2.7.2 Rota e arquivos · 2.7.3 Perfil e acesso · 2.7.4 O que a tela mostra · 2.7.5 Botões e controles · 2.7.6 Comportamento · 2.7.7 Dados (lê/grava) · 2.7.8 Regras e armadilhas · 2.7.9 Testes (aceitação) · 2.7.10 Pendências e decisões (Clarify) · 2.7.11 Histórico · 2.7.12 Forecast em Vendas
   Parte comum do CRM (sem número de tela)
   &nbsp;&nbsp;&nbsp;PC-1 Mapa de ligações · PC-2 Captura de leads (site e formulário público) · PC-3 Convertido → Cliente (todos os caminhos) · PC-4 Consulta do CNPJ/CPF no Omie e a coluna "Está no Omie desde" · PC-5 As duas leituras de leads · PC-6 Identidade, alçadas e segurança · PC-7 Gatilhos e rotinas · PC-8 Tabelas · PC-9 Navegação, cache e testes · PC-10 Menu "?" e tutoriais · PC-11 Documentos soltos e destino do que foi concatenado · PC-12 Benefícios trocados com os outros módulos
3. Cadastros Mestres → `03_cadastros_mestres.md`

## Glossário (módulo CRM)
Termos gerais (soft-delete, alerta, alçada, Nº da cotação, cadeia de etapas) estão no glossário de `01_geral.md` e não se repetem aqui.
- **Lead:** possível cliente ainda em atendimento (um síndico que pediu orçamento, um contato do site, uma indicação). Guarda só a **identificação** (prédio, contato, telefone, e-mail) e o estado comercial; **não guarda equipamento**: o equipamento é montado depois, no Formulário. Linha da tabela `leads`; `id` no formato `LD-` + 6 dígitos.
- **Pipeline:** a fila de leads em aberto, da tela 2.1.
- **Status do lead:** um dos seis de `LEAD_STATUSES`: Em qualificação → Aguardando cotação → Proposta enviada → Negociação → Convertido | Sem retorno. É o status **guardado** (editado à mão); a fila da 2.1 usa o próximo passo calculado.
- **Próximo passo / trilha:** os 8 passos calculados de cada lead (Lead, Cotação, Fornecedor, Preço, Proposta, Enviada, Resposta, Fechou) e o grupo em que ele cai na fila (2.1.6). Nada é digitado.
- **Borderô / DRE / Análise:** telas financeiras da 2.5, com a cópia do Omie nas tabelas `analise_*`; acesso só pela função `analise_pode()`.
- **Desafio:** meta esticada, ao lado da meta oficial; não entra em % nem em cobertura (2.7.8).
- **Convertido:** o lead virou cliente (mora também em Cadastros › Clientes). Nas três visões da 2.1 aparece no grupo "Fechados".
- **Origem:** de onde o lead veio (`leads.origin`): texto; a lista de escolha tem 7 valores e as duas capturas automáticas gravam outros dois (2.1.8).
- **Responsável (`owner` + `owner_email`):** vendedor escolhido da lista `crm_leads_vendedores()`; leads antigos podem ter só o nome digitado.
- **Prioridade:** Alta, Média ou Baixa; o banco guarda `alta/media/baixa` e há valores antigos com maiúscula (`priorityKey` normaliza).
- **Qualificar → Dossier:** criar o Dossiê da Obra (módulo 9) a partir do lead. **Não muda o status do lead.**
- **Documento pendente:** marca "CPF ou CNPJ será inserido depois"; deixa salvar o lead sem documento.
- **Contribuinte de ICMS:** Sim/Não, obrigatório; define quem recolhe o DIFAL na venda interestadual (não contribuinte = a VerticalParts recolhe e o custo entra na Precificação).
- **Comissão do lead:** percentual manual 0–100; em branco vale **2%** sem gravar o padrão (`COMISSAO_PADRAO_PCT`).
- **Está no Omie desde:** data de cadastro do **cliente** (CNPJ/CPF) no ERP Omie, mostrada na lista; mora em `clientes`, não em `leads` (PC-4). Em branco = não está no Omie, sem documento ou ainda não verificado.
- **Encontrado (`true | false | null`):** resultado de uma consulta ao Omie; `null` é **falha da consulta**, nunca "não cadastrado".
- **Captura automática:** lead criado por uma Edge Function sem ninguém digitar (formulário do site; formulário público do Quadro de Comando). PC-2.
- **Canal:** forma de falar com o lead. Hoje só **WhatsApp** (link `wa.me`); o e-mail é feito pelo Inbox (módulo 1).
- **`useLeadsBase`:** leitura própria de Canais e das abas "Origem dos Leads" e "Lead → Cliente" (`crm.jsx`, PC-5); **não** é a mesma leitura da lista de Leads.
- **Proposta (2.3, Fase 6B):** registro comercial que pode virar venda — do **Omie** (etapa `00`, `crm_propostas_omie`) ou do **Hub** (tabela `propostas`, módulo 4, `status <> 'rascunho'`). Uma só lista unificada (`CrmPropostasCalc.normalizarPropostas`); cada uma guarda a própria origem (`origem: 'omie'|'hub'`) e chave (`numero_pedido` no Omie, `id` no Hub).
- **Status do funil (da proposta):** `aberta` (padrão) → `convertida` (virou venda real no Omie, ou `aprovada` no Hub, ou a tratativa foi marcada "Ganha") → `perdida` (a tratativa foi encerrada assim, com motivo) → `cancelada` (cancelada/recusada/expirada no sistema de origem). Convertida/cancelada são **fatos**, não se reabrem pela tratativa; perdida é decisão da gestão/vendedor e pode ser reaberta.
- **Tratativa:** o registro de acompanhamento de UMA proposta, só no Hub (`crm_propostas_tratativas` + `crm_propostas_historico`, imutável) — **nunca** escreve no Omie nem no Hub original. Guarda o **estágio** (Aberta/Em negociação/Aguardando cliente/Sem resposta/Perdida/Ganha), o próximo contato agendado e o motivo quando perdida.
- **Estágio:** dentro de uma proposta **aberta**, qual o último passo registrado pela tratativa (Em negociação, Aguardando cliente, Sem resposta) ou "Aberta" quando ainda não foi tratada nenhuma vez. Não confundir com o status do funil, que só tem 4 valores.
- **Motivo da perda:** um dos 7 valores fixos de `MOTIVOS_PERDA` (Preço, Prazo, Concorrência, Sem retorno, Cancelado pelo cliente, Especificação, Outro); obrigatório para encerrar uma proposta como Perdida.
- **SLA de follow-up:** dias úteis em aberto desde o último contato (ou a emissão, sem contato nenhum) contra a meta configurável (`crm_sla_config`, padrão 3 dias úteis); com próximo contato agendado, vale a data agendada. Selo verde (no prazo) / amarelo (atenção) / vermelho (estourado).
- **SLA de emissão:** só propostas do **Hub** — dias úteis entre a origem comercial (Lead/Formulário da mesma cotação) e a 1ª emissão da proposta, contra a meta (padrão 2 dias úteis). Sem Nº de cotação ou sem Formulário correspondente, fica `null` ("sem vínculo histórico com formulário") — **nunca** mostra zero por engano.
- **Metas (tela 2.7):** tela só da gestão, na rota `/crm/crm-automacao`, para definir, distribuir e acompanhar metas (empresa → família → vendedor) e indicadores mensais. Não confundir com o **% da meta** que continua em Vendas (2.6).
- **Contribuição:** vendido de um vendedor ÷ meta da empresa no período (2.7.8). **Participação:** vendido do vendedor ÷ total vendido.
- **Projeção por ritmo:** vendido ÷ dias úteis passados × dias úteis do período; é ritmo, não funil (2.7.8).
- **Rampa:** percentual da meta cheia que vale para um vendedor novo, por trimestre de casa (padrão proposto 30/50/75/100%, 2.7.8).
- **Mês fechado:** mês cujas metas não aceitam mais alteração (2.7.7).
- **Indicador manual:** número que o hub ainda não apura (margem, devoluções, inadimplência, lucro, despesas) lançado à mão com fonte e data; sem lançamento, "não apurado" (2.7.7).

---

## 2.1 Leads

### 2.1.1 O que é
O início da jornada comercial: onde o lead é captado, qualificado e encaminhado para virar **Cliente** (Cadastros), abrir o **Formulário de Elevador** (cotação) e o **Dossiê da Obra**. A tela tem três visões dos mesmos leads (**Fila**, que abre primeiro, **Lista** e **Kanban**), um **Detalhe do Lead** e três janelas: **Novo/Editar Lead**, **Lead criado** e **Excluir lead**. **Lê** `leads` (+ o cliente vinculado), a trilha (formulários, cotações a fornecedor, precificações, propostas e contratos) e `vp_logs`; **grava** `leads`, `clientes` (vínculo e dados do Omie), `propostas` (só no "Registrar envio") e `vp_logs`.
*Estado em 31/10/2026 (Conferido, banco):* 23 leads na tabela, 10 excluídos (soft-delete) e **13 ativos**: 12 "Em qualificação" e 1 "Aguardando cotação"; por origem, 7 "Indicação" e 6 "Site"; 9 dos 13 têm cliente vinculado. Nenhum lead está "Convertido" hoje.

### 2.1.2 Rota e arquivos
- Fila `/crm/leads`, Lista `/crm/leads/lista`, Kanban `/crm/leads/kanban` (id `leads`; `useRouteTab`). Detalhe: `/crm/lead-detail/<id>` (id `lead-detail`). Menu: grupo "CRM", 1º item (ícone bandeira); `MODULE_HOME['CRM'] = 'leads'`. Caminho do topo "CRM / Leads" e "CRM / Detalhe de Lead".
- Tela: `src/comercial.jsx` (o mesmo arquivo guarda ainda `FormulariosPage`, que é do módulo 4): `LeadsPage`, `LeadsKanban`, `LeadDetail` → `LeadDetailView`, `ModalNovoLead`, `ModalExcluirLead`, `OmieStatusBox`, `KvBlock`, `SuggestedStep` e os helpers `comercialSb`, `buscarClienteOmie`, `priorityKey`, `waLink`, `isoParaDataBR`, `gravarOmieNoCliente`, `precisaVerificarOmie`. Exposto em `window`: `LeadsPage, LeadDetail, comercialSb, LEAD_STATUSES, waLink`.
- Visões e trilha: `src/crm-leads-fila.jsx` (topo, filtros, Fila e "Registrar envio"), `crm-leads-visoes.jsx` (Lista e Kanban), `crm-leads-trilha-calc.js` (puro), `crm-leads-trilha-store.js` (leitura), `crm-leads-envio.js`, `crm-leads-responsavel.jsx`, `valores-restritos.js` e `styles/crm-leads-fila.css`. **Selo:** Conferido 31/12/2026 (código).
- O **Detalhe resolve o lead pelo id da URL**: `ASYNC_FETCH_ROUTES['lead-detail']` em `src/app.jsx` busca o lead por id (deep-link, F5 e Voltar funcionam); id ausente ou lead não encontrado cai em `leads` (`SUBSEL_FALLBACK_ROUTE`). Essa busca **não filtra `excluido_em`** (de propósito, 2.1.8). Sem lead selecionado a tela mostra "Nenhum lead selecionado" com o botão "Ir para Listagem de Leads".
- Busca global do cabeçalho (`shell.jsx`): acha lead por prédio, contato ou e-mail (até 6, sem os excluídos) e abre `lead-detail`.
- Texto do "?" (`HELP_TOPICS`) e tutorial: ver PC-10. **Selo:** Conferido 31/10/2026 (código).

### 2.1.3 Perfil e acesso
- Qualquer pessoa logada que enxergue o grupo "CRM" no menu abre a tela. O grupo é liberado pela alocação do colaborador (`MODULOS_POR_GRUPO_SIDEBAR['CRM'] = ['leads']`). A alçada `leads` existe no catálogo com as ações padrão (ver, criar, editar, excluir) e há **35 linhas de alçada `leads`** no banco (perfil × ação), **mas `comercial.jsx` e `crm.jsx` não chamam `temCapacidade` em lugar nenhum** (Conferido por busca no código): quem abre a tela cria, edita, move e exclui. Como o menu usa a alocação (e não a alçada de ação) para mostrar ou esconder o grupo: **Não verificado** (não li `grupoVisivel`).
- A tela **não** está em `RESTRICTED` (`app.jsx`): nenhum perfil de visão (comercial, engenharia, financeiro, admin) é barrado.
- Não há restrição de **quais leads** cada um vê: todos veem os leads de todos. O que é restrito é o **valor em R$** (abaixo).
- **Valores em R$** (estimado, comissão prevista, valor de proposta e contrato, exportação): só quem está em `VpValores.PODEM` (`src/valores-restritos.js`; a lista mora no código). Os demais veem borrado, e o valor de propostas e contratos não é nem lido (o `value` do próprio lead vem junto na leitura). Mesma regra em Clientes (`03_cadastros_mestres.md`, PC-4), Vendas (2.6) e Metas (2.7). Trava de tela (#571). **Selo:** Conferido 31/12/2026 (código).
- **"Registrar envio":** só para a gestão (`crm_acesso()` = `gestao`).
- A restrição por dono que existe no Formulário (`formularios.ver_de_outros`) **não** vale aqui. Segurança real depende da issue #571 (PC-6).

### 2.1.4 O que a tela mostra
**Comum às três visões** (**Conferido** 31/12/2026, código)
1. **Cabeçalho:** "CRM · Leads / Pipeline de Leads", seletor Fila/Lista/Kanban, **Exportar** e **Novo Lead**. Abaixo, o seletor de responsável e a busca "Buscar prédio, contato…" (procura só em prédio e contato). Não há filtro por status nem os quatro indicadores antigos.
2. **Topo do painel:** a soma do valor das propostas montadas sem registro de envio (ou "Nenhuma proposta esperando envio"), o valor e a quantidade de leads fechados, o total de leads e quantos estão sem responsável.
3. **Filtros por próximo passo:** Todos, Enviar proposta, Fazer contrato, Cobrar resposta, Montar proposta, Precificar, Pedir preço, Fazer contato, Revisar, Sem retorno e Fechados (só aparecem os que têm lead).
4. **Cada lead:** nome, cotação (ou data) · origem · responsável, a trilha de 8 passos, o valor (contrato assinado, senão proposta vigente, senão o valor do lead; "sem preço" quando não há), "parado há N dias" (vermelho acima de 60) e o botão do próximo passo. Avisos: cotação ligada pelo cliente, cotação do cliente sem lead definido, várias versões de proposta, contrato assinado com status antigo.
5. **Fila** (cartões), **Lista** (tabela: Lead/Prédio com "No Omie desde" · Contato · Origem · Status · Resp. · Próximo passo · Valor · ações; 10, 15, 25 ou 50 por página, padrão 15) e **Kanban** (uma coluna por próximo passo, com contagem e soma; **não se arrasta**).
6. **Vazios:** "Nenhum lead encontrado.", "Montando os leads…" e, em falha de leitura da trilha, cartão com "Tentar de novo".

**Detalhe do Lead (`/crm/lead-detail/<id>`)**
7. **Cabeçalho:** voltar, `id · origem`, nome do prédio, razão social e CNPJ do cliente (ou "Carregando cliente…" / `equip` antigo / "Sem cliente (CNPJ) vinculado ainda"), selo de status, selo de prioridade e **"Última atualização"** (o evento mais recente do histórico; senão a criação).
8. **Coluna esquerda:** cartão **Cliente** (razão social, CNPJ — só `cliente.cnpj`, então cliente pessoa física aparece sem documento —, valor estimado — ou o aviso de que não há cliente com o botão "Abrir Formulário e vincular cliente"); cartão **Histórico de Atividades** (linha do tempo: "Lead criado via <origem>" + eventos de `vp_logs` do lead, até 50, mais recentes primeiro); cartão **Próximo passo** (um passo fixo: "Abrir Formulário e alocar equipamento(s)", com a dica "Cliente já vinculado — abre pronto" ou "Ainda sem CNPJ — resolve lá dentro"; **só informativo**, não é botão).
9. **Coluna direita:** cartão **Contato** (nome, cargo, telefone, e-mail e dois botões); cartão **Especificação técnica** (só aparece quando o lead tem respostas do formulário público; lista genérica por chave); cartão **Atribuição** (vendedor, origem e **comissão prevista** = valor × percentual, com "— padrão" quando vale os 2%; **só aparece quando o lead tem valor estimado**).

**Janelas**
10. **Novo Lead / Editar Lead** (largura 600): ver campos em 2.1.5. **Lead criado** (aparece após criar; fecha sozinha em 4 s). **Excluir lead?** (mostra prédio, id, contato e data; avisa dos registros ligados).

**Responsável escolhido em lista** (`crm-leads-responsavel.jsx`; migration `20261228170000_crm_leads_dono.sql`, coluna `leads.owner_email` e RPC `crm_leads_vendedores()`, que traz os vendedores do Omie com e-mail, menos a conta genérica do setor, para qualquer usuário ativo). Se a lista não carregar, o campo volta a ser texto livre. A migration vincula sozinha os leads cujo nome bate inteiro. **Conferido** 31/12/2026 (código e migration; aplicação em produção **Herdada**, 28/12).

### 2.1.5 Botões e controles (conferidos no código em 31/12/2026)
**Cabeçalho e barra**
- **Fila / Lista / Kanban** (só ícone, com `aria-label`) · **Exportar** (`leads.csv` com as linhas do filtro por próximo passo, responsável e busca: id, predio, contato, cargo, telefone, email, equipamento, origem, status, responsavel, valor, prioridade, proxima_acao, data, no_omie_desde, proximo_passo, passos_feitos, valor_proposta, parado_dias; valores vazios para quem não vê R$) · **Novo Lead**.
- Responsável, busca, filtros por próximo passo e, na Lista, "por página" e paginação (mudar filtro ou tamanho volta à página 1).
- **Por lead:** nome ou linha abre o Detalhe; o botão do passo leva à tela do passo (lead, Formulário, Precificação, editor da Proposta ou Contrato de Venda); **Registrar envio** (só gestão, no grupo "Enviar proposta"); **lixeira** (só na Lista).

**Registrar envio** (janela): versão (se houver mais de um rascunho), canal (WhatsApp, E-mail pessoal, Entregue em mãos, Outro) e data (não futura, não anterior à criação). **Não envia nada**: chama `PropostaStore.markSent` (a proposta vira "Enviada" e trava; canal `externo_*`), depois das mesmas travas do editor (divergência do fornecedor sem resolver, pedido de desconto pendente, aprovação do Gestor Comercial).

**Janela Novo/Editar Lead** — campos (`*` = obrigatório):
- Prédio / Empreendimento \* · Contato \* · Cargo · Telefone · E-mail.
- Bloco **Cliente (CNPJ/CPF)**: Tipo de pessoa (Pessoa Jurídica/Física) · CNPJ ou CPF (conforme o tipo) · **Buscar CNPJ** (só em PJ) · caixa **"CPF ou CNPJ será inserido depois"** (desliga o campo e limpa o número) · Razão Social · **Contribuinte de ICMS? \*** (Sim/Não).
- Status (os seis; um status antigo fora da lista continua selecionável na edição) · Origem (Site, Indicação, LinkedIn, Cold Call, Evento, WhatsApp, Email; padrão "Site") · Prioridade (Alta, Média, Baixa; padrão "Alta") · Responsável (Comercial) \* (lista de vendedores) · Valor estimado (R$; na edição, borrado para quem não vê R$) · Comissão (%) — manual · Próxima ação.
- Rodapé: **Cancelar** e **Criar Lead** / **Salvar Alterações** (vira "Salvando…").
- O aviso do Omie (`OmieStatusBox`): verde "Cliente cadastrado no ERP desde dd/mm/aaaa" (com razão social e "cadastro INATIVO no Omie" quando for o caso), azul "Não encontrado no ERP" ou amarelo "Não foi possível consultar o ERP".

**Janela "Lead criado"** (título "✓ Lead Criado! (fechará em 4s)"): **Fechar** e **Abrir Formulário →**; mostra o cliente vinculado ou o aviso "Sem CNPJ/CPF vinculado ainda — pode ser resolvido no Formulário".

**Janela "Excluir lead?"**: **Cancelar** e **Sim, excluir lead** (desabilitado enquanto confere os vínculos e durante a exclusão).

**Detalhe**
- **Voltar para Leads** · **WhatsApp** · **Email** (abre o programa de e-mail do computador, `mailto:`; **não** passa pelo Inbox) · **Editar Lead** (abre a janela) · **Abrir Formulário** · **Qualificar → Dossier** / **Abrir Dossier** (desabilitado enquanto cria). WhatsApp e Email aparecem duas vezes (cabeçalho e cartão Contato). Telefone ou e-mail ausente gera o aviso "Telefone/Email não cadastrado."

### 2.1.6 Comportamento
- **Carga:** a lista lê os leads **não excluídos**, do mais novo ao mais antigo, juntando o cliente vinculado (só `cnpj, cpf, omie_cadastrado_desde, omie_verificado_em`). Em erro de rede mostra aviso e lista vazia (nunca "Carregando…" para sempre). A leitura da lista **não é paginada** (PC-5).
- **Salvar lead** (nesta ordem): valida Prédio, Contato, documento (conforme o tipo escolhido, com dígito verificador; vazio só com "documento pendente"), Contribuinte de ICMS, comissão (0–100), valor (inteiro, sem centavos) e **Responsável** (tem de ser da lista, quando ela carrega) → grava `leads` (insert com `id = 'LD-' + últimos 6 dígitos de Date.now()`, ou update) → grava a auditoria em `vp_logs` ("Lead criado"/"Lead editado", só os **nomes** dos campos alterados e status de→para; nunca telefone, e-mail ou valores) → se há CNPJ/CPF (ou o lead já tem cliente), cria ou atualiza o cliente pelo mesmo caminho do Formulário (`buscarOuCriarCliente`) e grava `leads.cliente_id` → se o status é Convertido e ainda sem cliente, `criarOuVincularDeLead` (PC-3) → se Convertido com cliente, vincula os pedidos de Quadro de Comando do lead → em segundo plano, grava no cliente a data do Omie (PC-4). Falha ao vincular cliente **não desfaz** o lead: avisa "Lead criado, mas falhou ao vincular cliente".
- **Buscar CNPJ:** consulta primeiro o Omie e, se achar, preenche telefone e e-mail (só campos vazios) e **sobrescreve a razão social** (`omie.razao_social || p.razaoSocial`) **sem** ir à consulta pública; se não achar ou o Omie falhar, usa a consulta pública (BrasilAPI), que também sobrescreve a razão social, e preenche o telefone se estiver vazio (**Conferido** no código em 31/10/2026). Mexer no número zera o aviso.
- **Excluir:** soft-delete (`excluido_em`/`excluido_por`), com `.select('id')` e 0 linhas = erro; sempre com a janela de confirmação; grava "Lead excluído" em `vp_logs`. A janela conta dossiês, formulários e cotações ligados (limite de 6 s por consulta; se estourar, diz "não foi possível verificar" e libera o botão).
- **Trilha** (`CrmLeadsTrilhaCalc`): formulários do lead são os que apontam para ele (`formularios_elevador.lead_id`) mais os sem lead do mesmo cliente, **só quando o cliente tem um único lead** (senão marca "sem lead definido"). Passos: Formulário (2), fornecedor respondeu (3), precificação finalizada (4), proposta montada (5), enviada (6), respondida (7), contrato assinado ou status Convertido (8). "Sem retorno" vira o grupo próprio; proposta cancelada ou recusada vai para "Revisar". Dias parado = desde a data mais recente registrada em qualquer desses itens. A ordem da fila é a dos grupos; dentro do grupo, maior valor e depois mais tempo parado. "Aguardando cotação", "Proposta enviada" e "Negociação" continuam manuais no `status` guardado. **Conferido** 31/12/2026 (código).

- **Qualificar → Dossier:** antes de criar, confere se o lead já tem dossiê (`limit(1)`: com 2 ou mais abre o primeiro; se a consulta falhar, **não cria nada**). Só cria com o lead em "Em qualificação" ou "Aguardando cotação" (senão avisa "Lead já está avançado. Crie Dossier manualmente."). Cria pelo `__DOSSIER.criarDeDossier`, grava "Lead convertido em Dossiê da Obra" em `vp_logs` e abre o dossiê. **O status do lead não muda.**
- **Abrir Formulário:** vai para `formulario-elevador` com `{ __prefillFromLead: lead }`; o Formulário pré-preenche telefone, e-mail, contato, prédio, observação "Originado do Lead…" e o cliente (se há `cliente_id`; senão mostra direto os campos de cliente). Quando o Formulário é gravado, guarda `lead_id`. **Equipamento nunca é herdado do lead.**
- **Detalhe:** trocar de lead zera cliente, histórico e dossiê antes da nova busca (evita mostrar dados do lead anterior). Depois de editar, o histórico recarrega e o cartão Cliente é atualizado com o cliente sincronizado.
- **Coluna "Está no Omie desde":** ao abrir a lista, consulta o Omie em segundo plano, **um cliente por vez**, no máximo **10 por carga** (PC-4).
- **Realtime:** não há; a tela só atualiza ao recarregar ou ao agir (PC-6).

### 2.1.7 Dados — o que lê e o que grava
- **Grava:** `leads` (insert, update de edição, de `cliente_id`, soft-delete); `propostas` (só no "Registrar envio", via `PropostaStore.markSent`); `clientes` (cria/atualiza e as colunas do Omie); `quadros_comando.cliente_id` (ao converter); `dossier_obra` (via `__DOSSIER.criarDeDossier`); `vp_logs` (módulo "Comercial").
- **Lê:** `leads` (com `clientes` embutido), `clientes`, `dossier_obra` (id por `lead_id`), `formularios_elevador` e `cotacoes` (só contagem, na janela de exclusão), `vp_logs` (histórico), a Edge Function `omie-buscar-cliente`, a BrasilAPI (`EnderecoAPI`). Para a trilha (`crm-leads-trilha-store.js`, só leitura, paginado): `formularios_elevador`, `cotacoes_elevador_fornecedor`, `precificacoes_elevador`, `propostas`, `contratos_venda_equipamentos` e as RPCs `crm_acesso()` e `crm_leads_vendedores()`.
- **Herda de:** a captura automática (PC-2) e a digitação do vendedor.
- **Doa para:** Cadastros › Clientes (cliente e vínculo), Formulário de Elevador (pré-preenchimento e `formularios_elevador.lead_id`), Dossiê da Obra (`dossier_obra.lead_id`), Dashboard (KPIs e funil de leads, módulo 1.1), busca global e `vp_logs`. Mapa completo em PC-1.
- **Colunas de `leads`** (Conferido no banco, 31/10/2026): `id` (texto), `date`, `building`, `contact`, `role`, `phone`, `email`, `origin`, `status`, `value` (**bigint**), `equip` (antigo), `owner`, `priority`, `next_action`, `created_at`, `cliente_id` (uuid), `documento_pendente`, `excluido_em`, `excluido_por`, `comissao_pct`, `especificacao_tecnica` (jsonb), `contribuinte_icms`; e `owner_email` (migration `20261228170000`, depois da conferência de 31/10). **Não existe `updated_at`.**

### 2.1.8 Regras e armadilhas
**Regras que existem por motivo — não reintroduza o bug que elas evitam:**
1. **Acesso ao Supabase só por `comercialSb()`** (devolve `null` se o Supabase não carregou); nunca `window.__VP_SB.sb` direto (se o script falhar, o acesso direto derruba a tela inteira).
2. **Exclusão é soft-delete, sempre.** Não use DELETE: as chaves de `cotacoes` e `formularios_elevador` apontam para o lead (bloqueiam), `dossier_obra.lead_id` ficaria órfão e `leads` **não tem política de DELETE** (a chave pública voltaria sem erro e sem apagar). O filtro `excluido_em is null` vale **só nas listagens** (lista, busca global, Dashboard e as telas de `crm.jsx`); **de propósito sem filtro:** Precificação (a fila vem do dossiê), histórico do cliente e buscas por id (incluindo o link direto `lead-detail`) — a janela promete que os registros ligados continuam acessíveis. Para recuperar: `update leads set excluido_em = null, excluido_por = null where id = '…'`.
3. **Toda gravação em `leads` que ALTERA uma linha confere o resultado** (`.select('id')`; 0 linhas = erro), porque um update barrado por RLS volta sem erro e sem linhas: excluir, salvar lead (edição), gravar `cliente_id` no Detalhe, `criarOuVincularDeLead` e os dois updates do passo de proposta assinada (`proposta-store.js`: status Convertido e `cliente_id`). **Conferido** no código em 31/10/2026. O **insert** do lead não precisa: insert barrado por RLS já devolve erro explícito.
4. **`LeadDetail` é só o estado vazio; todos os hooks ficam em `LeadDetailView`.** Não volte a pôr `if (!lead) return` antes de hooks (quebra a ordem de hooks do React). Cada efeito do detalhe (cliente, histórico, dossiê) zera o estado ao trocar de lead e usa a marca `alive`; o cliente zera para "carregando" (`undefined`), não para "sem cliente" (`null`). "Qualificar → Dossier" não cria nada enquanto a checagem do dossiê não terminou (evita dossiê duplicado).
5. **Não reponha `ModalNovoLead` num ramo "carregando":** `reloadLeads` não zera `leads` de propósito; zerar remonta a janela no meio do salvamento e a tela "Lead criado" nunca aparecia.
6. **O tipo escolhido define o documento:** Pessoa Física exige CPF (11 dígitos), Pessoa Jurídica exige CNPJ (14), os dois com dígito verificador (`EnderecoAPI.validarDocumento`); vazio só com "documento pendente". **Contribuinte de ICMS** é obrigatório.
7. **Comissão:** campo manual de 0 a 100; em branco = **2%** sem gravar o padrão (grava `null`; se o padrão mudar, muda para quem não escolheu). Não se liga a `regras_comissionamento` (a comissão do Financeiro é outro módulo).
8. **Prioridade** sempre por `priorityKey()` + `PRIORITY_VARIANT`/`PRIORITY_LABEL` (normaliza acento e maiúscula).
9. **Datas `aaaa-mm-dd`** formatadas com `isoParaDataBR()`, nunca `new Date('aaaa-mm-dd')` (cai um dia no fuso do Brasil) nem o `fmtDate` global (corta o ano). No histórico do detalhe, data sem hora é montada como data local.
10. **WhatsApp:** `waLink()` é o helper único (Detalhe e Canais): até 11 dígitos prefixa 55; 12 ou mais ficam como estão; sem telefone devolve `null`.
11. **Navegação** de um componente: `setSubsel` + `setRoute` recebidos por prop; `VpRouter.navigate()` sozinho só reescreve a URL.
12. **Status "Convertido" aparece nas três visões como "Fechados"**; o Dashboard continua contando os convertidos.
13. **Módulos de fora são conferidos antes de usar** (`EnderecoAPI`, `FormularioElevadorStore`, `CadastrosClientesStore`, `__DOSSIER`): se não carregaram, a janela avisa em vez de quebrar. **Erro ao gravar `leads.cliente_id` nunca é ignorado** (antes a janela dizia "Cliente vinculado" mesmo falhando).
14. **Status e origem automáticos:** só **Convertido** é aplicado pelo sistema (Proposta assinada, edição ou Kanban). "Aguardando cotação", "Proposta enviada" e "Negociação" são **sempre manuais** (Conferido: a única escrita automática de status em `leads` é a da Proposta assinada, em `proposta-store.js`).

**Armadilhas conhecidas (achados, sem correção — descrevem como o código se comporta):**
- **"Registrar envio" compara data local com data UTC.** `crm-leads-envio.js` recusa data "anterior à criação" comparando a data informada com os 10 primeiros caracteres de `criado_em` (UTC). Uma proposta criada depois das 21h de Brasília fica com a data do dia seguinte e não aceita o envio do próprio dia. Achado, sem correção. **Conferido** 31/12/2026 (código).
- **`owner_email` pode ficar velho.** Quando a lista de vendedores não carrega, a gravação escreve só o `owner` digitado e não limpa `owner_email`. Achado, sem correção. **Conferido** 31/12/2026 (código).

- **Origem fora da lista de escolha.** A janela só oferece 7 origens, mas as capturas automáticas gravam "Site verticalparts.com.br" e "Formulário Público — Quadro de Comando". Ao **editar** um lead assim, o seletor mostra a primeira opção ("Site") enquanto o valor guardado continua o original até alguém trocar. Na Conversão (2.3) "Site" e "Site verticalparts.com.br" contam separado.
- **Valor com centavos.** `value` é `bigint`: a janela agora **recusa** valor com centavos ou negativo, antes de gravar, com a mensagem "Valor estimado deve ser um número inteiro em reais, sem centavos" (revisão de 02/11/2026; **Conferido** no código, sem teste de tela). Antes enviava `parseFloat` e o banco devolvia erro técnico.
- **`id` do lead vem do relógio** (últimos 6 dígitos de `Date.now()`), igual na tela e na Edge Function: colisão é improvável, mas existe (a chave primária barra a repetição e a tela mostra o erro).
- **Dois botões iguais ao lado** em cada linha ("Abrir" e a própria linha clicável) e dois pares WhatsApp/Email no Detalhe.
- **Nome do log engana:** "Lead convertido em Dossiê da Obra" é gravado, mas o status do lead **não** vira Convertido.
- **O Detalhe de um lead excluído abre** por link direto (2.1.2).
- **`FormulariosPage`** (a rota `formularios`, os cartões do Formulário, usada por `app.jsx`) mora neste arquivo mas é do módulo 4; está descrita em `04_comercial_pre_venda.md` (4.1) e ainda não migrou de arquivo.

### 2.1.9 Testes
- Unitários (Conferido, rodados em 31/10/2026: 13 de 13 passam): `src/enderecos-api.test.js` (3, validação de CPF/CNPJ pelo tipo), `src/proposta-lead-cliente.test.js` (6, o passo "lead→cliente" da Proposta assinada) e `src/cadastros-clientes-vincula-quadros.test.js` (4, vincular os pedidos de Quadro ao converter). Há ainda 3 testes de `criarOuVincularDeLead` em `src/cadastros-nunca-excluir.test.js` (desempate por e-mail, por telefone e preferência pelo cliente ativo, #1228; e update barrado com 0 linhas), e 1 em `proposta-lead-cliente.test.js` (0 linhas no passo da assinatura), que fazem parte da suíte geral e não do total de 13.
- Trilha e envio: `crm-leads-trilha-calc.test.js` (10) e `crm-leads-envio.test.js` (4). **Conferido** (teste, 31/12/2026: passam; também `enderecos-api` 3, `proposta-lead-cliente` 7 e `cadastros-clientes-vincula-quadros` 4).
- E2E: `e2e/crm.spec.js` (Supabase **simulado**, nunca toca produção; **não rodei**, roda no CI): as três visões com endereço e paginação; a Fila filtra pelo próximo passo e não mostra valor a vendedor; "Registrar envio"; responsável da lista; quem vê valores; Detalhe por URL direta com WhatsApp (55 só no Brasil) e dossiê sem duplicar; dossiê com consulta falha; edição que loga sem telefone/e-mail e atualiza o histórico; Canais com o helper único; cartão de erro e "Tentar de novo" nas quatro telas de `crm.jsx`.
- **Sem teste:** salvar um lead (validações e a gravação do vínculo de cliente no Detalhe; o desempate e o 0 linhas de `criarOuVincularDeLead` têm teste), a janela de exclusão, a busca do CNPJ, a coluna "Está no Omie desde", o pré-preenchimento do Formulário e as duas Edge Functions de captura.

### 2.1.10 Pendências e decisões
Nenhuma decisão do Gelson registrada ainda para esta tela. Achados da 2.1.8 aguardam decisão (nenhum foi corrigido). Além deles:
1. **Restrição por vendedor** e **alçadas de ação** (ver 2.1.3) não existem; qualquer um com acesso à tela faz tudo.
2. ~~Responsável é texto livre~~ — escolhido em lista desde 28/12/2026; leads antigos com nome digitado continuam e aparecem assim no filtro.
3. **Status guardado sem atualização automática:** nem o Formulário nem o envio da Proposta mudam `status` (só a assinatura muda, para Convertido). A fila não depende dele (usa a trilha); Dashboard e exportação continuam mostrando o status guardado.
4. Tutorial e texto do "?" descrevem a tela antiga: **não se atualizam mais** (Art. 46; PC-10).
5. ~~Gravações de `leads` sem conferir linhas alteradas~~ — **resolvido em 31/10/2026** (regra 3 da 2.1.8).
6. **O `id` do lead é gerado no navegador com 6 dígitos do relógio** (`'LD-' + Date.now().toString().slice(-6)`, no salvar lead de `comercial.jsx`): esses 6 dígitos se repetem a cada cerca de 16,7 minutos, e a chave primária de `leads` é `id`, então um lead novo que caia nos mesmos 6 dígitos de um antigo (ou dois leads no mesmo instante) é **recusado pelo banco por chave repetida**. Hoje há 23 leads (banco, 31/10/2026): a chance é pequena e cresce com a base. O que a tela mostra nessa recusa **Não verificado**. Achado, sem correção; a regra doada por Cadastros (código pela sequência do banco, `01_geral.md` PC-9) é a saída natural. **Conferido** no código e na chave primária do banco, 31/10/2026.
7. **Nenhum gatilho de identidade em `leads`:** só há gatilhos de evento e de vínculo de quadros; o `id` não é protegido contra troca no banco (o Formulário tem `fn_formularios_elevador_protege` para isso, doado por Comercial | Pré-venda, `01_geral.md` PC-9). **Conferido** (lista de gatilhos, 31/10/2026; não testei um UPDATE). Achado, sem correção.

#### Proposta de melhorias da tela de Leads (28/12/2026) — T001 a T003 e T005 a T007 implementadas; T004 (Prioridade e Origem em branco) e T008 (aviso semanal) pendentes
**Specify.** A tela passa a responder, por lead: foi feita proposta? foi enviada? o cliente respondeu? fechou? qual o valor? há quanto tempo está parado? qual o próximo passo?
- **FR01** Trilha de 8 passos por lead: Lead, Cotação (Formulário), Fornecedor respondeu, Preço (precificação finalizada), Proposta montada, Enviada, Cliente respondeu, Fechou. Calculada do que já existe (`formularios_elevador`, `cotacoes_elevador_fornecedor`, `precificacoes_elevador`, `propostas`, `contratos_venda_equipamentos`), nunca digitada.
- **FR02** Lista organizada pelo próximo passo (Enviar proposta, Precificar, Pedir preço, Fazer contato, Revisar, Fechados), com botão que leva à tela do passo.
- **FR03** Valor vem da proposta vigente; sem proposta, "sem preço" (o valor digitado no lead vira reserva).
- **FR04** "Parado há N dias" desde o último passo registrado.
- **FR05** Contrato assinado marca o lead como fechado, mesmo que o `status` guardado diga outra coisa; a divergência aparece.
- **FR06** Cadastro novo sem Prioridade e Origem pré-escolhidas; Responsável obrigatório.
- **FR07** (pedido do Gelson, 28/12/2026) Layout novo, mais bonito e intuitivo, a partir do protótipo desenhado em 28/12/2026, e responsivo: usável no celular (390 px) sem rolagem lateral.
**Fora do escopo:** mudar Propostas & Conversão (2.3), que continua dona do acompanhamento e do SLA de proposta; enviar qualquer coisa sozinho.
**Achados que sustentam a proposta (Conferido, banco, 28/12/2026):** dos 13 leads reais, há lead com contrato assinado ainda "Em qualificação"; há propostas em rascunho, sem registro de envio; há vínculo lead e cotação que só existe pelo cliente (sem `formularios_elevador.lead_id`).
**Clarify (respondido pelo Gelson em 28/12/2026):** (1) proposta enviada por fora do sistema ganha o botão "Registrar envio": **sim**; (2) lead e cotação podem ser ligados pelo cliente quando não há vínculo direto: **sim**; (3) o vendedor vê **apenas os valores dos leads dele**; (4) lead parado há mais de 60 dias avisa **o vendedor dono e a Jéssica**.
- **FR08** "Registrar envio" grava o envio feito por fora (canal e data). **FR09** Ligação pelo cliente é mostrada como tal; com mais de um lead no mesmo cliente, não escolhe sozinho. **FR10** Vendedor vê valor só dos próprios leads (enquanto a #571 não fechar, é trava de tela, não segurança). **FR11** Aviso de lead parado há mais de 60 dias ao dono e à Jéssica.
- **Valores (respondido em 28/12/2026):** além do dono do lead, a gestão e a Jéssica veem todos os valores.
- **Aviso (respondido em 28/12/2026):** lead parado há mais de 60 dias avisa os 5 da gestão (`crm_gestores`; a Jéssica é um deles) e o dono; sem dono, só a gestão.
- O protótipo tem versão de celular (390 px), conferida em 28/12/2026 no desenho, não no sistema.

**Plan.**
- **Cálculo** puro em `src/crm-leads-trilha-calc.js`: passo atual, próximo passo, valor, dias parado, fila. Leitura em `src/crm-leads-trilha-store.js`. Tela em arquivo novo (`src/crm-leads-fila.jsx`), sem crescer `comercial.jsx`; o Kanban, o Detalhe e as janelas continuam.
- **Dono do lead:** `leads.owner` é texto livre (**Conferido**, banco, 28/12/2026: há nome com erro de digitação e nome só com o primeiro nome). Passa a ser escolhido da lista `crm_vendedores`, gravado em coluna nova `leads.owner_email` (migration, só com "Confirmo"). O texto antigo fica; o vínculo dos leads atuais é conferido um a um com o Gelson.
- **Quem vê valor (plano; superado):** previa gestão por `crm_acesso()` e o vendedor nos próprios leads. **Vale hoje** a lista de `VpValores.PODEM` (2.1.3), decisão posterior de 28/12/2026; o mesmo vale para o FR10 e o "vendedor vê só os dos leads dele" acima.
- **Registrar envio:** reaproveita o acompanhamento de Propostas & Conversão (`crm-propostas-store.js`); se ele não guardar canal e data do envio, a diferença volta ao Gelson antes de criar coluna.
- **Aviso:** um resumo por pessoa, **uma vez por semana** (segunda), não um por lead. Sem dono: só gestão. Canal `alertas` (WhatsApp pelo gi-avisos). Cron e função só com "Confirmo".

**Tasks.**
- T001 Cálculo da trilha com testes.
- T002 Leitura (store).
- T003 Tela nova em fila, computador e celular, conferida no navegador nas duas larguras.
- T004 Cadastro: Prioridade e Origem em branco; Responsável obrigatório, escolhido da lista (depende de T005).
- T005 Migration `leads.owner_email` ("Confirmo") e vínculo dos leads atuais.
- T006 Valor visível só para dono e gestão.
- T007 "Registrar envio".
- T008 Aviso semanal (função, cron, "Confirmo"), com simulação antes.
- T009 Teste E2E, documento do módulo e `npm run rag`.

**Analyze.** (1) Sem `owner_email`, FR10 e FR11 não funcionam: T005 vem antes de T006 e T008. (2) Ligar lead e cotação pelo cliente pode juntar obras diferentes do mesmo cliente: a tela mostra que o vínculo é pelo cliente. (3) Não duplicar o SLA de Propostas & Conversão. (4) O primeiro aviso pegaria muitos leads de uma vez: simular e mostrar o texto antes. (5) Nada aqui fecha o acesso público ao banco (#571).

### 2.1.11 Histórico (só o que ainda ensina)
- **15/08/2026:** o lead deixou de coletar equipamento; só o Formulário aloca equipamento.
- **26/09/2026 (Herdado):** carga inicial da coluna "Está no Omie desde" nos 4 leads que tinham cliente (CTIS desde 09/04/2024; Pirâmide/Grownt desde 21/12/2021; Condomínio Bloco C e Ribeiro Caram não estavam no Omie).
- **26/09/2026:** robustez (E01–E11) e busca do CNPJ no Omie; botão de excluir (soft-delete); campo Status (`LEAD_STATUSES`) e coluna "Está no Omie desde"; Leads migrou de "Comercial | Pré-venda" para o grupo CRM (as alocações dos colaboradores foram migradas junto).
- **04/10/2026:** documento pelo tipo escolhido (CPF/CNPJ com dígito verificador) e comissão manual (2% se em branco).
- **14/10/2026:** lead Convertido deixa de morar em Leads (vai para Cadastros › Clientes).
- **16/10/2026:** Contribuinte de ICMS obrigatório no lead.
- **31/10/2026 (#1200 a #1203):** Kanban confere a gravação; log de criação/edição; página volta à 1 ao filtrar, KPI só dos em aberto e `waLink` único; cartão de erro com retry nas telas de `crm.jsx`.
- **31/10/2026 (reconferência do documento):** todas as gravações que alteram `leads` passaram a conferir as linhas alteradas (`.select('id')`; 0 linhas = erro): salvar lead (edição), `cliente_id` no Detalhe, `criarOuVincularDeLead` e os 2 updates do passo de proposta assinada. Testes novos: `proposta-lead-cliente.test.js` (0 linhas vira falha do passo) e `cadastros-nunca-excluir.test.js` (0 linhas lança erro).
- **27–28/12/2026:** fila de trabalho com trilha, "Registrar envio", três visões com endereço (o Kanban deixou de mudar status por arraste), responsável em lista e valores restritos.
- **31/10/2026 (#1228, T8 de Cadastros):** `criarOuVincularDeLead` desempata clientes de mesmo nome pelo e-mail, depois pelo telefone do lead.
- **02/11/2026 (revisão de código do módulo):** (1) "Qualificar → Dossier" passa a gravar `dossier_obra.cliente_id` quando o lead já tem cliente (antes só `lead_id`; a "Vida do Cliente" não achava a obra); (2) valor com centavos é recusado na janela; (3) em **Editar Lead** o botão "Salvar" fica desabilitado ("Carregando cliente…") até os dados do cliente chegarem, para não mandar documento vazio ao cliente vinculado; (4) o relógio de 4 s da janela "Lead criado" deixa de reiniciar a cada atualização da lista; (5) **editar um lead que já tem cliente deixa de apagar o endereço, a cidade, a UF e a inscrição estadual do cliente**: `buscarOuCriarCliente` (com `clienteIdProvisorio`) só sobrescreve os campos opcionais que a chamada informa, e a janela do Lead não informa nenhum deles (**Conferido** no banco: 5 dos 9 clientes ligados a leads tinham endereço, cidade ou UF; teste `formulario-cliente-provisorio.test.js`). **Fora desta correção (achados, sem mudança):** até 10 consultas seguidas ao Omie por carga da lista (Art. 30); a busca junta prédio e contato sem separador; o filtro de responsável não zera quando o nome some da lista.

---

## 2.2 Canais

### 2.2.1 O que é
Lista dos leads que têm telefone ou e-mail, para chamar pelo **WhatsApp** com um clique e uma mensagem de apresentação pronta. Só consulta e abre o WhatsApp: não cadastra nem edita lead (use a 2.1) e **não envia e-mail** (o e-mail é do Inbox, módulo 1). Escopo decidido em 26/09/2026: só e-mail e WhatsApp (SMS, notificação push e redes sociais ficaram de fora).

### 2.2.2 Rota e arquivos
- `/crm/crm-canais` (id `crm-canais`); menu "CRM", 3º item (ícone e-mail). Tela: `CRMCanaisPage` em `src/crm.jsx` (carrega **depois** de `comercial.jsx` e usa `comercialSb`, `LEAD_STATUSES` e `waLink` expostos em `window`). Recebe `setRoute` e `setSubsel` como props. Texto do "?" em `HELP_TOPICS['crm-canais']` e tutorial `crm/canais` (PC-10). **Selo:** Conferido 31/10/2026.

### 2.2.3 Perfil e acesso
Igual à 2.1.3: sem alçada de ação, sem restrição por vendedor; vê todos os leads ativos.

### 2.2.4 O que a tela mostra
Cabeçalho "CRM · Canais / Canais" com a frase "WhatsApp e e-mail de cada lead — disparo rápido, sem sair do CRM."; cartão **"Como funciona"** (explica que o e-mail com lead vinculado a uma cotação já aparece no Inbox e no histórico do lead, e que o WhatsApp abre na conversa real); tabela **Lead · Contato · Telefone · E-mail · Origem** + botão. Vazio: "Nenhum lead com telefone ou e-mail cadastrado ainda."; erro: cartão de erro (PC-5).

### 2.2.5 Botões e controles
- **WhatsApp** por linha (abre `wa.me` em nova aba; sem telefone mostra "Sem telefone"). **Clicar na linha** abre o Detalhe do Lead (`setSubsel(lead)` + `setRoute('lead-detail')`). **Tentar de novo** só no cartão de erro. Não há busca, filtro nem ordenação.

### 2.2.6 Comportamento
Lê os leads (PC-5), mantém os que têm telefone **ou** e-mail e lista do mais novo ao mais antigo. A mensagem pronta é "Olá <contato>, tudo bem? Aqui é da VerticalParts." (`waLink`). Nenhum envio é registrado em lugar nenhum: **abrir o WhatsApp não grava histórico** do contato.

### 2.2.7 Dados — o que lê e o que grava
- **Lê:** `leads` (não excluídos). **Grava:** nada. **Doa:** nada (a navegação leva ao Detalhe, 2.1).

### 2.2.8 Regras e armadilhas
- O helper `waLink` é o mesmo do Detalhe (2.1.8, regra 10); não crie outro.
- O botão de e-mail do Detalhe (2.1.5) usa `mailto:` e **não** passa pelo Inbox; a frase do cartão "Como funciona" fala do Inbox para e-mail **já vinculado a cotação**. Os dois dizem coisas diferentes e estão certos: o primeiro é um atalho do computador; o segundo é o histórico real.

### 2.2.9 Testes
E2E `e2e/crm.spec.js`: "Canais: WhatsApp usa o helper único" e "Canais: falha de leitura mostra cartão de erro e Tentar de novo recupera" (Supabase simulado; rodam no CI; **não rodei agora**).

### 2.2.10 Pendências e decisões
1. Abrir o WhatsApp não deixa rastro (nem em `vp_logs`): quem ligou para quem não aparece no histórico do lead.
2. Sem busca nem filtro: com muitos leads a lista fica longa.
3. Tutorial desatualizado: não se atualiza mais (Art. 46; PC-10).

### 2.2.11 Histórico (só o que ainda ensina)
- **26/09/2026:** tela criada com escopo de WhatsApp e e-mail.
- **31/10/2026 (#1202, #1203):** botão usa o `waLink` único; leitura paginada e cartão de erro.

---

## 2.3 Propostas & Conversão

### 2.3.1 O que é
Duas coisas, numa tela só: o painel **"Propostas & SLA"** — todas as propostas comerciais emitidas (Omie **e** Hub), taxa de conversão, os dois SLAs (follow-up e emissão) e a gaveta para **tratar** cada proposta (registrar follow-up, encerrar como Perdida com motivo, marcar Ganha, reabrir) — e a aba **"Origem dos Leads"**, preservada ao pé da letra da antiga tela "Conversão" (26/09/2026): de onde vêm os leads, com barra de comparação. "Propostas & SLA" é restrito à gestão e aos vendedores cadastrados; "Origem dos Leads" é igual à 2.1.3 para todo mundo.

### 2.3.2 Rota e arquivos
`/crm/crm-conversao` (id `crm-conversao`, preservado — não quebra link/favorito antigo); menu "CRM", 4º item, rótulo **"Propostas & Conversão"** (ícone seta, `src/shell.jsx`). Tela-mãe `CRMConversaoPage` (decide o acesso e as abas; desde 27/12/2026 tem também a aba **"Lead → Cliente"**, `CRMLeadClientePanel`, que é a antiga Automação 2.4, link `/crm/crm-conversao/lead-cliente`, para todos que abrem a tela) e `CRMOrigemLeadsPanel` (a antiga "Conversão", intocada por dentro) em `src/crm.jsx`; painel `CRMPropostasPanel` em `src/crm-propostas.jsx`; gaveta "Tratar Proposta" (`CPDrawerTratar`) em `src/crm-propostas-drawer.jsx`; CSS próprio em `styles/crm-propostas.css`. Motor/store (Fase 6A, intocados): `src/crm-propostas-calc.js` (`window.CrmPropostasCalc`) e `src/crm-propostas-store.js` (`window.CrmPropostasStore`). Texto do "?" e tutorial `crm/conversao` (PC-10, **superado pelo Art. 46** — ajuda passou a ser o Copiloto, não se atualiza mais o tutorial). **Selo:** Conferido 26/12/2026 (Fase 6B, issue #1556).

### 2.3.3 Perfil e acesso
**"Origem dos Leads":** igual à 2.1.3 (qualquer um que acesse o módulo CRM). **"Propostas & SLA":** só quem `CrmMetasStore.acesso()` libera — **gestão** (`crm_gestores`) vê tudo e filtra por vendedor (Ranking); **vendedor** (e-mail do login igual ao cadastro no Omie **ou** `vendedor_id` no Hub) vê só as próprias propostas, sem Ranking e sem o botão "Configurar SLA" (mesma regra de acesso de Vendas e Metas, 2.6 — a RLS das 4 tabelas da Fase 6A já filtra isso no banco). A aba **"Lead → Cliente"** (2.4) aparece para todos que abrem a tela. **Valores em R$:** esta tela **não** aplica `VpValores` — quem é gestão mas não está em `VpValores.PODEM` vê aqui os valores que Vendas e Metas borram (achado 2.3.10, item 8). Sem nenhum dos dois, a aba "Propostas & SLA" **nem aparece**: só um aviso discreto ("O painel de Propostas & SLA é restrito à gestão e aos vendedores cadastrados") acima da Origem dos Leads, que continua normal.

### 2.3.4 O que a tela mostra
**Acesso liberado** (gestão ou vendedor) abre direto em "Propostas & SLA":
- **Barra de controles:** segmentado **Tudo · Omie · Hub** (`?origem=`); pílula de período **De/Até** (`CPPeriodoSeletor`, mesmo visual da Fase 5 de Vendas e Metas — atalhos Últimos 7 dias/Mês atual/Mês anterior/Últimos 30 dias/Ano atual + calendário livre, `?de=&ate=`); botão **Configurar SLA** (só gestão); botão **Exportar CSV**.
- **Hero escuro** (`.cm-heroi`, reaproveitado de Vendas e Metas): número grande = taxa de conversão sobre as decididas; ao lado, valor em aberto no funil, emitidas/abertas/convertidas/perdidas; faixa vermelha quando há SLA de follow-up estourado; com vendedor filtrado (só gestão), mostra **a foto real do vendedor** (`CMRosto`, mesma fonte de `/crm/crm-metas` — ver 2.3.7) ou as iniciais quando não há foto, e "← Toda a equipe"; em modo vendedor, "Suas propostas".
- **5 KPIs:** Propostas Emitidas (quebra Omie/Hub, ou "somente Hub"/"somente Omie" quando o segmentado filtra uma origem só, 26/12/2026) · Taxa de Conversão (as duas fórmulas) · **Valor Convertido** (soma, por proposta convertida, do valor REAL vendido — `crm_vendas` pelo `numero_pedido`, Omie; `valorTotal` da proposta, Hub — nunca `crm_propostas_omie.valor_total` sozinho, que é só o saldo ainda não enviado; mostra o bruto, e só quando há devolução acrescenta "líquido R$Y (R$Z devolvido)"; 27/12/2026, corrigido no mesmo dia depois do achado da §2.6 "`crm_propostas_omie.valor_total` não é o valor vendido") · SLA de Follow-up (média + quantas estouradas, com destaque vermelho quando > 0) · SLA de Emissão (Hub; "—" com "sem vínculo histórico com formulário" quando não há dado, nunca um zero inventado).
- **Painel analítico**, 2 colunas: **Ranking de Vendedores** (só gestão; cada linha com a foto real do vendedor, igual ao Hero; clicar filtra a tela inteira, `?vendedor=`) e **Motivos de Perda & Estágios em Aberto** (duas barras dentro do mesmo cartão: motivos de quem perdeu, e em que estágio estão as propostas abertas — Aberta/Em negociação/Aguardando cliente/Sem resposta).
- **Fila de ação & Lista de propostas:** pílulas **Precisam de tratamento · Abertas · Convertidas · Perdidas · Todas** (cada uma com a contagem ao lado) + busca por nº/cliente/vendedor; tabela com Origem, Nº, Cliente, Vendedor, Emissão, Valor, Estágio/Status, SLA Follow-up, SLA Emissão e botão **Tratar**.

**Sem acesso:** só o aviso + "Origem dos Leads" (2.3.4 antigo, inalterado): cabeçalho "N leads capturados · de onde eles vieram", cartão Fontes de captura (barra por origem) e cartão Captura automática do site.

### 2.3.5 Botões e controles
- **Tudo/Omie/Hub**, **pílula de período**, **Configurar SLA** (modal: 2 campos numéricos, 1–60 dias úteis cada), **Exportar CSV** (exporta exatamente o recorte filtrado — origem + vendedor + busca + pílula — com a mesma proteção de fórmula de `CrmMetasCalc.csv()`).
- **Ranking de Vendedores:** clique no rosto/linha filtra (`?vendedor=`); clicar de novo no mesmo tira o filtro.
- **Pílulas da fila** e **busca**: filtram só a lista de baixo (não mexem no Hero/KPIs/painel analítico, que são sempre do recorte origem+vendedor+período).
- **Tratar** (por linha): abre a gaveta `CPDrawerTratar`. Dentro dela, conforme o status da proposta: **aberta** → formulário de follow-up (estágio + próximo contato opcional + observação + Salvar) e, abaixo, **Encerrar como Perdida** (exige escolher o motivo antes de confirmar) ou **Marcar como Ganha**; **perdida** → **Reabrir**; **convertida/cancelada** → só leitura (resumo + histórico, sem ação — são fatos, não se reescrevem pela tratativa). Histórico da proposta sempre visível, mais recente primeiro.
- "Tentar de novo" no cartão de erro de qualquer um dos dois painéis.

### 2.3.6 Comportamento
`CRMConversaoPage` chama `CrmMetasStore.acesso()` ao montar (igual a 2.6); falha vira "sem acesso" (nunca trava a tela). Sem aba escolhida na URL e com acesso liberado, troca sozinha para "Propostas & SLA" (pelo `setAba` do próprio `useRouteTab`, 1 vez, assim que o acesso resolve — **não** por `VpRouter.navigate` direto, que só reescreve a URL e não atualiza o estado React da aba sozinho); escolha explícita da pessoa (inclusive "Origem dos Leads") nunca é desfeita. `CRMPropostasPanel` chama `CrmPropostasStore.carregar(de, ate, hoje)` a cada troca de período, normaliza com `CrmPropostasCalc.normalizarPropostas` e deriva tudo (`resumoConversao`, `filtrarPropostas`) em memória — filtro de origem/vendedor/busca/pílula nunca refaz a consulta ao banco. Depois de **Salvar follow-up / Perdida / Ganha / Reabrir**, a tratativa nova entra no estado local (`tratativas`) e a lista se recalcula na hora, sem recarregar o banco (só o histórico da gaveta é relido).
- **Cross-filter período + origem + vendedor (26/12/2026, Fase 6B.2, issue #1559 — achado real do Gelson, "números parecendo mockados" em produção):** até esta correção, `CRMPropostasPanel` calculava `resumoConversao` sobre a lista **inteira** (sem aplicar `?origem=`/`?vendedor=` nem o período De/Até) e só a tabela de baixo passava por `filtrarPropostas` — Hero, os 4 KPIs, o Ranking e o cartão de Motivos de Perda/Estágios ficavam **congelados** ao trocar Tudo/Omie/Hub, clicar num vendedor do Ranking ou mudar o período. Corrigido no mesmo padrão de cross-filter de `/crm/crm-metas` (`cortar('vend')` + `noPeriodo`, PC-8): `baseOrigem = CrmPropostasCalc.filtrarPropostas(propostas, { de, ate, origem })` (sem vendedor — alimenta só o **Ranking**, que precisa continuar clicável mesmo com um vendedor já escolhido) e `base = filtrarPropostas(baseOrigem, { vendedorChave })` (alimenta Hero, KPIs, Motivos de Perda/Estágios e a tabela). `resumoConversao` agora roda sobre `base` (e sobre `baseOrigem`, só pra tirar o `.ranking`), nunca mais sobre a lista bruta.
- **Período De/Até agora filtra de verdade, por `dataEmissao` (mesmo achado, 26/12/2026):** `filtrarPropostas` ganhou os parâmetros `de`/`ate` (comparação direta em `"AAAA-MM-DD"`, igual ao resto do calc). **Achado real, conferido no banco**: `propostas` (Hub) tem 301 registros com `numero_documento` no formato antigo `LEGADO-NNN` (import legado legítimo — ver `04_comercial_pre_venda.md` tema 15, "formatos antigos... decisão do Gelson", **não é lixo nem teste**) com `status='enviada'` e **nenhum com `enviada_em` preenchido** — o motor da 6A (`crm-propostas-store.js`) já busca "propostas abertas mesmo fora do período, pra não esconder follow-up pendente" (comentário original, ainda válido pro que a Edge Function/consulta traz do banco), mas como nada filtrava por `dataEmissao` depois, essas ~300 propostas de Fev–Ago/2026 entravam inteiras em "Mês atual"/"Últimos 7 dias", inflando Emitidas/Taxa de Conversão/Valor em Aberto/Ranking com dado de meses passados. Hoje `dataEmissao` (= `enviada_em`, senão `criado_em`) precisa cair dentro de `[de, ate]` pra contar em QUALQUER métrica da tela, pílula e tabela incluídas — alargar o período no calendário é o único jeito de voltar a ver propostas antigas, nunca mistura silenciosa.
- **Registro de teste identificável (mesmo achado, 26/12/2026):** 3 propostas do Hub da carga legada (`LEGADO-168` "teste", `LEGADO-169` "Teste Gelson Simões", `LEGADO-203` "Cliente - Elevador_Teste (editado via teste)") são descartadas por `CrmPropostasCalc.pareceTeste(titulo)` (substring "teste", sem acento/caixa) dentro de `normalizarPropostas` — nunca entram na lista normalizada, de nenhuma tela/filtro. **Não filtra por prefixo `LEGADO-`**: esse formato é legítimo (ver bullet acima).

### 2.3.7 Dados — o que lê e o que grava
**Lê (Propostas & SLA):** `crm_propostas_omie`, `propostas` (Hub, `status <> 'rascunho'`, agora também `cliente_id` e `cliente:data_json->cliente`, 26/12/2026), `crm_propostas_tratativas`, `crm_sla_config`, `crm_clientes`, `crm_vendedores`, `formularios_elevador`, `leads`, `perfis`, `colaboradores_vpsistema` (nome/email/avatar_url — foto do vendedor no Hero e no Ranking, 26/12/2026) e, desde 26/12/2026, **`clientes`** (Cadastros Mestres, `id`/`razao_social` — fallback do nome do cliente do Hub, ver bullet abaixo) — todas via `CrmPropostasStore.carregar` (Fase 6A). **Grava:** `crm_propostas_tratativas` (upsert) + `crm_propostas_historico` (insert, imutável) ao tratar uma proposta; `crm_sla_config` ao salvar a configuração de SLA. **Nunca escreve** em `propostas`/`crm_propostas_omie`/Omie/Hub original. **Origem dos Leads:** igual a antes — só lê `leads`.
- **Foto do vendedor — mesma regra de `/crm/crm-metas` (`fotoDe` em `crm-metas.jsx`), agora em `CrmPropostasCalc.fotoDoVendedor` (pura, testada):** casa `colaboradores_vpsistema` por e-mail (é o que `vendedorChave` já é, quando existe — ver `vendedorInfoOmie`/`Hub`, 2.3.6/PC-8) e só cai pro nome quando a chave é sintética (`"omie:10"`/`"hub:uuid"`, vendedor sem e-mail cadastrado em nenhum dos dois lados). Sem correspondência, `null` — a tela mostra as iniciais, nunca quebra.
- **Nome do cliente do Hub (26/12/2026, Fase 6B.2, issue #1559 — achado real da auditoria):** `clienteNome` usava só `propostas.titulo` (às vezes duplicado — "X · X" —, às vezes a descrição da obra, nunca pensado pra ser "o nome do cliente"). Conferido no banco (313 propostas não-rascunho): 12 têm `data_json.cliente.nome` preenchido (inclusive sem `cliente_id`, como a 955/AKAI — vem do editor, mais confiável que o `titulo`); 161 não têm o JSON mas têm `cliente_id` (cai pro cadastro: ex. `LEGADO-402` "MSB ELEVADORES - Elevador" no título vira "MSB ELEVADORES" puro); as 140 restantes não têm nenhum dos dois e usam o `titulo` como sempre foi. `CrmPropostasCalc.clienteNomeHub(p, clientesHubMap)` (pura, testada) tenta nesta ordem: `data_json.cliente.nome` (vem no `cliente:data_json->cliente` do select) → `clientes.razao_social` via `cliente_id` → `titulo` como último recurso.

### 2.3.8 Regras e armadilhas
- **Convertida/cancelada são fatos, não se desfazem pela tratativa.** `CrmPropostasCalc.statusFunilOmie/Hub` checa o estado nativo (`o.convertida`/Hub `status==='aprovada'`, cancelado/recusado/expirado) **antes** de olhar a tratativa marcada "perdida" — por isso a gaveta só oferece "Reabrir" quando a proposta está **perdida** (decisão da gestão), nunca quando está convertida/cancelada de verdade.
- **`?vendedor=` só vale em modo gestão.** Em modo vendedor a RLS da Fase 6A já devolve só as propostas da própria pessoa — aplicar o filtro de novo no front seria redundante e escondia o Ranking (que nem aparece nesse modo).
- **Estágio só existe dentro de "aberta".** Uma proposta "perdida"/"convertida" guarda o último `status_tratativa` gravado (ex. `'perdida'`), mas isso não entra no cartão "Estágios em Aberto" (`resumoConversao.estagiosAbertos` só conta `statusFunil === 'aberta'`).
- **O texto "Falta só configurar a ação de Webhook no Elementor" (Origem dos Leads) continua de propósito** — o Webhook **ainda não está no ar** (2.3.10, item antigo #1204). Origens parecidas continuam contando separado ("Site" × "Site verticalparts.com.br"; ver 2.1.8).
- **"Conversão" na Origem dos Leads é origem**, não taxa; a taxa de conversão de leads está na Análise (2.5) — a taxa **daqui** (2.3) é de **propostas**, outra conta, com outro denominador. Nenhuma das duas é a "Conversão Lead→Proposta" do Dashboard (1.1), que mede lead com proposta enviada, não proposta decidida.

### 2.3.9 Testes
**27/12/2026 (KPI "Valor Convertido", pedido direto do Gelson vendo a tela em produção, "CEO vai cobrar esses detalhes"):** `resumoConversao` ganhou `valorConvertido` (soma de `valorTotal` só das `statusFunil === 'convertida'`, mesmo padrão de `valorAberto`) e o ranking por vendedor ganhou `r.valorConvertido` (ainda não exibido na UI do Ranking — só no KPI agregado, que foi o pedido). 2 testes novos (soma com a 1ª convertida da suíte existente, `0` sem nenhuma convertida, soma de 2+ convertidas com centavos) — 20 no total. 5º card na grade (`grid-5`, já usada por Dashboard/Importação Varejo). Validado por `npm test` (1593/1593) e lint; **não testado com clique real** (sem acesso interativo ao Hub nesta sessão — mesma limitação já registrada em 2.3.9/26-12).

**27/12/2026, mesmo dia (correção da fonte do valor — ver §2.6 "`crm_propostas_omie.valor_total` não é o valor vendido"):** `valorConvertido` acima estava certo na fórmula mas errado na fonte — `valorTotal` de uma proposta Omie convertida é só o saldo não enviado, não o valor vendido (achava R$ 0,00 com 2 convertidas reais somando R$ 18.486,15). `resumoConversao` ganhou o parâmetro opcional `vendasPorNumero` (Map de `valorVendidoPorNumero(vendas)`, nova função pura que soma `crm_vendas.valor_total` por `numero_pedido`, bruto e devolvido à parte) e `valorRealConvertido(proposta, vendasPorNumero)` (função única, reaproveitada por `resumoConversao`, pela linha da tabela `CPLinhaProposta` e pelo "Exportar CSV" — Art. 44, nunca 2 contas divergentes do mesmo valor): Omie convertida com venda casada usa o valor real; Hub, ou Omie sem venda casada ainda, cai no `valorTotal` da proposta (nunca inventa valor maior). Ganhos novos no `resumoConversao`: `valorConvertidoDevolvido` e `valorConvertidoLiquido` (bruto − devolvido); mostrados no KPI e na linha da tabela só quando há devolução (decisão do Gelson, "mostre os dois"). `CrmPropostasStore.carregar` passou a ler `crm_vendas` inteira (~5 mil linhas, sem filtro de período — só é fonte de valor pra proposta já filtrada). 6 testes novos (24 no total), incluindo a reprodução literal do pedido 31305 (sem a correção dá 0; com ela, R$ 13.249,46 — bate com o valor conferido ao vivo no Omie). `npm test` 1600/1600, lint, cache-bust ok (`crm-propostas-calc.js` v5→v6, `-store.js` v3→v4, `crm-propostas.jsx` v5→v6). **Não testado com clique real** (mesma limitação de sempre nesta sessão).

Unitários: `src/crm-propostas-calc.test.js` (25 casos em 31/12/2026; — `diasUteisEntre`, agrupamento de propostas parciais do Omie, status do funil, os dois SLAs, unificação de vendedor, `resumoConversao` — incluindo `estagiosAbertos` —, `filtrarPropostas` (origem/vendedor/busca/pílula **e**, desde 26/12/2026, período `de`/`ate` e cross-filter período+origem+vendedor combinados), `filaTratamento`, `fotoDoVendedor`, e os 3 novos de 26/12/2026 — `pareceTeste`, `clienteNomeHub` e `normalizarPropostas` descartando proposta de teste do Hub). E2E: `e2e/crm.spec.js` (11/11) e o laço das quatro telas de erro/"Tentar de novo" rodados de verdade nesta sessão, sem regressão (Chromium real, sandbox com `executablePath` próprio — ver `01_geral.md` PC-9); smoke test de `crm-conversao` (`e2e/smoke.spec.js`) também rodado, verde. **Testado interativamente em Playwright (Chromium real, dados simulados, fora do repositório — não virou arquivo `.spec.js` commitado, mesmo padrão já usado nas Fases 2/3/5 de Vendas e Metas):** modo gestão abre direto em "Propostas & SLA"; Hero/KPIs/Ranking corretos; clique no vendedor do Ranking grava `?vendedor=`; pílulas e busca filtram a lista; gaveta registra follow-up (estágio aparece na linha), bloqueia "Confirmar — Perdida" sem motivo e libera ao escolher um, encerra como Perdida (cartão de Motivos de Perda atualiza na hora, pílula "Perdidas" sobe), e "Reabrir" devolve a proposta para "Abertas" sem recarregar; modal Configurar SLA salva; aba "Origem dos Leads" abre. Modo vendedor: sem Ranking, sem "Configurar SLA", Hero diz "Suas propostas". Sem acesso: só o aviso + "Origem dos Leads", sem a aba "Propostas & SLA". **Zero erro de console/`pageerror`** em todas as rodadas (um único `console.error` de 403 em cada rodada vem de `rpc/boletos_avisos_pode`, chamada de outra parte do shell não coberta pelo mock — mesma classe de ruído que `e2e/helpers.js` já trata como não contável, nada ligado a esta entrega). **`fotoDoVendedor` (26/12/2026): só testado por unidade** (e-mail casa, chave sintética cai pro nome, sem correspondência dá `null`) — não vi com os olhos uma foto real de `colaboradores_vpsistema.avatar_url` renderizada no Hero/Ranking em produção (sem acesso interativo ao Hub nesta sessão); a regra é a mesma, linha a linha, de `fotoDe` em `crm-metas.jsx`, já validada lá. **Verificação da Fase 6B.2 (issue #1559, 26/12/2026):** além dos 6 testes unitários novos, rodei um script Node fora do repositório puxando os dados REAIS de produção (`propostas`, `crm_propostas_omie`, `clientes`, etc., via leitura direta no banco) através do `CrmPropostasCalc` de verdade (`require`, mesmo módulo que o navegador carrega) — confirmei que "Mês atual" caiu de 329 (igual à lista inteira, o bug) para 19 (só Omie; Hub = 0, honesto) e que o cross-filter origem+vendedor bate exatamente com o Ranking recalculado (ex.: Guilherme Garcia, 76 emitidas no ano, 72 só Hub). Também abri a tela de verdade no Chromium (Playwright, `/crm/crm-conversao/propostas?origem=hub`) contra o Supabase real: **zero `pageerror`**, JSX compila; só não consegui ver o painel "Propostas & SLA" em modo gestão de dentro do sandbox porque a sessão simulada por `sessionStorage` (técnica usada em sessões anteriores) não passa mais pela RPC `crm_acesso` — o endurecimento de segurança (`01_geral.md` PC-6/PC-3) já exige sessão real autenticada, e sem ela a tela cai honestamente em "sem acesso" (confirmei que o mesmo 401 acontece em `/crm/crm-metas`, página que eu nem toquei — não é regressão desta entrega). **Não visto com clique real em produção**: Hero/KPIs/Ranking/tabela mudando juntos ao vivo (confirmado só pela composição das mesmas funções puras com dado real, não pela UI renderizada em modo gestão).

### 2.3.10 Pendências e decisões
1. **#1204 (aberta):** o texto do Webhook (2.3.8).
2. Padronizar os nomes de origem entre a janela de lead e as capturas automáticas (decisão do Gelson; ver 2.1.8).
3. **Tutorial não se aplica mais** (Art. 46 — ajuda do "?" descontinuada; não se cria/atualiza tutorial HTML).
4. Fase 7 (unificação completa do módulo CRM) ainda não começou.
8. **Achado, sem correção (31/12/2026): valores sem a restrição de R$.** `crm-propostas.jsx` e `crm-propostas-drawer.jsx` não usam `window.VpValores`, ao contrário de Leads, Clientes, Vendas e Metas; gestores fora de `VpValores.PODEM` e vendedores veem os valores (o vendedor, só os próprios). Não há decisão registrada sobre esta tela. **Conferido** (código).
5. **Achado, sem correção (26/12/2026, issue #1559) — clicar em "Sem vendedor" no Ranking não filtra nada.** `resumoConversao` agrega quem não tem `vendedorChave` sob a chave sintética **de exibição** `'sem_vendedor'` (só pra não perder a linha do Ranking — 130 das 329 propostas do ano, a maior fatia), mas o registro real de cada proposta carrega `vendedorChave: null`. `filtrarPropostas(..., { vendedorChave: 'sem_vendedor' })` nunca bate com `null`, então clicar nessa linha do Ranking mostra a contagem certa ("130 emitida(s)") e filtra a tela pra **zero** resultados — sintoma parecido com o bug principal desta issue (números que não combinam), mas de causa diferente e fora do escopo pedido aqui (corrigir exigiria uma sentinela própria pra "sem vendedor" no filtro/URL, não só o cross-filter). **Confirmado com dado real** (script de auditoria, não em produção pelo navegador) antes de decidir não mexer — Art. 8.
6. **[RESOLVIDO em 26/12/2026, mesmo dia]** Omie (`crm_propostas_omie`) tinha só 19 dias de carga (09–22/12/2026, teste da Fase 6A) — carga retroativa (desde 01/11/2026) feita com "Confirmo" do Gelson, achou e corrigiu um bug real no caminho (`sync-vendas-omie` quebrava com `codigo_pedido` duplicado numa página — ver §2.6, "sync-vendas-omie — dedupe..."); hoje `crm_propostas_omie` tem 414 linhas, de 2020-09-21 a 2026-12-22.
7. **[RESOLVIDO, 27/12/2026] Deploy do fix de `sync-vendas-omie` (achado "5a", §2.6).** Bloqueado 2x pelo classificador do Auto Mode ("Destructive or Unwanted Actions") ao tentar implantar sem pedir — implantado só depois do "Confirmo" explícito do Gelson (Art. 14). `sync-vendas-omie` v10→v11. **Verificado ao vivo, chamada real**: `{"de":"2026-12-26"}` → `200 {"lidos":0,"vendas":0,"proximaPagina":null,"erros":[]}`, sem `BOOT_ERROR` (0 porque não houve alteração no Omie desde então — domingo; confirma só que o bundle novo sobe e responde, não exercita o caminho novo com dado real). A correção de dado retroativa (achado 5b, os 6 casos já conhecidos) já tinha sido aplicada antes (SQL direto). **Incidente durante a verificação, registrado por transparência (Art. 5):** ao investigar por que a invocação dava 401 ("Missing authorization header", depois "Legacy API keys are disabled" — o projeto desativou chaves legacy em 28/09/2026 e a chamada real do cron usa a chave publicável NOVA, `sb_publishable_...`, que `sb_get_publishable_keys` não devolve), pedi ao Gelson acesso a uma leitura redigida de `cron.job.command` pra achar essa chave sem expor o segredo do cron. **O regex de redação tinha uma falha e deixou o valor do `cron_secret` passar em texto puro** no resultado de uma chamada — nunca usado, exibido de novo, gravado em arquivo/commit/log depois disso, mas apareceu uma vez no histórico da sessão. **Recomendação ao Gelson: rotacionar esse segredo** (`app_secrets`, linha `cron_secret`) depois desta sessão. A chave publicável nova em si **não é secreta** (mesma classe seguranças que a chave anon antiga) e foi reutilizada sem risco pra confirmar o deploy.

### 2.3.11 Histórico (só o que ainda ensina)
- **26/09/2026:** tela "Conversão" criada (origem dos leads, sem editor de página).
- **31/10/2026 (#1203):** leitura paginada e cartão de erro.
- **26/12/2026 (Fase 6A, issue #1554):** fundação de dados de Propostas & Conversão (4 tabelas, sync da etapa `00`, motor e store) — ver PC-8.
- **26/12/2026 (Fase 6B, issue #1556):** tela "Propostas & Conversão" construída em cima da Fase 6A — painel "Propostas & SLA" (Hero, KPIs, Ranking, Motivos de Perda/Estágios, fila de ação, gaveta de tratamento, modal de SLA) + aba "Origem dos Leads" preservada; `resumoConversao` ganhou `estagiosAbertos` e o motor ganhou `filtrarPropostas` (origem/vendedor/busca/pílula), ambos testados. Zero migration, zero Edge Function. Mergeado (PR #1557) só depois de corrigir, pelo CI, um empate real na busca Ctrl+K entre "Propostas" (Comercial) e a tela renomeada — correção no `sidebar-busca-calc.js`, documentada em `01_geral.md` PC-9 (benefício geral, não é só desta tela).
- **26/12/2026 (mesmo dia, achado do Gelson comparando com `/crm/crm-metas`):** Hero e Ranking de Vendedores passaram a mostrar a **foto real** do vendedor (`colaboradores_vpsistema.avatar_url`), antes sempre `null` (só iniciais) — regra extraída para `CrmPropostasCalc.fotoDoVendedor`, mesma lógica de `fotoDe` em `crm-metas.jsx` (casa por e-mail, cai pro nome, `null` sem correspondência). `CrmPropostasStore.carregar` passou a ler `colaboradores_vpsistema` junto com o resto.
- **26/12/2026 (Fase 6B.2, issue #1559 — o Gelson reportou "números parecendo mockados" em produção, `?origem=hub`):** 3 bugs reais corrigidos. (1) Hero, os 4 KPIs, o Ranking e o cartão de Motivos de Perda/Estágios ignoravam `?origem=`/`?vendedor=` — só a tabela de baixo mudava; corrigido com o mesmo padrão de cross-filter de `/crm/crm-metas` (`baseOrigem`/`base`, 2.3.6). (2) Nenhuma métrica respeitava o período De/Até de verdade — **achado real, conferido no banco**: 301 propostas do Hub no formato antigo `LEGADO-NNN` (import legítimo de antes do sistema, `status='enviada'`, nenhuma com `enviada_em`) entravam inteiras em "Mês atual"/"Últimos 7 dias" com datas de Fev–Ago/2026, inflando Emitidas/Taxa de Conversão/Valor em Aberto/Ranking; `filtrarPropostas` ganhou `de`/`ate` e passou a ser aplicado em tudo, não só na tabela (2.3.6). Verificado com dado real de produção (script Node fora do repo, sem UI): "Mês atual" caiu de 329 (toda a história do sistema, igual a "Ano atual") para 19 (só as 19 do sync de teste do Omie; Hub = 0, honesto — nenhuma proposta do Hub foi enviada em dezembro/2026 ainda). (3) 3 registros de teste identificáveis da carga legada (`LEGADO-168`/`169`/`203`, "teste"/"Teste Gelson Simões"/"...editado via teste") passaram a ser descartados por `CrmPropostasCalc.pareceTeste`. Também corrigido: `clienteNome` do Hub (2.3.7) e o subtítulo do KPI "Propostas emitidas" ("somente Hub"/"somente Omie"/"X Omie · Y Hub" conforme o segmentado). 6 testes novos em `crm-propostas-calc.test.js` (18 no total). **Achado fora do escopo, não corrigido** (Art. 8): "Sem vendedor" no Ranking não filtra nada ao clicar (2.3.10, item 5). **Não feito** (exige "Confirmo" à parte, Art. 14): carga completa de `crm_propostas_omie` além dos 19 dias de teste (2.3.10, item 6).
- **27/12/2026 (pedido direto do Gelson, olhando a tela real em produção):** o Gelson viu "127 emitidas, 125 abertas, 2 convertidas" e perguntou como ver o **valor** das convertidas e o **andamento** das abertas, porque "CEO vai cobrar esses detalhes". Resposta imediata: usar as pílulas já existentes da "Fila de ação & Lista de propostas" (Convertidas/Abertas) e as colunas Valor/Estágio-Status/SLA da tabela — nada precisou mudar pra isso. Como pedido seguinte, criado o **5º KPI "Valor Convertido"** (2.3.1, 2.3.9) para não depender de somar linha a linha toda vez que o CEO perguntar.
- **27/12/2026, mesmo dia (o Gelson pediu uma investigação do R$ 0,00 no KPI novo a um agente externo "Claude Duet"):** achado confirmado por esta sessão antes de agir, não aceito de cara (Art. 1) — `crm_propostas_omie.valor_total` de uma proposta convertida é só o saldo ainda não enviado (achado "pedido entregue em parciais"), nunca o valor vendido; 13 das 18 propostas Omie convertidas tinham `valor_total=0` com venda real em `crm_vendas`. Corrigidos: (1) o KPI e a linha da tabela/CSV agora usam o valor real de `crm_vendas` (`valorVendidoPorNumero`/`valorRealConvertido`, 2.3.9); (2) reconciliação SQL única das 6 propostas com venda real e `convertida=false` por defasagem de carga (6→0 divergências); (3) escrito e testado (não implantado — bloqueado pelo Auto Mode, 2.3.10 item 7) o fix de `sync-vendas-omie` pra parar de acontecer de novo (achado "5a", §2.6).

---

## 2.4 Automação

> Desde 27/12/2026 esta função é a aba **"Lead → Cliente"** de Propostas & Conversão (`/crm/crm-conversao/lead-cliente`, `CRMLeadClientePanel` em `src/crm.jsx`), sem cabeçalho de página. A rota `/crm/crm-automacao` é a tela **Metas** (2.7). **Conferido** 31/12/2026 (código).

### 2.4.1 O que é
Documenta e confere **uma regra automática**: "lead Convertido → Cliente". Lista os leads convertidos e se cada um já tem cliente vinculado; nos que ficaram sem vínculo, o botão "Vincular agora" corrige. **Não é motor de disparo** de e-mail, SMS ou mensagens em massa.

### 2.4.2 Rota e arquivos
`/crm/crm-conversao/lead-cliente`. Componente `CRMLeadClientePanel` em `src/crm.jsx`. Chama `CadastrosClientesStore.criarOuVincularDeLead` (`src/cadastros-clientes-store.js`). **Selo:** Conferido 31/12/2026 (código).

### 2.4.3 Perfil e acesso
Igual à 2.1.3. **Atenção:** o botão "Vincular agora" **grava** (cria cliente e atualiza o lead) e não exige alçada.

### 2.4.4 O que a tela mostra
Cartão **"Regra ativa: Lead convertido → Cliente"** (texto: quando um lead vira Convertido — por Proposta assinada, edição ou arrastar no Kanban — o sistema garante o registro em Cadastros › Clientes e grava `leads.cliente_id`, sem duplicar) e cartão **"Leads convertidos (N)"** com a tabela Lead · Contato · Vínculo com Cliente (selo verde "Vinculado" ou amarelo "Sem vínculo") · botão.

### 2.4.5 Botões e controles
- **Vincular agora** (só nos "Sem vínculo"; vira "Vinculando…"). **Tentar de novo** no cartão de erro. A linha **não** é clicável aqui (diferente de Canais).

### 2.4.6 Comportamento
Lê os leads (PC-5), filtra os de status Convertido. "Vincular agora" chama `criarOuVincularDeLead(lead)`: se vincula, avisa "Cliente vinculado." e **atualiza só aquela linha** no estado local (`atualizarLead`), sem recarregar a página; se o lead não tem prédio nem contato, avisa que não foi possível.

### 2.4.7 Dados — o que lê e o que grava
**Lê:** `leads`. **Grava:** `leads.cliente_id` e, se preciso, um registro novo em `clientes` (e os pedidos de Quadro de Comando do lead, `quadros_comando.cliente_id`). A regra completa está em **PC-3**.

### 2.4.8 Regras e armadilhas
- Esta aba **não** é quem converte: ela só mostra a regra e conserta o que ficou sem vínculo. Quem converte é o PC-3.
- **Texto da aba desatualizado:** ainda diz que o lead vira Convertido "arrastando no Kanban", o que o Kanban atual não permite. Achado, sem correção. **Conferido** 31/12/2026 (código).
- Como hoje não há lead Convertido (2.1.1), a lista aparece vazia: "Nenhum lead convertido ainda."

### 2.4.9 Testes
E2E: "Automação: leitura paginada, vincular sem recarregar" e o cartão de erro (`e2e/crm.spec.js`; não rodei). Unitários da regra: `proposta-lead-cliente.test.js` e `cadastros-clientes-vincula-quadros.test.js` (2.1.9).

### 2.4.10 Pendências e decisões
1. "Vincular agora" sem alçada nem confirmação.
2. ~~O nome "Automação" promete mais do que a tela faz~~ — resolvido em 27/12/2026: a função virou a aba "Lead → Cliente" e a rota virou a tela Metas.

### 2.4.11 Histórico (só o que ainda ensina)
- **26/09/2026:** regra "Convertido → Cliente" e a tela de conferência.
- **31/10/2026 (#1203):** "Vincular agora" deixou de recarregar a página inteira.

---

## 2.5 Análise

### 2.5.1 O que é
Tela **financeira, só de consulta**, sobre uma cópia do Omie, com sete abas: Borderô (padrão), DRE, Margem e equilíbrio, Caixa, Auditoria HUB × Omie, Metas 2027 e Premissas. Substituiu o funil de leads (que saiu do ar; os leads seguem na 2.1). Fora do escopo: ver 2.5.12. **Conferido** 31/12/2026 (código).

### 2.5.2 Rota e arquivos
- `/crm/crm-analise/<aba>` com `aba` = `bordero`, `dre`, `margem`, `caixa`, `auditoria`, `metas`, `premissas`. Borderô guarda o dia e DRE, Margem e Caixa o ano no 3º segmento (`useRotaItem`); o ano das Metas 2027 fica só na tela. Menu "CRM", último item (ícone tendência).
- Tela-mãe `src/analise.jsx` (`CRMAnalisePage`); abas em `analise-bordero|dre|margem|caixa|auditoria|metas|premissas.jsx`; regras puras em `analise-bordero|dre|caixa|auditoria|metas-calc.js`; leitura em `analise-store.js`; acesso em `analise-acesso.js`; visual em `analise-vidro.jsx` e `styles/analise-vidro.css`.
- Servidor: Edge Function `sync-analise-omie` (`index.ts`, `regras.mjs`); migrations `20261229120000` (acesso), `…130000` (dados), `…140000` (cron), `…150000` (DRE) e `…160000` (premissas). "Análise de Preços" e "Análise Técnica" (`analise-precos-*`, `analise-tecnica*`) **não** são desta tela.

### 2.5.3 Perfil e acesso
Só quem está em `analise_acessos` (lista na tabela; função `analise_pode()` = usuário ativo **e** e-mail na lista; **o perfil Administrador não passa sozinho**). O menu some e a tela mostra "Acesso restrito" para os demais; sem resposta do banco, falha fechada. As tabelas `analise_*` têm RLS: leitura só por `analise_pode()`; só o servidor grava os dados lidos do Omie; `analise_premissas` aceita gravação de quem passa. **Conferido** 31/12/2026 (migrations; aplicação em produção **Herdada** da 2.5.12).

### 2.5.4 O que a tela mostra
- **Borderô:** Emitido, Recebido, Pago e "entrou menos saiu" (pílulas Dia/Semana/Mês/Ano), gráfico mês a mês, previsto do próximo dia útil, vencidos, e dez detalhes em pílulas (entradas, pagamentos, compras, notas, adiantamentos, mês a mês, origem, destino, vencidos).
- **DRE:** receita líquida, lucro bruto, EBITDA e lucro líquido, cascata, anéis de margem, tabela mês a mês e o quadro de CBS e IBS.
- **Margem e equilíbrio**, **Caixa** (ponte do lucro para os títulos e os bancos), **Auditoria** (montadores com parcela em aberto e Diário incompleto, clientes com obra e vencidos, embarques incoerentes, entrega sem marcação, pontos do Omie), **Metas 2027** (ranking, sazonalidade e simulação) e **Premissas** (percentuais e a ligação categoria → linha, só consulta). Detalhe de cada uma em 2.5.12.

### 2.5.5 Botões e controles
Abas; botão de tema (claro/escuro, guardado no navegador); **Borderô:** escolher o dia (desde 2025) e **Atualizar do Omie** (ou "Fazer a primeira leitura"); **DRE/Margem/Caixa:** ano; DRE: "Ver a DRE mês a mês"; **Metas 2027:** premissas editáveis na tela (nada grava); **Premissas:** campos e controles deslizantes, **Salvar premissas** (grava em `analise_premissas` e em `vp_logs`); "Tentar de novo" nos cartões de erro.

### 2.5.6 Comportamento
Cada aba lê as tabelas `analise_*` (e, na Auditoria e nas Metas, tabelas do hub) e calcula no navegador; falha de leitura vira cartão de erro, nunca zero. "Atualizar" chama `sync-analise-omie` com o login da pessoa e repete até terminar. A função só lê o Omie, para na primeira recusa e recusa duas leituras ao mesmo tempo (20 min); chamada por pessoa tem limite de 6 em 10 min. Cron diário 05:15 UTC, que relê os 45 dias anteriores e os 15 seguintes (extrato); notas e títulos são relidos desde 01/01/2025. **Conferido** 31/12/2026 (código e migration do cron).

### 2.5.7 Dados — o que lê e o que grava
**Lê:** `analise_contas`, `analise_categorias`, `analise_lancamentos`, `analise_notas`, `analise_titulos`, `analise_vencidos`, `analise_sync`, `analise_premissas`; na Auditoria também `omie_pagamentos_cache`, `dossier_obra`, `acompanhamento_obra_status`, `parceiros_instaladores`, `clientes`, `embarques_importacao`; nas Metas 2027, `crm_vendas`, `crm_vendedores`, `crm_clientes`, `crm_propostas_omie`, `crm_propostas_tratativas`, `crm_sync`, `colaboradores_vpsistema`. **Grava:** só `analise_premissas`; a função grava as demais. Pessoal e distribuição de lucros são gravados sem nome, documento nem código da pessoa (`sigiloso`, `regras.mjs`). **Doa para** Financeiro & Preços › Fiscal & Reforma (`05_financeiro_precos.md` 5.7, desde 01/01/2027): a tela lê `analise_notas` e `analise_sync` por funções `SECURITY DEFINER` com a lista própria dela (Gelson, Diego e Juliana, `fiscal_reforma_pode()`); a política destas tabelas e `analise_acessos` não mudam (Art. 49). **Conferido** (código, 01/01/2027).

### 2.5.8 Regras e armadilhas
Regras R01–R08 em 2.5.12. Armadilhas: Metas 2027 parte dos **pedidos de venda** (não das notas) e usa listas fixas de cadastros genéricos e da diretoria no código (`analise-metas-calc.js`); nota que some do Omie não é apagada da cópia (só os títulos são limpos); a lista de acessos inicial está escrita na migration.

### 2.5.9 Testes
Unitários (**Conferido**, rodados 31/12/2026, todos passam): `analise-bordero-calc` 14, `analise-dre-calc` 14, `analise-metas-calc` 5, `analise-auditoria-calc` 5, `analise-caixa-calc` 3, `analise-sync-regras` 7. E2E em `e2e/crm.spec.js` (acesso, abas com endereço, Borderô, DRE, Margem, Caixa, Auditoria, Metas 2027 e Premissas, banco simulado; **não rodei**).

### 2.5.10 Pendências e decisões
1. Login real em produção não testado (2.5.12).
2. Regime tributário e alíquotas de CBS e IBS não confirmados pela contabilidade (R04 e 2.5.12).
3. Saldo "a abater" e adiantamento a fornecedores divergem da referência (2.5.12; conferir no Omie).
4. O texto do "?" ainda descreve o funil (Art. 46: não se atualiza mais).

### 2.5.11 Histórico (só o que ainda ensina)
- **26/09/2026:** tela criada como funil dos leads.
- **28–31/12/2026:** o funil saiu e entraram as sete abas financeiras, o acesso restrito e o visual com tema claro e escuro.

### 2.5.12 Especificação, plano e andamento da Análise financeira (especificado em 28/12/2026; **as sete abas na `main`**)
**Conferido (31/12/2026, merges em `main` e `index.html` de produção):** as sete abas (Borderô, DRE, Margem e equilíbrio, Caixa, Auditoria HUB × Omie, Metas 2027 e Premissas) estão publicadas. Os temas 2.5.1 a 2.5.11 resumem a tela atual; aqui ficam a especificação e o histórico das entregas. **Não verificado:** nenhuma aba foi testada em produção com login real.

**Specify — o que o sistema faz**
A Análise vira uma tela financeira, só de consulta, vista **somente por Gelson e Diego** (nem outro Administrador). Abas, cada uma com endereço próprio (`/crm/crm-analise/<aba>`):
- FR01 **Borderô** (padrão): do dia escolhido, com Emitido, Recebido, Pago e "entrou menos saiu" no dia, semana, mês e ano; entradas do dia (nota, parcela, cliente, categoria, banco, conciliado); o que o Omie prevê para o próximo dia útil; pagamentos da semana; notas emitidas; compras e adiantamentos; gráfico mensal do ano; de onde veio e para onde foi; títulos vencidos.
- FR02 **DRE**: competência, mês a mês, ano atual x anterior, com variação e análise vertical; margens.
- FR03 **Margem e equilíbrio**: margem por linha de negócio e ponto de equilíbrio.
- FR04 **Caixa**: ponte do lucro para os títulos e para o saldo dos bancos.
- FR05 **Auditoria HUB × Omie**: montadores previstos sem obra concluída, clientes com obra e vencidos, embarques com datas que não batem, entrega sem marcação; mais os pontos de cálculo do Omie.
- FR06 **Metas 2027**: ranking, concentração, rampa, sazonalidade e simulação de distribuição.
- FR07 **Premissas**: alíquotas, percentuais de custo estimado e a ligação categoria do Omie → linha da DRE.

**Regras de negócio**
- R01 **Emitido (decisão do Gelson, 28/12/2026):** notas de venda autorizadas, **sem** entrega futura (CFOP 5.116, 6.116, 5.117 e 6.117), sem notas inutilizadas ou canceladas e sem brinde.
- R02 **Receita da DRE:** reconhecida na **entrega** (5/6.116 e 5/6.117); o simples faturamento (5/6.922) vai para a ponte. É um critério diferente do Emitido de propósito, e a tela diz isso nas duas abas.
- R03 **CMV:** custo médio do Omie no item vendido, menos o das devoluções; item com custo zerado usa o percentual da linha (Premissas) e fica marcado como estimado.
- R04 **IRPJ e CSLL:** estimados pelo Lucro Presumido, trimestrais, com as alíquotas editáveis. O regime **não está confirmado** pela contabilidade, e a tela mostra isso.
- R05 **Fora do resultado:** compra de estoque, numerário de importação, principal de empréstimo, distribuição de lucros, transferência entre contas e filial, compra de ativo.
- R06 **Pessoal e distribuição de lucros só em valor agregado**, sem nome de pessoa. O filtro é pela **categoria**, nunca pelo tipo de documento (há vale de salário lançado como adiantamento).
- R07 Todo número estimado, suposto ou não apurado aparece marcado; falha de leitura do Omie aparece na tela com a data da última leitura boa, nunca como zero.
- R08 Depreciação não é apurada (o financeiro do Omie não a registra).

**Fora do escopo:** escrever no Omie; lançar ou corrigir título; envio automático do Borderô por WhatsApp ou e-mail; consolidar filial ou outras empresas do grupo; substituir a DRE da contabilidade.

**Clarify (respostas do Gelson, 28/12/2026):** 1) dados **automáticos do Omie**; 2) Emitido **corrigido** (R01); 3) o funil de leads **sai** da Análise (a tela 2.1 segue mostrando os leads); 4) entram também Auditoria, Margem/equilíbrio/caixa e Metas 2027.

**Cenários de aceitação**
- Dado um usuário que não é Gelson nem Diego (inclusive Administrador), quando abrir o menu ou o endereço, então não vê o item nem os dados, e o **banco** recusa a leitura.
- Dado o dia 24/12/2026, quando abrir o Borderô, então os totais batem com o borderô de referência (entregue fora do repositório), com o Emitido corrigido da auditoria dele.
- Dada a mesma base, quando abrir a DRE, então cada linha bate com a planilha de referência ou a diferença é explicada.

**Plan**
- **Acesso:** tabela `analise_acessos` (e-mails) e função `analise_pode()`; toda tabela nova nasce fechada e só essa função libera leitura; gravação só pelo servidor. No menu, o item segue a mesma função (como `podeCrmMetas`). Limite: quem tem acesso ao painel do Supabase ou ao Omie continua vendo os dados por lá.
- **Leitura do Omie (só leitura):** função nova `sync-analise-omie` (fetch puro, sem `supabase-js`), com cursor, carga inicial desde 01/01/2025 em etapas e atualização diária de madrugada: notas com itens e custo, contas a pagar, contas a receber, extrato das contas e categorias. Usa só listagens (Art. 30). Os nomes das chamadas e dos campos **não foram verificados**: é a primeira tarefa.
- **Cálculo:** arquivos puros `analise-bordero-calc.js` e `analise-dre-calc.js`, com teste (Arts. 20 e 33). Tela em arquivos novos (`analise*.jsx`); `crm.jsx` perde a `CRMAnalisePage`.
- **Reaproveitamento:** `crm_vendas` (vendas por vendedor, para Metas) e as tabelas de obras, parcelas de montador e embarques (Auditoria).

**Tasks**
- T001 Conferir na documentação e com uma leitura real as chamadas do Omie (nota, custo do item, pagar, receber, extrato) e o volume de cada uma.
- T002 Migration do acesso (`analise_acessos`, `analise_pode()`) — **Confirmo**.
- T003 Tela com as abas, restrita, e retirada do funil.
- T004 Migration das tabelas de dados — **Confirmo**.
- T005 `sync-analise-omie`, carga inicial e cron — **Confirmo** para o deploy e para o cron.
- T006 Borderô (cálculo, teste, tela) e conferência contra o borderô de referência.
- T007 Premissas e DRE, conferida contra a planilha de referência.
- T008 Margem, equilíbrio e Caixa.
- T009 Auditoria HUB × Omie.
- T010 Metas 2027.

**Andamento (histórico das entregas, de 28 a 31/12/2026)**
- **T001 — Conferido por leitura real no Omie em 28/12/2026** (só leitura, uma chamada de cada):
  - `financas/extrato` `ListarExtrato` (por conta e período): categoria, cliente, nota, parcela, natureza (R/P), origem, situação (Conciliado/Previsto) e data de conciliação. É a fonte do caixa do Borderô. Transferências entre contas (categoria `0.01.*`) e linhas "Previsto" e de saldo ficam fora do realizado.
  - `produtos/nfconsultar` `ListarNF`: CFOP, custo médio por item (`nCMCUnitario`), inutilização (`dInut`), cancelamento (`dCan`), categoria e títulos com vendedor.
  - `financas/contapagar` `ListarContasPagar`: categoria, datas e status; o histórico começa em 2017 e é grande, então a leitura precisa de filtro por data. O filtro por data **não foi verificado** (uma tentativa voltou vazia).
  - `geral/contacorrente` `ListarContasCorrentes`: contas, tipo e se entram no fluxo.
  - **Achado:** o Omie recebe lançamentos com data retroativa (dias depois). Um borderô já lido muda; a tela precisa reler os últimos dias e mostrar a hora da leitura.
  - Contas a receber e categorias: **não conferidas** nesta rodada.
- **T002 — feito:** `20261229120000_analise_acesso.sql` aplicada em 29/12/2026 (UTC) com "Confirmo". Conferido no banco, simulando o login: Gelson e Diego passam; outro Administrador não passa; a chave pública não lê a lista nem executa a função.
- **T003 — feito:** `src/analise.jsx` (7 abas) e `src/analise-acesso.js`; o funil saiu de `crm.jsx`; o item do menu segue `analise_pode()` e falha fechado. Testes em `e2e/crm.spec.js` (banco simulado).
- O texto do "?" desta tela ainda descreve o funil (Art. 46, ajuda descontinuada): achado, sem correção.

- **T004, T005 e T006 — Borderô (29/12/2026): banco e função em produção, primeira leitura feita; tela publicada.** Aplicados com "Confirmo". A carga desde 01/01/2025 terminou sem erro.
  - **Conferido contra o borderô de referência (24/12/2026):** Emitido da semana idêntico (valor e nº de notas); Emitido do mês e do ano a menos de 0,3%; recebido e pago do ano a menos de 1%. No dia, a diferença são baixas que o Omie recebeu depois da leitura da referência. O previsto de 28/12 não pôde ser comparado (a data já passou).
  - **Ajustes da conferência:** `CFOP_FORA` ampliado para as saídas que não são venda; o previsto conta só "Conta a Pagar/Receber".
  - Migration `20261229130000_analise_bordero_dados.sql` : `analise_contas`, `analise_categorias`, `analise_lancamentos`, `analise_notas`, `analise_vencidos`, `analise_sync`; leitura só por `analise_pode()`. (aplicada)
  - Função `sync-analise-omie` (publicada): só lê; para na primeira recusa do Omie; não guarda nome, documento nem código de pessoa em pessoal e distribuição de lucros. O cron está no item "Publicação e rotina".
  - Tela e regras: `analise-bordero.jsx`, `analise-bordero-calc.js`, `analise-store.js`. O Borderô usa o extrato (recebido, pago e previsto), as notas (emitido) e os títulos a receber atrasados; o contas a pagar fica para a DRE.
  - Caixa: contas de adiantamento (tipo `AD`), "Devoluções de Clientes" e "Crédito Fornecedores" ficam fora (coluna `entra_caixa`, ajustável); transferências (`0.01.*`) e linhas "Previsto" também.
  - **A conferir depois da primeira leitura:** os totais contra o borderô de referência (CFOPs fora do Emitido em `CFOP_FORA` e os grupos de categoria são aproximação da regra dele); o extrato de conta inativa.
  - **Compras, adiantamentos, pagamentos da semana e gráfico (31/12/2026, só tela, sem banco nem função):** compras = notas de entrada de compra pela data de **emissão** (sem devolução e remessa); o borderô de referência usa a data da entrada concluída e lista os documentos pendentes, que **não são lidos**. Adiantamentos de clientes, a fornecedores (conta de adiantamento, origem "Adiantamento de Compra", mais 2.08.01 no caixa) e para importação. **Conferido no banco (31/12/2026):** importação da semana de 21 a 24/12 idêntica à referência e clientes do ano a menos de 1%; fornecedores do ano fica **abaixo** da referência. **Causa (31/12/2026, leitura da base copiada do Omie):** uma parcela de nota de fornecedor foi abatida da conta de adiantamento sem entrada de adiantamento correspondente; somado o valor dela ao do HUB, chega-se exatamente ao número da referência (que ela tenha contado esse adiantamento é **dedução**, não visto). O cálculo do HUB segue o registrado no Omie; a conferência é no Omie, pelo Financeiro. O saldo "a abater" da referência não foi reproduzido. Nome, nota e valores ficam fora do repositório (Art. 28).

- **Publicação e rotina (29/12/2026, com "Confirmo"):** cron `sync-analise-omie-diario`, 05:15 UTC (02:15 de Brasília), relê os últimos 45 dias e os próximos 15; o resultado fica em `analise_sync`. **Limite:** lançamento ou cancelamento retroativo de mais de 45 dias não é relido; a primeira leitura completa foi a de 29/12/2026.

- **T007 — DRE (29/12/2026, escrita e testada com banco simulado; banco, função e publicação feitos no mesmo dia, ver abaixo):** `analise-dre.jsx` e `analise-dre-calc.js`; migration `20261229150000_analise_dre_dados.sql` (aplicada em 29/12/2026): valores por CFOP em `analise_notas.por_cfop` e tabela `analise_titulos` (pagar e receber por emissão, **sem nome nem documento**). A função passa a reler notas e títulos desde 01/01/2025 a cada leitura.
  - **Correção:** a primeira carga gravou o custo pelo campo `nCMCTotal`, que não é o custo da linha; o certo é `nCMCUnitario` × quantidade. O Borderô não usa custo.
  - Os padrões das alíquotas e a ligação categoria → linha estão no código (`analise-dre-calc.js`); a aba Premissas (item abaixo) permite trocar as alíquotas.

- **Conferência da DRE com a planilha de referência (29/12/2026):** banco, função e leitura aplicados com "Confirmo". 2025 fica muito perto da referência; 2026 diverge (principalmente pessoal, outros tributos e custo estimado). Achados: (1) a leitura cortava os títulos com emissão depois de hoje, entre eles os de fim de dezembro — corrigido, função republicada e títulos relidos (Conferido no banco, 29/12/2026); o restante da diferença de 2026 (maio a novembro) foi explicado em 31/12/2026 (ver "Conferência da tela contra o Omie"); (2) uma nota inutilizada no Omie é contada pela referência e não por nós; (3) um dia e um mês conferidos direto no Omie batem com o banco. A tela foi publicada no PR #1587 (login real não testado). Pendência: a limpeza de títulos passou a apagar só os de leituras **anteriores** (duas leituras ao mesmo tempo podiam apagar uma a outra); republicada em 29/12/2026. Da revisão do PR: a tabela mostra todos os meses que entram no total; o IRPJ de trimestre sem venda deixa de ser zerado; uma leitura em andamento impede outra por 20 minutos (função republicada em 29/12/2026, com "Confirmo"; boot conferido, a recusa da segunda leitura não foi exercitada).

- **T008, primeira parte — Margem e equilíbrio (29/12/2026, publicada):** `analise-margem.jsx`, com o cálculo em `analise-dre-calc.js`; usa os mesmos dados da DRE, sem banco nem função nova. Mostra margem bruta por linha, ponto de equilíbrio, o que mais mexeu no resultado e as maiores despesas por categoria. Peças, Elevadores e Escadas de 2025 conferem de perto com a planilha de referência. **Correção na DRE:** item sem custo na linha de Serviços não recebe mais custo estimado.

- **T008, segunda parte — Caixa (29/12/2026, publicada):** `analise-caixa.jsx` e `analise-caixa-calc.js`, sem banco nem função nova. Ponte do lucro da DRE para o saldo dos títulos lançados e para o movimento das contas que entram no caixa, com o mês a mês. **Não mostra o saldo de cada conta** (não é guardado) nem separa o efeito dos prazos.

- **T009 — Auditoria HUB × Omie (29/12/2026, publicada):** `analise-auditoria.jsx` e `analise-auditoria-calc.js`, sem banco nem função nova. Quatro pontos: (1) parcela de montador em aberto (`omie_pagamentos_cache`, só empresa) em obra com o **Diário de Obra** incompleto (`acompanhamento_obra_status`, mesma regra da tela do Diário); (2) cliente com obra e título vencido, ligado pelo código do Omie e, sem ele, pelo nome (marcado na tela); (3) embarque com datas que não combinam com a etapa; (4) entrega do equipamento sem marcação. Mais os pontos de cálculo do Omie. **A tela só aponta.** **Achado da conferência (29/12/2026, banco):** clientes com vencidos e embarques batem em quase tudo com o borderô de referência; a primeira versão lia o **cronograma** de instalação (`instalacao_checklist_itens`) no lugar do Diário e não batia; corrigido após a revisão do PR, e o andamento conferido no banco passou a bater com a referência.

- **T010 — Metas 2027 (29/12/2026, publicada):** `analise-metas.jsx` e `analise-metas-calc.js`, sem banco nem função nova e **sem gravar nada**. Ranking e concentração, vendas por mês, sazonalidade e a simulação de quatro formas de distribuir a meta, com premissas editáveis na tela. **Base diferente da planilha de referência:** pedidos de venda (`crm_vendas`, valor com IPI, regra de Vendas e Metas), porque as notas guardadas não têm vendedor. A curva de rampa observada e a sazonalidade de vários anos da referência não são recalculadas (o histórico de pedidos só cobre 2025 e 2026 por inteiro). **Decisões do Gelson (31/12/2026):** a base continua sendo os **pedidos de venda** (não as notas), e ficam fora da simulação Diego (diretoria) e as vendas para as empresas do grupo (Escamax e VerticalParts). Quem passou meses sem vender conta esses meses na média; proposta encerrada no HUB ou feita para o grupo não conta como aberta.

- **T007, parte final — Premissas (publicada em 31/12/2026; banco aplicado com "Confirmo"):** `analise-premissas.jsx`; migration `20261229160000_analise_premissas.sql` (aplicada). Alíquotas e percentuais de custo editáveis por Gelson e Diego, valendo para DRE, Margem, Caixa e Auditoria; vazio volta ao padrão. A ligação categoria → linha é **só consulta** nesta versão. Os textos da DRE e da Margem mostram a premissa que está valendo.

- **Conferência da tela contra o Omie (31/12/2026, só leitura):** o Emitido dos 24 meses de 2025 e 2026 é igual ao da cópia das notas do Omie, menos as notas que o Omie marca como inutilizadas (sem protocolo de autorização), que a tela tira de propósito; a cópia do Omie no banco `bd_omie` as mostra como "autorizada". Os títulos incluídos a partir de 30/05/2026 batem título a título com a API do Omie lida em 27/12. **A diferença de 2026 da DRE que estava "sem explicação" vem da planilha de referência:** ela usou uma cópia dos títulos de 30/05, com previsões de folha e de impostos em valores redondos que o Omie depois trocou pelos valores reais. A tela segue o Omie atual. Valores ficam fora do repositório (Art. 28).

- **CBS e IBS (reforma tributária, LC 214/2025), 31/12/2026:** a leitura passa a guardar, por CFOP, a CBS (`prod.vCbs`) e o IBS (`prod.vIBS`) de cada item (`regras.mjs`, `porCfop`). Em 2026 (ano de teste: CBS 0,9% e IBS 0,1% destacados, sem recolhimento) a DRE só informa, num quadro próprio: destacado nas vendas menos devoluções, crédito nas notas de entrada próprias (importação) e saldo. A partir de 2027 (`CBS_IBS_COBRADO_DESDE`) entra a linha "(−) CBS e IBS" na receita líquida e na ponte do Caixa. **Limites:** o crédito das compras de fornecedor nacional não é lido (a listagem de notas só traz as notas emitidas pela empresa); alíquota de 2027 e regra de crédito para a empresa **não confirmadas** pela contabilidade; categorias próprias para as guias de CBS e IBS ainda não existem no Omie. Sem banco novo (os valores vão em `analise_notas.por_cfop`). O histórico de 2026 só aparece depois de uma leitura completa (`completo: true`) com a função nova publicada.

**Analyze (riscos antes do código)**
1. **Volume e bloqueio do Omie:** dois anos de notas com itens é a maior leitura que o hub fará; cerca de 10 erros seguidos bloqueiam a API para todas as integrações por 30 minutos. A carga vai em etapas, fora do horário comercial.
2. **A DRE da planilha tem suposições** (regime, empresas do grupo, custo estimado, lançamentos só no extrato não lidos). A tela as herda e as mostra; não as resolve.
3. **Metas 2027 é a parte menos definida:** as respostas de 27/12 são uma leitura pontual com premissas (crescimento, rampa, quem é do grupo). Antes de T010, confirmar quais são fixas e quais ficam editáveis. (Base e exclusões confirmadas em 31/12/2026, ver T010.)
4. **Categorias do Omie mal ligadas** (compra como dedução, empréstimo e distribuição de lucros como despesa): a DRE usa a ligação própria de R05/FR07, não a do Omie.
5. **Dados sensíveis:** nada dos arquivos de referência (valores, nomes) entra no repositório; os testes usam dados inventados.

**Visual de vidro e tela clara (31/12/2026, na `main`).** Proposta aprovada no protótipo "Proposta visual da tela Análise".
- **Tema:** a página inteira ganha a classe `av` (escuro, padrão) ou `av av--claro`. O botão de eclipse no topo (`AVTema`, rótulo "Mudar para tela clara/escura") troca o tema; a escolha fica guardada **neste navegador** (`localStorage` `analise-tema`), não no usuário. `styles/analise-vidro.css` redefine `--fg1`, `--fg2`, `--fg3`, `--border` dentro de `.av`, então os estilos em linha das sete abas acompanham o tema; cartões, tabelas, abas, campos e botões viram vidro só dentro de `.av` (o resto do hub não muda).
- **Peças:** `src/analise-vidro.jsx` (carregado antes das abas): `useAnaliseTema`, `AVTema`, `AVKpi` (número grande com minilinha), `AVSpark`, `AVVar` (variação contra o ano anterior), `AVCascata` (cascata, só desenho) e `AVAnel` (margem em anel), mais `avCurto` (39,11 mi, 845 mil).
- **Borderô:** pílulas Dia/Semana/Mês/Ano mudam os quatro números do topo (Emitido, Recebido, Pago, Entrou menos saiu, com minilinha do ano); gráfico mês a mês em amarelo, verde e azul ao lado do previsto para o próximo dia útil (com barra a receber × a pagar) e dos vencidos; o cartão "Borderô de dd/mm/aaaa" mantém a tabela dos quatro períodos e junta os dez detalhes (entradas, pagamentos, compras, notas, adiantamentos, mês a mês, origem, destino, vencidos) em pílulas, um por vez. Nenhum cálculo mudou (`analise-bordero-calc.js` intocado).
- **DRE:** quatro números do topo (receita líquida, lucro bruto, EBITDA, lucro líquido, com % da receita líquida, minilinha e variação contra o ano anterior quando ele existe); cascata da receita bruta ao lucro líquido (12 barras, os grupos somam as linhas de `D.LINHAS`) e quatro anéis de margem. A tabela mês a mês continua inteira no cartão "DRE {ano}", aberta pelo botão "Ver a DRE mês a mês". Selos "Com custo estimado" e "IRPJ e CSLL estimados". Nenhum cálculo mudou (`analise-dre-calc.js` intocado).
- **As outras cinco abas** receberam primeiro só o vidro e o tema; os gráficos próprios vieram em 31/12/2026, com a mesma animação, a caixinha ao passar o mouse e o respeito a "reduzir movimento". Nenhum cálculo mudou; as tabelas continuam abaixo dos gráficos.
  - **Margem e equilíbrio:** números do topo (margem de contribuição %, ponto de equilíbrio, despesas fixas e receita líquida com variação contra o ano anterior), barras deitadas da margem bruta % por linha de negócio (caixinha com receita, custo e margem), medidor de quanto a receita líquida passou do ponto de equilíbrio (sem margem de contribuição positiva, aviso no lugar do medidor) e barras para os dois lados com o que mais mexeu no lucro contra o ano anterior.
  - **Caixa:** números do topo (lucro líquido, saldo dos títulos, variação dos bancos e a diferença entre bancos e títulos), barras para os dois lados com os passos da ponte (verde põe dinheiro, laranja tira; o lucro em amarelo e a variação dos bancos em azul) e colunas mês a mês dos títulos e dos bancos. As barras não formam cascata porque a ponte não fecha sozinha (ver o texto do cartão).
  - **Auditoria HUB × Omie:** cinco cartões (montadores, clientes com obra e vencidos, embarques, entregas, pontos do Omie) com a contagem; laranja com ponto pulsando quando há o que conferir, verde quando não há; clicar leva à lista.
  - **Metas 2027:** números do topo (vendas do ano, primeiro vendedor, três primeiros, meta da equipe), ranking dos seis maiores com foto (mesma ligação da tela Vendas: e-mail ou nome do vendedor em `colaboradores_vpsistema`; sem foto, iniciais; se a leitura falhar, o ranking segue com iniciais) e faixa de calor da sazonalidade. O cálculo e a suposição sobre vendas ao grupo não mudaram.
  - **Premissas:** cada percentual ganha um controle deslizante ao lado do campo; quatro números do topo mostram a DRE do ano com o que está na tela (IRPJ e CSLL, impostos sobre serviços, lucro líquido contra o salvo e margem líquida), sem gravar. A prévia chama `usarPremissas` com os valores da tela e volta às salvas logo depois.
- **Vida nos gráficos (31/12/2026, pedido do Gelson depois de ver no ar):** ao abrir, os cartões sobem em sequência, as barras do gráfico do ano e da cascata crescem uma a uma, as minilinhas se desenham, os anéis se enchem e os números do topo e das margens contam do zero até o valor (`useContagem`). Com o mouse ou o teclado (Tab), o mês ou a barra em foco acende, as outras esmaecem e uma caixinha de vidro (`AVDica`) mostra os valores: no gráfico do ano, emitido, recebido, pago e entrou menos saiu; na cascata, o valor, o % da receita bruta e o acumulado; na minilinha, o mês e o valor. Os cartões dos números sobem e brilham ao passar o mouse. Quem marcou "reduzir movimento" no computador vê tudo parado e os números já no valor final (`prefers-reduced-motion`). As barras de dados têm a classe `av-b`; as áreas de mouse, `av-alvo`.
- **Tabelas no tema escuro (31/12/2026):** a caixa `.table-wrap` do app é branca, e na Análise o texto das tabelas fica claro no tema escuro, então sumia (relato do Gelson com capturas do Borderô e das Premissas). Dentro de `.av` a caixa passa a ser transparente com borda fina, as linhas pares têm um tom leve, o passar do mouse acende a linha e `--vp-gray-50` segue o tema. Vale para as sete abas e para os dois temas. O tema da Análise é próprio da tela (botão de eclipse); as chaves "Modo vidro" e "Tema escuro" da barra lateral mudam só a barra e o cabeçalho do hub.
- **Testes:** e2e do Borderô abre o detalhe "Compras da semana" antes de procurar o fornecedor; e2e da DRE confere as 12 barras da cascata e a caixinha ao passar o mouse, abre a tabela e troca para a tela clara, que continua clara depois de recarregar.


---

## 2.6 Vendas (antes "Vendas e Metas"; no ar desde 24/12/2026)

> Desde 27/12/2026 a tela se chama **"Vendas"** no menu, no título e na busca (rota e id `crm-metas` mantidos). O botão "Metas" e o modal `CMMetas` saíram: as metas se digitam na tela Metas (2.7, aba Cadastro). Ganhou o bloco "Contribuição para a meta" (2.7.12). Os parágrafos datados abaixo sobre o modal Metas são **histórico**. **Conferido** 31/12/2026 (código).

**O que é.** Painel da gestão com o realizado de vendas lido do Omie contra as metas do mês. Substitui o controle manual da instrução "Controle de Metas" (10/11/2026); não grava nada no ERP.

**Fora do escopo.** Gravar no Omie (inclusive cards no CRM do Omie); aposentar o CRM do Omie; comissões (módulo 5); feriados nos dias úteis.

**Rota e arquivos.** `/crm/crm-metas` (`/semana`, `/dia`; filtros em `?vendedor=&familia=&uf=&de=&ate=&propostas=`); `src/crm-metas.jsx`, `crm-metas-graficos.jsx`, `crm-metas-tabela.jsx`, `crm-metas-forecast.jsx`, `crm-metas-calc.js`, `crm-metas-store.js`, `brasil-uf.js` (contorno das UFs, IBGE); função `sync-vendas-omie` (`index.ts`, `regras.mjs`); migrations `20261224120000_crm_vendas_metas.sql` e `20261224121000_crm_vendas_cron.sql`.

**Perfil e acesso.** Ver "Quem vê" abaixo. A regra antiga (nível Gestor, Administrador ou alçada `crm-metas.ver`) deixou de valer em 25/12/2026.

**O que a tela mostra.** Vendido hoje e no mês (com variação), % da meta e quanto falta por dia útil; curva do mês; meta por família; ranking de vendedores (com foto), clientes e produtos por dia, semana ou mês; vendas do mês por UF (passar o mouse no estado mostra os dados; clicar abre todos os produtos vendidos nele no mês, com detalhe ao passar o mouse em cada um); lista do período.

**Interação.** Clicar num rosto de vendedor, numa família, num estado (botão dentro da janela de produtos) ou num dia da curva filtra a tela inteira; cada gráfico ignora o filtro da própria dimensão. Vendedor, família e estado ficam na URL (`?vendedor=&familia=&uf=`). Destaque no topo com ondas que reagem ao mouse; números, curva, roscas e barras animados (desligados com "reduzir movimento"). Sem meta, a rosca mostra a parte da família no total. Gráficos em `src/crm-metas-graficos.jsx` e `styles/crm-metas.css`.

**Recebimento.** Cada venda mostra a situação no contas a receber do Omie (Recebido, Parcial, Atrasado, A receber, Sem título) e o topo mostra o quanto já foi recebido das vendas do mês. **Não muda a conta**: a venda continua contando na aprovação. Função `sync-recebimentos-omie`, tabela `crm_recebimentos`, migrations `20261224130000` e `20261224131000` (**aplicadas** e função publicada em 24/12/2026, com "Confirmo"; 1ª carga desde 01/11: 1.765 títulos lidos, 1.706 gravados; cron de hora em hora, seg–sex). Título excluído no Omie não é removido do hub. O "recebido" do topo soma só parcelas quitadas: a listagem do Omie não traz o valor pago de um título em "PAGTO PARCIAL". A função continua sozinha quando a leitura não cabe numa chamada (publicada em 24/12/2026). **Recebimentos incompletos** (conferido em 25/12/2026 no banco): a função não lia antes de 01/01/2026 [**superado em 25/12/2026, Fase 3/issue #1543: o piso foi alinhado para 01/01/2025, igual a `sync-vendas-omie`, mas sem disparar carga histórica nova — essa carga fica para a Fase 5**] e a 1ª carga trouxe só os títulos alterados desde 01/11/2026. Em vendas anteriores a novembro de 2026, 229 de 419 pedidos com título têm menos parcelas no hub que o total da numeração; em 204 deles todos os títulos presentes estão recebidos, e a lista mostraria "Recebido" sem ser certo. Contagem feita pela numeração das parcelas, sem conferir pedido a pedido no Omie. Resolver antes de um seletor de mês.

**Lista de vendas.** Cada coluna ordena no título (crescente, decrescente, original) e tem campo de filtro; mostra quantas vendas e quanto somam (sem as pendentes). Exportar leva o que a lista está mostrando. Componente em `src/crm-metas-tabela.jsx`.

**Origem do "Marcar pendente".** Manual da rotina diária do Comercial: proposta à vista com pendência de pagamento, ou com análise de crédito pendente, não entra no resultado. O Omie não informa isso num campo, então a marcação é manual.

**Quem vê (25/12/2026).** Gestão (lista na tabela `crm_gestores`, preenchida direto no banco): vê tudo, grava metas e marca pendente. Vendedor (e-mail do login igual ao do cadastro de vendedor no Omie): vê só as próprias vendas, o que deriva delas e a própria meta; sem ranking da equipe, sem "Metas", "Atualizar" e "Marcar pendente". Os demais não veem. A trava é a RLS (migration `20261225120000`, **aplicada em 25/12/2026** com "Confirmo"; conferida no banco: os 5 gestores veem as 651 vendas, cada vendedor só as suas, quem não é nem um nem outro não vê nada). Substitui a regra anterior (nível Gestor ou alçada "Vendas e Metas").

**Valores borrados para quem é gestão mas não vê R$ (28/12/2026, PR #1576).** "Estar em `crm_gestores`" (acima) decide se a pessoa **acessa** a tela; "estar em `VpValores.PODEM`" (2.1.4) decide se ela **vê o número real** — são travas independentes. Pedido real: a Jéssica (SAC pós-venda) precisava enxergar a tela, sem ver R$. Hoje `crm_gestores` tem Diego, Gelson, Jéssica, Regiane e Victória; só Diego/Gelson/Regiane estão em `VpValores.PODEM`. Para quem é gestão mas não está no `PODEM`, TODO R$ da tela sai borrado: Hero (vendido no período), os 4 KPIs do topo, "Contribuição para a meta" (`crm-metas-forecast.jsx`), a curva (inclusive o eixo em "mil"), as roscas de família, os rankings de vendedor/cliente/produto (a barra proporcional ao valor continua visível — só o número fica escondido), o mapa por estado (tooltip e `aria-label`) e a tabela de vendas (coluna Valor e o total do cabeçalho). **O "Exportar" (CSV) também borra** a coluna Valor e o Valor em permuta para quem não vê R$ — senão o botão furava o borrão da tela. `window.VpValores.fmt(valor)` (novo, ao lado do `Oculto` já existente) resolve os casos em que o valor entra dentro de uma frase (tooltip, SVG, CSV), onde não dá para colocar um componente. **Selo:** Conferido 28/12/2026 — testado abrindo a tela de verdade (Playwright, dado fictício, harness descartável fora do repositório, não só leitura de código), alternando entre um e-mail do `PODEM` e um que não é; 0 valor real vazou para quem não deveria ver, sem erro de console. **Não verificado:** clique real em produção com a Jéssica/Victória logadas.

**Histórico desde 2025.** `sync-vendas-omie` aceita `de` a partir de 01/01/2025 (republicada em 25/12/2026 com "Confirmo"; carga iniciada no mesmo dia para o estudo de metas). Data de liberação escrita sem ano usa o ano da inclusão do pedido. Carga concluída em 25/12 (11.683 registros lidos). Ela mostrou 2 datas erradas por digitação na observação (pedidos 31184 e 26447); a regra passou a recusar liberação depois da nota ou no futuro e a ler o zero a mais no mês (publicada em 25/12/2026 com "Confirmo"). Recarga concluída no mesmo dia: nenhuma venda com data futura e nenhum produto sem cadastro (8 têm família vazia no Omie); os pedidos 31184 e 26447 ficaram no mês certo. A soma de novembro com dezembro não mudou, só a divisão entre os dois meses. 103 registros desde 2025 não têm vendedor no Omie.

**Botões.** Período De/Até; Atualizar (só gestão; lê os pedidos alterados nos últimos 3 dias), Exportar (CSV; valores borrados para quem não vê R$), Marcar pendente / Voltar a contar por venda (só gestão; a marcada mostra o selo "Pendente · fora da conta"). Metas e desafios se digitam na tela Metas (2.7).

**Regras.**
- Conta o registro fora das etapas de proposta (00 e 10, as duas chamadas "Proposta Comercial" no Omie), sem `fora_motivo`, não cancelado, não devolvido por inteiro e não marcado como pendente. Devolução parcial **não** é tratada.
- Valor = soma do total dos itens com quantidade (inclui IPI). Proposta com entrega parcial tem vários registros e conta como uma compra.
- Dia da venda = data de liberação escrita em `obs_venda`; sem ela, a data de inclusão do registro no Omie, a mesma do relatório diário (conferido em 24/12/2026 nos relatórios de 01 e 07/12). Data de liberação mais de 31 dias antes da inclusão ou no futuro é ignorada.
- **Armadilha (Conferido 01/01/2027, código):** `dataLiberacao` (`sync-vendas-omie/regras.mjs`) lê a data no primeiro trecho de `obs_venda` que contém "libera". Nenhum texto que o hub venha a gravar nessa observação pode ter essa palavra, senão muda a data da venda e a meta.
- **Cada venda conta uma vez, no mês da proposta original (27/12/2026).** `vinculoDoPedido`/`aplicarVinculo` (`regras.mjs`) leem as propostas citadas no pedido (contrato, dados da nota, observação): pedido com todos os itens em "não gerar financeiro" é só entrega e fica fora da conta (`fora_motivo = 'entrega'`); simples faturamento (CFOP 5.922/6.922) ou substituição de proposta ainda válida, com valor até 2% diferente, também (`'repetida'`); quando a original foi cancelada ou devolvida, ou quando o pedido entrega outra parte da venda, ele conta com a data da original (`numero_origem`, `data_origem = 'original'`). Só citar outra proposta não muda nada, porque o texto costuma ser copiado. O que fica fora continua na lista, com o selo "Entrega da N · fora da conta". **Conferido** (27/12/2026) com os pedidos lidos do Omie: em dezembro/2026 a regra achou os mesmos 7 pedidos da conferência manual. Limite: se a original for cancelada mais de 3 dias depois da última leitura do pedido novo, a data só se ajusta na próxima releitura dele. Se a proposta citada só entrega (o pagamento cita o próprio pedido de entrega), a venda é o pedido de pagamento.
- **Venda paga em permuta conta na meta e aparece identificada (decisão do Gelson, 27/12/2026).** Pedido sem cobrança no Omie deixa de ser lido como "só entrega" quando é venda direta (CFOP x.101, x.102, x.107 ou x.108), não cita outra proposta e ou fala em permuta ou é toda de equipamento (categoria 1.01.90). `pagamentoDoPedido` (`regras.mjs`) grava `pagamento` e `permuta_valor` só com o que o próprio pedido diz, e a lista mostra o selo: **Permuta** (tudo), **Permuta em parte** (há cobrança também; o valor vem do "Permuta: R$ ..." escrito) ou **Sem cobrança no Omie** (o pedido não diz o motivo; conferir com o Comercial). O CSV ganha "Pagamento" e "Valor em permuta". Quando o período tem permuta, o topo de Vendas e, na tela Metas, o cartão do mês e o gráfico do ano dizem quanto do total é. Colunas na migration `20261228150000_crm_vendas_permuta.sql`. **Conferido** (27/12/2026), lendo no Omie todos os pedidos que estavam fora como entrega: só 2 de 2025 passam a contar; peça trocada, reposição e entrega continuam fora. Limite: permuta escrita só no contrato, sem estar no pedido, não aparece.
- **Recebido não soma o adiantamento duas vezes (27/12/2026).** O título de adiantamento (origem `ADVR`, coluna `adiantamento`) sai da soma quando há uma parcela paga com o mesmo número e valor.
- Família do Omie → grupo conforme o anexo do procedimento; "Degraus" e "Correntes de Degraus" aparecem lá em dois grupos e aqui contam em "Cor. de Degrau" (**a confirmar**).
- Proposta entregue em partes conta **só na venda**, como o Comercial (decisão do usuário, 24/12/2026): todos os registros do número ficam na data de liberação; sem ela, na do primeiro envio parcial.
- Pendência de pagamento ou crédito é marcada à mão na lista.

**Testes.** `src/crm-metas-calc.test.js` (36) e `src/vendas-omie-regras.test.js` (18), rodados em 31/12/2026; tela aberta no navegador com dados simulados. **Conferido** (24/12/2026, banco): migrations aplicadas, função publicada, cron `sync-vendas-omie-hora` ativo, carga dos pedidos alterados desde 01/11/2026; de 14 pedidos do relatório de 01/12, 12 com valor idêntico (31230 e 31251 com diferença de valor, causa não verificada). **Não feito:** comparação dia a dia dos demais relatórios.

**Correções de 25/12/2026 (Fase 1, issue #1536 — só front, sem migration/Edge Function; Conferido por teste de unidade, tela não reaberta no navegador nesta sessão).** `C.diasUteisRestantes(hoje)` (`crm-metas-calc.js`) substitui o cálculo solto de `restantes` em `crm-metas.jsx`: antes somava +1 mesmo em fim de semana, inventando um dia útil que não existe e subestimando o valor "por dia útil" do card **Falta vender**. `C.parseMoeda` (mesmo arquivo) passa a aceitar ponto decimal (`150000.50`, `1500.5`) além do formato brasileiro no modal Metas — antes `150000.50` virava 100× maior. `atualizar()` usa `C.mais(hoje, -3)` em vez de `new Date()` + `toISOString()`, que misturava hora local com UTC e podia avançar 1 dia entre 21h e 00h de Brasília. O avatar (na tabela e no Hero) deixou de gravar `?vendedor=` na URL e de rolar a tela quando quem está logado é vendedor (não gestão). `CMMapa`/`CMProdutosUF` (`crm-metas-graficos.jsx`) recebem o rótulo do período ativo e não dizem mais "no mês"/"do mês" fixos quando um dia da curva está selecionado (passam a dizer "em DD/MM/AAAA").

**Regras de negócio da tela de 25/12/2026 (Fase 2, issue #1539 — só front + testes + docs; sem migration e sem Edge Function). Conferido (25/12/2026): testes de unidade (`npm test` 1534/1534) e tela aberta de verdade num Chromium local (Playwright, dados simulados via mock de `crm_vendas`/`crm_venda_itens`/`crm_clientes`/`crm_produtos`/`crm_vendedores`/`crm_metas`/`crm_acesso`), com clique real nos botões Metas e "Marcar pendente" e hover real na rosca de família — não só leitura de código.**
- **Modal Metas aceita todo vendedor cadastrado.** Antes só entravam vendedores com venda válida ou meta > 0 no período; agora o modal (`CMMetas`, `crm-metas.jsx`) lista **todos** os `crm_vendedores` — os ativos no período primeiro (ordem alfabética) e, abaixo de um divisor "Outros vendedores cadastrados no Omie", os demais (ordem alfabética) — permitindo lançar meta para um vendedor novo desde o dia 1.
- **"Marcar pendente" na proposta inteira.** `CrmMetasStore.marcarPendente` atualizava só 1 `codigo_pedido`; numa entrega parcial (vários registros com o mesmo `numero_pedido`) isso deixava a proposta meio ativa/meio pendente, e `recebidoMes` (que soma por `numero_pedido`) continuava contando 100% do recebido. Agora o `UPDATE` filtra por `numero_pedido` (todos os registros da proposta de uma vez; fallback para `codigo_pedido` se `numero_pedido` vier vazio) e o log registra quantos registros foram alterados quando é mais de um. **Testado ao vivo:** clicar em "Marcar pendente" numa linha de proposta parcial marca as duas linhas dela juntas, com um único `PATCH …numero_pedido=eq.<nº>`.
- **Contagem de vendas na lista bate com a do Hero.** O cabeçalho de `CMTabela` contava registros (`vistas.length de linhas.length`), diferente do Hero (que conta propostas distintas via `C.compras()`). Nova função pura `C.contarVendas(linhas)` (`crm-metas-calc.js`, testada) conta propostas distintas e aponta quais têm mais de um registro (entrega parcial); o cabeçalho virou "`N` de `M` venda(s) (`X` envios) · R$ …" quando há parcial, e cada linha de proposta parcial ganha o selo discreto "· parcial" ao lado do número.
- **Menu lateral segue o acesso real do banco.** `crm-metas` aparecia no menu pra quem tinha alocação de módulo em "CRM"/"Comercial | Pré-venda" (podia clicar e cair na tela de bloqueio) e sumia pra um gestor de `crm_gestores` sem essa alocação manual. Agora `Sidebar` (`shell.jsx`) consulta `CrmMetasStore.acesso()` (mesmo padrão já usado por `boletos-avisos`/`podeBoletos`) e usa o resultado (`podeCrmMetas`) em `filterVisible` **e** `itemPorAlocacao`, ignorando a alocação de módulo pra esse item específico — só quem o banco libera (gestão ou vendedor) vê "Vendas e Metas" no menu e na busca (Ctrl K). O `gruposExtras` antigo do item foi removido (sem uso).
- **Transparência das famílias do Omie na rosca de "Famílias", sem mexer em `grupoFamilia()`.** `C.familiasDoGrupo(linhas)` (`crm-metas-calc.js`, testada) soma por família real dentro de um grupo e devolve o topo 5 por valor + quantas ficaram de fora; a rosca (`CMRosca`, `crm-metas-graficos.jsx`) mostra isso numa dica ao passar o mouse ("(Sem família)" quando vazia/nula, "e mais N" quando sobra). **Achado real, corrigido ainda nesta entrega:** a dica, renderizada como filha direta do `<button class="cm-rosca">`, ficava presa ao próprio botão em vez de seguir o mouse — `styles/crm-metas.css` aplica `transform` no `:hover` do `.cm-rosca`, e um `position: fixed` dentro de um ancestral com `transform` deixa de valer relativo à tela (regra do CSS, não bug do navegador). Corrigido com `ReactDOM.createPortal(<CMDica/>, document.body)`, confirmado visualmente com o Chromium real.
- `index.html`: `crm-metas-calc.js` v6→7, `crm-metas-store.js` v4→5, `crm-metas-graficos.jsx` v2→3, `crm-metas-tabela.jsx` v2→3, `crm-metas.jsx` v10→11, `shell.jsx` v152→153.
- **Não feito/fora do escopo desta Fase 2** (ficam pras fases seguintes do mapa, ver o topo deste `CLAUDE.md`/issue): performance/escala do histórico 2025+ (Fase 3), autenticação das Edge Functions `sync-vendas-omie`/`sync-recebimentos-omie` (Fase 4), seletor de competência e tutorial oficial (Fase 5).

**Performance, escala, atomicidade e refresh de vendedores — Fase 3, issue #1543 (25/12/2026). Conferido:** `npm test` 1538/1538 (3 testes novos: 1 de fuso/dias em `src/vendas-omie-regras.test.js`, 2 de `C.aplicarPendente` em `src/crm-metas-calc.test.js`), `npm run lint` limpo, as 2 Edge Functions compilam sem erro (`tsc --noEmit`, `Deno` stubado), e a tela aberta de verdade num Chromium local (Playwright, `e2e/`, dados simulados) confirmando os 2 pontos de front abaixo por chamada de rede real, não só leitura de código. **Migration e as 2 Edge Functions aplicadas/publicadas em produção com "Confirmo" do Gelson (ver bullet de verificação ao final) — superam o texto que falava em "ainda pendente".**
- **Fim dos 5 full-table scans de `sync-vendas-omie`.** `pgTodas` sobre `crm_vendas`/`crm_clientes`/`crm_produtos`/`crm_vendedores`/`crm_venda_itens` (12.938+ linhas a cada chamada) virou a RPC `public.crm_ids_faltantes()` (nova migration `supabase/migrations/20261226120000_crm_sync_rpcs.sql`, `security definer`, `revoke all … from public, anon, authenticated` + `grant … to service_role` — Art. 26): numa única consulta, devolve os `codigo_cliente`/`codigo_produto` já referenciados por `crm_vendas`/`crm_venda_itens` e ainda ausentes de `crm_clientes`/`crm_produtos` (clientes ordenados pelo pedido mais recente primeiro).
- **Atomicidade de `crm_venda_itens`.** O `DELETE` seguido de `pgUpsert` (2 chamadas HTTP separadas) virou 1 chamada à RPC `public.crm_substituir_venda_itens(p_codigos bigint[], p_itens jsonb)` (mesma migration), que apaga e insere os itens de um lote de pedidos **numa única transação no banco** — elimina o risco de um pedido ficar gravado em `crm_vendas` sem nenhum item se a leitura cair/der timeout entre as 2 chamadas de antes.
- **Refresh completo e paginado de `crm_vendedores`.** Antes só rodava quando aparecia, na varredura de `crm_vendas` (que a RPC acima eliminou), um `vendedor_codigo` sem linha em `crm_vendedores` — e lia só a página 1 (100 registros) de `ListarVendedores`. Agora pagina o Omie por inteiro (até 130 s de orçamento, parando ao 3º erro seguido) no início de um ciclo de leitura (`pagina` inicial da chamada = 1) e também ao concluí-lo (sem `proximaPagina`), cobrindo tanto a chamada isolada quanto o cron encadeado por várias páginas. Como o RLS do modo vendedor (`crm_meus_vendedores()`) depende do e-mail em `crm_vendedores`, um e-mail preenchido/alterado/removido no Omie agora chega ao hub mesmo sem nenhuma venda nova daquele vendedor.
- **Fuso de Brasília no `de` padrão.** `sync-vendas-omie` e `sync-recebimentos-omie` calculavam "3 dias atrás" a partir de `Date.now()` em UTC — perto da virada da meia-noite de Brasília (21h–00h de Brasília) isso podia incluir/excluir um dia errado. Agora vem de `diasAntes(hojeBrasilia(), 3)`: helpers puros testados em `supabase/functions/sync-vendas-omie/regras.mjs` (`src/vendas-omie-regras.test.js`), repetidos (sem import entre pastas de função — Art. 23, cada Edge Function fica autocontida) em `sync-recebimentos-omie/index.ts`.
- **Piso de `sync-recebimentos-omie` alinhado a 2025.** `de` recusava datas antes de `2026-01-01`; agora aceita desde `2025-01-01`, igual a `sync-vendas-omie` — **sem disparar nenhuma carga histórica nova** (fica para a Fase 5, por pedido explícito do Orquestrador).
- **Carga enxuta no front.** `CrmMetasStore.carregar()` baixava `crm_clientes`/`crm_produtos` inteiras (890+/1.477+ linhas, anos de histórico) a cada abertura da tela; passou a buscar só os `codigo`/`codigo_produto` referenciados pelas vendas/itens já carregados no recorte (mês anterior + atual), em lotes de 300 (`emLotes`, o mesmo helper já usado por `crm_venda_itens`/`crm_recebimentos`). `crm_vendedores` continua completo — o modal Metas (Fase 2) precisa listar todo vendedor cadastrado, mesmo sem venda no período. **Testado ao vivo:** com um banco simulado de 3 clientes/3 produtos (2 de cada referenciados pelas vendas do recorte, 1 fora), a tela só pediu `crm_clientes?codigo=in.(501,502)` e `crm_produtos?codigo_produto=in.(101,102)` — o cliente/produto fora da venda nunca chegou à página.
- **"Marcar pendente" sem recarregar tudo.** `pendente(v)` (`crm-metas.jsx`) chamava `carregar()` inteiro depois do `UPDATE`; agora atualiza a lista em memória com `C.aplicarPendente(vendas, venda, pendente)` (`crm-metas-calc.js`, pura e testada), com a mesma regra do servidor (todos os registros da mesma proposta por `numero_pedido`; `codigo_pedido` quando o número vem vazio). **Testado ao vivo:** depois do clique só saiu `PATCH crm_vendas` + `POST vp_logs` — nenhum novo `GET` em `crm_vendas`/`crm_clientes`/`crm_produtos`.
- `index.html`: `crm-metas-calc.js` v7→8, `crm-metas-store.js` v5→6, `crm-metas.jsx` v11→12.
- **Não feito/fora do escopo desta Fase 3** (Art. 8, pedido explícito do Orquestrador): autenticação das Edge Functions `sync-vendas-omie`/`sync-recebimentos-omie` e ajuste dos crons (Fase 4 — "NÃO mexer em autenticação/crons nesta Fase 3"); carga histórica de recebimentos de 2025 (Fase 5); seletor de competência/mês e tutorial oficial (Fase 5).
- **Migration e as 2 Edge Functions aplicadas/publicadas em produção (25/12/2026, com "Confirmo" do Gelson, na ordem obrigatória: migration → `sync-vendas-omie` → `sync-recebimentos-omie`).** `crm_ids_faltantes()`/`crm_substituir_venda_itens()` conferidas direto no banco: `security definer`, `anon`/`authenticated` sem `execute`, só `service_role`. **`sync-vendas-omie` foi publicada como um único arquivo** (`sync-vendas-omie/index.ts?v=7`): a ferramenta de deploy disponível nesta sessão só aceita 1 arquivo, então o conteúdo de `regras.mjs` foi embutido no `index.ts` enviado (comentário `/* ---- regras.mjs inline ---- */` demarcando o trecho) — **a fonte real, versionada e testada, continua separada em `supabase/functions/sync-vendas-omie/regras.mjs`**; o repositório e a produção divergem só nessa forma de empacotamento, não no comportamento (a aritmética `Date - Date` do `regras.mjs`, válida em JS solto, precisou de `.getTime()` explícito no bundle pra passar no `tsc` do `.ts`; as 6 asserções de `src/vendas-omie-regras.test.js` rodadas contra o trecho extraído do bundle bateram 6/6, confirmando equivalência). **Se a Fase 4 ou outra sessão redeployar `sync-vendas-omie`, repetir esse mesmo empacotamento** (ou usar uma ferramenta que aceite múltiplos arquivos, se houver). `sync-recebimentos-omie` não tem esse problema (1 arquivo só) e foi publicada como está no repositório (`v3`).
- **Testado ao vivo em produção, com dados reais (não simulados):** `sync-vendas-omie` chamada com `{"de":"2026-12-22"}` → `{"lidos":36,"vendas":30,"proximaPagina":null,"erros":[]}`; conferido no banco que as 30 vendas atualizadas têm itens batendo exatamente com o valor total (`0` sem itens, `0` divergentes) e que `crm_vendedores` seguia com 29 registros, 26 com e-mail. `sync-recebimentos-omie` chamada com `{"de":"2026-12-22"}` → `{"lidos":90,"gravados":85,"proximaPagina":null}`, confirmado 85 linhas gravadas em `crm_recebimentos` nos minutos seguintes. **Não testado:** o piso de `2025-01-01` do `sync-recebimentos-omie` (chamar com `de` antes de `2026-01-01` dispararia a carga histórica da Fase 5 — de propósito não exercitado agora) e a continuação por `proximaPagina` (as duas chamadas de teste vieram com `proximaPagina: null`, leitura cabendo numa só).

**Fechamento de autenticação das Edge Functions — Fase 4, issue #1547 (25/12/2026). Conferido:** `npm test` 1546/1546, `npm run lint` limpo, as 2 Edge Functions compilam sem erro (`tsc --noEmit`, `Deno` stubado). **Migration e as 2 Edge Functions aplicadas/publicadas em produção com "Confirmo" do Gelson (ver bullet de verificação ao final) — superam o texto que falava em "ainda NÃO aplicados".**
- **Migration `supabase/migrations/20261226130000_crm_sync_auth.sql`.** RPC nova `public.crm_gestor_email(p_email text)` (`security definer`, `revoke all … from public, anon, authenticated` + `grant … to service_role` — mesmo padrão de `public.boletos_avisos_email_permitido`, já em produção): confere se o e-mail passado está ativo (`public.vp_email_ativo()`, a mesma regra que `public.vp_usuario_ativo()` usa por trás, conferida no código-fonte antes de escrever a migration — **não** é `colaboradores_vpsistema`, é `public.perfis`) e cadastrado em `public.crm_gestores` — a mesma dupla condição de `public.crm_metas_pode()` (Fase 2), só que parametrizada: a Edge Function roda como `service_role` (sem JWT próprio em `auth.jwt()`) e precisa validar o e-mail de QUEM CHAMOU, extraído de `GET /auth/v1/user` com o Bearer recebido. Os 2 crons (`sync-vendas-omie-hora`, `sync-recebimentos-omie-hora`) são recriados com o mesmo nome/horário de sempre (`cron.unschedule` se já existir + `cron.schedule`, padrão já usado em `20261021120000_estoque_omie_endereco_fila.sql`), só acrescentando o header `x-cron-secret` lido de `public.app_secrets` via `format(...)` — `public.app_secrets`/`public.segredo_valido` **já existiam** em produção (desde `20261111100000_boletos_avisos.sql`) e não são recriados aqui. **Revisada pelo `database-agent` (subagente especializado em banco) antes de qualquer aplicação**, a pedido do Gelson.
- **`sync-vendas-omie` e `sync-recebimentos-omie`: `autenticar(req)`.** Mesmo padrão de `boletos-avisos/index.ts` (`autenticar()`): header `x-cron-secret` conferido por `segredo_valido` → `{modo:'cron'}`; senão `Authorization: Bearer <JWT>` conferido em `/auth/v1/user` + `crm_gestor_email` → `{modo:'gestao', email}` (OK) ou `{modo:'negado'}` (403 "Acesso restrito à gestão."); sem nenhum dos dois (inclusive chamada só com a chave pública, sem JWT de usuário) → `null` (401 "Não autorizado."). `x-cron-secret` acrescentado a `CORS["Access-Control-Allow-Headers"]` e **propagado na auto-continuação** (`EdgeRuntime.waitUntil`, quando `proximaPagina && !corpo.de`) — sem isso a página 2+ do cron cairia em 401, porque a continuação é uma chamada HTTP nova. `api_rate_check` continua ativo como 2ª camada de defesa.
- **Front (`crm-metas-store.js`).** `sincronizar()` passou a mandar o JWT da sessão (`window.VpAuth.getAccessToken()`, Fase 3 da #571) no `Authorization` de cada `functions.invoke` — sem isso a chamada sempre responderia 401, mesmo para a gestão (mesmo achado já documentado em `boletos-avisos-store.js`, 18/11/2026: `sb().functions.invoke()` só manda a chave pública por padrão). Sem sessão ativa no navegador, mensagem clara ("Sua sessão não está ativa…") em vez de fingir que funcionou; erro 401/403 chega ao toast do botão "Atualizar" com a mensagem real da função (`error.context.json().error`), não mais opaco.
- `index.html`: `crm-metas-store.js` v6→7.
- **Migration e as 2 Edge Functions aplicadas/publicadas em produção (25/12/2026, com "Confirmo" do Gelson, na ordem obrigatória — migration → `sync-vendas-omie` → `sync-recebimentos-omie` — exatamente como o `database-agent` apontou ser necessário, não só recomendado).** `crm_gestor_email` conferida ao vivo com um e-mail de gestor (`true`); `nao_gestor`/e-mail nulo → `false`. Os 2 crons recriados com o mesmo nome/horário (`sync-vendas-omie-hora` `25 11-22 * * 1-5`, `sync-recebimentos-omie-hora` `30 11-22 * * 1-5`), `active: true`, comando com `x-cron-secret`. **`sync-vendas-omie` publicada como um único arquivo** (mesmo motivo/ressalva da Fase 3: a ferramenta de deploy só aceita 1 arquivo, `regras.mjs` embutido no `index.ts` enviado com `.getTime()` explícito; fonte real continua separada e testada; as 6 asserções de `src/vendas-omie-regras.test.js`, extraídas do bundle, bateram 6/6). `sync-recebimentos-omie` publicada como está no repositório (1 arquivo só).
- **Testado ao vivo em produção, com dados reais (não simulados), nos 3 cenários exigidos pela issue:** (1) **chamada só com a chave pública (sem JWT e sem `x-cron-secret`)** → `401 {"error":"Não autorizado."}` nas duas funções; (2) **chamada com `x-cron-secret` errado** → `401 {"error":"Não autorizado."}` nas duas funções; (3) **chamada autenticada com o segredo real** → `200` nas duas (`sync-vendas-omie`: `{"lidos":0,"vendas":0,"proximaPagina":null,...}`; `sync-recebimentos-omie`: `{"lidos":0,"gravados":0,"proximaPagina":null}` — `0` porque `de` = hoje, sem nenhuma alteração no Omie ainda; o objetivo do teste era confirmar a autenticação, não o volume). **O segredo nunca passou por `curl` nem apareceu em nenhum comando de shell**: o teste autenticado foi feito com `select net.http_post(..., 'x-cron-secret', (select valor from app_secrets where nome='cron_secret'), ...)` dentro do próprio Postgres — o mesmo mecanismo que o cron usa — e o resultado lido de `net._http_response` por `request_id`, nunca pelo valor do segredo. **1 exposição não intencional registrada para transparência (Art. 5):** uma consulta de leitura ao `cron.job` durante a conferência do agendamento devolveu o `command` completo do job, que inclui o segredo em texto puro dentro do JSON — apareceu uma vez no resultado de uma ferramenta desta sessão (nunca em código, log do app, documento ou commit); consultas seguintes evitaram selecionar essa coluna.
- **Não feito/fora do escopo desta Fase 4** (Art. 8, pedido explícito do Orquestrador): seletor de competência, recebimentos históricos incompletos de 2025, ritmo da curva, tutorial oficial (Fase 5); propostas emitidas/conversão/SLA por vendedor (Fase 6); reestruturação completa do módulo CRM (Fase 7).

**Calendário "De/Até", KPIs por período, ritmo da meta e seletor de competência — Fase 5, issue #1550 (26/12/2026, só front; sem migration, sem Edge Function). Conferido:** `npm test` 1565/1565, `npm run lint` limpo, `node scripts/check-cache-bust.js origin/main` ok (6 arquivos com `?v=` bumpado), e a tela aberta de verdade num Chromium local (Playwright, dados simulados via o tutorial oficial — não só leitura de código): seletor de período (pílula + popover + calendário + atalhos), KPIs adaptados, curva com o tracejado de ritmo na "Mês anterior" (com patamar de fim de semana), o modal de Metas trocando de mês/ano e mostrando só os valores daquele mês, e o selo "Incompleto" na coluna Recebimento. **Não testado nesta rodada**: persistência de `?de=&ate=` ao recarregar a página (F5) e Voltar/Avançar do navegador, e contagem de erros no console — o roteiro do tutorial não cobre nenhum dos dois.
- **Seletor de período "De/Até" substitui o mês fixo.** `CMPeriodoSeletor` (pílula no topo de `crm-metas.jsx`) abre um popover com atalhos (Mês atual, Mês anterior, Últimos 7 dias, Últimos 30 dias, Trimestre atual, Ano atual, 2025 inteiro — `C.atalhosPeriodo`/`C.rotuloPeriodo`), um calendário visual de 2 meses com destaque do range (`CMPeriodoMesGrade`, estados "ponta"/"meio"/"fora"/"hoje") e os campos `<input type=date>` equivalentes; `C.clicarDataRange` decide o próximo estado a cada clique (1º clique fixa o início, 2º fecha o fim, clique fora reabre). Mínimo **01/01/2025**, máximo **hoje** (`C.limitarData`). O período escolhido vai para a URL via `window.useQueryParam('de'/'ate', '')`; voltar para "Mês atual" limpa os dois parâmetros (URL sem `?de=&ate=`, comportamento padrão de sempre).
- **KPIs mudam de cara conforme o período.** `modoMesAtual = de === 1º dia do mês corrente && ate === hoje`: nesse caso os 4 cards continuam os de sempre (Vendido hoje, Vendido no mês, Meta atingida, Falta vender). Qualquer outro período mostra **Média por dia útil**, **Vendido no período** (com variação contra o período comparável anterior — `C.periodoAnterior`, que generaliza o antigo `mesAnterior(hoje)`: para um range que não começa no dia 1 de um mês, usa um range do mesmo tamanho imediatamente antes; para um range que é um ou mais meses inteiros, usa a mesma quantidade de meses inteiros imediatamente antes), **Meta atingida** (só soma a meta quando o período é um ou mais meses **fechados** — `C.mesesCompletosPeriodo`, que exige o início ser dia 1 e o fim ser o último dia do próprio mês; "Ano atual" sem estar em 31/12 cai em "sem meta para recorte parcial", de propósito, em vez de inventar uma meta pro-rata) e **Resultado da meta** (Superou/Faltou).
- **Curva do período, agrupada por dia/semana/mês conforme o tamanho do range** (`C.agruparGranularidade`/`C.agruparSerie`, `CMCurva` reescrito em `crm-metas-graficos.jsx`), com o **"ritmo da meta"** tracejado: `C.ritmoMeta` reparte a meta aplicável proporcionalmente aos dias úteis decorridos (seg–sex; fim de semana fica **achatado**, sem subir, já que não é dia útil) em vez da antiga reta diagonal fixa. Clique num ponto da curva só filtra quando a granularidade é "dia" (granularidade de semana/mês não tem um dia único pra filtrar).
- **Modal de Metas aceita qualquer mês/ano de competência**, não só o mês corrente: `CMMetas` ganhou um seletor de mês/ano e passou a buscar com `CrmMetasStore.buscarMetasDoMes(ano, mes)` (nova função do store, leitura simples por `ano`/`mes`) toda vez que a competência muda. **Achado real, corrigido ainda nesta entrega:** ao montar a lista de metas já lançadas (`atual`), o modal não filtrava por `ano`/`mes` antes de usar o resultado — um teste com o filtro de rede do mock (`filtrarDemo`) ligado mostrou que trocar de mês no modal continuava usando metas de outro mês; a causa, porém, não era a store (que já lê corretamente por `ano`/`mes`), era o próprio `CMMetas` não filtrar de novo em memória por garantia dupla. Corrigido filtrando `metasDoMes` por `m.ano === ano && m.mes === mesN` tanto no efeito de exibição quanto em `salvar()`, antes de montar o mapa de busca — um endurecimento real do código, não um ajuste só do mock de teste.
- **Recebimento incompleto fica visível.** `recebimento(titulos, hoje)` (`crm-metas-calc.js`) ganhou `totalParcelasEsperado(titulos)`: lê a numeração "NNN/MMM" de cada parcela e pega o maior denominador visto; quando todos os títulos presentes estão pagos mas `totalEsperado > titulos.length` (falta título — a sincronização de recebimentos só tem histórico completo desde 01/11/2026, ver Fase 1 acima), o selo passa a ser **"Incompleto · X de Y"** em vez de "Recebido" indevido. Adicionado `'Incompleto'` ao filtro da coluna em `crm-metas-tabela.jsx`.
- **Aviso de recebimentos pré-novembro/2026.** Banner (`.cm-periodo-aviso`, `styles/crm-metas.css`) aparece quando `de < 2026-11-01`, avisando que o recebimento de vendas anteriores a essa data pode estar incompleto (mesma ressalva já registrada na Fase 1).
- **Tutorial oficial publicado** (`.claude/skills/tutorial-vp-gestao`, 10 passos: menu → visão geral → recebimento incompleto → abrir o período → atalho "Mês anterior" → curva com ritmo → calendário livre → aplicar período personalizado → editar metas (com seletor de mês) → ajuda/feedback), ligado em `TUTORIAIS`/`HELP_TOPICS` (`src/shell.jsx`, `crm-metas: "crm/metas"`) e em `scripts/conferir-tutoriais.mjs` (`TELAS['crm/metas']`). Não existe outra tela no repositório que leia `crm_vendas`/`crm_metas`/`crm_recebimentos`/`crm_vendedores` (conferido por `grep` antes de registrar no roteiro que esta tela "não doa para ninguém").
- `index.html`: `styles/crm-metas.css` v1→2, `crm-metas-calc.js` v8→9, `crm-metas-store.js` v7→8, `crm-metas-graficos.jsx` v3→4, `crm-metas-tabela.jsx` v3→4, `crm-metas.jsx` v12→13, `shell.jsx` v153→154.
- **Não feito/fora do escopo desta Fase 5** (Art. 8, pedido explícito do Orquestrador): carga histórica de recebimentos de 2025 ainda não disparada (o piso já aceita desde 01/01/2025 desde a Fase 3/4, mas ninguém pediu a carga); avaliação formal pelo Codex da seção 5 da skill de tutoriais — não havia ferramenta de Codex disponível nesta sessão, então essa etapa não foi feita (registrado aqui em vez de inventar uma nota); propostas emitidas/conversão/SLA por vendedor (Fase 6); reestruturação completa do módulo CRM (Fase 7).

**`sync-vendas-omie` — dedupe de `codigo_pedido` + carga retroativa de 60 dias para `crm_propostas_omie` (26/12/2026, issue #1559, tarefa 4; publicada com "Confirmo" do Gelson). Conferido:**
- **Achado real, ao rodar a carga pedida pela 2.3.10/item 6 (abaixo, já feita):** uma janela de `filtrar_por_data_de` bem mais larga que o cron normal (3 dias) expôs o `ListarPedidos` do Omie devolvendo o **mesmo `codigo_pedido` duas vezes na mesma página** — o upsert em lote de `crm_propostas_omie` (conflito por `codigo_pedido`) quebrava com `"ON CONFLICT DO UPDATE command cannot affect row a second time"` (mesma classe de erro já documentada em `sync-importacao-varejo-fornecedor`, não um bug novo de arquitetura). Corrigido com dedupe por `codigo_pedido` logo após montar `pedidos` (mantém uma ocorrência; não há "mais recente" real a escolher — é o mesmo pedido duas vezes), antes de montar `crm_propostas_omie` **e** `crm_vendas`.
- **Mesma ressalva de empacotamento das Fases 3/4 acima, reaplicada**: a ferramenta de deploy desta sessão só aceita 1 arquivo; `regras.mjs` foi inlined no `index.ts` enviado (comentário próprio no bundle), com o mesmo `.getTime()` explícito nas 4 subtrações de `Date` (sem isso o `tsc` do `.ts` acusa erro de tipo que o `.mjs` solto nunca teve — resultado numérico idêntico). **A fonte real e versionada continua em 2 arquivos** (`index.ts` + `regras.mjs`, só o dedupe mudou, commitado normalmente); **se redeployar de novo, repetir o mesmo empacotamento.**
- **Testado antes de ir para o slug real**: a ferramenta não aceita múltiplos arquivos nenhuma forma testada (`files` como array e como objeto — as duas deram `BOOT_ERROR` numa função descartável `zz-teste-claude-1559-boot`, apagada depois); o bundle de 1 arquivo nela rodou a carga retroativa inteira primeiro (20 páginas, `de=2026-11-01`, 0 erro) antes de publicar em `sync-vendas-omie`.
- **Carga retroativa concluída**: `crm_propostas_omie` foi de 19 linhas (só o teste da Fase 6A, 09–22/12) para **414 linhas** (`data_emissao` de 2020-09-21 — pedido antigo alterado recentemente — a 2026-12-22; 18 já convertidas); 1.011 pedidos lidos / 702 vendas gravadas/atualizadas em `crm_vendas`, zero erro nas 3 chamadas (`proximaPagina` 9 → 20 → `null`). **Resolve a 2.3.10/item 6 abaixo** (a ressalva "Omie só tem 19 dias" não vale mais).
- **Função real conferida depois do deploy** (não só a de teste): `sync-vendas-omie` chamada com `{"de":"2026-12-23"}` → `200 {"lidos":1,"vendas":1,"proximaPagina":null,"erros":[]}`, sem `BOOT_ERROR`. O segredo nunca passou por `curl` nem por comando de shell (mesmo mecanismo das Fases 3/4: `net.http_post` dentro do próprio Postgres, lido de `app_secrets`).
- **Não feito**: comparar se o `codigo_pedido` duplicado na página é sempre um objeto idêntico nos dois lados (assumido — é o mesmo pedido, nunca duas versões divergentes do mesmo registro) — suficiente para o dedupe "mantém um", mas não provado byte a byte.

**`crm_propostas_omie.valor_total` não é o valor vendido (issue #1559, achado 27/12/2026, investigado por um agente externo "Claude Duet" e CONFERIDO por esta sessão antes de agir — nunca aceito de cara). Conferido:**
- **O Gelson viu o 5º KPI "Valor Convertido" (seção acima, 27/12/2026) mostrando R$ 0,00 com 2 propostas convertidas no mês** e pediu uma investigação. O achado, verificado por mim ao vivo no Omie (`produtos/pedido ConsultarPedido` dos pedidos 31305/31277) e no banco antes de agir: um pedido com **entrega parcial** gera um `codigo_pedido` novo por parcial, cada um com o mesmo `numero_pedido` — a parcial leva a quantidade embora da proposta de origem, que fica para sempre com os itens em quantidade 0 (`valor_total = 0`, o **saldo ainda não enviado**, nunca o valor vendido). `crm_propostas_omie.valor_total` é literalmente esse saldo; o valor de verdade está espalhado em `crm_vendas`, 1 linha por parcial, somadas por `numero_pedido`. Confirmado no banco: das 18 propostas Omie convertidas hoje, **13 têm `valor_total = 0`** e todas as 13 têm venda real (não cancelada) em `crm_vendas` — não é um caso isolado dos 2 pedidos vistos, é o comportamento normal de qualquer proposta com entrega parcial.
- **2º achado, também confirmado no banco antes de corrigir**: 6 propostas (`27218`/`28543`/`29843`/`29951`/`30463`/`30520`) tinham venda real não cancelada em `crm_vendas` mas `convertida = false` em `crm_propostas_omie` — a venda foi sincronizada em 25/12/2026, **antes** de a Fase 6A ter criado o espelho de propostas (26/12/2026); o PATCH `convertida=true` só roda na MESMA execução do sync que lê a venda, e essas 6 nunca foram relidas depois. **Corrigido com uma reconciliação SQL única** (`update crm_propostas_omie set convertida=true, data_conversao=...`, confirmado antes e depois: 6→0 linhas divergentes) — não é migration (sem mudança de schema), é correção de dado, autorizada pelo pedido explícito do Gelson ("Corrigir tudo nesta rodada").
- **3º achado (issue #1559, "achado 5a"), AINDA SEM FIX EM PRODUÇÃO**: um pedido entregue **de uma vez só** (sem parcial) que pula direto da etapa "00" pra uma etapa posterior **entre duas leituras do sync** nunca é lido como etapa "00" por `sync-vendas-omie` — a venda fica certa em `crm_vendas`, mas a proposta NUNCA ganha linha em `crm_propostas_omie` (não é um caso de `convertida=false`, é ausência total da proposta — a cotação some do funil de Propostas & Conversão, nem aparece como "emitida"). Corrigido no código (`propostasOmieFaltantes()` em `regras.mjs`, chamada em `index.ts` antes do PATCH de conversão: usa o PRÓPRIO pedido já lido nesta página pra criar a proposta que falta, sem chamada nova ao Omie) e **testado** (2 testes novos em `src/vendas-omie-regras.test.js`, 10/10 verdes; bundle revisado com `tsc --noEmit` limpo, mesmo processo de empacotamento de 1 arquivo + `.getTime()` das Fases 3/4/6B.2). **O deploy em produção foi bloqueado pelo classificador de ações do Auto Mode** (`net.http_post` pra invocar a função, tanto numa cópia descartável quanto no slug real `sync-vendas-omie`, foram recusados como "Destructive or Unwanted Actions") — fica pendente a aprovação explícita do Gelson pra esse deploy específico (ver 2.3.10, item novo).
- **KPI "Valor Convertido" corrigido no frontend (sem depender do deploy acima)**: `CrmPropostasStore.carregar` passou a ler `crm_vendas` (tabela pequena, ~5 mil linhas, `select` sem filtro de período — o período já filtra as propostas, isto é só a fonte do valor); `CrmPropostasCalc.valorVendidoPorNumero(vendas)` soma bruto/devolvido por `numero_pedido` (devolução soma à parte, nunca abate sozinha); `valorRealConvertido(proposta, vendasPorNumero)` decide o valor de exibição (Omie convertida com venda casada = o valor real; Hub, ou Omie ainda sem venda casada = `valorTotal` da proposta, nunca inventado maior) — função única usada por `resumoConversao` (agregado e por vendedor no Ranking), pela linha da tabela (`CPLinhaProposta`) **e** pelo "Exportar CSV", pra nunca ter 2 contas divergentes do mesmo valor (Art. 44). **Decisão do Gelson sobre devolução** ("Mostre os dois, sabe como é CEO, né?"): o KPI e a linha da tabela mostram o **bruto** como número principal e, só quando há devolução (`valorConvertidoDevolvido > 0`), um texto secundário com o **líquido** e o valor devolvido — sem devolução, nada muda (fica limpo). **Decisão do Gelson sobre o período de referência** ("o que recomenda?"): mantido o eixo já usado por toda a tela (`data_emissao` da proposta, via `filtrarPropostas`) — a correção troca só a FONTE do valor de uma proposta já filtrada pelo período, não introduz um 2º eixo de data (`crm_vendas.data_venda`) na mesma tela.
- **Testado com o caso real reproduzido em teste unitário** (não hipotético): `src/crm-propostas-calc.test.js` ganhou 6 testes novos (24 no total) reproduzindo literalmente o pedido 31305 (proposta com `valorTotal=0`, 2 parciais somando R$ 13.249,46) — confirma que, sem a correção, `valorConvertido` dá 0 (o bug visto na tela); com ela, R$ 13.249,46, batendo com o valor que o Claude Duet e eu conferimos no Omie/banco. `npm test` 1600/1600, lint limpo, cache-bust ok (`crm-propostas-calc.js` v5→v6, `crm-propostas-store.js` v3→v4, `crm-propostas.jsx` v5→v6).
- **Não feito/não verificado**: clique real no navegador (sem acesso interativo ao Hub nesta sessão); o deploy do fix de `sync-vendas-omie` (achado 5a) em produção, bloqueado pelo Auto Mode — nenhuma nova proposta vai sumir do funil até esse deploy ser aprovado e aplicado, mas o caso (entrega inteira, sem parcial, entre 2 leituras do sync) continua possível até lá.

**Pendências.**
- **Venda contada uma vez e recebido sem dobra (27/12/2026, PR #1565), nas telas Vendas e Metas.** Feito em 27/12/2026 com "Confirmo": colunas novas (migration `20261228130000_crm_vendas_contam_uma_vez.sql`), `sync-vendas-omie` v12 e `sync-recebimentos-omie` v5 publicadas, e releitura do Omie desde 01/01/2025 (vendas) e 01/11/2026 (recebimentos), sem erro; cópia de antes no schema `backup_crm_20261227`, sem acesso do navegador. **Achado na conferência:** quando o pedido de pagamento cita o número do próprio pedido de entrega, a v12 deixa os dois fora da conta (3 vendas de 2025; nenhuma de 2026). Corrigido no código, com teste. **Concluído em 27/12/2026, cada passo com o seu "Confirmo":** migration `20261228150000_crm_vendas_permuta.sql` aplicada; `sync-vendas-omie` v13 publicada; Omie relido desde 01/01/2025 (segunda cópia de antes no schema `backup_crm_20261227b`); migration `20261228140000_crm_metas_revisoes_uma_vez.sql` aplicada; PR #1565 mesclado.
- **Achado, sem correção:** o funil de Propostas & Conversão ainda trata a etapa 10 e os pedidos de entrega como venda.
- **Achado, sem correção:** a releitura desde 2025 trouxe também as propostas antigas do Omie que nunca foram fechadas; as abertas passaram de 390 para 6.106, com valores claramente digitados errado. Isso inflava "propostas abertas" e a cobertura. **Corrigido no código em 28/12/2026:** as duas telas contam só as propostas emitidas nos últimos 90 dias (prazo trocável na tela, `?propostas=`), e dizem quantas ficaram de fora (2.7.8). Valor digitado errado continua sendo corrigido no Omie.
- Proposta aprovada depois, sem data de liberação escrita, conta no dia da inclusão, não no da aprovação.
- Continuação da leitura agendada quando passa do tempo (revisão do PR 1526): **publicada em 24/12/2026** com "Confirmo"; chamada testada (leitura coube numa só, a continuação não foi exercitada).
- Regra do envio parcial no ar e conferida no banco (24/12/2026): nenhum número com duas datas; 30039 inteiro em 25/09.
- **Metas de 2027 (cadastradas em 27/12/2026, com a aprovação do Gelson).** Conferido 27/12/2026 (banco): empresa e vendedores, mês a mês, com motivo nas revisões; a soma dos vendedores fecha com a meta da empresa em cada mês. A parte de um vendedor foi definida pelo Gelson; os outros dividem o restante pela regra da 2.7.8. Metas por família não foram cadastradas.
- **Desafio (meta esticada), código pronto em 28/12/2026, sem publicar:** falta, nesta ordem e cada um com "Confirmo", aplicar `20261228160000_crm_metas_desafio.sql`, gravar os valores do desafio de 2027 (a tela de hoje ignora essas linhas) e o merge. A migration foi testada num Postgres local, inclusive a RLS do vendedor. Regras em 2.7.8.
- **Permuta em proposta enviada em partes:** até a função `sync-vendas-omie` ser republicada (falta "Confirmo"), o valor gravado em `permuta_valor` de cada parte vem limitado ao valor da parte. A tela já soma a permuta por proposta, com o teto no total da proposta; nenhum pedido de hoje é afetado (**Conferido 27/12/2026, banco**).
- Carga histórica de recebimentos de 2025 (piso aceito, carga não disparada); avaliação do Codex sobre o tutorial (sem ferramenta disponível nesta sessão); persistência de `?de=&ate=` em F5/Voltar-Avançar ainda não testada com clique real.

---

## 2.7 Metas (no ar desde 27/12/2026, PRs #1564 e #1565)

> **Status (27/12/2026):** especificação pedida pelo Gelson no comentário "Claude Duet: tela de Metas (CRM) e forecast em Vendas" da discussão #1563. Passos: (1) esta especificação; (2) protótipo navegável com números fictícios e rotulados como fictícios; (3) **layout aprovado pelo Gelson em 27/12/2026**; (4) implementação, **mesclada em 27/12/2026** (PRs #1564 e #1565). **O banco novo (2.7.7) foi aplicado em 27/12/2026, com o "Confirmo" do Gelson** (migration `20261228120000_crm_metas_painel.sql`, registrada como `crm_metas_painel`). Se um dia faltar, a tela continua abrindo e avisa "Ainda não ligado" nessas partes. A numeração **não** foi reorganizada depois do merge (pendência 2.7.10, item 8).
>
> **Selos:** o que descreve o código está **Conferido 27/12/2026 (código da branch, testes de unidade e a tela montada fora do navegador com dados fictícios em memória)**; o comportamento em navegador real está **Não verificado** por clique com usuário logado (o e2e do CI usa banco simulado). Repositório público: nenhum valor, meta, nome de vendedor ou cliente nesta seção (Art. 28 e pedido do Gelson).

### 2.7.1 O que é
Uma tela **só de metas**, para a gestão: define, distribui, acompanha e explica as metas do ano (empresa → família → vendedor), com indicadores de resultado além de vendas. A tela de Vendas (2.6) fica **só com vendas** e ganha o bloco de **forecast por vendedor** (2.7.12).

**Fora do escopo (desta entrega):** gravar qualquer coisa no Omie (só leitura, Art. 30); calcular margem, devoluções, inadimplência, lucro líquido ou despesas fixas a partir do Omie ou das contas a pagar/receber (na 1ª versão esses números são **lançados à mão**, com fonte e data — 2.7.7); funil com probabilidade (não há probabilidade cadastrada); feriados nos dias úteis (mesma limitação da 2.6); comissões (módulo 5); modo TV/apresentação automática; metas por área (Engenharia, Obras, Importação, Financeiro); qualquer biblioteca nova de gráfico ou UI (Tremor, Shadcn etc.).

### 2.7.2 Rota e arquivos
- **Rota:** `/crm/crm-automacao` (id `crm-automacao`, **mantido** — não quebra link nem favorito). Rótulo no menu e na busca (Ctrl K): **"Metas"**. Ícone a definir na implementação. **Conferido 27/12/2026 (código):** hoje o id é declarado em `src/shell.jsx` (menu e `PAGE_META`), `src/router.js` (lista de rotas) e `src/app.jsx` (`case "crm-automacao"` → `CRMAutomacaoPage`).
- **Abas pela URL** (padrão `useRouteTab`, como a 2.3): `/crm/crm-automacao/executivo` (padrão), `/vendedores`, `/cadastro`; ano e mês em `?ano=&mes=`; o detalhe de um vendedor em `?vendedor=` (Art. 22: estado que se recarrega ou compartilha mora na URL).
- **Arquivos (Art. 20 e 21; Conferido 27/12/2026, branch):** `src/crm-metas-painel.jsx` (`window.CRMMetasPainelPage`, a tela) · `src/crm-metas-painel-calc.js` (`window.CrmMetasPainelCalc`, regras puras: faixas, situação, ritmo, projeção, cobertura, rampa, aviso de soma, agregação, concentração, clientes novos, leitura de valor digitado) + `src/crm-metas-painel-calc.test.js` · `src/crm-metas-painel-store.js` (`window.CrmMetasPainelStore`, leitura e gravação; as tabelas novas são opcionais e voltam vazias se a migration não estiver aplicada) · `styles/crm-metas-painel.css` · migration `supabase/migrations/20261228120000_crm_metas_painel.sql` (**aplicada em 27/12/2026**). Reaproveita `crm-metas-calc.js` (família, dias úteis, validação de venda), `crm-propostas-calc.js` (propostas abertas) e `crm-metas-graficos.jsx` (balão e foto), sem copiar regra (Art. 44). Menu, título e busca: `src/shell.jsx` (`crmModo === 'gestao'`), `src/app.jsx` (`case "crm-automacao"` → `CRMMetasPainelPage`), `src/colaboradores-admin-store.js` (rótulo "Vendas").
- **Automação:** a lista "Leads convertidos" e o botão "Vincular agora" (`CRMAutomacaoPage`, `src/crm.jsx`) vão, **sem mudança de comportamento**, para uma aba nova **"Lead → Cliente"** de `/crm/crm-conversao` (2.3). A função não é apagada.

### 2.7.3 Perfil e acesso
- **Só gestão:** `crm_acesso() = 'gestao'` (lista `crm_gestores`). **Conferido 27/12/2026 (migration `20261225120000_crm_metas_acesso.sql`):** `crm_acesso()` devolve `'gestao'`, `'vendedor'` ou nada.
- A trava vale em **três lugares**: (1) **menu** — o item "Metas" só aparece para a gestão, pelo mesmo caminho do `podeCrmMetas` em `shell.jsx` (ignora a alocação de módulo); (2) **busca Ctrl K** — mesmo filtro do menu; (3) **banco (RLS)** — as tabelas novas (2.7.7) só abrem para `crm_metas_pode()`. Trava na tela é organização, não segurança (Art. 25): a garantia é a RLS.
- **Vendedor** que abrir o link direto vê o aviso "A tela Metas é restrita à gestão" e nada mais. A própria meta ele continua vendo em Vendas (2.6), como hoje.
- **Achado a registrar (não corrigir aqui):** hoje `crm_metas` tem política de leitura para o vendedor (`tipo = 'vendedor'` e a chave dele) — isso continua, porque a tela Vendas usa. A tela Metas não muda essa política.
- **Acesso ≠ ver R$ (28/12/2026, PR #1576).** Estar em `crm_gestores` abre a tela; estar em `VpValores.PODEM` (2.1.4) é que decide se o R$ aparece de verdade ou borrado. Hoje Jéssica e Victória são gestão (abrem a tela inteira, inclusive o Cadastro de metas) mas não estão no `PODEM` — veem tudo borrado. Ver 2.7.8 para o que isso muda no Cadastro (grade de metas e indicadores viram placeholder, não input, para quem não vê R$).

### 2.7.4 O que a tela mostra
**Barra superior (fixa nas três abas):** seletor de **ano** e **mês**; alternância **Executivo | Vendedores | Cadastro**; carimbo "dados de vendas lidos em DD/MM HH:MM" (de `crm_sync`).

**Executivo**
1. **Linha de cartões principais** — Vendas · Margem bruta de peças · Devoluções reais · Inadimplência de terceiros. Cada cartão traz: **alvo**, **realizado**, **% atingido**, **situação** numa escala de cinco cores, do ruim ao excelente, **sempre com o texto junto** (Crítico, Abaixo, Atenção, Atingida ou No ritmo, Excelente ou Acima do ritmo — 2.7.8); a faixa colorida no topo do cartão e a barra mudam de cor com o resultado, **fonte** ("Omie · crm_vendas" ou "Lançamento manual") e **data do dado**. Indicador em que **menor é melhor** (devoluções, inadimplência) inverte a régua (2.7.8).
2. **Gráfico largo:** meta × realizado mês a mês do ano escolhido (barras), linha do **acumulado** contra a meta acumulada e **projeção até dezembro** (tracejada, a partir do ritmo do ano — 2.7.8). A barra de cada mês tem a cor da faixa do mês; ao passar o mouse, os outros meses esmaecem e aparece um balão com meta, realizado, % e situação.
3. **Ritmo do mês (alvo diário):** alvo por dia útil (meta do mês ÷ dias úteis), quanto deveria ter até hoje, quanto tem (com o desvio), quanto precisa vender por dia nos dias que faltam e a **cobertura do que falta** (2.7.8). Gráfico de uma barra por dia útil, colorida contra o alvo diário, com a linha do alvo; dias que não chegaram aparecem tracejados. Mês futuro: só o alvo diário.
4. **Dois painéis lado a lado:** **meta por família** (barra realizado × meta por família) e **concentração das vendas** (participação do 1º vendedor, dos 3 primeiros e dos demais no total do período).
5. **Faixa de acompanhamento, menor:** margem de contribuição, lucro líquido, despesas fixas, refaturamentos e clientes novos — só realizado × alvo (quando houver alvo), fonte e data; sem destaque de cor quando não há alvo.

**Vendedores:** árvore **empresa → família → vendedor** (expandir/recolher). Tabela com meta, realizado, % atingido, **contribuição** (realizado do vendedor ÷ meta da empresa), projeção e **rampa** (mês de casa e % da meta cheia que vale no mês). Clicar num vendedor abre o detalhe: por mês (meta × realizado) e por cliente (realizado no período).

**Cadastro:** meta anual da empresa distribuída por **mês**, **família** e **vendedor**. Mostra a **soma dos vendedores contra a meta da família** e avisa a diferença (sugestão do Gelson: 5% a 10% acima — fora da faixa, aviso amarelo; abaixo da meta da família, aviso vermelho; **aviso, não bloqueio**). Rampa sugerida para vendedor novo: **30%, 50%, 75% e 100%** por trimestre de casa, editável. Lista das **revisões** (quem, quando, antes, depois, motivo). Mês **fechado** aparece travado (cadeado + texto "Mês fechado").

**Clique até a origem (drill-down):** todo número da tela abre uma gaveta com **a lista que o compõe** (as vendas, os lançamentos manuais) e **a fórmula** em texto ("Realizado ÷ Alvo = …"). Número sem dado mostra **"não apurado"**, nunca zero.

### 2.7.5 Botões e controles
Ano/mês · Executivo/Vendedores/Cadastro · expandir/recolher a árvore · clicar no vendedor (detalhe) · clicar em qualquer número (gaveta da origem) · **Cadastro:** editar valores, "Distribuir pelo histórico" (proposta de distribuição mensal pelo peso do mês no ano anterior — **o usuário confere e salva**, nada grava sozinho), editar a rampa, **Salvar** (pede o motivo), **Fechar mês** (a definir — ver 2.7.10, pergunta 3), lançar indicador manual (valor, fonte, data do dado).

### 2.7.6 Comportamento
- Lê tudo de uma vez por ano escolhido; filtros e troca de aba recalculam em memória (padrão da 2.3 e da 2.6).
- **Salvar no Cadastro** grava a meta e, na mesma operação, uma linha de revisão por valor alterado (quem, quando, antes, depois, motivo). Motivo é obrigatório. Mês fechado recusa a gravação **no banco**, não só na tela.
- Falha de leitura ou gravação vira cartão de erro com "Tentar de novo" ou aviso explícito (Art. 9).
- **Ponto de troca isolado:** a regra "o que conta como venda" fica numa função única do calc (`valida`, em `crm-metas-calc.js`; `crm-metas-painel-calc.js` usa a mesma: fora das etapas 00 e 10, não cancelado, não devolvido por inteiro, não pendente e sem `fora_motivo`, ou seja, o pedido que só entrega ou repete uma venda não soma). **Empresas do grupo (28/12/2026):** a venda a empresa do grupo (`doGrupo`, pelo nome do cliente; hoje só a Escamax, ver `05_financeiro_precos.md`) continua sendo venda, aparece no total vendido e na lista com o selo "Empresa do grupo · fora da meta", mas **não conta para a meta** (`contaNaMeta`, em `crm-metas-calc.js`), nem na cobertura. Vale nas duas telas. **Continua pendente** medir pelo **faturamento**: a nota não traz o vendedor, então a conta segue pela data de liberação do pedido (2.7.10, item 7).

### 2.7.7 Dados — o que lê e o que grava
- **Lê (já existe):** `crm_vendas`, `crm_venda_itens`, `crm_produtos` (família), `crm_vendedores`, `crm_clientes`, `crm_metas`, `crm_sync`, `colaboradores_vpsistema` (foto). **Conferido 27/12/2026 (migration `20261224120000`):** `crm_metas` tem chave `(ano, mes, tipo, chave)`, `tipo` em `total | vendedor | familia` (e `desafio`, com a migration `20261228160000`), `valor`, `atualizado_por`, `atualizado_em` — **sem** histórico de revisões, **sem** motivo e **sem** trava de mês fechado.
- **Grava (migration `20261228120000_crm_metas_painel.sql`, aplicada em 27/12/2026 com o "Confirmo" do Gelson). Conferido 27/12/2026 (banco):** as 4 tabelas com RLS ligada, políticas só para `authenticated` e sem acesso da chave pública; teste numa transação desfeita: motivo curto recusado, revisão gravada com o motivo, mês fechado recusa pela função e por gravação direta, indicador sem fonte recusado, usuário fora da gestão não lê revisões nem grava. **Como ficou:** revisões, fechamento, indicadores e rampa em tabelas próprias; gatilho `crm_metas_guarda` recusa gravação em mês fechado e escreve a revisão (motivo vem da função `crm_metas_salvar`); gatilho `crm_indicadores_guarda` recusa mudar o alvo em mês fechado e registra a revisão do indicador; `crm_indicador_salvar` exige fonte e data quando há realizado. As funções são `SECURITY INVOKER`: a RLS de `crm_metas_pode()` continua valendo. O texto da proposta original segue abaixo:
  - `crm_metas` — continua a fonte das metas de vendas (total, família, vendedor).
  - `crm_metas_revisoes` (nova, imutável — Art. 27): `ano, mes, tipo, chave, antes, depois, motivo, por, em`. Gravada por gatilho em `crm_metas`, para não depender da tela.
  - `crm_metas_fechamento` (nova): `ano, mes, fechado_em, fechado_por`. Gatilho em `crm_metas` recusa insert/update de mês fechado.
  - `crm_indicadores_mensais` (nova): `ano, mes, indicador, alvo, realizado, fonte, data_dado, por, em` — para margem bruta de peças, devoluções reais, inadimplência de terceiros, margem de contribuição, lucro líquido, despesas fixas, refaturamentos. Revisões na mesma tabela de revisões ou numa irmã (decidir no Plan).
  - `crm_metas_rampa` (nova) ou colunas novas: data de início do vendedor e os percentuais por trimestre (padrão 30/50/75/100).
  - Todas nascem com **RLS fechada**: leitura e escrita só `crm_metas_pode()` (Art. 26).
- **Contas a pagar e a receber:** antes de usar como fonte de qualquer indicador, conferir a situação da sincronização e informar o Gelson **em privado** (pedido do Gelson). Na 1ª versão não são fonte.
- **Nunca** número de exemplo em produção: o protótipo é um arquivo à parte, fora do hub.

### 2.7.8 Regras e armadilhas
- **% atingido** = realizado ÷ alvo. Para "menor é melhor" (devoluções, inadimplência): atingido quando realizado ≤ alvo; a régua de cor se inverte.
- **Situação (proposta, a confirmar — 2.7.10, pergunta 5):** cinco faixas sobre o realizado ÷ esperado: **Crítico** abaixo de 70%; **Abaixo** de 70% a 90%; **Atenção** de 90% a 100%; **Atingida** de 100% a 110% (no mês em andamento, "No ritmo"); **Excelente** a partir de 110% (no mês em andamento, "Acima do ritmo"). Cor sempre acompanhada do texto. "Esperado até a data" = alvo do período × dias úteis passados ÷ dias úteis do período (mesmo ritmo da 2.6); vale só para o que se acumula no mês (vendas). Indicador em porcentagem (margem) compara direto com o alvo. "Menor é melhor" usa alvo ÷ realizado na mesma escala.
- **Alvo diário** = meta do mês ÷ dias úteis do mês. "Para bater a meta" = (meta − realizado) ÷ dias úteis que faltam.
- **Cobertura do que falta** = valor das propostas abertas ÷ (meta − realizado). **Não é probabilidade e não entra na projeção**: diz quanto há em proposta para cada real que falta. Faixas propostas: abaixo de 1x "Não cobre"; 1x a 1,5x "Apertada"; 1,5x a 2x "Justa"; 2x a 3x "Boa"; 3x ou mais "Folgada". Com a meta batida, "meta batida". **Só entram propostas emitidas no prazo escolhido** (`JANELAS`: 30, 90, 180 dias, 1 ano ou qualquer data; padrão 90 dias, guardado em `?propostas=`), sem as empresas do grupo; a tela diz quantas ficaram fora e o valor (`propostasNaJanela`). A proposta marcada como perdida em Propostas & Conversão também sai (corrigido em 28/12/2026: `statusFunilOmie` não era pública e o filtro nunca rodava).
- **Dividir a meta entre os vendedores (Cadastro, 28/12/2026):** peso = vendido no ano anterior, sem as empresas do grupo ÷ soma dos que entram (`basesVendedores`, `dividirMeta`). Quem fez a primeira venda depois de janeiro entra com o **ritmo levado ao ano inteiro**; quem não vende há mais de 60 dias sai (a gestão pode marcar de volta) e a parte dele se reparte na mesma proporção. O mês segue o peso de cada mês nos dois anos anteriores (`pesosMes`); os centavos que sobram ficam com o maior, para a soma fechar em cada mês. **Só preenche a grade**: nada grava sem clicar em Gravar e informar o motivo.
  Com o ano da meta em andamento, "sem vender há mais de 60 dias" olha as vendas **até hoje**, e não só as do ano-base (28/12/2026). **Se o ano já tem meta por vendedor**, a divisão começa em "mantendo a parte de cada um já cadastrada" (`basesCadastradas`): refazer a grade não desfaz o que a gestão combinou. Ao trocar para "pelo que cada um vendeu", a tela avisa quem muda de parte e de quanto para quanto (`mudancasDeParte`).
- **Desafio** (`crm_metas`, tipo `desafio`; chave vazia = empresa, código = vendedor): a **meta oficial é uma só**. O desafio aparece ao lado dela, menor, em cinza e sempre com a palavra "desafio" (`desafioDe`), no quadro preto, no cartão Meta atingida, na coluna Meta própria, no cartão Vendas e na aba Vendedores da tela Metas, e tem linhas próprias no Cadastro. **Não entra** em % da meta, contribuição, ritmo, falta por dia útil nem cobertura. Sem meta, ou com valor igual ou menor que ela, não aparece. Família e estado não têm desafio. O vendedor vê só o próprio (RLS).
- **Mês sem meta, coluna Meta própria:** mostra em cinza a primeira meta futura do vendedor, com "a partir de MM/AAAA". % da meta, contribuição e cobertura continuam em traço: comparar o mês com a meta de outro mês enganaria.
- **Soma dos vendedores igual à meta da empresa** é "Fecha com a meta" (verde); entre 0% e 5% acima segue amarelo.
- **Movimento:** cartões sobem levemente ao passar o mouse, barras crescem ao abrir e mudam de cor com transição ao trocar o mês, a linha do acumulado se desenha, o selo "Excelente" pulsa de leve. Tudo desligado quando o sistema pede menos movimento (`prefers-reduced-motion`). Só CSS e o que o hub já tem; nenhuma biblioteca nova.
- **Projeção até dezembro:** realizado do ano ÷ dias úteis passados no ano × dias úteis do ano. É **ritmo, não funil** — a tela escreve isso.
- **Contribuição** = realizado do vendedor ÷ meta da empresa no período; **participação** = realizado do vendedor ÷ total vendido.
- **Rampa:** meta do mês do vendedor novo = meta cheia × percentual do trimestre de casa. Sem data de início cadastrada, a rampa não se aplica e a tela diz "sem data de início" (não inventa a primeira venda como início sem decisão do Gelson — 2.7.10, pergunta 4).
- **Soma dos vendedores × meta da família:** só aviso. A sugestão do Gelson é ficar de 5% a 10% acima.
- **Vendas sem vendedor** (existem no Omie — 2.6 "Histórico desde 2025") aparecem numa linha própria "Sem vendedor", nunca somem.
- **Mês fechado** não muda nem pela tela nem por gravação direta (gatilho).
- Margem, devoluções, inadimplência, lucro e despesas **não são apurados pelo hub hoje de forma confiável**: lançamento manual, com fonte e data; sem lançamento, "não apurado".
- **Valores em R$ borrados para quem é gestão mas não vê R$ (28/12/2026, PR #1576; mesma regra de 2.1.4/2.6).** Cartões principais, gráfico anual, famílias, concentração, faixa de acompanhamento, árvore de vendedores, detalhe por mês/cliente e a frase da gaveta ("Realizado ÷ Alvo = …") saem com `window.VpValores.fmt()`/`Oculto`. **Achado e corrigido nesta entrega:** só borrar na exibição não bastava — a aba **Cadastro** pré-preenchia a grade de metas (156 células) com o valor já lançado dentro de um `<input>` editável, e `MPIndicadorForm` fazia o mesmo nos campos Alvo/Realizado dos indicadores em R$ (lucro líquido, despesas fixas, refaturamentos — os de `%`/`n` continuam editáveis normalmente). Quem não vê R$ via o número de verdade ao abrir a tela de edição, mesmo com o resto da tela borrado. Corrigido com o mesmo padrão já usado no Lead (`comercial.jsx`): sem `VpValores.eu()`, a célula/o campo vira só `<Oculto/>`, não um input — e também não dá para digitar um valor novo ali. Mesmo tratamento em "Distribuir pelo histórico" (`MPDividir`, campo "Meta cadastrada"). **Selo:** Conferido 28/12/2026 — Playwright com dado fictício: as 156 células trocam de 156 inputs (usuário do `PODEM`) para 156 placeholders borrados (usuário fora dele), sem estado misto; sem clique real em produção.

### 2.7.9 Testes (cenários de aceitação)
**Ligação aos testes (27/12/2026):** A4 e A6 (e as regras da 2.7.8) em `src/crm-metas-painel-calc.test.js` (22 testes em 31/12/2026); A1, A2 (parte da tela e do menu) e A12 em `e2e/crm.spec.js` ("Metas: vendedor vê o aviso…" e "Metas: gestão abre Executivo, Vendedores e Cadastro; Vendas mostra a contribuição"); A11 no e2e antigo da Automação, agora em `/crm/crm-conversao/lead-cliente`. A2 (RLS), A7 e A8 conferidos no banco em 27/12/2026, numa transação desfeita (nada ficou gravado). A10 (celular) não testado em navegador.

- **A1** Dado um usuário da gestão, quando abre `/crm/crm-automacao`, então vê a tela Metas na aba Executivo, e o menu e a busca mostram "Metas".
- **A2** Dado um vendedor (ou alguém sem acesso), quando abre o link direto, então vê o aviso de acesso restrito, o item não aparece no menu nem na busca, e uma leitura direta das tabelas novas pela chave pública não devolve linhas (RLS).
- **A3** Dado um indicador sem lançamento no mês, quando a tela abre, então o cartão mostra "não apurado", sem zero e sem cor de situação.
- **A4** Dado um realizado e um alvo, quando a tela calcula, então % atingido, situação e projeção batem com as fórmulas da 2.7.8 (teste de unidade no calc).
- **A5** Dada a soma das metas dos vendedores de uma família 3% acima da meta da família, quando abre o Cadastro, então aparece o aviso amarelo com a diferença em valor e em %.
- **A6** Dado um vendedor com 2 meses de casa e rampa padrão, quando a tela calcula a meta do mês, então usa 30% da meta cheia.
- **A7** Dado um mês fechado, quando alguém tenta salvar meta desse mês (pela tela ou direto no banco), então a gravação é recusada com mensagem clara.
- **A8** Dada uma alteração de meta com motivo, quando salva, então a revisão registra quem, quando, antes, depois e motivo; sem motivo, não salva.
- **A9** Dado qualquer número da tela, quando clica, então abre a lista que o compõe e a fórmula.
- **A10** Dado o leiaute em celular (largura de 375 px), quando abre cada aba, então nada fica cortado e a cor de situação sempre tem texto junto.
- **A11** Dado `/crm/crm-conversao/lead-cliente`, quando abre, então a lista de leads convertidos e o "Vincular agora" funcionam como na antiga Automação (e2e existente migrado).
- **A12** Dado o forecast em Vendas (2.7.12) com um vendedor logado, então ele vê só a própria linha, sem ranking e sem a meta da empresa.
- Smoke test: a rota continua no laço de `e2e/smoke.spec.js` (Art. 33).

### 2.7.10 Pendências e decisões (Clarify — perguntas ao Gelson)
**Escolhas adotadas na implementação enquanto não há resposta (27/12/2026; todas trocáveis sem perder dado):** 1 → (a) só total por vendedor; 2 → lançamento manual; 3 → (a) botão "Fechar mês"; 4 → (a) digitar a data de início na aba Cadastro; 5 → as faixas propostas; 6 → clientes novos calculados a partir de jan/2026 (antes disso, "não apurado"); 7 → continua pendente.
**Pendências novas da implementação:** 8. Renumerar o documento quando o PR entrar (Art. 43). 9. A rampa só aparece na tela Metas: a meta usada em Vendas continua a cheia (decidir se Vendas também aplica a rampa). 10. Propostas feitas só no hub (`propostas`) não entram na cobertura, porque não têm o código de vendedor do Omie. 11. ~~Aplicar a migration e conferir A2, A7 e A8~~ (feito em 27/12/2026). 12. **Gatilhos das revisões (achado de 27/12/2026, corrigido só no código):** gravar uma meta que já existe registra duas revisões, a primeira com "antes" vazio, e o realizado de um indicador com alvo é recusado depois de fechar o mês. A correção é a migration `20261228140000_crm_metas_revisoes_uma_vez.sql`, **aplicada em 27/12/2026** com "Confirmo". 13. ~~Propostas abertas incompletas~~ (releitura feita em 27/12/2026; o excesso de propostas antigas foi resolvido com o prazo de 90 dias, 2.7.8).

1. **Meta do vendedor por família?** A árvore empresa → família → vendedor pede meta de cada vendedor **dentro** de cada família; hoje `crm_metas` guarda só o total do vendedor. (a) só total por vendedor (a árvore mostra o realizado por família, sem meta); (b) meta por vendedor × família (nova chave em `crm_metas`).
2. **Margem bruta de peças:** lançamento manual mensal na 1ª versão, ou já tentar calcular pelo custo dos itens? (O comentário pede manual; confirmar.)
3. **Quem fecha o mês?** (a) botão "Fechar mês" da gestão; (b) automático no dia N do mês seguinte; (c) os dois.
4. **Data de início do vendedor (rampa):** o Omie não traz. (a) digitar na tela Cadastro; (b) usar a 1ª venda como aproximação (erra para quem entrou e demorou a vender, e para quem veio antes de 2025, início do histórico do hub).
5. **Faixas de cor:** cinco faixas (abaixo de 70%, 70–90%, 90–100%, 100–110%, 110% ou mais) e as faixas da cobertura (1x, 1,5x, 2x, 3x) — servem? (Gelson pediu cores do ruim ao excelente em 27/12/2026; os cortes são proposta.)
6. **"Clientes novos":** dá para calcular pelo hub (cliente cuja 1ª venda desde 01/01/2025 cai no mês), mas 2025 sai inflado por falta de histórico anterior. Calcular a partir de 2026 e lançar 2025 à mão?
7. **Venda medida por faturamento e sem as empresas do grupo:** as empresas do grupo saíram da meta no código em 28/12/2026, seguindo a frase do Gelson "vendas faturadas, sem o grupo" (2.7.6). O faturamento continua pendente: a nota não traz o vendedor, e o pedido liberado em um mês pode ser faturado em outro.
8. **Mês sem meta:** quando o mês escolhido não tem meta e existe uma mais adiante, Vendas escreve "a meta começa em MM/AAAA" com o valor, em vez de só "sem meta".

### 2.7.11 Histórico
- **27/12/2026:** especificação escrita (passo 1 do comentário da discussão #1563). Próximo passo: protótipo navegável com números fictícios para aprovação do layout.
- **27/12/2026:** a pedido do Gelson, depois de ver as referências da discussão (Salesforce Revenue Insights e Klipfolio), entraram no protótipo e nesta especificação: escala de cinco cores, ritmo do mês com alvo diário, cobertura do que falta e movimento ao passar o mouse.
- **27/12/2026:** layout aprovado pelo Gelson; implementação na branch `claude/metas-tela-spec` (tela Metas, aba Lead → Cliente, bloco de contribuição em Vendas).
- **27/12/2026:** o Gelson decidiu manter o endereço `/crm/crm-automacao`; banco novo aplicado com o "Confirmo" dele.
- **27/12/2026 (PR #1565):** a tela passou a usar a regra única de venda válida; "Distribuir pelo histórico" desconta os meses já fechados (antes a soma do ano passava da meta pedida); o Cadastro e a rampa ganharam o botão que mostra os vendedores sem venda nem meta, para o vendedor novo receber a primeira meta.
- **28/12/2026 (desafio e revisão do PR #1568):** o Gelson pediu o desafio nas telas e apontou a coluna Meta própria vazia em mês sem meta. Entraram o tipo `desafio`, a próxima meta em cinza, a divisão que mantém o combinado e os dois acertos da revisão automática: vendedor que voltou a vender no ano da meta e proposta a empresa do grupo na cobertura de quem nunca vendeu para ela (a RLS de `crm_clientes` passa a deixar o vendedor ler também o cliente das próprias propostas).
- **28/12/2026 (conferência do comentário 20807533 da discussão #1563, item a item, contra o `main`):** rota, abas, acesso (menu, busca e RLS), cartões, gráfico anual, famílias, concentração, faixa de acompanhamento, árvore, rampa, revisões, mês fechado, origem dos números e bloco de contribuição já estavam feitos. Faltavam as metas (nenhuma cadastrada), a exclusão das empresas do grupo e um limite para as propostas antigas. Entraram: grupo fora da meta, prazo das propostas, "Dividir a meta entre os vendedores", meta e vendedores no quadro preto de Vendas no lugar do produto mais vendido, aviso de quando a meta começa, unidade de Devoluções em % (estava em R$).
- **28/12/2026 (PR #1576, pedido do Gelson "Ver vendas/metas com valores borrados"):** a Jéssica entrou em `crm_gestores` (acesso à tela de Vendas e à de Metas, antes negado pela RLS) e, no mesmo pedido, o Gelson decidiu que ela — e a Victória, já gestão — **não devem ver os valores em R$**, só a Regiane. Isso exigiu borrão próprio nas duas telas (nenhuma das duas tinha; só Clientes/Leads tinham, do mesmo dia). Ver 2.6 ("Valores borrados para quem é gestão mas não vê R$") e 2.7.8 (mesma regra, mais o achado da grade de metas editável). `VpValores.PODEM` passou a ter três pessoas (lista em `src/valores-restritos.js`).

### 2.7.12 Forecast em Vendas (`/crm/crm-metas`) — mudança na tela 2.6
- A tela 2.6 passa a se chamar **"Vendas"** no menu e na busca (id `crm-metas` e rota mantidos). O botão **"Metas"** (modal de cadastro, `CMMetas`) sai de lá e vai para a aba Cadastro da tela Metas; o **"% da meta"** continua em Vendas.
- **Bloco novo "Contribuição para a meta"**, por vendedor, no período escolhido: vendido · meta própria · % da meta própria · **contribuição** (vendido ÷ meta da empresa) e participação no total vendido · **projeção** (vendido ÷ dias úteis passados × dias úteis do período — a tela diz "ritmo, não funil") · quanto falta por dia útil · **cobertura** (propostas abertas do vendedor ÷ o que falta da meta própria). No topo do bloco, a cobertura da empresa.
- **Barra empilhada:** a parte de cada vendedor até a meta da empresa, e o que falta.
- **Propostas abertas** aparecem à parte (contagem e valor do funil, da 2.3), **sem somar** no forecast — não há probabilidade cadastrada.
- **Vendedor logado** vê só a própria linha, sem ranking e sem a meta da empresa — a RLS já faz isso hoje (Conferido 27/12/2026, migration `20261225120000`).
- **Quadro preto (28/12/2026):** no lugar do produto que mais vendeu entrou `CMHeroiMeta`: meta do período com a barra e o que falta, e os quatro vendedores que mais venderam, cada um com o % da própria meta (ou a parte no total, quando não há meta). O vendedor logado vê só a própria meta. O produto que mais vendeu continua no "Ranking de produtos".
- Sem meta lançada para o período: "sem meta" no lugar de %, contribuição e falta por dia.
- **Implementado (27/12/2026, branch):** `src/crm-metas-forecast.jsx` (`window.CMForecast`), chamado por `src/crm-metas.jsx`. No "Mês atual" as vendas contam até hoje, mas a projeção e a falta por dia útil usam o mês inteiro (`fimMeta`). A gestão vê a meta da empresa, a cobertura da empresa e a barra empilhada; o vendedor vê só as próprias linhas.

---

## Parte comum do CRM

> O que as telas do CRM compartilham e que não pertence a uma só. **Não tem número de tela**: usa o prefixo PC-. O que for genérico do sistema (menu "?", cache, mapa de rotas, alertas) fica descrito em `01_geral.md`, e aqui só se aponta.

### PC-1 Mapa de ligações
| Quem | O que entrega | Para quem |
|---|---|---|
| Site `verticalparts.com.br` (Elementor) | lead (PC-2) | **2.1** |
| Formulário público do Quadro de Comando | lead **ou** cliente do Omie + pedido de Quadro (PC-2) | **2.1** / Cadastros › Clientes / Quadro de Comando |
| Vendedor (Novo Lead) | lead + cliente (CNPJ/CPF) | **2.1**, Cadastros › Clientes |
| **2.1** | `formularios_elevador.lead_id` e pré-preenchimento | Formulário de Elevador (módulo 4) |
| **2.1** | `dossier_obra.lead_id` | Dossiê da Obra (módulo 9) |
| Proposta assinada | `leads.status = Convertido` (PC-3) | **2.1**, Cadastros › Clientes |
| `omie-buscar-cliente` | data/código do cliente no Omie | **2.1** (coluna), Cadastros › Clientes |
| `leads` | KPIs e funil | Dashboard (1.1) |
| Formulário, cotação a fornecedor, Precificação, Proposta e Contrato de Venda | datas, status e valores | **2.1** (trilha; só leitura) |
| **2.1** "Registrar envio" | `propostas` (enviada) | Proposta (módulo 4) |
| `crm_vendas` | histórico de compras | Cadastros › Clientes (painel, módulo 3) |
| `sync-analise-omie` | tabelas `analise_*` | **2.5** |
| `crm_vendas`, `crm_metas` | realizado e meta | **2.6**, **2.7** |
| `leads` e o trigger de cadastro | evento "Lead cadastrado" | trilha de eventos (1.4) e avisos por WhatsApp |
| Proposta de Elevador (`propostas`, módulo 4) | emissão, valor, status | **2.3** painel "Propostas & SLA" (só leitura — nunca escreve em `propostas`) |
| Pedido do Omie em etapa `00` (`sync-vendas-omie`) | `crm_propostas_omie` | **2.3** painel "Propostas & SLA" |
| **2.3** | `crm_propostas_tratativas`/`crm_propostas_historico` | só o próprio painel lê de volta (histórico da gaveta) |

### PC-2 Captura de leads
Duas Edge Functions criam lead sem ninguém digitar. **Selo:** Conferido 31/10/2026 (código); versões em produção: **Não verificado** (listei as funções só no repositório).
- **`capturar-lead-verticalparts`** (formulário de contato do site): `verify_jwt` **fica `false` de propósito** (o POST vem do servidor do WordPress, sem chave; ligar quebra o formulário do site). Limite de taxa de 30 por IP e 60 global (falha ao consultar o limite deixa passar: lead perdido é pior que lead extra). Campos com tamanho máximo; **nome é obrigatório**; e-mail inválido é descartado. Cria o lead com origem "Site verticalparts.com.br", status "Em qualificação", prioridade média, prédio = empresa ou "(não informado)" e próxima ação "Responder: <mensagem>" ou "Aguardando primeiro contato"; grava "Lead recebido pelo site…" em `vp_logs`. **Ainda não recebe lead do site de verdade** (Herdado, confirmado pelo Gelson em 31/10/2026): falta ligar o Webhook no Elementor (2.3.8); no banco só existe 1 lead com essa origem, já excluído.
- **`capturar-lead-quadro-comando`** (formulário público do Quadro de Comando, `formulario-quadro-comando-publico.html`; `verify_jwt:false`, mesmo padrão de segurança): valida o CNPJ (dígito verificador) no servidor; limite de taxa de 20 por IP e 60 global (**Conferido** no código). **Se o CNPJ já é cliente no Omie, NÃO cria lead:** resolve o cliente e cria só o pedido de Quadro de Comando (e grava "Cliente do Omie solicitou orçamento…" em `vp_logs`); fora do Omie, sem CNPJ ou com a consulta falhando, cria o lead (origem "Formulário Público — Quadro de Comando", `especificacao_tecnica` com as respostas, `documento_pendente` quando não há CNPJ). Falha de consulta **nunca** vira "é cliente". Também grava o pedido em `quadros_comando` (com `lead_id` quando há lead). Detalhes do Quadro: módulo 4.
- O **Detalhe do Lead** mostra as respostas guardadas em `especificacao_tecnica` (2.1.4, item 9).

### PC-3 Convertido → Cliente (todos os caminhos)
**Regra:** qualquer caminho para "Convertido" garante um registro em Cadastros › Clientes e grava `leads.cliente_id`, **sem duplicar** (idempotente). Caminhos:
1. **Proposta assinada** (`proposta-store.js`, passo "lead→cliente", que roda pela fila `fluxo_pendentes`, ver `01_geral.md` PC-3): rastreia `numero_cotacao` → `formularios_elevador.lead_id` → lead (formulário sem lead não tem o que converter), marca Convertido e, se o lead ainda não tem cliente e o Formulário tem, grava **o cliente do Formulário** no lead **antes** de qualquer busca por nome (evita homônimos); se esse cliente não existir mais, cai no caminho por nome. Falha de leitura do cliente do Formulário vira falha do passo (não é engolida).
2. **Edição do lead** com status Convertido (`ModalNovoLead`): se já resolveu o cliente pelo CNPJ, só vincula os pedidos de Quadro; senão chama `criarOuVincularDeLead`.
3. ~~Arrastar no Kanban~~ — o Kanban atual não muda status (2.1.4).
4. **"Vincular agora"** na aba Lead → Cliente (2.4).
`criarOuVincularDeLead(lead)` (`cadastros-clientes-store.js`): se o lead já tem `cliente_id`, completa o "Contribuinte de ICMS" do cliente e vincula os Quadros; senão busca cliente por **razão social igual ao prédio ou contato** (escapando `%`, `_` e `\`, com `limit(20)`); com 2 ou mais de mesmo nome **desempata pelo e-mail, depois pelo telefone do lead, preferindo o ativo**; sem desempate fica com o primeiro e avisa no console; se não acha, cria o cliente (razão social, contato, telefone, e-mail, contribuinte). Erro de busca ou de vínculo **lança** (os chamadores avisam).
`vincularQuadrosDoLead(leadId, clienteId)` e o gatilho `trg_leads_vincular_quadros` (depois de update de `status` ou `cliente_id`, quando status = Convertido e há `cliente_id`) preenchem `quadros_comando.cliente_id` dos pedidos do lead que ainda não têm cliente; o gatilho engole erros. **Selo:** Conferido 31/10/2026 (código e banco). **Limite:** o gatilho só age em pedidos **sem** cliente (nunca sobrescreve).

### PC-4 Consulta do CNPJ/CPF no Omie e a coluna "Está no Omie desde"
- **Regra do sistema ("Omie primeiro"):** ver ao salvar ou buscar se o documento já existe no Omie e só então a consulta pública. A tela de lead tem a **sua própria** função (`buscarClienteOmie` em `comercial.jsx`) e o Formulário e Cadastros usam `EnderecoAPI.consultarCnpjOmieFirst` (Herdado do `CLAUDE.md`, PR #881; módulo 3); são duas implementações da mesma regra (ver PC-12).
- **Edge Function `omie-buscar-cliente`** (só leitura, `verify_jwt:true`, responde só a um CNPJ/CPF exato, sem listagem): devolve `encontrado: true | false | null`. **Nunca exija sessão de usuário do Supabase numa Edge Function deste app:** o login é o SSO do vpsistema (outro projeto) e todo pedido sai com a chave pública; a versão que exigia sessão respondia 401 sempre em produção. Comportamento real do Omie (Herdado, 26/09): `ListarClientes` com `clientesFiltro.cnpj_cpf` aceita **só dígitos**; CNPJ sem cadastro volta como falha "Não existem registros para a página [1]!" (HTTP 500), não lista vazia; data de cadastro = `info.dInc` (dd/mm/aaaa).
- **Coluna "Está no Omie desde":** guardada no **cliente** (`clientes.omie_cadastrado_desde`, `omie_verificado_em`, `codigo_cliente_omie`). Regras: encontrado → grava data e código; **não encontrado** → data vazia e marca como verificado; **falha de consulta → não grava nada**. Reverifica em segundo plano ao abrir a lista, um por vez, até 10 por carga: clientes nunca verificados, ou não encontrados há mais de 7 dias (`OMIE_REVERIFICAR_DIAS`); documento com dígitos inválidos é ignorado (não gasta consulta). Estado em 31/10/2026 (Conferido, banco): 13 clientes já verificados, 9 com data do Omie.
- **Cuidado ao tocar:** o Omie bloqueia a API inteira por 30 minutos depois de cerca de 10 erros seguidos; por isso a consulta é um cliente por vez e nunca em laço sobre muitos documentos (Art. 30).

### PC-5 As duas leituras de leads
- **Visões da 2.1:** `reloadLeads` em `comercial.jsx` — `select('*, cliente_omie:clientes(...)')`, **não excluídos**, ordenado por `date` decrescente, **sem paginação**. O PostgREST corta em 1000 linhas por consulta; hoje há 13 leads ativos, mas acima de 1000 a lista truncaria **em silêncio**. Nas telas de `crm.jsx` isso já foi tratado; na lista não. (Achado, sem correção.)
- **Canais e abas Origem/Lead → Cliente:** o hook `useLeadsBase()` (`crm.jsx`) devolve `{ leads, erro, recarregar, atualizarLead }`. Lê `select('*')` dos não excluídos em páginas de 1000 (`.range()`, ordem por `date` e `id` para a paginação não repetir nem perder linha). `leads === null` = carregando; `erro` mostra o cartão "Não foi possível carregar os leads" com "Tentar de novo" (**nunca** vira lista vazia). `atualizarLead(id, patch)` altera uma linha sem recarregar.
- **Dashboard** (`supabase.js`) lê `leads` com `select('*')` sem `range` (mesma limitação da lista; ver `01_geral.md` 1.1.10).

### PC-6 Identidade, alçadas e segurança
- **Identidade:** o e-mail de quem age vem do navegador (`window.__VP_USER`) e não é verificável (issue #571). Usado em `excluido_por` e na auditoria.
- **Segurança real do banco (Conferido, 31/10/2026):** `leads` tem **três políticas abertas à chave pública** — leitura (`leitura_publica`), inserção (`escrita_anon`) e atualização (`update_anon`); **não há política de DELETE**. Ou seja, qualquer pessoa com a chave pública do app lê todos os leads (nome, telefone, e-mail) e altera. É a mesma situação das demais tabelas abertas da issue #571 (`01_geral.md` PC-6); `leads` **não** é fechada ainda. As tabelas de CRM **não** foram classificadas no plano de fechamento deste módulo: **Não verificado**.
- **Alçadas:** ver 2.1.3 (existem e não são conferidas pelas telas). **Acessos próprios do CRM** são por tabela/função, não por alçada: `crm_gestores`/`crm_acesso()` (Vendas, Metas, Propostas), `analise_acessos`/`analise_pode()` (Análise) e `VpValores.PODEM` (ver R$).
- **Tempo real:** `leads` **não** está na publicação do Realtime (Conferido, banco). Para ter atualização sozinha seria preciso incluí-la na publicação (Realtime só entrega com política de leitura).
- **WhatsApp e privacidade:** `vp_logs` do CRM guarda só nomes de campos; o log da captura do site guarda e-mail, telefone e mensagem do **visitante** (`detalhe`) — ver o aviso de dado sensível em `01_geral.md` PC-5.

### PC-7 Gatilhos e rotinas
**Leads não têm rotina agendada.** As cópias do Omie têm crons (**Conferido** nas migrations): `sync-vendas-omie-hora` e `sync-recebimentos-omie-hora` (seg–sex, de hora em hora, com `x-cron-secret`) e `sync-analise-omie-diario` (05:15 UTC). O que roda para os leads:
- **Gatilho `trg_evfluxo_lead_cadastrado`** (depois de inserir lead; migração `20261023122207_eventos_fluxo_lead_cliente_cadastrado`, **registrada como aplicada no banco e o gatilho existe lá** — Conferido em 31/10/2026; o arquivo da migração, que faltava no repositório, foi **recriado em 31/10/2026** a partir do histórico do banco; é idempotente e também recria o gatilho de Clientes): grava o evento "Lead cadastrado" (módulo Comercial) em `eventos_fluxo` quando o lead não está excluído; engole erros. **Ainda nunca disparou:** o gatilho é de 23/10/2026 e o último lead criado é de 11/10/2026 (0 eventos "Lead cadastrado" no banco).
- **Gatilho `trg_leads_vincular_quadros`** (PC-3).
- **Verificação do Omie em segundo plano** (PC-4): roda no navegador de quem abre a lista, não no servidor.

### PC-8 Tabelas
| Tabela | Linhas (contagens de 31/10/2026, não reconferidas) | Telas |
|---|---|---|
| `leads` | 23 (13 ativas, 10 excluídas) | 2.1 a 2.5, Dashboard, busca global |
| `clientes` (colunas do Omie) | 13 verificadas, 9 com data | 2.1 (coluna), Cadastros |
| `vp_logs` (módulo "Comercial") | 12 | 2.1 (histórico) |
| `crm_vendas`, `crm_venda_itens`, `crm_clientes`, `crm_produtos`, `crm_vendedores`, `crm_recebimentos`, `crm_sync`, `crm_gestores` | — | 2.6, 2.7, 2.3, 2.5 |
| `crm_metas`, `crm_metas_revisoes`, `crm_metas_fechamento`, `crm_indicadores_mensais`, `crm_metas_rampa` | — | 2.6, 2.7 |
| `analise_*` (ver 2.5.7) | — | 2.5 |
| `formularios_elevador.lead_id` | 9 com lead | Formulário |
| `dossier_obra.lead_id` | 1 com lead (sem chave estrangeira) | Dossiê |
| `quadros_comando.lead_id` | 0 com lead (sem chave estrangeira) | Quadro de Comando |
| `cotacoes.lead_id` | — (chave estrangeira sem ação) | cotações |
| `crm_propostas_omie` (Fase 6A, 26/12/2026) | 19 na 1ª leitura (cresce a cada sync) | 2.3, painel "Propostas & SLA" |
| `crm_propostas_tratativas` (Fase 6A) | 0 até a 1ª tratativa | 2.3, painel "Propostas & SLA" |
| `crm_propostas_historico` (Fase 6A, imutável) | 0 até a 1ª tratativa | 2.3, painel "Propostas & SLA" |
| `crm_sla_config` (Fase 6A, singleton) | 1 | 2.3, painel "Propostas & SLA" |
Chaves estrangeiras que **apontam para** `leads`: só `cotacoes` e `formularios_elevador` (Conferido, banco). Migrações do CRM: `20260818140000_leads_cliente_id`, `20260828130000_leads_clientes_documento_pendente`, `20260926160000_leads_soft_delete`, `20261004180000_leads_comissao_pct`, `20261007160000_leads_especificacao_tecnica`, `20261014130000_leads_vincular_quadros_ao_converter`, `20261016160000_leads_contribuinte_icms`, `20261023122207_eventos_fluxo_lead_cliente_cadastrado` (arquivo recriado em 31/10/2026; ver PC-7) e `20261227120000_crm_propostas_sla` (Fase 6A, issue #1554 — as 4 tabelas acima, RLS fechada desde o nascimento: SELECT para gestão `crm_metas_pode()` ou o vendedor dono, nenhuma escrita de `authenticated` em `crm_propostas_omie`, que só a Edge Function `sync-vendas-omie` grava como `service_role`).

### PC-9 Navegação, cache e testes
- **Padrões gerais** (navegar por `setSubsel` + `setRoute`, estado na URL, cache-busting `?v=`, mapa de rotas, testes e CI): `01_geral.md` PC-9. **Específico do CRM:** `crm.jsx` carrega **depois** de `comercial.jsx` (mesmo motivo de sempre: `LEAD_STATUSES`/`comercialSb`/`waLink`) e **antes** de `crm-propostas-drawer.jsx`/`crm-propostas.jsx` (Fase 6B — carregam depois de `crm-metas-graficos.jsx`/`crm-metas.jsx`, para reaproveitar `CMOndas`/`CMConta`/`CMRosto` e as classes `.cm-heroi`/`.cm-periodo-*` de `styles/crm-metas.css`, e depois de `crm.jsx`, para reaproveitar `CRMBarra`). Como tudo aqui são declarações de função globais (sem módulo ES), a ordem só importa pra garantir que o helper já existe quando a tela **roda** (não quando é só declarada) — ver `01_geral.md` PC-9 para o mecanismo completo do `jsx-loader`.
- Rota nova de CRM entra no teste de fumaça sozinha (`KNOWN_ROUTES`). `lead-detail` abre pelo id (`ASYNC_FETCH_ROUTES`).
- Os arquivos `.jsx` do CRM não têm teste unitário (são tela); a regra pura mora nos `*-calc.js` (`crm-*`, `analise-*`), em `enderecos-api.js` e `cadastros-clientes-store.js`. Em 31/12/2026, `npm test`: 1747 de 1748 passam; a falha é `gzip-estaticos.test.js` neste ambiente sem o `express` instalado (não é do CRM).

### PC-10 Menu "?" e tutoriais do CRM
- O mecanismo do "?" (Ajuda, Treinamento, Feedback) e a regra "tutorial não se edita à mão" estão em `01_geral.md` PC-10. **Aqui só o estado do CRM:** há texto de ajuda (`HELP_TOPICS`) para `crm-canais`, `crm-conversao`, `crm-automacao` e `crm-analise` e para `leads` (**Conferido** em `shell.jsx`); **não há** texto de ajuda para `lead-detail` (o Detalhe do Lead fica sem texto no "?") e tutorial para as cinco telas (`TreinamentoVP/crm/leads|canais|conversao|automacao|analise`) mais o do módulo (`TreinamentoVP/crm/index.html`). **Conferido em 31/10/2026:** só o de Leads diz "Atualizado em 10 de outubro de 2026"; os de Canais, Conversão, Automação, Análise e o do módulo dizem "04 de outubro de 2026". O grupo "CRM" tem o "?" do módulo na barra lateral.
- **Projeto de ajuda descontinuado (Art. 46, 26/12/2026):** não se atualizam mais. Estado em 31/10/2026: todos desatualizados — a tela mudou em 31/10 (indicador só dos em aberto, cartão de erro, WhatsApp pelo helper, histórico do lead, página volta à 1 ao filtrar). **Não** editar o HTML à mão.

### PC-11 Documentos soltos e destino do que foi concatenado
*"Concatenar" = reunir num só documento o que estava espalhado (Art. 50 da Constituição).* O que foi reunido neste documento:
- **O próprio `02_crm.md` anterior** (especificação técnica de 30/10/2026): suas sete seções foram reescritas nos temas das telas e na Parte comum (continua no Git).
- **Seções do `CLAUDE.md` sobre CRM/Leads, retiradas de lá e absorvidas aqui:** "Módulo Comercial · Leads — robustez + busca no Omie (26/09/2026)" (2.1.8, 2.1.11, PC-4), "CRM — mapeamento, diagnóstico e correções (30–31/10/2026)" (todo o documento), "CPF/CNPJ de verdade + comissão manual do lead (04/10/2026)" (2.1.8), "Consulta de CNPJ Omie primeiro — o trecho de Leads" (PC-4) e a menção ao detalhe do lead com especificação técnica (item 13 da auditoria de 12/10, 2.1.4). As partes dessas seções que são de **outros** módulos (Cadastros, Formulário, Quadro de Comando, Dashboard) continuam onde estão ou já foram absorvidas por eles.
- **`docs/PROJETO_INCRIVEL.md`** (relato da issue #13): só o "Card 1" (janela "Lead criado" que fecha sozinha em 4 s) é de CRM, e já está no código e descrito em 2.1.5; o resto é de outros módulos. **Fica onde está** e é histórico; não foi movido.
- **Tutoriais** (`TreinamentoVP/crm/*`): pertencem à sessão de tutoriais; ficam onde estão (PC-10).
- **`README.md` da raiz** descreve o produto (Leads em visão de produto); fica. **`AUDITORIA_FORENSE_E2E_SCORE.md`**: linha de base do Guardião; cita as quatro telas de `crm.jsx` como "não investigadas além do smoke test"; fica.
- Nenhum outro arquivo solto sobre CRM foi encontrado na raiz nem em `docs/` (busca por "lead" e "crm" em `docs/**/*.md`, raiz e `handoffs/`).

### PC-12 Benefícios trocados com os outros módulos

- **Recebido de Quadros de Comando (04/11/2026, texto em `14_quadros_comando.md` PC-12, Art. 49):** (a) o Omie repete a linha do item com **quantidade 0** — somar por código e ignorar o zero antes de contar linhas ou unidades; (b) **metro e peça nunca se somam** — total por unidade de medida; (c) a caixa de uma tabela longa deve ter a **altura da janela**, para a barra de rolagem lateral ficar à vista; (d) função de banco nova se testa **numa transação que se desfaz**, incluindo um usuário ativo **sem** a alçada (a recusa por "sem sessão" não prova a trava de alçada); (e) a **observação do item** do pedido do Omie (`pcp_pedido_itens.obs_item`) guarda o que a proposta mostra dentro do item. **Conferido** (04/11/2026).
*(Regra do Gelson, 31/10/2026, Art. 49: o que um módulo tem de bom e novo passa para os outros.)*
- **Recebido do Geral (`01_geral.md`) e aplicado aqui:** a estrutura de 11 temas por tela, o selo de verificação, o glossário próprio, "Pendências" separadas de "Histórico", "achado, sem correção", a Parte comum e a contagem de testes que foram rodados de verdade.
- **Doado ao Geral (já escrito em `01_geral.md` PC-9 e 1.1.10):** a regra da leitura paginada (`.range()` com ordem estável) para tabela que pode passar de 1000 linhas; a regra de datas `aaaa-mm-dd`; o cuidado de hooks antes de qualquer `return` antecipado; e o achado de que o Dashboard lê `leads` sem paginar.
- **Recebido de Cadastros Mestres (31/10/2026, texto completo em `01_geral.md` PC-9):** gravar com conferência prévia de duplicidade e índice único parcial; código humano pela sequência do banco, sem reserva fixa; aviso para link de registro inexistente. Aplicação ao CRM: só o achado 2.1.10 (item 5, `id` do lead); nenhuma mudança de código foi feita.
- **Recebido de Comercial | Pré-venda (31/10/2026, texto em `01_geral.md` PC-9):** gatilho de identidade no banco (gerou o achado 2.1.10, item 6), trava com destrave por motivo e o cuidado com lista cortada. Nenhuma mudança de código.
- **Recebido de Financeiro & Preços (31/10/2026, texto em `05_financeiro_precos.md` PC-4):** a **comissão manual do lead** (2% se em branco) é uma das **três "comissões"** do sistema e **não** se liga à lista de comissões pagas (5.5) nem à comissão do cálculo de preço (5.2); a ligação por regra de negócio **não foi verificada**.
- **Doado a Cadastros Mestres (`03_cadastros_mestres.md`):** idem (a leitura paginada Cadastros já tinha); acrescentado o cuidado de datas e de hooks e a regra do "cartão de erro, nunca lista vazia".
- **Recebido de Engenharia & Produto (01/11/2026, texto em `08_engenharia_produto.md` PC-12):** conferir (a) se algum `insert/update` do CRM manda coluna que não existe no banco; (b) se os filtros que recarregam do servidor leem o valor novo (`setX(v); recarregar()` lê o antigo); (c) se há ação de alçada declarada e nunca lida. **Não verificado** no CRM; pendência de conferência, sem mudança de código.
- **Recebido de Obras & Instalação (01/11/2026, texto em `09_obras_instalacao.md` PC-12):** o Dossiê da Obra nasce do Lead pelo "Qualificar → Dossier" (9.1.6) ou da Proposta assinada, que **adota** o Dossiê do Lead que ainda não tem cotação em vez de criar um segundo; hoje só **1 de 68** Dossiês tem `lead_id`. **Conferido** no banco, 01/11/2026.
- **Recebido de Entrega & Documentação (01/11/2026, texto em `10_entrega_documentacao.md` PC-12):** nada específico do CRM; vale o bloco "Benefícios vindos de Entrega & Documentação" do `01_geral.md`.
- **Recebido de Parceiros & Instaladores (01/11/2026, texto em `11_parceiros_instaladores.md` PC-12):** nada específico do CRM; vale o bloco "Benefícios vindos de Parceiros & Instaladores" do `01_geral.md`.
- **Recebido de Logística Interna (01/11/2026, texto em `12_logistica_interna.md` PC-12):** nada específico do CRM; vale o bloco "Benefícios vindos de Logística Interna" do `01_geral.md`.
- **Recebido de Fabricação (01/11/2026, texto em `13_fabricacao.md` PC-12):** nada específico do CRM; vale o bloco "Benefícios vindos de Fabricação" do `01_geral.md`.
- **Recebido de Administração (01/11/2026, texto em `15_administracao.md` PC-12):** nada específico do CRM; vale o bloco "Benefícios vindos de Administração" do `01_geral.md`.
- **Recebido de Suprimentos & Importação (31/10/2026, texto em `07_suprimentos_importacao.md` PC-12):** conferir se alguma tela de leitura do CRM engole erro (`catch → []`) e mostra zero, e se há tela que lê só uma tabela antiga enquanto o dado novo mora em outra. **Não verificado** no CRM; pendência de conferência, sem mudança de código.
- **Recebido de Contratos & Jurídico (31/10/2026, texto em `06_contratos_juridico.md` PC-12):** conferir se as políticas de `leads` e `clientes` perguntam por um nome de alçada que existe no catálogo (no contrato, a política de exclusão perguntava por um nome sem concessão); e procurar `update` sem filtro de estado. **Não verificado** no CRM; fica como pendência de conferência, sem mudança de código.
- **Recebido do Geral em 31/10/2026 (padrões de URL) e ainda não aplicado:** o seletor de visão de `/crm/leads` era só `useState`. ~~Achado~~ **resolvido** em 28/12/2026: `useRouteTab` (Fila, Lista e Kanban com endereço).
- **Duas implementações da mesma regra (a corrigir quando o Gelson decidir):** a consulta "Omie primeiro" existe em `comercial.jsx` (`buscarClienteOmie`) e em `enderecos-api.js` (`consultarCnpjOmieFirst`); a leitura de leads existe como `reloadLeads` (sem paginar; a leitura da trilha é paginada) e `useLeadsBase` (paginada). A doação natural é a de `useLeadsBase` e `consultarCnpjOmieFirst` para a tela de Leads. **Não feito:** mudança de código não pedida.
- **Recebido de Serviços (01/11/2026, texto em `16_servicos.md` PC-2):** todo alerta com destinatário também vira WhatsApp pelo gi-avisos; para chegar certo, título curto com o essencial na frente, sem "teste", sem R$ no título e com o dia da semana por extenso, a obra ou o código do contrato quando houver vários no mesmo dia (o agrupamento de 24 h apaga números). **Conferido** no código do gi-avisos.

#### Mapa do site

```mermaid
flowchart TD
    Root[Menu CRM] --> R1["/crm/leads (Fila, /lista, /kanban)"]
    Root --> R6["/crm/crm-metas (Vendas)"]
    Root --> R2["/crm/crm-canais (Canais)"]
    Root --> R3["/crm/crm-conversao (Propostas & Conversão)"]
    Root --> R4["/crm/crm-automacao (Metas)"]
    Root --> R5["/crm/crm-analise (Análise, 7 abas)"]

    R1 --> M1["Janelas: Novo/Editar, Lead criado, Excluir, Registrar envio"]
    R1 --> D1["/crm/lead-detail/:id"]
    R2 --> D1
    R3 --> A1[Propostas & SLA]
    R3 --> A2[Origem dos Leads]
    R3 --> A3[Lead → Cliente]
    D1 --> Ext1["Formulário de Elevador"]
    D1 --> Ext2["Dossiê da Obra"]
    A3 --> Ext3["Cadastros > Clientes"]
```

> Os desenhos abaixo são de 31/10/2026, **anteriores** à fila de trabalho (2.1), à tela Metas, a Vendas e à Análise financeira: valem como registro; onde divergirem dos temas acima, valem os temas. O fluxograma de conversão (PC-3) continua válido.

#### Wireframe

```text
+-----------------------------------------------------------------------------------------+
| CRM / Leads                                                                             |
| Pipeline de Leads — 13 leads em aberto · pipeline R$ X · 0 convertido(s) (0%)           |
+-----------------------------------------------------------------------------------------+
| [ KPI 1: Leads Ativos ] [ KPI 2: Em Qualificação ] [ KPI 3: Propostas ] [ KPI 4: Valor ]|
+-----------------------------------------------------------------------------------------+
| Visão: [ (X) Lista | ( ) Kanban ]   [ Exportar CSV ]   [ + Novo Lead ]                  |
| Filtros: [ Todos ] [ Em aberto ] [ Em qualificação ] ... | Resp: [Todos v] [Buscar...]   |
+-----------------------------------------------------------------------------------------+
| ID      | Lead / Prédio   | Contato      | Origem | Status     | Valor | Ações          |
+---------+-----------------+--------------+--------+------------+-------+----------------+
| LD-1234 | Condomínio X    | João (Sínd.) | Site   | Qualific.  | 10k   | [Abrir] [Lix]  |
| LD-5678 | Edifício Y      | Maria (Adm)  | Indic. | Ag. Cotação| 25k   | [Abrir] [Lix]  |
+---------+-----------------+--------------+--------+------------+-------+----------------+
| Exibindo 1-15 de 13 leads                              Paginação: [ < Anterior ] [Próxima >]|
+-----------------------------------------------------------------------------------------+

+-----------------------------------------------------------------------------------------+
| [< Voltar para Leads]  LD-1234 · Origem: Site                              Última at. X |
| Condomínio X — Razão Social Exemplo (CNPJ: 00.000.000/0001-00)                          |
| Status: [ Em qualificação ]  Prioridade: [ Alta ]                                       |
| Ações rápidas: [ WhatsApp ] [ E-mail ] [ Editar Lead ] [ Formulário ] [ Qualificar Dossier ]|
+------------------------------------+----------------------------------------------------+
| COLUNA ESQUERDA                    | COLUNA DIREITA                                     |
| +--------------------------------+ | +------------------------------------------------+ |
| | CARTÃO: CLIENTE                | | | CARTÃO: CONTATO                              | |
| | Razão Social: ...              | | | Nome: João Silva                             | |
| | CNPJ: 00.000.000/0001-00       | | | Cargo: Síndico                               | |
| | Valor Estimado: R$ 10.000,00    | | | Tel: (11) 99999-9999  [ WhatsApp ]            | |
| +--------------------------------+ | | Email: joao@email.com   [ Email ]              | |
| | CARTÃO: HISTÓRICO ATIVIDADES   | | +------------------------------------------------+ |
| | • Lead criado via Site         | | | CARTÃO: ESPECIFICAÇÃO TÉCNICA                | |
| | • Status alterado              | | | (Campos do formulário público, se houver)     | |
| +--------------------------------+ | +------------------------------------------------+ |
| | CARTÃO: PRÓXIMO PASSO          | | | CARTÃO: ATRIBUIÇÃO                           | |
| | Abrir Formulário e alocar equip| | | Resp: Comercial | Origem: Site                 | |
| +--------------------------------+ | | Comissão prevista: R$ 200,00 (2% — padrão)     | |
|                                    | +------------------------------------------------+ |
+------------------------------------+----------------------------------------------------+
```

#### Storyboard

```text
[ Tela 1: Lista de Leads ] --------> [ Tela 2: Janela Novo Lead ] ------> [ Tela 3: Lead Criado (Modal) ]
  Ação: Clica em "+ Novo Lead"          Ação: Preenche dados e CNPJ         Ação: Clica em "Fechar" ou aguarda
         |                                                                           |
         v                                                                           v
[ Tela 6: Dossiê da Obra ] <------- [ Tela 5: Detalhe do Lead ] <------- [ Tela 4: Visão Kanban ]
  Ação: Dossiê aberto criado            Ação: Clica em "Qualificar Dossier" Ação: Arrasta para "Aguardando..."
```

#### Fluxograma de tarefa crítica

```mermaid
flowchart TD
    A[Início: Ação de Converter Lead] --> B{Origem da Ação?}
    
    B -->|Proposta Assinada| C[Rastreia cotacao -> formulario -> lead]
    B -->|Edição Manual| D[Chama criarOuVincularDeLead]
    B -->|Botão Automação| D

    C --> E{Lead já tem cliente_id?}
    E -->|Sim| F[Usa cliente do Formulário no Lead]
    E -->|Não| D

    D --> G{Lead já possui cliente_id?}
    G -->|Sim| H[Completa ICMS e vincula Quadros]
    G -->|Não| I[Busca Cliente por Razão Social/Nome]

    I --> J{Encontrou Clientes?}
    J -->|2 ou mais| K[Desempata por E-mail -> Telefone -> Ativo]
    J -->|1 encontrado| L[Vincular Cliente Existo]
    J -->|Nenhum| M[Criar Novo Cliente em Cadastros]

    K --> L
    F --> H
    L --> H
    M --> H

    H --> N[Executa trigger trg_leads_vincular_quadros]
    N --> O[Atualiza quadros_comando.cliente_id]
    O --> P[Atualiza status leads.status = Convertido]
    P --> Q[Fim: Cliente Vinculado e Lead Convertido]
```

#### Organograma

```mermaid
flowchart TD
    Root[Módulo CRM] --> Sec1[1. Gestão de Leads]
    Root --> Sec2[2. Canais de Comunicação]
    Root --> Sec3[3. Origem & Conversão]
    Root --> Sec4[4. Automação de Processos]
    Root --> Sec5[5. Análise & Performance]

    Sec1 --> Sub1_1[Pipeline / Lista de Leads]
    Sec1 --> Sub1_2[Quadro Kanban]
    Sec1 --> Sub1_3[Detalhe do Lead]
    Sec1 --> Sub1_4[Modais de Operação]

    Sec2 --> Sub2_1[Disparo Rápido WhatsApp]
    Sec2 --> Sub2_2[Integração Email / Inbox]

    Sec3 --> Sub3_1[Relatório de Fontes de Captura]
    Sec3 --> Sub3_2[Captura Automática Site / Elementor]

    Sec4 --> Sub4_1[Regra Lead Convertido -> Cliente]
    Sec4 --> Sub4_2[Consolidador de Vínculos Pendentes]

    Sec5 --> Sub5_1[Indicadores KPIs de Pipeline]
    Sec5 --> Sub5_2[Funil por Status]
    Sec5 --> Sub5_3[Desempenho por Responsável]
```

#### Diagrama de teia

```mermaid
graph TD
    LEAD((Nó Central: LEAD))

    LEAD <-->|Lê/Grava Dados| DB_LEADS[(Tabela: leads)]
    LEAD -->|Cria/Vincula| CLI[(Cadastros: Clientes)]
    LEAD -->|Preenche Dados| FORM[(Formulário de Elevador)]
    LEAD -->|Gera Obra| DOSSIER[(Dossiê da Obra)]
    LEAD <-->|Mapeia Pedidos| QUADROS[(Quadro de Comando)]
    LEAD -->|Consome Dados| OMIE[(API Omie ERP)]
    LEAD -->|Valida CNPJ/CPF| BRASILAPI[(BrasilAPI)]
    LEAD -->|Registra Auditoria| VPLOGS[(Tabela: vp_logs)]
    LEAD -->|Dispara Atendimento| WA[WhatsApp wa.me]
    LEAD -->|Alimenta KPIs| DASH[(Dashboard Comercial)]
```

#### Diagrama de estrela

```mermaid
graph TD
    CENTER((Detalhe do Lead<br>/crm/lead-detail/:id))

    CENTER <-- Navegação / Rota Direct --> P1["Visão Lista (/crm/leads)"]
    CENTER <-- Navegação Direct --> P2["Visão Kanban (/crm/leads)"]
    CENTER <-- Redirecionamento --> P3["Tela de Canais (/crm/crm-canais)"]
    CENTER <-- Deep Link / Busca --> P4["Busca Global do Cabeçalho"]
    
    CENTER --> A1["Ação: WhatsApp (wa.me)"]
    CENTER --> A2["Ação: Email (mailto:)"]
    CENTER --> A3["Ação: Modal Editar Lead"]
    CENTER --> A4["Ação: Abrir Formulário Elevador"]
    CENTER --> A5["Ação: Qualificar -> Dossier"]
```
