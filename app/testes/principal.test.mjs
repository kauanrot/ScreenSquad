// Confere as pecas ligadas no principal.js: microfone e volta para a sala.
import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// depois do register: as classes falsas precisam do EventTarget do happy-dom
const { WebSocketFalso, trilhaFalsa } = await import('./falsos.mjs');

const html = readFileSync(new URL('../renderer/index.html', import.meta.url), 'utf8');
document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/, '');

const no = () => ({ connect() {}, getFloatTimeDomainData() {} });
globalThis.AudioContext = class {
  createAnalyser = no;
  createMediaStreamSource = no;
  close() {}
};
globalThis.WebSocket = WebSocketFalso;
const trilhas = [];
let abrirMicrofone = async () => {};
Object.defineProperty(navigator, 'mediaDevices', {
  configurable: true,
  value: {
    async getUserMedia() {
      await abrirMicrofone();
      trilhas.push(trilhaFalsa());
      return { getAudioTracks: () => [trilhas.at(-1)] };
    },
  },
});
let atalho;
const nada = () => {};
window.screensquad = {
  servidor: 'ws://teste', soTurn: false, somDoPrograma: false,
  aoSomPrograma: nada, aoFimSomPrograma: nada, desligarSomPrograma: nada, compartilhandoTela: nada,
  definirAtalhos: nada, aoAtualizacaoPronta: nada, versaoPronta: async () => null,
  aoAtalho: (f) => (atalho = f),
};
localStorage.setItem('apelido', 'Ana');
await import('../renderer/js/principal.js');

const $ = (id) => document.getElementById(id);
const ws = () => WebSocketFalso.ultimo();
const passar = () => new Promise((r) => setTimeout(r, 5));
const micLigado = () => $('botao-microfone').getAttribute('aria-pressed') === 'true';

async function entrou(id) {
  ws().receber({ tipo: 'entrou', codigo: 'K7P-2QX', id, chave: `chave-${id}`, participantes: [], iceServers: [] });
  await passar();
}
async function entrarNaSala(id) {
  $('botao-criar').click();
  ws().abrir();
  await passar();
  await entrou(id);
}
async function cairEReabrir() {
  ws().cair();
  ws().abrir();
  await passar();
  return JSON.parse(ws().enviados[0]);
}

after(() => $('botao-sair').click()); // para os relogios

test('sair antes de o microfone abrir nao deixa ele ligado nem na sala seguinte', async () => {
  let abriu;
  abrirMicrofone = () => new Promise((r) => (abriu = r));
  await entrarNaSala('a');
  $('botao-microfone').click();
  $('botao-sair').click();
  abriu();
  await passar();
  abrirMicrofone = async () => {};
  assert.equal(trilhas.at(-1).parada, true);
  await entrarNaSala('b');
  assert.equal(micLigado(), false);
  $('botao-sair').click();
});

test('soltar o "falar" enquanto volta para a sala fecha o microfone', async () => {
  await entrarNaSala('c');
  atalho('falar', true);
  await passar();
  assert.equal(micLigado(), true);
  ws().cair();
  atalho('falar', false); // ainda sem conexao nenhuma
  await passar();
  ws().abrir();
  await passar();
  await entrou('c2');
  assert.equal(trilhas.at(-1).enabled, false);
  assert.equal(micLigado(), false);
  $('botao-sair').click();
});

test('cair de novo antes do "entrou" ainda diz quem era', async () => {
  await entrarNaSala('d');
  const primeiro = await cairEReabrir();
  const segundo = await cairEReabrir();
  assert.deepEqual(primeiro.voltando, { id: 'd', chave: 'chave-d' });
  assert.deepEqual(segundo, primeiro);
});
