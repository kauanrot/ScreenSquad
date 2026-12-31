import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inicialDe, mostrarAvatar } from '../renderer/js/avatar.js';

test('inicialDe: primeira letra maiuscula, emoji inteiro, vazio vira ?', () => {
  assert.deepEqual(['caio', '\u{1F60E} Duda', '', 'é'].map(inicialDe), ['C', '\u{1F60E}', '?', 'É']);
});

test('mostrarAvatar troca entre foto e inicial', () => {
  const el = document.createElement('div');
  mostrarAvatar(el, 'Ana', '/9j/AAAA');
  assert.equal(el.querySelector('img').getAttribute('src'), 'data:image/jpeg;base64,/9j/AAAA');
  assert.equal(el.querySelector('img').alt, '');
  mostrarAvatar(el, 'Ana', null);
  assert.equal(el.querySelector('img'), null);
  assert.equal(el.textContent, 'A');
});

test('foto estranha vira a inicial', () => {
  const el = document.createElement('div');
  mostrarAvatar(el, 'Ana', 'https://site/rastreio.png');
  assert.equal(el.innerHTML, 'A');
});

test('a cor da pessoa pinta o circulo; sem cor volta ao cinza', () => {
  const el = document.createElement('div');
  mostrarAvatar(el, 'Ana', null, '#FFFFFF');
  assert.ok(el.style.backgroundColor);
  assert.ok(el.classList.contains('letra-escura'));
  mostrarAvatar(el, 'Ana', null);
  assert.equal(el.style.backgroundColor, '');
  assert.equal(el.classList.contains('letra-escura'), false);
});
