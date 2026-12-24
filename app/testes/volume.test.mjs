import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOM_DO_VOLUME, lerVolumes, volumeDe, mudarVolume, textoVolume } from '../renderer/js/volume.js';

test('voz e o som do microfone; tela e o som da tela', () => {
  assert.deepEqual(SOM_DO_VOLUME, { voz: 'microfone', tela: 'somTela' });
});

test('lerVolumes: nada salvo vem vazio', () => {
  assert.deepEqual(lerVolumes(null), {});
});

test('lerVolumes: le o que foi salvo', () => {
  assert.deepEqual(lerVolumes(JSON.stringify({ Caio: { voz: 0.5, tela: 0 } })), { Caio: { voz: 0.5, tela: 0 } });
});

test('lerVolumes: texto quebrado vira vazio', () => {
  assert.deepEqual(lerVolumes('{quebrado'), {});
  assert.deepEqual(lerVolumes('[1,2]'), {});
});

test('lerVolumes: valor estranho volta a 100%', () => {
  assert.deepEqual(lerVolumes(JSON.stringify({ Caio: { voz: 'alto', tela: 7 }, Bia: 3 })), {
    Caio: { voz: 1, tela: 1 },
  });
});

test('volumeDe: quem nunca foi ajustado ouve em 100%', () => {
  assert.deepEqual(volumeDe({}, 'Caio'), { voz: 1, tela: 1 });
});

test('volumeDe: devolve o ajustado', () => {
  assert.deepEqual(volumeDe({ Caio: { voz: 0.3, tela: 0.8 } }, 'Caio'), { voz: 0.3, tela: 0.8 });
});

test('mudarVolume guarda pelo apelido sem mexer no original', () => {
  const antes = { Bia: { voz: 0.2, tela: 1 } };
  const depois = mudarVolume(antes, 'Caio', 'tela', 0.4);
  assert.deepEqual(depois, { Bia: { voz: 0.2, tela: 1 }, Caio: { voz: 1, tela: 0.4 } });
  assert.deepEqual(antes, { Bia: { voz: 0.2, tela: 1 } });
});

test('mudarVolume prende entre 0 e 100%', () => {
  assert.equal(mudarVolume({}, 'Caio', 'voz', 1.7).Caio.voz, 1);
  assert.equal(mudarVolume({}, 'Caio', 'voz', -0.2).Caio.voz, 0);
  assert.equal(mudarVolume({}, 'Caio', 'voz', 'x').Caio.voz, 1);
});

test('mudarVolume ignora tipo de som desconhecido', () => {
  assert.deepEqual(mudarVolume({}, 'Caio', 'eco', 0.5), {});
});

test('textoVolume em porcentagem', () => {
  assert.equal(textoVolume(0.8), '80%');
  assert.equal(textoVolume(0), 'Mudo');
  assert.equal(textoVolume(0.333), '33%');
});

test('volume vale pelo perfil; o salvo pelo apelido (0.4) e o valor inicial', () => {
  const salvos = { Caio: { voz: 0.3, tela: 1 } };
  assert.deepEqual(volumeDe(salvos, 'Caio', 'p1'), { voz: 0.3, tela: 1 });
  const depois = mudarVolume(salvos, 'Caio', 'tela', 0.5, 'p1');
  assert.deepEqual(depois, { ...salvos, p1: { voz: 0.3, tela: 0.5 } });
  // mudou de nome: o volume continua o dele; outro Caio nao pega o volume do p1
  assert.deepEqual(volumeDe(depois, 'Caio Novo', 'p1'), { voz: 0.3, tela: 0.5 });
  assert.deepEqual(volumeDe(depois, 'Caio', 'p2'), { voz: 0.3, tela: 1 });
});
