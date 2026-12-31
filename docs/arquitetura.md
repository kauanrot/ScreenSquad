# ScreenSquad — arquitetura (v0.4)

Como o projeto e montado por dentro: quem fala com quem, as classes e as APIs usadas em cada parte. Detalhes de implementacao nos planos: `docs/superpowers/plans/2026-12-16-screensquad-v0.1.md` e `...-v0.2.md`.

## Visao geral

O servidor so **apresenta** os apps um ao outro: repassa o codigo da sala, avisa quem entrou e saiu, e leva as mensagens que combinam a conexao. Video e audio vao **direto** de um PC para o outro (WebRTC). Nada de midia passa pelo servidor.

Na v0.2 o servidor fica na **Cloudflare** (Workers + um Durable Object, plano gratis, `wss://`), sempre no ar. Quando a conexao direta entre duas casas nao fecha (CGNAT, firewall), o **TURN da Cloudflare** repassa a midia daquele par; o servidor gera credenciais temporarias para cada pessoa que entra.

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
  S["Servidor de sinalizacao na Cloudflare<br/>Worker + Durable Object Central"]
  T["TURN da Cloudflare<br/>so quando o direto falha"]
  C["API de TURN da Cloudflare"]
  A2 <== "video e audio (direto)" ==> B2
  A2 <-. "wss (so sinalizacao)" .-> S
  B2 <-. "wss (so sinalizacao)" .-> S
  S -. "gera credenciais" .-> C
  A2 <-. "repasse, se precisar" .-> T
  B2 <-. "repasse, se precisar" .-> T
```

## Classes do servidor

Toda a regra fica em modulos puros (`salas.js`, `limite.js`, `turn.js`, `perfis.js`, `servidores.js`, `cadastro.js`, `avisos-discord.js`, `rotina.js`, `protocolo.js`), testados sem rede. `index.js` so liga o `Protocolo` ao Cloudflare. O `Protocolo` nao guarda estado: a cada mensagem remonta as salas a partir das etiquetas das conexoes abertas (`serializeAttachment`), que sobrevivem quando o Durable Object hiberna.

```mermaid
classDiagram
  direction LR
  class index_js {
    <<index.js, Worker>>
    GET / ok
    /ws para o Durable Object central
  }
  class Central {
    <<Durable Object>>
    acceptWebSocket, etiqueta ip
    auto-resposta ping para pong
    webSocketMessage / Close / Error
  }
  class Protocolo {
    <<protocolo.js>>
    +aoMensagem(conexao, texto)
    +aoFechar(conexao)
    conexoes() de fora
  }
  class funcoes_protocolo {
    <<protocolo.js>>
    +TAMANHO_APELIDO = 20
    +TAMANHO_MAXIMO = 65536
    +limparApelido(texto) str
    +ipDoCliente(cabecalhos) str
    chave de 16 bytes ao entrar
  }
  class Cadastro {
    <<cadastro.js, SQLite do Durable Object>>
    +perfil(id) / fotoDe(id)
    +salvarPerfil(id, nome, foto e cor)
    +marcarUso(id) 1 vez por hora
    servidores e membros: ler e gravar
    uso por dia, totais, apagarSemUso
  }
  class Servidores {
    <<servidores.js>>
    regras: um por pessoa, so o dono mexe
    +criar / usarCodigo / sair
    +mudar / trocarCodigo / remover / passarDono / excluir
    Recusa(motivo)
  }
  class avisos_discord {
    <<avisos-discord.js>>
    +avisoPessoaNova / resumoDoDia texto
    +enviarDiscord(link, texto) bool
  }
  class rotina {
    <<rotina.js>>
    +proximaRotina(agora) 00h05 de Brasilia
    +rodarRotina(cadastro, enviar, agora)
  }
  class perfis {
    <<perfis.js>>
    +chaveValida(chave) / fotoValida(foto)
    +idDaChave(chave) hash
  }
  Protocolo --> Cadastro
  Protocolo --> Servidores
  Servidores --> Cadastro
  Central --> rotina : alarme
  Central --> avisos_discord : pessoa nova
  rotina --> avisos_discord
  Protocolo ..> perfis
  class LimiteTentativas {
    <<limite.js>>
    10 criar/entrar por IP em 60 s
    +bloqueado(ip) bool
    +registrar(ip)
  }
  class turn {
    <<turn.js>>
    +STUN_PADRAO
    +gerarIceServers(keyId, token, pedir) list
    +filtrarPorta53(lista) list
    +pedirCloudflare(keyId, token) obj
  }
  class Salas {
    <<salas.js>>
    +Salas.de(etiquetas) Salas
    +criar() str
    +entrar(codigo, id, apelido) list
    +participantes(codigo) list
    +liberar(codigo, id) mantem a sala
    +recriar(codigo) bool
  }
  class funcoes_salas {
    <<salas.js>>
    +LIMITE = 5
    +ALFABETO
    +gerarCodigo() str
    +normalizarCodigo(texto) str
  }
  index_js --> Central : encaminha
  Central --> Protocolo : usa
  Protocolo --> Salas : remonta a cada mensagem
  Protocolo --> LimiteTentativas : usa
  Protocolo --> turn : obterIceServers
  Protocolo ..> funcoes_protocolo
  Salas ..> funcoes_salas : usa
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
    +textoAtualizacao(versao) str
  }
  class servidor {
    <<servidor.js>>
    +urlHttp(urlWs) str
    +conectarComEspera(criar, opcoes) Promise
  }
  class Sinalizacao {
    <<EventTarget>>
    ping a cada 10 s enquanto aberta
    sem resposta ate o proximo ping: caiu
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
    +definirQualidadeTela(id)
    +definirIceServers(lista, soRelay)
    +niveisDeVoz() Map id-nivel
    +fecharTudo()
    evento trilha / estado / conexao
  }
  class ordenarCodecs {
    <<funcao em mesh.js>>
    H264 primeiro (placa de video)
  }
  class Par {
    <<interno ao mesh.js>>
    pc RTCPeerConnection
    ofereci: tenta de novo se falhar
    transceivers mic, camera, tela, somTela
    filaCandidatos
  }
  class Grade {
    +adicionar(id, apelido, local)
    +mostrarCor(id, cor)
    +remover(id)
    +mostrarVideo(id, track)
    +mostrarMicDesligado(id, desligado)
    +mostrarSelo(id, texto)
    +mostrarFalando(id, falando)
    +mostrarSemConexao(id, semConexao)
    aoMudarGrande(id)
    +mostrarTela(id, compartilhando)
    +alvoTelaCheia() id ou null
    +ampliar(id)
    +entrarTelaCheia(id)
    +sairTelaCheia()
    aoPedirTelaCheia / aoSairTelaCheia
  }
  class escolherVisual {
    <<funcao em grade.js>>
    tela, senao camera, senao apelido
  }
  class textoSelo {
    <<funcao em grade.js>>
    Ao vivo e qualidade de quem compartilha
  }
  class qualidade {
    <<qualidade.js>>
    +QUALIDADES 720p30 a 1080p60
    +obterQualidade(id)
    +restricoesCaptura(q)
    +aplicarParametros(parametros, q)
    +textoUpload(q)
  }
  class inatividade {
    <<inatividade.js>>
    +ocultarAposInatividade(elemento, segurar) mexeu, parar
  }
  class midia {
    <<midia.js>>
    +ligarMicrofone() track
    +ligarCamera() track
    +capturarTela(id, comSom, qualidade)
    +desligar(track)
  }
  class aparelhos {
    <<aparelhos.js>>
    +criarAparelhos(locais, visita, aoMudar, avisar) alternar
    microfone e camera: ignora clique repetido
    desliga o que abrir depois de sair da sala
  }
  class seletor {
    <<seletor.js>>
    +abrirSeletor(fontesOuPromessa, somMarcado, qualidade, titulo) Promise
  }
  class novidades {
    <<novidades.js>>
    +NOVIDADES versao, itens, nota
    +temNovidade(armazenamento, versao)
    +mostrarNovidades() funcao que fecha
  }
  class menu {
    <<menu.js>>
    +abrirMenu(ponto, itens) funcao que fecha
    +lugarDoMenu(ponto, menu, janela)
  }
  class atalhos {
    <<atalhos.js>>
    +NOMES_ATALHO mutar / falar / tela
    +atalhoDoTeclado(evento) / atalhoDoMouse(evento)
    +textoAtalho(a) / lerAtalhos(json) / mesmoAtalho(a, b)
    +acaoDoAtalho(nome, apertado) str
    +escolherTela(fontes, indice) / microfoneAberto(trilha)
    +criarToc(criarContexto) tocar(ligado)
  }
  class perfil {
    <<perfil.js>>
    +criarPerfil(armazenamento, ponte, pedir) dados, salvar, sincronizar, usarChave, pendente
    +criarConversa(criar) conversa curta com o servidor
    +nomesNaSala(lista) nomes iguais ganham um final
    +perfilDeAgora(pessoa, membros, eu, fotoDe) mudou no meio da chamada
    +criarFotosDosAmigos(pedir, aoChegar)
  }
  class PainelPerfil {
    <<painel-perfil.js>>
    +abrir(modo) primeira / editar / sala
    +naSala / fecharNaSala()
  }
  class foto {
    <<foto.js>>
    +prepararFoto(arquivo) JPEG 128x128
    +prepararFundo(arquivo) JPEG ate 2560x1440
    +desfocarFundo(arquivo) JPEG 160x90 para atras da sala
    +enderecoDaFoto(foto)
  }
  class fundo {
    <<fundo.js>>
    +ligarFundo(pagina, opcoes) imagem da entrada e da sala, so neste PC
  }
  class avatar {
    <<avatar.js>>
    +mostrarAvatar(elemento, nome, foto, cor)
  }
  class identidade {
    <<identidade.js, processo principal>>
    +gerarChave() / validarChave(texto)
    +criarIdentidade(arquivos, cofre) chave, trocar
  }
  class cofre {
    <<cofre.js, processo principal>>
    +criarCofreWindows() disponivel, fechar, abrir
  }
  class casa {
    <<casa.js>>
    +criarCasa(criar, antes, aoServidor, aoFora, aoLigar) abrir, fechar, sinal
    +fazerPedido(sinal, msg) servidor ou motivo
    +lerServidor(armazenamento) / guardarServidor(armazenamento, servidor, eu)
  }
  class TelaInicio {
    <<inicio.js>>
    +mostrar(servidor, eu, ligada)
    +trocar(ligado) / travar(travado)
  }
  class TelaCriar {
    <<inicio.js>>
    +abrir() nome e cor
  }
  class PainelMembros {
    <<painel-membros.js>>
    +mostrar(servidor, eu, atividades)
    +alternar() / fechar() / aberto
  }
  class PainelServidor {
    <<painel-servidor.js, so o dono>>
    +abrir(servidor, eu) / atualizar(servidor, eu) / fechar()
  }
  class Convite {
    <<convite.js>>
    +mostrar(servidor, eu, recem, grande)
  }
  class pecasDaTela {
    <<emblema.js, confirmar.js, botao-copiar.js>>
    +pintar(elemento, cor)
    +mostrarEmblema(elemento, servidor) / criarCores(elemento, aoMudar)
    +confirmar(pergunta) opcao ou null
    +copiarNoBotao(botao, texto, copiar)
  }
  class animacao {
    <<animacao.js>>
    +sumir(elemento) / sumirNoLugar(elemento)
    +ajeitar(elementos, mudar) vao do lugar e tamanho antigos para os novos
    +crescerDe(elemento, caixa) / renovar(elemento)
    +trocarTela(de, para, opcoes) / vaiParaFrente(de, para, primeira)
    +ligarAnimacoes(caixinha) / semMovimento()
  }
  class PainelVolume {
    <<painel-volume.js>>
    +adicionar(id, apelido) / remover(id)
    +mostrarVolume(id, volume) / mostrarTela(id, compartilhando)
    +alternar() / fechar() / aberto
    aoMudarVolume(id, tipo, valor)
    aoAlternar(aberto)
  }
  class icones {
    <<icones.js>>
    +criarIcone(nome) SVG
  }
  class volume {
    <<volume.js>>
    +SOM_DO_VOLUME voz / tela
    +lerVolumes(json) / volumeDe(volumes, apelido)
    +mudarVolume(volumes, apelido, tipo, valor) / textoVolume(v)
  }
  class fala {
    <<fala.js>>
    +LIMIAR_FALA / SEGURA_MS 400
    +criarDetectorFala(aoMudar, limiar, seguraMs, agora) atualizar(niveis)
    +criarMedidorNivel(track, criarContexto, criarStream) ler / parar
  }
  class reconexao {
    <<reconexao.js>>
    +LIMITE_VOLTA_MS 2 min
    +pedidoDeVolta(servidor, id, chave) msg
    +avisoDaVolta(motivo)
    +estadoDasTrilhas(locais, qualidade) estado
  }
  class somDoProgramaTela {
    <<renderer som-programa.js>>
    +modoDoSom(escolha) programa / pc / nenhum
    +emQuadros(bytes) / criarTocadorSom()
    +criarSomDoPrograma(ponte, criarTocador) ligar / desligar
  }
  class FilaSom {
    <<fila-som.js, no AudioWorklet>>
    junta 60 ms, descarta acima de 250 ms
    +empurrar(intercalado) / tirar(esquerda, direita)
  }
  class painelAtalhos {
    <<painel-atalhos.js>>
    +abrirPainelAtalhos(atalhos, telas, telaPadrao) Promise
  }
  class preload {
    <<ponte window.screensquad>>
    +servidor
    +soTurn
    +listarFontes()
    +escolherFonte(id, comSom)
    +compartilhandoTela(ligado)
    +listarTelas()
    +definirAtalhos(atalhosOuNull)
    +aoAtalho(funcao)
    +versaoPronta() / aoAtualizacaoPronta(funcao)
    +instalarAtualizacao()
    +ligarSomPrograma(idFonte)
    +desligarSomPrograma() / aoSomPrograma / aoFimSomPrograma
  }
  class main {
    <<main.js>>
    IPC listar-fontes
    IPC escolher-fonte
    IPC compartilhando-tela
    IPC listar-telas / definir-atalhos
    IPC versao-pronta / instalar-atualizacao
    IPC ligar-som-programa / desligar-som-programa
    envia atalho(nome, apertado)
  }
  class teclado {
    <<teclado.js>>
    +VK shift / ctrl / alt
    +criarLeitorTeclado(apertada, aoMudar, temporizador) definir
    le a cada 30 ms so com atalho definido
    +criarTeclaWindows(plataforma, carregar) apertada
  }
  class prioridade {
    <<prioridade.js>>
    +CLASSES normal 2 / alta 4 / maxima 5
    +criarPrioridadeGpu(listarPids, definir, temporizador) obj
    ligar / desligar / conferir a cada 5 s
    +criarDefinidorWindows(plataforma, carregar) definir
  }
  class atualizacao {
    <<atualizacao.js>>
    +INTERVALO_BUSCA 5 min
    +criarAtualizador(updater, empacotado, aoPronta, temporizador) obj
    iniciar / instalar / versaoPronta
  }
  class somPrograma {
    <<som-programa.js>>
    +suportaSomDoPrograma(plataforma, versao, existe) bool
    +hwndDaFonte(idFonte) / criarPidDeJanelaWindows()
    +criarCortador() / criarCapturaSom(iniciar, aoDados, aoFim)
  }
  class capturador {
    <<nativo/som-programa.exe>>
    som de um programa pelo stdout
  }
  class endereco {
    <<endereco.js>>
    +escolherServidor(empacotado, argumentos, config) str
    +lerOpcao(argumentos, nome) str
  }
  class fontes {
    <<fontes.js>>
    +mapearFontes(sources) list
    +criarHandlerTela() obj
    guardarFontes / escolher / aoPedirTela
  }
  principal --> Sinalizacao
  principal --> servidor
  servidor ..> Sinalizacao : cria e tenta de novo
  principal --> Mesh
  principal --> Grade
  principal --> midia
  principal --> aparelhos
  principal --> seletor
  principal --> menu
  principal --> novidades
  principal --> avisos
  principal --> escolherVisual
  principal --> inatividade
  principal --> atalhos
  principal --> painelAtalhos
  principal --> volume
  principal --> fala
  principal --> reconexao
  principal --> somDoProgramaTela
  somDoProgramaTela ..> FilaSom
  reconexao ..> atalhos
  principal --> perfil
  principal --> PainelPerfil
  principal ..> fundo
  fundo ..> foto
  principal ..> foto
  PainelPerfil --> perfil
  PainelPerfil ..> avatar
  Grade ..> avatar
  avatar ..> foto
  main --> identidade
  identidade --> cofre
  principal --> casa
  casa ..> Sinalizacao
  principal --> TelaInicio
  principal --> TelaCriar
  principal --> PainelMembros
  principal --> PainelServidor
  principal --> Convite
  TelaInicio ..> pecasDaTela
  TelaCriar ..> pecasDaTela
  PainelServidor ..> pecasDaTela
  PainelServidor ..> animacao
  pecasDaTela ..> animacao
  Grade ..> animacao
  painelAtalhos ..> animacao
  PainelServidor ..> PainelMembros
  TelaInicio ..> PainelMembros : linha de cada amigo
  principal --> PainelVolume
  PainelVolume ..> volume
  Grade ..> icones
  painelAtalhos ..> atalhos
  Mesh ..> qualidade
  midia ..> qualidade
  seletor ..> qualidade
  Grade ..> qualidade
  Mesh --> Sinalizacao : envia sinal
  Mesh "1" *-- "0..4" Par
  Mesh ..> ordenarCodecs
  midia ..> preload
  principal ..> preload
  preload ..> main : IPC
  main --> fontes
  main --> endereco
  main --> prioridade
  main --> teclado
  main --> atualizacao
  main --> somPrograma
  somPrograma ..> capturador : spawn
  preload ..> endereco
```

## Alguem entrando numa sala

Quem chega e quem manda a oferta (assim duas pessoas nunca tentam se conectar ao mesmo tempo). Assim que a conexao abre, cada um manda o proprio estado para quem chegou, entao quem entra atrasado ja ve camera e tela ligadas.

```mermaid
sequenceDiagram
  participant A as Ana (ja na sala)
  participant S as Servidor
  participant B as Bia (chegando)
  B->>S: entrar no servidor (id), com a chave do perfil
  S-->>B: entrou, ja estao Ana, iceServers (STUN + TURN)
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

## Perfil

Nome e foto, sem e-mail nem senha. Na primeira vez o processo principal sorteia uma chave de 32 bytes e guarda em `identidade` (pasta do app), protegida pela conta do Windows (DPAPI). Quem tem a chave e a pessoa: "Copiar chave" leva o perfil a outro PC. O servidor recebe a chave por `wss`, calcula o hash e guarda so ele; os amigos so veem o identificador que sai do hash.

O que vale primeiro e o perfil deste PC (o app abre e entra na sala sem esperar). Por tras, uma conversa curta com o servidor acerta os dois: mudanca feita sem internet fica pendente e vai depois; mudanca feita em outro PC chega ao abrir; se o PC perdeu o nome mas tem a chave, o perfil volta do servidor. Servidor antigo nao responde ao `inicio`, e o app segue so com o que tem.

Nao usamos o `safeStorage` do Electron: ele depende de um segredo que o Chromium so grava no disco uns 10 s depois da primeira vez (medido em 2026-12-23), e desligar o PC antes disso perdia a chave.

Quem vem da 0.4 passa uma vez pela tela "Quem e voce?", com o apelido preenchido: ela diz o que o dono do app recebe, e nada e enviado antes de a pessoa confirmar (`perfilConfirmado`).

## Servidor fixo

Um servidor por pessoa, com um codigo de 10 letras que so muda se o dono pedir. Nome, cor, dono, codigo e membros ficam no banco; quem esta dentro continua saindo das conexoes abertas. A sala dele usa o codigo interno `S:<id>`, que ninguem alcanca digitando: `entrar{servidor}` confere a chave e se a pessoa e membro. Cada pessoa ocupa uma vaga so (entrar por outro PC tira a conexao antiga). Ate 5 dentro e 20 membros.

A conexao da tela inicial fica marcada com o perfil depois do `inicio` e passa a receber `servidor{...}` a cada mudanca (alguem entrou, saiu, mudou de nome). Toda permissao e conferida no servidor; dentro da sala vale o perfil da etiqueta, nao o que a mensagem diz. Pedido negado responde `recusado` e nao derruba ninguem. O app novo so usa o servidor fixo; as sessoes de 6 letras (`criar`, `entrar{codigo}`) continuam aceitas para quem esta na 0.4, por decisao do usuario: ninguem e bloqueado, a pessoa atualiza pelo botao do app quando quiser. Por isso o servidor tem que ser publicado antes do app novo.

No app, `casa.js` cuida dessa conexao: abre na tela inicial, tenta de novo sozinha (3 s, dobrando ate 30 s) e fecha ao entrar na sala, onde a conexao da sala recebe as mesmas novidades. O ultimo servidor visto fica no `localStorage` (`servidor`) e aparece mesmo sem internet. `fora` tira da sala, desliga microfone, camera e tela e nunca volta sozinho.

## Avisos de uso no Discord

Pessoa nova: aviso na hora, sem ninguem esperar por ele. Resumo do dia: o alarme do `Central` acorda 00h05 (Brasilia), manda os dias que acabaram e so entao esquece cada um; se o Discord recusar, tenta em 1 hora, por ate 7 dias. Se o Discord aceitar mas a resposta se perder, o resumo pode chegar duas vezes. Sem `DISCORD_WEBHOOK` nada e enviado. A mesma rotina apaga perfis sem servidor e sem uso ha 180 dias.

## Quando a conexao com o servidor cai

A internet piscou, o roteador reiniciou ou o servidor foi publicado de novo. O app percebe pelo `ping` sem resposta (ate 20 s) ou pela conexao fechando, desfaz as conexoes com os amigos mas mantem microfone, camera e tela, e entra de novo na mesma sala dizendo quem era. O servidor tira a conexao antiga, se ainda estiver la (os amigos veem um so `saiu`), e, se a sala sumiu num reinicio, traz ela de volta com o mesmo codigo. Tenta por ate 2 minutos; depois volta para o inicio com um aviso.

```mermaid
sequenceDiagram
  participant A as Ana
  participant S as Servidor
  participant B as Bia
  Note over A,S: ping sem pong (ou a conexao fecha)
  A->>A: aviso "Voltando para a sala...", fecha os pares
  A->>S: entrar no servidor (id), voltando {id antigo, chave}
  S-->>B: saiu (id antigo)
  S-->>A: entrou, novo id e nova chave, ja esta Bia
  S-->>B: chegou Ana
  A->>B: oferta (como quem chega)
  A->>B: estado: microfone, camera e tela como estavam
```

## Quando a conexao com um amigo falha

O servidor continua no ar, mas a conexao direta entre duas pessoas nao fechou ou caiu (`connectionState` `failed`): so entre as duas a tela, a camera e a voz param. O quadro mostra "Sem conexao com este amigo. Tentando de novo..." e quem ofereceu (quem chegou por ultimo) manda uma oferta nova com `iceRestart` na mesma conexao. Cada tentativa leva uns 15 s; repete ate conectar ou alguem sair. Se a rede dos dois nunca deixa conectar direto, so o TURN resolve.

## APIs usadas e onde

### Servidor (Cloudflare Workers)

| API | Para que | Onde |
|---|---|---|
| Worker `fetch(request, env)` | Rota `/` (ok) e `/ws` (manda para o Durable Object) | `server/src/index.js` |
| Durable Object (`env.CENTRAL.getByName`) | Um objeto `Central` segura todas as conexoes | `index.js` |
| `ctx.acceptWebSocket` + `webSocketMessage/Close/Error` | WebSockets com hibernacao: parado, nao gasta cota | `index.js` |
| `serializeAttachment` / `deserializeAttachment` | Etiqueta de cada conexao (`ip`, `id`, `codigo`, `apelido`, `perfil`, `foto`, `servidor`); as salas saem dela | `index.js`, `protocolo.js` |
| `ctx.storage.sql` | Banco SQLite do Durable Object: tabelas `perfis`, `servidores`, `membros` e `uso` | `cadastro.js` |
| `ctx.storage.setAlarm` / `alarm()` | Acorda a rotina diaria | `index.js`, `rotina.js` |
| `ctx.waitUntil` + `fetch` | Envia o aviso ao webhook do Discord (5 s no maximo) | `index.js`, `avisos-discord.js` |
| `env.DISCORD_WEBHOOK` | Segredo do Worker com o link do webhook (opcional) | `index.js` |
| `crypto.subtle.digest` | Hash da chave do perfil | `perfis.js` |
| `setWebSocketAutoResponse` | Responde o `ping` com `pong` sem acordar o objeto | `index.js` |
| `crypto.getRandomValues` | Sorteia o codigo da sala e o id de cada pessoa | `salas.js`, `protocolo.js` |
| `fetch` + `AbortSignal.timeout` | Pede credenciais TURN a Cloudflare (5 s no maximo) | `turn.js` |
| `env.TURN_KEY_ID` / `env.TURN_API_TOKEN` | Segredos do Worker (`npx wrangler secret put`) | `index.js` |
| `CF-Connecting-IP` | IP de quem conectou, para o limite de tentativas | `protocolo.js` |
| wrangler | `npm run dev` (local, porta 8787) e `npm run deploy` | `server/wrangler.jsonc` |
| `node --test` | Testa salas, limite, TURN e o protocolo com conexoes falsas | `server/testes/` |

### App — processo principal (`main.js`, `fontes.js`, `prioridade.js`, `teclado.js`, `atualizacao.js`, `som-programa.js`, `identidade.js`, `cofre.js`)

| API do Electron | Para que |
|---|---|
| `BrowserWindow` | Abre a janela |
| `app.setPath('userData')` | Perfil separado para a segunda janela (`--perfil=2`) |
| `desktopCapturer.getSources` | Lista telas e janelas com miniatura para o seletor (leva ~3 s; a lista fica guardada para a captura) |
| `session.setDisplayMediaRequestHandler` | Entrega a fonte escolhida quando a interface pede a tela; `audio: 'loopback'` para o som do PC |
| `ipcMain.handle` | Recebe `listar-fontes` e `escolher-fonte` da interface |
| `ipcMain.on('definir-atalhos')` + `webContents.send('atalho')` | A interface manda os atalhos ao entrar na sala (null ao sair ou com o painel aberto); o principal avisa cada atalho apertado ou solto |
| `desktopCapturer.getSources({types: ['screen']})` | `listar-telas`: so as telas, sem miniatura (rapido), para o painel e o atalho de tela |
| `GetAsyncKeyState` (user32, via `koffi`) | Le as teclas com o jogo na frente sem tirar a tecla do jogo (o `globalShortcut` tiraria e nao avisa quando solta, o que o "apertar para falar" precisa); a cada 30 ms, so na sala (`teclado.js`) |
| `ipcMain.on('compartilhando-tela')` | Liga a prioridade na placa de video enquanto compartilha, desliga ao parar |
| `app.getAppMetrics` | Pids de todos os processos do app (o Chromium abre novos; conferido a cada 5 s) |
| `D3DKMTSetProcessSchedulingPriorityClass` (gdi32, via `koffi`) | Sobe a classe de agendamento da GPU para maxima (ou alta, se o Windows recusar), como o OBS: com um jogo enchendo a placa a captura caia para menos de 10 fps; volta a normal ao parar (`prioridade.js`) |
| `child_process.spawn` (`som-programa.exe`) | Som so do programa da janela compartilhada: o capturador manda o som cru (float 32, 48000 Hz, estereo) pelo stdout e para quando o stdin fecha (`som-programa.js`) |
| `GetWindowThreadProcessId` (user32, via `koffi`) | Dono (pid) da janela escolhida no seletor |
| `ipcMain.handle('ligar-som-programa')` + `webContents.send('som-programa')` | A interface pede o som da janela e recebe os pedacos de som |
| `electron-updater` (`autoUpdater`) | So no app instalado: procura versao nova no GitHub Releases ao abrir e a cada 5 min, baixa em segundo plano, instala ao fechar; `quitAndInstall` quando a pessoa clica em "Reiniciar e atualizar" (`atualizacao.js`) |
| `ipcMain.handle('versao-pronta')` + `webContents.send('atualizacao-pronta')` | A interface pergunta ao abrir se ja ha versao baixada e e avisada quando ficar pronta |
| `CryptProtectData` / `CryptUnprotectData` (crypt32, via `koffi`) | Guarda a chave do perfil protegida pela conta do Windows (`cofre.js`, `identidade.js`) |
| `ipcMain.handle('chave-perfil' / 'validar-chave' / 'trocar-chave')` | A interface pega a chave para mandar ao servidor, confere e troca a colada |
| `app.isPackaged` + `webPreferences.additionalArguments` | Decide o servidor (instalado: nuvem; `npm start`: local) e passa para a interface |

### App — capturador nativo (`nativo/som-programa.exe`, C++)

| API do Windows | Para que |
|---|---|
| `ActivateAudioInterfaceAsync` com `AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK` | Captura o som de um processo e dos filhos dele (`PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE`); a Microsoft documenta o build 20348, mas funciona desde o 19041 (Windows 10 2004), o mesmo limite do OBS |
| `IAudioClient` / `IAudioCaptureClient` | Le o som em pacotes de 20 ms, ja convertido para float 32, 48000 Hz, estereo (`AUTOCONVERTPCM`) |

### App — ponte (`preload.js`)

| API | Para que |
|---|---|
| `contextBridge` | Expoe so `servidor`, `soTurn`, `listarFontes`, `escolherFonte`, `compartilhandoTela`, `listarTelas`, `definirAtalhos`, `aoAtalho`, `ligarSomPrograma`, `desligarSomPrograma`, `aoSomPrograma`, `aoFimSomPrograma`, `versaoPronta`, `aoAtualizacaoPronta`, `instalarAtualizacao`, `chavePerfil`, `validarChave`, `trocarChave`; a interface nao acessa o Node |
| `ipcRenderer.invoke` / `send` / `on` | Leva os pedidos ao processo principal e traz os atalhos |
| `process.argv` | Le o servidor escolhido pelo `main.js` |

### App — interface (`renderer/js/`)

| API do navegador | Para que | Onde |
|---|---|---|
| `WebSocket` | Fala com o servidor | `sinalizacao.js` |
| `RTCPeerConnection({iceServers, iceTransportPolicy})` | Usa o STUN/TURN que veio no `entrou`; `relay` com `--so-turn` | `mesh.js` |
| `RTCPeerConnection` | Uma conexao direta com cada amigo | `mesh.js` |
| `createOffer({iceRestart: true})` | Tenta de novo a conexao com um amigo que falhou, sem perder as trilhas | `mesh.js` |
| `addTransceiver` / `replaceTrack` | 4 canais fixos; liga/desliga sem renegociar | `mesh.js` |
| `RTCRtpSender.setParameters` | `maxBitrate`, `maxFramerate` e `degradationPreference` da qualidade escolhida; reaplicado quando a conexao fica `connected` | `mesh.js`, `qualidade.js` |
| `RTCRtpTransceiver.setCodecPreferences` | Prefere H264, que o Windows codifica na placa de video (VP8 por software pesa a CPU e sobe a resolucao devagar) | `mesh.js` |
| `AudioWorklet` + `MediaStreamAudioDestinationNode` | Toca o som do programa que chega do processo principal (fila de 60 ms) e vira a trilha do som da tela | `som-programa.js`, `fila-som.js`, `fila-som-worklet.js` |
| `getDisplayMedia({audio: {restrictOwnAudio: true}})` | Tira do som do PC o que o proprio app toca (a voz dos amigos): sem eco | `midia.js` |
| `getUserMedia` | Microfone (com cancelamento de eco) e camera | `midia.js` |
| `getDisplayMedia` | Captura a tela no tamanho e fps da qualidade (cai no handler do processo principal) | `midia.js` |
| `track.contentHint = 'motion'` | Avisa o codificador que e jogo, muito movimento | `midia.js` |
| `track.onended` | Percebe quando a janela compartilhada fecha ou o microfone/camera e desconectado | `principal.js`, `aparelhos.js` |
| `localStorage` | Guarda no PC o nome (`apelido`), a foto, o ultimo servidor visto, a ultima qualidade, os atalhos e o volume de cada amigo (pelo perfil; app 0.4, pelo apelido) | `principal.js`, `perfil.js`, `casa.js` |
| `createImageBitmap` + `canvas` | Corta a foto em quadrado e reduz para 128x128 antes de enviar; reduz a imagem de fundo, que fica no `localStorage` | `foto.js` |
| `KeyboardEvent.code` / `MouseEvent.button` | O painel grava a tecla fisica (igual em qualquer layout) ou o botao lateral do mouse como codigo do Windows | `atalhos.js`, `painel-atalhos.js` |
| `HTMLMediaElement.volume` | Volume da voz e do som da tela de cada amigo, so para quem ajusta (0 a 100%) | `principal.js`, `volume.js` |
| `RTCRtpReceiver.getSynchronizationSources()` | Nivel da voz de cada amigo, para o destaque de quem fala | `mesh.js` |
| `@starting-style` + `transition-behavior: allow-discrete` (CSS) | Telas, avisos e paineis esmaecem ao entrar e sair, so com `opacity`, `translate` e `scale`, ate 280 ms; o que usa `hidden` continua usando | `estilo.css` |
| `Element.animate` | Janela e quadro que saem esmaecem, e os outros quadros deslizam; ao compartilhar, encolhem e a imagem cresce; uma vez por acao, nada fica rodando | `animacao.js` |
| `prefers-reduced-motion` | Nao e usado: as animacoes vem ligadas para todos, e a caixinha em Editar perfil desliga (so esmaece) | `animacao.js` |
| `AnalyserNode` | Nivel do proprio microfone, para o proprio destaque | `fala.js` |
| `MediaStreamTrack.enabled` | "Apertar para falar" abre e fecha o microfone sem pegar a trilha de novo (nao corta o comeco da fala) | `principal.js` |
| `AudioContext` (oscilador) | "Toc" de aviso ao mutar ou ligar a tela pelo atalho; so quem apertou ouve | `atalhos.js` |
| `requestFullscreen` / `fullscreenchange` | Tela cheia do Windows na sala; Esc volta | `principal.js` |
| `navigator.clipboard` | Botao de copiar o codigo | `principal.js` |
| `EventTarget` / `CustomEvent` | `Sinalizacao` e `Mesh` avisam o resto do app | `sinalizacao.js`, `mesh.js` |

### Servicos externos

| Servico | Para que |
|---|---|
| Cloudflare Workers + Durable Objects (plano gratis) | Hospeda o servidor de sinalizacao, sempre no ar; publica com `npm run deploy` em `server/` |
| STUN da Cloudflare e do Google | Cada PC descobre o proprio endereco publico para a conexao direta; nao ve video nem audio |
| GitHub Releases | Guarda os instaladores; o app instalado le o `latest.yml` da ultima versao para saber se ha uma nova |
| TURN da Cloudflare | Repassa a midia so dos pares que nao conseguem conexao direta; cota gratis de 1.000 GB/mes |

## Mensagens (WebSocket `/ws`)

| De | Mensagem | Quando |
|---|---|---|
| app | `inicio{identidade}` | Tela inicial: pede o proprio perfil (null se nao existe) |
| app | `salvar-perfil{identidade, nome, foto, cor}` | Gravar nome, foto e cor (`#rrggbb` ou null); responde `perfil-salvo{perfil}`. Vale tambem com a pessoa na sala: os amigos recebem `servidor` com o perfil novo |
| app | `criar-servidor{nome, cor}` / `usar-codigo{codigo}` / `sair-do-servidor` | Na tela inicial (com `identidade`) ou na sala; responde `servidor` ou `recusado` |
| app | `mudar-servidor{nome, cor}` / `trocar-codigo` / `remover-membro{perfil}` / `passar-dono{perfil}` / `excluir-servidor` | So o dono; mesma resposta |
| app | `entrar{servidor, apelido, identidade, voltando?}` | Entrar no servidor fixo (so membro); o nome vem do perfil salvo |
| app | `foto{perfil}` | Pede a foto de alguem da mesma sala ou do mesmo servidor; responde `foto{perfil, versao, dados}` |
| app | `criar{apelido, identidade?}` / `entrar{codigo, apelido, identidade?}` | So app 0.4: criar ou entrar numa sessao de 6 letras |
| app | `entrar{servidor ou codigo, apelido, voltando{id, chave}}` | Voltar depois de uma queda: tira a conexao antiga e recria a sala se ela sumiu |
| app | `sinal{para, dados}` | Oferta, resposta, candidatos ICE e estado (`microfone`, `camera`, `tela`, `qualidade`) |
| app | `ping` | A cada 10 s; tambem impede que uma conexao ociosa seja derrubada no caminho |
| servidor | `pong` | Resposta automatica ao `ping`; sem nada do servidor ate o proximo ping, o app conta a conexao como caida |
| servidor | `servidor{servidor, pedido?}` | Como o servidor ficou: `id`, `nome`, `cor`, `dono`, `codigo`, `membros[{perfil, nome, foto, cor, dentro}]`, ou null; com `pedido` e resposta, sem ele e novidade |
| servidor | `recusado{pedido, motivo}` | Sem fechar: `so_o_dono`, `dono_nao_sai`, `ja_tem_servidor`, `sem_servidor`, `sem_perfil`, `nao_e_membro`, `servidor_cheio`, `codigo_invalido`, `nome_invalido`, `cor_invalida`, `chave_invalida`, `muitas_tentativas` |
| servidor | `fora{motivo}` | A pessoa saiu do servidor ou da sala dele: `removido`, `excluido`, `saiu`, `outro_pc`; o app nao deve voltar sozinho |
| servidor | `inicio{perfil, servidor}` / `perfil-salvo{perfil}` | Resposta da conversa do perfil; `perfil` leva `id`, `nome` e `foto` (versao), e no `inicio` tambem `dadosFoto` |
| servidor | `entrou{codigo, id, chave, perfil, participantes, iceServers, servidor?}` | Entrou na sala (`servidor` so no fixo); cada participante leva `id`, `apelido`, `perfil`, `foto` e `cor`; a `chave` prova quem era se a conexao cair |
| servidor | `chegou{id, apelido, perfil, foto, cor}` / `saiu{id}` | Alguem entrou ou saiu |
| servidor | `sinal{de, dados}` | Repasse de um sinal |
| servidor | `erro{motivo}` e fecha | `codigo_invalido`, `sala_cheia`, `apelido_invalido`, `chave_invalida`, `foto_invalida`, `fora_do_servidor`, `muitas_tentativas` |

## Testes

Regra do projeto: **toda funcao tem teste**. Quando algo quebra, o teste aponta onde, sem precisar reler o codigo todo.

| Parte | Ferramenta | Onde | Comando |
|---|---|---|---|
| Servidor | `node --test` | `server/testes/` | `npm test` (em `server/`) |
| App | `node --test` + happy-dom (DOM falso) | `app/testes/` | `npm test` (em `app/`) |

Para testar sem camera, rede ou Electron de verdade, os modulos recebem as dependencias de fora (WebSocket, RTCPeerConnection, `navigator.mediaDevices`, `desktopCapturer`) e os testes passam versoes falsas. `main.js`, `preload.js`, `principal.js` e `server/src/index.js` so ligam pecas, sem regra propria; sao conferidos abrindo o app e com o `wrangler dev`. `testes/principal.test.mjs` confere as ligacoes do microfone e da volta para a sala.
