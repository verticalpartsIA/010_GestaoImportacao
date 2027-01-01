# Fabricação única — etapa 2 da limpeza de telas (31/12/2026)

> Continuação de `2026-12-31-menu-logistica-producao.md` (proposta na discussion #1606). Cada migration, o merge e a virada dependem de um "Confirmo" próprio.

## Specify
**Objetivo:** quem fabrica e quem confere usam uma tela só, e o sistema passa a saber quando uma ordem terminou de verdade.

- **FR01** Uma lista com quadro, corrimão e corte; o que precisa de alguém vem primeiro; dias úteis contam feriado.
- **FR02** Ordem completa: etapas, fiação, problemas, materiais, horas, sobra, impressão, cancelamento, histórico.
- **FR03** Só a conferência final conclui, com o login de quem confere. Exige etapas e fiação feitas e nenhum problema que para.
- **FR04** Oficina no celular pelos mesmos links já entregues, com botões grandes, sem conferência final.
- **FR05** Os endereços antigos abrem a tela nova no filtro certo. Ninguém ganha nem perde tela no menu.
- **FR06** O percentual em Pedidos com Quadro e no painel da TV não muda, nem na virada nem ao concluir.
- **FR07** O hub não movimenta estoque.
- **FR08** O código da ordem é o número do pedido de venda (ou da OS) no Omie, sem sufixo, na lista, na ordem, na oficina, na impressão e na busca. Mais de uma unidade se distingue em palavras ("Quadro 1 de 2").
- **FR09** A quantidade sai com a unidade do item no Omie. Metros vêm de cada linha do pedido, sem somar; o que o pedido não diz vira aviso, nunca estimativa.
- **FR10** Corrimão nunca nasce liberado. O PCP libera dizendo em quantas peças cortar a linha (padrão 1); a soma das peças é igual à linha; cada peça é uma ordem ligada à mesma linha do pedido. Muda só enquanto nenhuma peça começou. Só com o pedido na etapa de fabricação do Omie.
- **FR11** O pedido só entra na fila de Emissão de NF com todas as ordens do mesmo número concluídas ou canceladas; ordem nova ou reaberta tira da fila enquanto não houver nota. Para o Fiscal ele só aparece como "aguardando emissão" com o pedido também em Faturar no Omie; antes, aparece como "falta passar para Faturar no Omie".

**O que a regra dos metros pede da etapa 3 (ordem automática):** uma ordem por linha de corrimão em metros, com `unidade_seq` na ordem das linhas, sem liberar (o PCP divide em peças); corte numa ordem por item, com os lances; ignorar registro com quantidade zero; reconhecer corrimão pela família, o que exige todo produto dessa família no cadastro do hub; não criar ordem para pedido em Proposta ou em Pedido de Venda; tratar linha que muda depois de a ordem nascer.

**Fora do escopo:** ordem automática, separação única, pedidos únicos (etapas 3 a 5); apagar código ou tabela.

## Clarify
- [respondido em 01/01/2027] quem confere e quem libera o corrimão: pessoas escolhidas por ele, sempre pelo menos duas em cada passo; acesso concedido na virada. Quem montou pode conferir; a tela permite e registra.
- [respondido em 01/01/2027] uma linha de corrimão às vezes são várias peças, e quem diz quantas é o PCP.
- [a confirmar com o PCP] kit de emenda é um por peça; "Emenda no local" e a etapa Vulcaniza; cabo de aço em linha única é rolo ou lances.
- [a confirmar] prazo de 10 minutos para desfazer na oficina.
- Emissão de NF usa a ordem do pedido concluída como "produção feita": concluir na oficina passa a alimentar essa fila. Avisar o Fiscal antes.

## Plan
| Parte | O que vai ao ar | Desfazer |
|---|---|---|
| 2A | migration A: colunas, histórico, funções. Ninguém vê | `rollback/20270102100000…a.sql` (colunas e histórico ficam) |
| 2B | tela nova no endereço próprio, fora do menu | reverter o merge |
| 2C | **a virada:** migration B, menu, endereços antigos, oficina, PCP | `rollback/20270102110000…b.sql` e reverter o merge; as marcações continuam |

A migration B entra poucos minutos antes do merge de 2C. Abas antigas abertas continuam marcando etapa; concluir por elas é recusado.

## Tasks
- [x] T001 migrations A e B com desfazer; `supabase/tests/fabricacao-unica/`
- [x] T002 `fabricacao-situacao.js` e teste
- [x] T003 lista, ordem, horas, impressão
- [x] T004 oficina no celular
- [x] T005 menu, endereços antigos, alçada nova, PCP, percentual do quadro conferido
- [x] T006 documentos 13 e 14, mapa de rotas, `docs/rag`
- [x] T007 `e2e/fabricacao-unica.spec.js`
- [x] T011 corrimão em metros: uma ordem por linha do pedido, no PCP e na Separação (parte 3, aprovada à parte)
- [ ] T008 rodar o e2e no CI do PR
- [ ] T009 com login real: uma ordem de teste criada e cancelada; Emissão de NF, Expedição e percentual antes e depois
- [ ] T010 uma pessoa da montagem, com luva, marca uma etapa e avisa uma falta sem ajuda
