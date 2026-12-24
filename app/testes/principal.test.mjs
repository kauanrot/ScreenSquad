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
  servidor: 'ws://teste', soTurn: false,
  aoSomPrograma: nada, aoFimSomPrograma: nada, desligarSomPrograma: nada, compartilhandoTela: nada,
  definirAtalhos: nada, aoAtualizacaoPronta: nada, versaoPronta: async () => null,
  aoAtalho: (f) => (atalho = f),
  chavePerfil: async () => 'CHAVE',
};
const membro = (perfil, nome, dentro = true) => ({ perfil, nome, foto: 0, dentro });
const S = { id: 'S1', nome: 'Bairro', cor: '#5C6F85', dono: 'ana', codigo: 'AAAAA-BBBBB', membros: [membro('ana', 'Ana'), membro('bia', 'Bia', false)] };
localStorage.setItem('servidor', JSON.stringify({ servidor: S, eu: 'ana' }));
localStorage.setItem('apelido', 'Ana');
localStorage.setItem('perfilConfirmado', '1');
await import('../renderer/js/principal.js');

const $ = (id) => document.getElementById(id);
const ws = () => WebSocketFalso.ultimo();
const passar = () => new Promise((r) => setTimeout(r, 5));
const micLigado = () => $('botao-microfone').getAttribute('aria-pressed') === 'true';

async function entrou(id) {
  ws().receber({ tipo: 'entrou', codigo: 'S:S1', id, chave: `chave-${id}`, perfil: 'ana', participantes: [], iceServers: [], servidor: S });
  await passar();
}
async function entrarNaSala(id) {
  await passar();
  $('botao-entrar-servidor').click();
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

after(() => {
  $('botao-sair').click();
  setTimeout(() => process.exit(), 50); // a tela inicial continua tentando conectar
});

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
  assert.equal(primeiro.servidor, 'S1');
  assert.deepEqual(primeiro.voltando, { id: 'd', chave: 'chave-d' });
  assert.deepEqual(segundo, primeiro);
});

// --- visual da sala ---

const quadroDe = (id) => document.querySelector(`#grade [data-id="${id}"]`);

test('sala nova: legenda, servidor e tela cheia sem ninguem para mostrar', async () => {
  $('botao-sair').click();
  await entrarNaSala('e');
  assert.equal($('legenda').textContent, 'Só você aqui');
  assert.equal($('nome-sala').textContent, 'Bairro');
  assert.equal($('botao-tela-cheia').disabled, true);
  ws().receber({ tipo: 'chegou', id: 'f', apelido: 'Bia' });
  assert.equal($('legenda').textContent, '2 pessoas aqui');
});

test('ampliar troca a legenda; voltar para a grade mostra a contagem', () => {
  quadroDe('f').click();
  assert.equal($('legenda').textContent, 'Bia');
  assert.equal($('tela-sala').classList.contains('com-grande'), true);
  assert.equal($('botao-tela-cheia').disabled, false);
  quadroDe('f').click();
  assert.equal($('legenda').textContent, '2 pessoas aqui');
  assert.equal($('tela-sala').classList.contains('com-grande'), false);
});

test('volume abre pelo botao, fecha com Esc e com clique fora', () => {
  const painel = $('painel-volume');
  $('botao-volume').click();
  assert.equal(painel.hidden, false);
  assert.equal($('botao-volume').getAttribute('aria-expanded'), 'true');
  painel.click();
  assert.equal(painel.hidden, false);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(painel.hidden, true);
  $('botao-volume').click();
  $('grade').click();
  assert.equal(painel.hidden, true);
  assert.equal($('botao-volume').getAttribute('aria-expanded'), 'false');
});

test('quem sai some do volume e da legenda', () => {
  assert.ok(document.querySelector('#painel-volume [data-pessoa="f"]'));
  ws().receber({ tipo: 'saiu', id: 'f' });
  assert.equal(document.querySelector('#painel-volume [data-pessoa="f"]'), null);
  assert.equal($('legenda').textContent, 'Só você aqui');
});
