import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escolherServidor, lerOpcao } from '../endereco.js';

const config = { servidor: 'wss://nuvem/ws', servidorLocal: 'ws://localhost:8787/ws' };

test('escolherServidor usa a nuvem quando empacotado', () => {
  assert.equal(escolherServidor({ empacotado: true, argumentos: [], config }), 'wss://nuvem/ws');
});

test('escolherServidor usa o local no npm start', () => {
  assert.equal(escolherServidor({ empacotado: false, argumentos: ['electron', '.'], config }), 'ws://localhost:8787/ws');
});

test('escolherServidor usa a nuvem com --nuvem', () => {
  assert.equal(escolherServidor({ empacotado: false, argumentos: ['electron', '.', '--nuvem'], config }), 'wss://nuvem/ws');
});

test('escolherServidor usa o local com --local mesmo instalado', () => {
  assert.equal(escolherServidor({ empacotado: true, argumentos: ['ScreenSquad.exe', '--local'], config }), 'ws://localhost:8787/ws');
});

test('lerOpcao devolve o valor de --nome=valor', () => {
  assert.equal(lerOpcao(['a', '--servidor-escolhido=wss://x/ws'], 'servidor-escolhido'), 'wss://x/ws');
});

test('lerOpcao devolve vazio para flag sozinha', () => {
  assert.equal(lerOpcao(['a', '--so-turn'], 'so-turn'), '');
});

test('lerOpcao devolve null quando ausente', () => {
  assert.equal(lerOpcao(['a', '--so-turnx'], 'so-turn'), null);
  assert.equal(lerOpcao([], 'so-turn'), null);
});
