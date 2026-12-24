// Processo principal do Electron: so abre a janela e liga as pecas.
// Regras ficam em modulos com teste (ver docs/arquitetura.md).

const { app, BrowserWindow, desktopCapturer, ipcMain, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { mapearFontes, criarHandlerTela } = require('./fontes.js');
const { escolherServidor, lerOpcao } = require('./endereco.js');
const { criarPrioridadeGpu, criarDefinidorWindows } = require('./prioridade.js');
const { criarLeitorTeclado, criarTeclaWindows } = require('./teclado.js');
const { criarAtualizador } = require('./atualizacao.js');
const { criarCofreWindows } = require('./cofre.js');
const { validarChave, criarIdentidade } = require('./identidade.js');
const { spawn } = require('node:child_process');
const os = require('node:os');
const { suportaSomDoPrograma, hwndDaFonte, criarPidDeJanelaWindows, criarCapturaSom } = require('./som-programa.js');

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const servidor = escolherServidor({ empacotado: app.isPackaged, argumentos: process.argv, config });
// --so-turn: forca a conexao pelo TURN (para testar o TURN no mesmo PC)
const soTurn = lerOpcao(process.argv, 'so-turn') !== null;
// Som so do programa da janela compartilhada (Windows 10 2004 ou mais novo): nativo/som-programa.exe
const exeSomPrograma = app.isPackaged
  ? path.join(process.resourcesPath, 'som-programa.exe')
  : path.join(__dirname, 'nativo', 'som-programa.exe');
const somDoPrograma = suportaSomDoPrograma({
  plataforma: process.platform,
  versao: os.release(),
  existe: () => fs.existsSync(exeSomPrograma),
});

// --perfil=2 da a segunda janela um perfil proprio (apelido separado),
// para testar duas instancias no mesmo PC.
const perfil = process.argv.find((a) => a.startsWith('--perfil='))?.split('=')[1];
if (perfil) app.setPath('userData', `${app.getPath('userData')}-${perfil}`);

// Chave do perfil, protegida pela conta do Windows. Grava num arquivo ao lado
// e troca no fim: faltar luz no meio nao estraga a chave.
const naPasta = (nome) => path.join(app.getPath('userData'), nome);
const identidade = criarIdentidade({
  cofre: criarCofreWindows(),
  arquivos: {
    existe: (nome) => fs.existsSync(naPasta(nome)),
    ler: (nome) => fs.readFileSync(naPasta(nome)),
    gravar: (nome, dados) => {
      fs.writeFileSync(naPasta(`${nome}.novo`), dados, { flush: true }); // no disco antes da troca
      fs.renameSync(naPasta(`${nome}.novo`), naPasta(nome));
    },
    mover: (de, para) => fs.renameSync(naPasta(de), naPasta(para)),
  },
});

function criarJanela() {
  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 560,
    backgroundColor: '#1a1b1d',
    title: perfil ? `ScreenSquad (perfil ${perfil})` : 'ScreenSquad',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      // com o jogo na frente a janela fica escondida; sem isto o Chromium freia
      // os relogios dela (ate um por minuto) e o ping que percebe a queda atrasa
      backgroundThrottling: false,
      additionalArguments: [
        `--servidor-escolhido=${servidor}`,
        ...(soTurn ? ['--so-turn'] : []),
      ],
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
  return janela;
}

const handlerTela = criarHandlerTela();
let janelaPrincipal = null;
// Atalhos com o jogo na frente: a interface manda os atalhos ao entrar na sala
// (null ao sair) e recebe cada tecla apertada ou solta.
const leitorTeclado = criarLeitorTeclado({
  apertada: criarTeclaWindows(),
  aoMudar: (nome, apertado) => janelaPrincipal?.webContents.send('atalho', nome, apertado),
});
// Enquanto compartilha a tela, o app sobe de prioridade na placa de video
// (senao um jogo aberto derruba a captura para menos de 10 fps).
const prioridadeGpu = criarPrioridadeGpu({
  listarPids: () => app.getAppMetrics().map((m) => m.pid),
  definir: criarDefinidorWindows(),
});

// Som do programa: o capturador manda o som cru e a interface toca na trilha
const pidDeJanela = criarPidDeJanelaWindows();
const capturaSom = criarCapturaSom({
  iniciar: (pid) => spawn(exeSomPrograma, [String(pid)], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }),
  aoDados: (quadros) => janelaPrincipal?.webContents.send('som-programa', quadros),
  aoFim: () => janelaPrincipal?.webContents.send('som-programa-fim'),
});

// Versao nova: baixa sozinha do GitHub Releases e instala ao fechar o app.
const atualizador = criarAtualizador({
  updater: app.isPackaged ? require('electron-updater').autoUpdater : null,
  empacotado: app.isPackaged,
  aoPronta: (versao) => janelaPrincipal?.webContents.send('atualizacao-pronta', versao),
});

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
  ipcMain.handle('listar-telas', async () => {
    const fontes = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    handlerTela.guardarFontes(fontes);
    return mapearFontes(fontes);
  });
  ipcMain.on('definir-atalhos', (e, atalhos) => leitorTeclado.definir(atalhos));
  ipcMain.on('compartilhando-tela', (e, ligado) => (ligado ? prioridadeGpu.ligar() : prioridadeGpu.desligar()));
  ipcMain.handle('ligar-som-programa', async (e, idFonte) => {
    const hwnd = hwndDaFonte(idFonte);
    const pid = hwnd && pidDeJanela(hwnd);
    if (!somDoPrograma || !pid) return false;
    try {
      await capturaSom.ligar(pid);
      return true;
    } catch {
      return false;
    }
  });
  ipcMain.on('desligar-som-programa', () => capturaSom.desligar());
  ipcMain.handle('chave-perfil', () => identidade.chave());
  ipcMain.handle('validar-chave', (e, texto) => validarChave(texto));
  ipcMain.handle('trocar-chave', (e, texto) => identidade.trocar(texto));
  ipcMain.handle('versao-pronta', () => atualizador.versaoPronta());
  ipcMain.on('instalar-atualizacao', () => atualizador.instalar());
  session.defaultSession.setDisplayMediaRequestHandler(handlerTela.aoPedirTela);
  janelaPrincipal = criarJanela();
  atualizador.iniciar();
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => capturaSom.desligar());
