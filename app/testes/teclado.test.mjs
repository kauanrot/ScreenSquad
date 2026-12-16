import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VK, criarLeitorTeclado, criarTeclaWindows } from '../teclado.js';

// teclado falso: o teste aperta e solta teclas pelo codigo virtual do Windows
function tecladoFalso() {
  const apertadas = new Set();
  return {
    apertar: (...vks) => vks.forEach((v) => apertadas.add(v)),
    soltar: (...vks) => vks.forEach((v) => apertadas.delete(v)),
    apertada: (vk) => apertadas.has(vk),
  };
}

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

function montar() {
  const teclado = tecladoFalso();
  const relogio = relogioFalso();
  const eventos = [];
  const leitor = criarLeitorTeclado({
    apertada: teclado.apertada,
    aoMudar: (nome, apertado) => eventos.push([nome, apertado]),
    temporizador: relogio,
  });
  return { teclado, relogio, eventos, leitor };
}

const M = 0x4d;
const V = 0x56;

test('codigos dos modificadores do Windows', () => {
  assert.deepEqual(VK, { shift: 0x10, ctrl: 0x11, alt: 0x12 });
});

test('sem atalhos nao le o teclado', () => {
  const { relogio, leitor } = montar();
  leitor.definir({ mutar: null, falar: null });
  assert.equal(relogio.ativos.size, 0);
});

test('com atalho le o teclado a cada 30 ms', () => {
  const { relogio, leitor } = montar();
  leitor.definir({ falar: { tecla: V } });
  assert.equal([...relogio.ativos.values()][0].ms, 30);
});

test('avisa ao apertar e ao soltar, uma vez cada', () => {
  const { teclado, relogio, eventos, leitor } = montar();
  leitor.definir({ falar: { tecla: V } });
  teclado.apertar(V);
  relogio.bater();
  relogio.bater();
  teclado.soltar(V);
  relogio.bater();
  assert.deepEqual(eventos, [['falar', true], ['falar', false]]);
});

test('combinacao so vale com os modificadores apertados', () => {
  const { teclado, relogio, eventos, leitor } = montar();
  leitor.definir({ mutar: { tecla: M, ctrl: true, shift: true } });
  teclado.apertar(M);
  relogio.bater();
  teclado.apertar(VK.ctrl);
  relogio.bater();
  assert.deepEqual(eventos, []);
  teclado.apertar(VK.shift);
  relogio.bater();
  assert.deepEqual(eventos, [['mutar', true]]);
});

test('modificador a mais nao atrapalha (correr com Shift e falar com V)', () => {
  const { teclado, relogio, eventos, leitor } = montar();
  leitor.definir({ falar: { tecla: V } });
  teclado.apertar(VK.shift, V);
  relogio.bater();
  assert.deepEqual(eventos, [['falar', true]]);
});

test('Alt tambem conta como modificador', () => {
  const { teclado, relogio, eventos, leitor } = montar();
  leitor.definir({ tela: { tecla: 0x53, alt: true } });
  teclado.apertar(0x53);
  relogio.bater();
  teclado.apertar(VK.alt);
  relogio.bater();
  assert.deepEqual(eventos, [['tela', true]]);
});

test('varios atalhos ao mesmo tempo', () => {
  const { teclado, relogio, eventos, leitor } = montar();
  leitor.definir({ falar: { tecla: V }, mutar: { tecla: M, ctrl: true } });
  teclado.apertar(V, VK.ctrl, M);
  relogio.bater();
  assert.deepEqual(eventos, [['falar', true], ['mutar', true]]);
});

test('atalho invalido e ignorado', () => {
  const { relogio, leitor } = montar();
  leitor.definir({ falar: { tecla: 'V' }, mutar: { tecla: 0 }, tela: { tecla: 999 } });
  assert.equal(relogio.ativos.size, 0);
});

test('definir de novo troca os atalhos sem abrir outro temporizador', () => {
  const { teclado, relogio, eventos, leitor } = montar();
  leitor.definir({ falar: { tecla: V } });
  leitor.definir({ falar: { tecla: M } });
  assert.equal(relogio.ativos.size, 1);
  teclado.apertar(V);
  relogio.bater();
  assert.deepEqual(eventos, []);
  teclado.apertar(M);
  relogio.bater();
  assert.deepEqual(eventos, [['falar', true]]);
});

test('definir null para de ler o teclado', () => {
  const { relogio, leitor } = montar();
  leitor.definir({ falar: { tecla: V } });
  leitor.definir(null);
  assert.equal(relogio.ativos.size, 0);
});

test('depois de redefinir, tecla ja apertada conta como nova', () => {
  const { teclado, relogio, eventos, leitor } = montar();
  leitor.definir({ falar: { tecla: V } });
  teclado.apertar(V);
  relogio.bater();
  leitor.definir({ falar: { tecla: V } });
  relogio.bater();
  assert.deepEqual(eventos, [['falar', true], ['falar', true]]);
});

// --- ponte com o Windows ---

function koffiFalsa(estado) {
  const assinaturas = [];
  const koffi = {
    load: () => ({
      func: (assinatura) => {
        assinaturas.push(assinatura);
        return (vk) => estado[vk] ?? 0;
      },
    }),
  };
  return { koffi, assinaturas };
}

test('tecla do Windows apertada quando o bit alto vem ligado', () => {
  const { koffi, assinaturas } = koffiFalsa({ 0x56: -32768, 0x4d: 1 });
  const apertada = criarTeclaWindows({ plataforma: 'win32', carregar: () => koffi });
  assert.equal(apertada(0x56), true);
  assert.equal(apertada(0x4d), false);
  assert.match(assinaturas[0], /GetAsyncKeyState/);
});

test('tecla fora do Windows ou sem koffi nunca esta apertada', () => {
  assert.equal(criarTeclaWindows({ plataforma: 'linux', carregar: () => assert.fail() })(0x56), false);
  assert.equal(criarTeclaWindows({ plataforma: 'win32', carregar: () => { throw new Error('x'); } })(0x56), false);
});
