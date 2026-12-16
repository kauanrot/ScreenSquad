// Prioridade do app na placa de video enquanto compartilha a tela.
// Com um jogo enchendo a placa, o Windows deixa a captura da tela por ultimo
// e ela cai para menos de 10 fps. Subir a classe de agendamento da GPU dos
// processos do app (como o OBS faz) devolve a fluidez. Ao parar de
// compartilhar, tudo volta ao normal para nao roubar nada do jogo.

// D3DKMT_SCHEDULINGPRIORITY_CLASS do Windows
const CLASSES = { normal: 2, alta: 4, maxima: 5 };
const CONFERIR_MS = 5000;

// listarPids(): pids dos processos do app (o Chromium abre novos com o tempo)
// definir(pid, classe): true se o Windows aceitou
function criarPrioridadeGpu({ listarPids, definir, temporizador = globalThis }) {
  let ligado = false;
  let intervalo = null;
  const tentados = new Set();
  const ajustados = new Set();

  function subir(pid) {
    tentados.add(pid);
    try {
      if (definir(pid, CLASSES.maxima) || definir(pid, CLASSES.alta)) ajustados.add(pid);
    } catch {
      // o processo pode ter fechado no meio; segue com os outros
    }
  }

  function conferir() {
    if (!ligado) return;
    for (const pid of listarPids()) if (!tentados.has(pid)) subir(pid);
  }

  function ligar() {
    if (!ligado) {
      ligado = true;
      intervalo = temporizador.setInterval(conferir, CONFERIR_MS);
      intervalo?.unref?.();
    }
    conferir();
  }

  function desligar() {
    if (!ligado) return;
    ligado = false;
    temporizador.clearInterval(intervalo);
    intervalo = null;
    for (const pid of ajustados) {
      try {
        definir(pid, CLASSES.normal);
      } catch {
        // processo ja fechou: nada a voltar
      }
    }
    tentados.clear();
    ajustados.clear();
  }

  return { ligar, desligar, conferir };
}

// Ponte com o Windows pela koffi (gdi32/kernel32). Fora do Windows, ou sem a
// koffi, so devolve false: o app segue funcionando, so sem a prioridade.
const PROCESS_SET_INFORMATION = 0x0200;
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

function criarDefinidorWindows({ plataforma = process.platform, carregar = () => require('koffi') } = {}) {
  let api;
  function obterApi() {
    if (api !== undefined) return api;
    api = null;
    if (plataforma !== 'win32') return api;
    try {
      const koffi = carregar();
      const kernel32 = koffi.load('kernel32.dll');
      const gdi32 = koffi.load('gdi32.dll');
      api = {
        abrir: kernel32.func('void *OpenProcess(uint32_t acesso, bool herdar, uint32_t pid)'),
        fechar: kernel32.func('bool CloseHandle(void *h)'),
        classe: gdi32.func('int32_t D3DKMTSetProcessSchedulingPriorityClass(void *h, int32_t classe)'),
      };
    } catch {
      api = null;
    }
    return api;
  }

  return function definir(pid, classe) {
    const w = obterApi();
    if (!w) return false;
    const h = w.abrir(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
    if (!h) return false;
    try {
      return w.classe(h, classe) === 0;
    } finally {
      w.fechar(h);
    }
  };
}

module.exports = { CLASSES, criarPrioridadeGpu, criarDefinidorWindows };
