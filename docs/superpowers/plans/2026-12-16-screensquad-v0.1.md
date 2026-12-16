# ScreenSquad v0.1 — plano de implementacao

> **Para agentes:** SUB-SKILL OBRIGATORIO: use superpowers:subagent-driven-development ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam checkbox (`- [ ]`).

**Objetivo:** app Electron para Windows em que 2 a 5 pessoas numa sala (entrada por codigo curto) compartilham microfone, camera e tela com som do PC, usando um servidor Python local so para sinalizacao.

**Arquitetura:** servidor FastAPI com um unico WebSocket `/ws`; salas ficam num dicionario em memoria e o servidor so repassa mensagens. O app abre uma conexao WebRTC direta com cada outro participante (mesh). Cada conexao nasce com 4 transceivers fixos (mic, camera, tela, som da tela), entao ligar/desligar qualquer coisa e so `replaceTrack`, sem renegociar. O estado (mic/camera/tela ligados) viaja como mensagem de sinal entre os pares.

**Tecnologias:** Python 3.14, FastAPI, uvicorn, pytest + httpx (TestClient); Electron (ultima estavel), HTML/CSS/JS puro com ES modules, sem framework; testes do app com `node --test` (Node 24) + `@happy-dom/global-registrator` (DOM falso).

**Spec:** `docs/superpowers/specs/2026-12-16-screensquad-v0.1-design.md` (ler junto com `PRODUCT.md`, `CLAUDE.md` e `docs/arquitetura.md`).

## Restricoes globais

- **Toda funcao tem teste**, escrito no mesmo passo em que a funcao nasce (teste primeiro, ver falhar, implementar, ver passar). Servidor: pytest em `server/tests/`. App: `node --test` em `app/testes/*.test.mjs`, rodado com `npm test` em `app/`.
- Para os testes do app rodarem sem Electron, camera ou rede, as dependencias externas entram por parametro com valor padrao real: `Sinalizacao(url, ClasseWebSocket = WebSocket)`, `Mesh(sinalizacao, criarConexao = cfg => new RTCPeerConnection(cfg))`, `criarHandlerTela(listarFontes)`. Em `midia.js` os testes trocam `globalThis.navigator` por um falso (`Object.defineProperty(globalThis, 'navigator', {value: falso, configurable: true})`).
- `main.js`, `preload.js` e `principal.js` so ligam pecas: nenhuma regra (decisao, calculo, texto) mora neles; se aparecer, vai para um modulo com teste. Eles sao conferidos abrindo o app.
- Mudou classe, mensagem ou API → atualizar `docs/arquitetura.md`.

- Codigo, nomes de arquivos/funcoes/variaveis e mensagens em portugues, **sem acentos no codigo** (inclui os textos da interface).
- Nada de contas, login, chat, canais, historico ou qualquer coisa salva no servidor.
- Maximo de **5** pessoas por sala.
- Codigo da sala: formato `XXX-XXX` (ex.: `K7P-2QX`), alfabeto sem caracteres ambiguos: `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- Microfone e camera comecam **desligados**.
- Tela em ate **1920x1080 a 30 fps**, `contentHint = 'motion'`.
- Captura de tela via `desktopCapturer` + `session.setDisplayMediaRequestHandler`, `audio: 'loopback'` quando "incluir som do PC" estiver marcado.
- STUN: `stun:stun.l.google.com:19302`.
- URL do servidor em `app/config.json` (`{"servidor": "ws://localhost:8000/ws"}`), nunca fixa no codigo.
- **Nao commitar.** Onde um plano comum teria "commit", aqui ha um checkpoint: o usuario testa e so ele pede commit (no nome dele, sem `Co-Authored-By`).
- Respostas ao usuario em portugues.

## Foco de revisao

1. **Eco do som do PC:** com "incluir som do PC", o loopback captura tudo que sai do PC, inclusive a voz dos amigos tocada pelo proprio ScreenSquad; eles se ouviriam de volta. Esperado: pedir `restrictOwnAudio: true` no `getDisplayMedia` e conferir em `track.getSettings()`; se o Electron nao suportar, a caixa vem desmarcada e o README avisa do eco. (Tarefa 5.)
2. **Alguem fecha a janela no meio da sessao** (sem clicar em Sair): o quadro dele some para os outros e, se era o ultimo, a sala deixa de existir. (Teste `test_desconectar_avisa_os_outros` e `test_ultimo_sair_apaga_sala`, Tarefa 2.)
3. **Codigo digitado em minusculas, com espacos ou sem hifen** (`k7p2qx`, ` K7P 2QX `): deve entrar normalmente. (Teste `test_normalizar_codigo`, Tarefa 1; o app manda o texto cru e deixa o servidor normalizar.)
4. **Quem entra atrasado** numa sala onde alguem ja esta com camera ou tela ligada: deve ver na hora, sem a outra pessoa religar. (Verificacao manual na Tarefa 4 e 5; o estado e enviado a cada par novo assim que a conexao abre.)
5. **A janela/tela compartilhada fecha** (ou o usuario clica "Parar compartilhamento" do Windows): o botao de tela volta a desligado e os outros param de ver a tela, sem quadro preto congelado. (`track.onended`, Tarefa 5.)

---

## Estrutura de arquivos

```
server/
  requirements.txt          fastapi, uvicorn[standard], pytest, httpx
  pytest.ini                pythonpath = .  ;  testpaths = tests
  sinalizacao/__init__.py
  sinalizacao/salas.py      logica pura das salas (sem rede)
  sinalizacao/app.py        FastAPI + WebSocket /ws
  tests/test_salas.py
  tests/test_ws.py
app/
  package.json              electron e @happy-dom/global-registrator como devDependencies; scripts start, segunda, test
  config.json               URL do servidor
  main.js                   janela, perfil separado, liga IPC e handler (so ligacao)
  fontes.js                 (CommonJS) mapearFontes, criarHandlerTela — regra da captura de tela
  preload.js                expoe window.screensquad
  renderer/package.json     {"type": "module"} — os .js da interface sao ES modules (main/preload continuam CommonJS)
  renderer/index.html
  renderer/estilo.css
  renderer/js/principal.js  telas (apelido, inicio, sala) e liga tudo
  renderer/js/sinalizacao.js WebSocket com o servidor
  renderer/js/mesh.js       conexoes WebRTC com cada par
  renderer/js/midia.js      microfone, camera, tela
  renderer/js/seletor.js    seletor de telas/janelas
  renderer/js/grade.js      quadros, ampliar
  renderer/js/avisos.js     texto de cada aviso
  testes/                   um <modulo>.test.mjs por modulo + falsos.mjs (WebSocket, RTCPeerConnection, track falsos)
docs/arquitetura.md         diagramas e APIs (ja existe)
README.md
```

## Protocolo de sinalizacao (JSON no WebSocket `/ws`)

Cliente → servidor:
- `{"tipo": "criar", "apelido": str}`
- `{"tipo": "entrar", "codigo": str, "apelido": str}` (codigo cru; o servidor normaliza)
- `{"tipo": "sinal", "para": id, "dados": objeto}`

Servidor → cliente:
- `{"tipo": "entrou", "codigo": "K7P-2QX", "id": str, "participantes": [{"id", "apelido"}]}` — participantes que ja estavam (sem o proprio)
- `{"tipo": "chegou", "id": str, "apelido": str}` — para os que ja estavam
- `{"tipo": "saiu", "id": str}`
- `{"tipo": "sinal", "de": id, "dados": objeto}`
- `{"tipo": "erro", "motivo": "codigo_invalido" | "sala_cheia" | "apelido_invalido"}` — depois de um erro em `criar`/`entrar`, o servidor fecha a conexao.

Regras: apelido e `strip()`, vazio → `apelido_invalido`, mais de 20 caracteres e cortado em 20. JSON invalido, `tipo` desconhecido, `sinal` antes de entrar ou para id fora da sala: ignorados em silencio. Uma conexao = uma pessoa = uma sala.

`dados` dentro de `sinal` (o servidor nao olha): `{"descricao": RTCSessionDescription}`, `{"candidato": RTCIceCandidate}`, `{"estado": {"microfone": bool, "camera": bool, "tela": bool}}`.

---

### Tarefa 1: Logica das salas (servidor)

**Arquivos:**
- Criar: `server/requirements.txt`, `server/pytest.ini`, `server/sinalizacao/__init__.py`, `server/sinalizacao/salas.py`
- Teste: `server/tests/test_salas.py`

**Interfaces:**
- Produz (em `sinalizacao/salas.py`):
  - `LIMITE = 5`, `ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"`
  - `class CodigoInvalido(Exception)`, `class SalaCheia(Exception)`
  - `gerar_codigo() -> str` — `secrets.choice`, formato `XXX-XXX`
  - `normalizar_codigo(texto: str) -> str` — maiusculas, remove espacos e hifens; com 6 caracteres insere o hifen; senao devolve o que sobrou (vai dar `CodigoInvalido` depois)
  - `class Salas`: `criar() -> str` (codigo novo, sem colisao com sala existente); `entrar(codigo: str, id: str, apelido: str) -> list[dict]` (normaliza o codigo, devolve os participantes anteriores `[{"id", "apelido"}]`, levanta `CodigoInvalido`/`SalaCheia`); `sair(codigo: str, id: str) -> None` (apaga a sala quando fica vazia); `participantes(codigo: str) -> list[dict]`; `existe(codigo: str) -> bool`

- [ ] **Passo 1: preparar o ambiente**

`requirements.txt`: `fastapi`, `uvicorn[standard]`, `pytest`, `httpx`. `pytest.ini` com `pythonpath = .` e `testpaths = tests`.
Rodar (em `server/`): `python -m venv .venv; .venv\Scripts\python -m pip install -r requirements.txt`
Esperado: instala sem erro.

- [ ] **Passo 2: escrever os testes que falham** (`tests/test_salas.py`)

```python
import re
CODIGO = re.compile(r"^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}$")

def test_gerar_codigo_formato():            # 200 codigos, todos casam com CODIGO
def test_normalizar_codigo():
    assert normalizar_codigo("k7p2qx") == "K7P-2QX"
    assert normalizar_codigo(" K7P 2QX ") == "K7P-2QX"
    assert normalizar_codigo("k7p-2qx") == "K7P-2QX"
def test_criar_e_entrar():                  # 1o entrar -> [], 2o -> [{"id": "a", "apelido": "Ana"}]
def test_entrar_com_codigo_minusculo():     # entrar(codigo.lower().replace("-", ""), ...) funciona
def test_codigo_invalido():                 # pytest.raises(CodigoInvalido) para "ZZZ-ZZZ" sem sala
def test_sala_cheia():                      # 5 entram, o 6o levanta SalaCheia; participantes continua com 5
def test_ultimo_sair_apaga_sala():          # dois saem -> existe(codigo) is False; entrar depois -> CodigoInvalido
def test_sair_de_um_mantem_sala():          # um sai, o outro continua em participantes
def test_codigos_unicos():                  # 100 criar() -> 100 codigos distintos
```

- [ ] **Passo 3: rodar e ver falhar** — `.venv\Scripts\python -m pytest tests/test_salas.py -v` → FAIL (`ModuleNotFoundError`).
- [ ] **Passo 4: implementar `sinalizacao/salas.py`** conforme Interfaces. Guardar cada sala como `dict[codigo, dict[id, apelido]]` (dicionario preserva ordem de chegada).
- [ ] **Passo 5: rodar e ver passar** — mesmo comando → 9 passed.

---

### Tarefa 2: WebSocket de sinalizacao (servidor)

**Arquivos:**
- Criar: `server/sinalizacao/app.py`
- Teste: `server/tests/test_ws.py`

**Interfaces:**
- Consome: `Salas`, `CodigoInvalido`, `SalaCheia` da Tarefa 1.
- Produz: `app` (FastAPI) com `GET /` → `{"ok": true}` e `WebSocket /ws` seguindo o **Protocolo** acima. Estado do modulo: `salas = Salas()` e `conexoes: dict[str, WebSocket]`. Rodar com `uvicorn sinalizacao.app:app --port 8000` em `server/`.

- [ ] **Passo 1: escrever os testes que falham** (`tests/test_ws.py`, com `fastapi.testclient.TestClient`)

Cada teste cria `TestClient(app)` e usa `with cliente.websocket_connect("/ws") as ws:`. Uma fixture reinicia `salas` e `conexoes` entre testes.

```python
def test_criar_devolve_codigo_e_id():       # entrou, CODIGO casa, participantes == []
def test_entrar_recebe_participantes_e_avisa(): # B recebe participantes [{"id": idA, "apelido": "Ana"}]; A recebe {"tipo":"chegou","id": idB,"apelido":"Bia"}
def test_entrar_com_codigo_sem_hifen():     # B manda codigo.lower().replace("-", "") e entra
def test_sinal_e_repassado():               # A manda sinal para idB com dados {"x": 1}; B recebe {"tipo":"sinal","de": idA,"dados":{"x":1}}
def test_sinal_para_fora_da_sala_e_ignorado(): # A manda sinal para "nao-existe"; depois sinal valido para B chega normalmente
def test_codigo_invalido():                 # {"tipo":"erro","motivo":"codigo_invalido"} e conexao fechada (receive levanta WebSocketDisconnect)
def test_sala_cheia():                      # 5 conexoes na sala; a 6a recebe motivo "sala_cheia"
def test_apelido_vazio():                   # apelido "   " -> motivo "apelido_invalido"
def test_apelido_longo_e_cortado():         # 30 caracteres -> B ve o apelido de A com 20
def test_desconectar_avisa_os_outros():     # B fecha o socket sem mensagem; A recebe {"tipo":"saiu","id": idB}
def test_ultimo_sair_apaga_sala():          # A sozinho fecha; nova conexao tentando o codigo recebe codigo_invalido
def test_json_invalido_e_ignorado():        # A manda texto "oi"; conexao continua e sinal seguinte funciona
```

- [ ] **Passo 2: rodar e ver falhar** — `.venv\Scripts\python -m pytest tests/test_ws.py -v` → FAIL (`ModuleNotFoundError: sinalizacao.app`).
- [ ] **Passo 3: implementar `sinalizacao/app.py`**

Laco `receive_text` → `json.loads` (erro → ignora). `criar` faz `criar()` + `entrar()` sem `await` no meio, para nao sobrar sala vazia. Envio para os outros num helper `enviar(id, msg)` que engole excecao de socket fechado. No `finally` (desconexao): `sair()`, tirar de `conexoes`, mandar `saiu` aos que ficaram. Id: `secrets.token_hex(4)`.

- [ ] **Passo 4: rodar todos e ver passar** — `.venv\Scripts\python -m pytest -v` → 21 passed.
- [ ] **Passo 5: subir de verdade** — `.venv\Scripts\python -m uvicorn sinalizacao.app:app --port 8000` e abrir `http://localhost:8000/` → `{"ok":true}`.

---

### Tarefa 3: App Electron + audio do microfone (etapa 1)

**Arquivos:**
- Criar: `app/package.json`, `app/config.json`, `app/main.js`, `app/preload.js`, `app/renderer/package.json`, `app/renderer/index.html`, `app/renderer/estilo.css`, `app/renderer/js/principal.js`, `app/renderer/js/sinalizacao.js`, `app/renderer/js/mesh.js`, `app/renderer/js/midia.js`
- Teste: `app/testes/falsos.mjs`, `app/testes/sinalizacao.test.mjs`, `app/testes/mesh.test.mjs`, `app/testes/midia.test.mjs`

**Interfaces:**
- Consome: protocolo da Tarefa 2.
- Produz:
  - `main.js`: se o argumento `--perfil=N` existir, `app.setPath('userData', <userData padrao>-N)` antes do `ready` (assim duas instancias tem apelidos separados). `BrowserWindow` 1280x800, `contextIsolation: true`, `nodeIntegration: false`, menu removido.
  - `preload.js`: `contextBridge.exposeInMainWorld('screensquad', { config })`, onde `config` e o conteudo de `app/config.json` (lido no preload com `fs`, `sandbox: false` na janela).
  - `package.json`: `"main": "main.js"`, scripts `"start": "electron ."`, `"segunda": "electron . --perfil=2"` e `"test": "node --test \"testes/*.test.mjs\""`.
  - `testes/falsos.mjs`: `WebSocketFalso` (guarda `enviados`, metodos `abrir()`, `receber(obj|texto)`, `cair()`), `ConexaoFalsa` (imita `RTCPeerConnection`: guarda transceivers criados, descricoes, candidatos adicionados; `transceiver.sender.replaceTrack` e `setParameters` registram as chamadas; metodo `mudarEstado(estado)` dispara `connectionstatechange`; `emitirTrilha(indice, track)` dispara `track`), `trilhaFalsa(kind)` (`stop()` marca `parada = true`).
  - `sinalizacao.js`: `class Sinalizacao extends EventTarget` — `constructor(url, ClasseWebSocket = WebSocket)`, `conectar(): Promise<void>` (rejeita se nao abrir), `enviar(msg: object)`, `fechar()`; dispara `CustomEvent` com o nome do `tipo` (`entrou`, `chegou`, `saiu`, `sinal`, `erro`) e `detail` = mensagem; dispara `caiu` quando o socket fecha sem `fechar()` ter sido chamado.
  - `mesh.js`: `SLOTS = ['microfone', 'camera', 'tela', 'somTela']` (ordem dos transceivers: audio, video, video, audio). `class Mesh extends EventTarget` — `constructor(sinalizacao, criarConexao = cfg => new RTCPeerConnection(cfg))`; `conectarCom(id, apelido)` (quem chegou agora chama para cada participante anterior e manda a oferta); `receberSinal(de, dados)` (cria o par se nao existir — o lado que ja estava responde); `remover(id)`; `trocarTrilha(slot, track | null)` (guarda a trilha local e faz `replaceTrack` em todos os pares); `definirEstado(estado)` (guarda e envia `{"estado": ...}` a todos); `fecharTudo()`. Eventos: `trilha` `{id, slot, track}`, `estado` `{id, estado}`, `removido` `{id}`.
    - Quem oferece cria os 4 transceivers com `addTransceiver(tipo, {direction: 'sendrecv'})` na ordem de `SLOTS`; quem responde, apos `setRemoteDescription`, pega `getTransceivers()` na mesma ordem, poe `direction = 'sendrecv'` e chama `replaceTrack` com as trilhas locais atuais. Slot de uma trilha remota = indice de `event.transceiver` em `getTransceivers()`.
    - ICE: `{iceServers: [{urls: 'stun:stun.l.google.com:19302'}]}`. Candidatos que chegam antes da descricao remota ficam numa fila.
    - Ao virar `connectionState === 'connected'`, enviar o estado atual so para esse par (resolve quem entra atrasado).
  - `midia.js`: `ligarMicrofone(): Promise<MediaStreamTrack>` (`echoCancellation`, `noiseSuppression`, `autoGainControl` ligados); `desligar(track)` (`track.stop()`).
  - `principal.js` (versao minima desta etapa): tela de apelido (se nao houver em `localStorage.apelido`), tela inicio com "Criar sessao" e campo + "Entrar", tela sala com o codigo, botao copiar (`navigator.clipboard.writeText`), lista de apelidos, botao Microfone e botao Sair. Cada par remoto tem um `<audio autoplay>` para o slot `microfone`.

- [ ] **Passo 1: instalar** — em `app/`: `npm install --save-dev electron @happy-dom/global-registrator` → instala sem erro. Criar `testes/falsos.mjs`.
- [ ] **Passo 2: testes de `Sinalizacao` (falham)** — `sinalizacao.test.mjs`:

```js
test('conectar resolve quando o socket abre')
test('conectar rejeita quando o socket da erro antes de abrir')
test('enviar manda JSON')                    // enviados[0] === '{"tipo":"criar","apelido":"Ana"}'
test('mensagem recebida vira evento com o nome do tipo') // receber({tipo:'chegou',id:'b',apelido:'Bia'}) -> evento 'chegou', detail.apelido === 'Bia'
test('texto que nao e JSON e ignorado')      // receber('oi') nao dispara nada nem lanca
test('socket que cai sozinho dispara caiu')
test('fechar() nao dispara caiu')
```

- [ ] **Passo 3: implementar `sinalizacao.js`** e rodar `npm test` → passam.
- [ ] **Passo 4: testes de `Mesh` (falham)** — `mesh.test.mjs`, com `Sinalizacao` falsa que guarda o que foi enviado:

```js
test('conectarCom cria 4 transceivers na ordem audio, video, video, audio e envia oferta') // sinal para 'b' com dados.descricao.type === 'offer'
test('receberSinal com oferta cria o par e responde')       // dados.descricao.type === 'answer'
test('quem responde poe sendrecv e aplica as trilhas locais atuais') // trocarTrilha('microfone', t) antes; replaceTrack(t) no transceiver 0 do par novo
test('candidato que chega antes da descricao fica na fila e e aplicado depois')
test('trocarTrilha chama replaceTrack no slot certo de todos os pares') // 2 pares, slot 'camera' -> indice 1 nos dois
test('trilha remota vira evento trilha com o slot pelo indice do transceiver') // emitirTrilha(2, t) -> {id:'b', slot:'tela'}
test('estado recebido vira evento estado')                  // receberSinal('b', {estado:{camera:true,...}})
test('ao conectar envia o estado atual so para aquele par')  // mudarEstado('connected') -> 1 sinal {estado} para 'b', nenhum para 'c'
test('definirEstado envia para todos os pares')
test('remover fecha a conexao e dispara removido')
test('fecharTudo fecha todas as conexoes')
```

- [ ] **Passo 5: implementar `mesh.js`** e rodar `npm test` → passam.
- [ ] **Passo 6: testes de `midia.js` (falham)** — `midia.test.mjs`, com `navigator.mediaDevices` falso que guarda os constraints pedidos:

```js
test('ligarMicrofone pede audio com echoCancellation, noiseSuppression e autoGainControl')
test('ligarMicrofone devolve a trilha de audio')
test('desligar para a trilha')               // trilha.parada === true
test('desligar(null) nao lanca')
```

- [ ] **Passo 7: implementar `midia.js`** e rodar `npm test` → passam.
- [ ] **Passo 8: ligar tudo** — `main.js`, `preload.js`, `index.html`, `estilo.css`, `principal.js` (so ligacao, sem regra). Microfone: ligar = `ligarMicrofone()` + `trocarTrilha('microfone', track)` + `definirEstado`; desligar = `trocarTrilha('microfone', null)` + `desligar(track)` (a luz do microfone do Windows apaga).
- [ ] **Passo 9: verificar** — servidor rodando; `npm start` e `npm run segunda` em dois terminais. Janela 1 cria, janela 2 entra com o codigo digitado em minusculas. Esperado: as duas listam os dois apelidos; ligando o microfone numa, a outra toca o som (usar fone para nao microfonar). Fechar a janela 2 pelo X → some da lista da janela 1. DevTools (`Ctrl+Shift+I`) sem erros. `npm test` e o pytest todos passando.
- [ ] **Passo 10: checkpoint** — mostrar ao usuario e esperar o ok antes da Tarefa 4.

---

### Tarefa 4: Camera (etapa 2)

**Arquivos:**
- Criar: `app/renderer/js/grade.js`
- Modificar: `app/renderer/js/midia.js`, `app/renderer/js/principal.js`, `app/renderer/estilo.css`
- Teste: `app/testes/midia.test.mjs`, `app/testes/grade.test.mjs`

**Interfaces:**
- Consome: `Mesh.trocarTrilha`, `Mesh.definirEstado`, eventos `trilha` e `estado` (Tarefa 3).
- Produz:
  - `ligarCamera(): Promise<MediaStreamTrack>` (`video: {width: 1280, height: 720, frameRate: 30}`).
  - `grade.js` (primeira parte; a Tarefa 6 completa): `class Grade` — `constructor(elemento)`, `adicionar(id, apelido, local: boolean)` (quadro com `<video autoplay playsinline>`, `muted` se local, e o apelido), `remover(id)`, `mostrarVideo(id, track | null)` (com track: video visivel com `srcObject`; null: apelido visivel). Cada quadro tem `data-id`.
  - `escolherVisual(estado, trilhas) -> MediaStreamTrack | null` exportada de `grade.js`: devolve `trilhas.tela` se `estado.tela`, senao `trilhas.camera` se `estado.camera`, senao `null` (a Tarefa 5 ja usa a regra da tela).

- [ ] **Passo 1: testes (falham)**

```js
// midia.test.mjs
test('ligarCamera pede video 1280x720 a 30 fps e devolve a trilha')
// grade.test.mjs (happy-dom)
test('adicionar cria um quadro com data-id e o apelido')
test('quadro local tem o video mudo')
test('remover tira o quadro')
test('mostrarVideo com trilha mostra o video, com null mostra o apelido')
test('escolherVisual prefere tela, depois camera, depois null')
test('escolherVisual devolve null se a camera esta ligada mas a trilha ainda nao chegou')
```

- [ ] **Passo 2: implementar** `ligarCamera` e `grade.js`; `npm test` → passam.
- [ ] **Passo 3: ligar no `principal.js`** — botao Camera com a mesma ligacao do microfone (slot `camera`); a cada evento `trilha` ou `estado`, `grade.mostrarVideo(id, escolherVisual(estado, trilhas))`. A trilha remota existe desde o inicio, so fica muda.
- [ ] **Passo 4: verificar** — duas janelas; ligar camera na 1 → aparece na 2; desligar → volta o apelido. Entrar atrasado: janela 1 liga a camera, so entao a janela 2 entra → ve a camera de cara. (Se a webcam nao abrir em dois programas ao mesmo tempo, testar ligando so numa janela.)
- [ ] **Passo 5: checkpoint** — mostrar ao usuario e esperar o ok.

---

### Tarefa 5: Compartilhar tela com seletor proprio e som do PC (etapa 3)

**Arquivos:**
- Criar: `app/fontes.js`, `app/renderer/js/seletor.js`
- Modificar: `app/main.js`, `app/preload.js`, `app/renderer/js/midia.js`, `app/renderer/js/mesh.js`, `app/renderer/js/principal.js`, `app/renderer/estilo.css`, `app/renderer/index.html`
- Teste: `app/testes/fontes.test.mjs`, `app/testes/seletor.test.mjs`, `app/testes/midia.test.mjs`, `app/testes/mesh.test.mjs`

**Interfaces:**
- Consome: `Mesh.trocarTrilha` com slots `tela` e `somTela`; `escolherVisual` (Tarefa 4).
- Produz:
  - `fontes.js` (CommonJS, `module.exports`): `mapearFontes(sources) -> [{id, nome, tipo: 'tela' | 'janela', miniatura}]` (telas primeiro, depois janelas; `tipo` pelo prefixo `screen:` do id; `miniatura = thumbnail.toDataURL()`); `criarHandlerTela(listarFontes)` → `{escolher(id, comSom), aoPedirTela(request, callback)}` — `aoPedirTela` sem escolha → `callback({})`; com escolha → busca a fonte em `await listarFontes()`, `callback({video: fonte, audio: comSom ? 'loopback' : undefined})` e limpa a escolha; id que nao existe mais → `callback({})`.
  - `main.js` (so ligacao): `listar = () => desktopCapturer.getSources({types: ['screen', 'window'], thumbnailSize: {width: 320, height: 180}})`; `ipcMain.handle('listar-fontes', async () => mapearFontes(await listar()))`; `ipcMain.handle('escolher-fonte', (e, id, comSom) => handler.escolher(id, comSom))`; `session.defaultSession.setDisplayMediaRequestHandler(handler.aoPedirTela)` com `handler = criarHandlerTela(listar)`.
  - `preload.js`: acrescenta `listarFontes(): Promise<Fonte[]>` e `escolherFonte(id, comSom): Promise<void>`.
  - `seletor.js`: `abrirSeletor(fontes, somMarcado: boolean): Promise<{id, comSom} | null>` — modal com as miniaturas na ordem recebida, caixa "Incluir som do PC" (comeca como `somMarcado`) e botao Cancelar; Esc tambem cancela; o modal sai do DOM ao fechar.
  - `midia.js`: `capturarTela(id, comSom): Promise<{video, audio | null}>` — chama `window.screensquad.escolherFonte(id, comSom)` e depois `navigator.mediaDevices.getDisplayMedia({video: {width: {max: 1920}, height: {max: 1080}, frameRate: {max: 30}}, audio: comSom ? {restrictOwnAudio: true} : false})`; poe `video.contentHint = 'motion'`; `somProprioExcluido(audio) -> boolean` = `audio?.getSettings().restrictOwnAudio === true`.
  - `mesh.js`: ao trocar a trilha do slot `tela`, ajustar `sender.setParameters` com `encodings[0].maxFramerate = 30`.

- [ ] **Passo 1: testes (falham)**

```js
// fontes.test.mjs
test('mapearFontes poe telas antes de janelas e marca o tipo')
test('mapearFontes gera a miniatura com toDataURL')
test('aoPedirTela sem escolha responde vazio')
test('aoPedirTela com som responde video e audio loopback')
test('aoPedirTela sem som nao manda audio')
test('aoPedirTela limpa a escolha depois de usar')   // segunda chamada -> {}
test('aoPedirTela com fonte que sumiu responde vazio')
// seletor.test.mjs (happy-dom)
test('mostra uma miniatura por fonte, na ordem recebida')
test('clicar numa miniatura devolve id e comSom da caixa')
test('a caixa comeca conforme somMarcado')
test('Cancelar devolve null')
test('Esc devolve null')
test('o modal sai do DOM depois de escolher ou cancelar')
// midia.test.mjs
test('capturarTela chama escolherFonte antes de getDisplayMedia')
test('capturarTela pede no maximo 1920x1080 a 30 fps')
test('capturarTela com som pede restrictOwnAudio e devolve a trilha de audio')
test('capturarTela sem som pede audio false e devolve audio null')
test('capturarTela poe contentHint motion no video')
test('somProprioExcluido le restrictOwnAudio das configuracoes')
// mesh.test.mjs
test('trocarTrilha no slot tela limita maxFramerate a 30')
```

- [ ] **Passo 2: implementar** `fontes.js`, `seletor.js`, o resto de `midia.js` e o ajuste em `mesh.js`; `npm test` → passam.
- [ ] **Passo 3: ligar** — `main.js`, `preload.js`, `principal.js`: botao Tela desligado → `listarFontes()` → `abrirSeletor(fontes, somMarcado)` → `capturarTela` → `trocarTrilha('tela', video)` e `trocarTrilha('somTela', audio)` → estado `tela: true`. Ligado → parar as duas trilhas e voltar a `tela: false`. `video.onended` faz o mesmo que desligar. O slot `somTela` remoto toca num `<audio autoplay>` proprio.
- [ ] **Passo 4: conferir o eco** — com "Incluir som do PC" ligado, logar `somProprioExcluido(audio)`. Se vier `true`: o som do proprio app fica de fora, `somMarcado = true`. Se vier `false`: `somMarcado = false`, a dica "seus amigos podem ouvir a propria voz de volta" aparece no seletor, e o README registra a limitacao.
- [ ] **Passo 5: verificar** — janela 1 compartilha uma janela qualquer com som (ex.: um video tocando) → janela 2 ve e ouve. Fechar a janela compartilhada → o botao volta para desligado e a janela 2 volta a mostrar camera/apelido. Entrar atrasado com tela ligada → aparece de cara. Gerenciador de tarefas: uso de CPU razoavel durante o compartilhamento.
- [ ] **Passo 6: checkpoint** — mostrar ao usuario e esperar o ok.

---

### Tarefa 6: Interface — grade, ampliar, avisos (etapa 4)

**Arquivos:**
- Criar: `app/renderer/js/avisos.js`
- Modificar: `app/renderer/js/grade.js`, `app/renderer/js/principal.js`, `app/renderer/index.html`, `app/renderer/estilo.css`
- Teste: `app/testes/grade.test.mjs`, `app/testes/avisos.test.mjs`

**Interfaces:**
- Consome: eventos de `Mesh` e `Sinalizacao`; `Grade` da Tarefa 4.
- Produz:
  - `Grade` ganha `ampliar(id | null)`, `mostrarMicDesligado(id, desligado: boolean)` e o atributo `data-quantidade` (1 a 5) no elemento da grade, que o CSS usa para o layout. Clicar num quadro chama `ampliar(id)`; clicar no ampliado chama `ampliar(null)`. Ampliado = classe `ampliado` no quadro e `tem-ampliado` na grade. Se o quadro ampliado for removido, volta para a grade.
  - `avisos.js`: `textoAviso(motivo: string) -> string` com os textos exatos (sem acentos, conforme a convencao):
    - `codigo_invalido` → "Codigo nao encontrado. Confira e tente de novo."
    - `sala_cheia` → "Sala cheia (maximo de 5 pessoas)."
    - `apelido_invalido` → "Digite um apelido."
    - `servidor_fora` → "Nao foi possivel falar com o servidor."
    - `conexao_caiu` → "A conexao com o servidor caiu."
    - qualquer outro → "Algo deu errado. Tente de novo."

- [ ] **Passo 1: testes (falham)**

```js
// grade.test.mjs
test('data-quantidade acompanha quantos quadros existem')   // 1 -> '1', 3 -> '3', remover -> '2'
test('clicar num quadro amplia ele')
test('clicar no quadro ampliado volta para a grade')
test('ampliar outro quadro tira o ampliado do anterior')
test('remover o quadro ampliado volta para a grade')
test('mostrarMicDesligado liga e desliga o icone')
// avisos.test.mjs
test('cada motivo tem o texto certo')                        // os 5 textos exatos acima
test('motivo desconhecido tem texto generico')
```

- [ ] **Passo 2: implementar** o resto de `grade.js` e `avisos.js`; `npm test` → passam.
- [ ] **Passo 3: visual** — CSS grid por `data-quantidade` (1: inteiro; 2: lado a lado; 3-4: 2x2; 5: 3+2), quadros 16:9 com `object-fit: contain`, apelido no canto, icone de mic desligado. Ampliado ocupa a area toda e os outros ficam escondidos. Barra inferior fixa com Microfone, Camera, Tela e Sair, mostrando ligado/desligado. Visual escuro e limpo.
- [ ] **Passo 4: ligar os avisos no `principal.js`** — aviso no topo da tela inicio com `textoAviso(motivo)`, some sozinho em 5 s. `erro` do servidor → motivo dele; `conectar()` rejeita → `servidor_fora`; `caiu` na sala → volta ao inicio com `conexao_caiu`. Em qualquer volta ao inicio: `fecharTudo()` e parar todas as trilhas locais (luzes de camera/mic apagam).
- [ ] **Passo 5: verificar** — tres janelas (`npm start`, `npm run segunda`, `npx electron . --perfil=3`): grade com 3 quadros; clicar amplia e clicar de novo volta; quem sai some. Codigo errado → aviso. Parar o servidor com a sala aberta → aviso de conexao caiu. Com servidor parado, "Criar sessao" → aviso de servidor.
- [ ] **Passo 6: checkpoint** — mostrar ao usuario e esperar o ok.

---

### Tarefa 7: README e verificacao final

**Arquivos:**
- Criar: `README.md`
- Modificar: `CLAUDE.md` (secao Comandos)

- [ ] **Passo 1: escrever o README** — o que e (2 linhas), requisitos (Python 3.12+, Node 22+), rodar o servidor (venv, `pip install -r requirements.txt`, `uvicorn sinalizacao.app:app --port 8000`), rodar os testes (`python -m pytest` em `server/`, `npm test` em `app/`; a regra "toda funcao tem teste" e onde procurar quando algo quebra), rodar o app (`npm install`, `npm start`), abrir duas instancias no mesmo PC (`npm run segunda` em outro terminal; usar fone para nao microfonar; webcam pode nao abrir nas duas), onde mudar a URL do servidor (`app/config.json`), limitacoes conhecidas da v0.1 (so rede local/mesmo PC, sem TURN, e o resultado do eco da Tarefa 5).
- [ ] **Passo 2: atualizar `CLAUDE.md` e `docs/arquitetura.md`** — trocar "A definir na v0.1" pelos comandos reais; conferir se os diagramas ainda batem com o codigo.
- [ ] **Passo 3: verificacao final** — `.venv\Scripts\python -m pytest -v` → 21 passed; `npm test` → 57 passam; seguir o README do zero numa janela nova de terminal e repetir o roteiro da Tarefa 6.
- [ ] **Passo 4: checkpoint** — entregar ao usuario; o commit fica a pedido dele.
