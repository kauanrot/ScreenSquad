import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
Element.prototype.animate = undefined; // fecha na hora

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { abrirMenu, lugarDoMenu } from '../renderer/js/menu.js';

const menus = () => [...document.querySelectorAll('.menu')];
const itens = () => [...document.querySelectorAll('.menu button')];
const tecla = (key) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
let feitas;
const abrir = () => abrirMenu({ x: 10, y: 10 }, [{ texto: 'Um', acao: () => feitas.push(1) }, { texto: 'Dois', acao: () => feitas.push(2) }]);

beforeEach(() => {
  feitas = [];
  tecla('Escape');
});

test('escolher faz a acao uma vez e fecha', () => {
  abrir();
  assert.deepEqual(itens().map((b) => b.textContent), ['Um', 'Dois']);
  const dois = itens()[1];
  dois.click();
  dois.click(); // clique duplo, com o menu sumindo
  assert.deepEqual([feitas, menus().length], [[2], 0]);
});

test('Esc e clique fora fecham sem fazer nada; o Esc nao passa para tras', () => {
  let atras = 0;
  const ouvir = () => atras++;
  document.addEventListener('keydown', ouvir);
  abrir();
  tecla('Escape');
  assert.deepEqual([menus().length, atras], [0, 0]);
  tecla('Escape');
  assert.equal(atras, 1);
  document.removeEventListener('keydown', ouvir);
  abrir();
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  assert.deepEqual([menus().length, feitas], [0, []]);
});

test('abrir de novo troca o menu; a funcao antiga nao fecha o novo', () => {
  const antigo = abrir();
  const novo = abrir();
  assert.equal(menus().length, 1);
  antigo();
  assert.equal(menus().length, 1);
  novo();
  assert.equal(menus().length, 0);
});

test('setas passam pelos itens e dao a volta', () => {
  abrir();
  assert.equal(document.activeElement, itens()[0]);
  tecla('ArrowUp');
  assert.equal(document.activeElement, itens()[1]);
  tecla('ArrowDown');
  assert.equal(document.activeElement, itens()[0]);
});

test('lugarDoMenu: perto da borda vira para o outro lado e nunca sai da janela', () => {
  const janela = { width: 800, height: 600 };
  const menu = { width: 200, height: 100 };
  assert.deepEqual(lugarDoMenu({ x: 50, y: 60 }, menu, janela), { left: 50, top: 60 });
  assert.deepEqual(lugarDoMenu({ x: 790, y: 590 }, menu, janela), { left: 590, top: 490 });
  assert.deepEqual(lugarDoMenu({ x: 100, y: 60 }, menu, { width: 210, height: 120 }), { left: 8, top: 8 });
});
