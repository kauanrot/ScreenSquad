# ScreenSquad

Programa para Windows para 2 a 5 amigos se verem e se ouvirem enquanto jogam, cada um na sua casa: tela (com som do PC), camera e microfone. Sem contas, sem chat, sem historico.

Versao atual: **v0.5.1** — paineis flutuantes, mais animacoes (ja ligadas), amigos na tela inicial, trocar a tela sem parar e editar o perfil dentro da chamada. Como o projeto esta montado: [`docs/arquitetura.md`](docs/arquitetura.md).

## Instalar (para quem so vai usar)

1. Baixe o `ScreenSquad-Setup-<versao>.exe` em [Releases](https://github.com/kauanrot/ScreenSquad/releases).
2. Abra o arquivo. Como o instalador nao e assinado, o Windows mostra **"O Windows protegeu o computador"**: clique em **Mais informacoes** e depois em **Executar assim mesmo**.
3. Abra o ScreenSquad pelo menu Iniciar, diga seu nome (e uma foto, se quiser) e crie seu servidor ou cole o codigo do servidor de um amigo.

Ninguem precisa rodar servidor: o app ja conecta no servidor da nuvem, que fica sempre no ar.

## Como usar

- **Microfone** e **Camera** comecam desligados.
- **Tela** abre o seletor de telas e janelas. Em **Qualidade**, escolha 720p ou 1080p, 30 ou 60 fps, antes de clicar na tela ou janela; embaixo aparece quanto de upload ela gasta por amigo assistindo. O app lembra a ultima escolha. A caixa **Incluir som** manda o som junto. Ao escolher uma **janela** (um jogo, o navegador), vai so o som daquele programa: sem a voz do Discord, sem notificacoes (no navegador vao todas as abas dele, porque para o Windows ele e um programa so). Na **tela inteira** vai o som do PC; no Windows 11 o som do proprio ScreenSquad (a voz dos amigos) fica de fora, entao ninguem ouve eco da propria voz.
- **Perfil:** nome, foto e cor, sem e-mail e sem senha (**Editar perfil**, na tela inicial, ou em **Membros** sem sair da chamada). Para usar o mesmo perfil em outro PC, clique em **Copiar chave** e cole la em **Ja uso em outro PC**. Quem tiver a chave entra como voce: nao mostre a ninguem.
- **Animacoes e imagem de fundo:** as animacoes ja vem ligadas; para desligar ou trocar a imagem, va em **Editar perfil**. A imagem aparece so para voce e fica no seu PC.
- **Servidor:** um lugar fixo para voce e seus amigos, com um codigo que nao muda. Quem cria escolhe o nome e a cor; cada amigo cola o codigo uma vez e depois so clica em **Entrar no servidor**. Cada pessoa tem um servidor. O botao **Membros** mostra quem esta la e o codigo.
- **Dono do servidor:** em **Editar servidor**, muda nome e cor, troca o codigo, remove membro, passa para outro dono ou exclui.
- **Trocar de tela sem parar:** compartilhando, clique com o botao direito no botao **Tela** (ou no seu quadro) e escolha **Trocar de tela**. A tela de antes continua ate a nova abrir; se cancelar, nada muda.
- **Volume de cada amigo:** clique no botao de volume, na barra de baixo: todos os amigos aparecem no mesmo painel. **Voz** e **Som da tela** (este so enquanto a pessoa compartilha) vao de 0 a 100% e mudam so para voce. O volume fica salvo por pessoa, mesmo que ela mude de nome, e vale de novo na proxima sala.
- **Novidades:** na primeira abertura depois de atualizar, um quadro pequeno no canto conta o que mudou e some em 15 segundos.
- **Versao nova** baixa sozinha; ela entra quando voce fecha o app, ou na hora pelo botao **Reiniciar e atualizar** na tela inicial.
- **Quem esta falando** fica com a borda do quadro acesa, inclusive voce.
- **Se a internet piscar**, o app avisa "Voltando para a sala..." e entra de novo sozinho na mesma sala, com microfone, camera e tela como estavam. Os amigos veem voce sair e voltar em segundos. Se nao der para voltar em 2 minutos, ele volta para o inicio.
- **Atalhos** (no topo da sala): mutar o microfone, apertar para falar e compartilhar a tela, funcionando com o jogo na frente. Nenhum vem pronto: clique em **Definir** e aperte a tecla, a combinacao (ex.: Ctrl + Shift + M) ou o botao lateral do mouse. O atalho de tela liga e desliga sempre a mesma tela (escolha em **Tela que o atalho compartilha**), com a ultima qualidade e a ultima escolha de som. Com **apertar para falar**, o microfone so abre enquanto a tecla esta apertada. Um "toc" curto avisa quando o mutar ou a tela mudam pelo atalho; so voce ouve.
- **Tela cheia:** botao na barra de baixo (mostra quem esta grande) ou no canto de um quadro, na grade. **Esc** ou o mesmo botao volta.
- **Imagem grande:** quando um amigo compartilha a tela, ela ocupa a janela toda sozinha e os outros viram miniaturas; clicar numa miniatura troca. Se a tela grande parar, outra que esteja aberta toma o lugar. Clicar na imagem grande volta para a grade. Depois de 3 segundos sem mexer, os controles somem e fica so o nome de quem fala.
- **Sair** volta para o inicio. O servidor continua, com o mesmo codigo. Para deixar de ser membro: **Sair do servidor**.
- Maximo de 5 pessoas ao mesmo tempo e 20 membros por servidor.
- Quem ainda esta na 0.4 continua usando as sessoes de 6 letras entre si; para entrar num servidor, precisa atualizar.

---

## Desenvolvimento

### Requisitos

- Windows 10 ou 11
- Node.js 22 ou mais novo
- Para o som so do programa: Ferramentas de Build do Visual Studio com C++ (compila o `app/nativo/som-programa.exe` com `npm run nativo` em `app/`; o `npm run dist` ja compila sozinho). Sem ele o app funciona, so que a janela vai sem som.

### Rodar o servidor no seu PC

O servidor e um Cloudflare Worker; o `wrangler dev` roda o mesmo servidor no seu PC, sem conta. Num terminal, na pasta `server` (`npm install` so na primeira vez):

```powershell
npm install
npm run dev
```

Para conferir: abra `http://localhost:8787/`, deve aparecer `{"ok":true}`.

### Rodar o app

Em outro terminal, na pasta `app` (`npm install` so na primeira vez):

```powershell
npm install
npm start
```

| Como abrir | Servidor que usa |
|---|---|
| `npm start` (em `app/`) | o do seu PC (`ws://localhost:8787/ws`) |
| `npm run segunda` | o do seu PC, numa segunda janela com outro apelido |
| `npm run nuvem` | o da nuvem (Cloudflare), rodando o app direto do codigo |
| app instalado | o da nuvem; com `--local` no atalho, o do seu PC |

Opcao de teste `--so-turn` (ex.: `npx electron . --nuvem --so-turn`): forca a conexao pelo TURN, para provar que o TURN funciona mesmo com as duas janelas no mesmo PC.

Dicas:
- **Use fone de ouvido** ao testar duas janelas no mesmo PC (o microfone de uma pega o som da outra).
- **Webcam:** algumas nao abrem em dois programas ao mesmo tempo. Ligue a camera so numa janela.
- **F12** abre o DevTools de uma janela.

### Testes

Toda funcao tem teste: quando algo quebrar, rode os testes e veja qual falhou.

```powershell
cd server; npm test
```

```powershell
cd app; npm test
```

### Gerar o instalador

Em `app/`:

```powershell
npm run dist
```

Sai em `app/dist/ScreenSquad-Setup-<versao>.exe`. A versao vem do `package.json`.

### Lancar uma versao (com atualizacao automatica)

Antes, troque os textos de `NOVIDADES` em `app/renderer/js/novidades.js` (se a versao tiver algo para contar).

O app instalado procura versao nova no GitHub Releases ao abrir e a cada 5 minutos, baixa sozinho e instala quando fecha (ou na hora, pelo botao **Reiniciar e atualizar** da tela inicial). Para isso cada versao precisa subir com tres arquivos de `app/dist/`:

1. Aumente `version` em `app/package.json` (ex.: `0.4.0` para `0.4.1`) e rode `npm run dist`.
2. Crie a versao no GitHub com o instalador, o `.blockmap` e o `latest.yml`:

```powershell
gh release create v0.4.1 app/dist/ScreenSquad-Setup-0.4.1.exe app/dist/ScreenSquad-Setup-0.4.1.exe.blockmap app/dist/latest.yml --title "ScreenSquad v0.4.1"
```

Sem o `latest.yml` o app nao percebe a versao nova. Quem tem a 0.3 ou anterior precisa instalar a 0.4 uma vez na mao; dali em diante atualiza sozinho.

### Servidor na nuvem (Cloudflare)

Configuracao em `server/wrangler.jsonc`. Para publicar (uma vez por conta):

1. Crie uma conta gratis na [Cloudflare](https://dash.cloudflare.com/sign-up).
2. Na pasta `server`: `npx wrangler login` (abre o navegador para autorizar).
3. `npm run deploy`. Na primeira vez a Cloudflare pede para escolher um subdominio `workers.dev`; o endereco fica `screensquad.<subdominio>.workers.dev`.
4. Coloque `wss://screensquad.<subdominio>.workers.dev/ws` em `app/config.json`, no campo `servidor`, e gere o instalador de novo.

**TURN:** no painel da Cloudflare, em Realtime > TURN, crie uma chave. Na pasta `server`, rode `npx wrangler secret put TURN_KEY_ID` e `npx wrangler secret put TURN_API_TOKEN` e cole cada valor quando pedir. Sem elas o servidor manda so STUN e o app continua funcionando, mas amigos atras de CGNAT podem nao conectar. As chaves ficam so na Cloudflare, nunca no repositorio.

`app/config.json`:

```json
{
  "servidor": "wss://screensquad.SEU-SUBDOMINIO.workers.dev/ws",
  "servidorLocal": "ws://localhost:8787/ws"
}
```

## Limitacoes

- **Som da tela inteira no Windows 10:** o Windows 10 nao deixa tirar o som do proprio ScreenSquad da captura; quem compartilha a tela inteira com som num Windows 10 faz os amigos ouvirem eco. No Windows 10, compartilhe a janela ou deixe a caixa desmarcada.
- **60 fps:** a captura da tela do Chromium pode entregar menos que 60 quadros por segundo (num PC de teste deu cerca de 48); 30 fps sai certinho.
- **Reinicio do servidor:** se a Cloudflare reiniciar o servidor (por exemplo ao publicar uma versao nova), o app volta sozinho para a mesma sala em cerca de 1 s; os amigos veem cada um sair e voltar.
- **Som so do programa:** precisa do Windows 10 2004 ou mais novo (sem isso a janela vai sem som, com aviso); apps da Microsoft Store podem nao mandar som assim (a janela deles e de outro programa).
- **Plano gratis da Cloudflare:** 100 mil requisicoes por dia, de sobra para um grupo de amigos.
- **"Sem conexao com este amigo" que nao passa:** a internet dos dois nao deixa conectar direto; precisa do TURN ligado (ver "Servidor na nuvem").
- **Jogando e compartilhando:** enquanto voce compartilha a tela, o ScreenSquad pede ao Windows prioridade na placa de video (como o OBS faz). Sem isso, um jogo pesado derrubava a tela compartilhada para menos de 10 fps. O jogo perde um pouco de fps enquanto compartilha; ao parar, tudo volta ao normal. Jogo em tela cheia exclusiva pode capturar pior: prefira "janela sem bordas".
- A tela vai em ate 1080p a 60 fps. Cada amigo assistindo recebe uma copia: em 1080p 60 sao ate 8 Mbps por amigo, entao com 4 assistindo chega a ~32 Mbps de upload. Se a internet nao aguentar, o WebRTC baixa a qualidade sozinho.
- O video usa H.264, que o Windows codifica na placa de video. Num PC sem isso, cai para VP8 na CPU (imagem sobe de qualidade mais devagar).
- Mensagens como `wgc_capturer_win.cc ... Failed to start capture` no terminal sao do Windows tentando tirar miniatura de janelas minimizadas; podem ser ignoradas.
