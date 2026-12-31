import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarPerfil, criarConversa, nomesNaSala, criarFotosDosAmigos, perfilDeAgora } from '../renderer/js/perfil.js';
import { esperar } from './falsos.mjs';

const armazenamento = (inicial = {}) => {
  const m = new Map(Object.entries(inicial));
  return {
    m,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
};

// servidor falso: guarda um perfil por chave
function novo({ salvo = {}, nuvem = {}, chave = 'minha' } = {}) {
  const pedidos = [];
  const estado = { fora: false, segurar: null, chave };
  const guarda = armazenamento(salvo);
  const pedir = async (msg) => {
    pedidos.push(msg);
    if (estado.segurar) await estado.segurar;
    if (estado.fora) throw new Error('servidor_fora');
    if (msg.tipo === 'salvar-perfil') nuvem[msg.identidade] = { nome: msg.nome, dadosFoto: msg.foto, cor: msg.cor };
    return { perfil: nuvem[msg.identidade] ?? null };
  };
  const ponte = {
    chavePerfil: async () => estado.chave,
    validarChave: async (t) => (t.startsWith('boa') ? t : null),
    trocarChave: async (t) => ((estado.chave = t), true),
  };
  const perfil = criarPerfil({ armazenamento: guarda, ponte, pedir });
  return { perfil, pedidos, nuvem, guarda, estado };
}

test('quem vem da 0.4 mantem o apelido, mas nada e enviado antes de confirmar', async () => {
  const { perfil, nuvem } = novo({ salvo: { apelido: 'Ana' } });
  await perfil.carregar();
  assert.deepEqual(perfil.dados(), { nome: 'Ana', foto: null, cor: null });
  assert.equal(perfil.confirmado(), false);
  await perfil.sincronizar();
  assert.deepEqual(nuvem, {});
  await perfil.salvar(perfil.dados());
  assert.equal(perfil.confirmado(), true);
  assert.deepEqual(nuvem.minha, { nome: 'Ana', dadosFoto: null, cor: null });
});

test('perfil confirmado que sumiu do servidor (180 dias sem uso) e criado de novo', async () => {
  const { perfil, nuvem } = novo();
  await perfil.carregar();
  await perfil.salvar({ nome: 'Ana', foto: 'F' });
  delete nuvem.minha;
  await perfil.sincronizar();
  assert.deepEqual(nuvem.minha, { nome: 'Ana', dadosFoto: 'F', cor: null });
});

test('primeira vez: so pergunta se a chave tem perfil, nao grava nada', async () => {
  const { perfil, pedidos, nuvem } = novo();
  await perfil.carregar();
  assert.equal(await perfil.sincronizar(), false);
  assert.deepEqual(pedidos.map((p) => p.tipo), ['inicio']);
  assert.deepEqual(nuvem, {});
  assert.equal(perfil.dados().nome, '');
});

test('perdeu o nome e a foto do PC, mas tem a chave: o perfil volta do servidor', async () => {
  const { perfil } = novo({ nuvem: { minha: { nome: 'Ana', dadosFoto: 'F' } } });
  await perfil.carregar();
  assert.equal(await perfil.sincronizar(), true);
  assert.deepEqual(perfil.dados(), { nome: 'Ana', foto: 'F', cor: null });
});

test('mudou em outro PC: este pega o nome e a foto novos', async () => {
  const { perfil } = novo({ salvo: { apelido: 'Ana' }, nuvem: { minha: { nome: 'Aninha', dadosFoto: 'F' } } });
  await perfil.carregar();
  assert.equal(await perfil.sincronizar(), true);
  assert.deepEqual(perfil.dados(), { nome: 'Aninha', foto: 'F', cor: null });
  assert.equal(await perfil.sincronizar(), false);
});

test('salvar sem internet guarda no PC e manda na proxima vez, sem perder para o antigo', async () => {
  const { perfil, estado, nuvem } = novo({ salvo: { apelido: 'Ana' }, nuvem: { minha: { nome: 'Ana', dadosFoto: null } } });
  await perfil.carregar();
  estado.fora = true;
  await perfil.salvar({ nome: 'Bia', foto: 'F2' });
  assert.deepEqual(perfil.dados(), { nome: 'Bia', foto: 'F2', cor: null });
  estado.fora = false;
  await perfil.sincronizar();
  assert.deepEqual(perfil.dados(), { nome: 'Bia', foto: 'F2', cor: null });
  assert.deepEqual(nuvem.minha, { nome: 'Bia', dadosFoto: 'F2', cor: null });
});

test('salvar enquanto o servidor ainda responde nao e desfeito pela resposta', async () => {
  const { perfil, estado, nuvem } = novo({ salvo: { apelido: 'Ana' }, nuvem: { minha: { nome: 'Velho', dadosFoto: null } } });
  await perfil.carregar();
  let soltar;
  estado.segurar = new Promise((r) => (soltar = r));
  const primeira = perfil.sincronizar();
  await esperar();
  const segunda = perfil.salvar({ nome: 'Novo', foto: null });
  estado.segurar = null;
  soltar();
  await Promise.all([primeira, segunda]);
  assert.equal(perfil.dados().nome, 'Novo');
  assert.equal(nuvem.minha.nome, 'Novo');
});

test('tirar a foto apaga do PC e do servidor', async () => {
  const { perfil, guarda, nuvem } = novo({ salvo: { apelido: 'Ana', foto: 'F' } });
  await perfil.carregar();
  await perfil.salvar({ nome: 'Ana', foto: null });
  assert.equal(guarda.getItem('foto'), null);
  assert.equal(nuvem.minha.dadosFoto, null);
});

test('sem chave (Windows sem protecao) o app segue so com o nome', async () => {
  const { perfil, pedidos } = novo({ salvo: { apelido: 'Ana' }, chave: null });
  await perfil.carregar();
  await perfil.salvar({ nome: 'Bia', foto: null });
  assert.deepEqual(pedidos, []);
  assert.equal(perfil.chave(), null);
  assert.equal(perfil.dados().nome, 'Bia');
});

test('usarChave traz o perfil do outro PC', async () => {
  const { perfil, estado } = novo({ salvo: { apelido: 'Ana', foto: 'F' }, nuvem: { boa: { nome: 'Caio', dadosFoto: null } } });
  await perfil.carregar();
  await perfil.usarChave('boa');
  assert.deepEqual(perfil.dados(), { nome: 'Caio', foto: null, cor: null });
  assert.equal(perfil.chave(), 'boa');
  assert.equal(estado.chave, 'boa');
});

test('chave errada, sem perfil ou sem internet: avisa e nao perde o perfil atual', async () => {
  const { perfil, estado } = novo({ salvo: { apelido: 'Ana', foto: 'F' } });
  await perfil.carregar();
  await assert.rejects(perfil.usarChave('ruim'), { message: 'chave_invalida' });
  await assert.rejects(perfil.usarChave('boa'), { message: 'chave_sem_perfil' });
  estado.fora = true;
  await assert.rejects(perfil.usarChave('boa'), { message: 'servidor_fora' });
  assert.deepEqual(perfil.dados(), { nome: 'Ana', foto: 'F', cor: null });
  assert.equal(estado.chave, 'minha');
  // e uma falha nao trava os proximos pedidos
  estado.fora = false;
  await perfil.salvar({ nome: 'Ana 2', foto: null });
  assert.equal(perfil.dados().nome, 'Ana 2');
});

// --- conversa curta com o servidor ---

class SinalizacaoCurta extends EventTarget {
  enviados = [];
  fechada = false;
  conectar = async () => {};
  enviar(m) {
    this.enviados.push(m);
  }
  fechar() {
    this.fechada = true;
  }
  chega(tipo, detail) {
    this.dispatchEvent(new CustomEvent(tipo, { detail }));
  }
}

test('conversa: manda, espera a resposta certa e fecha', async () => {
  const s = new SinalizacaoCurta();
  const p = criarConversa({ criar: () => s })({ tipo: 'inicio' }, 'inicio');
  await esperar();
  assert.deepEqual(s.enviados, [{ tipo: 'inicio' }]);
  s.chega('inicio', { perfil: null });
  assert.deepEqual(await p, { perfil: null });
  assert.equal(s.fechada, true);
});

test('conversa: erro do servidor, queda, sem resposta (servidor antigo) e sem conexao', async () => {
  const falha = async (mexer, motivo, opcoes = {}) => {
    const s = new SinalizacaoCurta();
    Object.assign(s, opcoes);
    const p = criarConversa({ criar: () => s, esperaMs: 20 })({ tipo: 'inicio' }, 'inicio');
    const conferida = assert.rejects(p, { message: motivo });
    await esperar();
    mexer(s);
    await conferida;
    assert.equal(s.fechada, true);
  };
  await falha((s) => s.chega('erro', { motivo: 'foto_invalida' }), 'foto_invalida');
  await falha((s) => s.chega('caiu'), 'servidor_fora');
  await falha(() => {}, 'servidor_fora');
  await falha(() => {}, 'servidor_fora', { conectar: () => new Promise(() => {}) });
  await falha(() => {}, 'servidor_fora', { conectar: async () => { throw new Error('servidor_fora'); } });
});

// --- nomes iguais ---

const nomes = (lista) => [...nomesNaSala(lista).values()];

test('nomes diferentes ficam como estao', () => {
  assert.deepEqual(nomes([{ id: '1', apelido: 'Ana', perfil: 'aaaa1' }, { id: '2', apelido: 'Bia', perfil: 'bbbb1' }]), ['Ana', 'Bia']);
});

test('nomes iguais ganham o final do identificador, mesmo mudando maiusculas', () => {
  assert.deepEqual(
    nomes([{ id: '1', apelido: 'Caio', perfil: '4f2a99' }, { id: '2', apelido: 'caio', perfil: 'b00199' }, { id: '3', apelido: 'Caio', perfil: null }]),
    ['Caio #4F2A', 'caio #B001', 'Caio'],
  );
});

// --- fotos dos amigos ---

test('pede cada foto uma vez e reaproveita ao voltar para a sala', () => {
  const pedidas = [];
  const chegou = [];
  const fotos = criarFotosDosAmigos({ pedir: (p) => pedidas.push(p), aoChegar: (p, f) => chegou.push([p, f]) });
  assert.equal(fotos.obter('p1', 1), null);
  assert.deepEqual(pedidas, ['p1']);
  fotos.receber({ perfil: 'p1', versao: 1, dados: '/9j/AAAA' });
  assert.deepEqual(chegou, [['p1', '/9j/AAAA']]);
  assert.equal(fotos.obter('p1', 1), '/9j/AAAA');
  assert.deepEqual(pedidas, ['p1']);
  assert.equal(fotos.obter('p1', 2), null); // trocou a foto
  assert.deepEqual(pedidas, ['p1', 'p1']);
});

test('sem perfil ou sem foto nao pede nada; resposta estranha e ignorada', () => {
  const fotos = criarFotosDosAmigos({ pedir: () => assert.fail('nao devia pedir'), aoChegar: () => assert.fail('nao devia chegar') });
  assert.equal(fotos.obter(null, 0), null);
  assert.equal(fotos.obter(undefined, undefined), null); // servidor antigo
  assert.equal(fotos.obter('p1', 0), null);
  fotos.receber({ perfil: 'p1', versao: 1, dados: 'https://x' });
});

test('fotos: desenhar de novo nao pede outra vez; sem conexao ou em conexao nova, pede', () => {
  const pedidas = [];
  let ligado = false;
  const fotos = criarFotosDosAmigos({ pedir: (p) => ligado && (pedidas.push(p), true), aoChegar: () => {} });
  fotos.obter('a', 1);
  ligado = true;
  fotos.obter('a', 1);
  fotos.obter('a', 1);
  assert.deepEqual(pedidas, ['a']);
  fotos.obter('a', 2); // foto nova
  fotos.recomecar();
  fotos.obter('a', 2);
  assert.deepEqual(pedidas, ['a', 'a', 'a']);
});

test('cor: vai para o servidor, e a de outro PC chega aqui', async () => {
  const { perfil, nuvem, guarda } = novo({ salvo: { apelido: 'Ana' } });
  await perfil.carregar();
  await perfil.salvar({ nome: 'Ana', foto: null, cor: '#5F7A66' });
  assert.equal(nuvem.minha.cor, '#5F7A66');
  nuvem.minha.cor = '#A14B4B';
  assert.equal(await perfil.sincronizar(), true);
  assert.equal(perfil.dados().cor, '#A14B4B');
  await perfil.salvar({ nome: 'Ana', foto: null, cor: null });
  assert.equal(guarda.getItem('cor'), null);
});

test('pendente: ate o servidor confirmar', async () => {
  const { perfil } = novo({ salvo: { apelido: 'Ana', perfilConfirmado: '1' } });
  await perfil.carregar();
  const envio = perfil.salvar({ nome: 'Bia', foto: null, cor: null });
  assert.equal(perfil.pendente(), true);
  await envio;
  assert.equal(perfil.pendente(), false);
});

test('perfilDeAgora: o meu vem do PC, o do amigo do servidor', () => {
  const eu = { nome: 'Eu', foto: 'x', cor: '#000000' };
  const membros = [{ perfil: 'b', nome: 'Bia', foto: 2, cor: '#FFFFFF' }, { perfil: 'c', nome: 'Caio', foto: 0 }];
  const de = (pessoa, foto = 'f') => perfilDeAgora(pessoa, membros, eu, () => foto);
  assert.equal(de({ local: true, perfil: 'a' }), eu);
  assert.deepEqual(de({ perfil: 'b' }), { nome: 'Bia', cor: '#FFFFFF', foto: 'f' });
  assert.equal(de({ perfil: 'b' }, null).foto, undefined); // ainda vindo: fica a de antes
  assert.deepEqual(de({ perfil: 'c' }), { nome: 'Caio', cor: undefined, foto: null }); // servidor antigo
  assert.equal(de({ perfil: 'saiu' }), null);
  assert.equal(de({ perfil: null }), null);
});
