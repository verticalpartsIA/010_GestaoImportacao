# Menu "Logística e Produção" — etapa 1 da limpeza de telas (31/12/2026)

> Pedido: são telas demais para fazer a mesma coisa; limpar e deixar funcional. A proposta completa (19 telas para 8, em seis etapas) está na discussion #1606. Este arquivo cobre **só a etapa 1**. O merge depende de um "Confirmo" próprio.

## Specify
**Objetivo:** tirar seis telas do menu sem mudar dado, endereço nem acesso.

- **FR01** Um grupo só, "Logística e Produção", com 13 itens na ordem em que o pedido anda.
- **FR02** Matérias-Primas, Produtos, Montagem do Produto, Simulação e Calculadora de Cabos viram a tela única "Produtos e Estrutura", com abas; Produtos e Matérias-Primas são um filtro da aba Itens e a busca digitada acompanha a troca.
- **FR03** Carga Máquina sai do menu até existir roteiro cadastrado.
- **FR04** Formulários Respondidos fica no menu só em Comercial | Pré-venda.
- **FR05** Todo endereço antigo continua abrindo, inclusive os links públicos (operador, TV, gestores).
- **FR06** Ninguém ganha tela. Quem perde um item do menu continua achando a tela na busca (Ctrl K) e pelo endereço.

**Fora do escopo:** fabricação única, ordem automática, separação única, lista única de pedidos, apagar código ou tabela (etapas 2 a 6); mudar URL; mudar alçada ou alocação; textos do topo das telas que não entraram na tela única.

**Cenários**
- Dado alguém com Logística Interna, quando abre o hub, então vê o grupo novo com 13 itens e nenhum dos três grupos antigos.
- Dado alguém só com Quadros de Comando, então vê as cinco telas de quadro que já via, com "Calculadora de Cabos" pelo nome e sem a barra de abas.
- Dado um link salvo de `/logistica/montagem-produto/<código>`, então abre o produto na aba Estrutura e custo.
- Dado alguém com Logística Interna e sem Comercial, quando procura "Formulários Respondidos" no Ctrl K, então abre a tela.

## Clarify
Decidido na proposta e confirmado: começar pelo menu, esconder Carga Máquina, mover Formulários Respondidos. A regra de 04/11/2026 ("tudo de quadro mora no módulo Quadros de Comando") segue valendo para o **módulo e o documento 14**; muda só o lugar no menu.

## Plan
- **Sem migration.** `colaborador_alocacoes` continua com os nomes antigos. Cada item guarda a `origem` e `src/menu-acesso-calc.js` (puro, testado) decide quem vê, com a mesma regra do antigo `GRUPO_ALIAS`.
- **A aba é a rota.** `src/produtos-estrutura.jsx` só põe a barra de abas por cima das telas existentes; nenhuma delas foi reescrita.
- `BREADCRUMB_MAP.module` não muda (decide a URL); o nome mostrado no topo vem de `grupoExibido`.
- Voltar atrás: reverter o commit. Não há dado a restaurar.

## Tasks
- [x] T001 `menu-acesso-calc.js` e teste
- [x] T002 grupo novo, busca, item aceso e topo em `shell.jsx`
- [x] T003 `produtos-estrutura.jsx`, filtro em `cadastro-itens.jsx`, `app.jsx`, `index.html` (`?v=`)
- [x] T004 observação na lista de grupos (`colaboradores-admin.jsx`)
- [x] T005 documentos 01, 04, 12, 13, 14 e 15, mapa de rotas e `docs/rag`
- [x] T006 `e2e/menu-logistica-producao.spec.js`
- [ ] T007 rodar o e2e no CI do PR

## Analyze
- **Risco: alguém perder tela.** Coberto por teste que compara antes e depois em todas as combinações de grupos.
- **Risco: item novo sem `origem`** some para quem tem alocação. O teste exige `origem` ou `abas` em todo item do grupo.
- **Documentos:** já refeito por cima do PR #1607 (conferência dos 16 módulos), mesclado em 31/12/2026.
