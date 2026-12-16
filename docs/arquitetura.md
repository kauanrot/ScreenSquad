# ScreenSquad — arquitetura (v0.1)

Como o projeto e montado por dentro: quem fala com quem, as classes e as APIs usadas em cada parte. Detalhes de implementacao no plano: `docs/superpowers/plans/2026-12-16-screensquad-v0.1.md`.

## Visao geral

O servidor so **apresenta** os apps um ao outro: repassa o codigo da sala, avisa quem entrou e saiu, e leva as mensagens que combinam a conexao. Video e audio vao **direto** de um PC para o outro (WebRTC). Nada de midia passa pelo servidor.

```mermaid
flowchart LR
  subgraph A["App - janela 1"]
    A1["Processo principal<br/>main.js, fontes de tela"]
    A2["Interface<br/>telas, grade, WebRTC"]
  end
  subgraph B["App - janela 2"]
    B1["Processo principal<br/>main.js, fontes de tela"]
    B2["Interface<br/>telas, grade, WebRTC"]
  end
  S["Servidor de sinalizacao<br/>FastAPI, salas em memoria"]
  A2 <== "video e audio (direto)" ==> B2
  A2 <-. "WebSocket (so sinalizacao)" .-> S
  B2 <-. "WebSocket (so sinalizacao)" .-> S
```

## Classes do servidor

`Salas` e so logica (nao sabe nada de rede), por isso os testes cobrem toda a regra sem abrir socket.

```mermaid
classDiagram
  direction LR
  class app_py {
    <<modulo app.py>>
    +app FastAPI
    +salas Salas
    +conexoes dict id-WebSocket
    +ws(websocket) rota /ws
    -enviar(id, msg)
  }
  class Salas {
    <<salas.py>>
    -salas dict codigo-dict id-apelido
    +criar() str
    +entrar(codigo, id, apelido) list
    +sair(codigo, id)
    +participantes(codigo) list
    +existe(codigo) bool
  }
  class funcoes_salas {
    <<salas.py>>
    +LIMITE = 5
    +ALFABETO
    +gerar_codigo() str
    +normalizar_codigo(texto) str
  }
  class CodigoInvalido {
    <<Exception>>
  }
  class SalaCheia {
    <<Exception>>
  }
  app_py --> Salas : usa
  Salas ..> funcoes_salas : usa
  Salas ..> CodigoInvalido : levanta
  Salas ..> SalaCheia : levanta
```

## Classes do app

`principal.js` so liga as pecas; toda regra fica em modulos testaveis. Cada amigo vira um `Par` (ate 4 numa sala de 5), com 4 canais fixos: ligar/desligar camera ou tela nao refaz a conexao.

```mermaid
classDiagram
  class principal {
    <<principal.js>>
    telas apelido / inicio / sala
    botoes mic / camera / tela / sair
  }
  class avisos {
    <<avisos.js>>
    +textoAviso(motivo) str
  }
  class Sinalizacao {
    <<EventTarget>>
    +conectar() Promise
    +enviar(msg)
    +fechar()
    evento entrou / chegou / saiu
    evento sinal / erro / caiu
  }
  class Mesh {
    <<EventTarget>>
    -pares Map id-Par
    -trilhasLocais
    -estado
    +conectarCom(id, apelido)
    +receberSinal(de, dados)
    +remover(id)
    +trocarTrilha(slot, track)
    +definirEstado(estado)
    +fecharTudo()
    evento trilha / estado / removido
  }
  class ordenarCodecs {
    <<funcao em mesh.js>>
    H264 primeiro (placa de video)
  }
  class Par {
    <<interno ao mesh.js>>
    pc RTCPeerConnection
    transceivers mic, camera, tela, somTela
    filaCandidatos
  }
  class Grade {
    +adicionar(id, apelido, local)
    +remover(id)
    +mostrarVideo(id, track)
    +mostrarMicDesligado(id, desligado)
    +ampliar(id)
  }
  class escolherVisual {
    <<funcao em grade.js>>
    tela, senao camera, senao apelido
  }
  class midia {
    <<midia.js>>
    +ligarMicrofone() track
    +ligarCamera() track
    +capturarTela(id, comSom)
    +desligar(track)
  }
  class seletor {
    <<seletor.js>>
    +abrirSeletor(fontesOuPromessa, somMarcado) Promise
  }
  class preload {
    <<ponte window.screensquad>>
    +config
    +listarFontes()
    +escolherFonte(id, comSom)
  }
  class main {
    <<main.js>>
    IPC listar-fontes
    IPC escolher-fonte
  }
  class fontes {
    <<fontes.js>>
    +mapearFontes(sources) list
    +criarHandlerTela() obj
    guardarFontes / escolher / aoPedirTela
  }
  principal --> Sinalizacao
  principal --> Mesh
  principal --> Grade
  principal --> midia
  principal --> seletor
  principal --> avisos
  principal --> escolherVisual
  Mesh --> Sinalizacao : envia sinal
  Mesh "1" *-- "0..4" Par
  Mesh ..> ordenarCodecs
  midia ..> preload
  principal ..> preload
  preload ..> main : IPC
  main --> fontes
```

## Alguem entrando numa sala

Quem chega e quem manda a oferta (assim duas pessoas nunca tentam se conectar ao mesmo tempo). Assim que a conexao abre, cada um manda o proprio estado para quem chegou, entao quem entra atrasado ja ve camera e tela ligadas.

```mermaid
sequenceDiagram
  participant A as Ana (ja na sala)
  participant S as Servidor
  participant B as Bia (chegando)
  B->>S: entrar k7p2qx
  S-->>B: entrou K7P-2QX, ja estao Ana
  S-->>A: chegou Bia
  B->>S: sinal para Ana, oferta com 4 canais
  S-->>A: sinal de Bia, oferta
  A->>S: sinal para Bia, resposta
  S-->>B: sinal de Ana, resposta
  Note over A,B: candidatos ICE seguem o mesmo caminho
  A-)B: conexao direta, audio e video
  A->>S: sinal para Bia, estado camera ligada
  S-->>B: sinal de Ana, estado
  Note over B: Bia ja ve a camera da Ana
  B-xS: Bia fecha a janela
  S-->>A: saiu Bia
```

## APIs usadas e onde

### Servidor (Python)

| API / biblioteca | Para que | Onde |
|---|---|---|
| FastAPI | Cria o servidor e a rota `/ws` | `server/sinalizacao/app.py` |
| WebSocket do FastAPI | Conexao aberta com cada app, repassa mensagens em tempo real | `app.py`, rota `/ws` |
| uvicorn | Roda o servidor | linha de comando |
| `secrets` | Sorteia o codigo da sala e o id de cada pessoa | `salas.py`, `app.py` |
| `json` | Le e escreve as mensagens | `app.py` |
| pytest + `TestClient` | Testa as salas e simula varios apps conectados | `server/tests/` |

Rota HTTP comum so `GET /` → `{"ok": true}`, para conferir se o servidor esta no ar.

### App — processo principal (`main.js`, `fontes.js`)

| API do Electron | Para que |
|---|---|
| `BrowserWindow` | Abre a janela |
| `app.setPath('userData')` | Perfil separado para a segunda janela (`--perfil=2`) |
| `desktopCapturer.getSources` | Lista telas e janelas com miniatura para o seletor (leva ~3 s; a lista fica guardada para a captura) |
| `session.setDisplayMediaRequestHandler` | Entrega a fonte escolhida quando a interface pede a tela; `audio: 'loopback'` para o som do PC |
| `ipcMain.handle` | Recebe `listar-fontes` e `escolher-fonte` da interface |

### App — ponte (`preload.js`)

| API | Para que |
|---|---|
| `contextBridge` | Expoe so `config`, `listarFontes`, `escolherFonte`; a interface nao acessa o Node |
| `ipcRenderer.invoke` | Leva os pedidos ao processo principal |
| `fs` | Le o `config.json` com a URL do servidor |

### App — interface (`renderer/js/`)

| API do navegador | Para que | Onde |
|---|---|---|
| `WebSocket` | Fala com o servidor | `sinalizacao.js` |
| `RTCPeerConnection` | Uma conexao direta com cada amigo | `mesh.js` |
| `addTransceiver` / `replaceTrack` | 4 canais fixos; liga/desliga sem renegociar | `mesh.js` |
| `RTCRtpSender.setParameters` | Limita a tela a 30 fps | `mesh.js` |
| `RTCRtpTransceiver.setCodecPreferences` | Prefere H264, que o Windows codifica na placa de video (VP8 por software pesa a CPU e sobe a resolucao devagar) | `mesh.js` |
| `getDisplayMedia({audio: {restrictOwnAudio: true}})` | Tira do som do PC o que o proprio app toca (a voz dos amigos): sem eco | `midia.js` |
| `getUserMedia` | Microfone (com cancelamento de eco) e camera | `midia.js` |
| `getDisplayMedia` | Captura a tela (cai no handler do processo principal) | `midia.js` |
| `track.contentHint = 'motion'` | Avisa o codificador que e jogo, muito movimento | `midia.js` |
| `track.onended` | Percebe quando a janela compartilhada fecha | `principal.js` |
| `localStorage` | Guarda o apelido no PC | `principal.js` |
| `navigator.clipboard` | Botao de copiar o codigo | `principal.js` |
| `EventTarget` / `CustomEvent` | `Sinalizacao` e `Mesh` avisam o resto do app | `sinalizacao.js`, `mesh.js` |

### Servico externo

STUN do Google (`stun:stun.l.google.com:19302`): cada PC descobre o proprio endereco publico para a conexao direta. Nao ve video nem audio. No mesmo PC quase nao e usado; na v0.2 (casas diferentes) passa a ser essencial.

## Testes

Regra do projeto: **toda funcao tem teste**. Quando algo quebra, o teste aponta onde, sem precisar reler o codigo todo.

| Parte | Ferramenta | Onde | Comando |
|---|---|---|---|
| Servidor | pytest | `server/tests/` | `.venv\Scripts\python -m pytest` (em `server/`) |
| App | `node --test` + happy-dom (DOM falso) | `app/testes/` | `npm test` (em `app/`) |

Para testar sem camera, rede ou Electron de verdade, os modulos recebem as dependencias de fora (WebSocket, RTCPeerConnection, `navigator.mediaDevices`, `desktopCapturer`) e os testes passam versoes falsas. `main.js`, `preload.js` e `principal.js` so ligam pecas, sem regra propria; sao conferidos abrindo o app.
