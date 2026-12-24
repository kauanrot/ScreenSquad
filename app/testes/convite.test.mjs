import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Convite } from '../renderer/js/convite.js';

document.body.innerHTML = readFileSync(new URL('../renderer/index.html', import.meta.url), 'utf8').match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/, '');
const $ = (id) => document.getElementById(id);
const eu = { nome: 'Ana', foto: null };
const servidor = { codigo: 'AAAAA-BBBBB', membros: [{}] };
const copiados = [];
const convite = new Convite(document.body, { copiar: async (t) => copiados.push(t) });

test('so voce no servidor: mostra o codigo e copia', async () => {
  convite.mostrar({ servidor, eu, recem: true });
  assert.equal($('convite').hidden, false);
  assert.equal($('titulo-convite').textContent, 'Servidor criado. Chame seus amigos.');
  assert.equal($('avatar-convite').textContent, 'A');
  assert.equal($('grade').classList.contains('convidando'), true);
  $('botao-copiar-convite').click();
  await new Promise((r) => setTimeout(r));
  assert.deepEqual(copiados, ['AAAAA-BBBBB']);
  convite.mostrar({ servidor, eu });
  assert.equal($('titulo-convite').textContent, 'Chame seus amigos.');
});

test('com mais membros, com imagem grande ou sem servidor: some', () => {
  for (const caso of [{ servidor: { ...servidor, membros: [{}, {}] } }, { servidor, grande: true }, { servidor: null }]) {
    convite.mostrar({ servidor, eu });
    convite.mostrar({ eu, ...caso });
    assert.equal($('convite').hidden, true);
    assert.equal($('grade').classList.contains('convidando'), false);
  }
});
