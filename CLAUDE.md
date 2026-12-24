# ScreenSquad — contexto do projeto

App desktop para Windows de compartilhamento de tela, camera e microfone entre 2 a 5 amigos, cada um na sua casa (normalmente jogando juntos). Projeto pessoal, construido em versoes pequenas para acompanhar o crescimento. Produto e escopo em `PRODUCT.md`; design de cada versao em `docs/superpowers/specs/`.

## Stack
- **App:** Electron + WebRTC em mesh (cada participante conecta direto com cada um), interface em HTML/CSS/JS
- **Servidor:** JavaScript no Cloudflare Workers + um Durable Object (`Central`) com WebSockets em hibernacao, apenas sinalizacao; salas remontadas das etiquetas das conexoes; so perfis, servidores fixos e uso por dia ficam no banco SQLite dele; nenhum video passa por ele. Configuracao em `server/wrangler.jsonc`
- **Rede:** STUN da Cloudflare e do Google; TURN da Cloudflare com credenciais temporarias geradas pelo servidor (`TURN_KEY_ID`/`TURN_API_TOKEN` como segredos do Worker, `npx wrangler secret put`); `DISCORD_WEBHOOK` (opcional) liga os avisos de uso
- **Instalador:** electron-builder gerando `.exe` (NSIS), `npm run dist` em `app/`

## Estrutura
- `app/` — aplicativo Electron
- `server/` — servidor de sinalizacao (Cloudflare Worker): regra em `src/salas.js`, `limite.js`, `turn.js`, `perfis.js`, `servidores.js`, `cadastro.js` (banco), `avisos-discord.js`, `rotina.js`, `protocolo.js`; `src/index.js` so liga ao Cloudflare
- `docs/` — design e planos
- `docs/arquitetura.md` — diagramas (visao geral, classes, sequencia) e APIs usadas em cada parte

## Comandos
Detalhes no `README.md`.
- Servidor local (em `server/`): `npm run dev` (wrangler dev, `ws://localhost:8787/ws`, sem conta)
- Publicar o servidor (em `server/`): `npm run deploy` — so com aprovacao do usuario
- Testes do servidor (em `server/`): `npm test`
- App (em `app/`): `npm start` (servidor local); segunda janela no mesmo PC: `npm run segunda` (perfil separado); contra a nuvem: `npm run nuvem`; forcar TURN: `--so-turn`
- Instalador (em `app/`): `npm run dist` → `app/dist/ScreenSquad-Setup-<versao>.exe`
- Testes do app (em `app/`): `npm test`
- Teste automatico com janelas: `electron.exe . --perfil=testeN --remote-debugging-port=922N --use-fake-device-for-media-stream` e controlar pela porta de depuracao (CDP). Chamar `node_modules/electron/dist/electron.exe` direto, nao `npx`, para que fechar a tarefa feche a janela.

## Convencoes
- Codigo, nomes e mensagens em **portugues**, sem acentos no codigo. **Textos que aparecem na tela levam acento** (`app/testes/textos.test.mjs` confere).
- Respostas do Claude em portugues.
- Nao commitar sem o usuario testar e pedir. Commits so no nome do usuario, sem `Co-Authored-By` do Claude.
- Manter simples: nada de e-mail ou senha, chat, canais ou historico (ver `PRODUCT.md`).
- **Toda funcao tem teste.** Ao criar ou mudar uma funcao, criar/atualizar o teste dela no mesmo passo (servidor: `node --test` em `server/testes/`; app: `node --test` em `app/testes/`). Quando algo quebrar, o teste deve apontar onde, sem precisar reler o codigo todo. Dependencias externas (rede, camera, Electron) entram por parametro para os testes usarem versoes falsas; arquivos que so ligam pecas (`main.js`, `preload.js`, `principal.js`, `server/src/index.js`) nao guardam regra propria.
- Ao mudar a arquitetura (classes, mensagens, APIs), atualizar `docs/arquitetura.md`.
