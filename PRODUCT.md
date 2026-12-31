# ScreenSquad — produto

## O que e
Um programa para Windows, bem simples, para um grupo pequeno de amigos (2 a 5) se ver e se ouvir enquanto joga, cada um na sua casa.

## Cenario tipico
Estamos jogando e alguem fala "compartilha a tela ai". Cada um abre o ScreenSquad e clica em **Entrar no servidor**; quem quiser compartilha e os outros assistem. As vezes alguem liga a camera ou o microfone. So isso.

## Como se usa
1. Abre o app; na primeira vez diz o nome e, se quiser, escolhe uma foto.
2. **Criar servidor**: escolhe nome e cor e ganha um codigo que nao muda (ex.: `K7P2Q-XM4RT`), com botao de copiar.
3. Cada amigo cola o codigo uma vez; depois e so **Entrar no servidor**.
4. Na sala: um quadro por pessoa, barra com microfone, camera, compartilhar tela e sair. Clicar num quadro amplia para assistir.

## O que NAO e (anti-objetivos)
- Sem e-mail, senha ou lista de amigos. O perfil (v0.5) e so nome, foto e cor, provado por uma chave guardada no PC.
- Um servidor fixo por pessoa, so para o grupo se encontrar. Sem canais, cargos ou lista de servidores estilo Discord, sem chat de texto, sem historico.
- Sem registro do que aconteceu: ninguem guarda quem falou, compartilhou ou entrou com quem. Fica guardado o perfil (nome, foto e ultimo uso), o servidor fixo (nome, cor, codigo, dono e membros) e quem usou em cada dia, ate o resumo ir para o dono do app.
Se uma ideia puxar o projeto nessa direcao, ela fica de fora.

## Versoes
- **v0.1** — funciona no PC do usuario: servidor local, duas janelas do app se conectando com microfone, camera e tela (com som do PC).
- **v0.2** — servidor hospedado na Cloudflare (Workers, gratis, WSS, sempre no ar), TURN da Cloudflare para conexoes entre casas e instalador `.exe` para testar com um amigo em outra casa.
- **v0.3** — tela cheia com controles flutuando por cima e escolha da qualidade da tela (720p/1080p, 30/60 fps) por quem compartilha.
- **v0.4** (lancada em 2026-12-16) — pedidos do usuario em 2026-12-16:
  - **Tela fluida jogando** (feito: prioridade na placa de video enquanto compartilha, `app/prioridade.js`). Com um jogo aberto a tela compartilhada cai para ~10 fps ou menos, mesmo em 1080p 60. Primeiro medir com o jogo aberto (fps e `qualityLimitationReason` do WebRTC); suspeitos: o app em segundo plano sendo freado pelo Chromium (falta `backgroundThrottling: false` e as opcoes de nao frear janela escondida), o jogo disputando a placa de video com a captura e o H.264, e jogo em tela cheia exclusiva (testar "janela sem bordas").
  - **Volume da tela por quem assiste** (feito junto com o volume da voz: botao no quadro de cada amigo, salvo pelo apelido). Cada pessoa que assiste ajusta (e pode zerar) o volume do som da tela de quem compartilha, so para ela.
  - **Som so do aplicativo compartilhado** (feito: `app/nativo/som-programa.exe` captura o som do programa da janela, `app/som-programa.js` e `app/renderer/js/som-programa.js` levam para a chamada; so Windows 11). Ao escolher uma janela (Valorant, navegador), mandar so o som daquele programa, e nao o do PC inteiro; tela inteira continua com o som do PC. Precisa da captura de som por programa do Windows (so Windows 11) via modulo nativo, porque o Chromium nao captura som de janela. Resolve tambem o eco do Discord.
  - **Atalho para compartilhar a tela** (feito junto com mutar e apertar para falar: painel "Atalhos" na sala, nenhum atalho vem pronto, tela fixa escolhida no painel com a Tela 1 no comeco). Uma tecla que, de qualquer lugar (com o jogo na frente), liga ou desliga o compartilhamento de uma fonte fixa escolhida antes (ex.: sempre a Tela 1, na ultima qualidade e com a ultima escolha de som).
  - Sugestoes do Claude (aprovadas pelo usuario, entram na v0.4; ordem por utilidade):
    - **Atalho global para mutar / push-to-talk:** funciona com o jogo na frente, sem trocar de janela.
    - **Volume por pessoa (voz)** (feito): no mesmo controle do volume da tela.
    - **Destaque de quem fala** (feito: borda verde no quadro, `app/renderer/js/fala.js`): borda acesa no quadro de quem esta falando.
    - **Atualizacao automatica pelo GitHub Releases** (feito: `app/atualizacao.js`, com `electron-updater`; vale a partir da 0.4): ninguem precisa baixar o instalador de novo a cada versao.
    - **Reconexao automatica** (feito: `app/renderer/js/reconexao.js`; o servidor tira a conexao antiga e recria a sala se ela sumiu num reinicio): se a internet piscar, volta para a mesma sala sozinho.
- **v0.4.1** (2026-12-22) — correcoes: conexao com um amigo que falha tenta de novo sozinha (tela preta so entre duas pessoas), microfone e camera nao ficam abertos ao sair, limite de criar/entrar no servidor.
- **v0.4.2** (2026-12-22) — janela compartilhada nunca manda o som do PC inteiro; som so do programa tambem no Windows 10 (2004 ou mais novo).
- **v0.5.0** (2026-12-24) — visual novo; perfil com nome, foto e cor; servidor fixo com codigo que nao muda; animacoes; imagem de fundo a escolha; avisos de uso no Discord do dono.
- **v0.5.1** (2026-12-31) — paineis flutuantes; mais animacoes, ja ligadas; amigos do servidor na tela inicial; trocar a tela compartilhada sem parar (botao direito); editar o perfil dentro da chamada; quadro de novidades depois de atualizar.
- **A fazer (visto em 2026-12-31)** — PC de alguns amigos trava (sem alt-tab nem clique) com o app aberto: suspeita na prioridade maxima da placa de video (`app/prioridade.js`); tela inteira em 1440p captura 49 dos 60 fps; selo mostrar os quadros reais.
- **Depois** — icone na bandeja; resolver o eco do som do PC no Windows 10; TURN (a Cloudflare pede cartao cadastrado).
