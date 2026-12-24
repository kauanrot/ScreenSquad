# ScreenSquad v0.5 — design (rascunho)

Visual aprovado pelo usuario em 2026-12-23. Funcoes novas pedidas por ele em 2026-12-23 (servidores permanentes, perfis e animacoes). **Aprovado; andamento em "Etapas".**

## Visual: "cinema"
A tela de quem compartilha e o destaque; o resto fica discreto e some enquanto a pessoa assiste. A primeira versao (poltronas coloridas, letras grandes, desenhos) foi recusada por parecer infantil: manter serio.

Imagens e codigo dos desenhos em `v0.5-visual/` (`inicio.png`, `sala.png`, `assistindo.png`; medidas exatas nos `B2-*.dc.html`). Pagina navegavel: https://claude.ai/artifact/6eG6gdfzmLRhNz4Fh3L94B#page-b2 (privada).

### Cores

Pedidos do usuario em 2026-12-24: imagem de entrada trocada pela que ele mandou (carro na neblina); 20 cores para escolher (com preto, branco e vivas), no servidor e no perfil; cada pessoa tem uma cor, no fundo do quadro dela, escurecendo ate o preto nas pontas; quem esta grande aparece na miniatura com a foto e a cor, sem repetir a imagem; em Editar perfil cada um pode trocar a imagem da entrada, so no proprio PC.
| Uso | Cor |
|---|---|
| Fundo do inicio | `#1A1B1D` |
| Fundo da sala | `#000000` |
| Botoes e paineis | `#2B2D30` |
| Texto | `#F1F1EF` |
| Texto secundario | `#B9BBBE` |
| Destaque (botao principal, quem fala) | `#E9B765`, texto `#1A1B1D` |
| Botao ligado | fundo `#F1F1EF`, icone `#1A1B1D` |
| Sair | `#B83A32` |

Uma cor de destaque so. Fonte Instrument Sans (guardar o arquivo no app, sem buscar na internet).

### Inicio
Coluna a esquerda: nome do app, apelido com "Trocar", **Criar sessao**, campo do codigo com **Entrar**; embaixo, o aviso de versao nova. Imagem a direita, sumindo no fundo.

### Sala
- Imagem na largura toda da janela, sem cortar.
- Em cima: de quem e a tela e a qualidade; codigo com copiar.
- Embaixo a esquerda: miniatura de cada amigo (borda dourada em quem fala, icone em quem esta sem microfone). Clicar troca a imagem grande.
- Embaixo a direita, so icones com o nome ao passar o mouse: microfone, camera, tela, volume, tela cheia, atalhos, sair.
- 3 s sem mexer o mouse: tudo some, menos um aviso pequeno com o nome de quem fala. Volta ao mexer o mouse ou usar o teclado; nao some com o painel de volume aberto.

### Varios compartilhando ao mesmo tempo
Um fica grande e os outros viram miniatura, com a tela em vez da camera; clicar troca. As telas novas estao em "Experiencia" e valem no lugar do inicio descrito acima.

## Funcoes novas

### Objetivo
Um servidor fixo para o grupo, com um codigo que nao muda, no lugar da sessao de hoje (codigo novo toda vez). Cada amigo cola o codigo uma vez; depois e so abrir o app e clicar em **Entrar no servidor**. Um servidor por pessoa, nao uma lista (pedido do usuario). Sem chat, canais, historico, e-mail ou senha. Tela, camera, microfone e o resto continuam como estao.

### Caminhos considerados
| Decisao | Escolha | Por que nao os outros |
|---|---|---|
| Onde guardar | SQLite do Durable Object `Central`, que ja existe | D1: mais um servico para configurar. Um objeto por servidor: complica contar o uso do app inteiro |
| Quem e a pessoa | Chave secreta aleatoria criada no PC | Conta com senha: fora do escopo. So o apelido: qualquer um viraria dono |
| Conexao | A da sala fica como hoje; outra, so da tela inicial, cuida de listas e administracao | Uma so para tudo: mexeria na volta automatica, que esta testada |

### Perfil
- Na primeira vez o app sorteia uma chave de 32 bytes e guarda protegida pela conta do Windows (DPAPI direto, em `cofre.js`; o `safeStorage` perdia a chave se o PC desligasse nos primeiros 10 s). O apelido atual vira o nome do perfil sozinho. Nome e foto ficam salvos no servidor da nuvem.
- A chave vai ao servidor por `wss`; ele guarda so o hash. O identificador publico sai do hash; a chave nunca vai para os amigos.
- Nome ate 20 letras. Foto: o app corta em quadrado e reduz para 128x128 (ate 32 KB) antes de enviar; o servidor confere tamanho e tipo. Sem foto: inicial do nome num fundo neutro.
- Nomes iguais: so nesse caso aparece um final curto do identificador (ex.: `Caio #4F2A`).
- O volume de cada amigo passa a ser salvo pelo identificador; o que ja estava salvo pelo apelido continua valendo como valor inicial.
- **Limites:** o perfil mora no PC. Sem a chave (PC formatado) nao ha como provar quem era. Por isso o painel do perfil tem **Copiar chave** e **Usar uma chave**, para levar a outro PC. Quem tiver a chave e a pessoa: nao pode ser mostrada a ninguem.

### Servidor fixo
- Dados: nome (ate 30 letras), cor com a inicial, dono, codigo, membros. Nada sobre quem falou ou compartilhou.
- **Um por pessoa:** o app guarda um servidor. "Usar outro codigo" troca, com confirmacao; o dono antes passa para outro ou exclui.
- **Codigo:** 10 letras (`XXXXX-XXXXX`), sempre o mesmo. So muda se o dono pedir (ex.: vazou); quem ja e membro continua dentro.
- Membro: entra, ve os membros, sai do servidor.
- Dono: tudo isso, mais mudar nome e cor, trocar o codigo, remover membro, passar para outro dono e excluir.
- Excluir ou remover quem esta dentro encerra a conexao com aviso.
- Limites: 5 pessoas ao mesmo tempo (cada um envia o video para todos), 20 membros.
- A mesma pessoa so ocupa uma vaga: entrar de outro PC tira a conexao antiga.
- **A sessao de 6 letras sai da tela do app novo.** O servidor da nuvem continua aceitando, para quem ainda esta na 0.4. Decisao do usuario (2026-12-23): nao bloquear nem remover a 0.4; quem quiser atualiza pelo botao do app, sem baixar de novo no GitHub.

### Uso do app (avisos no Discord)
Escolha do usuario: avisos num canal privado do Discord dele, no lugar de uma tela no app. Telegram foi considerado: precisa criar um bot e descobrir o numero da conversa; no Discord basta um link de webhook.

- **Pessoa nova:** avisa na hora, com o nome.
- **Resumo do dia:** quem usou, quantas pessoas novas, total de pessoas e de servidores, espaco usado (`sql.databaseSize`). Dia sem uso nao manda nada. Agendado com o alarme do `Central`.
- O link do webhook e segredo do Worker (`DISCORD_WEBHOOK`), colocado pelo usuario; nunca vai para o repositorio nem para o app. Sem ele, nada e enviado.
- O app nunca espera o Discord: se o envio falhar, todos entram normalmente; o resumo e tentado de novo.
- Nome de usuario vai como texto, sem marcar ninguem (`allowed_mentions` vazio). Mensagem cortada antes de 2000 letras.
- Guarda o ultimo uso no maximo uma vez por hora. Nao guarda nem envia IP, foto, codigo do servidor, o que a pessoa fez ou com quem falou.
- A primeira tela avisa: "O dono do app recebe seu nome e os dias em que voce usou".
- So conta quem tem a versao nova; dois PCs sem levar a chave contam como duas pessoas.

### Experiencia
Telas desenhadas em `v0.5-visual/servidores.png` (medidas nos `S-*.dc.html`), aguardando aprovacao:

1. **Primeira vez:** foto (opcional), nome e **Entrar**. Sem e-mail e sem senha. "Ja uso em outro PC" pede a chave.
2. **Inicio sem servidor:** **Criar servidor**, ou colar o codigo de um.
3. **Criar servidor:** a pessoa escreve o nome e escolhe a cor.
4. **Servidor criado:** ja entra nele e mostra o codigo para copiar.
5. **Inicio com o servidor:** nome, quem esta la, **Entrar no servidor** e o codigo.
6. **Dentro, com os amigos:** a sala aprovada, com o nome do servidor em cima e o painel Membros.
7. **Ninguem compartilhando:** todos do mesmo tamanho, foto de perfil para quem esta sem camera; "Sem conexao com este amigo" no quadro da pessoa.
8. **Compartilhar a tela:** telas e janelas separadas, qualidade e som, com as mesmas opcoes de hoje.
9. **Atalhos:** os tres de hoje e a tela que o atalho compartilha.
10. **Editar perfil:** foto, nome e Copiar chave.
11. **Editar servidor (so o dono):** nome, cor, trocar codigo, tornar dono, remover, excluir. Trocar codigo, tornar dono, remover e excluir pedem confirmacao.

O nome do servidor e sempre escolhido por quem cria; o app nao sugere nome pronto ("Minha Galera" foi recusado).

### Servidor (Cloudflare)
Tabelas: `perfis(id, nome, foto, foto_versao, criado_em, visto_em)`, `servidores(id, nome, cor, dono, codigo, criado_em)`, `membros(perfil unico, servidor, entrou_em)`, `uso(dia, perfil, novo)`. Perfil sem servidor e sem uso por 180 dias e apagado.

- Quem esta dentro continua saindo das etiquetas das conexoes, nunca do banco: a sala do servidor usa o codigo interno `S:<id>`, que ninguem consegue digitar.
- Mensagens novas (so somam; o app 0.4 continua funcionando com as sessoes): `inicio`, `salvar-perfil`, `criar-servidor`, `usar-codigo`, `mudar-servidor`, `trocar-codigo`, `remover-membro`, `passar-dono`, `sair-do-servidor`, `excluir-servidor`, `foto` e `entrar{servidor}`. Toda permissao e conferida no servidor.
- Audio e video: nada muda (WebRTC direto, TURN so quando ligado).
- Plano gratis: 5 GB, 100 mil linhas gravadas e 100 mil pedidos por dia; sobra para um grupo de amigos.

### Animacoes
So posicao, tamanho (`scale`) e opacidade, 120 a 280 ms, saida mais rapida que entrada; os quadros se ajeitando, 450 ms:

| Onde | Como |
|---|---|
| Botoes | cor no hover; encolhe de leve ao apertar |
| Troca de tela, entrar e sair | esmaece com deslocamento de 14 px |
| Paineis e menus | aparecem a partir do botao que abriu |
| Participante chega ou sai | miniatura esmaece e as outras se ajeitam |
| Alguem compartilha a tela | os quadros encolhem e descem, e a tela cresce do quadro de quem compartilhou; ao parar, voltam (pedido do usuario em 2026-12-24) |
| Conectando / voltando | aviso com indicador discreto |

Atalhos de teclado agem na hora, sem animacao. Nada em repeticao durante o jogo. Com os efeitos de animacao do Windows desligados, so esmaecer, sem movimento; a caixinha "Animações do app", em Editar perfil, vale mais que o Windows.

### Arquivos
- Servidor: novos `cadastro.js` (banco), `servidores.js` (regras e permissoes), `perfis.js`, `avisos-discord.js`; mudam `protocolo.js`, `limite.js`, `index.js`. `rotina.js` (resumo e limpeza diaria). `turn.js` nao muda.
- App: novos `identidade.js` (principal), `perfil.js`, `foto.js`, `inicio.js`, `painel-perfil.js`, `painel-servidor.js`; mudam `index.html`, `estilo.css`, `principal.js`, `grade.js`, `volume.js`, `reconexao.js`, `avisos.js`, `main.js`, `preload.js`, `package.json`.
- Nao mudam: `mesh.js`, `midia.js`, `qualidade.js`, `som-programa.js`, `teclado.js`, `prioridade.js`, `fala.js`.
- Documentos: `PRODUCT.md` (hoje proibe servidores e diz que nada e salvo), `CLAUDE.md`, `README.md`, `docs/arquitetura.md`.

### Riscos
| Risco | Cuidado |
|---|---|
| Visual novo quebrar tela cheia, volume, ampliar ou selo | etapa propria, sem funcao nova junto, com os testes atuais da grade |
| Volta automatica | o servidor permanente usa o mesmo caminho (`voltando`); teste de queda e de reinicio nos dois tipos |
| Amigos ainda na 0.4 | mensagens so somam; publicar o servidor antes do app |
| Dados agora sao guardados | so o necessario, exclusao de verdade, limite de tentativas em codigos e criacao, aviso na primeira tela |
| Perder a chave | "Copiar chave" e "passar para outro dono" |

### Etapas
Cada uma com testes. Decisao do usuario (2026-12-23): commit, publicacao do servidor e versao nova so na ultima etapa, depois de ele testar o app pronto.
1. **Visual aprovado no app**, sem funcao nova. *Feito em 2026-12-23, esperando o usuario testar.* A sessao e o codigo de 6 letras ainda sao os de hoje; o volume de todos fica num painel so, na barra.
2. **Perfil:** chave, nome, foto, avatar padrao. *Feito em 2026-12-23.* Quem vem da 0.4 confirma o apelido uma vez na primeira tela, antes de qualquer envio.
3. **Servidor fixo na nuvem:** banco, regras, permissoes; testado no servidor local; avisos no Discord. *Feito em 2026-12-23, sem publicar.* Para a etapa 4: quem foi removido ainda entra se souber o codigo, entao a tela de remover deve sugerir trocar o codigo; `fora` nunca volta sozinho. Na publicacao (etapa 6), o usuario coloca `DISCORD_WEBHOOK`.
4. **Servidor fixo no app:** criar, colar codigo, painel, entrar e voltar. *Feito em 2026-12-23.* Situacoes da tabela conferidas com 3 janelas e o servidor local. Quem esta na 0.4 e quem esta no app novo nao se encontram na mesma sala. Fechar o app a forca nos primeiros segundos pode perder a copia local do servidor; ela volta quando conecta.
5. **Animacoes** em tudo que ficou pronto. *Feito em 2026-12-24.* Trocar a imagem grande, tela cheia e atalhos continuam na hora. Medido no mesmo PC com uma janela em movimento compartilhada: 28 a 29 quadros por segundo parado, com e sem animacoes, nenhum perdido. Falta medir com um jogo de verdade (etapa 6).
6. **Conferencia geral e lancamento:** lista da secao 5 do pedido (tela com som, camera, microfone, qualidade, volume, apertar para falar, atalhos, tela cheia, volta, atualizacao). O TURN so da para testar de verdade se for ligado. Publicar servidor e versao so com aprovacao. *Conferido em 2026-12-24 no app empacotado, com servidor local:* funcoes da lista, passagem da 0.4.2 (nome, volume e atalho continuam) e troca do servidor com gente da 0.4.2 na sala. Faltam: apertar para falar e tela com um jogo de verdade, som ouvido por outra pessoa, amigos em outra casa, webhook de verdade e o botao de atualizar baixando do GitHub.

### Situacoes de teste
Alem do teste de cada funcao, cada etapa so termina com estas situacoes passando. "Janelas" = app de verdade, com 2 ou mais janelas e o servidor local. Primeiro o teste que falha, depois o codigo.

| Etapa | Situacao | Esperado | Como |
|---|---|---|---|
| 1 | Sala com 1, 2, 3, 4 e 5 pessoas; janela no tamanho minimo (800x560) | nada cortado nem sobreposto | janelas |
| 1 | Dois compartilhando; o que esta grande para ou sai | a imagem grande passa para outra, sem tela preta | automatico e janelas |
| 1 | Controles escondidos e uso so do teclado | voltam a aparecer; nenhum botao invisivel e clicado | automatico |
| 1 | Apelido de 20 letras, uma letra, emoji | cabe no lugar | automatico e janelas |
| 2 | Atualizar da 0.4 com apelido e volumes salvos | nome e volumes continuam | automatico |
| 2 | Foto enorme, arquivo que nao e imagem, imagem com nome trocado | reduz ou recusa com aviso; servidor tambem recusa | automatico |
| 2 | Duas pessoas com o mesmo nome | aparecem diferentes; volume de cada uma separado | automatico e janelas |
| 2 | Fechar a forca logo na primeira vez; nome perdido do PC com a chave ainda la | mesma chave; o perfil volta do servidor | janelas |
| 2 | App novo no servidor antigo; app 0.4.2 no servidor novo | a sala funciona, so sem foto | janelas |
| 2 | Chave estragada ou colada errada | aviso claro; o perfil atual nao se perde | automatico |
| 3 | Ultimo sai; servidor reinicia ou hiberna | o servidor permanente continua, com nome, dono e membros | automatico e wrangler dev |
| 3 | Quem nao e dono tenta mudar, remover ou excluir; quem nao e membro tenta entrar | recusado, mesmo com mensagem forjada | automatico |
| 3 | Sexta pessoa entra; duas entram juntas na ultima vaga | so uma entra, a outra recebe "cheio" | automatico |
| 3 | Codigo velho depois de trocado; muitos palpites | recusado; bloqueia por tentativas | automatico |
| 3 | App 0.4.2 no servidor novo | a sessao de 6 letras funciona igual | janelas |
| 3 | Fechar tudo e entrar dias depois com o mesmo codigo | entra no mesmo servidor | automatico e wrangler dev |
| 3 | Discord fora do ar, link apagado ou recusando por excesso | todos entram normalmente; o resumo e tentado de novo sem repetir | automatico |
| 3 | Pessoa com nome `@everyone`, link ou formatacao | aparece como texto, nao marca ninguem | automatico |
| 3 | Sem o link configurado; dia sem uso | nada e enviado e nada quebra | automatico |
| 3 | Abrir o app muitas vezes; dois perfis com o mesmo nome | conta uma pessoa por perfil; os dois aparecem separados | automatico |
| 4 | Colar outro codigo ja tendo servidor; dono tentando trocar | pede confirmacao; o servidor do dono nao fica sem dono | automatico e janelas |
| 4 | Internet cai dentro do servidor permanente | volta sozinho, sem aparecer duas vezes, com microfone e tela como estavam | automatico e janelas |
| 4 | Dono exclui ou remove alguem que esta compartilhando | a pessoa sai com aviso; microfone, camera e tela desligam | automatico e janelas |
| 4 | Mesma pessoa entra por outro PC | a conexao antiga sai, sem as duas ficarem se derrubando | automatico e janelas |
| 4 | Tela inicial sem internet | o servidor salvo aparece com aviso, e a conexao e tentada de novo | automatico e janelas |
| 5 | Entrar e sair rapido, clicar no meio da animacao | nada trava, some ou fica pela metade | janelas |
| 5 | Movimento reduzido ligado no Windows | so esmaece | janelas |
| 5 | Compartilhar com jogo aberto, antes e depois | mesmos quadros por segundo | medicao |
| 6 | Tudo da secao 5 do pedido, em app instalado; atualizar da 0.4.2 | igual a antes | janelas |

O que so da para confirmar com amigos em casas diferentes (conexao direta, eco, atraso) entra numa lista curta para o usuario testar antes do lancamento.
