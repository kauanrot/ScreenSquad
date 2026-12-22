// Som so do programa compartilhado, do lado da interface.
// O processo principal captura o som do programa dono da janela e manda em
// pedacos (float 32, 48000 Hz, estereo); aqui ele toca num AudioWorklet que
// sai numa trilha de audio, enviada no canal "somTela" como o som do PC.

// 'programa': so o som da janela escolhida; 'pc': som do PC inteiro; 'nenhum'
// Janela nunca cai no som do PC: se nao der para separar, vai sem som e com aviso.
export function modoDoSom({ id, comSom }) {
  if (!comSom) return 'nenhum';
  return String(id).startsWith('window:') ? 'programa' : 'pc';
}

// Uint8Array vindo do processo principal -> Float32Array (copia se desalinhado)
export function emQuadros(bytes) {
  const alinhado = bytes.byteOffset % 4 === 0 ? bytes : bytes.slice();
  return new Float32Array(alinhado.buffer, alinhado.byteOffset, alinhado.byteLength >> 2);
}

// Toca o que chega e entrega a trilha (AudioContext de 48000 Hz + AudioWorklet)
export async function criarTocadorSom({ criarContexto = () => new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }) } = {}) {
  const contexto = criarContexto();
  await contexto.audioWorklet.addModule(new URL('./fila-som-worklet.js', import.meta.url));
  const no = new AudioWorkletNode(contexto, 'fila-som', { numberOfInputs: 0, outputChannelCount: [2] });
  const destino = contexto.createMediaStreamDestination();
  no.connect(destino);
  contexto.resume?.();
  const trilha = destino.stream.getAudioTracks()[0];
  return {
    trilha,
    receber: (quadros) => no.port.postMessage(quadros, [quadros.buffer]),
    parar: () => {
      trilha.stop();
      no.disconnect();
      contexto.close();
    },
  };
}

// ponte: window.screensquad; liga uma captura por vez
export function criarSomDoPrograma({ ponte, criarTocador = criarTocadorSom }) {
  let tocador = null;
  ponte.aoSomPrograma((bytes) => tocador?.receber(emQuadros(bytes)));
  ponte.aoFimSomPrograma(() => pararTocador());

  function pararTocador() {
    tocador?.parar();
    tocador = null;
  }

  async function ligar(idFonte) {
    desligar();
    if (!(await ponte.ligarSomPrograma(idFonte))) return null;
    try {
      tocador = await criarTocador();
    } catch {
      ponte.desligarSomPrograma(); // sem onde tocar: nao deixa o capturador ligado
      return null;
    }
    return tocador.trilha;
  }

  function desligar() {
    if (!tocador) return;
    pararTocador();
    ponte.desligarSomPrograma();
  }

  return { ligar, desligar };
}
