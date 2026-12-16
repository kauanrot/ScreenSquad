// Pega microfone, camera e tela do PC.

export async function ligarMicrofone() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: false,
  });
  return stream.getAudioTracks()[0];
}

export async function ligarCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { width: 1280, height: 720, frameRate: 30 },
  });
  return stream.getVideoTracks()[0];
}

// Captura a tela/janela escolhida no seletor. O processo principal entrega
// a fonte (setDisplayMediaRequestHandler); restrictOwnAudio pede ao Chromium
// para tirar do som do PC o que o proprio app toca (a voz dos amigos).
export async function capturarTela(id, comSom) {
  await window.screensquad.escolherFonte(id, comSom);
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { width: { max: 1920 }, height: { max: 1080 }, frameRate: { max: 30 } },
    audio: comSom ? { restrictOwnAudio: true } : false,
  });
  const video = stream.getVideoTracks()[0];
  video.contentHint = 'motion';
  return { video, audio: stream.getAudioTracks()[0] ?? null };
}

export function somProprioExcluido(audio) {
  return audio?.getSettings().restrictOwnAudio === true;
}

export function desligar(track) {
  track?.stop();
}
