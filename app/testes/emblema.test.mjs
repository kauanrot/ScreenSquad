import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORES, COR_PADRAO, criarCores, mostrarEmblema, pintar } from '../renderer/js/emblema.js';

test('emblema: inicial do nome na cor do servidor', () => {
  const el = document.createElement('span');
  mostrarEmblema(el, { nome: 'os de sempre', cor: '#5F7A66' });
  assert.equal(el.textContent, 'O');
  assert.match(el.style.backgroundColor, /5F7A66|95, 122, 102/i);
  mostrarEmblema(el, { nome: '  ', cor: CORES[0] });
  assert.equal(el.textContent, '');
});

test('cores: uma marcada por vez, avisa ao mudar', () => {
  const el = document.createElement('div');
  const avisos = [];
  const cores = criarCores(el, (c) => avisos.push(c));
  cores.marcar(CORES[1]);
  const botoes = [...el.querySelectorAll('button')];
  assert.equal(botoes.length, CORES.length);
  assert.deepEqual(avisos, []);
  botoes[3].click();
  assert.equal(cores.atual(), CORES[3]);
  assert.deepEqual(avisos, [CORES[3]]);
  assert.deepEqual(botoes.flatMap((b, i) => (b.getAttribute('aria-pressed') === 'true' ? [i] : [])), [3]);
  assert.ok(botoes.every((b) => b.type === 'button' && b.getAttribute('aria-label')));
});

test('cor que nao esta na lista continua valendo ate escolher outra', () => {
  const cores = criarCores(document.createElement('div'));
  cores.marcar('#123456');
  assert.equal(cores.atual(), '#123456');
});

test('20 cores diferentes, com nome, e a letra (clara ou escura) legivel em todas', () => {
  assert.equal(CORES.length, 20);
  assert.equal(new Set(CORES).size, 20);
  const el = document.createElement('div');
  criarCores(el);
  assert.equal(new Set([...el.children].map((b) => b.title)).size, 20);
  for (const cor of CORES) {
    assert.match(cor, /^#[0-9A-F]{6}$/);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
    pintar(el, cor);
    const contraste = el.classList.contains('letra-escura') ? luz / 0.0608 : 1.05 / luz; // 0.0608: #1a1b1d
    assert.ok(contraste >= 4.5, `${cor} ${contraste}`);
  }
});

test('pintar: branco pede letra escura, preto pede borda, sem cor limpa tudo', () => {
  const el = document.createElement('div');
  const classes = () => [el.classList.contains('letra-escura'), el.classList.contains('com-borda')];
  pintar(el, '#FFFFFF');
  assert.deepEqual(classes(), [true, false]);
  pintar(el, '#000000');
  assert.deepEqual(classes(), [false, true]);
  pintar(el, null);
  assert.deepEqual(classes(), [false, false]);
  assert.equal(el.style.backgroundColor, '');
  pintar(el, 'estranha');
  assert.deepEqual(classes(), [false, false]);
});

test('servidor novo comeca na cor padrao, que esta na lista', () => {
  assert.ok(CORES.includes(COR_PADRAO));
  assert.equal(criarCores(document.createElement('div')).atual(), COR_PADRAO);
});
