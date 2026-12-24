import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PainelMembros } from '../renderer/js/painel-membros.js';

const membro = (perfil, nome, dentro = false, foto = 0) => ({ perfil, nome, foto, dentro });
const S = { id: 'S1', nome: 'Bairro', cor: '#5C6F85', dono: 'ana', codigo: 'AAAAA-BBBBB', membros: [membro('ana', 'Ana', true), membro('bia', 'Bia', true, 2), membro('caio', 'Caio')] };
let el, painel, chamadas;
const linhas = (lista) => [...el.querySelectorAll(`.${lista} li`)].map((li) => [li.querySelector('.nome-membro').textContent, li.querySelector('.estado-membro')?.textContent ?? '']);

beforeEach(() => {
  el = document.createElement('aside');
  el.hidden = true;
  chamadas = [];
  painel = new PainelMembros(el, {
    fotoDe: (m) => (m.foto ? '/9j/AAAA' : null),
    copiar: async (t) => chamadas.push(t),
    aoGerir: () => chamadas.push('gerir'),
    aoAlternar: (a) => chamadas.push(a),
  });
});

test('separa quem esta aqui de quem esta fora, com o que cada um faz', () => {
  painel.mostrar(S, 'ana', new Map([['bia', { tela: true, camera: true, falando: true }], ['ana', {}]]));
  assert.deepEqual(linhas('dentro'), [['Ana (você)', 'Dono do servidor'], ['Bia', 'Compartilhando a tela']]);
  assert.deepEqual(linhas('fora'), [['Caio', 'Offline']]);
  assert.equal(el.querySelectorAll('.dentro .falando').length, 1);
  assert.ok(el.querySelector('.dentro li:nth-child(2) img'));
  painel.mostrar(S, 'ana', new Map([['bia', { camera: true }]]));
  assert.deepEqual(linhas('dentro')[1], ['Bia', 'Com câmera']);
});

test('ninguem fora: a parte de fora some', () => {
  painel.mostrar({ ...S, membros: S.membros.slice(0, 2) }, 'ana', new Map());
  assert.equal(el.querySelector('.parte-fora').hidden, true);
});

test('nomes iguais aparecem diferentes', () => {
  painel.mostrar({ ...S, membros: [membro('aaaa1', 'Ana', true), membro('bbbb2', 'ana')] }, 'x', new Map());
  assert.equal(linhas('dentro')[0][0], 'Ana #AAAA');
});

test('dono edita, membro sai; copiar manda o codigo', async () => {
  painel.mostrar(S, 'ana', new Map());
  assert.equal(el.querySelector('.gerir').textContent, 'Editar servidor');
  painel.mostrar(S, 'bia', new Map());
  assert.equal(el.querySelector('.gerir').textContent, 'Sair do servidor');
  el.querySelector('.gerir').click();
  el.querySelector('.copiar-codigo').click();
  await new Promise((r) => setTimeout(r));
  assert.deepEqual(chamadas, ['gerir', 'AAAAA-BBBBB']);
  assert.equal(el.querySelector('.copiar-codigo').textContent, 'Copiado');
});

test('abre e fecha avisando', () => {
  painel.fechar();
  painel.alternar();
  assert.equal(painel.aberto, true);
  painel.fechar();
  assert.deepEqual(chamadas, [true, false]);
});
