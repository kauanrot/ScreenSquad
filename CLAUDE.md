# ScreenSquad — contexto do projeto

App desktop para Windows de compartilhamento de tela, camera e microfone entre 2 a 5 amigos, cada um na sua casa (normalmente jogando juntos). Projeto pessoal, construido em versoes pequenas para acompanhar o crescimento. Produto e escopo em `PRODUCT.md`; design de cada versao em `docs/superpowers/specs/`.

## Stack
- **App:** Electron + WebRTC em mesh (cada participante conecta direto com cada um), interface em HTML/CSS/JS
- **Servidor:** Python + FastAPI + WebSockets, apenas sinalizacao; salas em memoria, nada em banco; nenhum video passa por ele
- **Rede:** STUN publico do Google; TURN configuravel por variavel de ambiente (versoes futuras)
- **Instalador (v0.2):** electron-builder gerando `.exe` (NSIS)

## Estrutura
- `app/` — aplicativo Electron
- `server/` — servidor de sinalizacao em Python
- `docs/` — design e planos
- `docs/arquitetura.md` — diagramas (visao geral, classes, sequencia) e APIs usadas em cada parte

## Comandos
Detalhes no `README.md`.
- Servidor (em `server/`): `.\.venv\Scripts\python.exe -m uvicorn sinalizacao.app:app --port 8000`
- Testes do servidor (em `server/`): `.\.venv\Scripts\python.exe -m pytest`
- App (em `app/`): `npm start`; segunda janela no mesmo PC: `npm run segunda` (perfil separado)
- Testes do app (em `app/`): `npm test`
- Teste automatico com janelas: `electron.exe . --perfil=testeN --remote-debugging-port=922N --use-fake-device-for-media-stream` e controlar pela porta de depuracao (CDP). Chamar `node_modules/electron/dist/electron.exe` direto, nao `npx`, para que fechar a tarefa feche a janela.

## Convencoes
- Codigo, nomes e mensagens em **portugues** (sem acentos no codigo).
- Respostas do Claude em portugues.
- Nao commitar sem o usuario testar e pedir. Commits so no nome do usuario, sem `Co-Authored-By` do Claude.
- Manter simples: nada de contas, chat, canais ou historico (ver `PRODUCT.md`).
- **Toda funcao tem teste.** Ao criar ou mudar uma funcao, criar/atualizar o teste dela no mesmo passo (servidor: pytest em `server/tests/`; app: `node --test` em `app/testes/`). Quando algo quebrar, o teste deve apontar onde, sem precisar reler o codigo todo. Dependencias externas (rede, camera, Electron) entram por parametro para os testes usarem versoes falsas; arquivos que so ligam pecas (`main.js`, `preload.js`, `principal.js`) nao guardam regra propria.
- Ao mudar a arquitetura (classes, mensagens, APIs), atualizar `docs/arquitetura.md`.
