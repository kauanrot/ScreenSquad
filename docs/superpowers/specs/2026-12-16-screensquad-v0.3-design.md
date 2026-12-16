# ScreenSquad v0.3 — tela cheia e qualidade da tela

Aprovado pelo usuario em 2026-12-16 (esboco mostrado na conversa).

## Por que

O usuario quer assistir a tela de um amigo ocupando o monitor inteiro, com os controles flutuando por cima (como no Discord), e quer escolher a qualidade da tela que compartilha, com a imagem ficando boa de verdade. Continua leve: sem bibliotecas novas.

## Objetivos

1. **Tela cheia.** Cada quadro tem um botao de tela cheia (aparece ao passar o mouse). Clicar poe aquele video no monitor inteiro (tela cheia de verdade do Windows): somem a grade, o topo com o codigo e a barra de baixo. Os controles viram uma barra pequena flutuando no rodape da imagem: microfone, camera, tela, sair da tela cheia, sair da sala. A barra some apos 3 s sem mexer o mouse e volta ao mexer. Esc sai da tela cheia. No canto, um selo com quem compartilha e a qualidade ("Caio · 1080p 60") quando o quadro mostra uma tela.
2. **Qualidade da tela.** No seletor de tela, uma linha "Qualidade" com 720p 30, 720p 60, 1080p 30 e 1080p 60, e embaixo quanto de upload gasta por amigo assistindo. Quem compartilha escolhe e vale para todos. O app lembra a ultima escolha; a primeira vez e 1080p 30.
3. **Imagem boa de verdade.** A captura segue a resolucao e o fps escolhidos, e o envio ganha o limite de bitrate da opcao (hoje nao ha limite definido e o WebRTC usa um baixo, por isso a imagem borra). Em 60 fps o envio prefere manter o fps quando a rede aperta.

## Nao objetivos

- Mudar o resto do visual (cores, tela de inicio).
- Qualidade escolhida por quem assiste, ou mais de uma qualidade ao mesmo tempo (simulcast).
- Resolver o eco do som do PC no Windows 10 (fica para depois).

## Anti-objetivos

- App pesado: nada de biblioteca de UI ou de video.
- Escolher 1080p 60 e a imagem continuar borrada.

## Valores

| Opcao | Captura | fps | maxBitrate | Texto de upload |
|---|---|---|---|---|
| `720p30` | 1280x720 | 30 | 2 500 000 | cerca de 2,5 Mbps |
| `720p60` | 1280x720 | 60 | 4 000 000 | cerca de 4 Mbps |
| `1080p30` | 1920x1080 | 30 | 5 000 000 | cerca de 5 Mbps |
| `1080p60` | 1920x1080 | 60 | 8 000 000 | cerca de 8 Mbps |

Texto abaixo das opcoes: "Usa cerca de N Mbps de upload para cada amigo assistindo." `degradationPreference`: `maintain-framerate` em 60 fps, `balanced` em 30 fps.

## Abordagens

- **Escolhida: um modulo `qualidade.js` com as quatro opcoes + parametros no envio (`setParameters`).** A captura pede o tamanho/fps da opcao e cada conexao recebe `maxBitrate`, `maxFramerate` e `degradationPreference`. Simples e cobre o borrado.
- Simulcast (varias qualidades e cada um recebe a sua): mais upload e mais codigo; o usuario quer que quem compartilha escolha.
- Ajuste automatico de qualidade pela rede: o WebRTC ja baixa sozinho quando a rede nao aguenta; uma escolha manual e o que foi pedido.

## Decisoes do builder (calls do Claude)

- Clicar numa fonte continua compartilhando na hora (sem botao "Compartilhar" extra): a qualidade e escolhida antes de clicar.
- A qualidade vai junto no estado que ja e mandado aos outros (`estado.qualidade`), para o selo da tela cheia.
- Os parametros de envio sao aplicados tambem quando a conexao fica `connected`, porque antes da negociacao o navegador pode recusar (`setParameters`); assim quem entra depois recebe a qualidade certa.
- Tela cheia usa `requestFullscreen()` na secao da sala; a classe `tela-cheia` esconde topo, barra e os outros quadros.
