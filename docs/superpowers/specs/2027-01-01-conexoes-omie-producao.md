> **Cópia do comentário 6 de 6 da [discussão #1606](https://github.com/verticalpartsIA/010_GestaoImportacao/discussions/1606)**, trazida em 01/01/2027. Situação: Leitura e correções. Nenhuma correção foi aplicada. Não descreve o que o hub faz hoje e não autoriza migration, permissão, publicação nem gravação no Omie. **Selo: Herdado**, salvo o que o documento do módulo marcar como Conferido.

## Produção, 6 de 6: conexões com o Omie, falhas e correções

Leitura feita em 31/12/2026, só consulta, sobre o commit `1a497c7`. Agendamentos relidos em 01/01/2027. Horários de Brasília. Parte das correções está pronta numa cópia separada (item 6), testada com dados inventados. **Nenhuma foi aplicada.**

### 1. Em uma linha

O hub lê bem o Omie. Faltam duas coisas: ver o que acontece com o pedido **depois** da separação, e saber qual ordem de produção do Omie é de qual pedido.

### 2. Quem lê o quê

| Ligação | Função | Grava em | Quando | Situação |
|---|---|---|---|---|
| Pedidos em Separar Estoque / Produção (20) | `sync-pcp-pedidos` | `pcp_pedidos`, `pcp_pedido_itens` | de 30 em 30 min, 7h às 19h30, seg a sex | Roda. Perde quem entra e sai entre duas leituras |
| Pedidos abertos já conhecidos | `sync-pcp-pedidos` | idem | :10 e :40, mesmo período | Roda. Relê aos poucos, então a volta completa leva horas |
| Previsão (etapa 10) | `sync-pcp-pedidos` | `pcp_previsao_pedidos`, `pcp_previsao_itens` | de hora em hora, :20 | Boa |
| Cadastro e lista de peças | `sync-pcp-omie` | `pcp_produtos`, `pcp_estrutura` | 4 vezes ao dia | Boa |
| Estoque | `sync-estoque-omie` | `importacao_varejo_estoque`, `pcp_estoque`, `omie_estoque_cache` | 7h, 11h, 15h e 19h, e quando entra pedido na 20 | Boa. A amostra bateu com o Omie ao vivo |
| Consumo | `sync-pcp-consumo` | `pcp_consumo_mov` | 1h30 | Boa |
| Compras | `sync-pcp-compras` | `pcp_compras_itens` | 6h40 | Boa |
| Vendas, todas as etapas | `sync-vendas-omie` | `crm_vendas` | de hora em hora, :25, 8h às 19h | Boa. É a fonte pronta para corrigir etapa |
| Notas por item | `sync-consulta-precos` | `consulta_precos_itens` | 3h30 | Nova |
| Ordem de Serviço | `sync-pcp-os` | `pcp_pedidos` (origem `os`) | **sem agendamento** | Só pelo botão do PCP |
| Escrita no Omie | `pcp-omie-escrever` | `pcp_omie_fila` | por clique | Pouco usada |
| Endereço de estoque | `estoque-omie-endereco` | `estoque_omie_endereco_fila` | a cada minuto | Boa |
| Registro de mudanças de etapa | **não existe** em produção | | | Pronto numa cópia separada (item 6) |
| Ordem de produção do Omie | **não existe**; `pcp_ordens.omie_op_id` fica vazio | | | Criar |

`pcp_sync_log` não recebe nada de `sync-pcp-pedidos` nem de `sync-pcp-os`. O "succeeded" do agendador só diz que a chamada saiu, não que o Omie respondeu.

### 3. Etapas do Omie

- **Pedido de venda:** 00 Proposta (inativa), 10 Proposta Comercial, 20 Separar Estoque / Produção, 50 Faturar, 60 Faturado, 70 Entrega, 80 Pedido de Venda.
- **Ordem de produção:** 10 A Produzir, 20 Produzindo, 30 Qualidade, 40 Conferido, 60 Concluído, 80 Armazenado.

### 4. A leitura que resolve quase tudo

`produtos/pedidoetapas`, método `ListarEtapasPedido`: por pedido, a etapa com data, hora, nota e cancelamento ou devolução. Filtros `nCodPed`, `cEtapa`, `dDtInicial` e `dDtFinal`, 50 por página. Testada ao vivo, só leitura.

- **Significado:** entrada na 20 = gerar ordem. De 20 para 50 = separado. 60 = faturado. 70 = saiu ou entregue.
- **Leitura proposta:** a cada 15 min, guardando a última data e hora lidas, com folga de 1 dia. Repetição não duplica: chave `codigo_pedido` + etapa + data + hora. Uma página por consulta basta no volume de hoje.
- **Limites publicados pelo Omie:** 240 chamadas por minuto por método, 4 ao mesmo tempo (alguns métodos só 1), mesma consulta só depois de 60 s, e 10 chamadas com erro bloqueiam o método por 30 min.

### 5. Falhas encontradas, com causa e correção

| Nº | Falha | Causa | Correção |
|---|---|---|---|
| 1 | **Pedidos congelados:** aparecem em Faturar e já têm nota | Pedido sem item do PCP (`so_separacao`) deixa de ser relido quando sai da etapa 20 (filtro de `atualizar_abertos`) | **Pronta, não aplicada.** O banco monta a fila de releitura, e cada pedido é lido de novo no Omie |
| 2 | **Pedidos perdidos:** entraram na 20 e nunca chegaram ao hub | A leitura é de 30 em 30 min e não vê quem passou no meio | **Pronta, não aplicada.** O registro de etapas do item 4 mostra quem passou pela 20, e a fila busca o pedido que falta |
| 3 | **Pedidos fantasmas:** não existem mais no Omie e seguem na 20 | O faturamento parcial apaga o registro original, e o hub não fecha registro que sumiu | **Pronta, não aplicada.** O registro ganha só uma marca, e uma pessoa confere. O hub não fecha nada sozinho, e erro do Omie nunca conta como "sumiu" |
| 4 | **Fila da Expedição cheia** de propostas antigas e pedidos entregues | Só `pcp_expedicoes.status = 'entregue'` tira da fila, e ninguém usa essa tabela | Tirar as etapas 00 e 70 da fila, lendo de `crm_vendas` |
| 5 | **Corrimão não reconhecido** | O Omie vende `VPP-1697`, `VPP-1877`, `VP-1379` e `VPPU-1879`, da família CORRIMÃOS e sem lista de peças. O `sync-pcp-omie` só traz quem tem lista de peças, e o PCP conhece só os conjuntos | Cadastrar o código vendido e ligar ao conjunto. O PCP confirma qual conjunto vale para cada um |
| 6 | **Quadro não reconhecido** | `pcp_quadro_variante` é uma lista fixa e está incompleta (faltam `VPEL-704b` e `VPEL-708b`) | Usar a família `ELEVADORES/QUADRO DE COMANDOS`. Não confundir com `INOVANCE/QUADRO DE COMANDO`, que são componentes |
| 7 | **Ordem de Serviço desatualizada** | `sync-pcp-os` não tem agendamento | Criar o agendamento |
| 8 | **Avisos de prazo falsos** | `alerta-pcp-prazos` olha só o hub: sem ordem ou sem despacho registrado, cobra o pedido, mesmo que ele já tenha andado no Omie | **Pronta, não aplicada.** O cálculo passa a olhar também a etapa do Omie. Não depende da correção das etapas |
| 9 | **Pedido sem itens por um tempo** | Os itens são apagados e regravados em duas chamadas; se a segunda falha, o pedido fica vazio até a próxima leitura | Fazer as duas numa transação só |

**Ordem sugerida:** primeiro as que já estão prontas (8, depois 1, 2 e 3), porque a ordem automática nasceria para pedido já entregue. Depois 4, 5, 6, 7 e 9, que ainda não têm correção escrita.

### 6. O que já está pronto, e ainda não existe em produção

Duas partes independentes. Cada passo para o ar pede o seu "Confirmo".

**Parte 1, avisos (falha 8).** Muda `src/pcp-pedido-sla.js`, a função `alerta-pcp-prazos` e dois textos em Emissão de NF: "já passou no Omie" e "conferir: ordem aberta". Não muda o banco. A ordem só é cobrada com o pedido na 20, e o despacho não é cobrado de quem já está em Entrega.

**Parte 2, etapas (falhas 1, 2 e 3).**

| Peça | O que faz |
|---|---|
| Função `sync-pcp-etapas` (nova) | Lê `ListarEtapasPedido` e grava só em `pcp_etapas_omie` |
| Tabela `pcp_etapas_omie` (nova) | Uma linha por mudança de etapa. Reler o mesmo período não duplica |
| Função do banco `pcp_pedidos_fila_releitura` (nova) | Diz quem reler: quem passou pela 20 e não chegou, quem mudou de etapa, quem ainda não foi entregue |
| Função `sync-pcp-pedidos` (muda) | Passa a usar essa fila. Não funciona sem a migration |
| Coluna `pcp_pedidos.sumiu_omie_em` (nova) | Marca o registro que não existe mais no Omie |
| Visão `pcp_pedido_situacao_v` (nova) | Situação em palavras, e a coluna `conferir`: ordem aberta no hub com o pedido já em Faturar ou além, de volta a proposta ou cancelado |

- **Migration:** `20270103100000_pcp_etapas_omie.sql`, com arquivo para desfazer.
- **Ordem para o ar:** migration, `sync-pcp-etapas`, carga inicial, conferência de alguns pedidos no Omie, `sync-pcp-pedidos`, agendamento e merge.
- **Testado:** banco local, funções com um Omie simulado e testes de unidade. **Não testado:** funções publicadas, a tela de Emissão de NF no navegador e o tempo da carga inicial.
- **Para a ordem automática (etapa 3):** a entrada na etapa 20 em `pcp_etapas_omie` é o gatilho.
- **Junto com o PR #1623:** mexem nos mesmos arquivos (`pcp-pedido-sla.js`, `emissao-nf.jsx`, `index.html` e documento 12). Só o índice gerado em `docs/rag` dá conflito: rodar `npm run rag`.

### 7. Troca de número no Omie

- **Parcial:** mesmo número, `codigo_pedido` novo e original apagado. O Omie escreve na observação que a proposta foi gerada a partir de outra, com o número.
- **Cópia:** número novo, com texto escrito à mão dizendo qual pedido atende. Às vezes sem texto nenhum.
- Já existe `vinculoDoPedido` em `sync-vendas-omie/regras.mjs`, que preenche `crm_vendas.numero_origem`. Não cobre todos os casos.
- **Ao detectar:** levar `qc_separacao_itens`, `pcp_ordens.pedido_codigo` e os links para o `codigo_pedido` novo, com registro no histórico. Hoje há marcas de "Peguei" presas em registros antigos. Sem texto de origem, a tela pergunta. Nunca adivinha.

### 8. Ordem de produção do Omie

- Quando nasce de um item, o Omie escreve "Criada automaticamente a partir do item do pedido de venda nº X". Esse texto é o vínculo, mas a minoria das ordens o tem.
- Muitas são abertas e fechadas no mesmo dia, só para registrar a baixa.
- Corrimão, cabos e quadros têm outras numerações, digitadas na observação. Não se achou de onde vêm.
- **Na tela:** o código é o número do pedido de venda. O número da ordem de produção entra como campo, quando existir.

### 9. Baixa de estoque: risco de baixar duas vezes

Há três caminhos hoje:
- (a) concluir a ordem de produção no Omie;
- (b) ajuste manual em lote no Omie;
- (c) botão "baixa" do PCP no hub (`pcp-omie-escrever`, ação `baixa_producao`), que lança saída e entrada como ajuste.

**Regra para as telas novas: só (a).** Desligar (c) para produto que tenha ordem no Omie é uma mudança à parte, com o seu "Confirmo".

### 10. Dados que já estão no banco e fora da tela

- `pcp_pedidos.observacao`: quem separou, data, volumes, entrega e canhoto. Quase todo pedido faturado tem a anotação do almoxarifado. É texto livre: serve para mostrar e conferir, não como gatilho.
- `pcp_pedidos.numero_nf`, `data_faturamento`, `volumes` e `transportadora_nome`.
- `pcp_expedicoes` já tem `data_saida`, `data_entrega`, `comprovante` e `rastreio`.
- `crm_vendas.etapa` e `numero_origem`; `consulta_precos_itens.papel` (venda, faturamento, entrega). `crm_vendas` guarda só a etapa atual, sem histórico.

### 11. Regras para não quebrar

1. Um pedido do Omie é o `codigo_pedido`, nunca o número.
2. Guardar data em UTC e mostrar em Brasília.
3. A leitura de pedidos não roda em fim de semana nem em feriado cadastrado. A ordem automática nasce no dia útil seguinte, e o registro de etapas recupera o intervalo.
4. Nenhum texto gravado pelo hub na observação pode conter a palavra "libera": o CRM lê a data da venda do trecho que a contém.

### 12. Não conferido

Telas com login; se o código publicado é igual ao do repositório; os avisos automáticos configurados no painel do Omie, e se cobrem mudança de etapa; a origem das numerações próprias da oficina.
