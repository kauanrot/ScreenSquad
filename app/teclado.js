// Atalhos de teclado que funcionam com o jogo na frente.
// Le o estado das teclas pelo Windows (GetAsyncKeyState) em vez de usar o
// globalShortcut do Electron: assim o jogo continua recebendo a tecla e o
// app sabe quando ela e solta (necessario para "apertar para falar").
// So le o teclado enquanto houver atalho definido (o app manda null fora da sala).

const VK = { shift: 0x10, ctrl: 0x11, alt: 0x12 };
const INTERVALO_MS = 30;

const valido = (a) => !!a && Number.isInteger(a.tecla) && a.tecla > 0 && a.tecla < 255;

// apertada(vk): true se a tecla esta apertada agora
// aoMudar(nome, apertado): chamado so quando um atalho muda de estado
function criarLeitorTeclado({ apertada, aoMudar, temporizador = globalThis }) {
  let atalhos = [];
  let antes = new Map();
  let intervalo = null;

  const combinacao = (a) =>
    apertada(a.tecla) && (!a.ctrl || apertada(VK.ctrl)) && (!a.shift || apertada(VK.shift)) && (!a.alt || apertada(VK.alt));

  function ler() {
    for (const [nome, a] of atalhos) {
      const agora = combinacao(a);
      if (agora !== antes.get(nome)) {
        antes.set(nome, agora);
        aoMudar(nome, agora);
      }
    }
  }

  function definir(novos) {
    atalhos = Object.entries(novos ?? {}).filter(([, a]) => valido(a));
    antes = new Map(atalhos.map(([nome]) => [nome, false]));
    if (atalhos.length && !intervalo) {
      intervalo = temporizador.setInterval(ler, INTERVALO_MS);
      intervalo?.unref?.();
    } else if (!atalhos.length && intervalo) {
      temporizador.clearInterval(intervalo);
      intervalo = null;
    }
  }

  return { definir, ler };
}

// Ponte com o Windows pela koffi. Fora do Windows, ou sem a koffi, nenhuma
// tecla aparece apertada: o app segue funcionando, so sem os atalhos.
function criarTeclaWindows({ plataforma = process.platform, carregar = () => require('koffi') } = {}) {
  let estado;
  function obter() {
    if (estado !== undefined) return estado;
    estado = null;
    if (plataforma !== 'win32') return estado;
    try {
      estado = carregar().load('user32.dll').func('int16_t GetAsyncKeyState(int32_t vk)');
    } catch {
      estado = null;
    }
    return estado;
  }

  return function apertada(vk) {
    const ler = obter();
    return !!ler && (ler(vk) & 0x8000) !== 0;
  };
}

module.exports = { VK, criarLeitorTeclado, criarTeclaWindows };
