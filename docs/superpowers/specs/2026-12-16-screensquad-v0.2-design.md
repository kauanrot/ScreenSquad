# ScreenSquad v0.2 — design

## Intencao
Na v0.1 alguem precisa abrir o servidor Python no proprio PC, e so funciona no mesmo PC ou na mesma rede. A v0.2 tira essa dependencia: o servidor fica na nuvem, sempre disponivel, e o amigo so baixa o instalador, abre o app e entra com o codigo, cada um na sua casa. Ninguem abre servidor. O video continua indo direto de um PC para o outro; o servidor so apresenta os apps.

Uso entre amigos, sem venda: custo zero e aceitavel esperar ~1 minuto quando o servidor estiver dormindo.

## Objetivos da v0.2
- Servidor de sinalizacao hospedado no **Render (plano gratis)**, com `wss://`, publicado a partir do repositorio no GitHub.
- O app instalado ja conecta no servidor da nuvem, sem configuracao.
- **Servidor acordando:** quando o Render esta dormindo, o app mostra "Ligando o servidor, aguarde..." e espera, em vez de dar erro na hora.
- **Servidor nao dorme no meio da sessao:** enquanto alguem esta numa sala, o app manda um sinal pequeno periodico.
- **TURN** (Cloudflare) para as conexoes que nao fecham direto entre casas (CGNAT, firewall). Credenciais temporarias geradas pelo servidor; a chave nunca vai no app.
- **Limite de tentativas de codigo** por IP no servidor.
- **Instalador `.exe`** (electron-builder, NSIS) publicado no GitHub Releases do repositorio publico.
- Teste final: o usuario e um amigo, cada um na sua casa.

## Fora da v0.2
- Reconexao automatica (se o servidor reiniciar no meio da sessao, todos caem e entram de novo com o mesmo codigo). Fica em "Depois", com uma excecao: ver "Risco a medir".
- Atualizacao automatica do app (cada versao nova o amigo baixa e instala de novo).
- Assinatura de codigo do `.exe`.
- Os itens de "Depois" do `PRODUCT.md` (destaque de quem fala, volume por pessoa, bandeja etc.).

## Anti-objetivos
Os mesmos da v0.1: contas, login, lista de amigos, canais, chat, historico, nada salvo no servidor. A v0.2 tambem nao pode exigir que alguem mantenha algo ligado no proprio PC.

## Restricoes
- Custo zero: Render gratis, TURN dentro da cota gratis da Cloudflare (1.000 GB/mes; depois US$ 0,05/GB).
- Render gratis: dorme apos 15 min sem trafego de entrada (mensagens WebSocket contam), acorda em ~1 min, 750 horas/mes por conta (da para um servico ligado o mes todo), pode reiniciar a qualquer momento.
- O servidor continua em Python + FastAPI, com os testes atuais.
- Contas (Render, Cloudflare) sao criadas pelo usuario; chaves e tokens sao digitados por ele no painel do Render, nunca pelo Claude nem no repositorio.

## Abordagens consideradas
1. **Render gratis (escolhida).** Mantem o servidor Python e os testes; ja era o previsto no `PRODUCT.md`. Contra: dorme quando ninguem usa (espera de ~1 min na primeira conexao) e reinicia as vezes.
2. **Fly.io (~US$ 2-5/mes).** Sempre ligado, mantem Python. Descartada pelo usuario: prefere custo zero, a espera nao incomoda.
3. **Cloudflare Workers + Durable Objects.** Gratis e sempre ligado, mas exige reescrever o servidor em JavaScript. Fica como plano B se o Render der problema.

## Decisoes tomadas

### Servidor (Render)
- `render.yaml` (Blueprint) na raiz: servico web Python, `rootDir: server`, build `pip install -r requirements.txt`, start `uvicorn sinalizacao.app:app --host 0.0.0.0 --port $PORT`, plano free, deploy automatico a cada push no `main`.
- `requirements.txt` fica so com o que roda em producao; `pytest` e `httpx2` vao para `requirements-dev.txt`.
- Variaveis de ambiente no painel do Render: `TURN_KEY_ID`, `TURN_API_TOKEN` (marcadas `sync: false` no Blueprint, valores so no painel).
- Endereco esperado: `wss://screensquad.onrender.com/ws` (se o nome estiver ocupado, o Render da outro; o endereco final vai para a config do app).

### Acordar e manter acordado
- Ao abrir, o app faz um `GET` em `https://<servidor>/` para comecar a acordar o servidor enquanto a pessoa ainda esta na tela inicial.
- Ao clicar Criar ou Entrar: se a conexao nao abrir, o app mostra "Ligando o servidor, aguarde..." e tenta de novo a cada poucos segundos, por ate ~90 s; depois disso, aviso `servidor_fora`. Os botoes do inicio continuam travados durante a espera.
- Na sala, o app manda `{"tipo": "ping"}` a cada 60 s. O servidor ja ignora tipos desconhecidos; passa a ter teste dizendo que `ping` nao gera resposta nem erro.

### TURN (Cloudflare)
- O servidor gera credenciais com `POST https://rtc.live.cloudflare.com/v1/turn/keys/{TURN_KEY_ID}/credentials/generate-ice-servers` (Bearer `TURN_API_TOKEN`, `ttl` de 24 h) e manda a lista no `entrou`: `{"tipo": "entrou", ..., "iceServers": [...]}`.
- Sem as variaveis de ambiente (rodando local) ou se a Cloudflare falhar: o servidor manda so o STUN (`stun:stun.cloudflare.com:3478` e o do Google) e o app segue funcionando sem TURN. Falha da Cloudflare nunca impede entrar na sala.
- O `Mesh` passa a receber os `iceServers` do `entrou` em vez da lista fixa.
- A chamada a Cloudflare entra por parametro (funcao injetavel), para os testes usarem uma falsa.

### Limite de tentativas
- Por IP (lido do `X-Forwarded-For` que o Render manda; sem ele, o IP da conexao): no maximo 10 `entrar` com codigo invalido por minuto. Acima disso, `erro{motivo: "muitas_tentativas"}` e fecha, com aviso "Muitas tentativas. Espere um minuto." no app.
- Mensagens maiores que 64 KB sao ignoradas.

### App
- Endereco do servidor: o app instalado usa o da nuvem; `npm start` continua usando `ws://localhost:8000/ws`; `npm run nuvem` roda o app do codigo contra o servidor da nuvem. A CSP passa a permitir o endereco da nuvem.
- Opcao de teste `--so-turn` (usa `iceTransportPolicy: 'relay'`) para provar que o TURN funciona mesmo com as duas janelas no mesmo PC.

### Instalador
- electron-builder, alvo NSIS x64, arquivo `ScreenSquad-Setup-0.2.0.exe`, versao do `package.json` em 0.2.0.
- Sem assinatura: na primeira vez o Windows mostra "O Windows protegeu o computador" → "Mais informacoes" → "Executar assim mesmo". O README explica.
- Publicado como release `v0.2.0` no GitHub (`gh release create`), com o usuario aprovando a publicacao.

### Docs
- README: baixar e instalar pelo Releases; como rodar local continua; como publicar o servidor no Render e configurar o TURN.
- `docs/arquitetura.md`: servidor na nuvem, TURN, novas mensagens (`ping`, `iceServers` no `entrou`, `muitas_tentativas`).
- `PRODUCT.md`: TURN sai de "Depois" e entra na v0.2.

## Risco a medir no inicio
Ha relatos antigos de que o Render gratis derruba conexoes WebSocket depois de ~5 minutos mesmo com trafego (a documentacao atual nao fala disso). Se isso acontecer, as salas cairiam a cada 5 minutos. Por isso o primeiro passo depois do deploy e deixar duas janelas numa sala por 20 minutos e ver se a conexao com o servidor fica de pe. Se cair: parar e decidir com o usuario entre reconexao automatica ao servidor (sem derrubar o video entre os PCs) ou mudar para Cloudflare Workers.

## Ordem de construcao
1. Servidor: `ping`, limite de tentativas, `iceServers` (com TURN falso nos testes), `render.yaml`, requirements separados.
2. Deploy no Render (usuario cria a conta e conecta o repo) e medicao dos 20 minutos.
3. App: endereco por modo, acordar/esperar o servidor, `ping` na sala, `iceServers` no Mesh, aviso novo, `--so-turn`.
4. TURN de verdade (usuario cria a chave na Cloudflare e coloca no Render) e teste com `--so-turn`.
5. Instalador, release no GitHub, README e docs; teste com um amigo em outra casa.

## Notas para quem constroi (decisoes do Claude, revisaveis)
- A escolha do endereco (instalado, `npm start`, `npm run nuvem`) e uma funcao com teste; o `main.js` decide com `app.isPackaged` e os argumentos e passa para o preload.
- A espera pelo servidor acordando e uma funcao propria (tentar de novo, avisar que esta esperando, desistir em ~90 s) com tempo injetavel nos testes; cobre tanto conexao recusada quanto conexao que fica pendurada.
- O `ping` da sala usa um temporizador injetavel, para o teste nao esperar 60 s.
- Hoje o `Mesh` e criado antes do `entrou`; como as primeiras conexoes so acontecem depois dele, basta o `Mesh` receber os `iceServers` antes da primeira (por metodo ou criando o `Mesh` no `entrou`).
- `X-Forwarded-For` pode ser forjado pelo cliente; para um limite de tentativas entre amigos isso basta. Usar o IP que o Render acrescenta (o ultimo da lista).
- Ninguem tem a v0.1 instalada, entao nao ha compatibilidade com versao antiga a manter.

## O que fica para quem constroi
Intervalo exato das novas tentativas de conexao, texto final dos avisos, icone do app (pode ficar o padrao do Electron), nome do servico no Render.

---

## Revisao (2026-12-16): Cloudflare no lugar do Render

O usuario decidiu trocar o Render por **Cloudflare Workers + Durable Objects**: o servidor nunca dorme, ninguem espera, e servidor e TURN ficam na mesma conta. A espera de ~1 min nao valia o incomodo. (O teste que motivou a troca foi o `.exe` tentando um Render que ainda nao tinha sido publicado; a decisao se mantem pelos motivos acima.)

### O que muda
- **Servidor em JavaScript** em `server/`, rodando como Worker. Um unico Durable Object (`Central`) recebe todas as conexoes WebSocket: grupo pequeno de amigos, sem necessidade de um objeto por sala.
- **Hibernacao:** o Durable Object usa a API de hibernacao de WebSockets; parado, nao gasta cota. Cada conexao guarda uma etiqueta (`serializeAttachment`) com `id`, `codigo`, `apelido` e `ip`; as salas sao remontadas a partir das etiquetas das conexoes abertas, entao nada se perde ao hibernar. O limite de tentativas fica em memoria e zera se o objeto hibernar (aceitavel).
- **Ping:** `setWebSocketAutoResponse` responde `{"tipo":"ping"}` com `{"tipo":"pong"}` sem acordar o objeto e sem custo. O app continua mandando o ping (protege contra conexoes ociosas derrubadas no caminho).
- **IP do cliente:** cabecalho `CF-Connecting-IP`.
- **TURN:** igual ao desenho original, com `fetch` nativo; segredos `TURN_KEY_ID` e `TURN_API_TOKEN` via `npx wrangler secret put`, digitados pelo usuario.
- **Protocolo de mensagens:** igual. Mais `pong` (o app ignora).
- **Testes:** os 43 testes pytest viram testes `node --test` com os mesmos casos. A regra fica em modulos puros (`salas.js`, `limite.js`, `turn.js`, `protocolo.js`); `index.js` (Worker + Durable Object) so liga pecas e e conferido com `wrangler dev`.
- **Local:** `npx wrangler dev` roda o mesmo servidor no PC (`ws://localhost:8787/ws`), sem conta. Substitui o uvicorn.
- **Sai:** Python, FastAPI, uvicorn, pytest e `render.yaml`.
- **App:** `servidorLocal` passa a `ws://localhost:8787/ws`; `servidor` passa ao endereco `workers.dev` (definido no primeiro deploy). Sem o GET para acordar o servidor (nao dorme mais). O aviso de espera vira "Conectando ao servidor, aguarde..." e o limite de espera cai para 30 s (so cobre falhas de rede).
- **Contas:** o usuario cria a conta Cloudflare e faz `npx wrangler login`. O deploy (`npx wrangler deploy`) so com aprovacao dele.

### Abordagens consideradas para o servidor na Cloudflare
1. **Um Durable Object com hibernacao (escolhida).** Gratis na pratica, salas sobrevivem a hibernacao, protocolo igual.
2. **Um Durable Object por sala.** Escala melhor, mas o codigo da sala teria que ir no endereco da conexao (protocolo novo). Exagero para 2 a 5 amigos.
3. **Um Durable Object sem hibernacao.** Codigo um pouco mais simples (salas em memoria como no Python), mas gasta a cota de tempo enquanto qualquer sala estiver aberta.
