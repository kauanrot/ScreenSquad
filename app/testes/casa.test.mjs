import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarCasa, fazerPedido, guardarServidor, lerServidor } from '../renderer/js/casa.js';

const S = { id: 'S1', nome: 'Bairro', cor: '#5C6F85', dono: 'eu', codigo: 'AAAAA-BBBBB', membros: [] };
const passar = (ms = 0) => new Promise((r) => setTimeout(r, ms));

class SinalFalso extends EventTarget {
  enviados = [];
  fechada = false;
  falha = false;
  async conectar() { if (this.falha) throw new Error('servidor_fora'); }
  enviar(m) { this.enviados.push(m); }
  fechar() { this.fechada = true; }
  receber(tipo, detail = {}) { this.dispatchEvent(new CustomEvent(tipo, { detail: { tipo, ...detail } })); }
}

function nova(opcoes = {}) {
  const sinais = [];
  const eventos = [];
  const estado = { falha: false };
  const casa = criarCasa({
    criar: () => (sinais.push(Object.assign(new SinalFalso(), { falha: estado.falha })), sinais.at(-1)),
    aoServidor: (s, eu) => eventos.push(['servidor', s?.nome ?? null, eu]),
    aoFora: (m) => eventos.push(['fora', m]),
    aoFoto: (m) => eventos.push(['foto', m.perfil]),
    aoLigar: (l) => eventos.push(['ligada', l]),
    esperaMs: 20, intervaloMs: 5, ...opcoes,
  });
  return { casa, sinais, eventos, estado };
}

test('abrir pergunta pelo servidor e repassa resposta e novidades', async () => {
  const { casa, sinais, eventos } = nova();
  casa.abrir('CHAVE');
  casa.abrir('CHAVE'); // repetir nao abre outra
  await passar();
  assert.equal(sinais.length, 1);
  assert.deepEqual(sinais[0].enviados, [{ tipo: 'inicio', identidade: 'CHAVE' }]);
  sinais[0].receber('inicio', { perfil: { id: 'eu' }, servidor: S });
  sinais[0].receber('servidor', { servidor: { ...S, nome: 'Novo' } });
  sinais[0].receber('foto', { perfil: 'p' });
  sinais[0].receber('fora', { motivo: 'removido' });
  assert.deepEqual(eventos, [['ligada', true], ['servidor', 'Bairro', 'eu'], ['servidor', 'Novo', 'eu'], ['foto', 'p'], ['fora', 'removido']]);
  casa.fechar();
});

test('caiu, nao conectou ou nao respondeu: tenta de novo sozinha', async () => {
  const { casa, sinais, eventos, estado } = nova();
  estado.falha = true;
  casa.abrir('CHAVE');
  await passar(3);
  estado.falha = false;
  await passar(12);
  assert.equal(sinais.length, 2);
  while (sinais.length < 3) await passar(1); // a segunda nao respondeu (servidor antigo)
  await passar();
  assert.equal(sinais[1].fechada, true);
  sinais.at(-1).receber('inicio', { perfil: { id: 'eu' }, servidor: null });
  const quantas = sinais.length;
  sinais.at(-1).receber('caiu');
  assert.deepEqual(eventos.at(-1), ['ligada', false]);
  await passar(40);
  assert.ok(sinais.length > quantas);
  casa.fechar();
});

test('fechar para as tentativas, e resposta atrasada nao vale', async () => {
  const { casa, sinais, eventos } = nova();
  casa.abrir('CHAVE');
  await passar();
  casa.fechar();
  const antes = eventos.length;
  sinais[0].receber('inicio', { perfil: { id: 'eu' }, servidor: S });
  sinais[0].receber('caiu');
  await passar(30);
  assert.equal(sinais.length, 1);
  assert.equal(eventos.length, antes);
});

test('outra chave (perfil trocado) abre outra conexao', async () => {
  const { casa, sinais } = nova();
  casa.abrir('A');
  await passar();
  casa.abrir('B');
  await passar();
  assert.equal(sinais[0].fechada, true);
  assert.equal(sinais[1].enviados[0].identidade, 'B');
  casa.fechar();
});

test('sinal: so existe depois da resposta do inicio', async () => {
  const { casa, sinais } = nova();
  assert.equal(casa.sinal(), null);
  casa.abrir('A');
  await passar();
  assert.equal(casa.sinal(), null);
  sinais[0].receber('inicio', { perfil: { id: 'eu' }, servidor: null });
  assert.equal(casa.sinal(), sinais[0]);
  casa.fechar();
  assert.equal(casa.sinal(), null);
});

test('fazerPedido resolve com a resposta do proprio pedido, nao com novidade', async () => {
  const s = new SinalFalso();
  const p = fazerPedido(s, { tipo: 'trocar-codigo' });
  s.receber('servidor', { servidor: { nome: 'novidade' } });
  s.receber('servidor', { pedido: 'trocar-codigo', servidor: S });
  assert.equal(await p, S);
});

test('fazerPedido rejeita com o motivo: recusa, queda, demora ou sem conexao', async () => {
  const s = new SinalFalso();
  const recusado = fazerPedido(s, { tipo: 'a' });
  s.receber('recusado', { pedido: 'outro', motivo: 'x' });
  s.receber('recusado', { pedido: 'a', motivo: 'so_o_dono' });
  await assert.rejects(recusado, { message: 'so_o_dono' });
  const caiu = fazerPedido(s, { tipo: 'a' });
  s.receber('caiu');
  await assert.rejects(caiu, { message: 'servidor_fora' });
  await assert.rejects(fazerPedido(s, { tipo: 'a' }, 5), { message: 'servidor_fora' });
  s.enviar = () => { throw new Error('fechado'); };
  await assert.rejects(fazerPedido(s, { tipo: 'a' }), { message: 'servidor_fora' });
  await assert.rejects(fazerPedido(null, { tipo: 'a' }), { message: 'servidor_fora' });
});

test('servidor guardado no PC: le o que gravou; estragado conta como desconhecido', () => {
  const m = new Map();
  const local = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  assert.deepEqual(lerServidor(local), { servidor: undefined, eu: null });
  guardarServidor(local, S, 'eu');
  assert.deepEqual(lerServidor(local), { servidor: S, eu: 'eu' });
  guardarServidor(local, null, 'eu');
  assert.equal(lerServidor(local).servidor, null);
  guardarServidor(local, undefined);
  assert.equal(m.size, 0);
  for (const ruim of ['{', '5', '{"servidor":{"id":1}}', '{"servidor":{"id":"x","nome":"a"}}']) {
    m.set('servidor', ruim);
    assert.equal(lerServidor(local).servidor, undefined);
  }
});
