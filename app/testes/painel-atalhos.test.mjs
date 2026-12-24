import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
Element.prototype.animate = undefined; // fecha na hora; a saida animada e de animacao.test

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { abrirPainelAtalhos } from '../renderer/js/painel-atalhos.js';

const VAZIO = { mutar: null, falar: null, tela: null };
const V = { tecla: 0x56, ctrl: false, shift: false, alt: false, nome: 'V' };
const TELAS = [
  { id: 'screen:1:0', nome: 'x', tipo: 'tela' },
  { id: 'screen:2:0', nome: 'y', tipo: 'tela' },
];

beforeEach(() => {
  document.body.innerHTML = '';
});

const linha = (nome) => document.querySelector(`.painel-atalhos [data-atalho="${nome}"]`);
const texto = (nome) => linha(nome).querySelector('.tecla-atalho').textContent;
const definir = (nome) => linha(nome).querySelector('.definir').click();
const limpar = (nome) => linha(nome).querySelector('.limpar');
const teclar = (code, key, extra = {}) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true, ...extra }));
const pronto = () => document.querySelector('.painel-atalhos .pronto').click();
const botoesTela = () => [...document.querySelectorAll('.painel-atalhos .tela-atalho')];
const telaMarcada = () => botoesTela().filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);

test('mostra as tres linhas com o atalho de cada uma', () => {
  abrirPainelAtalhos({ atalhos: { ...VAZIO, falar: V }, telas: TELAS, telaPadrao: 0 });
  assert.deepEqual(
    [...document.querySelectorAll('.painel-atalhos .rotulo-atalho')].map((r) => r.textContent),
    ['Mutar microfone', 'Apertar para falar', 'Compartilhar tela'],
  );
  assert.equal(texto('mutar'), 'Nenhum');
  assert.equal(texto('falar'), 'V');
});

test('Limpar fica desligado quando nao ha atalho', () => {
  abrirPainelAtalhos({ atalhos: { ...VAZIO, falar: V }, telas: TELAS, telaPadrao: 0 });
  assert.equal(limpar('mutar').disabled, true);
  assert.equal(limpar('falar').disabled, false);
});

test('Definir e apertar Ctrl+Shift+M grava o atalho', async () => {
  const p = abrirPainelAtalhos({ atalhos: VAZIO, telas: TELAS, telaPadrao: 0 });
  definir('mutar');
  assert.equal(texto('mutar'), 'Aperte a tecla...');
  teclar('KeyM', 'M', { ctrlKey: true, shiftKey: true });
  assert.equal(texto('mutar'), 'Ctrl + Shift + M');
  pronto();
  assert.deepEqual((await p).atalhos.mutar, { tecla: 0x4d, ctrl: true, shift: true, alt: false, nome: 'M' });
});

test('so um modificador continua esperando a outra tecla', () => {
  abrirPainelAtalhos({ atalhos: VAZIO, telas: TELAS, telaPadrao: 0 });
  definir('mutar');
  teclar('ControlLeft', 'Control', { ctrlKey: true });
  assert.equal(texto('mutar'), 'Aperte a tecla...');
});

test('Esc enquanto define cancela sem fechar o painel', () => {
  abrirPainelAtalhos({ atalhos: { ...VAZIO, falar: V }, telas: TELAS, telaPadrao: 0 });
  definir('falar');
  teclar('Escape', 'Escape');
  assert.equal(texto('falar'), 'V');
  assert.ok(document.querySelector('.painel-atalhos'));
});

test('botao lateral do mouse grava o atalho', async () => {
  const p = abrirPainelAtalhos({ atalhos: VAZIO, telas: TELAS, telaPadrao: 0 });
  definir('falar');
  document.dispatchEvent(new MouseEvent('mousedown', { button: 3, bubbles: true, cancelable: true }));
  assert.equal(texto('falar'), 'Mouse 4');
  pronto();
  assert.equal((await p).atalhos.falar.tecla, 0x05);
});

test('clique comum do mouse nao vira atalho', () => {
  abrirPainelAtalhos({ atalhos: VAZIO, telas: TELAS, telaPadrao: 0 });
  definir('falar');
  document.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  assert.equal(texto('falar'), 'Aperte a tecla...');
});

test('Limpar apaga o atalho', async () => {
  const p = abrirPainelAtalhos({ atalhos: { ...VAZIO, falar: V }, telas: TELAS, telaPadrao: 0 });
  limpar('falar').click();
  assert.equal(texto('falar'), 'Nenhum');
  pronto();
  assert.equal((await p).atalhos.falar, null);
});

test('a mesma tecla em outro atalho sai de la', async () => {
  const p = abrirPainelAtalhos({ atalhos: { ...VAZIO, falar: V }, telas: TELAS, telaPadrao: 0 });
  definir('mutar');
  teclar('KeyV', 'v');
  assert.equal(texto('falar'), 'Nenhum');
  assert.equal(texto('mutar'), 'V');
  pronto();
  const { atalhos } = await p;
  assert.equal(atalhos.falar, null);
  assert.equal(atalhos.mutar.tecla, 0x56);
});

test('telas viram Tela 1, Tela 2 e comecam na escolhida', async () => {
  const p = abrirPainelAtalhos({ atalhos: VAZIO, telas: Promise.resolve(TELAS), telaPadrao: 1 });
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(botoesTela().map((b) => b.textContent), ['Tela 1', 'Tela 2']);
  assert.deepEqual(telaMarcada(), ['Tela 2']);
  botoesTela()[0].click();
  assert.deepEqual(telaMarcada(), ['Tela 1']);
  pronto();
  assert.equal((await p).telaPadrao, 0);
});

test('sem telas listadas fica so a Tela 1', () => {
  abrirPainelAtalhos({ atalhos: VAZIO, telas: [], telaPadrao: 3 });
  assert.deepEqual(botoesTela().map((b) => b.textContent), ['Tela 1']);
});

test('Esc fora de definir fecha o painel e devolve o que mudou', async () => {
  const p = abrirPainelAtalhos({ atalhos: { ...VAZIO, falar: V }, telas: TELAS, telaPadrao: 0 });
  limpar('falar').click();
  teclar('Escape', 'Escape');
  assert.deepEqual(await p, { atalhos: VAZIO, telaPadrao: 0 });
  assert.equal(document.querySelector('.painel-atalhos'), null);
});

test('nao mexe nos atalhos recebidos', async () => {
  const atalhos = { ...VAZIO, falar: V };
  const p = abrirPainelAtalhos({ atalhos, telas: TELAS, telaPadrao: 0 });
  limpar('falar').click();
  pronto();
  await p;
  assert.equal(atalhos.falar, V);
});

test('enquanto a lista de telas carrega, fechar mantem a tela salva', async () => {
  const p = abrirPainelAtalhos({ atalhos: VAZIO, telas: new Promise(() => {}), telaPadrao: 1 });
  assert.equal(botoesTela()[0].disabled, true);
  pronto();
  assert.equal((await p).telaPadrao, 1);
});

test('se a lista de telas falhar, a tela salva continua', async () => {
  const p = abrirPainelAtalhos({ atalhos: VAZIO, telas: Promise.reject(new Error('x')), telaPadrao: 1 });
  await new Promise((r) => setTimeout(r, 0));
  pronto();
  assert.equal((await p).telaPadrao, 1);
});

test('cada atalho explica o que faz', () => {
  abrirPainelAtalhos({ atalhos: VAZIO, telas: TELAS, telaPadrao: 0 });
  assert.equal(linha('falar').querySelector('.explica-atalho').textContent, 'Abre só enquanto você segura');
});
