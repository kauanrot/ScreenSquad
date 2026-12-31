# ScreenSquad v0.5.1 — design

Aprovado pelo usuario em 2026-12-31, depois de recusar uma versao em tons pastel ("o aplicativo e uma coisa mais agressiva"). Duas partes: visual novo e editar o perfil sem sair da chamada.

## Visual
Paineis flutuantes em preto, branco e vermelho, tirados da foto do carro. Substitui as cores e os botoes redondos da v0.5; o resto dela continua (imagem grande na janela toda, miniaturas a esquerda, tudo some em 3 s, as 20 cores, animacoes discretas).

| Uso | Valor |
|---|---|
| Fundo / paineis soltos | `#0B0B0C` / `#0D0D0E` |
| Superficies | `#1D1D1F`, `#333336` |
| Texto / secundario | `#F5F5F5` / `#BDBDC0` |
| Botao principal e sair | `#D9161F`, letra branca |
| Contorno de quem fala | `#FF2A33`, por dentro do quadro |
| Botao ligado | fundo `#F5F5F5`, icone `#0B0B0C` |

- **Entrada:** foto na janela toda e um cartao de vidro a esquerda (436 px).
- **Sala:** a mesma foto desfocada atras dos quadros; uma barra so de botoes embaixo, no meio. Com alguem grande, a barra vai para a direita. O nome de cada um fica numa etiqueta escura; quem compartilha a tela leva "Ao vivo" com a qualidade.
- **Membros:** capa com a foto e o servidor; eu em cima, depois quem esta na sala e quem esta fora, cada um na sua cor e com o que esta fazendo.

**Peso:** nada e desfocado ao vivo na sala. O fundo ja vem pronto (`img/sala.jpg`, ou gerado uma vez da imagem que a pessoa escolheu). O desfoque do CSS so existe no cartao da entrada, onde atras dele ha uma imagem parada; um teste confere isso.

## Perfil dentro da chamada
- **Membros > Editar perfil** abre foto, nome e cor num painel por cima da sala. Chave, animacoes e imagem de fundo continuam so na tela inicial.
- Salvar muda o proprio quadro na hora e grava pela conversa a parte de sempre. O servidor atualiza quem esta na sala e manda `servidor` com o nome, a foto e a cor de cada membro; os amigos trocam o quadro sem ninguem sair.
- Quem entrar depois ja recebe o perfil novo.
- Volume de cada amigo e salvo pelo identificador: mudar de nome nao perde.
- App 0.5 ou mais antigo continua funcionando; so ve a mudanca no quadro quando entrar de novo.
- Voltar, Esc, Membros e Volume fecham o painel sem salvar. Se a conexao cair, o perfil e enviado na volta.

## Animacoes
Pedido do usuario em 2026-12-31: mais animacoes, mais fluidas, e ja ligadas depois de atualizar. Valem mesmo com os "Efeitos de animacao" do Windows desligados; so nao para quem desmarcou a caixinha **Animacoes do app** (a escolha continua).

- **Entre as telas de entrada:** o cartao fica parado; o conteudo sai para um lado e o novo chega do outro (ao voltar, ao contrario), um item pouco depois do outro.
- **Entrar no servidor:** a foto avanca e some, o cartao sai, os quadros sobem um depois do outro e a barra vem de baixo. Sair faz o contrario.
- **Na sala:** quem chega cresce com um leve pulo; quem sai encolhe; os outros deslizam. A imagem grande nasce do quadro. O contorno de quem fala acende macio.
- **Paineis, janelas e botoes:** crescem do botao que abriu; o icone responde ao mouse.

A tela nova recebe clique desde o comeco e outra troca no meio encerra a anterior. So posicao, tamanho e opacidade, uma vez por acao: nada se repete durante o jogo.

## Trocar de tela sem parar
Pedido do usuario em 2026-12-31. Botao direito no botao Tela ou no proprio quadro, enquanto compartilha: **Trocar de tela** e **Parar de compartilhar**. A nova entra no mesmo canal (`replaceTrack`), entao os amigos nao perdem a imagem grande nem veem o compartilhamento parar. Cancelar, ou a nova falhar, deixa a de antes no ar. O som acompanha a nova escolha.

## Cartao da entrada
Pedido do usuario em 2026-12-31 (previa B): o cartao tem a altura do conteudo, encostado embaixo, em todas as telas de entrada. Na inicial, os amigos do servidor aparecem na lista (quem esta la primeiro, os de fora apagados); sozinho ou sem conexao, a lista some. Com muitos membros a lista rola e o botao Entrar continua a vista. Entre telas, a altura do cartao acompanha a troca.

## Novidades da versao
Pedido do usuario em 2026-12-31. Na primeira abertura depois de atualizar, um quadro pequeno embaixo, a direita, conta o que mudou e some em 15 segundos (o tempo para com o mouse em cima ou o app escondido). Aparece uma vez por versao, nunca para quem acabou de instalar, e fecha ao entrar na sala.
