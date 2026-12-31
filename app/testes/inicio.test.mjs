import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TelaCriar, TelaInicio } from '../renderer/js/inicio.js';
import { CORES } from '../renderer/js/emblema.js';

const html = readFileSync(new URL('../renderer/index.html', import.meta.url), 'utf8').match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/, '');
const $ = (id) => document.getElementById(id);
const visivel = (id) => !$(id).closest('[hidden]');
const membro = (perfil, nome, dentro = false) => ({ perfil, nome, foto: 0, dentro });
const S = { id: 'S1', nome: 'Bairro', cor: CORES[1], dono: 'ana', codigo: 'AAAAA-BBBBB', membros: [membro('ana', 'Ana'), membro('bia', 'Bia', true), membro('caio', 'Caio', true)] };
let chamadas, tela;
const enviar = (id) => $(id).dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));

beforeEach(() => {
  document.body.innerHTML = html;
  $('tela-inicio').hidden = false;
  chamadas = [];
  const anotar = (nome) => (...a) => chamadas.push([nome, ...a]);
  tela = new TelaInicio(document.body, {
    aoEntrar: anotar('entrar'), aoCriar: anotar('criar'), aoUsarCodigo: anotar('codigo'),
    aoEditar: anotar('editar'), aoSair: anotar('sair'), aoDonoTrocar: anotar('dono-trocar'), fotoDe: () => null,
  });
});

test('ainda sem saber: nem criar nem entrar, so o aviso', () => {
  tela.mostrar({ servidor: undefined, eu: null, ligada: null });
  assert.equal(visivel('bloco-sem-servidor') || visivel('bloco-servidor'), false);
  assert.equal($('estado-conexao').textContent, 'Conectando...');
  tela.mostrar({ servidor: undefined, eu: null, ligada: false });
  assert.match($('estado-conexao').textContent, /Sem conexão/);
});

test('sem servidor: criar ou usar codigo', () => {
  tela.mostrar({ servidor: null, eu: 'ana', ligada: true });
  assert.equal($('titulo-inicio').textContent, 'Crie seu servidor');
  assert.equal(visivel('estado-conexao'), false);
  $('botao-criar').click();
  $('campo-codigo').value = ' aaaaa-bbbbb ';
  enviar('form-codigo');
  assert.deepEqual(chamadas, [['criar'], ['codigo', 'aaaaa-bbbbb']]);
  assert.equal(visivel('botao-usar-outro'), false);
});

test('com servidor: nome, quem esta la e o codigo', () => {
  tela.mostrar({ servidor: S, eu: 'ana', ligada: true });
  assert.equal($('nome-servidor').textContent, 'Bairro');
  assert.equal($('quem-esta').textContent, 'Bia e Caio estão aqui');
  assert.equal($('codigo-inicio').textContent, 'AAAAA-BBBBB');
  $('botao-entrar-servidor').click();
  $('botao-gerir').click();
  assert.deepEqual(chamadas, [['entrar'], ['editar']]);
  assert.equal($('botao-gerir').textContent, 'Editar servidor');
});

const gente = () => [...$('gente-inicio').children].map((l) => [l.querySelector('.nome-membro').textContent, l.querySelector('.estado-membro').textContent, l.classList.contains('fora')]);

test('amigos do servidor: quem esta la primeiro, sem mim; nomes iguais aparecem diferentes', () => {
  const membros = [membro('ana', 'Ana'), membro('AAAAduda', 'Duda'), membro('bia', 'Bia', true), membro('BBBBduda', 'Duda')];
  tela.mostrar({ servidor: { ...S, membros }, eu: 'ana', ligada: true });
  assert.equal(visivel('gente-inicio'), true);
  assert.deepEqual(gente()[0], ['Bia', 'No servidor', false]);
  assert.deepEqual(gente().slice(1).map((l) => l.slice(1)), [['Fora', true], ['Fora', true]]);
  assert.notEqual(gente()[1][0], gente()[2][0]);
});

test('sozinho no servidor, ou sem conexao: a lista some', () => {
  tela.mostrar({ servidor: { ...S, membros: [membro('ana', 'Ana', true)] }, eu: 'ana', ligada: true });
  assert.equal(visivel('gente-inicio'), false);
  assert.equal($('quem-esta').textContent, 'Ninguém aqui agora');
  tela.mostrar({ servidor: S, eu: 'ana', ligada: false });
  assert.equal(visivel('gente-inicio'), false);
});

test('sem internet: o servidor salvo continua na tela com aviso, sem dizer quem esta la', () => {
  tela.mostrar({ servidor: S, eu: 'ana', ligada: false });
  assert.equal(visivel('bloco-servidor'), true);
  assert.equal(visivel('estado-conexao'), true);
  assert.equal(visivel('quem-esta'), false);
  assert.equal($('botao-gerir').disabled, true);
});

test('membro: sair no lugar de editar; usar outro codigo avisa de onde vai sair', () => {
  tela.mostrar({ servidor: S, eu: 'bia', ligada: true });
  assert.equal($('quem-esta').textContent, 'Caio está aqui'); // eu nao conto
  $('botao-gerir').click();
  $('botao-usar-outro').click();
  assert.equal($('titulo-inicio').textContent, 'Usar outro código');
  assert.match($('explica-inicio').textContent, /sai de Bairro/);
  assert.equal(visivel('botao-criar') || visivel('bloco-servidor'), false);
  tela.mostrar({ servidor: { ...S, nome: 'Novo' }, eu: 'bia', ligada: true }); // novidade no meio nao fecha
  assert.equal($('titulo-inicio').textContent, 'Usar outro código');
  $('botao-usar-outro').click(); // agora e "Voltar"
  assert.equal(visivel('bloco-servidor'), true);
  assert.deepEqual(chamadas, [['sair']]);
});

test('dono que quer usar outro codigo recebe a explicacao', () => {
  tela.mostrar({ servidor: S, eu: 'ana', ligada: true });
  $('botao-usar-outro').click();
  assert.deepEqual(chamadas, [['dono-trocar']]);
  assert.equal(visivel('bloco-servidor'), true);
});

test('travado enquanto conecta', () => {
  tela.travar(true);
  for (const id of ['botao-criar', 'campo-codigo', 'botao-usar-codigo', 'botao-entrar-servidor']) assert.equal($(id).disabled, true);
  tela.travar(false);
  assert.equal($('botao-criar').disabled, false);
});

test('criar: mostra o emblema enquanto digita, manda nome e cor, trava ate responder', async () => {
  $('tela-criar').hidden = false;
  let responder;
  const pedidos = [];
  const criar = new TelaCriar(document.body, { aoCriar: (d) => (pedidos.push(d), new Promise((r) => (responder = r))), avisar: (m) => chamadas.push(m), aoVoltar: () => chamadas.push('voltar') });
  criar.abrir();
  assert.equal($('campo-nome-servidor').value, ''); // o app nao sugere nome
  enviar('form-criar');
  assert.deepEqual(chamadas, ['nome_invalido']);
  $('campo-nome-servidor').value = ' Bairro ';
  $('campo-nome-servidor').dispatchEvent(new Event('input'));
  $('cores-criar').children[2].click();
  assert.equal($('emblema-criar').textContent, 'B');
  enviar('form-criar');
  enviar('form-criar');
  assert.deepEqual(pedidos, [{ nome: 'Bairro', cor: CORES[2] }]);
  assert.equal($('botao-criar-servidor').disabled, true);
  responder();
  await new Promise((r) => setTimeout(r));
  assert.equal($('botao-criar-servidor').disabled, false);
  $('botao-voltar-criar').click();
  assert.equal(chamadas.at(-1), 'voltar');
});
