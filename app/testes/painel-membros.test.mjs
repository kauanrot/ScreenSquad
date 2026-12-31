import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PainelMembros, textoEstado } from '../renderer/js/painel-membros.js';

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
    aoEditarPerfil: () => chamadas.push('perfil'),
    aoAlternar: (a) => chamadas.push(a),
  });
});

const eu = () => el.querySelector('.eu-membro');

test('eu em cima, depois quem esta aqui e quem esta fora, com o que cada um faz', () => {
  painel.mostrar(S, 'ana', new Map([['bia', { tela: true, camera: true, falando: true }], ['ana', {}]]));
  assert.deepEqual(linhas('dentro'), [['Bia', 'Compartilhando a tela']]);
  assert.deepEqual(linhas('fora'), [['Caio', 'Offline']]);
  assert.deepEqual([eu().querySelector('.nome-membro').textContent, eu().querySelector('.estado-membro').textContent], ['Ana (você)', 'Dono do servidor']);
  assert.equal(el.querySelector('.nome-capa').textContent, 'Bairro');
  assert.equal(el.querySelectorAll('.dentro .falando').length, 1);
  assert.ok(el.querySelector('.dentro li img'));
  painel.mostrar(S, 'ana', new Map([['bia', { camera: true }]]));
  assert.deepEqual(linhas('dentro')[0], ['Bia', 'Com câmera']);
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

test('estado: mostra o mais importante', () => {
  assert.equal(textoEstado({ tela: true, falando: true }), 'Compartilhando a tela');
  assert.equal(textoEstado({ falando: true, camera: true }), 'Falando');
  assert.equal(textoEstado({ microfone: false }, true), 'Microfone desligado');
  assert.equal(textoEstado({ microfone: true }, true), 'Dono do servidor');
  assert.equal(textoEstado(undefined), '');
});

test('a minha linha abre o perfil e continua a mesma ao redesenhar (clique no meio de uma fala)', () => {
  painel.mostrar(S, 'ana', new Map());
  const linha = eu();
  painel.mostrar({ ...S, membros: [membro('ana', 'Ana Nova', true)] }, 'ana', new Map([['ana', { falando: true }]]));
  assert.equal(eu(), linha);
  assert.equal(linha.querySelector('.nome-membro').textContent, 'Ana Nova (você)');
  assert.ok(linha.querySelector('.falando'));
  linha.click();
  assert.deepEqual(chamadas, ['perfil']);
  painel.mostrar(S, 'estranho', new Map());
  assert.equal(linha.hidden, true);
});

test('cada um com a propria cor; servidor antigo nao manda a cor', () => {
  const comCor = { ...S, membros: [{ ...membro('ana', 'Ana', true), cor: '#E01B24' }, { ...membro('bia', 'Bia', true), cor: '#1463F3' }, membro('caio', 'Caio')] };
  painel.mostrar(comCor, 'ana', new Map());
  assert.ok(eu().querySelector('.avatar').style.backgroundColor);
  assert.ok(el.querySelector('.dentro .avatar').style.backgroundColor);
  assert.equal(el.querySelector('.fora .avatar').style.backgroundColor, '');
  painel.mostrar(S, 'ana', new Map());
  assert.equal(eu().querySelector('.avatar').style.backgroundColor, '');
});
