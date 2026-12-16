import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LimiteTentativas } from '../src/limite.js';

function limiteComRelogio() {
  const tempo = { agora: 0 };
  return { limite: new LimiteTentativas({ relogio: () => tempo.agora }), tempo };
}

const falhar = (limite, ip, vezes) => {
  for (let i = 0; i < vezes; i++) limite.registrarFalha(ip);
};

test('libera ate o maximo', () => {
  const { limite } = limiteComRelogio();
  falhar(limite, '1.1.1.1', 9);
  assert.equal(limite.bloqueado('1.1.1.1'), false);
  falhar(limite, '1.1.1.1', 1);
  assert.equal(limite.bloqueado('1.1.1.1'), true);
});

test('outro ip nao e afetado', () => {
  const { limite } = limiteComRelogio();
  falhar(limite, '1.1.1.1', 10);
  assert.equal(limite.bloqueado('2.2.2.2'), false);
});

test('libera depois da janela', () => {
  const { limite, tempo } = limiteComRelogio();
  falhar(limite, '1.1.1.1', 10);
  tempo.agora = 60100;
  assert.equal(limite.bloqueado('1.1.1.1'), false);
});

test('janela deslizante', () => {
  const { limite, tempo } = limiteComRelogio();
  falhar(limite, '1.1.1.1', 5);
  tempo.agora = 30000;
  falhar(limite, '1.1.1.1', 5);
  assert.equal(limite.bloqueado('1.1.1.1'), true);
  tempo.agora = 61000;
  assert.equal(limite.bloqueado('1.1.1.1'), false);
  falhar(limite, '1.1.1.1', 5);
  assert.equal(limite.bloqueado('1.1.1.1'), true);
});

test('ip sem falhas nao guarda nada', () => {
  const { limite } = limiteComRelogio();
  assert.equal(limite.bloqueado('3.3.3.3'), false);
  assert.equal(limite.falhas.size, 0);
});

test('falhas antigas somem da memoria', () => {
  const { limite, tempo } = limiteComRelogio();
  falhar(limite, '1.1.1.1', 3);
  tempo.agora = 61000;
  limite.bloqueado('1.1.1.1');
  assert.equal(limite.falhas.size, 0);
});
