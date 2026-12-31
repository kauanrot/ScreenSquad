import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
Element.prototype.animate = undefined; // fecha na hora

import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NOVIDADES, mostrarNovidades, temNovidade } from '../renderer/js/novidades.js';

const guardado = (salvo) => ({ salvo, getItem: (c) => salvo[c] ?? null, setItem: (c, v) => (salvo[c] = v) });
const quadro = () => document.querySelector('.novidades');
const N = { versao: '0.6.0', itens: ['Um', 'Dois'], nota: 'Fim' };
let escondido = false;
Object.defineProperty(document, 'hidden', { configurable: true, get: () => escondido });
const esconder = (sim) => {
  escondido = sim;
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  escondido = false;
  document.body.innerHTML = '';
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
});
afterEach(() => mock.timers.reset());

test('atualizou: aparece uma vez; instalacao nova: nunca', () => {
  const antigo = guardado({ apelido: 'Ana' });
  mostrarNovidades({ armazenamento: antigo, novidades: N });
  assert.equal(quadro().querySelector('h2').textContent, 'Novidades da versão 0.6');
  assert.deepEqual([...quadro().querySelectorAll('li')].map((l) => l.textContent), ['Um', 'Dois']);
  quadro().remove();
  mostrarNovidades({ armazenamento: antigo, novidades: N });
  assert.equal(quadro(), null);

  const novo = guardado({});
  mostrarNovidades({ armazenamento: novo, novidades: N });
  assert.equal(quadro(), null);
  novo.salvo.apelido = 'Bia'; // disse o nome e abriu de novo: continua sem
  assert.equal(temNovidade(novo, '0.6.0'), false);
  assert.equal(temNovidade(novo, '0.7.0'), true); // a proxima versao aparece
});

test('some sozinho em 15 segundos; o X e a sala fecham antes', () => {
  const abrir = () => mostrarNovidades({ armazenamento: guardado({ apelido: 'Ana' }), novidades: N });
  abrir();
  mock.timers.tick(14900);
  assert.ok(quadro());
  mock.timers.tick(200);
  mock.timers.tick(500);
  assert.equal(quadro(), null);
  abrir();
  quadro().querySelector('button').click();
  mock.timers.tick(500);
  assert.equal(quadro(), null);
  const fechar = abrir();
  fechar();
  fechar();
  mock.timers.tick(500);
  assert.equal(quadro(), null);
});

test('com o mouse em cima ou o app escondido o tempo para', () => {
  const casa = guardado({ apelido: 'Ana' });
  escondido = true; // abriu minimizado
  mostrarNovidades({ armazenamento: casa, novidades: N });
  mock.timers.tick(60000);
  assert.ok(quadro());
  assert.equal(casa.salvo.novidadesVistas, undefined); // ninguem viu ainda
  esconder(false);
  assert.equal(casa.salvo.novidadesVistas, '0.6.0');
  mock.timers.tick(10000);
  quadro().dispatchEvent(new Event('mouseenter'));
  mock.timers.tick(60000);
  assert.ok(quadro());
  quadro().dispatchEvent(new Event('mouseleave'));
  mock.timers.tick(4900);
  assert.ok(quadro());
  mock.timers.tick(700);
  assert.equal(quadro(), null);
});

test('as novidades sao da versao do app, ou de uma anterior', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(NOVIDADES.versao.localeCompare(version, undefined, { numeric: true }) <= 0, `${NOVIDADES.versao} > ${version}`);
  assert.ok(NOVIDADES.itens.length <= 5); // pequeno: da para ler em 15 s
});
