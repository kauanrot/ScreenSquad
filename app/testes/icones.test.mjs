import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarIcone } from '../renderer/js/icones.js';

test('criarIcone desenha os tracos e fica fora da leitura de tela', () => {
  const icone = criarIcone('mic-desligado');
  assert.equal(icone.querySelectorAll('path').length, 3);
  assert.equal(icone.getAttribute('aria-hidden'), 'true');
});

test('icone desconhecido vem vazio, sem quebrar', () => {
  assert.equal(criarIcone('nada').querySelectorAll('path').length, 0);
});
