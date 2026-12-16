# ScreenSquad v0.3 (tela cheia e qualidade) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modo tela cheia com barra flutuante e escolha de qualidade da tela (720p/1080p, 30/60 fps) que realmente chega ao amigo.

**Architecture:** Um modulo puro `qualidade.js` guarda as quatro opcoes e monta as restricoes de captura e os parametros de envio. `midia.js` captura na opcao, `mesh.js` aplica `maxBitrate`/`maxFramerate`/`degradationPreference` em cada conexao (inclusive ao ficar `connected`), o seletor ganha a linha de qualidade, a grade ganha o botao e o estado de tela cheia, e `inatividade.js` esconde a barra apos 3 s parado. `principal.js` so liga as pecas.

**Tech Stack:** Electron 45, WebRTC, HTML/CSS/JS, `node --test` + happy-dom.

**Spec:** `docs/superpowers/specs/2026-12-16-screensquad-v0.3-design.md`

## Global Constraints

- Codigo, nomes e mensagens em portugues, sem acentos no codigo (inclusive textos da interface).
- Toda funcao nova ou mudada tem teste no mesmo passo (`app/testes/`, `node --test`); dependencias externas por parametro.
- `principal.js`, `main.js`, `preload.js` nao guardam regra propria.
- Nenhuma biblioteca nova.
- Nao commitar sem o usuario testar e pedir; sem `Co-Authored-By`.
- Ao mudar classes/mensagens, atualizar `docs/arquitetura.md`.
- Opcoes exatas: `720p30` 1280x720 30 fps 2 500 000; `720p60` 1280x720 60 fps 4 000 000; `1080p30` 1920x1080 30 fps 5 000 000; `1080p60` 1920x1080 60 fps 8 000 000. Padrao `1080p30`. Texto: "Usa cerca de N Mbps de upload para cada amigo assistindo." (N = 2,5 / 4 / 5 / 8). `degradationPreference` `maintain-framerate` em 60 fps, `balanced` em 30.
- Barra flutuante some apos 3000 ms sem mexer o mouse.

## Review Focus

1. Quem entra na sala depois de a tela ja estar ligada: deve receber a qualidade escolhida (parametros reaplicados no `connected`).
2. Valor salvo invalido no `localStorage` (versao antiga, texto qualquer): cai no padrao `1080p30`, sem quebrar o seletor.
3. Sair da tela cheia por Esc ou pelo Windows (nao pelo botao): a classe `tela-cheia` sai e a barra volta ao normal.
4. A pessoa em tela cheia sai da sala ou para de compartilhar: a tela cheia fecha, sem ficar uma tela preta.
5. A captura real em 1080p 60 entrega mesmo ~60 fps e 1920 de largura (`outbound-rtp`), e nao 30.

---

### Task 1: `qualidade.js`

**Files:** Create `app/renderer/js/qualidade.js`; Test `app/testes/qualidade.test.mjs`

**Interfaces — Produces:**
- `QUALIDADES: Record<string, {id, rotulo, largura, altura, fps, bitrate, upload}>` na ordem `720p30, 720p60, 1080p30, 1080p60`; `rotulo` "720p 30" etc.; `upload` "2,5" / "4" / "5" / "8".
- `QUALIDADE_PADRAO = '1080p30'`
- `obterQualidade(id: unknown) -> objeto` (id desconhecido → padrao)
- `restricoesCaptura(q) -> { width: {max}, height: {max}, frameRate: {ideal: fps, max: fps} }`
- `aplicarParametros(parametros, q) -> parametros` (garante `encodings[0]`, poe `maxBitrate`, `maxFramerate`, `degradationPreference`)
- `textoUpload(q) -> string`

- [ ] Testes: as 4 opcoes com os valores exatos da tabela; `obterQualidade('xyz')`, `obterQualidade(null)` → `1080p30`; `restricoesCaptura(1080p60)` deepEqual `{width:{max:1920},height:{max:1080},frameRate:{ideal:60,max:60}}`; `aplicarParametros({encodings:[]}, 720p60)` cria encoding com `maxBitrate 4000000, maxFramerate 60, degradationPreference 'maintain-framerate'`; 30 fps → `'balanced'`; mantem outros campos do encoding; `textoUpload(720p30)` = "Usa cerca de 2,5 Mbps de upload para cada amigo assistindo."
- [ ] Rodar `npm test` em `app/` → falham (modulo nao existe). Implementar. Rodar → passam.

### Task 2: captura na qualidade escolhida

**Files:** Modify `app/renderer/js/midia.js`; Test `app/testes/midia.test.mjs`

**Interfaces — Consumes:** `restricoesCaptura`, `obterQualidade` (Task 1). **Produces:** `capturarTela(id, comSom, qualidade = QUALIDADE_PADRAO)`.

- [ ] Trocar o teste "pede no maximo 1920x1080 a 30 fps" por: sem terceiro argumento pede `restricoesCaptura(1080p30)`; com `'720p60'` pede `{width:{max:1280},height:{max:720},frameRate:{ideal:60,max:60}}`. Ver falhar, implementar, ver passar.

### Task 3: parametros de envio no mesh

**Files:** Modify `app/renderer/js/mesh.js`; Test `app/testes/mesh.test.mjs`

**Interfaces — Consumes:** `obterQualidade`, `aplicarParametros`. **Produces:** `mesh.definirQualidadeTela(id: string)` (guarda em `this.qualidadeTela`, padrao `1080p30`, e reaplica nos pares com tela ligada); `_aplicar` usa `aplicarParametros` em vez de `FPS_TELA` (remover a constante); ao `connectionstatechange` → `connected`, reaplica os parametros da tela daquele par.

- [ ] Testes (trocar "limita maxFramerate a 30"): padrao poe `maxBitrate 5000000, maxFramerate 30`; `definirQualidadeTela('1080p60')` antes de `trocarTrilha('tela')` poe `8000000/60/maintain-framerate`; `definirQualidadeTela` com a tela ja ligada reaplica no sender; par que fica `connected` com tela ligada recebe os parametros de novo (`parametrosAplicados` cresce); sem tela ligada o `connected` nao chama `setParameters`. Manter "falha ao ajustar parametros nao impede a troca" e "outro slot nao mexe". Ver falhar, implementar, ver passar.

### Task 4: linha de qualidade no seletor

**Files:** Modify `app/renderer/js/seletor.js`, `app/renderer/estilo.css`; Test `app/testes/seletor.test.mjs`

**Interfaces — Consumes:** `QUALIDADES`, `obterQualidade`, `textoUpload`. **Produces:** `abrirSeletor(fontes, somMarcado, qualidade = QUALIDADE_PADRAO)` resolve `{ id, comSom, qualidade }` ou `null`.

- [ ] Testes: mostra 4 botoes `.qualidade` com os rotulos, o da qualidade recebida com `aria-pressed="true"`; texto `.upload` = `textoUpload` da marcada; clicar em "720p 60" marca ele, desmarca o anterior e troca o texto; clicar numa fonte resolve com `qualidade: '720p60'`; qualidade invalida recebida marca `1080p30`; os testes antigos passam a esperar `qualidade` no resultado. Ver falhar, implementar (linha entre a lista e o rodape), ver passar.

### Task 5: tela cheia na grade e barra que se esconde

**Files:** Modify `app/renderer/js/grade.js`, Create `app/renderer/js/inatividade.js`; Test `app/testes/grade.test.mjs`, Create `app/testes/inatividade.test.mjs`

**Interfaces — Produces:**
- Grade: cada quadro ganha `button.botao-tela-cheia` (title "Tela cheia"); clicar nele chama `aoPedirTelaCheia(id)` (callback do construtor, 3o parametro, padrao no-op) e **nao** dispara o ampliar. `grade.entrarTelaCheia(id)`: amplia o quadro e marca `tela-cheia` na grade; `grade.sairTelaCheia()`: tira a marca e volta para a grade; `grade.telaCheiaId`. `remover(id)` do quadro em tela cheia chama `aoSairTelaCheia()` (4o parametro) e sai.
- Grade: `mostrarSelo(id, texto | null)` escreve/esconde `.selo` do quadro.
- `ocultarAposInatividade(elemento, { esperaMs = 3000, temporizador = { setTimeout, clearTimeout } }) -> { mexeu(), parar() }`: `mexeu()` tira a classe `oculta` e reinicia o prazo; ao vencer poe `oculta`; `parar()` cancela e tira `oculta`.

- [ ] Testes da grade: botao existe; clique chama o callback com o id e nao amplia; `entrarTelaCheia`/`sairTelaCheia` mudam classes e `telaCheiaId`; `remover` do quadro em tela cheia chama `aoSairTelaCheia`; `mostrarSelo`. Testes de `inatividade` com temporizador falso: oculta depois de 3000 ms, `mexeu()` reinicia, `parar()` limpa. Ver falhar, implementar, ver passar.

### Task 6: ligar tudo, conferir de verdade e documentar

**Files:** Modify `app/renderer/js/principal.js`, `app/renderer/index.html`, `app/renderer/estilo.css`, `app/package.json` (versao 0.3.0), `docs/arquitetura.md`, `README.md`, `PRODUCT.md`

- [ ] `principal.js`: le/grava `localStorage.qualidade` (via `obterQualidade`); passa para `abrirSeletor` e `capturarTela`; `mesh.definirQualidadeTela` antes de trocar a trilha; `definirEstado({ tela: true, qualidade })`; no evento `estado` dos outros, `grade.mostrarSelo(id, tela ? `${apelido} · ${rotulo}` : null)`; `aoPedirTelaCheia` → `grade.entrarTelaCheia(id)` + `secaoSala.requestFullscreen()` + mostra a barra flutuante; `fullscreenchange` sem elemento → `grade.sairTelaCheia()`; barra flutuante com os mesmos botoes (reusar os handlers de `alternar`), `mousemove` → `mexeu()`; ao sair da sala ou parar a tela mostrada em tela cheia, `document.exitFullscreen()`.
- [ ] `index.html`/`estilo.css`: barra flutuante (`.barra-flutuante`, escondida fora da tela cheia, `.oculta` com opacidade 0 e sem cursor), `.sala.tela-cheia` esconde `.topo` e `.barra`, quadro sem borda/raio, botao de tela cheia so no hover, `.selo` no canto.
- [ ] `npm test` em `app/` → tudo passa.
- [ ] Conferencia real (CDP, duas janelas `--local` com `wrangler dev`, sem aparelho falso para a tela): A compartilha a tela com `1080p60`; em B, `getStats` do `inbound-rtp` de video mostra `frameWidth` 1920 e `framesPerSecond` > 45 depois de ~10 s; em A, `outbound-rtp` com `targetBitrate`/`bytesSent` subindo acima de ~3 Mbps; selo em B "· 1080p 60"; tela cheia em B esconde topo/barra e mostra a barra flutuante, que some apos 3 s; Esc volta. Repetir com `720p30` → largura 1280, fps ~30.
- [ ] Atualizar `docs/arquitetura.md` (qualidade.js, inatividade.js, `estado.qualidade`, parametros de envio), README (como escolher qualidade e tela cheia), PRODUCT (v0.3). Gerar instalador (`npm run dist`). Parar no checkpoint do usuario.
