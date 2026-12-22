// Som so do programa compartilhado (processo principal, CommonJS).
// Ao compartilhar uma janela com som, o app pega so o som do programa dono
// dela (e dos filhos), e nao o do PC inteiro: sem a voz do Discord, sem
// notificacoes. Quem captura e o nativo/som-programa.exe (captura de som por
// processo do Windows, a partir do Windows 10 2004), que manda o
// som cru pelo stdout: float 32, 48000 Hz, estereo.

// a Microsoft documenta 20348, mas funciona desde o 19041 (Windows 10 2004): e o limite que o OBS usa
const BUILD_MINIMO = 19041;
const BYTES_POR_QUADRO = 8; // 2 canais x 4 bytes

// versao: os.release(), ex.: "10.0.26300"; existe: o capturador esta no lugar
function suportaSomDoPrograma({ plataforma, versao, existe }) {
  if (plataforma !== 'win32') return false;
  const build = Number(String(versao).split('.')[2]);
  return Number.isInteger(build) && build >= BUILD_MINIMO && !!existe();
}

// "window:<hwnd>:0" do desktopCapturer -> numero da janela; tela inteira -> null
function hwndDaFonte(idFonte) {
  const partes = String(idFonte).split(':');
  if (partes[0] !== 'window') return null;
  const hwnd = Number(partes[1]);
  return Number.isInteger(hwnd) && hwnd > 0 ? hwnd : null;
}

// Dono da janela (pid) pelo Windows
function criarPidDeJanelaWindows({ plataforma = process.platform, carregar = () => require('koffi') } = {}) {
  let funcao;
  function obter() {
    if (funcao !== undefined) return funcao;
    funcao = null;
    if (plataforma !== 'win32') return funcao;
    try {
      funcao = carregar()
        .load('user32.dll')
        .func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t hWnd, _Out_ uint32_t *lpdwProcessId)');
    } catch {
      funcao = null;
    }
    return funcao;
  }

  return function pidDeJanela(hwnd) {
    const f = obter();
    if (!f) return null;
    const saida = [0];
    f(hwnd, saida);
    return saida[0] || null;
  };
}

// O som chega em pedacos de qualquer tamanho: entrega so quadros inteiros
function criarCortador() {
  let resto = Buffer.alloc(0);
  return function cortar(pedaco) {
    const junto = resto.length ? Buffer.concat([resto, pedaco]) : pedaco;
    const usa = junto.length - (junto.length % BYTES_POR_QUADRO);
    resto = Buffer.from(junto.subarray(usa));
    return junto.subarray(0, usa);
  };
}

// iniciar(pid): abre o capturador (spawn); aoDados(buffer); aoFim(codigo) se ele parar sozinho
function criarCapturaSom({ iniciar, aoDados, aoFim }) {
  let atual = null;

  function desligar() {
    if (!atual) return;
    const p = atual;
    atual = null;
    p.stdin.end(); // o capturador para quando a entrada fecha
  }

  function ligar(pid) {
    desligar();
    const p = iniciar(pid);
    atual = p;
    const cortar = criarCortador();
    return new Promise((resolver, rejeitar) => {
      let pronto = false;
      p.stderr.on('data', (d) => {
        if (!pronto && String(d).includes('ok')) {
          pronto = true;
          resolver();
        }
      });
      p.stdout.on('data', (d) => {
        if (atual !== p) return;
        const quadros = cortar(d);
        if (quadros.length) aoDados(quadros);
      });
      p.on('error', (erro) => {
        if (atual === p) atual = null;
        if (!pronto) rejeitar(erro);
      });
      p.on('exit', (codigo) => {
        const eraAtual = atual === p;
        if (eraAtual) atual = null;
        if (!pronto) return rejeitar(new Error(`capturador saiu com ${codigo}`));
        if (eraAtual) aoFim(codigo);
      });
    });
  }

  return { ligar, desligar };
}

module.exports = {
  BUILD_MINIMO,
  BYTES_POR_QUADRO,
  suportaSomDoPrograma,
  hwndDaFonte,
  criarPidDeJanelaWindows,
  criarCortador,
  criarCapturaSom,
};
