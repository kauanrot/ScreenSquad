import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Grade, escolherVisual } from '../renderer/js/grade.js';
import { trilhaFalsa } from './falsos.mjs';

let el;
let grade;
let streamsCriados;

beforeEach(() => {
  document.body.innerHTML = '<div id="grade"></div>';
  el = document.getElementById('grade');
  streamsCriados = [];
  grade = new Grade(el, (trilhas) => {
    const s = new MediaStream(); // o do happy-dom; guarda as trilhas falsas ao lado
    s.trilhas = trilhas;
    streamsCriados.push(s);
    return s;
  });
});

const quadro = (id) => el.querySelector(`[data-id="${id}"]`);

test('adicionar cria um quadro com data-id e o apelido', () => {
  grade.adicionar('b', 'Bia', false);
  assert.ok(quadro('b'));
  assert.equal(quadro('b').querySelector('.nome').textContent, 'Bia');
});

test('quadro local mostra "(voce)" e tem o video mudo', () => {
  grade.adicionar('a', 'Ana', true);
  assert.equal(quadro('a').querySelector('.nome').textContent, 'Ana (voce)');
  assert.equal(quadro('a').querySelector('video').muted, true);
});

test('adicionar o mesmo id duas vezes nao duplica', () => {
  grade.adicionar('b', 'Bia', false);
  grade.adicionar('b', 'Bia', false);
  assert.equal(el.querySelectorAll('[data-id="b"]').length, 1);
});

test('remover tira o quadro', () => {
  grade.adicionar('b', 'Bia', false);
  grade.remover('b');
  assert.equal(quadro('b'), null);
});

test('mostrarVideo com trilha mostra o video, com null mostra o apelido', () => {
  grade.adicionar('b', 'Bia', false);
  const t = trilhaFalsa('video');
  grade.mostrarVideo('b', t);
  const video = quadro('b').querySelector('video');
  assert.equal(video.hidden, false);
  assert.deepEqual(video.srcObject.trilhas, [t]);
  assert.equal(quadro('b').classList.contains('com-video'), true);

  grade.mostrarVideo('b', null);
  assert.equal(video.hidden, true);
  assert.equal(video.srcObject, null);
  assert.equal(quadro('b').classList.contains('com-video'), false);
});

test('mostrarVideo com a mesma trilha nao recria o stream', () => {
  grade.adicionar('b', 'Bia', false);
  const t = trilhaFalsa('video');
  grade.mostrarVideo('b', t);
  grade.mostrarVideo('b', t);
  assert.equal(streamsCriados.length, 1);
});

test('mostrarVideo de id desconhecido nao lanca', () => {
  assert.doesNotThrow(() => grade.mostrarVideo('ninguem', trilhaFalsa('video')));
});

test('mostrarMicDesligado liga e desliga o icone', () => {
  grade.adicionar('b', 'Bia', false);
  grade.mostrarMicDesligado('b', true);
  assert.equal(quadro('b').querySelector('.mic-desligado').hidden, false);
  grade.mostrarMicDesligado('b', false);
  assert.equal(quadro('b').querySelector('.mic-desligado').hidden, true);
});

test('data-quantidade acompanha quantos quadros existem', () => {
  assert.equal(el.dataset.quantidade, '0');
  grade.adicionar('a', 'Ana', true);
  assert.equal(el.dataset.quantidade, '1');
  grade.adicionar('b', 'Bia', false);
  grade.adicionar('c', 'Caio', false);
  assert.equal(el.dataset.quantidade, '3');
  grade.remover('b');
  assert.equal(el.dataset.quantidade, '2');
});

test('clicar num quadro amplia ele', () => {
  grade.adicionar('a', 'Ana', true);
  grade.adicionar('b', 'Bia', false);
  quadro('b').click();
  assert.equal(quadro('b').classList.contains('ampliado'), true);
  assert.equal(el.classList.contains('tem-ampliado'), true);
  assert.equal(quadro('a').classList.contains('ampliado'), false);
});

test('clicar no quadro ampliado volta para a grade', () => {
  grade.adicionar('b', 'Bia', false);
  quadro('b').click();
  quadro('b').click();
  assert.equal(quadro('b').classList.contains('ampliado'), false);
  assert.equal(el.classList.contains('tem-ampliado'), false);
});

test('ampliar outro quadro tira o ampliado do anterior', () => {
  grade.adicionar('a', 'Ana', true);
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('a');
  grade.ampliar('b');
  assert.equal(quadro('a').classList.contains('ampliado'), false);
  assert.equal(quadro('b').classList.contains('ampliado'), true);
});

test('ampliar(null) volta para a grade', () => {
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('b');
  grade.ampliar(null);
  assert.equal(el.classList.contains('tem-ampliado'), false);
  assert.equal(el.querySelectorAll('.ampliado').length, 0);
});

test('remover o quadro ampliado volta para a grade', () => {
  grade.adicionar('a', 'Ana', true);
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('b');
  grade.remover('b');
  assert.equal(el.classList.contains('tem-ampliado'), false);
});

test('ampliar id desconhecido volta para a grade', () => {
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('b');
  grade.ampliar('ninguem');
  assert.equal(el.classList.contains('tem-ampliado'), false);
});

test('escolherVisual prefere tela, depois camera, depois null', () => {
  const tela = trilhaFalsa('video');
  const camera = trilhaFalsa('video');
  const trilhas = { tela, camera };
  assert.equal(escolherVisual({ tela: true, camera: true }, trilhas), tela);
  assert.equal(escolherVisual({ tela: false, camera: true }, trilhas), camera);
  assert.equal(escolherVisual({ tela: false, camera: false }, trilhas), null);
});

test('escolherVisual devolve null se a camera esta ligada mas a trilha ainda nao chegou', () => {
  assert.equal(escolherVisual({ camera: true }, {}), null);
});

test('escolherVisual sem estado devolve null', () => {
  assert.equal(escolherVisual(undefined, { camera: trilhaFalsa('video') }), null);
});
