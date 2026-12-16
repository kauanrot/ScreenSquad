import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, criarPrioridadeGpu, criarDefinidorWindows } from '../prioridade.js';

// Windows falso: guarda as chamadas e recusa a classe maxima para os pids pedidos
function windowsFalso({ recusaMaxima = [], quebra = [] } = {}) {
  const chamadas = [];
  const definir = (pid, classe) => {
    chamadas.push([pid, classe]);
    if (quebra.includes(pid)) throw new Error('processo sumiu');
    return !(classe === CLASSES.maxima && recusaMaxima.includes(pid));
  };
  return { chamadas, definir };
}

test('classes do Windows: normal 2, alta 4, maxima 5', () => {
  assert.deepEqual(CLASSES, { normal: 2, alta: 4, maxima: 5 });
});

test('ligar tenta a maxima em todos os processos do app', () => {
  const w = windowsFalso();
  const p = criarPrioridadeGpu({ listarPids: () => [10, 20], definir: w.definir });
  p.ligar();
  assert.deepEqual(w.chamadas, [[10, 5], [20, 5]]);
});

test('se o Windows recusar a maxima, usa a alta', () => {
  const w = windowsFalso({ recusaMaxima: [20] });
  const p = criarPrioridadeGpu({ listarPids: () => [10, 20], definir: w.definir });
  p.ligar();
  assert.deepEqual(w.chamadas, [[10, 5], [20, 5], [20, 4]]);
});

test('processo que some no meio nao impede os outros', () => {
  const w = windowsFalso({ quebra: [10] });
  const p = criarPrioridadeGpu({ listarPids: () => [10, 20], definir: w.definir });
  p.ligar();
  assert.deepEqual(w.chamadas.at(-1), [20, 5]);
});

test('conferir aplica so nos processos novos enquanto ligado', () => {
  const w = windowsFalso();
  let pids = [10];
  const p = criarPrioridadeGpu({ listarPids: () => pids, definir: w.definir });
  p.ligar();
  pids = [10, 30];
  p.conferir();
  assert.deepEqual(w.chamadas, [[10, 5], [30, 5]]);
});

test('conferir desligado nao faz nada', () => {
  const w = windowsFalso();
  const p = criarPrioridadeGpu({ listarPids: () => [10], definir: w.definir });
  p.conferir();
  assert.deepEqual(w.chamadas, []);
});

test('desligar volta ao normal so os processos que subiram', () => {
  const w = windowsFalso({ quebra: [20] });
  const p = criarPrioridadeGpu({ listarPids: () => [10, 20], definir: w.definir });
  p.ligar();
  w.chamadas.length = 0;
  p.desligar();
  assert.deepEqual(w.chamadas, [[10, 2]]);
});

test('depois de desligar, conferir nao sobe mais nada', () => {
  const w = windowsFalso();
  let pids = [10];
  const p = criarPrioridadeGpu({ listarPids: () => pids, definir: w.definir });
  p.ligar();
  p.desligar();
  w.chamadas.length = 0;
  pids = [10, 30];
  p.conferir();
  assert.deepEqual(w.chamadas, []);
});

test('ligar duas vezes nao repete os processos ja ajustados', () => {
  const w = windowsFalso();
  const p = criarPrioridadeGpu({ listarPids: () => [10], definir: w.definir });
  p.ligar();
  p.ligar();
  assert.deepEqual(w.chamadas, [[10, 5]]);
});

test('ligar, desligar e ligar de novo sobe outra vez', () => {
  const w = windowsFalso();
  const p = criarPrioridadeGpu({ listarPids: () => [10], definir: w.definir });
  p.ligar();
  p.desligar();
  p.ligar();
  assert.deepEqual(w.chamadas, [[10, 5], [10, 2], [10, 5]]);
});

function relogioFalso() {
  const ativos = new Map();
  let proximo = 1;
  return {
    ativos,
    setInterval: (fn, ms) => (ativos.set(proximo, { fn, ms }), proximo++),
    clearInterval: (id) => ativos.delete(id),
    bater: () => [...ativos.values()].forEach((t) => t.fn()),
  };
}

test('ligar confere os processos novos a cada 5 s', () => {
  const w = windowsFalso();
  const relogio = relogioFalso();
  let pids = [10];
  const p = criarPrioridadeGpu({ listarPids: () => pids, definir: w.definir, temporizador: relogio });
  p.ligar();
  assert.equal([...relogio.ativos.values()][0].ms, 5000);
  pids = [10, 30];
  relogio.bater();
  assert.deepEqual(w.chamadas, [[10, 5], [30, 5]]);
});

test('desligar para a conferencia periodica', () => {
  const relogio = relogioFalso();
  const p = criarPrioridadeGpu({ listarPids: () => [10], definir: windowsFalso().definir, temporizador: relogio });
  p.ligar();
  p.ligar();
  assert.equal(relogio.ativos.size, 1);
  p.desligar();
  assert.equal(relogio.ativos.size, 0);
});

// --- ponte com o Windows ---

function koffiFalsa(status = 0) {
  const chamadas = [];
  const funcoes = {
    OpenProcess: (acesso, herdar, pid) => (chamadas.push(['abrir', acesso, herdar, pid]), pid === 404 ? null : { pid }),
    D3DKMTSetProcessSchedulingPriorityClass: (h, classe) => (chamadas.push(['classe', h.pid, classe]), status),
    CloseHandle: (h) => (chamadas.push(['fechar', h.pid]), 1),
  };
  const lib = (nome) => ({ func: (assinatura) => funcoes[assinatura.match(/(\w+)\(/)[1]], nome });
  return { chamadas, koffi: { load: lib } };
}

test('definidor fora do Windows sempre devolve false', () => {
  const definir = criarDefinidorWindows({ plataforma: 'linux', carregar: () => assert.fail('nao deve carregar') });
  assert.equal(definir(10, 5), false);
});

test('definidor sem a koffi devolve false', () => {
  const definir = criarDefinidorWindows({ plataforma: 'win32', carregar: () => { throw new Error('sem koffi'); } });
  assert.equal(definir(10, 5), false);
});

test('definidor abre o processo, pede a classe e fecha', () => {
  const f = koffiFalsa(0);
  const definir = criarDefinidorWindows({ plataforma: 'win32', carregar: () => f.koffi });
  assert.equal(definir(10, 5), true);
  assert.deepEqual(f.chamadas, [['abrir', 0x1200, false, 10], ['classe', 10, 5], ['fechar', 10]]);
});

test('definidor devolve false quando o Windows recusa a classe', () => {
  const f = koffiFalsa(0xc0000022);
  const definir = criarDefinidorWindows({ plataforma: 'win32', carregar: () => f.koffi });
  assert.equal(definir(10, 5), false);
  assert.deepEqual(f.chamadas.at(-1), ['fechar', 10]);
});

test('definidor devolve false quando nao consegue abrir o processo', () => {
  const f = koffiFalsa(0);
  const definir = criarDefinidorWindows({ plataforma: 'win32', carregar: () => f.koffi });
  assert.equal(definir(404, 5), false);
});
