import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
Element.prototype.animate = undefined; // fecha na hora; a saida animada e de animacao.test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmar } from '../renderer/js/confirmar.js';

const caixa = () => document.querySelector('.confirmacao');
const pergunta = { titulo: 'Excluir?', texto: 'Some para todos.', acao: 'Excluir servidor', perigo: true };

test('confirmar devolve se aceitou e se marcou a opcao', async () => {
  const p = confirmar({ ...pergunta, opcao: 'Trocar o código também' });
  assert.equal(caixa().querySelector('h2').textContent, 'Excluir?');
  assert.equal(caixa().querySelector('input').checked, true);
  assert.equal(caixa().querySelector('.aceitar').textContent, 'Excluir servidor');
  assert.equal(caixa().querySelector('.aceitar').classList.contains('perigo'), true);
  caixa().querySelector('input').checked = false;
  caixa().querySelector('.aceitar').click();
  assert.deepEqual(await p, { opcao: false });
  assert.equal(caixa(), null);
});

test('Cancelar e Esc nao fazem nada; Esc nao fecha o que esta atras', async () => {
  let atras = 0;
  const ouvir = () => atras++;
  document.addEventListener('keydown', ouvir);
  const p = confirmar(pergunta);
  assert.equal(caixa().querySelector('input'), null);
  assert.equal(document.activeElement.className, 'cancelar');
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(await p, null);
  assert.equal(atras, 0);
  document.removeEventListener('keydown', ouvir);
  const q = confirmar(pergunta);
  caixa().querySelector('.cancelar').click();
  assert.equal(await q, null);
});
