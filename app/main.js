// Processo principal do Electron: so abre a janela e liga as pecas.
// Regras ficam em modulos com teste (ver docs/arquitetura.md).

const { app, BrowserWindow, desktopCapturer, ipcMain, session } = require('electron');
const path = require('node:path');
const { mapearFontes, criarHandlerTela } = require('./fontes.js');

// --perfil=2 da a segunda janela um perfil proprio (apelido separado),
// para testar duas instancias no mesmo PC.
const perfil = process.argv.find((a) => a.startsWith('--perfil='))?.split('=')[1];
if (perfil) app.setPath('userData', `${app.getPath('userData')}-${perfil}`);

function criarJanela() {
  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 560,
    backgroundColor: '#101216',
    title: perfil ? `ScreenSquad (perfil ${perfil})` : 'ScreenSquad',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  janela.removeMenu();
  janela.on('page-title-updated', (e) => e.preventDefault());

  // F12 ou Ctrl+Shift+I abrem o DevTools (o menu foi removido)
  janela.webContents.on('before-input-event', (e, tecla) => {
    const atalho = tecla.key === 'F12' || (tecla.control && tecla.shift && tecla.key.toLowerCase() === 'i');
    if (tecla.type === 'keyDown' && atalho) janela.webContents.toggleDevTools();
  });

  janela.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

const handlerTela = criarHandlerTela();

app.whenReady().then(() => {
  ipcMain.handle('listar-fontes', async () => {
    const fontes = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 320, height: 180 },
    });
    handlerTela.guardarFontes(fontes);
    return mapearFontes(fontes);
  });
  ipcMain.handle('escolher-fonte', (e, id, comSom) => handlerTela.escolher(id, comSom));
  session.defaultSession.setDisplayMediaRequestHandler(handlerTela.aoPedirTela);
  criarJanela();
});
app.on('window-all-closed', () => app.quit());
