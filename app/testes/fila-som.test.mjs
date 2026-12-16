import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALVO_QUADROS, MAXIMO_QUADROS, FilaSom } from '../renderer/js/fila-som.js';

// estereo intercalado: [e0, d0, e1, d1, ...]
const som = (quadros, valor = 0.5) => {
  const a = new Float32Array(quadros * 2);
  for (let i = 0; i < quadros; i++) {
    a[i * 2] = valor;
    a[i * 2 + 1] = -valor;
  }
  return a;
};
const tirar = (fila, quadros = 128) => {
  const e = new Float32Array(quadros);
  const d = new Float32Array(quadros);
  fila.tirar(e, d);
  return { e, d };
};

test('espera 60 ms de som antes de tocar e descarta acima de 250 ms', () => {
  assert.equal(ALVO_QUADROS, 2880);
  assert.equal(MAXIMO_QUADROS, 12000);
});

test('sem som suficiente toca silencio (nao picota)', () => {
  const f = new FilaSom();
  f.empurrar(som(1000));
  const { e } = tirar(f);
  assert.equal(e[0], 0);
  assert.equal(f.quadros, 1000);
});

test('com som suficiente separa os dois canais', () => {
  const f = new FilaSom();
  f.empurrar(som(ALVO_QUADROS));
  const { e, d } = tirar(f);
  assert.equal(e[0], 0.5);
  assert.equal(d[127], -0.5);
  assert.equal(f.quadros, ALVO_QUADROS - 128);
});

test('som acaba no meio: completa com silencio e volta a esperar', () => {
  const f = new FilaSom();
  f.empurrar(som(ALVO_QUADROS));
  for (let i = 0; i < Math.floor(ALVO_QUADROS / 128); i++) tirar(f);
  const { e } = tirar(f); // sobram 64 quadros
  assert.equal(e[0], 0.5);
  assert.equal(e[127], 0);
  f.empurrar(som(100));
  assert.equal(tirar(f).e[0], 0); // esperando juntar de novo
});

test('som acumulado demais (atraso): joga fora o mais antigo', () => {
  const f = new FilaSom();
  f.empurrar(som(MAXIMO_QUADROS, 0.1));
  f.empurrar(som(ALVO_QUADROS, 0.9));
  assert.equal(f.quadros, ALVO_QUADROS);
  assert.equal(tirar(f).e[0], Math.fround(0.9));
});

test('pedaco que passa do fim da fila circular nao embaralha', () => {
  const f = new FilaSom();
  for (let volta = 0; volta < 20; volta++) {
    f.empurrar(som(ALVO_QUADROS, volta / 100));
    while (f.quadros >= 128) {
      const { e } = tirar(f);
      assert.equal(e[0], Math.fround(volta / 100));
    }
    tirar(f); // esvazia o resto
  }
});
