# ScreenSquad v0.2 — plano de implementacao

> **Para agentes:** SUB-SKILL OBRIGATORIO: use superpowers:subagent-driven-development ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam checkbox (`- [ ]`).

**Objetivo:** tirar o servidor do PC do usuario: sinalizacao hospedada no Render gratis (`wss://`), TURN da Cloudflare para conexoes entre casas, limite de tentativas de codigo e instalador `.exe` no GitHub Releases.

**Arquitetura:** o servidor FastAPI da v0.1 ganha tres pecas pequenas e testaveis (`limite.py`, `turn.py`, `ip_do_cliente`) e um `render.yaml`. O app ganha a escolha do endereco (`endereco.js`, processo principal), a espera pelo servidor acordando (`servidor.js`), um `ping` periodico na `Sinalizacao` e `iceServers` vindos do `entrou` no `Mesh`. O video continua direto entre os PCs; o TURN so repassa quando a conexao direta falha.

**Tecnologias:** as da v0.1 (Python 3.14, FastAPI, uvicorn, pytest + httpx2; Electron 45, JS puro, `node --test` + happy-dom) + Render (Blueprint), API de TURN da Cloudflare (via `urllib` da biblioteca padrao, sem dependencia nova), electron-builder (NSIS).

**Spec:** `docs/superpowers/specs/2026-12-16-screensquad-v0.2-design.md` (ler junto com `CLAUDE.md`, `PRODUCT.md` e `docs/arquitetura.md`).

## Restricoes globais

- **Toda funcao tem teste**, teste primeiro (ver falhar, implementar, ver passar). Servidor: pytest em `server/tests/`, rodado com `.\.venv\Scripts\python.exe -m pytest` em `server/`. App: `npm test` em `app/`.
- Dependencias externas entram por parametro com padrao real (relogio, temporizador, chamada HTTP, WebSocket). `main.js`, `preload.js` e `principal.js` so ligam pecas.
- Mudou classe, mensagem ou API → atualizar `docs/arquitetura.md`.
- Codigo, nomes e mensagens em portugues, **sem acentos no codigo** (inclui textos da interface).
- Nada de contas, chat, canais, historico ou dado salvo no servidor.
- **Nao commitar nem dar push sem o usuario pedir.** Commits no nome dele, sem `Co-Authored-By`. O Render publica a partir do `main` no GitHub, entao todo deploy passa por um checkpoint em que o usuario pede commit + push.
- **Contas e segredos sao do usuario:** ele cria as contas no Render e na Cloudflare e cola `TURN_KEY_ID` / `TURN_API_TOKEN` no painel do Render. Nenhum segredo no repositorio, no app ou digitado pelo Claude.
- Publicar o release no GitHub so com aprovacao explicita do usuario.
- Render gratis: dorme apos 15 min sem trafego de entrada; acorda em ~1 min; pode reiniciar a qualquer momento.
- Limite de tentativas: **10** `entrar` com codigo invalido **por IP por 60 s**. Mensagens com mais de **64 KB** sao ignoradas. `ping` do app a cada **60 s**. Espera pelo servidor: ate **90 s**. TTL das credenciais TURN: **86400 s**.
- STUN sem TURN: `stun:stun.cloudflare.com:3478` e `stun:stun.l.google.com:19302`.

## Foco de revisao

1. **Servidor dormindo quando alguem clica Criar:** aparece "Ligando o servidor..." e a pessoa entra quando ele acorda, sem erro e sem clicar de novo. (Testes de `conectarComEspera`, Tarefa 5; medicao real de acordar, Tarefa 3.)
2. **Cloudflare fora do ar, chave errada ou sem chave:** a sala funciona so com STUN; entrar nunca falha por causa do TURN. (`test_gerar_ice_servers_sem_chave`, `test_gerar_ice_servers_com_falha`, Tarefa 2.)
3. **Sala aberta 20+ minutos sem ninguem mexer:** a conexao com o servidor nao cai. (Medicao da Tarefa 3; se cair, PARAR e decidir com o usuario.)
4. **Amigo atras de CGNAT:** a conexao fecha pelo TURN. (Verificacao com `--so-turn`, Tarefa 6.)
5. **Codigo errado repetido:** a 11a tentativa no mesmo minuto e bloqueada, outro IP nao e afetado e depois de 60 s volta a liberar. (Testes de `LimiteTentativas`, Tarefa 1.)

---

## Estrutura de arquivos

```
render.yaml                          (novo) Blueprint do Render
server/
  requirements.txt                   so producao: fastapi, uvicorn[standard]
  requirements-dev.txt               (novo) -r requirements.txt + pytest + httpx2
  sinalizacao/limite.py              (novo) LimiteTentativas
  sinalizacao/turn.py                (novo) STUN_PADRAO, gerar_ice_servers, filtrar_porta_53
  sinalizacao/app.py                 ip_do_cliente, limite, tamanho maximo, iceServers no entrou
  tests/test_limite.py               (novo)
  tests/test_turn.py                 (novo)
  tests/test_ws.py                   novos testes de ws
app/
  config.json                        {"servidor": "wss://...", "servidorLocal": "ws://localhost:8000/ws"}
  endereco.js                        (novo, CommonJS) escolherServidor, lerOpcao
  main.js / preload.js               ligam endereco.js; passam servidor e soTurn para a interface
  package.json                       0.2.0, script "nuvem", "dist", config do electron-builder
  renderer/index.html                CSP com http(s) para acordar o servidor
  renderer/js/servidor.js            (novo) urlHttp, conectarComEspera
  renderer/js/sinalizacao.js         ping periodico
  renderer/js/mesh.js                definirIceServers
  renderer/js/avisos.js              muitas_tentativas, servidor_acordando
  renderer/js/principal.js           liga tudo
  testes/endereco.test.mjs           (novo)
  testes/servidor.test.mjs           (novo)
```

## Protocolo: o que muda

- Cliente → servidor: `{"tipo": "ping"}` (sem resposta).
- `entrou` ganha `iceServers`: lista no formato do `RTCPeerConnection` (`[{urls, username?, credential?}]`).
- `erro` ganha o motivo `muitas_tentativas`.

---

### Tarefa 1: Limite de tentativas, tamanho maximo e ping (servidor)

**Files:**
- Create: `server/sinalizacao/limite.py`, `server/tests/test_limite.py`
- Modify: `server/sinalizacao/app.py`, `server/tests/test_ws.py`

**Interfaces:**
- Produces: `LimiteTentativas(maximo=10, janela=60.0, relogio=time.monotonic)` com `bloqueado(ip: str) -> bool` e `registrar_falha(ip: str) -> None`; `ip_do_cliente(cabecalhos: Mapping[str, str], host: str | None) -> str`; em `app.py`, `limite = LimiteTentativas()` no nivel do modulo e `TAMANHO_MAXIMO = 65536`.

- [ ] **Passo 1: testes de `LimiteTentativas`** (relogio falso: lista com o tempo atual)
  - `test_libera_ate_o_maximo`: 9 falhas → `bloqueado("1.1.1.1") is False`; a 10a → `True`.
  - `test_outro_ip_nao_e_afetado`: 10 falhas em `"1.1.1.1"` → `bloqueado("2.2.2.2") is False`.
  - `test_libera_depois_da_janela`: 10 falhas em t=0 → em t=60.1 `bloqueado` e `False`.
  - `test_janela_deslizante`: 5 falhas em t=0 e 5 em t=30 → em t=30 `bloqueado` e `True`; em t=61 e `False` (so as 5 de t=30 ainda contam); mais 5 em t=61 → `True`.
  - `test_ip_sem_falhas_nao_guarda_nada`: `bloqueado` num IP novo nao cria entrada (`len(limite._falhas) == 0`).
- [ ] **Passo 2:** rodar `python -m pytest tests/test_limite.py` → FAIL (modulo nao existe).
- [ ] **Passo 3:** implementar em `limite.py` (dict ip → deque de tempos; descartar os mais velhos que `janela` a cada consulta; apagar a chave quando a deque esvazia).
- [ ] **Passo 4:** rodar → PASS.
- [ ] **Passo 5: testes de ws** em `test_ws.py` (a fixture tambem troca `modulo.limite` por um `LimiteTentativas()` novo):
  - `test_ip_do_cliente_usa_ultimo_do_forwarded`: `ip_do_cliente({"x-forwarded-for": "9.9.9.9, 5.5.5.5"}, "10.0.0.1") == "5.5.5.5"`.
  - `test_ip_do_cliente_sem_forwarded`: `ip_do_cliente({}, "10.0.0.1") == "10.0.0.1"`; `ip_do_cliente({}, None) == "desconhecido"`.
  - `test_codigo_errado_repetido_bloqueia`: 10 conexoes com `entrar` em `"ZZZ-ZZZ"` recebem `codigo_invalido`; a 11a recebe `{"tipo": "erro", "motivo": "muitas_tentativas"}`.
  - `test_bloqueado_nem_com_codigo_certo`: depois das 10 falhas, `entrar` com o codigo de uma sala real tambem recebe `muitas_tentativas`; `criar` tambem.
  - `test_ping_nao_responde`: depois de `criar`, mandar `{"tipo": "ping"}` e em seguida um `sinal` para si mesmo → a proxima mensagem recebida e o `sinal` (o ping nao gerou nada).
  - `test_mensagem_grande_e_ignorada`: `criar` com `apelido` de 70.000 caracteres nao recebe resposta; um `criar` normal em seguida recebe `entrou`.
- [ ] **Passo 6:** rodar `python -m pytest` → os novos FAIL.
- [ ] **Passo 7:** em `app.py`: calcular o IP com `ip_do_cliente(websocket.headers, websocket.client.host if websocket.client else None)`; antes de `criar`/`entrar`, se `limite.bloqueado(ip)`, mandar `muitas_tentativas` e fechar; em `CodigoInvalido`, `limite.registrar_falha(ip)`; ignorar textos com `len > TAMANHO_MAXIMO`.
- [ ] **Passo 8:** rodar `python -m pytest` → todos PASS (23 antigos + novos).

### Tarefa 2: TURN e `iceServers` no `entrou` (servidor)

**Files:**
- Create: `server/sinalizacao/turn.py`, `server/tests/test_turn.py`
- Modify: `server/sinalizacao/app.py`, `server/tests/test_ws.py`

**Interfaces:**
- Produces: `STUN_PADRAO = [{"urls": ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"]}]`; `filtrar_porta_53(servidores: list[dict]) -> list[dict]`; `async gerar_ice_servers(key_id: str | None, token: str | None, pedir=pedir_cloudflare) -> list[dict]`; `pedir_cloudflare(key_id, token) -> dict` (sincrona, `urllib.request`, timeout 5 s, POST em `https://rtc.live.cloudflare.com/v1/turn/keys/{key_id}/credentials/generate-ice-servers` com `Authorization: Bearer {token}` e corpo `{"ttl": 86400}`); em `app.py`, `async obter_ice_servers() -> list[dict]` lendo `TURN_KEY_ID` e `TURN_API_TOKEN` do ambiente.

- [ ] **Passo 1: testes** (`pedir` falso; usar `asyncio.run`)
  - `test_gerar_ice_servers_sem_chave`: `key_id=None` → devolve `STUN_PADRAO` e o `pedir` falso nao foi chamado.
  - `test_gerar_ice_servers_com_chave`: `pedir` devolve `{"iceServers": [{"urls": ["stun:stun.cloudflare.com:3478"]}, {"urls": ["turn:turn.cloudflare.com:3478?transport=udp"], "username": "u", "credential": "c"}]}` → resultado contem o servidor `turn:` com `username == "u"` e `credential == "c"`; o `pedir` recebeu `("k", "t")`.
  - `test_gerar_ice_servers_com_falha`: `pedir` levanta `OSError` → devolve `STUN_PADRAO`.
  - `test_gerar_ice_servers_resposta_estranha`: `pedir` devolve `{}` → `STUN_PADRAO`.
  - `test_filtrar_porta_53`: `[{"urls": ["turn:a:53?transport=udp", "turn:a:3478?transport=udp"]}]` → `[{"urls": ["turn:a:3478?transport=udp"]}]`; servidor que fica sem nenhuma url sai da lista.
- [ ] **Passo 2:** rodar → FAIL.
- [ ] **Passo 3:** implementar `turn.py`; `pedir` roda em `asyncio.to_thread`; qualquer excecao ou resposta sem lista `iceServers` → `STUN_PADRAO`; resultado passa por `filtrar_porta_53` (navegadores travam em TURN na porta 53, conforme a doc da Cloudflare).
- [ ] **Passo 4:** rodar → PASS.
- [ ] **Passo 5: teste de ws** `test_entrou_traz_ice_servers`: com `monkeypatch.setattr(modulo, "obter_ice_servers", falso)` devolvendo `[{"urls": ["turn:x"]}]`, o `entrou` de `criar` e o de `entrar` trazem `iceServers == [{"urls": ["turn:x"]}]`. A fixture `cliente` troca `obter_ice_servers` por um falso que devolve `STUN_PADRAO` (nenhum teste chama a rede).
- [ ] **Passo 6:** rodar → FAIL; em `app.py`, chamar `await obter_ice_servers()` depois de `salas.entrar` dar certo e incluir no `entrou`; rodar `python -m pytest` → todos PASS.

### Tarefa 3: Deploy no Render e medicao de risco

**Files:**
- Create: `render.yaml`, `server/requirements-dev.txt`
- Modify: `server/requirements.txt`, `README.md` (secao do servidor na nuvem)

- [ ] **Passo 1:** `requirements.txt` = `fastapi`, `uvicorn[standard]`; `requirements-dev.txt` = `-r requirements.txt`, `pytest`, `httpx2`. Rodar `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` e `python -m pytest` → PASS.
- [ ] **Passo 2:** `render.yaml`: um servico `type: web`, `name: screensquad`, `runtime: python`, `plan: free`, `rootDir: server`, `buildCommand: pip install -r requirements.txt`, `startCommand: uvicorn sinalizacao.app:app --host 0.0.0.0 --port $PORT`, `healthCheckPath: /`, `autoDeploy: true`, `envVars`: `PYTHON_VERSION` = `3.14.7` (se o build do Render recusar, usar a 3.13 mais nova e anotar), `TURN_KEY_ID` e `TURN_API_TOKEN` com `sync: false`.
- [ ] **Passo 3: CHECKPOINT do usuario.** Mostrar a diferenca das Tarefas 1-3. O usuario testa e, se quiser, pede commit + push. Depois, guiar: criar conta no Render (entrar com GitHub), New → Blueprint → repositorio `ScreenSquad` → aplicar. TURN fica vazio por enquanto. Esperar ele dizer o endereco que o Render deu.
- [ ] **Passo 4:** verificar `GET https://<endereco>/` → `{"ok":true}`; script em node (scratchpad) abre `wss://<endereco>/ws`, manda `criar` e recebe `entrou` com `iceServers == STUN_PADRAO`.
- [ ] **Passo 5: medicao do risco.** Script em node: duas conexoes na mesma sala, `ping` a cada 60 s, por 20 minutos, registrando qualquer `close`. Esperado: nenhuma queda. **Se cair:** PARAR e levar ao usuario as opcoes do design (reconexao ao servidor sem derrubar o video, ou Cloudflare Workers).
- [ ] **Passo 6: medicao de acordar.** Depois de 16+ minutos sem nenhuma conexao, medir quanto tempo leva do `new WebSocket` ate o `entrou` e se a primeira tentativa falha ou fica pendurada. Anotar no ledger: define o comportamento esperado da Tarefa 5.

### Tarefa 4: Endereco do servidor e avisos novos (app)

**Files:**
- Create: `app/endereco.js`, `app/testes/endereco.test.mjs`
- Modify: `app/config.json`, `app/main.js`, `app/preload.js`, `app/package.json`, `app/renderer/index.html`, `app/renderer/js/avisos.js`, `app/testes/avisos.test.mjs`

**Interfaces:**
- Produces: `escolherServidor({ empacotado: boolean, argumentos: string[], config: {servidor, servidorLocal} }) -> string`; `lerOpcao(argumentos: string[], nome: string) -> string | null` (para `--nome=valor`; `--nome` sozinho → `''`); `window.screensquad.servidor` (string) e `window.screensquad.soTurn` (boolean) no lugar de `window.screensquad.config`.

- [ ] **Passo 1: testes**
  - `escolherServidor usa a nuvem quando empacotado`: `empacotado: true` → `config.servidor`.
  - `escolherServidor usa o local no npm start`: `empacotado: false`, sem `--nuvem` → `config.servidorLocal`.
  - `escolherServidor usa a nuvem com --nuvem`: `empacotado: false, argumentos: ['--nuvem']` → `config.servidor`.
  - `lerOpcao` devolve valor, `''` para flag sozinha e `null` quando ausente.
  - `textoAviso('muitas_tentativas') === 'Muitas tentativas. Espere um minuto e tente de novo.'`; `textoAviso('servidor_acordando') === 'Ligando o servidor, aguarde... (pode levar 1 minuto)'`.
- [ ] **Passo 2:** `npm test` → FAIL.
- [ ] **Passo 3:** implementar `endereco.js` e os textos; `config.json` com `servidor` (endereco do Render, com `/ws`) e `servidorLocal`; `main.js` le o config, chama `escolherServidor({ empacotado: app.isPackaged, argumentos: process.argv, config })` e passa `--servidor-escolhido=<url>` e, se houver, `--so-turn` em `webPreferences.additionalArguments`; `preload.js` le com `lerOpcao(process.argv, ...)`.
- [ ] **Passo 4:** `package.json`: `"version": "0.2.0"`, script `"nuvem": "electron . --nuvem"`. CSP: `connect-src 'self' ws: wss: http://localhost:8000 https:`.
- [ ] **Passo 5:** `npm test` → PASS; `npm start` abre e entra no servidor local como antes.

### Tarefa 5: Esperar o servidor, ping e `iceServers` no mesh (app)

**Files:**
- Create: `app/renderer/js/servidor.js`, `app/testes/servidor.test.mjs`
- Modify: `app/renderer/js/sinalizacao.js`, `app/renderer/js/mesh.js`, `app/renderer/js/principal.js`, `app/testes/sinalizacao.test.mjs`, `app/testes/mesh.test.mjs`, `app/testes/falsos.mjs`

**Interfaces:**
- Consumes: `window.screensquad.servidor`, `soTurn` (Tarefa 4); `iceServers` no `entrou` (Tarefa 2).
- Produces: `urlHttp(urlWs: string) -> string` (`wss://h/ws` → `https://h/`, `ws://localhost:8000/ws` → `http://localhost:8000/`); `conectarComEspera(criar: () => Sinalizacao, { limiteMs = 90000, intervaloMs = 3000, tentativaMs = 15000, aoEsperar = () => {}, esperar, agora } = {}) -> Promise<Sinalizacao>` (rejeita com `Error('servidor_fora')`); `Sinalizacao(url, ClasseWebSocket, temporizador = { setInterval, clearInterval }, intervaloPing = 60000)`; `Mesh.definirIceServers(lista: array, soRelay = false)`.

- [ ] **Passo 1: testes de `servidor.js`** (tempo falso: `agora` e `esperar` controlados; `criar` devolve objetos com `conectar()` e `fechar()` falsos)
  - `urlHttp` nos dois casos acima.
  - `conecta de primeira sem chamar aoEsperar`.
  - `tenta de novo depois de falhar e chama aoEsperar uma vez so`: 3 falhas e depois sucesso → resolve com a 4a sinalizacao; `aoEsperar` chamado 1 vez; `esperar` chamado com `intervaloMs`.
  - `desiste depois do limite`: todas falham e `agora` passa de 90000 → rejeita com `servidor_fora`; as sinalizacoes que falharam foram fechadas.
  - `tentativa pendurada conta como falha`: `conectar()` que nunca resolve → depois de `tentativaMs` chama `fechar()` dela e tenta outra.
- [ ] **Passo 2: testes de ping na `Sinalizacao`** (temporizador falso que guarda a funcao e o intervalo)
  - `manda ping a cada intervalo depois de abrir`: apos `open`, disparar o temporizador → `{"tipo":"ping"}` enviado; intervalo `60000`.
  - `para o ping ao fechar`: `fechar()` → `clearInterval` chamado; `close` inesperado tambem para.
  - `nao manda ping antes de abrir`.
- [ ] **Passo 3: testes do `Mesh`**
  - `definirIceServers muda a config das proximas conexoes`: depois de `definirIceServers([{urls: 'turn:x'}])`, `conectarCom` cria a conexao com `iceServers` igual a lista.
  - `soRelay poe iceTransportPolicy relay`.
  - `lista vazia ou invalida mantem a config padrao`.
- [ ] **Passo 4:** `npm test` → os novos FAIL.
- [ ] **Passo 5:** implementar. `principal.js`: ao carregar, `fetch(urlHttp(servidor)).catch(() => {})` para comecar a acordar; `iniciar` usa `conectarComEspera(() => new Sinalizacao(servidor), { aoEsperar: () => avisar('servidor_acordando', fixo) })` e esconde o aviso ao conectar; no `entrou`, `mesh.definirIceServers(e.detail.iceServers, soTurn)` antes de `conectarCom`. Respostas a ofertas so chegam depois do `entrou`, entao a config ja esta certa.
- [ ] **Passo 6:** `npm test` → todos PASS.
- [ ] **Passo 7: verificacao real.** Com o servidor local: duas janelas de teste (CDP) fazem o roteiro da etapa 1 da v0.1 (entram, audio chega). Com `--nuvem`: idem contra o Render. Com o Render dormindo (16+ min sem uso): clicar Criar mostra "Ligando o servidor..." e entra sozinho quando ele acorda.
- [ ] **Passo 8: CHECKPOINT do usuario** com `npm run nuvem` em duas janelas. Ele testa; commit + push so se pedir.

### Tarefa 6: TURN de verdade

- [ ] **Passo 1:** guiar o usuario: na Cloudflare, Realtime → TURN → criar chave; copiar o Key ID e o API token para `TURN_KEY_ID` e `TURN_API_TOKEN` no painel do Render (Environment) e salvar (o Render reinicia o servico).
- [ ] **Passo 2:** script node: `criar` no `wss` → `iceServers` contem `turn:` com `username` e `credential`, e nenhuma url na porta 53.
- [ ] **Passo 3:** duas janelas com `--nuvem --so-turn`: a conexao fica `connected` e o par escolhido no `getStats()` e do tipo `relay`; o audio chega. Sem `--so-turn`, continua conectando direto (`host`/`srflx`).

### Tarefa 7: Instalador, docs e release

**Files:**
- Modify: `app/package.json`, `README.md`, `docs/arquitetura.md`, `PRODUCT.md`, `CLAUDE.md` (comandos novos)

- [ ] **Passo 1:** `npm install --save-dev electron-builder`; em `package.json`, `"build"`: `appId: "io.github.kauanrot.screensquad"`, `productName: "ScreenSquad"`, `files`: `main.js`, `preload.js`, `fontes.js`, `endereco.js`, `config.json`, `renderer/**` (sem `testes/`), `win.target: nsis` x64, `artifactName: "ScreenSquad-Setup-${version}.${ext}"`; script `"dist": "electron-builder --win nsis"`.
- [ ] **Passo 2:** `npm run dist` → existe `app/dist/ScreenSquad-Setup-0.2.0.exe`. Instalar, abrir pelo menu Iniciar: o app conecta no Render sem configurar nada (confirmar pelo DevTools, F12, que a URL e a `wss://`), microfone, camera e tela funcionam como no `npm start`.
- [ ] **Passo 3: docs.** README: secao "Instalar" (baixar o `.exe` em Releases, aviso do SmartScreen: "Mais informacoes" → "Executar assim mesmo"), "Servidor na nuvem" (Render Blueprint, variaveis do TURN), `npm run nuvem`, `--so-turn`, `npm run dist`, e limitacoes novas (servidor dormindo ~1 min, reinicio derruba a sala). `docs/arquitetura.md`: visao geral com Render e TURN, `limite.py`, `turn.py`, `servidor.js`, `endereco.js`, mensagens novas. `PRODUCT.md`: v0.2 com Render + TURN; TURN sai de "Depois". `CLAUDE.md`: comandos `npm run nuvem` e `npm run dist`.
- [ ] **Passo 4:** `python -m pytest` e `npm test` → todos PASS.
- [ ] **Passo 5: CHECKPOINT do usuario.** Ele instala e testa; pede commit + push. Com aprovacao explicita: `gh release create v0.2.0 app/dist/ScreenSquad-Setup-0.2.0.exe --title "ScreenSquad v0.2.0" --notes "<resumo>"`.
- [ ] **Passo 6:** teste final do usuario com um amigo em outra casa, baixando pelo Releases.

---

## Parte 2: troca para Cloudflare (substitui Tarefas 1-3 e o servidor Python)

As Tarefas 1, 2, 4 e 5 ja foram feitas em Python/app. A regra delas e portada, com os mesmos casos de teste. Tarefa 3 (Render) e cancelada.

**Estrutura nova de `server/`:** `package.json` (type module; scripts `dev` = `wrangler dev`, `deploy` = `wrangler deploy`, `test` = `node --test "testes/*.test.mjs"`), `wrangler.jsonc` (Durable Object `Central`, migracao `new_sqlite_classes`), `src/salas.js`, `src/limite.js`, `src/turn.js`, `src/protocolo.js`, `src/index.js`, `testes/*.test.mjs`.

### Tarefa C1: salas, limite e TURN em JS
- `src/salas.js`: `LIMITE = 5`, `ALFABETO`, `gerarCodigo(aleatorio = crypto)`, `normalizarCodigo(texto)`, `CodigoInvalido`, `SalaCheia`, classe `Salas` com `criar()`, `entrar(codigo, id, apelido)`, `sair(codigo, id)`, `participantes(codigo)`, `existe(codigo)` e `Salas.de(lista: [{id, codigo, apelido}])` (remonta a partir das etiquetas).
- `src/limite.js`: `LimiteTentativas({maximo = 10, janela = 60000, relogio = Date.now})`, `bloqueado(ip)`, `registrarFalha(ip)`.
- `src/turn.js`: `STUN_PADRAO`, `filtrarPorta53(lista)`, `gerarIceServers(keyId, token, pedir = pedirCloudflare)`, `pedirCloudflare(keyId, token)` (fetch com `AbortSignal.timeout(5000)`).
- Testes: os de `test_salas.py`, `test_limite.py` e `test_turn.py`, mesmos nomes em portugues, mais `Salas.de remonta as salas na ordem de chegada`.

### Tarefa C2: protocolo
- `src/protocolo.js`: `TAMANHO_APELIDO = 20`, `TAMANHO_MAXIMO = 65536`, `limparApelido`, `ipDoCliente(cabecalhos)` (`cf-connecting-ip`, senao `desconhecido`) e classe `Protocolo({ conexoes, limite, obterIceServers, gerarId })` com `async aoMensagem(conexao, texto)` e `aoFechar(conexao)`. `conexoes()` devolve as conexoes abertas; cada uma tem `dados` (etiqueta), `guardar(dados)`, `enviar(msg)`, `fechar()`. As salas saem de `Salas.de(conexoes com codigo)`.
- Testes: todos os casos de `test_ws.py` com conexoes falsas (entrar/criar, participantes, chegou, sinal so na sala, sinal para si, codigo invalido, sala cheia, apelido vazio/longo, desconectar avisa, ultimo sair apaga, json invalido, ping ignorado, mensagem grande, limite e bloqueio por IP, iceServers no entrou e a busca do TURN antes de entrar).

### Tarefa C3: Worker + Durable Object
- `src/index.js`: `GET /` → `{"ok":true}`; `/ws` com `Upgrade: websocket` → Durable Object `central`; outro → 404. `Central` aceita com `ctx.acceptWebSocket`, guarda `{ip}` na etiqueta, liga `webSocketMessage`/`webSocketClose`/`webSocketError` ao `Protocolo`, configura o auto-response do ping.
- Verificar com `npx wrangler dev`: script node com duas conexoes (criar, entrar, chegou, sinal, saiu, ping → pong).

### Tarefa C4: app contra o servidor novo
- `config.json` `servidorLocal` = `ws://localhost:8787/ws`; CSP com `http://localhost:8787`; tirar o GET de acordar (e `urlHttp`); aviso `servidor_acordando` → "Conectando ao servidor, aguarde..."; `limiteMs` padrao 30000. Testes atualizados.
- Verificar com duas janelas (CDP) contra o `wrangler dev`: entram, audio chega, ping recebe pong, 0 erros.

### Tarefa C5: limpar e documentar
- Remover `server/sinalizacao`, `server/tests`, `requirements*.txt`, `pytest.ini`, `render.yaml`. README, `docs/arquitetura.md`, `CLAUDE.md`, `PRODUCT.md` para Cloudflare. Gerar o instalador de novo.
- Checkpoint do usuario (local). Depois: conta Cloudflare, `wrangler login`, deploy aprovado, TURN, push, release.
