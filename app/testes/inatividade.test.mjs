import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ocultarAposInatividade } from '../renderer/js/inatividade.js';

// relogio que so anda quando o teste manda
function relogio() {
  let agora = 0;
  let proximo = 1;
  const pendentes = new Map();
  return {
    setTimeout: (fn, ms) => {
      const id = proximo++;
      pendentes.set(id, { fn, quando: agora + ms });
      return id;
    },
    clearTimeout: (id) => pendentes.delete(id),
    andar(ms) {
      agora += ms;
      for (const [id, p] of [...pendentes]) {
        if (p.quando <= agora) {
          pendentes.delete(id);
          p.fn();
        }
      }
    },
  };
}

test('esconde depois de 3000 ms sem mexer', () => {
  const el = document.createElement('div');
  const r = relogio();
  const controle = ocultarAposInatividade(el, { temporizador: r });
  controle.mexeu();
  r.andar(2999);
  assert.ok(!el.classList.contains('oculta'));
  r.andar(1);
  assert.ok(el.classList.contains('oculta'));
});

test('mexer mostra de novo e reinicia o prazo', () => {
  const el = document.createElement('div');
  const r = relogio();
  const controle = ocultarAposInatividade(el, { temporizador: r });
  controle.mexeu();
  r.andar(3000);
  controle.mexeu();
  assert.ok(!el.classList.contains('oculta'));
  r.andar(2000);
  controle.mexeu();
  r.andar(2000);
  assert.ok(!el.classList.contains('oculta'));
  r.andar(1000);
  assert.ok(el.classList.contains('oculta'));
});

test('parar cancela o prazo e deixa visivel', () => {
  const el = document.createElement('div');
  const r = relogio();
  const controle = ocultarAposInatividade(el, { temporizador: r });
  controle.mexeu();
  r.andar(3000);
  controle.parar();
  assert.ok(!el.classList.contains('oculta'));
  r.andar(5000);
  assert.ok(!el.classList.contains('oculta'));
});

test('aceita outro tempo de espera', () => {
  const el = document.createElement('div');
  const r = relogio();
  const controle = ocultarAposInatividade(el, { esperaMs: 500, temporizador: r });
  controle.mexeu();
  r.andar(500);
  assert.ok(el.classList.contains('oculta'));
});

test('segurar adia o sumico e some depois que solta', () => {
  const el = document.createElement('div');
  const r = relogio();
  let segurando = true;
  const controle = ocultarAposInatividade(el, { temporizador: r, segurar: () => segurando });
  controle.mexeu();
  r.andar(3000);
  assert.ok(!el.classList.contains('oculta'));
  segurando = false;
  r.andar(3000);
  assert.ok(el.classList.contains('oculta'));
});
