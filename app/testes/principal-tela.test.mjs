// Trocar de tela sem parar de compartilhar: a nova entra, a de antes desliga.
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
const telas = [];
const prioridade = [];
let abrirTela = async () => {};
let abrirMicrofone = async () => {};
Object.defineProperty(navigator, 'mediaDevices', {
  configurable: true,
  value: {
    async getUserMedia() {
      await abrirMicrofone();
      trilhas.push(trilhaFalsa());
      return { getAudioTracks: () => [trilhas.at(-1)] };
    },
    async getDisplayMedia({ audio }) {
      await abrirTela();
      const t = { video: trilhaFalsa('video'), audio: audio ? trilhaFalsa() : null };
      telas.push(t);
      return { getVideoTracks: () => [t.video], getAudioTracks: () => (t.audio ? [t.audio] : []) };
    },
  },
});
let atalho;
const nada = () => {};
window.screensquad = {
  servidor: 'ws://teste', soTurn: false,
  aoSomPrograma: nada, aoFimSomPrograma: nada, desligarSomPrograma: nada, compartilhandoTela: (l) => prioridade.push(l), escolherFonte: async () => {}, ligarSomPrograma: async () => false,
  listarFontes: async () => [{ id: 'screen:1', nome: 'Tela 1', tipo: 'tela', miniatura: '' }, { id: 'screen:2', nome: 'Tela 2', tipo: 'tela', miniatura: '' }, { id: 'window:9', nome: 'Jogo', tipo: 'janela', miniatura: '' }],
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

after(() => {
  $('botao-sair').click();
  setTimeout(() => process.exit(), 50); // a tela inicial continua tentando conectar
});

const noAr = () => $('botao-tela').getAttribute('aria-pressed') === 'true';
const direito = (el) => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
const menu = () => [...document.querySelectorAll('.menu:not(.saindo) button')];
const escolher = async (n) => {
  await passar();
  [...document.querySelectorAll('.seletor .fonte')].at(-3 + n).click();
  await passar();
};
const trocarPara = async (n) => {
  direito($('botao-tela'));
  menu().find((b) => b.textContent === 'Trocar de tela').click();
  await escolher(n);
};
const meuQuadro = () => document.querySelector('#grade [data-id="a"]');
const limparMenus = () => document.querySelectorAll('.menu').forEach((m) => m.remove());

test('sem compartilhar, o botao direito nao abre menu', async () => {
  await entrarNaSala('a');
  direito($('botao-tela'));
  direito(meuQuadro());
  assert.equal(menu().length, 0);
});

test('trocar: a nova entra, a de antes desliga e o compartilhamento nao para', async () => {
  $('botao-tela').click();
  await escolher(0);
  assert.equal(noAr(), true);
  prioridade.length = 0;
  await trocarPara(1);
  limparMenus();
  assert.equal(telas.length, 2);
  assert.deepEqual([telas[0].video.parada, telas[0].audio.parada, telas[1].video.parada, noAr()], [true, true, false, true]);
  assert.ok(!prioridade.includes(false)); // nunca passou por "parou"
  telas[0].video.dispatchEvent(new Event('ended')); // aviso atrasado da antiga
  await passar();
  assert.equal(noAr(), true);
});

test('cancelar a troca, ou a nova falhar, deixa a de antes no ar', async () => {
  direito(meuQuadro()); // o meu quadro tambem abre o menu
  menu()[0].click();
  await passar();
  assert.equal([...document.querySelectorAll('.seletor h2')].at(-1).textContent, 'Trocar para qual tela?');
  [...document.querySelectorAll('.seletor .cancelar')].at(-1).click();
  await passar();
  limparMenus();
  assert.deepEqual([telas[1].video.parada, noAr()], [false, true]);
  abrirTela = async () => { throw new Error('recusado'); };
  await trocarPara(0);
  limparMenus();
  abrirTela = async () => {};
  assert.deepEqual([telas.length, telas[1].video.parada, telas[1].audio.parada, noAr()], [2, false, false, true]);
});

test('trocar para janela sem som do programa: vai sem som, com o da tela de antes desligado', async () => {
  await trocarPara(2);
  limparMenus();
  assert.deepEqual([telas[2].audio, telas[1].audio.parada, noAr()], [null, true, true]);
});

test('a tela de antes fecha no meio da troca: a nova fica no ar', async () => {
  let abriu;
  abrirTela = () => new Promise((r) => (abriu = r));
  await trocarPara(0);
  limparMenus();
  telas[2].video.dispatchEvent(new Event('ended'));
  abriu();
  await passar();
  abrirTela = async () => {};
  assert.deepEqual([telas.length, telas[3].video.parada, noAr()], [4, false, true]);
});

test('sair da sala no meio da troca desliga as duas', async () => {
  let abriu;
  abrirTela = () => new Promise((r) => (abriu = r));
  await trocarPara(1);
  limparMenus();
  $('botao-sair').click();
  abriu();
  await passar();
  abrirTela = async () => {};
  assert.deepEqual([telas[3].video.parada, telas[4].video.parada, noAr()], [true, true, false]);
});

test('parar pelo menu; e o menu aberto some se a tela parar sozinha', async () => {
  await entrarNaSala('a');
  $('botao-tela').click();
  await escolher(0);
  direito($('botao-tela'));
  assert.equal(menu().length, 2);
  telas.at(-1).video.dispatchEvent(new Event('ended'));
  await passar();
  assert.equal(noAr(), false);
  menu()[1]?.click(); // saindo da tela: nao faz nada
  limparMenus();
  $('botao-tela').click();
  await escolher(0);
  direito($('botao-tela'));
  menu()[1].click();
  await passar();
  assert.deepEqual([noAr(), telas.at(-1).video.parada], [false, true]);
});
