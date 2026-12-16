import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUALIDADES,
  QUALIDADE_PADRAO,
  obterQualidade,
  restricoesCaptura,
  aplicarParametros,
  textoUpload,
} from '../renderer/js/qualidade.js';

test('quatro opcoes na ordem, com os valores do design', () => {
  assert.deepEqual(Object.keys(QUALIDADES), ['720p30', '720p60', '1080p30', '1080p60']);
  assert.deepEqual(QUALIDADES['720p30'], { id: '720p30', rotulo: '720p 30', largura: 1280, altura: 720, fps: 30, bitrate: 2500000, upload: '2,5' });
  assert.deepEqual(QUALIDADES['720p60'], { id: '720p60', rotulo: '720p 60', largura: 1280, altura: 720, fps: 60, bitrate: 4000000, upload: '4' });
  assert.deepEqual(QUALIDADES['1080p30'], { id: '1080p30', rotulo: '1080p 30', largura: 1920, altura: 1080, fps: 30, bitrate: 5000000, upload: '5' });
  assert.deepEqual(QUALIDADES['1080p60'], { id: '1080p60', rotulo: '1080p 60', largura: 1920, altura: 1080, fps: 60, bitrate: 8000000, upload: '8' });
});

test('padrao e 1080p 30', () => {
  assert.equal(QUALIDADE_PADRAO, '1080p30');
});

test('obterQualidade devolve a opcao pelo id', () => {
  assert.equal(obterQualidade('720p60'), QUALIDADES['720p60']);
});

test('obterQualidade com id desconhecido ou vazio cai no padrao', () => {
  assert.equal(obterQualidade('xyz'), QUALIDADES['1080p30']);
  assert.equal(obterQualidade(null), QUALIDADES['1080p30']);
  assert.equal(obterQualidade(undefined), QUALIDADES['1080p30']);
  assert.equal(obterQualidade('toString'), QUALIDADES['1080p30']);
});

test('restricoesCaptura pede o tamanho e o fps da opcao', () => {
  assert.deepEqual(restricoesCaptura(QUALIDADES['1080p60']), {
    width: { max: 1920 },
    height: { max: 1080 },
    frameRate: { ideal: 60, max: 60 },
  });
});

test('aplicarParametros cria o encoding quando nao existe', () => {
  const p = aplicarParametros({ encodings: [] }, QUALIDADES['720p60']);
  assert.deepEqual(p.encodings[0], { maxBitrate: 4000000, maxFramerate: 60 });
  assert.equal(p.degradationPreference, 'maintain-framerate');
});

test('aplicarParametros cria a lista de encodings quando falta', () => {
  const p = aplicarParametros({}, QUALIDADES['720p30']);
  assert.equal(p.encodings[0].maxBitrate, 2500000);
});

test('aplicarParametros em 30 fps usa balanced', () => {
  const p = aplicarParametros({ encodings: [{}] }, QUALIDADES['1080p30']);
  assert.equal(p.degradationPreference, 'balanced');
  assert.equal(p.encodings[0].maxFramerate, 30);
});

test('aplicarParametros mantem os outros campos do encoding', () => {
  const p = aplicarParametros({ transactionId: 't1', encodings: [{ active: true, rid: 'a' }] }, QUALIDADES['1080p60']);
  assert.equal(p.transactionId, 't1');
  assert.equal(p.encodings[0].active, true);
  assert.equal(p.encodings[0].rid, 'a');
  assert.equal(p.encodings[0].maxBitrate, 8000000);
});

test('textoUpload mostra o upload por amigo', () => {
  assert.equal(textoUpload(QUALIDADES['720p30']), 'Usa cerca de 2,5 Mbps de upload para cada amigo assistindo.');
  assert.equal(textoUpload(QUALIDADES['1080p60']), 'Usa cerca de 8 Mbps de upload para cada amigo assistindo.');
});
