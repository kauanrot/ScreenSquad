# ScreenSquad v0.1 — design

## Intencao
Um app desktop simples para 2 a 5 amigos compartilharem tela, camera e microfone enquanto jogam, cada um em casa. A v0.1 prova que o nucleo funciona no PC do usuario, para depois ir aprimorando em versoes pequenas.

## Objetivos da v0.1
- Apelido na primeira abertura (salvo localmente).
- **Criar sessao**: gera um codigo curto e facil de ditar (ex.: `K7P-2QX`), com botao de copiar.
- **Entrar com codigo**: entra na sala; codigo invalido mostra aviso e volta para o inicio.
- Na sala: grade com um quadro por pessoa (video ou apelido), barra com microfone, camera, compartilhar tela e sair.
- Clicar num quadro amplia ele (para assistir a tela de alguem); clicar de novo volta para a grade.
- Compartilhar tela com seletor proprio (miniaturas de telas e janelas) e opcao "incluir som do PC".
- Microfone e camera comecam desligados.
- Maximo de 5 pessoas; sala cheia mostra aviso.
- A sessao some quando o ultimo sai.
- Teste: servidor rodando local e duas janelas do app no mesmo PC.

## Fora da v0.1 (ficam para depois)
- Servidor hospedado e instalador `.exe` (v0.2).
- Destaque de quem fala, reconexao automatica, TURN, volume por pessoa, atalho global, bandeja, push-to-talk.

## Anti-objetivos
Contas, login, lista de amigos, canais/servidores estilo Discord, chat de texto, historico, qualquer coisa salva no servidor. Se o app ficar parecido com um Discord, falhou, mesmo funcionando.

## Restricoes
- Todos os usuarios em Windows.
- Uso junto com jogos: a captura nao pode pesar no PC.
- Ate 5 pessoas (limite pratico do mesh: cada um envia para cada um).

## Abordagens consideradas
1. **Electron + servidor Python (escolhida).** Programa instalado de verdade, com o motor WebRTC do Chromium: captura de tela, camera, microfone e som do sistema prontos e com codificacao eficiente. Contra: instalador grande (~80-100 MB).
2. **Tudo em Python (PyQt + aiortc).** Codifica video na CPU; com jogo rodando, a tela trava ou o jogo perde FPS. Som do sistema trabalhoso. Descartada.
3. **Tauri (Rust + webview).** Instalador ~10 MB, mas captura do som do sistema instavel no Windows. Descartada.
4. **App no navegador.** Descartada pelo usuario: ele quer um programa que se baixa e instala, como o Discord.

## Decisoes tomadas
- App: Electron + WebRTC em mesh; interface HTML/CSS/JS, visual escuro e limpo.
- Captura de tela via `desktopCapturer` + `session.setDisplayMediaRequestHandler`, com `audio: 'loopback'` para o som do sistema.
- Tela compartilhada em ate 1080p/30fps, `contentHint = 'motion'`.
- Servidor: Python + FastAPI + WebSockets, so sinalizacao, salas em memoria.
- STUN publico do Google.
- A URL do servidor fica num arquivo de configuracao do app, nao fixa no codigo.
- Estrutura: `app/` e `server/`.
- README explicando como rodar servidor e app e como abrir duas instancias para teste.

## Deixado para quem construir
- Formato exato das mensagens de sinalizacao e do codigo da sala.
- Bibliotecas auxiliares (ex.: React ou JS puro), desde que fique simples.
- Organizacao interna dos arquivos e como testar o servidor (pytest sugerido).
- Construir em etapas mostrando cada uma funcionando: (1) servidor + duas instancias com audio, (2) camera, (3) tela com som do PC, (4) interface (grade, ampliar, avisos).
