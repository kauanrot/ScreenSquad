import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
Element.prototype.animate = undefined; // fecha na hora; a saida animada e de animacao.test

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { abrirSeletor } from '../renderer/js/seletor.js';

const FONTES = [
  { id: 'screen:0:0', nome: 'Tela 1', tipo: 'tela', miniatura: 'data:image/png;base64,AAAA' },
  { id: 'window:10:0', nome: 'Jogo', tipo: 'janela', miniatura: 'data:image/png;base64,BBBB' },
];

beforeEach(() => {
  document.body.innerHTML = '';
});

const modal = () => document.querySelector('.seletor');
const opcoes = () => [...document.querySelectorAll('.seletor .fonte')];
const caixaSom = () => document.querySelector('.seletor input[type="checkbox"]');
const botoesQualidade = () => [...document.querySelectorAll('.seletor .qualidade')];
const marcada = () => botoesQualidade().filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);
const textoUpload = () => document.querySelector('.seletor .upload').textContent;

test('mostra uma miniatura por fonte, na ordem recebida', () => {
  abrirSeletor(FONTES, false);
  assert.deepEqual(opcoes().map((o) => o.querySelector('.nome-fonte').textContent), ['Tela 1', 'Jogo']);
  assert.equal(opcoes()[1].querySelector('img').getAttribute('src'), 'data:image/png;base64,BBBB');
});

test('clicar numa miniatura devolve id e comSom da caixa', async () => {
  const p = abrirSeletor(FONTES, false);
  caixaSom().checked = true;
  opcoes()[1].click();
  assert.deepEqual(await p, { id: 'window:10:0', comSom: true, qualidade: '1080p30' });
});

test('a caixa comeca conforme somMarcado', () => {
  abrirSeletor(FONTES, true);
  assert.equal(caixaSom().checked, true);
  document.body.innerHTML = '';
  abrirSeletor(FONTES, false);
  assert.equal(caixaSom().checked, false);
});

test('Cancelar devolve null', async () => {
  const p = abrirSeletor(FONTES, false);
  document.querySelector('.seletor .cancelar').click();
  assert.equal(await p, null);
});

test('Esc devolve null', async () => {
  const p = abrirSeletor(FONTES, false);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(await p, null);
});

test('o modal sai do DOM depois de escolher ou cancelar', async () => {
  const p1 = abrirSeletor(FONTES, false);
  opcoes()[0].click();
  await p1;
  assert.equal(modal(), null);
  const p2 = abrirSeletor(FONTES, false);
  document.querySelector('.seletor .cancelar').click();
  await p2;
  assert.equal(modal(), null);
});

test('abre na hora com "Carregando" e mostra as fontes quando a promessa chega', async () => {
  let entregar;
  const fontesDepois = new Promise((r) => (entregar = r));
  const p = abrirSeletor(fontesDepois, false);
  assert.ok(modal());
  assert.equal(document.querySelector('.seletor .carregando').textContent, 'Carregando...');
  entregar(FONTES);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(document.querySelector('.seletor .carregando'), null);
  assert.equal(opcoes().length, 2);
  opcoes()[0].click();
  assert.deepEqual(await p, { id: 'screen:0:0', comSom: false, qualidade: '1080p30' });
});

test('cancelar enquanto carrega devolve null', async () => {
  const p = abrirSeletor(new Promise(() => {}), false);
  document.querySelector('.seletor .cancelar').click();
  assert.equal(await p, null);
});

test('se a promessa das fontes falhar rejeita e fecha', async () => {
  const p = abrirSeletor(Promise.reject(new Error('falhou')), false);
  await assert.rejects(p, /falhou/);
  assert.equal(modal(), null);
});

test('sem fontes mostra aviso e so deixa cancelar', async () => {
  const p = abrirSeletor([], false);
  assert.equal(opcoes().length, 0);
  assert.ok(document.querySelector('.seletor .vazio'));
  document.querySelector('.seletor .cancelar').click();
  assert.equal(await p, null);
});

test('mostra as quatro qualidades com a recebida marcada', () => {
  abrirSeletor(FONTES, false, '720p60');
  assert.deepEqual(botoesQualidade().map((b) => b.textContent), ['720p 30', '720p 60', '1080p 30', '1080p 60']);
  assert.deepEqual(marcada(), ['720p 60']);
  assert.equal(textoUpload(), 'Usa cerca de 4 Mbps de upload para cada amigo assistindo.');
});

test('sem qualidade ou com qualidade invalida marca 1080p 30', () => {
  abrirSeletor(FONTES, false);
  assert.deepEqual(marcada(), ['1080p 30']);
  document.body.innerHTML = '';
  abrirSeletor(FONTES, false, 'qualquer');
  assert.deepEqual(marcada(), ['1080p 30']);
});

test('clicar numa qualidade troca a marcada e o texto de upload', () => {
  abrirSeletor(FONTES, false);
  botoesQualidade()[3].click();
  assert.deepEqual(marcada(), ['1080p 60']);
  assert.equal(textoUpload(), 'Usa cerca de 8 Mbps de upload para cada amigo assistindo.');
});

test('clicar numa qualidade nao fecha o seletor', () => {
  abrirSeletor(FONTES, false);
  botoesQualidade()[0].click();
  assert.ok(modal());
});

test('a fonte clicada volta com a qualidade escolhida', async () => {
  const p = abrirSeletor(FONTES, false);
  botoesQualidade()[1].click();
  opcoes()[0].click();
  assert.deepEqual(await p, { id: 'screen:0:0', comSom: false, qualidade: '720p60' });
});

test('caixa do som explica o que vai junto', () => {
  abrirSeletor(FONTES, false);
  assert.equal(
    document.querySelector('.seletor .opcao-som').textContent.trim(),
    'Incluir som (janela: só o som do programa; tela inteira: som do PC)',
  );
});

test('telas e janelas aparecem em grupos separados', () => {
  abrirSeletor(FONTES, false);
  const grupos = [...document.querySelectorAll('.seletor .grupo-fontes')];
  assert.deepEqual(grupos.map((g) => g.querySelector('h3').textContent), ['Telas', 'Janelas']);
  assert.equal(grupos[0].querySelectorAll('.fonte').length, 1);
});

test('grupo sem nenhuma fonte nao aparece', () => {
  abrirSeletor([FONTES[0]], false);
  assert.deepEqual([...document.querySelectorAll('.seletor .grupo-fontes h3')].map((t) => t.textContent), ['Telas']);
});

test('titulo: o de sempre ou o da troca', () => {
  abrirSeletor(FONTES, false);
  assert.equal(document.querySelector('.seletor h2').textContent, 'O que você quer compartilhar?');
  document.body.innerHTML = '';
  abrirSeletor(FONTES, false, '1080p30', 'Trocar para qual tela?');
  assert.equal(document.querySelector('.seletor h2').textContent, 'Trocar para qual tela?');
});
