# ScreenSquad — produto

## O que e
Um programa para Windows, bem simples, para um grupo pequeno de amigos (2 a 5) se ver e se ouvir enquanto joga, cada um na sua casa.

## Cenario tipico
Estamos jogando e alguem fala "compartilha a tela ai". Eu abro o ScreenSquad, crio uma sessao, mando o codigo no grupo, a pessoa entra e assiste. As vezes alguem liga a camera ou o microfone. So isso.

## Como se usa
1. Abre o app; na primeira vez digita um apelido (fica salvo no PC).
2. **Criar sessao** gera um codigo curto (ex.: `K7P-2QX`) com botao de copiar.
3. **Entrar com codigo** leva para a sala.
4. Na sala: um quadro por pessoa, barra com microfone, camera, compartilhar tela e sair. Clicar num quadro amplia para assistir.

## O que NAO e (anti-objetivos)
- Sem contas, login, cadastro ou lista de amigos.
- Sem servidores/canais estilo Discord, sem chat de texto, sem historico.
- Nada e salvo: a sessao some quando o ultimo sai.
Se uma ideia puxar o projeto nessa direcao, ela fica de fora.

## Versoes
- **v0.1** — funciona no PC do usuario: servidor local, duas janelas do app se conectando com microfone, camera e tela (com som do PC).
- **v0.2** — servidor hospedado na Cloudflare (Workers, gratis, WSS, sempre no ar), TURN da Cloudflare para conexoes entre casas e instalador `.exe` para testar com um amigo em outra casa.
- **v0.3** — tela cheia com controles flutuando por cima e escolha da qualidade da tela (720p/1080p, 30/60 fps) por quem compartilha.
- **Depois** — destaque de quem fala, reconexao automatica, volume por pessoa, atalho global para mutar, icone na bandeja, push-to-talk.
