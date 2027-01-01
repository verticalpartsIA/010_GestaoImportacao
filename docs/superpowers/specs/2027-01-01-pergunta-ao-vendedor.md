> **Cópia do comentário 4 de 6 da [discussão #1606](https://github.com/verticalpartsIA/010_GestaoImportacao/discussions/1606)**, trazida em 01/01/2027. Situação: Desenhado, sem código. Não descreve o que o hub faz hoje e não autoriza migration, permissão, publicação nem gravação no Omie. **Selo: Herdado**, salvo o que o documento do módulo marcar como Conferido.

## Produção, 4 de 6: a pergunta ao vendedor e a linha "Produção"

Situação em 01/01/2027: **desenhado, sem código.** Nada foi enviado a vendedor e nada mudou no Omie. Entra depois da Fabricação única estar no ar (parte 2E).

**Decidido em 01/01/2027:** dúvida sobre o que foi vendido vai sempre ao vendedor do pedido, por WhatsApp, para que os vendedores aprendam a detalhar o pedido na observação.

Marcas: **[código]** lido no repositório; **[banco]** visto em consulta, só leitura; **[aberto]** falta alguém responder. Os exemplos são inventados.

### 1. O que os pedidos mostram [banco]

- **Corrimão:** nenhum pedido dos últimos três meses diz em quantas peças cortar a linha.
- **Cabo de aço:** poucos dizem os lances, do tipo "5 lances de 40 m".
- **Finalidade:** esse campo já vem no texto que cada vendedor usa, e quase todos o respondem. **O vendedor preenche o que o texto dele pergunta.** O conserto mais forte é pôr a pergunta nesse texto, e não cobrar depois.
- Alguns pedidos não têm vendedor no Omie.
- **Não há um modelo único no Omie.** São pelo menos três textos, e cada vendedor repete quase sempre o mesmo. Não conferido: se alguém tem um modelo configurado dentro do Omie, o que só se vê com login.

### 2. A linha "Produção"

Entra logo abaixo da Finalidade, nas observações do pedido de venda. O vendedor preenche só a do produto vendido.

```
Produção (campo obrigatório)
Corrimão, metros de cada peça: ____ + ____   Emenda: (  )na fábrica (  )no local (  )sem emenda
```
```
Produção (campo obrigatório)
Cabo de aço: (  )cortar em ____ lances de ____ m (  )bobina fechada
```
```
Produção (campo obrigatório)
Quadro: (  )padrão (  )especial: ________   Encoder: (  )AB incremental (  )sen/cos (  )sem   Resgate: (  )sim (  )não
```

| Produto | Por que só isto |
|---|---|
| Corrimão | "25,5 + 25,5" responde quantas peças e de quantos metros de uma vez. A emenda já era escrita à mão em alguns pedidos |
| Cabo de aço em metros | São os dois jeitos que já aparecem. Cabo vendido por peça não precisa da linha |
| Quadro | Potência e tensão já estão no nome do produto. Encoder, resgate e padrão ou especial são o que gera dúvida. **[aberto]** PCP e Engenharia confirmam a lista |
| Só peças | Nada a preencher |

A observação sai no pedido impresso, então o cliente pode ler a linha. Ela não sai na nota.

### 3. O que a tela faz

1. Na conferência da ordem, mostra a observação do vendedor ao lado da pergunta que ela responde. Sem a informação, diz isso com todas as letras.
2. Texto abaixo de `Produção` que fecha com os metros da linha vem preenchido como sugestão. O PCP confere e libera. Nunca libera sozinho.
3. **Perguntar ao vendedor:** a pessoa escolhe o que falta. A mensagem vem pronta e pode ser mudada: número do pedido no Omie, cliente, produto, metros, prazo, o que falta e a linha `Produção` **com espaços em branco**. Nunca com valores de exemplo, porque alguém copiaria. Sem preço e sem contato do cliente.
4. **Abrir no WhatsApp** usa o jeito que o hub já usa em outras telas: link `wa.me` com o texto [código]. Abre no WhatsApp da pessoa, e **ela envia**. O hub grava quem abriu, quando e o que faltava. Como não sabe se foi enviada, diz "Perguntado por", e não "Enviado".
5. A ordem passa a "Esperando o vendedor". Só é liberada depois de passar de novo pela conferência. O estoque dela continua reservado pelo prazo.
6. Quando a observação ou as linhas mudam no Omie, a ordem volta para "A liberar" com o texto novo em destaque. Se ele respondeu só no WhatsApp, a pessoa toca em "Já sei, conferir" e digita.
7. Sem resposta até o dia útil seguinte, sobe na lista, com "Perguntar de novo". Com entrega a 3 dias úteis, avisa também quem faz a gestão.
8. "Está errado" separa dois casos. Falta informação, ou a venda diz outra coisa: **vendedor**. A venda está certa, e a lista de peças não: **Engenharia**.

Pedido com o formulário de quadro respondido mostra as respostas e não pergunta de novo.

**Número do vendedor:** ligar pelo código do vendedor no Omie, não pelo nome, porque há primeiro nome repetido. Precisa de um campo novo no cadastro da pessoa. Sem vendedor, sem número ou com cadastro inativo, a tela oferece "Copiar a mensagem" e avisa que falta o cadastro.

**Aprender, não só responder:** guardar por pedido o que faltou, e mostrar por semana quantos pedidos chegaram completos e o que mais falta. **[aberto]** Quem vê, e se aparece por vendedor: é informação sobre o trabalho de pessoas, e o responsável decide.

**Envio automático**, sem uma pessoa apertar: **[aberto]**. Não assumir. Se vier, só para vendedor, uma vez por pergunta e em horário de trabalho.

### 4. Testes

- Observação com e sem `Produção`; com X maiúsculo, minúsculo e sem marcar.
- Metros que não fecham com a linha.
- Vendedor sem número; pedido sem vendedor; dois cadastros com o mesmo primeiro nome.
- Mensagem com acento e quebra de linha no link.
- Mudança no Omie devolve a ordem para conferir.
- Quem não pode liberar não pergunta.

**Desfazer:** esconder o botão. A ordem volta para "A liberar".
