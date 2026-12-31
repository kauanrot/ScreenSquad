import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Grade, escolherVisual, textoSelo, mostrandoTela, textoLegenda, textoFalando } from '../renderer/js/grade.js';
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

test('quadro local mostra "(você)" e tem o video mudo', () => {
  grade.adicionar('a', 'Ana', true);
  assert.equal(quadro('a').querySelector('.nome').textContent, 'Ana (você)');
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

test('textoSelo mostra que e ao vivo e a qualidade de quem compartilha a tela', () => {
  assert.equal(textoSelo({ tela: true, qualidade: '1080p60' }), 'Ao vivo, 1080p 60');
});

test('textoSelo sem tela ligada e null', () => {
  assert.equal(textoSelo({ tela: false, qualidade: '1080p60' }), null);
  assert.equal(textoSelo({}), null);
});

test('textoSelo com tela de versao antiga (sem qualidade) mostra so Ao vivo', () => {
  assert.equal(textoSelo({ tela: true }), 'Ao vivo');
  assert.equal(textoSelo({ tela: true, qualidade: 'xyz' }), 'Ao vivo');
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

// --- palco: a imagem grande, com as miniaturas embaixo ---

const palco = () => el.querySelector('.palco');

function comAvisos() {
  el.innerHTML = '';
  const chamadas = { grande: [], sair: 0 };
  const g = new Grade(el, () => new MediaStream(), {
    aoMudarGrande: (id) => chamadas.grande.push(id),
    aoSairTelaCheia: () => chamadas.sair++,
  });
  for (const [id, nome, local] of [['a', 'Ana', true], ['b', 'Bia', false], ['c', 'Caio', false]]) g.adicionar(id, nome, local);
  return { g, chamadas };
}
const compartilhar = (g, id) => {
  const t = trilhaFalsa('video');
  g.mostrarVideo(id, t);
  g.mostrarTela(id, true);
};
const parar = (g, id, camera = null) => {
  g.mostrarVideo(id, camera);
  g.mostrarTela(id, false);
};

test('sem ninguem grande o palco fica escondido', () => {
  grade.adicionar('b', 'Bia', false);
  assert.equal(palco().hidden, true);
});

test('ampliar mostra no palco o mesmo video do quadro, sempre mudo', () => {
  grade.adicionar('b', 'Bia', false);
  grade.mostrarVideo('b', trilhaFalsa('video'));
  grade.ampliar('b');
  assert.equal(palco().hidden, false);
  const video = palco().querySelector('video');
  assert.equal(video.srcObject, quadro('b').querySelector('video').srcObject);
  assert.equal(video.muted, true);
  assert.equal(video.hidden, false);
  assert.equal(streamsCriados.length, 1);
});

test('ampliar quem esta sem video mostra a inicial no palco', () => {
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('b');
  assert.equal(palco().querySelector('video').hidden, true);
  assert.equal(palco().querySelector('.inicial').hidden, false);
  assert.equal(palco().querySelector('.inicial').textContent, 'B');
});

test('o palco acompanha a troca do video e solta o antigo ao voltar para a grade', () => {
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('b');
  grade.mostrarVideo('b', trilhaFalsa('video'));
  assert.equal(palco().querySelector('video').hidden, false);
  grade.ampliar(null);
  assert.equal(palco().querySelector('video').srcObject, null);
});

test('clicar no palco volta para a grade; em tela cheia nao', () => {
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('b');
  palco().click();
  assert.equal(grade.ampliadoId, null);
  grade.entrarTelaCheia('b');
  palco().click();
  assert.equal(grade.ampliadoId, 'b');
});

test('o palco nao entra na ordem nem na conta dos quadros', () => {
  grade.adicionar('a', 'Ana', true);
  grade.adicionar('b', 'Bia', false);
  assert.deepEqual([...el.children].map((f) => f.dataset.id ?? 'palco'), ['a', 'b', 'palco']);
  assert.equal(el.dataset.quantidade, '2');
});

test('amigo que compartilha a tela fica grande sozinho; a minha tela nao', () => {
  const { g, chamadas } = comAvisos();
  compartilhar(g, 'a');
  assert.equal(g.ampliadoId, null);
  compartilhar(g, 'b');
  assert.equal(g.ampliadoId, 'b');
  assert.deepEqual(chamadas.grande, ['b']);
});

test('a segunda tela nao tira a primeira', () => {
  const { g } = comAvisos();
  compartilhar(g, 'b');
  compartilhar(g, 'c');
  assert.equal(g.ampliadoId, 'b');
});

test('tela nova toma o lugar de uma camera ampliada, menos em tela cheia', () => {
  const { g } = comAvisos();
  g.ampliar('c');
  compartilhar(g, 'b');
  assert.equal(g.ampliadoId, 'b');
  parar(g, 'b');
  g.entrarTelaCheia('c');
  compartilhar(g, 'b');
  assert.equal(g.ampliadoId, 'c');
});

test('avisar de novo que a tela esta ligada nao desfaz a escolha de voltar para a grade', () => {
  const { g } = comAvisos();
  compartilhar(g, 'b');
  g.ampliar(null);
  g.mostrarTela('b', true);
  assert.equal(g.ampliadoId, null);
});

test('a tela grande para: vai para a outra tela, ou para a grade', () => {
  const { g } = comAvisos();
  compartilhar(g, 'b');
  compartilhar(g, 'c');
  parar(g, 'b');
  assert.equal(g.ampliadoId, 'c');
  parar(g, 'c', trilhaFalsa('video')); // parou a tela com a camera ligada
  assert.equal(g.ampliadoId, null);
});

test('a pessoa que estava grande sai: vai para a outra tela', () => {
  const { g } = comAvisos();
  compartilhar(g, 'b');
  compartilhar(g, 'c');
  g.remover('b');
  assert.equal(g.ampliadoId, 'c');
  assert.equal(palco().hidden, false);
});

test('parar uma tela que nao esta grande nao mexe na grande', () => {
  const { g } = comAvisos();
  compartilhar(g, 'b');
  compartilhar(g, 'c');
  parar(g, 'c');
  assert.equal(g.ampliadoId, 'b');
});

test('em tela cheia, a tela que para ou sai da lugar a outra sem sair da tela cheia', () => {
  const { g, chamadas } = comAvisos();
  compartilhar(g, 'b');
  compartilhar(g, 'c');
  g.entrarTelaCheia('b');
  parar(g, 'b');
  assert.equal(g.telaCheiaId, 'c');
  compartilhar(g, 'b');
  g.remover('c');
  assert.equal(g.telaCheiaId, 'b');
  assert.equal(chamadas.sair, 0);
  parar(g, 'b');
  assert.equal(g.telaCheiaId, null);
  assert.equal(chamadas.sair, 1);
});

test('em tela cheia, parar a tela com a camera ligada continua nela', () => {
  const { g, chamadas } = comAvisos();
  compartilhar(g, 'b');
  g.entrarTelaCheia('b');
  parar(g, 'b', trilhaFalsa('video'));
  assert.equal(g.telaCheiaId, 'b');
  assert.equal(chamadas.sair, 0);
});

test('em tela cheia, clicar na miniatura de outro troca a imagem', () => {
  const { g } = comAvisos();
  g.entrarTelaCheia('b');
  quadro('c').click();
  assert.equal(g.telaCheiaId, 'c');
  assert.equal(g.ampliadoId, 'c');
});

test('mostrarTela de quem nao existe nao quebra', () => {
  grade.mostrarTela('x', true);
  assert.equal(grade.ampliadoId, null);
});

test('alvoTelaCheia: o grande, senao a tela de um amigo, senao quem tem video', () => {
  const { g } = comAvisos();
  assert.equal(g.alvoTelaCheia(), null);
  g.mostrarVideo('c', trilhaFalsa('video'));
  assert.equal(g.alvoTelaCheia(), 'c');
  compartilhar(g, 'b');
  g.ampliar(null);
  assert.equal(g.alvoTelaCheia(), 'b');
  g.ampliar('a');
  assert.equal(g.alvoTelaCheia(), 'a');
});

test('sem conexao com quem esta grande aparece no palco', () => {
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('b');
  const aviso = palco().querySelector('.sem-conexao');
  assert.equal(aviso.hidden, true);
  grade.mostrarSemConexao('b', true);
  assert.equal(aviso.hidden, false);
  grade.ampliar(null);
  grade.mostrarSemConexao('b', false);
  grade.ampliar('b');
  assert.equal(aviso.hidden, true);
});

test('quadro abre com Enter e espaco, pelo teclado', () => {
  grade.adicionar('b', 'Bia', false);
  assert.equal(quadro('b').tabIndex, 0);
  quadro('b').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.equal(grade.ampliadoId, 'b');
  quadro('b').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  assert.equal(grade.ampliadoId, null);
});

test('Enter no botao de tela cheia do quadro nao amplia', () => {
  grade.adicionar('b', 'Bia', false);
  quadro('b').querySelector('.botao-tela-cheia').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.equal(grade.ampliadoId, null);
});

test('a inicial aceita emoji e apelido vazio', () => {
  grade.adicionar('b', '\u{1F60E} Bia', false);
  grade.adicionar('c', '', false);
  assert.equal(quadro('b').querySelector('.inicial').textContent, '\u{1F60E}');
  assert.equal(quadro('c').querySelector('.inicial').textContent, '?');
});

test('mostrandoTela so com a tela ligada e a trilha presente', () => {
  assert.equal(mostrandoTela({ tela: true }, { tela: trilhaFalsa('video') }), true);
  assert.equal(mostrandoTela({ tela: true }, {}), false);
  assert.equal(mostrandoTela({ tela: false }, { tela: trilhaFalsa('video') }), false);
  assert.equal(mostrandoTela(), false);
});

test('textoLegenda diz de quem e a imagem grande', () => {
  assert.equal(textoLegenda('Caio', { tela: true, qualidade: '1080p60' }), 'Tela de Caio, 1080p 60');
  assert.equal(textoLegenda('Caio', { tela: true }), 'Tela de Caio');
  assert.equal(textoLegenda('Caio', { camera: true }), 'Câmera de Caio');
  assert.equal(textoLegenda('Caio', {}), 'Caio');
  assert.equal(textoLegenda('Ana', { tela: true, qualidade: '720p30' }, true), 'Sua tela, 720p 30');
  assert.equal(textoLegenda('Ana', { camera: true }, true), 'Sua câmera');
});

test('textoFalando junta os nomes de quem fala', () => {
  assert.equal(textoFalando([]), null);
  assert.equal(textoFalando(['Caio']), 'Caio');
  assert.equal(textoFalando(['Caio', 'Bia']), 'Caio e Bia');
  assert.equal(textoFalando(['Caio', 'Bia', 'Duda']), 'Caio, Bia e Duda');
});

test('foto do perfil aparece no quadro e no palco; tirar volta a inicial', () => {
  grade.adicionar('b', 'Bia', false);
  grade.ampliar('b');
  grade.mostrarFoto('b', '/9j/AAAA');
  for (const onde of [quadro('b'), palco()]) assert.ok(onde.querySelector('.inicial img'));
  grade.mostrarFoto('b', null);
  for (const onde of [quadro('b'), palco()]) assert.equal(onde.querySelector('.inicial').textContent, 'B');
  grade.mostrarFoto('ninguem', null);
});

test('mudarNome troca o nome e o rotulo da tela cheia, sem perder o "(você)"', () => {
  grade.adicionar('a', 'Caio', true);
  grade.adicionar('b', 'Caio', false);
  grade.mudarNome('a', 'Caio #AAAA');
  grade.mudarNome('b', 'Caio #BBBB');
  grade.mudarNome('ninguem', 'x');
  assert.equal(quadro('a').querySelector('.nome').textContent, 'Caio #AAAA (você)');
  assert.equal(quadro('b').querySelector('.nome').textContent, 'Caio #BBBB');
  assert.equal(quadro('b').querySelector('.botao-tela-cheia').getAttribute('aria-label'), 'Tela cheia: Caio #BBBB');
});

test('ficar grande e voltar anima; trocar a imagem grande e so um toque; tela cheia e na hora', () => {
  const elemento = document.createElement('main');
  document.body.append(elemento);
  const grade = new Grade(elemento, () => ({}));
  const feitas = [];
  const original = [Element.prototype.animate, Element.prototype.getBoundingClientRect];
  Element.prototype.animate = function () {
    feitas.push(this.className.split(' ')[0]);
    return { cancel() {} };
  };
  // quadro grande na grade e pequeno embaixo; o palco ocupa tudo
  Element.prototype.getBoundingClientRect = function () {
    const lado = this.className.startsWith('palco') ? 900 : elemento.classList.contains('tem-ampliado') ? 100 : 400;
    return { left: 0, top: 0, width: lado, height: lado };
  };
  try {
    grade.adicionar('a', 'Ana', true);
    grade.adicionar('b', 'Bia', false);
    feitas.length = 0;
    grade.ampliar('b');
    assert.deepEqual(feitas.sort(), ['palco', 'quadro', 'quadro']);
    feitas.length = 0;
    grade.ampliar('a');
    assert.deepEqual(feitas, ['palco']);
    feitas.length = 0;
    grade.ampliar(null);
    assert.deepEqual(feitas, ['quadro', 'quadro']);
    feitas.length = 0;
    grade.entrarTelaCheia('b');
    grade.sairTelaCheia();
    assert.deepEqual(feitas, []);
  } finally {
    [Element.prototype.animate, Element.prototype.getBoundingClientRect] = original;
    elemento.remove();
  }
});

test('cor da pessoa no fundo do quadro; sem cor volta ao cinza', () => {
  const grade = new Grade(document.createElement('main'), () => ({}));
  grade.adicionar('a', 'Ana', false);
  const { quadro } = grade.quadros.get('a');
  grade.mostrarCor('a', '#5F7A66');
  assert.ok(quadro.style.backgroundColor);
  grade.mostrarCor('a', null);
  assert.equal(quadro.style.backgroundColor, '');
  grade.mostrarCor('ninguem', '#5F7A66');
});

test('quem esta grande nao repete a imagem no quadrinho: fica a foto com a cor', () => {
  const css = readFileSync(new URL('../renderer/estilo.css', import.meta.url), 'utf8');
  assert.match(css, /\.quadro\.ampliado video \{ display: none; \}/);
  assert.match(css, /\.quadro\.com-video:not\(\.ampliado\) \.inicial \{ display: none; \}/);
});

test('a cor do quadro e da previa escurece nas pontas', () => {
  const css = readFileSync(new URL('../renderer/estilo.css', import.meta.url), 'utf8');
  assert.match(css, /\.quadro, \.previa \{ background-image: var\(--pontas\); \}/);
  assert.match(css, /--pontas: radial-gradient\(/);
});

test('mudarApelido troca a inicial de quem nao tem foto', () => {
  const grade = new Grade(document.createElement('main'), () => ({}));
  grade.adicionar('a', 'Ana', false);
  grade.mudarApelido('a', 'Zeca');
  grade.mostrarFoto('a', null);
  assert.equal(grade.quadros.get('a').quadro.querySelector('.inicial').textContent, 'Z');
  grade.mudarApelido('ninguem', 'Zeca');
});

test('sala sem desfoque ao vivo: pesaria em cima do video e do jogo', () => {
  const css = readFileSync(new URL('../renderer/estilo.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const comDesfoque = [...css.matchAll(/([^{}]+)\{[^{}]*blur\([^{}]*\}/g)].map((m) => m[1].trim());
  assert.deepEqual(comDesfoque, ['.cartao']); // so as telas de entrada
});
