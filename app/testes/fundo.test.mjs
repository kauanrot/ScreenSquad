import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ligarFundo } from '../renderer/js/fundo.js';
import { esperar } from './falsos.mjs';

const html = readFileSync(new URL('../renderer/index.html', import.meta.url), 'utf8').match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/, '');
const $ = (id) => document.getElementById(id);
let salvo, avisos, raiz, cheio;

function ligar(preparar = async (a) => a.vira, desfocar = async () => '/9j/SALA') {
  raiz = document.createElement('div');
  const armazenamento = {
    getItem: (c) => salvo[c] ?? null,
    setItem: (c, v) => {
      if (cheio) throw new Error('QuotaExceededError');
      salvo[c] = v;
    },
    removeItem: (c) => delete salvo[c],
  };
  ligarFundo(document.body, { armazenamento, raiz, preparar, desfocar, avisar: (m) => avisos.push(m) });
}
const naSala = () => raiz.style.getPropertyValue('--imagem-sala');
const naTela = () => raiz.style.getPropertyValue('--imagem-entrada');
async function escolher(arquivo) {
  Object.defineProperty($('arquivo-fundo'), 'files', { value: arquivo ? [arquivo] : [], configurable: true });
  $('arquivo-fundo').dispatchEvent(new Event('change'));
  await esperar();
}

beforeEach(() => {
  document.body.innerHTML = html;
  [salvo, avisos, cheio] = [{}, [], false];
});

test('sem escolha fica a imagem do app; escolher troca na hora e guarda', async () => {
  ligar();
  assert.equal(naTela(), '');
  assert.equal($('botao-fundo-original').hidden, true);
  await escolher({ vira: '/9j/AAAA' });
  assert.match(naTela(), /data:image\/jpeg;base64,\/9j\/AAAA/);
  assert.equal(raiz.style.getPropertyValue('--lugar-entrada'), '50%');
  assert.equal(salvo.fundo, '/9j/AAAA');
  assert.equal($('botao-fundo-original').hidden, false);
  document.body.innerHTML = html; // abrir o app de novo
  ligar();
  assert.match(naTela(), /AAAA/);
});

test('voltar para a original apaga a escolhida', async () => {
  salvo.fundo = '/9j/AAAA';
  ligar();
  $('botao-fundo-original').click();
  assert.equal(naTela(), '');
  assert.equal(raiz.style.getPropertyValue('--lugar-entrada'), '');
  assert.equal(salvo.fundo, undefined);
  assert.equal($('botao-fundo-original').hidden, true);
});

test('arquivo ruim ou PC sem espaco avisa e mantem a de antes', async () => {
  salvo.fundo = '/9j/AAAA';
  ligar(async (a) => {
    if (a.ruim) throw new Error('foto_invalida');
    return a.vira;
  });
  await escolher({ ruim: true });
  cheio = true;
  await escolher({ vira: '/9j/BBBB' });
  await escolher(null); // cancelou a escolha
  assert.deepEqual(avisos, ['foto_invalida', 'foto_invalida']);
  assert.match(naTela(), /AAAA/);
  assert.equal(salvo.fundo, '/9j/AAAA');
});

test('imagem guardada estragada nao entra na tela', () => {
  salvo.fundo = 'x") ; url("https://x';
  ligar();
  assert.equal(naTela(), '');
});

test('imagem lenta nao desfaz o que veio depois', async () => {
  let soltar;
  ligar((a) => (a.lenta ? new Promise((r) => (soltar = r)) : Promise.resolve(a.vira)));
  await escolher({ lenta: true });
  await escolher({ vira: '/9j/BBBB' });
  soltar('/9j/AAAA');
  await esperar();
  assert.equal(salvo.fundo, '/9j/BBBB');
});

test('a sala usa a imagem escolhida, desfocada; voltar para a original desfaz', async () => {
  salvo.fundo = '/9j/AAAA';
  ligar();
  await esperar();
  assert.match(naSala(), /SALA/);
  $('botao-fundo-original').click();
  await esperar();
  assert.equal(naSala(), '');
});

test('sem conseguir desfocar fica a do app; desfoque atrasado nao entra', async () => {
  salvo.fundo = '/9j/AAAA';
  ligar(undefined, async () => {
    throw new Error('x');
  });
  await esperar();
  assert.equal(naSala(), '');
  let soltar;
  ligar(undefined, () => new Promise((r) => (soltar = r)));
  $('botao-fundo-original').click();
  soltar('/9j/SALA');
  await esperar();
  assert.equal(naSala(), '');
});
