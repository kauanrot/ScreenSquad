// Destaque de quem esta falando: a borda do quadro acende.
// O nivel dos amigos vem do proprio WebRTC (Mesh.niveisDeVoz); o meu, de um
// medidor leve no microfone. O detector so decide quando acender e apagar.

export const LIMIAR_FALA = 0.03; // nivel de 0 a 1 (amplitude); abaixo disso e silencio ou ruido
export const SEGURA_MS = 400; // pausa entre palavras nao apaga o destaque

// aoMudar(id, falando): chamado so quando alguem comeca ou para de falar
export function criarDetectorFala({ aoMudar, limiar = LIMIAR_FALA, seguraMs = SEGURA_MS, agora = () => performance.now() }) {
  const estados = new Map(); // id -> { falando, ultimoSom }

  // niveis: Map id -> nivel de agora; quem nao esta no Map saiu ou desligou o microfone
  function atualizar(niveis) {
    const t = agora();
    for (const [id, nivel] of niveis) {
      const e = estados.get(id) ?? { falando: false, ultimoSom: -Infinity };
      estados.set(id, e);
      if (typeof nivel === 'number' && nivel >= limiar) {
        e.ultimoSom = t;
        if (!e.falando) {
          e.falando = true;
          aoMudar(id, true);
        }
      } else if (e.falando && t - e.ultimoSom >= seguraMs) {
        e.falando = false;
        aoMudar(id, false);
      }
    }
    for (const [id, e] of estados) {
      if (niveis.has(id)) continue;
      if (e.falando) aoMudar(id, false);
      estados.delete(id);
    }
  }

  return { atualizar };
}

// Nivel do meu microfone (RMS das amostras) sem tocar nada.
export function criarMedidorNivel(
  track,
  { criarContexto = () => new AudioContext(), criarStream = (trilhas) => new MediaStream(trilhas) } = {},
) {
  const ctx = criarContexto();
  const analisador = ctx.createAnalyser();
  analisador.fftSize = 512;
  ctx.createMediaStreamSource(criarStream([track])).connect(analisador);
  const amostras = new Float32Array(analisador.fftSize);

  return {
    ler() {
      analisador.getFloatTimeDomainData(amostras);
      let soma = 0;
      for (const a of amostras) soma += a * a;
      return Math.sqrt(soma / amostras.length);
    },
    parar() {
      ctx.close();
    },
  };
}
