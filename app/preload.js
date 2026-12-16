// Ponte entre a interface e o Node: expoe so o necessario em window.screensquad.

const { contextBridge, ipcRenderer } = require('electron');
const { lerOpcao } = require('./endereco.js');

contextBridge.exposeInMainWorld('screensquad', {
  servidor: lerOpcao(process.argv, 'servidor-escolhido'),
  soTurn: lerOpcao(process.argv, 'so-turn') !== null,
  listarFontes: () => ipcRenderer.invoke('listar-fontes'),
  escolherFonte: (id, comSom) => ipcRenderer.invoke('escolher-fonte', id, comSom),
  compartilhandoTela: (ligado) => ipcRenderer.send('compartilhando-tela', ligado),
  listarTelas: () => ipcRenderer.invoke('listar-telas'),
  definirAtalhos: (atalhos) => ipcRenderer.send('definir-atalhos', atalhos),
  aoAtalho: (funcao) => ipcRenderer.on('atalho', (e, nome, apertado) => funcao(nome, apertado)),
});
