import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Grade, escolherVisual, textoSelo } from '../renderer/js/grade.js';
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

// --- tela cheia ---

function gradeComTelaCheia() {
  const chamadas = { pedir: [], sair: 0 };
  const g = new Grade(el, (t) => new MediaStream(), {
    aoPedirTelaCheia: (id) => chamadas.pedir.push(id),
    aoSairTelaCheia: () => chamadas.sair++,
  });
  return { g, chamadas };
}

test('cada quadro tem um botao de tela cheia', () => {
  grade.adicionar('b', 'Bia', false);
  const botao = quadro('b').querySelector('.botao-tela-cheia');
  assert.ok(botao);
  assert.equal(botao.title, 'Tela cheia');
});

test('clicar no botao de tela cheia avisa com o id e nao amplia', () => {
  el.innerHTML = '';
  const { g, chamadas } = gradeComTelaCheia();
  g.adicionar('b', 'Bia', false);
  quadro('b').querySelector('.botao-tela-cheia').click();
  assert.deepEqual(chamadas.pedir, ['b']);
  assert.equal(g.ampliadoId, null);
});

test('sem callback o botao de tela cheia nao quebra', () => {
  grade.adicionar('b', 'Bia', false);
  quadro('b').querySelector('.botao-tela-cheia').click();
  assert.equal(grade.telaCheiaId, null);
});

test('entrarTelaCheia amplia o quadro e marca a grade', () => {
  grade.adicionar('a', 'Ana', true);
  grade.adicionar('b', 'Bia', false);
  grade.entrarTelaCheia('b');
  assert.equal(grade.telaCheiaId, 'b');
  assert.equal(grade.ampliadoId, 'b');
  assert.ok(el.classList.contains('tela-cheia'));
  assert.ok(quadro('b').classList.contains('ampliado'));
});

test('entrarTelaCheia com id que nao existe nao faz nada', () => {
  grade.entrarTelaCheia('x');
  assert.equal(grade.telaCheiaId, null);
  assert.ok(!el.classList.contains('tela-cheia'));
});

test('sairTelaCheia volta para a grade', () => {
  grade.adicionar('b', 'Bia', false);
  grade.entrarTelaCheia('b');
  grade.sairTelaCheia();
  assert.equal(grade.telaCheiaId, null);
  assert.equal(grade.ampliadoId, null);
  assert.ok(!el.classList.contains('tela-cheia'));
});

test('em tela cheia, clicar no quadro nao volta para a grade', () => {
  grade.adicionar('b', 'Bia', false);
  grade.entrarTelaCheia('b');
  quadro('b').click();
  assert.equal(grade.ampliadoId, 'b');
});

test('remover o quadro em tela cheia sai da tela cheia e avisa', () => {
  el.innerHTML = '';
  const { g, chamadas } = gradeComTelaCheia();
  g.adicionar('b', 'Bia', false);
  g.entrarTelaCheia('b');
  g.remover('b');
  assert.equal(g.telaCheiaId, null);
  assert.equal(chamadas.sair, 1);
});

test('remover outro quadro nao mexe na tela cheia', () => {
  el.innerHTML = '';
  const { g, chamadas } = gradeComTelaCheia();
  g.adicionar('b', 'Bia', false);
  g.adicionar('c', 'Caio', false);
  g.entrarTelaCheia('b');
  g.remover('c');
  assert.equal(g.telaCheiaId, 'b');
  assert.equal(chamadas.sair, 0);
});

test('mostrarSelo escreve e esconde o selo do quadro', () => {
  grade.adicionar('b', 'Bia', false);
  grade.mostrarSelo('b', 'Bia · 1080p 60');
  const selo = quadro('b').querySelector('.selo');
  assert.equal(selo.textContent, 'Bia · 1080p 60');
  assert.equal(selo.hidden, false);
  grade.mostrarSelo('b', null);
  assert.equal(selo.hidden, true);
});

test('mostrarSemConexao liga e desliga o aviso no quadro', () => {
  grade.adicionar('b', 'Bia', false);
  const aviso = quadro('b').querySelector('.sem-conexao');
  assert.equal(aviso.hidden, true);
  grade.mostrarSemConexao('b', true);
  assert.equal(aviso.hidden, false);
  grade.mostrarSemConexao('b', false);
  assert.equal(aviso.hidden, true);
  grade.mostrarSemConexao('x', true); // quem nao existe nao quebra
});

test('mostrarSelo de quem nao existe nao quebra', () => {
  grade.mostrarSelo('x', 'nada');
});

test('o video do quadro em tela cheia sumir sai da tela cheia e avisa', () => {
  el.innerHTML = '';
  const { g, chamadas } = gradeComTelaCheia();
  g.adicionar('b', 'Bia', false);
  g.mostrarVideo('b', trilhaFalsa('video'));
  g.entrarTelaCheia('b');
  g.mostrarVideo('b', null);
  assert.equal(g.telaCheiaId, null);
  assert.equal(chamadas.sair, 1);
});

test('trocar o video do quadro em tela cheia por outro nao sai', () => {
  el.innerHTML = '';
  const { g, chamadas } = gradeComTelaCheia();
  g.adicionar('b', 'Bia', false);
  g.mostrarVideo('b', trilhaFalsa('video'));
  g.entrarTelaCheia('b');
  g.mostrarVideo('b', trilhaFalsa('video'));
  assert.equal(g.telaCheiaId, 'b');
  assert.equal(chamadas.sair, 0);
});

test('textoSelo mostra apelido e qualidade de quem compartilha a tela', () => {
  assert.equal(textoSelo('Caio', { tela: true, qualidade: '1080p60' }), 'Caio · 1080p 60');
});

test('textoSelo sem tela ligada e null', () => {
  assert.equal(textoSelo('Caio', { tela: false, qualidade: '1080p60' }), null);
  assert.equal(textoSelo('Caio', {}), null);
});

test('textoSelo com tela de versao antiga (sem qualidade) mostra so o apelido', () => {
  assert.equal(textoSelo('Caio', { tela: true }), 'Caio');
  assert.equal(textoSelo('Caio', { tela: true, qualidade: 'xyz' }), 'Caio');
});

// --- volume de cada amigo ---

const botaoVolume = (id) => quadro(id).querySelector('.botao-volume');
const painelVolume = (id) => quadro(id).querySelector('.painel-volume');
const controle = (id, tipo) => quadro(id).querySelector(`.linha-volume[data-volume="${tipo}"] input`);
const valor = (id, tipo) => quadro(id).querySelector(`.linha-volume[data-volume="${tipo}"] .valor-volume`).textContent;

test('quadro de amigo tem botao de volume; o proprio nao', () => {
  grade.adicionar('a', 'Ana', true);
  grade.adicionar('b', 'Bia', false);
  assert.equal(quadro('a').querySelector('.botao-volume'), null);
  assert.ok(botaoVolume('b'));
});

test('painel de volume tem Voz e Som da tela, comecando em 100%', () => {
  grade.adicionar('b', 'Bia', false);
  assert.deepEqual(
    [...painelVolume('b').querySelectorAll('.nome-volume')].map((n) => n.textContent),
    ['Voz', 'Som da tela'],
  );
  assert.equal(controle('b', 'voz').value, '100');
  assert.equal(valor('b', 'tela'), '100%');
});

test('botao de volume abre e fecha o painel sem ampliar o quadro', () => {
  grade.adicionar('b', 'Bia', false);
  assert.equal(painelVolume('b').hidden, true);
  botaoVolume('b').click();
  assert.equal(painelVolume('b').hidden, false);
  assert.equal(grade.ampliadoId, null);
  botaoVolume('b').click();
  assert.equal(painelVolume('b').hidden, true);
});

test('clicar dentro do painel nao amplia o quadro', () => {
  grade.adicionar('b', 'Bia', false);
  botaoVolume('b').click();
  painelVolume('b').click();
  assert.equal(grade.ampliadoId, null);
});

test('painel fecha quando o mouse sai do quadro', () => {
  grade.adicionar('b', 'Bia', false);
  botaoVolume('b').click();
  quadro('b').dispatchEvent(new MouseEvent('mouseleave'));
  assert.equal(painelVolume('b').hidden, true);
});

test('mexer no controle avisa o volume de 0 a 1 e atualiza o texto', () => {
  const mudancas = [];
  document.body.innerHTML = '<div id="grade"></div>';
  el = document.getElementById('grade');
  grade = new Grade(el, () => new MediaStream(), { aoMudarVolume: (...a) => mudancas.push(a) });
  grade.adicionar('b', 'Bia', false);
  controle('b', 'tela').value = '40';
  controle('b', 'tela').dispatchEvent(new Event('input'));
  assert.deepEqual(mudancas, [['b', 'tela', 0.4]]);
  assert.equal(valor('b', 'tela'), '40%');
});

test('mostrarVolume poe os controles no volume salvo', () => {
  grade.adicionar('b', 'Bia', false);
  grade.mostrarVolume('b', { voz: 0.3, tela: 0 });
  assert.equal(controle('b', 'voz').value, '30');
  assert.equal(valor('b', 'voz'), '30%');
  assert.equal(valor('b', 'tela'), 'Mudo');
});

test('mostrarVolume de quem nao existe nao quebra', () => {
  grade.mostrarVolume('x', { voz: 0.3, tela: 0 });
});

// --- destaque de quem fala ---

test('mostrarFalando acende e apaga a borda do quadro', () => {
  grade.adicionar('b', 'Bia', false);
  grade.mostrarFalando('b', true);
  assert.equal(quadro('b').classList.contains('falando'), true);
  grade.mostrarFalando('b', false);
  assert.equal(quadro('b').classList.contains('falando'), false);
});

test('mostrarFalando de quem nao existe nao quebra', () => {
  grade.mostrarFalando('x', true);
});
