import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PainelVolume } from '../renderer/js/painel-volume.js';

let el;
let painel;
let mudancas;

beforeEach(() => {
  document.body.innerHTML = '<div id="painel" hidden></div>';
  el = document.getElementById('painel');
  mudancas = [];
  painel = new PainelVolume(el, { aoMudarVolume: (...a) => mudancas.push(a) });
});

const linha = (id, tipo) => el.querySelector(`[data-pessoa="${id}"] .linha-volume[data-volume="${tipo}"]`);
const controle = (id, tipo) => linha(id, tipo).querySelector('input');
const valor = (id, tipo) => linha(id, tipo).querySelector('.valor-volume').textContent;

test('cada amigo tem Voz e Som da tela, comecando em 100%', () => {
  painel.adicionar('b', 'Bia');
  assert.equal(el.querySelector('[data-pessoa="b"] .nome-pessoa').textContent, 'Bia');
  assert.deepEqual([...el.querySelectorAll('.nome-volume')].map((n) => n.textContent), ['Voz', 'Som da tela']);
  assert.equal(controle('b', 'voz').value, '100');
  assert.equal(valor('b', 'tela'), '100%');
});

test('adicionar o mesmo id duas vezes nao duplica', () => {
  painel.adicionar('b', 'Bia');
  painel.adicionar('b', 'Bia');
  assert.equal(el.querySelectorAll('[data-pessoa="b"]').length, 1);
});

test('Som da tela so aparece para quem compartilha', () => {
  painel.adicionar('b', 'Bia');
  assert.equal(linha('b', 'tela').hidden, true);
  painel.mostrarTela('b', true);
  assert.equal(linha('b', 'tela').hidden, false);
  painel.mostrarTela('b', false);
  assert.equal(linha('b', 'tela').hidden, true);
});

test('mexer no controle avisa o volume de 0 a 1 e atualiza o texto', () => {
  painel.adicionar('b', 'Bia');
  controle('b', 'tela').value = '40';
  controle('b', 'tela').dispatchEvent(new Event('input'));
  assert.deepEqual(mudancas, [['b', 'tela', 0.4]]);
  assert.equal(valor('b', 'tela'), '40%');
});

test('mostrarVolume poe os controles no volume salvo', () => {
  painel.adicionar('b', 'Bia');
  painel.mostrarVolume('b', { voz: 0.3, tela: 0 });
  assert.equal(controle('b', 'voz').value, '30');
  assert.equal(valor('b', 'voz'), '30%');
  assert.equal(valor('b', 'tela'), 'Mudo');
});

test('sem amigos o painel explica; com amigo o texto some', () => {
  assert.equal(el.querySelector('.vazio').hidden, false);
  painel.adicionar('b', 'Bia');
  assert.equal(el.querySelector('.vazio').hidden, true);
  painel.remover('b');
  assert.equal(el.querySelector('.vazio').hidden, false);
  assert.equal(el.querySelector('[data-pessoa="b"]'), null);
});

test('alternar abre e fecha; fechar fecha', () => {
  assert.equal(painel.aberto, false);
  painel.alternar();
  assert.equal(painel.aberto, true);
  assert.equal(el.hidden, false);
  painel.alternar();
  assert.equal(painel.aberto, false);
  painel.alternar();
  painel.fechar();
  assert.equal(painel.aberto, false);
});

test('cada abertura e fechamento avisa uma vez', () => {
  const avisos = [];
  const p = new PainelVolume(el, { aoAlternar: (aberto) => avisos.push(aberto) });
  p.fechar(); // ja estava fechado
  p.alternar();
  p.fechar();
  assert.deepEqual(avisos, [true, false]);
});

test('quem nao existe nao quebra', () => {
  painel.remover('x');
  painel.mostrarTela('x', true);
  painel.mostrarVolume('x', { voz: 1, tela: 1 });
});

test('mudarNome troca o nome no painel', () => {
  painel.adicionar('z', 'Caio');
  painel.mudarNome('z', 'Caio #4F2A');
  painel.mudarNome('ninguem', 'x');
  assert.equal(el.querySelector('[data-pessoa="z"] .nome-pessoa').textContent, 'Caio #4F2A');
});
