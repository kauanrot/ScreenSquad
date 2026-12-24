// Ponte entre a interface e o Node: expoe so o necessario em window.screensquad.

const { contextBridge, ipcRenderer } = require('electron');
const { lerOpcao } = require('./endereco.js');

contextBridge.exposeInMainWorld('screensquad', {
  servidor: lerOpcao(process.argv, 'servidor-escolhido'),
  soTurn: lerOpcao(process.argv, 'so-turn') !== null,
  ligarSomPrograma: (idFonte) => ipcRenderer.invoke('ligar-som-programa', idFonte),
  desligarSomPrograma: () => ipcRenderer.send('desligar-som-programa'),
  aoSomPrograma: (funcao) => ipcRenderer.on('som-programa', (e, quadros) => funcao(quadros)),
  aoFimSomPrograma: (funcao) => ipcRenderer.on('som-programa-fim', () => funcao()),
  listarFontes: () => ipcRenderer.invoke('listar-fontes'),
  escolherFonte: (id, comSom) => ipcRenderer.invoke('escolher-fonte', id, comSom),
  compartilhandoTela: (ligado) => ipcRenderer.send('compartilhando-tela', ligado),
  listarTelas: () => ipcRenderer.invoke('listar-telas'),
  definirAtalhos: (atalhos) => ipcRenderer.send('definir-atalhos', atalhos),
  aoAtalho: (funcao) => ipcRenderer.on('atalho', (e, nome, apertado) => funcao(nome, apertado)),
  // chave do perfil: guardada pelo processo principal (identidade.js)
  chavePerfil: () => ipcRenderer.invoke('chave-perfil'),
  validarChave: (texto) => ipcRenderer.invoke('validar-chave', texto),
  trocarChave: (texto) => ipcRenderer.invoke('trocar-chave', texto),
  // versao nova ja baixada: pergunta ao abrir e recebe o aviso quando ficar pronta
  versaoPronta: () => ipcRenderer.invoke('versao-pronta'),
  aoAtualizacaoPronta: (funcao) => ipcRenderer.on('atualizacao-pronta', (e, versao) => funcao(versao)),
  instalarAtualizacao: () => ipcRenderer.send('instalar-atualizacao'),
});
