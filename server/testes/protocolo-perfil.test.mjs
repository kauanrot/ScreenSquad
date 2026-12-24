import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Protocolo } from '../src/protocolo.js';
import { Cadastro } from '../src/cadastro.js';
import { LimiteTentativas } from '../src/limite.js';
import { bancoFalso } from './banco-falso.mjs';

const chave = (letra) => `SQ1-${letra.repeat(48)}`;
const FOTO = Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3, 0xff, 0xd9]).toString('base64');

function mundo(opcoes = {}) {
  const abertas = [];
  let ids = 0;
  const protocolo = new Protocolo({
    conexoes: () => abertas,
    cadastro: new Cadastro(bancoFalso()),
    gerarId: () => `id${++ids}`,
    ...opcoes,
  });
  const conectar = (ip = '1.1.1.1') => {
    const c = {
      dados: { ip },
      recebidas: [],
      fechada: false,
      enviar: (msg) => c.recebidas.push(msg),
      guardar: (dados) => (c.dados = dados),
      fechar() {
        c.fechada = true;
        if (abertas.includes(c)) abertas.splice(abertas.indexOf(c), 1);
      },
      mandar: (msg) => protocolo.aoMensagem(c, JSON.stringify(msg)),
      ultima: () => c.recebidas.at(-1),
    };
    abertas.push(c);
    return c;
  };
  return { conectar };
}

const salvar = async (c, letra, nome, foto) => {
  await c.mandar({ tipo: 'salvar-perfil', identidade: chave(letra), nome, foto });
  return c.ultima();
};

test('inicio sem perfil responde null; depois de salvar, devolve nome e foto', async () => {
  const c = mundo().conectar();
  await c.mandar({ tipo: 'inicio', identidade: chave('a') });
  assert.deepEqual(c.ultima(), { tipo: 'inicio', perfil: null, servidor: null });
  const { perfil } = await salvar(c, 'a', '  Ana ', FOTO);
  assert.equal(perfil.nome, 'Ana');
  assert.equal(perfil.foto, 1);
  await c.mandar({ tipo: 'inicio', identidade: chave('a') });
  assert.deepEqual(c.ultima(), { tipo: 'inicio', perfil: { ...perfil, dadosFoto: FOTO }, servidor: null });
});

test('o servidor nunca devolve a chave', async () => {
  const c = mundo().conectar();
  await salvar(c, 'a', 'Ana', FOTO);
  await c.mandar({ tipo: 'criar', apelido: 'Ana', identidade: chave('a') });
  assert.equal(JSON.stringify(c.recebidas).includes(chave('a')), false);
  assert.equal(JSON.stringify(c.dados).includes(chave('a')), false);
});

test('recusa chave estragada, nome vazio e foto que nao e JPEG', async () => {
  const { conectar } = mundo();
  for (const [msg, motivo] of [
    [{ tipo: 'inicio', identidade: 'errada' }, 'chave_invalida'],
    [{ tipo: 'inicio' }, 'chave_invalida'],
    [{ tipo: 'salvar-perfil', identidade: chave('a'), nome: '   ' }, 'apelido_invalido'],
    [{ tipo: 'salvar-perfil', identidade: chave('a'), nome: 'Ana', foto: 'PHN2Zz4=' }, 'foto_invalida'],
    [{ tipo: 'salvar-perfil', identidade: chave('a'), nome: 'Ana', cor: 'url(x)' }, 'cor_invalida'],
  ]) {
    const c = conectar();
    await c.mandar(msg);
    assert.deepEqual(c.ultima(), { tipo: 'erro', motivo });
    assert.equal(c.fechada, true);
  }
});

test('nome comprido e cortado em 20 letras', async () => {
  const c = mundo().conectar();
  assert.equal((await salvar(c, 'a', 'x'.repeat(50), null)).perfil.nome.length, 20);
});

test('quem entra com perfil aparece para os outros com identificador e versao da foto', async () => {
  const { conectar } = mundo();
  const [a, b] = [conectar(), conectar()];
  const ana = (await salvar(a, 'a', 'Ana', FOTO)).perfil;
  const bia = (await salvar(b, 'b', 'Bia', null)).perfil;
  await a.mandar({ tipo: 'criar', apelido: 'Ana', identidade: chave('a') });
  const { codigo, perfil } = a.ultima();
  assert.equal(perfil, ana.id);
  await b.mandar({ tipo: 'entrar', codigo, apelido: 'Bia', identidade: chave('b') });
  assert.deepEqual(b.ultima().participantes, [{ id: 'id1', apelido: 'Ana', perfil: ana.id, foto: 1, cor: null }]);
  assert.deepEqual(a.ultima(), { tipo: 'chegou', id: 'id2', apelido: 'Bia', perfil: bia.id, foto: 0, cor: null });
});

test('app 0.4 (sem identidade) continua entrando', async () => {
  const { conectar } = mundo();
  const [a, b] = [conectar(), conectar()];
  await salvar(a, 'a', 'Ana', null);
  await a.mandar({ tipo: 'criar', apelido: 'Ana', identidade: chave('a') });
  await b.mandar({ tipo: 'entrar', codigo: a.ultima().codigo, apelido: 'Velho' });
  assert.equal(b.ultima().tipo, 'entrou');
  assert.deepEqual(a.ultima(), { tipo: 'chegou', id: 'id2', apelido: 'Velho', perfil: null, foto: 0, cor: null });
});

test('identidade estragada ou sem perfil salvo entra so com o nome', async () => {
  const { conectar } = mundo();
  for (const identidade of ['errada', chave('z'), { a: 1 }]) {
    const c = conectar();
    await c.mandar({ tipo: 'criar', apelido: 'Ana', identidade });
    assert.equal(c.ultima().tipo, 'entrou');
    assert.equal(c.ultima().perfil, null);
  }
});

test('foto: so de quem esta na mesma sala', async () => {
  const { conectar } = mundo();
  const [a, b, fora] = [conectar(), conectar(), conectar()];
  const ana = (await salvar(a, 'a', 'Ana', FOTO)).perfil;
  await a.mandar({ tipo: 'criar', apelido: 'Ana', identidade: chave('a') });
  await b.mandar({ tipo: 'entrar', codigo: a.ultima().codigo, apelido: 'Bia' });
  await b.mandar({ tipo: 'foto', perfil: ana.id });
  assert.deepEqual(b.ultima(), { tipo: 'foto', perfil: ana.id, versao: 1, dados: FOTO });

  await fora.mandar({ tipo: 'foto', perfil: ana.id });
  assert.equal(fora.recebidas.length, 0);
  await fora.mandar({ tipo: 'criar', apelido: 'Estranho' });
  const antes = fora.recebidas.length;
  await fora.mandar({ tipo: 'foto', perfil: ana.id });
  assert.equal(fora.recebidas.length, antes);
});

test('muitos pedidos de perfil do mesmo lugar sao recusados, sem travar outro lugar', async () => {
  const { conectar } = mundo({ limitePerfil: new LimiteTentativas({ maximo: 2 }) });
  const c = conectar();
  for (let i = 0; i < 3; i++) await c.mandar({ tipo: 'inicio', identidade: chave('a') });
  assert.deepEqual(c.ultima(), { tipo: 'erro', motivo: 'muitas_tentativas' });
  const outro = conectar('2.2.2.2');
  await outro.mandar({ tipo: 'inicio', identidade: chave('a') });
  assert.equal(outro.ultima().tipo, 'inicio');
});

test('criar muitos perfis e recusado; mudar o proprio continua podendo', async () => {
  const { conectar } = mundo({ limiteNovos: new LimiteTentativas({ maximo: 1 }) });
  const c = conectar();
  await salvar(c, 'a', 'Ana', null);
  assert.equal((await salvar(c, 'a', 'Aninha', null)).perfil.nome, 'Aninha');
  assert.deepEqual(await salvar(c, 'b', 'Bia', null), { tipo: 'erro', motivo: 'muitas_tentativas' });
});

test('pessoa nova avisa uma vez so, com o nome; mudar o perfil nao avisa', async () => {
  const avisos = [];
  const c = mundo({ aoPessoaNova: (p) => avisos.push(p.nome) }).conectar();
  await c.mandar({ tipo: 'inicio', identidade: chave('a') });
  await salvar(c, 'a', 'Ana', null);
  await salvar(c, 'a', 'Aninha', null);
  await c.mandar({ tipo: 'criar', apelido: 'Velho' }); // app 0.4 nao conta
  assert.deepEqual(avisos, ['Ana']);
});

test('a cor de cada um chega para quem ja esta e para quem entra', async () => {
  const { conectar } = mundo();
  const [a, b] = [conectar(), conectar()];
  await a.mandar({ tipo: 'salvar-perfil', identidade: chave('a'), nome: 'Ana', cor: '#5F7A66' });
  await b.mandar({ tipo: 'salvar-perfil', identidade: chave('b'), nome: 'Bia', cor: '#A14B4B' });
  await a.mandar({ tipo: 'criar', apelido: 'Ana', identidade: chave('a') });
  await b.mandar({ tipo: 'entrar', codigo: a.ultima().codigo, apelido: 'Bia', identidade: chave('b') });
  assert.equal(b.ultima().participantes[0].cor, '#5F7A66');
  assert.equal(a.ultima().cor, '#A14B4B');
});
