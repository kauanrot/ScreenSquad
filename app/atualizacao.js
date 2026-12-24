// Atualizacao automatica pelo GitHub Releases (electron-updater).
// So no app instalado: procura uma versao nova ao abrir e a cada 5 minutos,
// baixa em segundo plano e instala ao fechar o app. Quando a versao nova
// fica pronta, avisa a interface, que oferece "Reiniciar e atualizar".
// Sem internet ou sem versao nova, nao faz nada (nem mostra erro).

// mais rapido que isso o GitHub pode bloquear o IP por excesso de pedidos
const INTERVALO_BUSCA = 5 * 60 * 1000;

function criarAtualizador({ updater, empacotado, aoPronta, temporizador = globalThis }) {
  let relogio = null;
  let iniciado = false;
  let pronta = null;

  const buscar = () => {
    updater.checkForUpdates().catch(() => {}); // sem internet: tenta de novo depois
  };

  function iniciar() {
    if (!empacotado || iniciado) return;
    iniciado = true;
    updater.autoDownload = true;
    updater.autoInstallOnAppQuit = true;
    updater.on('error', () => {});
    updater.on('update-downloaded', (info) => {
      if (pronta) return;
      pronta = info.version;
      temporizador.clearInterval(relogio);
      aoPronta(pronta);
    });
    buscar();
    relogio = temporizador.setInterval(buscar, INTERVALO_BUSCA);
  }

  function instalar() {
    if (!pronta) return false;
    updater.quitAndInstall(true, true); // sem perguntar nada e abre de novo
    return true;
  }

  return { iniciar, instalar, versaoPronta: () => pronta };
}

module.exports = { INTERVALO_BUSCA, criarAtualizador };
