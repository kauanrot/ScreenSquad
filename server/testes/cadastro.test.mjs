import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cadastro } from '../src/cadastro.js';
import { bancoFalso } from './banco-falso.mjs';

function novo() {
  let agora = 1000;
  const sql = bancoFalso();
  return { sql, cadastro: new Cadastro(sql, () => agora), passar: (ms) => (agora += ms) };
}

test('perfil que nao existe vem null', () => {
  assert.equal(novo().cadastro.perfil('x'), null);
});

test('salvar cria e devolve nome e versao da foto', () => {
  const { cadastro } = novo();
  assert.deepEqual(cadastro.salvarPerfil('a', { nome: 'Ana', foto: 'F1' }), { id: 'a', nome: 'Ana', foto: 1, cor: null });
  assert.deepEqual(cadastro.perfil('a'), { id: 'a', nome: 'Ana', foto: 1, cor: null });
  assert.equal(cadastro.fotoDe('a'), 'F1');
});

test('sem foto a versao e 0', () => {
  const { cadastro } = novo();
  assert.equal(cadastro.salvarPerfil('a', { nome: 'Ana', foto: null }).foto, 0);
  assert.equal(cadastro.fotoDe('a'), null);
});

test('mudar so o nome nao muda a versao da foto; foto nova muda', () => {
  const { cadastro } = novo();
  cadastro.salvarPerfil('a', { nome: 'Ana', foto: 'F1' });
  assert.equal(cadastro.salvarPerfil('a', { nome: 'Aninha', foto: 'F1' }).foto, 1);
  assert.equal(cadastro.salvarPerfil('a', { nome: 'Aninha', foto: 'F2' }).foto, 2);
});

test('tirar e por de novo nunca repete a versao (o amigo pode ter a antiga guardada)', () => {
  const { cadastro } = novo();
  cadastro.salvarPerfil('a', { nome: 'Ana', foto: 'F1' });
  assert.equal(cadastro.salvarPerfil('a', { nome: 'Ana', foto: null }).foto, 0);
  assert.equal(cadastro.salvarPerfil('a', { nome: 'Ana', foto: 'F2' }).foto, 2);
});

test('nome com aspas e comando SQL e guardado como texto', () => {
  const { cadastro } = novo();
  const nome = "'); DROP TABLE--";
  cadastro.salvarPerfil('a', { nome, foto: null });
  assert.equal(cadastro.perfil('a').nome, nome);
});

test('reabrir o banco mantem os perfis (servidor reiniciou)', () => {
  const { sql, cadastro } = novo();
  cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  assert.equal(new Cadastro(sql).perfil('a').nome, 'Ana');
});

test('marcarUso grava no maximo uma vez por hora', () => {
  const { sql, cadastro, passar } = novo();
  cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  const visto = () => sql.exec('SELECT visto_em FROM perfis').toArray()[0].visto_em;
  passar(60000);
  cadastro.marcarUso('a');
  assert.equal(visto(), 1000);
  passar(3600000);
  cadastro.marcarUso('a');
  assert.equal(visto(), 1000 + 60000 + 3600000);
});

test('uso do dia: cada pessoa conta uma vez, e a nova fica marcada', () => {
  const { cadastro, passar } = novo();
  cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  cadastro.salvarPerfil('b', { nome: 'Ana', foto: null });
  cadastro.marcarUso('a');
  cadastro.salvarPerfil('a', { nome: 'Aninha', foto: null });
  const [dia] = cadastro.diasAntesDe('9999');
  assert.deepEqual(cadastro.usoDoDia(dia), [{ perfil: 'a', nome: 'Aninha', novo: 1 }, { perfil: 'b', nome: 'Ana', novo: 1 }]);
  passar(86400000);
  cadastro.marcarUso('a');
  const [, outro] = cadastro.diasAntesDe('9999');
  assert.deepEqual(cadastro.usoDoDia(outro), [{ perfil: 'a', nome: 'Aninha', novo: 0 }]);
  cadastro.esquecerDia(dia);
  assert.deepEqual(cadastro.diasAntesDe('9999'), [outro]);
});

test('marcarUso de perfil que nao existe nao conta ninguem', () => {
  const { cadastro } = novo();
  cadastro.marcarUso('fantasma');
  assert.deepEqual(cadastro.diasAntesDe('9999'), []);
});

test('totais: pessoas, servidores e espaco', () => {
  const { cadastro } = novo();
  cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  assert.deepEqual(cadastro.totais(), { pessoas: 1, servidores: 0, bytes: 4096 });
});

test('cor do perfil: guarda, troca e volta a nenhuma', () => {
  const { cadastro } = novo();
  assert.equal(cadastro.salvarPerfil('a', { nome: 'Ana', foto: null, cor: '#5F7A66' }).cor, '#5F7A66');
  assert.equal(cadastro.perfil('a').cor, '#5F7A66');
  assert.equal(cadastro.salvarPerfil('a', { nome: 'Ana', foto: null }).cor, null);
});
