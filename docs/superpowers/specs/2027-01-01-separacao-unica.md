> **Cópia do comentário 5 de 6 da [discussão #1606](https://github.com/verticalpartsIA/010_GestaoImportacao/discussions/1606)**, trazida em 01/01/2027. Situação: Só desenhadas (etapas 3, 4 e 5), sem código e sem gravação no Omie. Não descreve o que o hub faz hoje e não autoriza migration, permissão, publicação nem gravação no Omie. **Selo: Herdado**, salvo o que o documento do módulo marcar como Conferido.

## Produção, 5 de 6: ordem automática, Separação única e lista única de Pedidos (etapas 3, 4 e 5)

Situação em 01/01/2027: **só desenhadas.** Nenhum código, nenhuma tabela e nenhuma gravação no Omie. A Separação única é construída depois da Fabricação única (PR #1623) estar no ar. Escrita sobre o commit `1a497c7`.

**Onde escrever nos documentos:** só como decisão ou pendência. Nada aqui descreve o que o hub faz hoje.

Marcas: **[código]** lido no repositório; **[banco]** visto em consulta, só leitura; **[Omie]** lido na documentação do Omie ou em pedido aberto só para leitura; **[proposta]** sugestão ainda não confirmada; **[provar]** ninguém viu funcionar; **[aberto]** falta alguém responder. Os números de pedido são inventados.

## Etapa 3: ordem automática (resumo)

- **Gatilho:** a entrada na etapa 20 pelo registro de etapas do Omie (`ListarEtapasPedido`), a cada 10 a 15 minutos com folga de 1 dia. A leitura de 30 em 30 minutos perde pedido que entra e sai da etapa entre duas leituras [banco].
- **Quantidade:** cada linha do pedido, como está no Omie, sem somar (comentário 3, "Metros e quantidades").
- **Uma vez só:** chave única por `codigo_pedido` + item + unidade, em que a unidade é a posição da linha dentro do código. Rodar duas vezes não cria duas ordens. Respeitar as já enviadas pela Separação, como `pcpGerarOpsDoPedido` faz.
- **Quais:** quadro pela família `ELEVADORES/QUADRO DE COMANDOS`; corrimão e corte só depois de combinar com quem produz e de cadastrar os códigos vendidos que o PCP não conhece.
- **Falta informação:** a pergunta vai ao vendedor (comentário 4). Erro na lista de peças continua com a Engenharia.
- **Nasce "a conferir"**, com um clique para liberar. "Algo errado" manda para a Engenharia com motivo.
- **Lista de peças:** cópia da estrutura no momento da liberação, não da criação. Item que não é o do pedido aparece como diferença.
- **Troca de número:** com texto de origem, levar ordem, marcas e links para o novo `codigo_pedido`. Sem texto, perguntar na tela "é o mesmo pedido?". Nunca adivinhar.
- **Pedido cancelado ou sumido do Omie:** a ordem avisa e espera uma pessoa. Não cancela sozinha.
- **Número da ordem do Omie:** ler quando existir o vínculo escrito; senão, campo para digitar.
- **Desfazer:** desligar o agendamento. As ordens criadas ficam, e o botão do PCP continua.
- **Testes:** repetição, pedido parcial, pedido em fim de semana, dois quadros iguais, OS (sincronização hoje sem horário).
- **Antes:** corrigir pedidos congelados e fantasmas (falhas 1 a 4 do comentário 6), senão a ordem nasce para pedido já entregue.

## Etapa 4: Separação única

**Decidido em 01/01/2027: o almoxarifado marca no hub, e o hub escreve a anotação no Omie.** É a escolha do desenho. Não é autorização para gravar no Omie nem para ir ao ar: cada etapa de 4.12 tem o seu "Confirmo".
Construir depois da Fabricação única. Escrita sobre 1a497c7. Nenhuma gravação foi feita no Omie para escrever isto.

### 4.1 O que entrega e o que os números pedem

Uma tela de Separação no lugar de três (Separação, Separação PV QC, Separação FAB QC). Ao fechar os volumes, o pedido fica no Omie igual a como fica hoje quando a pessoa escreve lá.

| Fato | O que muda no desenho |
|---|---|
| A maioria dos pedidos tem um item só, e quase todos têm até três [banco] | O caso comum é pegar um item, pesar e fechar. Tudo na mesma tela |
| Quase todo pedido faturado tem a anotação do almoxarifado no Omie; poucos têm marca no hub [banco] | O hub só é usado se tirar a digitação do Omie. Sem 4.5 funcionando, não lançar |
| A fila da Separação geral foi usada só nas primeiras duas semanas [banco] | Não repetir aquela tela |
| Ela exige endereço em cada item, e quase nenhum código vendido tem endereço no cadastro [código, banco] | **Endereço nunca é obrigatório.** Aparece quando existir |
| O mesmo número pode ter mais de um pedido: entrega parcial [banco] | Chave sempre `codigo_pedido`, nunca o número. Ver 4.3, regra 9 |

**Entram todos os pedidos na etapa 20**, com ou sem fabricação. Se só alguns entrassem, o almoxarifado teria dois jeitos de anotar.

### 4.2 Telas

**Lista:** Para separar, Com falta, Separados. Ordem por prazo. Cada linha: número do Omie, cliente, prazo, itens pegos, quem está com ele. Selo só quando pede algo: "1 falta", "Falta anotar no Omie", "Mudou no Omie".
**Pedido:** blocos "Vai para o cliente" e um "Vai para a oficina" por ordem. Por item: endereço se houver, nome, código, quantidade, **Peguei** e **Não achei**. Abre no celular, um botão por item, 64 px.
**Fechamento, na mesma tela:** aparece quando tudo que é do pedido está pronto. Pede **Volumes** (começa em 1, aceita digitar) e **Peso total em kg** (aceita vírgula, obrigatório). Botão: Fechar os volumes.
**Depois de fechar:** a anotação exatamente como vai ao Omie, o estado dela (4.5), Etiquetas dos volumes e Reabrir.

### 4.3 Situações e regras

| Situação | Quando | O que a tela pede |
|---|---|---|
| Para separar | ninguém pegou nada | Separar |
| Separando | algum item pego | Continuar |
| Com falta | "Não achei" aberto | Ver a falta |
| Espera fabricação | itens do cliente pegos, ordem aberta | Nada do almoxarifado |
| Pronto para fechar | todo item pego **e** toda ordem conferida | Volumes e peso |
| Separado, falta anotar | fechado, Omie ainda não confirmou | Nada. O hub tenta. Pede pessoa só quando o erro não passa sozinho |
| Separado | Omie confirmou | Nada |
| Separado no Omie | saiu de 20 para 50 sem fechamento no hub | Nada. Sem fingir que cada item foi marcado |
| Reaberto | fechado e reaberto | Continuar |

1. **Peguei** grava a quantidade inteira. Menos que isso é "Não achei": quantos pegou, previsão, observação e, se for da oficina, "a montagem para?".
2. Marcar não pergunta nada e tem Desfazer. Depois de fechar os volumes, só com Reabrir.
3. Peça da oficina só é liberada para pegar depois da ordem liberada (comentário 3).
4. Duas pessoas no mesmo pedido: pode. Cada marca guarda quem fez. Não existe mais "assumir": com um item por pedido, trancar atrapalha. O painel de TV mostra quem marcou por último.
5. Duas pessoas no mesmo item: vale a primeira; a segunda vê o nome dela.
6. **Falta:** não fecha os volumes com falta aberta. Entrega parcial é feita no Omie, como hoje (vira outro pedido com o mesmo número), e cada parte fecha a sua. **[aberto]** O almoxarifado confirma se é assim que separa um parcial.
7. Estoque reservado por prazo: a peça livre fica com o pedido que entrega antes. O saldo do Omie só baixa na nota ou na ordem concluída, então desconta o que já foi pego e ainda não baixou.
8. Mesmo código em duas linhas do pedido: uma linha só na separação, com a soma. Corrimão e corte **não**: cada linha é uma ordem, sem somar (comentário 3).
9. Mesmo número em mais de um pedido: o código continua sendo o número do Omie, com "parcial 1", "parcial 2" ao lado, tirado de `cabecalho.sequencial` [Omie]. O sync de hoje não guarda esse campo: acrescentar.
10. Miúdos agrupados em "caixa do quadro", um botão só, com a lista dentro. **[aberto]** Almoxarifado e Engenharia dizem o que é miudeza e qual lista de peças vale (`pcp_ordem_materiais` ou os componentes do cadastro).
11. Peso e volume fora do comum não travam (há pedidos reais com centenas de volumes). Acima de 100 volumes ou 2.000 kg, a tela repete o número antes de fechar **[proposta]**.
12. **Faturar só depois da fabricação (decidido em 01/01/2027).** Enquanto houver fabricação aberta, o pedido fica na etapa 20, Separar Estoque / Produção. Os caminhos que furariam isso, todos fechados no servidor:

| Caminho | O que impede |
|---|---|
| Fechar volumes com ordem aberta | `separacao_fechar` recusa, mesmo que a tela deixe |
| Produto fabricado **sem ordem** no hub (hoje é o caso da maioria dos corrimãos, que o PCP não reconhece) | recusa com "Falta gerar a ordem". O PCP pode marcar "não precisa fabricar", com motivo |
| Ordem cancelada contada como pronta | cancelada não vale como feita: exige outra ordem ou "não precisa fabricar" |
| Reabrir a ordem depois dos volumes fechados | a separação reabre junto e o pedido volta para 20 (4.7). Com nota emitida, recusa |
| Ordem nova ou item fabricado que entra depois | idem, por 4.8, com o toque de uma pessoa |
| Anotação esperando na fila enquanto a ordem reabre | o envio confere as ordens de novo na hora (4.5, passo 2) |
| "Tentar agora" e "Já escrevi no Omie" | passam pela mesma conferência |
| Concluir pelo aplicativo do celular | usa a mesma função, ou sai (4.9) |
| Alguém passa para 50 direto no Omie | o hub não tem como impedir. Mostra "Em Faturar com fabricação aberta" em Pedidos e na Emissão de NF, e avisa quem confere. Não devolve sozinho |

### 4.4 A anotação

Os dois formatos usados hoje nas anotações [banco]; o primeiro é o mais comum:

```
ALMOX: Separado e movido p/ "faturar" por NOME - 3 Volumes, Peso: 41Kg - 04/01/27 10:32
ALMOX: Separado (NOME1) e movido p/ "conferente" - NOME2 - 3 Volumes, Peso: 35Kg - 04/01/27 10:00
```

O hub escreve sempre uma destas:

| Caso | Texto |
|---|---|
| Quem fechou foi quem pegou tudo | `ALMOX: Separado e movido p/ "faturar" por NOME - 3 Volumes, Peso: 41Kg - 04/01/27 10:32` |
| Outra pessoa pegou itens | `ALMOX: Separado (NOME1, NOME2) e movido p/ "faturar" por NOME3 - 1 Volume, Peso: 0,4Kg - ...` |
| Reabriu depois de anotado | `ALMOX: Separação reaberta por NOME - 04/01/27 11:05` |

- **Nome sempre do login de quem marcou**, primeiro nome do cadastro. Ninguém escolhe nem digita nome alheio. Login coletivo aparece como é: resolver dando login a cada pessoa, não inventando nome.
- Data e hora de Brasília, do momento em que a pessoa fechou, não do envio.
- Peso com vírgula, sem ponto de milhar. "1 Volume", "2 Volumes".
- **Nunca usar a palavra "libera" na anotação.** O CRM lê a data da venda no primeiro trecho da observação que contém "libera" (`sync-vendas-omie/regras.mjs`, `dataLiberacao`) [código]. Uma anotação nossa com essa palavra mudaria a data da venda e a meta.
- **Onde entra:** se a primeira linha é uma etiqueta entre asteriscos (`*URGENTE*`, `*BALCÃO*`, `*COMUM*`...), logo abaixo dela; senão, no alto [Omie, pedidos reais].
- "Conferente" é uma segunda pessoa que confere antes de mandar faturar, em parte dos pedidos. Aqui quem fecha os volumes é quem confere, e o nome dos dois sai na linha. **[aberto]** O almoxarifado diz se isso basta ou se quer a conferência como passo.

### 4.5 Como o hub escreve no Omie

**O que se sabe [Omie]:** `produtos/pedido` tem `AlterarPedidoVenda` e `TrocarEtapaPedido`. O primeiro acha o pedido por `codigo_pedido`, recusa a tag `numero_pedido`, não tem campo obrigatório e aceita `cabecalho.etapa` "50". Inclusão e alteração não podem correr ao mesmo tempo. Não li na documentação: o que acontece com campo não enviado, o tamanho máximo de `obs_venda` e os parâmetros de `TrocarEtapaPedido`. Tudo isso é **[provar]**.

**O que muda no pedido, e só isso:**

| Campo | Valor | Hoje |
|---|---|---|
| `observacoes.obs_venda` | o texto inteiro que já existe, com a linha nova | digitado |
| `frete.quantidade_volumes` | volumes | preenchido à mão, quase sempre igual ao texto |
| `frete.peso_bruto` e `peso_liquido` | peso | bruto quase sempre preenchido; no pedido aberto para conferência, os dois iguais |
| `frete.especie_volumes` | fica como está; vazio vira "VOLUMES" | idem |
| `cabecalho.etapa` | 50 | arrastado à mão |

**Uma chamada só, com tudo**, para nunca existir etapa 50 sem anotação. Se o teste mostrar que a etapa não vai junto: primeiro a anotação, depois `TrocarEtapaPedido`, cada uma podendo repetir sozinha.

**Passos de cada envio:**
1. `ConsultarPedido`. Guardar a resposta inteira (é a cópia para desfazer).
2. Parar e pedir pessoa se: alguma ordem do pedido não está conferida, cancelado, faturado, etapa diferente de 20 ou 50, ou pedido não encontrado.
3. **Já anotado?** Se a linha exata, congelada no fechamento, já está lá e a etapa é 50, marcar enviado e sair. É o que impede anotar duas vezes: `AlterarPedidoVenda` não tem chave de repetição como o ajuste de estoque.
4. Outra pessoa já escreveu uma linha `ALMOX: ... Separado` que não é nossa: não escrever por cima. Marcar "já anotado à mão" e mostrar.
5. Montar o texto: decodificar o que a leitura traz codificado (`&quot;` vira aspas, `&amp;` vira &) e a quebra de linha, que chega como `|`. **Gravar do jeito que foi lido estragaria a observação.** Como a quebra deve voltar é **[provar]**.
6. Mandar só `codigo_pedido` e os campos da tabela. Atenção a `cabecalho.bloqueado`: a documentação diz que sem valor fica "N"; mandar sempre o valor lido. Não mandar `det`.
7. Ler de novo **depois de 60 segundos** (o Omie recusa a mesma consulta antes disso) e comparar campo a campo com a cópia. Diferença fora da tabela: desligar o envio para todos, avisar e mostrar o que mudou.

**Corrida com gente:** `infoCadastro.dAlt`, `hAlt` e `uAlt` dizem a última alteração. Ler logo antes de gravar e gravar em seguida, sem nada no meio. Se na leitura de conferência a observação não tiver um trecho que existia na cópia, alguém gravou junto: recolocar o trecho **não** é automático, vai para uma pessoa com os dois textos lado a lado.

**No registro do Omie quem aparece é a integração**, não a pessoa. O nome da pessoa fica na linha e no histórico do hub.

### 4.6 Quando o Omie recusa ou está fora

A separação vale no hub desde o clique. Ninguém refaz nada, e ninguém escreve lá à mão enquanto o hub tenta.

| O que aconteceu | O hub faz | A pessoa vê |
|---|---|---|
| Não respondeu, erro 5xx, sem internet | tenta em 1, 5, 15 e 30 min, depois de hora em hora | "Ainda não foi para o Omie. O hub tenta de novo sozinho" e Tentar agora |
| "Consumo redundante" ou "já existe uma requisição" | espera o tempo que o Omie diz; nada foi gravado | nada |
| Passou do tempo depois de enviar | **não sabe se gravou**: volta ao passo 1, e o passo 3 decide | igual ao primeiro caso |
| Método bloqueado (10 erros seguidos bloqueiam por 30 min) | para a fila inteira por 30 min; não insiste pedido a pedido | igual ao primeiro caso |
| Recusou com motivo (campo inválido, texto grande demais) | não tenta de novo | "O Omie recusou", o motivo, Copiar a anotação, Já escrevi no Omie |
| Cancelado, faturado ou em outra etapa | não escreve | o que houve e o que fazer (4.8) |
| Chave do Omie inválida | para tudo e avisa os administradores | igual ao primeiro caso |

- Passou de 1 hora em horário de trabalho sem anotar: um aviso só, para quem lidera o almoxarifado, com a lista. Não um por pedido.
- Passou de 4 horas: a tela oferece **Copiar a anotação**. Quem escrever à mão toca em "Já escrevi no Omie", e o hub sai da frente depois de conferir na leitura seguinte.
- A Expedição e a Emissão de NF mostram "falta anotar no Omie" nesses pedidos, porque o Fiscal não os vê em Faturar.
- Fila um por vez, mais antigo primeiro. Um pedido com erro não segura os outros.

### 4.7 Desfazer

| Momento | O que acontece |
|---|---|
| Item marcado, volumes abertos | Desfazer: volta para a lista. Nada vai ao Omie, porque nada foi |
| Volumes fechados, ainda na fila | Reabrir: tira da fila. O Omie nunca soube |
| Na hora do envio | espera terminar, depois segue a linha de baixo |
| Anotado, sem nota | Reabrir: o hub **acrescenta** "Separação reaberta por NOME" e volta a etapa para 20. Nunca apaga a linha anterior: é registro, e pode haver texto de outros em volta. Volumes e peso ficam até o próximo fechamento, que grava os novos |
| Anotado, e a etapa já não é 50 | não mexe; diz onde está |
| Nota emitida | não reabre: "A nota já saiu. Fale com o Fiscal" |

Reabrir e fechar de novo gera uma linha nova por cima. As duas ficam, na ordem certa. Reabrir pede motivo curto **[proposta]**, guardado só no hub.

### 4.8 Quando o pedido muda no Omie depois

O sync apaga e regrava as linhas do pedido a cada leitura [código]. Por isso a marca guarda código e quantidade próprios, e **não** aponta para a linha. Ao fechar, guardar a lista fechada (código e quantidade), para comparar depois.

| Mudou no Omie | Antes de fechar | Depois de fechar, sem nota |
|---|---|---|
| Quantidade subiu | o pego continua valendo; botão "Peguei mais 2" | "Mudou no Omie": reabre só com um toque da pessoa |
| Quantidade caiu | "Devolva 2 para a prateleira", com botão Devolvi | igual |
| Item saiu | some da lista; se já foi pego, pede devolução | igual |
| Item novo | entra como falta pegar | igual |
| Trocou a peça por outra | uma saída e uma entrada, como acima | igual |
| Prazo | só reordena | nada |
| Cancelado | sai da lista; se algo foi pego, "Devolva tudo" com a lista | igual, e tira da fila de envio |
| Trocou de número (outro `codigo_pedido`) | com o texto de origem, as marcas acompanham; sem texto, pergunta "é o mesmo pedido?" (etapa 3, acima) | igual; não anota de novo se a linha veio junto |
| Virou parcial | cada parte é um pedido; a pessoa diz a qual parte pertence o que já foi pego | igual |
| Alguém passou para 50 à mão | vira "Separado no Omie" | normal |
| Alguém voltou para 20 à mão | nada | "Voltou para Separar no Omie": pergunta se reabre. Não empurra para 50 de novo |
| Faturado antes de fechar | sai da lista; mostra que faltou marcar | nada |

O hub nunca reabre, devolve ou anota sozinho por causa de uma mudança. Ele avisa e a pessoa toca.
**Pré-requisito:** hoje o pedido só de peças deixa de ser relido quando sai da etapa 20 (`so_separacao`, falha 1 do comentário 6). Sem corrigir isso, a coluna da direita não funciona para a maioria dos pedidos.

### 4.9 Banco

Nada é apagado. Tudo nasce fechado: RLS sem política, acesso só por função.

```sql
-- o que foi pego
create table public.separacao_marcas (
  codigo_pedido bigint not null,
  ordem_id uuid references public.pcp_ordens(id),   -- nulo: vai para o cliente
  codigo text not null,                              -- MAIÚSCULAS
  qtd_pega numeric not null default 0 check (qtd_pega >= 0),
  endereco text,                                     -- opcional
  falta_qtd numeric, falta_prev date, falta_para boolean, falta_obs text,
  por text not null, em timestamptz not null default now()
);
create unique index on public.separacao_marcas
  (codigo_pedido, codigo, coalesce(ordem_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- fechamento, na tabela que o painel de TV já lê
alter table public.estoque_separacoes
  add column if not exists volumes int check (volumes > 0),
  add column if not exists peso_kg numeric check (peso_kg > 0),
  add column if not exists lista_fechada jsonb,
  add column if not exists fechamento int not null default 0;   -- sobe a cada fechamento

-- o que foi e o que falta ir ao Omie
create table public.separacao_omie_envios (
  id uuid primary key default gen_random_uuid(),
  codigo_pedido bigint not null,
  fechamento int not null,
  tipo text not null check (tipo in ('separado', 'reaberto')),
  linha text not null,                               -- congelada no clique
  status text not null default 'pendente' check (status in
    ('pendente', 'enviando', 'enviado', 'simulado', 'pessoa', 'a_mao', 'cancelado')),
  tentativas int not null default 0, proxima_em timestamptz not null default now(),
  antes jsonb, enviado jsonb, depois jsonb, erro text,
  por text not null, criado_em timestamptz not null default now(), enviado_em timestamptz,
  unique (codigo_pedido, fechamento, tipo)
);
-- liga e desliga sem publicar código
create table public.separacao_omie_config (
  id boolean primary key default true check (id),
  modo text not null default 'desligado' check (modo in ('desligado', 'simular', 'so_lista', 'ligado')),
  pedidos_teste bigint[] not null default '{}'
);
```

- Histórico: usar `estoque_separacao_hist` (já é imutável), acrescentando as ações novas na regra da coluna.
- `estoque_separacoes.status = 'separado'` passa a significar volumes fechados. Um gatilho já lança a transferência para a expedição quando o status muda, lendo `estoque_separacao_itens` [código]: fazê-lo ler as marcas novas, só as que têm endereço, e desfazer ao reabrir. Testar com banco simulado.
- Copiar as marcas de `qc_separacao_itens` (sem quantidade nem ordem): entram como quantidade inteira do pedido, com o nome e a data originais, e "trazido da tela antiga". Dois quadros iguais no mesmo pedido: a marca antiga não diz qual; vai para o bloco do cliente se o item é do pedido, e pergunta se for da oficina.
- **Fila própria**, separada de `pcp_omie_fila`. Aproveitar dela só o padrão: gravar antes de chamar, simular, repetir.

| Função | Quem chama | Checa no servidor |
|---|---|---|
| `separacao_lista(filtros)`, `separacao_pedido(codigo_pedido)` | hub | usuário ativo, ver |
| `separacao_pegar(pedido, ordem, codigo, qtd)` | hub | separar; etapa 20; ordem liberada; não passa do pedido; volumes abertos |
| `separacao_soltar(...)`, `separacao_falta(...)` | hub | separar; volumes abertos |
| `separacao_fechar(pedido, volumes, peso, versao)` | hub | separar; regra "Pronto para fechar" e toda a tabela da regra 12; `versao` é a da lista que a pessoa viu: se mudou, recusa e mostra |
| `separacao_reabrir(pedido, motivo)` | hub | separar; sem nota |
| `separacao_omie_ja_escrevi(envio)` | hub | separar |
| `separacao-omie-enviar` (edge function) | agendamento de 1 em 1 min e logo após fechar | **só o servidor**. Não recebe texto, nome nem pedido do navegador: lê da fila |

Nome e linha são montados no banco, a partir do login. Fechar duas vezes seguidas devolve o mesmo fechamento.

**Aplicativo do celular (VP Estoque):** usa `estoque_separacao_chamar` e exige endereço. Passar "separar" e "concluir" dele para as funções novas, ou tirar a fila de lá. Dois lugares gravando em tabelas diferentes não pode. **[aberto]** O responsável diz se o almoxarifado ainda usa a separação do aplicativo; o banco mostra uso mínimo.

### 4.10 Prova com um pedido de teste, antes de qualquer pedido real

Só com o "Confirmo" do responsável para **aquele** pedido, criado por uma pessoa no Omie para isso e excluído depois. Ele precisa ter: 2 itens, um deles com observação; etiqueta entre asteriscos; observação com acento, aspas, & e 5 linhas; transportadora; 2 parcelas; categoria e vendedor.

| Nº | Provar | Se falhar |
|---|---|---|
| 1 | Campo não enviado fica como estava (comparar as duas leituras inteiras) | mandar os blocos `cabecalho` e `frete` completos como lidos, e repetir |
| 2 | Itens, impostos, preços, parcelas e **reserva de estoque** (`det[].produto.reservado`) iguais | **parar**: o hub fica em "copiar e colar" |
| 3 | Aspas, &, acento e quebras de linha voltam iguais | acertar o passo 5 |
| 4 | Etapa 50 vai na mesma chamada | usar `TrocarEtapaPedido` |
| 5 | Voltar de 50 para 20 | Reabrir só anota, e a pessoa arrasta o pedido |
| 6 | Enviar duas vezes não repete a linha | rever o passo 3 |
| 7 | Tamanho: texto de 1.200 caracteres (pouco acima do maior lido) | descobrir o limite e recusar antes de enviar |
| 8 | Volumes e peso saem na nota | o Fiscal confere na prévia, sem emitir |
| 9 | Pessoa com o pedido aberto na tela do Omie, salvando depois do hub | se ela apagar a linha, o hub percebe na conferência e avisa |
| 10 | O CRM continua com a mesma data da venda | rever 4.4 |

### 4.11 Permissões, endereços, arquivos e testes

**Permissões [proposta]:** `separacao.ver` e `separacao.editar` hoje significam ver e gerar os links da TV [código]. Não reaproveitar. Criar:

| Ação | Permissão |
|---|---|
| Ver a lista | `separacao.ver`, e quem já vê as telas de quadro |
| Pegar, falta, fechar, reabrir, "já escrevi" | **`separacao.separar` (nova)** |
| Ligar e desligar o envio ao Omie | só Administrador |
| Enviar para Corte e Corrimão | `separacao.enviar_fabricacao` (já existe) |

**Decidido em 01/01/2027: `separar` vai para quatro pessoas, as que já assinam as anotações no Omie hoje** (os nomes não ficam no repositório). Os demais logins só consultam. Administrador passa sempre, pela regra do hub. Logins coletivos não recebem: a linha sai com o nome de quem marcou. Dar junto `separacao.ver`, conferindo quem ainda não tem. Conceder só no 4E, com o "Confirmo", mostrando antes quem deixa de marcar.

**Continuam:** painel de TV e SLA com os mesmos links, previsão e estoque real, enviar para Corte e Corrimão, etiqueta AGUARDA, impressão das listas. `/logistica/separacao` é o endereço; os dois de quadro abrem a mesma lista com filtro.

**Arquivos:** novos `separacao-unica.jsx`, `separacao-store.js`, `separacao-regras.js` (situações, texto da anotação, comparação de mudança; puro) e `supabase/functions/separacao-omie-enviar/` com `texto.mjs` (decodificar, achar a linha, inserir). Mudam `shell.jsx`, `router.js`, `app.jsx`, `index.html`, `colaboradores-admin-store.js` e o sync de pedidos (`sequencial`). Ficam sem uso, sem apagar: `separacao.jsx` (menos a parte da TV) e `quadros-separacao.jsx`.

**Testes de unidade:** os três textos de 4.4, com vírgula, singular e dois nomes; a anotação nunca contém "libera"; etiqueta na primeira linha com 1 ou 3 asteriscos; observação vazia; `&quot;`, `&amp;` e linha em branco; repetir não duplica; linha de outra pessoa não é tocada; `dataLiberacao` dá o mesmo resultado antes e depois, nas observações reais (rodar só no computador de quem testa, sem levar para o repositório); cada linha da tabela de 4.8.
**Banco:** sem login não marca; nome do login mesmo se o navegador mandar outro; não passa do pedido; versão velha não fecha; fechar duas vezes; reabrir com nota recusa; a edge function recusa chamada do navegador.
**Omie falso (respostas gravadas à mão):** cada linha de 4.6, inclusive "passou do tempo mas gravou".
**Navegador:** pedido de um item do início ao fim; 12 itens com quadro; falta; Omie fora e volta; mudou no Omie; 390 px; só teclado.
**Com gente:** um dia ao lado do almoxarifado, com a balança e a luva.

### 4.12 Ordem de construção

Antes: corrigir os pedidos congelados (falha 1 do comentário 6) e a Fabricação única no ar.

| Parte | O que vai ao ar | Omie | Desfazer |
|---|---|---|---|
| 4A | tabelas e funções | nada | retirar as funções |
| 4B | tela nova fora do menu, envio em `simular` | **nada**: mostra o que mandaria. Comparar com o que a pessoa escreveu lá, por uma semana | reverter o merge |
| 4C | prova de 4.10 | **grava em um pedido de teste** | excluir o pedido |
| 4D | `so_lista`: dois ou três pedidos reais escolhidos, com alguém olhando o Omie | **grava nesses** | desligar a chave; corrigir à mão com a cópia `antes` |
| 4E | menu, permissões, telas antigas saem, `ligado` | **grava em todos** | `desligado`: a tela passa a oferecer Copiar a anotação. As marcas ficam |

Cada linha com "grava" tem o seu "Confirmo". **Se a prova falhar no item 2, o passo ainda serve:** o hub monta a linha, a pessoa copia e cola, e digita volumes e peso no Omie. Perde metade do ganho; dizer isso ao responsável antes de seguir.
No dia da virada, pedidos já em 50 ficam como estão. Os de 20 começam do zero no hub, menos os que trouxerem marca da tela antiga.

## Etapa 5: lista única de Pedidos (resumo)

- Uma lista com ordem, separação, fabricação e entrega por pedido, e **uma** próxima ação. Sai Pedidos com Quadro e a aba Pedidos para Produzir.
- Nota, saída e canhoto lidos do Omie. Romaneio, transportadora, rastreio e planilha continuam na Expedição.
- O pedido sai da lista com o canhoto, ou com a etapa de entrega do Omie. Faturamento parcial não arquiva o pedido inteiro (falha de hoje [código, doc 14]).
- Planejamento e Controle vão para Relatórios; Nova ordem avulsa vai para Fabricação. `/logistica/pcp/<aba>` redireciona.
- Os links públicos dos gestores continuam com o mesmo token e o mesmo conteúdo.
- **Desfazer:** reverter o merge; nenhuma tabela nova.
