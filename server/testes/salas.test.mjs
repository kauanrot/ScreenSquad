import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIMITE, CodigoInvalido, SalaCheia, Salas, gerarCodigo, normalizarCodigo } from '../src/salas.js';

const CODIGO = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}$/;

test('gerarCodigo tem o formato XXX-XXX', () => {
  for (let i = 0; i < 200; i++) assert.match(gerarCodigo(), CODIGO);
});

test('normalizarCodigo aceita minusculas, espacos e sem hifen', () => {
  assert.equal(normalizarCodigo('k7p2qx'), 'K7P-2QX');
  assert.equal(normalizarCodigo(' K7P 2QX '), 'K7P-2QX');
  assert.equal(normalizarCodigo('k7p-2qx'), 'K7P-2QX');
});

test('criar e entrar', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  assert.match(codigo, CODIGO);
  assert.deepEqual(salas.entrar(codigo, 'a', 'Ana'), []);
  assert.deepEqual(salas.entrar(codigo, 'b', 'Bia'), [{ id: 'a', apelido: 'Ana' }]);
});

test('entrar com codigo minusculo', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  salas.entrar(codigo, 'a', 'Ana');
  const anteriores = salas.entrar(codigo.toLowerCase().replace('-', ''), 'b', 'Bia');
  assert.deepEqual(anteriores, [{ id: 'a', apelido: 'Ana' }]);
  assert.equal(salas.participantes(codigo).length, 2);
});

test('codigo invalido', () => {
  assert.throws(() => new Salas().entrar('ZZZ-ZZZ', 'a', 'Ana'), CodigoInvalido);
});

test('sala cheia', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  for (let i = 0; i < LIMITE; i++) salas.entrar(codigo, `p${i}`, `Pessoa ${i}`);
  assert.throws(() => salas.entrar(codigo, 'extra', 'Extra'), SalaCheia);
  assert.equal(salas.participantes(codigo).length, 5);
});

test('ultimo sair apaga a sala', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  salas.entrar(codigo, 'a', 'Ana');
  salas.entrar(codigo, 'b', 'Bia');
  salas.sair(codigo, 'a');
  salas.sair(codigo, 'b');
  assert.equal(salas.existe(codigo), false);
  assert.throws(() => salas.entrar(codigo, 'c', 'Caio'), CodigoInvalido);
});

test('sair de um mantem a sala', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  salas.entrar(codigo, 'a', 'Ana');
  salas.entrar(codigo, 'b', 'Bia');
  salas.sair(codigo, 'a');
  assert.equal(salas.existe(codigo), true);
  assert.deepEqual(salas.participantes(codigo), [{ id: 'b', apelido: 'Bia' }]);
});

test('codigos sao unicos', () => {
  const salas = new Salas();
  const codigos = new Set(Array.from({ length: 100 }, () => salas.criar()));
  assert.equal(codigos.size, 100);
});

test('criar nao repete codigo de sala existente', () => {
  const sorteios = ['AAA-AAA', 'AAA-AAA', 'BBB-BBB'];
  const salas = new Salas(() => sorteios.shift());
  assert.equal(salas.criar(), 'AAA-AAA');
  assert.equal(salas.criar(), 'BBB-BBB');
});

test('Salas.de remonta as salas na ordem de chegada', () => {
  const salas = Salas.de([
    { id: 'a', codigo: 'K7P-2QX', apelido: 'Ana' },
    { id: 'c', codigo: 'ZZZ-222', apelido: 'Caio' },
    { id: 'b', codigo: 'K7P-2QX', apelido: 'Bia' },
  ]);
  assert.deepEqual(salas.participantes('K7P-2QX'), [
    { id: 'a', apelido: 'Ana' },
    { id: 'b', apelido: 'Bia' },
  ]);
  assert.equal(salas.existe('zzz222'), true);
  assert.equal(salas.existe('AAA-AAA'), false);
});

test('liberar tira a pessoa mas mantem a sala, mesmo vazia (para quem volta)', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  salas.entrar(codigo, 'a', 'Ana');
  salas.liberar(codigo, 'a');
  assert.equal(salas.existe(codigo), true);
  assert.deepEqual(salas.participantes(codigo), []);
  assert.deepEqual(salas.entrar(codigo, 'a2', 'Ana'), []);
});

test('liberar abre a vaga da sala cheia', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  for (let i = 0; i < LIMITE; i++) salas.entrar(codigo, `p${i}`, 'X');
  salas.liberar(codigo, 'p0');
  assert.doesNotThrow(() => salas.entrar(codigo, 'novo', 'X'));
});

test('liberar em sala que nao existe nao quebra', () => {
  new Salas().liberar('AAA-AAA', 'x');
});

test('sala cheia com quem voltou continua recusando um sexto', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  for (let i = 0; i < LIMITE; i++) salas.entrar(codigo, `p${i}`, 'X');
  assert.throws(() => salas.entrar(codigo, 'sexto', 'X'), SalaCheia);
});

test('recriar devolve a sala com o mesmo codigo (servidor reiniciou)', () => {
  const salas = new Salas();
  assert.equal(salas.recriar('k7p-2qx'), true);
  assert.equal(salas.existe('K7P-2QX'), true);
  assert.deepEqual(salas.entrar('K7P-2QX', 'a', 'Ana'), []);
});

test('recriar sala que ja existe nao mexe nela', () => {
  const salas = new Salas();
  const codigo = salas.criar();
  salas.entrar(codigo, 'a', 'Ana');
  assert.equal(salas.recriar(codigo), true);
  assert.deepEqual(salas.participantes(codigo), [{ id: 'a', apelido: 'Ana' }]);
});

test('recriar so aceita codigo no formato certo', () => {
  const salas = new Salas();
  for (const ruim of ['', 'AAA', 'AAA-AA1', 'III-OOO', 'AAAA-AAA', 5, null]) assert.equal(salas.recriar(ruim), false, String(ruim));
  assert.equal(salas.salas.size, 0);
});
