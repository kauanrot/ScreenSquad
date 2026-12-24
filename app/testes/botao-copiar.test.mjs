import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copiarNoBotao } from '../renderer/js/botao-copiar.js';

const novo = () => Object.assign(document.createElement('button'), { textContent: 'Copiar código' });
const passar = (ms) => new Promise((r) => setTimeout(r, ms));

test('copia, avisa e volta ao texto de antes, mesmo clicando duas vezes', async () => {
  const b = novo();
  const copiados = [];
  await copiarNoBotao(b, 'X', async (t) => copiados.push(t), 5);
  await copiarNoBotao(b, 'X', async (t) => copiados.push(t), 5);
  assert.equal(b.textContent, 'Copiado');
  await passar(20);
  assert.equal(b.textContent, 'Copiar código');
  assert.deepEqual(copiados, ['X', 'X']);
});

test('se nao copiou, nao diz que copiou', async () => {
  const b = novo();
  await copiarNoBotao(b, 'X', async () => { throw new Error('sem permissao'); }, 5);
  assert.equal(b.textContent, 'Copiar código');
});
