# ScreenSquad

Programa para Windows para 2 a 5 amigos se verem e se ouvirem enquanto jogam, cada um na sua casa: tela (com som do PC), camera e microfone. Sem contas, sem chat, sem historico.

Versao atual: **v0.1** — roda no seu PC (servidor local). Como o projeto esta montado: [`docs/arquitetura.md`](docs/arquitetura.md).

## Requisitos

- Windows 10 ou 11
- Python 3.12 ou mais novo
- Node.js 22 ou mais novo

## 1. Rodar o servidor

O servidor so apresenta os apps uns aos outros (nenhum video passa por ele). Num terminal, na pasta `server`:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn sinalizacao.app:app --port 8000
```

As duas primeiras linhas so precisam rodar uma vez. Para conferir: abra `http://localhost:8000/` no navegador, deve aparecer `{"ok":true}`. Deixe esse terminal aberto.

## 2. Rodar o app

Em outro terminal, na pasta `app`:

```powershell
npm install
npm start
```

`npm install` so precisa rodar uma vez. Na primeira abertura o app pede um apelido (fica salvo no PC).

## 3. Testar com duas janelas no mesmo PC

Com o servidor e a primeira janela abertos, abra um terceiro terminal na pasta `app`:

```powershell
npm run segunda
```

A segunda janela usa um perfil separado (outro apelido). Na janela 1, clique **Criar sessao** e copie o codigo; na janela 2, cole e clique **Entrar**. Uma terceira janela: `npx electron . --perfil=3`.

Dicas:
- **Use fone de ouvido.** Com as duas janelas no mesmo PC, o microfone de uma pega o som da outra e microfona.
- **Webcam:** algumas webcams nao abrem em dois programas ao mesmo tempo. Ligue a camera so numa janela.
- **F12** abre o DevTools de uma janela, para ver erros.

## Como usar

- **Microfone** e **Camera** comecam desligados.
- **Tela** abre o seletor de telas e janelas. A caixa **Incluir som do PC** manda o som do computador junto; o som do proprio ScreenSquad (a voz dos amigos) fica de fora, entao ninguem ouve eco da propria voz.
- **Clique num quadro** para ampliar; clique de novo para voltar para a grade.
- **Sair** volta para o inicio. A sala some quando o ultimo sai.
- Maximo de 5 pessoas por sala.

## Testes

Toda funcao tem teste: quando algo quebrar, rode os testes e veja qual falhou.

```powershell
cd server; .\.venv\Scripts\python.exe -m pytest
```

```powershell
cd app; npm test
```

## Configuracao

O endereco do servidor fica em `app/config.json`:

```json
{ "servidor": "ws://localhost:8000/ws" }
```

## Limitacoes da v0.1

- So funciona no mesmo PC ou na mesma rede: o servidor roda local e nao ha servidor TURN (amigos em outra casa ficam para a v0.2, com servidor hospedado e instalador `.exe`).
- A tela vai em ate 1080p a 30 fps, perto de 2,5 Mbps para cada pessoa que assiste. Com 4 pessoas assistindo, sao ~10 Mbps de upload.
- O video usa H.264, que o Windows codifica na placa de video. Num PC sem isso, cai para VP8 na CPU (imagem sobe de qualidade mais devagar).
- Mensagens como `wgc_capturer_win.cc ... Failed to start capture` no terminal sao do Windows tentando tirar miniatura de janelas minimizadas; podem ser ignoradas.
