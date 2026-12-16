// Ponte entre a interface e o Node: expoe so o necessario em window.screensquad.

const { contextBridge, ipcRenderer } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));

contextBridge.exposeInMainWorld('screensquad', {
  config,
  listarFontes: () => ipcRenderer.invoke('listar-fontes'),
  escolherFonte: (id, comSom) => ipcRenderer.invoke('escolher-fonte', id, comSom),
});
