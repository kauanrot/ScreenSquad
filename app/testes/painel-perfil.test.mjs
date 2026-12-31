import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PainelPerfil } from '../renderer/js/painel-perfil.js';
import { CORES } from '../renderer/js/emblema.js';
import { esperar } from './falsos.mjs';

const html = readFileSync(new URL('../renderer/index.html', import.meta.url), 'utf8').match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/, '');
const $ = (id) => document.getElementById(id);
const FOTO = '/9j/AAAA';
let dados, salvos, telas, avisos, copiados, fechou, preparar, usarChave, painel, modos;

beforeEach(() => {
  document.body.innerHTML = html;
  dados = { nome: 'Ana', foto: null };
  [salvos, telas, avisos, copiados, fechou, modos] = [[], [], [], [], 0, []];
  preparar = async () => FOTO;
  usarChave = async () => {};
  painel = new PainelPerfil(document.body, {
    perfil: { dados: () => dados, chave: () => 'CHAVE', salvar: (d) => salvos.push(d), usarChave: (t) => usarChave(t) },
    preparar: (a) => preparar(a),
    copiar: async (t) => copiados.push(t),
    mostrar: (t) => telas.push(t),
    avisar: (m) => avisos.push(m),
    aoFechar: (modo) => {
      fechou++;
      modos.push(modo);
    },
  });
});

const enviar = (id) => $(id).dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));

test('primeira vez e editar mudam titulo e botao', () => {
  painel.abrir('primeira');
  assert.deepEqual([$('titulo-perfil').textContent, $('botao-salvar-perfil').textContent], ['Quem é você?', 'Entrar']);
  painel.abrir('editar');
  assert.deepEqual([$('titulo-perfil').textContent, $('botao-salvar-perfil').textContent], ['Editar perfil', 'Salvar']);
  assert.equal($('tela-perfil').dataset.modo, 'editar');
  assert.equal($('campo-apelido').value, 'Ana');
});

test('a inicial acompanha o que a pessoa digita', () => {
  painel.abrir('primeira');
  $('campo-apelido').value = ' bia';
  $('campo-apelido').dispatchEvent(new Event('input'));
  assert.equal($('avatar-perfil').textContent, 'B');
  assert.equal($('nome-previa').textContent, 'bia');
});

test('escolher foto mostra, muda o botao e so grava ao salvar', async () => {
  painel.abrir('editar');
  assert.equal($('botao-sem-foto').hidden, true);
  await painel._escolherFoto({});
  assert.ok($('avatar-perfil').querySelector('img'));
  assert.equal($('texto-foto').textContent, 'Trocar foto');
  assert.deepEqual(salvos, []);
  enviar('form-perfil');
  assert.deepEqual(salvos, [{ nome: 'Ana', foto: FOTO, cor: null }]);
  assert.equal(fechou, 1);
});

test('voltar nao grava; abrir de novo mostra o que estava salvo', async () => {
  painel.abrir('editar');
  await painel._escolherFoto({});
  $('campo-apelido').value = 'Outro';
  $('botao-voltar-perfil').click();
  assert.deepEqual(salvos, []);
  painel.abrir('editar');
  assert.equal($('campo-apelido').value, 'Ana');
  assert.equal($('avatar-perfil').textContent, 'A');
});

test('ficar sem foto', () => {
  dados = { nome: 'Ana', foto: FOTO };
  painel.abrir('editar');
  $('botao-sem-foto').click();
  assert.equal($('avatar-perfil').textContent, 'A');
  enviar('form-perfil');
  assert.deepEqual(salvos, [{ nome: 'Ana', foto: null, cor: null }]);
});

test('foto que nao abre avisa e mantem a atual', async () => {
  dados = { nome: 'Ana', foto: FOTO };
  painel.abrir('editar');
  preparar = async () => {
    throw new Error('foto_invalida');
  };
  await painel._escolherFoto({});
  assert.deepEqual(avisos, ['foto_invalida']);
  assert.ok($('avatar-perfil').querySelector('img'));
});

test('foto lenta que chega depois de sair ou de escolher outra nao vale', async () => {
  painel.abrir('editar');
  let soltar;
  preparar = () => new Promise((r) => (soltar = r));
  const lenta = painel._escolherFoto({});
  $('botao-voltar-perfil').click();
  painel.abrir('editar');
  soltar(FOTO);
  await lenta;
  assert.equal($('avatar-perfil').querySelector('img'), null);
});

test('nome so com espacos avisa e nao fecha', () => {
  painel.abrir('primeira');
  $('campo-apelido').value = '   ';
  enviar('form-perfil');
  assert.deepEqual([avisos, salvos, fechou], [['apelido_invalido'], [], 0]);
});

test('copiar chave copia sem mostrar a chave na tela', async () => {
  painel.abrir('editar');
  $('botao-copiar-chave').click();
  await esperar();
  assert.deepEqual(copiados, ['CHAVE']);
  assert.equal($('botao-copiar-chave').textContent, 'Chave copiada');
  assert.equal(document.body.innerHTML.includes('CHAVE'), false);
});

test('usar chave: certa fecha; errada avisa, mantem o texto e deixa tentar de novo', async () => {
  painel.abrir('primeira');
  $('botao-ja-uso').click();
  assert.equal(telas.at(-1), 'chave');
  assert.equal($('campo-chave').type, 'password'); // pode estar compartilhando a tela
  $('campo-chave').value = 'x';
  usarChave = async () => {
    throw new Error('chave_invalida');
  };
  enviar('form-chave');
  await esperar();
  assert.deepEqual([avisos, fechou, $('campo-chave').value, $('botao-usar-chave').disabled], [['chave_invalida'], 0, 'x', false]);
  usarChave = async () => {};
  enviar('form-chave');
  await esperar();
  assert.deepEqual([fechou, $('campo-chave').value], [1, '']);
});

test('dois envios seguidos da chave contam uma vez', async () => {
  let vezes = 0;
  usarChave = async () => void vezes++;
  painel.abrir('primeira');
  $('botao-ja-uso').click();
  enviar('form-chave');
  enviar('form-chave');
  await esperar();
  assert.equal(vezes, 1);
});

test('voltar da chave volta para a mesma tela', () => {
  painel.abrir('editar');
  $('botao-ja-uso').click();
  $('botao-voltar-chave').click();
  assert.equal(telas.at(-1), 'perfil');
  assert.equal($('tela-perfil').dataset.modo, 'editar');
});

test('cor: mostra a atual, pinta a previa e so grava ao salvar', () => {
  dados = { nome: 'Ana', foto: null, cor: CORES[1] };
  painel.abrir('editar');
  const botoes = $('cores-perfil').querySelectorAll('button');
  assert.equal(botoes[1].getAttribute('aria-pressed'), 'true');
  const antes = $('previa-perfil').style.backgroundColor;
  assert.ok(antes);
  botoes[4].click();
  assert.notEqual($('previa-perfil').style.backgroundColor, antes);
  assert.deepEqual(salvos, []);
  enviar('form-perfil');
  assert.equal(salvos[0].cor, CORES[4]);
  // quem nunca escolheu: nenhuma marcada e a previa sem cor
  dados = { nome: 'Ana', foto: null, cor: null };
  painel.abrir('editar');
  assert.equal($('cores-perfil').querySelector('[aria-pressed="true"]'), null);
  assert.equal($('previa-perfil').style.backgroundColor, '');
});

test('na sala abre por cima, sem trocar de tela; salvar e voltar fecham', () => {
  $('tela-perfil').hidden = true;
  painel.abrir('sala');
  assert.deepEqual([telas, painel.naSala, $('tela-perfil').dataset.modo], [[], true, 'sala']);
  $('campo-apelido').value = 'Bia';
  enviar('form-perfil');
  assert.deepEqual([painel.naSala, $('tela-perfil').hidden, salvos[0].nome, modos], [false, true, 'Bia', ['sala']]);
  painel.abrir('sala');
  $('botao-voltar-perfil').click();
  assert.deepEqual([painel.naSala, salvos.length], [false, 1]);
});

test('fechar na sala nao salva, e fora da sala nao faz nada', () => {
  painel.abrir('sala');
  painel.fecharNaSala();
  assert.deepEqual([painel.naSala, salvos, fechou], [false, [], 0]);
  painel.abrir('editar');
  $('tela-perfil').hidden = false;
  painel.fecharNaSala();
  assert.equal($('tela-perfil').hidden, false);
});
