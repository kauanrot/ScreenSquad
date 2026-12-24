import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarCofreWindows } from '../cofre.js';

const noWindows = { skip: process.platform !== 'win32' };

test('no Windows fecha e abre o mesmo texto, e o fechado nao mostra o texto', noWindows, () => {
  const cofre = criarCofreWindows();
  assert.equal(cofre.disponivel(), true);
  const fechado = cofre.fechar('SQ1-segredo ção');
  assert.ok(Buffer.isBuffer(fechado));
  assert.equal(fechado.includes('segredo'), false);
  assert.equal(cofre.abrir(fechado), 'SQ1-segredo ção');
  // outra copia do app (o PC reiniciou) abre sem depender de nada na memoria
  assert.equal(criarCofreWindows().abrir(fechado), 'SQ1-segredo ção');
});

test('o que foi mexido ou nao e do cofre da erro', noWindows, () => {
  const cofre = criarCofreWindows();
  const fechado = cofre.fechar('texto');
  fechado[fechado.length - 5] ^= 0xff;
  for (const ruim of [fechado, Buffer.from('lixo'), Buffer.alloc(0)]) assert.throws(() => cofre.abrir(ruim));
});

test('fora do Windows ou sem a biblioteca fica indisponivel', () => {
  assert.equal(criarCofreWindows({ plataforma: 'linux' }).disponivel(), false);
  const semKoffi = criarCofreWindows({ plataforma: 'win32', carregar: () => { throw new Error('faltou'); } });
  assert.equal(semKoffi.disponivel(), false);
  assert.throws(() => semKoffi.fechar('x'));
});
