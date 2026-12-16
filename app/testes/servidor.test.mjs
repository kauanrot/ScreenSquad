import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conectarComEspera } from '../renderer/js/servidor.js';

// sinalizacao falsa: 'ok' conecta, 'falha' rejeita, 'pendurada' nunca responde
function sinalizacao(comportamento) {
  return {
    comportamento,
    fechada: false,
    conectar() {
      if (comportamento === 'ok') return Promise.resolve();
      if (comportamento === 'falha') return Promise.reject(new Error('servidor_fora'));
      return new Promise(() => {});
    },
    fechar() {
      this.fechada = true;
    },
  };
}

// relogio falso: esperar(ms) avanca o tempo e so termina depois da fila de microtarefas
function relogio() {
  const r = { t: 0, esperas: [] };
  r.agora = () => r.t;
  r.esperar = (ms) => {
    r.esperas.push(ms);
    r.t += ms;
    return new Promise((ok) => setImmediate(ok));
  };
  return r;
}

function roteiro(lista) {
  const criadas = [];
  const criar = () => {
    const s = sinalizacao(lista[Math.min(criadas.length, lista.length - 1)]);
    criadas.push(s);
    return s;
  };
  return { criar, criadas };
}

test('conecta de primeira sem chamar aoEsperar', async () => {
  const r = relogio();
  const { criar, criadas } = roteiro(['ok']);
  let avisos = 0;
  const s = await conectarComEspera(criar, { agora: r.agora, esperar: r.esperar, aoEsperar: () => avisos++ });
  assert.equal(s, criadas[0]);
  assert.equal(avisos, 0);
  assert.equal(criadas.length, 1);
});

test('tenta de novo depois de falhar e chama aoEsperar uma vez so', async () => {
  const r = relogio();
  const { criar, criadas } = roteiro(['falha', 'falha', 'falha', 'ok']);
  let avisos = 0;
  // o relogio falso conta 15 s de cada tentativa; o limite maior deixa tentar 4 vezes
  const s = await conectarComEspera(criar, { limiteMs: 90000, agora: r.agora, esperar: r.esperar, aoEsperar: () => avisos++ });
  assert.equal(s, criadas[3]);
  assert.equal(avisos, 1);
  assert.ok(r.esperas.includes(3000));
  assert.deepEqual(criadas.slice(0, 3).map((c) => c.fechada), [true, true, true]);
});

test('desiste depois do limite', async () => {
  const r = relogio();
  const { criar, criadas } = roteiro(['falha']);
  await assert.rejects(conectarComEspera(criar, { agora: r.agora, esperar: r.esperar }), /servidor_fora/);
  assert.ok(r.t >= 30000);
  assert.ok(r.t < 30000 + 20000);
  assert.ok(criadas.every((c) => c.fechada));
});

test('tentativa pendurada conta como falha', async () => {
  const r = relogio();
  const { criar, criadas } = roteiro(['pendurada', 'ok']);
  const s = await conectarComEspera(criar, { agora: r.agora, esperar: r.esperar });
  assert.equal(s, criadas[1]);
  assert.equal(criadas[0].fechada, true);
  assert.ok(r.esperas.includes(15000));
});
