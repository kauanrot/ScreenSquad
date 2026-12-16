import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapearFontes, criarHandlerTela } from '../fontes.js';

function fonte(id, name) {
  return { id, name, thumbnail: { toDataURL: () => `data:miniatura/${id}` } };
}

const JOGO = fonte('window:10:0', 'Jogo');
const TELA = fonte('screen:0:0', 'Tela 1');
const NAVEGADOR = fonte('window:20:0', 'Navegador');

test('mapearFontes poe telas antes de janelas e marca o tipo', () => {
  const r = mapearFontes([JOGO, TELA, NAVEGADOR]);
  assert.deepEqual(r.map((f) => [f.id, f.tipo, f.nome]), [
    ['screen:0:0', 'tela', 'Tela 1'],
    ['window:10:0', 'janela', 'Jogo'],
    ['window:20:0', 'janela', 'Navegador'],
  ]);
});

test('mapearFontes gera a miniatura com toDataURL', () => {
  const [f] = mapearFontes([TELA]);
  assert.equal(f.miniatura, 'data:miniatura/screen:0:0');
});

function pedir(handler) {
  return new Promise((r) => handler.aoPedirTela({}, r));
}

function handlerCom(fontes) {
  const h = criarHandlerTela();
  h.guardarFontes(fontes);
  return h;
}

test('aoPedirTela sem escolha responde vazio', async () => {
  assert.deepEqual(await pedir(handlerCom([TELA])), {});
});

test('aoPedirTela com som responde video e audio loopback', async () => {
  const h = handlerCom([TELA, JOGO]);
  h.escolher('window:10:0', true);
  assert.deepEqual(await pedir(h), { video: JOGO, audio: 'loopback' });
});

test('aoPedirTela sem som nao manda audio', async () => {
  const h = handlerCom([TELA]);
  h.escolher('screen:0:0', false);
  const r = await pedir(h);
  assert.equal(r.video, TELA);
  assert.equal('audio' in r, false);
});

test('aoPedirTela limpa a escolha depois de usar', async () => {
  const h = handlerCom([TELA]);
  h.escolher('screen:0:0', false);
  await pedir(h);
  assert.deepEqual(await pedir(h), {});
});

test('aoPedirTela com fonte que nao esta na lista guardada responde vazio', async () => {
  const h = handlerCom([TELA]);
  h.escolher('window:99:0', true);
  assert.deepEqual(await pedir(h), {});
});

test('aoPedirTela sem lista guardada responde vazio', async () => {
  const h = criarHandlerTela();
  h.escolher('screen:0:0', false);
  assert.deepEqual(await pedir(h), {});
});

test('guardarFontes troca a lista anterior', async () => {
  const h = handlerCom([TELA]);
  h.guardarFontes([JOGO]);
  h.escolher('screen:0:0', false);
  assert.deepEqual(await pedir(h), {});
  h.escolher('window:10:0', false);
  assert.equal((await pedir(h)).video, JOGO);
});
