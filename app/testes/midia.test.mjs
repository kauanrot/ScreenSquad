import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ligarMicrofone, ligarCamera, capturarTela, somProprioExcluido, desligar } from '../renderer/js/midia.js';
import { trilhaFalsa } from './falsos.mjs';

let pedidos;

function instalarNavegadorFalso() {
  pedidos = { userMedia: [], displayMedia: [] };
  const dispositivos = {
    async getUserMedia(c) {
      pedidos.userMedia.push(c);
      const trilhas = [];
      if (c.audio) trilhas.push(trilhaFalsa('audio'));
      if (c.video) trilhas.push(trilhaFalsa('video'));
      return {
        getAudioTracks: () => trilhas.filter((t) => t.kind === 'audio'),
        getVideoTracks: () => trilhas.filter((t) => t.kind === 'video'),
      };
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    value: { mediaDevices: dispositivos },
    configurable: true,
  });
}

beforeEach(instalarNavegadorFalso);

test('ligarMicrofone pede audio com echoCancellation, noiseSuppression e autoGainControl', async () => {
  await ligarMicrofone();
  assert.deepEqual(pedidos.userMedia[0], {
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: false,
  });
});

test('ligarMicrofone devolve a trilha de audio', async () => {
  const t = await ligarMicrofone();
  assert.equal(t.kind, 'audio');
});

test('ligarCamera pede video 1280x720 a 30 fps e devolve a trilha', async () => {
  const t = await ligarCamera();
  assert.deepEqual(pedidos.userMedia[0], {
    audio: false,
    video: { width: 1280, height: 720, frameRate: 30 },
  });
  assert.equal(t.kind, 'video');
});

function instalarTelaFalsa() {
  const chamadas = [];
  globalThis.window = {
    screensquad: {
      async escolherFonte(id, comSom) {
        chamadas.push(['escolherFonte', id, comSom]);
      },
    },
  };
  navigator.mediaDevices.getDisplayMedia = async (c) => {
    chamadas.push(['getDisplayMedia']);
    pedidos.displayMedia.push(c);
    const video = trilhaFalsa('video');
    const audio = trilhaFalsa('audio');
    return {
      getVideoTracks: () => [video],
      getAudioTracks: () => (c.audio ? [audio] : []),
    };
  };
  return chamadas;
}

test('capturarTela chama escolherFonte antes de getDisplayMedia', async () => {
  const chamadas = instalarTelaFalsa();
  await capturarTela('screen:0:0', true);
  assert.deepEqual(chamadas, [['escolherFonte', 'screen:0:0', true], ['getDisplayMedia']]);
});

test('capturarTela sem qualidade pede o padrao 1080p 30', async () => {
  instalarTelaFalsa();
  await capturarTela('screen:0:0', false);
  assert.deepEqual(pedidos.displayMedia[0].video, {
    width: { max: 1920 },
    height: { max: 1080 },
    frameRate: { ideal: 30, max: 30 },
  });
});

test('capturarTela pede o tamanho e o fps da qualidade escolhida', async () => {
  instalarTelaFalsa();
  await capturarTela('screen:0:0', false, '720p60');
  assert.deepEqual(pedidos.displayMedia[0].video, {
    width: { max: 1280 },
    height: { max: 720 },
    frameRate: { ideal: 60, max: 60 },
  });
});

test('capturarTela com som pede restrictOwnAudio e devolve a trilha de audio', async () => {
  instalarTelaFalsa();
  const r = await capturarTela('screen:0:0', true);
  assert.deepEqual(pedidos.displayMedia[0].audio, { restrictOwnAudio: true });
  assert.equal(r.audio.kind, 'audio');
});

test('capturarTela sem som pede audio false e devolve audio null', async () => {
  instalarTelaFalsa();
  const r = await capturarTela('screen:0:0', false);
  assert.equal(pedidos.displayMedia[0].audio, false);
  assert.equal(r.audio, null);
});

test('capturarTela poe contentHint motion no video', async () => {
  instalarTelaFalsa();
  const r = await capturarTela('screen:0:0', false);
  assert.equal(r.video.contentHint, 'motion');
});

test('somProprioExcluido le restrictOwnAudio das configuracoes', () => {
  const t = trilhaFalsa('audio');
  t.configuracoes = { restrictOwnAudio: true };
  assert.equal(somProprioExcluido(t), true);
  t.configuracoes = {};
  assert.equal(somProprioExcluido(t), false);
  assert.equal(somProprioExcluido(null), false);
});

test('desligar para a trilha', () => {
  const t = trilhaFalsa('audio');
  desligar(t);
  assert.equal(t.parada, true);
});

test('desligar(null) nao lanca', () => {
  assert.doesNotThrow(() => desligar(null));
});
