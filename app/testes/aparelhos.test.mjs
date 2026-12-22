import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarAparelhos } from '../renderer/js/aparelhos.js';
import { trilhaFalsa, esperar } from './falsos.mjs';

function novo() {
  const m = { locais: { microfone: null, camera: null }, visita: 0, mudou: [], avisos: [] };
  m.alternar = criarAparelhos({
    locais: m.locais,
    visita: () => m.visita,
    aoMudar: async (slot) => m.mudou.push([slot, !!m.locais[slot]]),
    avisar: (motivo) => m.avisos.push(motivo),
  }).alternar;
  return m;
}

// aparelho que so abre quando o teste manda
function aparelhoLento() {
  const trilhas = [];
  const pendentes = [];
  const abrir = () => new Promise((ok) => pendentes.push(() => (trilhas.push(trilhaFalsa()), ok(trilhas.at(-1)))));
  return { abrir, trilhas, pendentes, liberar: () => pendentes.splice(0).forEach((f) => f()) };
}

test('alternar liga e depois desliga, avisando as duas vezes', async () => {
  const m = novo();
  const t = trilhaFalsa();
  await m.alternar('microfone', async () => t, 'sem_microfone');
  assert.equal(m.locais.microfone, t);
  await m.alternar('microfone', async () => t, 'sem_microfone');
  assert.equal(m.locais.microfone, null);
  assert.equal(t.parada, true);
  assert.deepEqual(m.mudou, [['microfone', true], ['microfone', false]]);
});

test('sair da sala enquanto o aparelho abre desliga ele', async () => {
  const m = novo();
  const a = aparelhoLento();
  const p = m.alternar('microfone', a.abrir, 'sem_microfone');
  m.visita++;
  a.liberar();
  await p;
  assert.equal(a.trilhas[0].parada, true);
  assert.equal(m.locais.microfone, null);
  assert.deepEqual(m.mudou, []);
});

test('clique repetido enquanto abre nao abre outro', async () => {
  const m = novo();
  const a = aparelhoLento();
  const p = Promise.all([m.alternar('camera', a.abrir, 'x'), m.alternar('camera', a.abrir, 'x')]);
  assert.equal(a.pendentes.length, 1);
  a.liberar();
  await p;
  assert.equal(m.locais.camera, a.trilhas[0]);
});

test('na sala nova da para ligar mesmo com o da sala antiga ainda abrindo', async () => {
  const m = novo();
  const a = aparelhoLento();
  const antigo = m.alternar('camera', a.abrir, 'x');
  m.visita++;
  const atual = m.alternar('camera', a.abrir, 'x');
  a.liberar();
  await Promise.all([antigo, atual]);
  assert.deepEqual(a.trilhas.map((t) => t.parada), [true, false]);
  assert.equal(m.locais.camera, a.trilhas[1]);
});

test('erro ao abrir avisa e deixa tentar de novo', async () => {
  const m = novo();
  await m.alternar('camera', async () => { throw new Error('ocupada'); }, 'sem_camera');
  assert.deepEqual(m.avisos, ['sem_camera']);
  await m.alternar('camera', async () => trilhaFalsa(), 'sem_camera');
  assert.ok(m.locais.camera);
});

test('aparelho desconectado do PC avisa e desliga o botao', async () => {
  const m = novo();
  const t = trilhaFalsa();
  await m.alternar('microfone', async () => t, 'x');
  t.dispatchEvent(new Event('ended'));
  await esperar();
  assert.equal(m.locais.microfone, null);
  assert.deepEqual(m.avisos, ['microfone_desconectado']);
  assert.deepEqual(m.mudou.at(-1), ['microfone', false]);
});
