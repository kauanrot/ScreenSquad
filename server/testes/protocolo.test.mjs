import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Protocolo, ipDoCliente, TAMANHO_APELIDO } from '../src/protocolo.js';
import { LimiteTentativas } from '../src/limite.js';
import { STUN_PADRAO } from '../src/turn.js';

const CODIGO = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{3}$/;

// Um "servidor" falso: guarda as conexoes abertas e entrega ao Protocolo.
function mundo({ obterIceServers = async () => STUN_PADRAO } = {}) {
  const abertas = [];
  let ids = 0;
  const protocolo = new Protocolo({
    conexoes: () => abertas,
    limite: new LimiteTentativas(),
    obterIceServers,
    gerarId: () => `id${++ids}`,
  });
  const conectar = (ip = '1.1.1.1') => {
    const c = {
      dados: { ip },
      recebidas: [],
      fechada: false,
      enviar(msg) {
        this.recebidas.push(msg);
      },
      guardar(dados) {
        this.dados = dados;
      },
      fechar() {
        if (this.fechada) return;
        this.fechada = true;
        abertas.splice(abertas.indexOf(this), 1);
        protocolo.aoFechar(this);
      },
      async mandar(msg) {
        await protocolo.aoMensagem(this, typeof msg === 'string' ? msg : JSON.stringify(msg));
      },
      ultima() {
        return this.recebidas.at(-1);
      },
    };
    abertas.push(c);
    return c;
  };
  return { protocolo, conectar };
}

async function criar(c, apelido = 'Ana') {
  await c.mandar({ tipo: 'criar', apelido });
  return c.ultima();
}

async function entrar(c, codigo, apelido = 'Bia') {
  await c.mandar({ tipo: 'entrar', codigo, apelido });
  return c.ultima();
}

test('criar devolve codigo e id', async () => {
  const { conectar } = mundo();
  const msg = await criar(conectar());
  assert.equal(msg.tipo, 'entrou');
  assert.match(msg.codigo, CODIGO);
  assert.ok(msg.id);
  assert.deepEqual(msg.participantes, []);
});

test('entrar recebe participantes e avisa', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a, 'Ana');
  const mb = await entrar(b, ma.codigo, 'Bia');
  assert.equal(mb.tipo, 'entrou');
  assert.equal(mb.codigo, ma.codigo);
  assert.deepEqual(mb.participantes, [{ id: ma.id, apelido: 'Ana', perfil: null, foto: 0, cor: null }]);
  assert.deepEqual(a.ultima(), { tipo: 'chegou', id: mb.id, apelido: 'Bia', perfil: null, foto: 0, cor: null });
});

test('entrar com codigo sem hifen', async () => {
  const { conectar } = mundo();
  const ma = await criar(conectar());
  const mb = await entrar(conectar(), ma.codigo.toLowerCase().replace('-', ''));
  assert.equal(mb.tipo, 'entrou');
  assert.equal(mb.codigo, ma.codigo);
});

test('sinal e repassado', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a);
  const mb = await entrar(b, ma.codigo);
  await a.mandar({ tipo: 'sinal', para: mb.id, dados: { x: 1 } });
  assert.deepEqual(b.ultima(), { tipo: 'sinal', de: ma.id, dados: { x: 1 } });
});

test('sinal para fora da sala e ignorado', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const c = conectar();
  const ma = await criar(a);
  const mc = await criar(c, 'Caio');
  const mb = await entrar(b, ma.codigo);
  await a.mandar({ tipo: 'sinal', para: mc.id, dados: { x: 0 } });
  await a.mandar({ tipo: 'sinal', para: mb.id, dados: { x: 3 } });
  assert.deepEqual(c.ultima(), mc);
  assert.deepEqual(b.ultima().dados, { x: 3 });
});

test('sinal para si mesmo e entregue', async () => {
  const { conectar } = mundo();
  const c = conectar();
  const mc = await criar(c);
  await c.mandar({ tipo: 'sinal', para: mc.id, dados: { eco: true } });
  assert.deepEqual(c.ultima().dados, { eco: true });
});

test('sinal antes de entrar e ignorado', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const ma = await criar(a);
  const b = conectar();
  await b.mandar({ tipo: 'sinal', para: ma.id, dados: { x: 9 } });
  assert.deepEqual(a.ultima(), ma);
});

test('codigo invalido avisa e fecha', async () => {
  const { conectar } = mundo();
  const c = conectar();
  assert.deepEqual(await entrar(c, 'ZZZ-ZZZ'), { tipo: 'erro', motivo: 'codigo_invalido' });
  assert.equal(c.fechada, true);
});

test('sala cheia', async () => {
  const { conectar } = mundo();
  const { codigo } = await criar(conectar());
  for (let i = 0; i < 4; i++) assert.equal((await entrar(conectar(), codigo, `P${i}`)).tipo, 'entrou');
  const sexto = conectar();
  assert.deepEqual(await entrar(sexto, codigo), { tipo: 'erro', motivo: 'sala_cheia' });
  assert.equal(sexto.fechada, true);
});

test('apelido vazio', async () => {
  const { conectar } = mundo();
  const c = conectar();
  assert.deepEqual(await criar(c, '   '), { tipo: 'erro', motivo: 'apelido_invalido' });
  assert.equal(c.fechada, true);
});

test('apelido que nao e texto e invalido', async () => {
  const { conectar } = mundo();
  assert.deepEqual(await criar(conectar(), 42), { tipo: 'erro', motivo: 'apelido_invalido' });
});

test('apelido longo e cortado', async () => {
  const { conectar } = mundo();
  const ma = await criar(conectar(), 'A'.repeat(30));
  const mb = await entrar(conectar(), ma.codigo);
  assert.equal(mb.participantes[0].apelido, 'A'.repeat(TAMANHO_APELIDO));
});

test('desconectar avisa os outros', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a);
  const mb = await entrar(b, ma.codigo);
  b.fechar();
  assert.deepEqual(a.ultima(), { tipo: 'saiu', id: mb.id });
});

test('ultimo sair apaga a sala', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const { codigo } = await criar(a);
  a.fechar();
  assert.deepEqual(await entrar(conectar(), codigo), { tipo: 'erro', motivo: 'codigo_invalido' });
});

test('json invalido e tipo desconhecido sao ignorados', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a);
  const mb = await entrar(b, ma.codigo);
  await a.mandar('oi');
  await a.mandar('[1, 2]');
  await a.mandar({ tipo: 'inventado' });
  await a.mandar({ tipo: 'sinal', para: mb.id, dados: { x: 4 } });
  assert.deepEqual(b.ultima().dados, { x: 4 });
});

test('ping nao responde', async () => {
  const { conectar } = mundo();
  const c = conectar();
  const m = await criar(c);
  await c.mandar({ tipo: 'ping' });
  assert.deepEqual(c.ultima(), m);
});

test('mensagem grande e ignorada', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a);
  await b.mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'B'.repeat(70000) });
  assert.deepEqual(b.recebidas, []);
  const mb = await entrar(b, ma.codigo, 'Bia');
  assert.deepEqual(a.ultima(), { tipo: 'chegou', id: mb.id, apelido: 'Bia', perfil: null, foto: 0, cor: null });
});

test('segundo criar na mesma conexao e ignorado', async () => {
  const { conectar } = mundo();
  const c = conectar();
  await Promise.all([c.mandar({ tipo: 'criar', apelido: 'Ana' }), c.mandar({ tipo: 'criar', apelido: 'Ana' })]);
  assert.equal(c.recebidas.length, 1);
});

test('ipDoCliente usa o CF-Connecting-IP', () => {
  assert.equal(ipDoCliente(new Headers({ 'CF-Connecting-IP': '5.5.5.5' })), '5.5.5.5');
  assert.equal(ipDoCliente(new Headers()), 'desconhecido');
});

async function errarCodigo(conectar, vezes, ip = '1.1.1.1') {
  for (let i = 0; i < vezes; i++) assert.equal((await entrar(conectar(ip), 'ZZZ-ZZZ')).motivo, 'codigo_invalido');
}

test('codigo errado repetido bloqueia', async () => {
  const { conectar } = mundo();
  await errarCodigo(conectar, 10);
  const c = conectar();
  assert.deepEqual(await entrar(c, 'ZZZ-ZZZ'), { tipo: 'erro', motivo: 'muitas_tentativas' });
  assert.equal(c.fechada, true);
});

test('bloqueado nem com codigo certo nem para criar', async () => {
  const { conectar } = mundo();
  const ma = await criar(conectar('9.9.9.9'));
  await errarCodigo(conectar, 10);
  assert.equal((await entrar(conectar(), ma.codigo)).motivo, 'muitas_tentativas');
  assert.equal((await criar(conectar())).motivo, 'muitas_tentativas');
});

test('bloqueio e por ip', async () => {
  const { conectar } = mundo();
  await errarCodigo(conectar, 10);
  assert.equal((await criar(conectar('7.7.7.7'))).tipo, 'entrou');
});

test('entrou traz iceServers', async () => {
  const { conectar } = mundo({ obterIceServers: async () => [{ urls: ['turn:x'] }] });
  const ma = await criar(conectar());
  const mb = await entrar(conectar(), ma.codigo);
  assert.deepEqual(ma.iceServers, [{ urls: ['turn:x'] }]);
  assert.deepEqual(mb.iceServers, [{ urls: ['turn:x'] }]);
});

test('busca o TURN antes de entrar na sala', async () => {
  // enquanto a busca do TURN de Bia demora, Caio entra: ele nao pode ver Bia
  // na sala antes de ela receber o "entrou"
  let liberar;
  const travado = new Promise((r) => (liberar = r));
  let chamadas = 0;
  const { conectar } = mundo({
    obterIceServers: async () => {
      chamadas++;
      if (chamadas === 2) await travado;
      return STUN_PADRAO;
    },
  });
  const ma = await criar(conectar());
  const b = conectar();
  const pedidoBia = entrar(b, ma.codigo, 'Bia');
  const mc = await entrar(conectar(), ma.codigo, 'Caio');
  assert.deepEqual(mc.participantes.map((p) => p.apelido), ['Ana']);
  liberar();
  const mb = await pedidoBia;
  assert.deepEqual(mb.participantes.map((p) => p.apelido), ['Ana', 'Caio']);
});

// --- voltar depois de uma queda (reconexao) ---

test('entrou traz uma chave secreta so para quem entrou', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a);
  const mb = await entrar(b, ma.codigo);
  assert.match(ma.chave, /^[0-9a-f]{32}$/);
  assert.notEqual(ma.chave, mb.chave);
  assert.equal(JSON.stringify(mb.participantes).includes(ma.chave), false);
  assert.equal(JSON.stringify(a.recebidas).includes(mb.chave), false);
});

test('voltar com id e chave certos tira a conexao antiga', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a, 'Ana');
  const mb = await entrar(b, ma.codigo, 'Bia');
  const b2 = conectar();
  await b2.mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'Bia', voltando: { id: mb.id, chave: mb.chave } });
  const mb2 = b2.ultima();
  assert.equal(mb2.tipo, 'entrou');
  assert.deepEqual(mb2.participantes, [{ id: ma.id, apelido: 'Ana', perfil: null, foto: 0, cor: null }]);
  assert.equal(b.fechada, true);
  assert.deepEqual(a.recebidas.slice(-2), [
    { tipo: 'saiu', id: mb.id },
    { tipo: 'chegou', id: mb2.id, apelido: 'Bia', perfil: null, foto: 0, cor: null },
  ]);
});

test('conexao antiga tirada nao avisa saiu de novo ao fechar', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a);
  const mb = await entrar(b, ma.codigo);
  await conectar().mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'Bia', voltando: { id: mb.id, chave: mb.chave } });
  b.fechar();
  assert.equal(a.recebidas.filter((m) => m.tipo === 'saiu').length, 1);
});

test('voltar para a sala onde so sobrou a conexao antiga', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const ma = await criar(a, 'Ana');
  const a2 = conectar();
  await a2.mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'Ana', voltando: { id: ma.id, chave: ma.chave } });
  assert.equal(a2.ultima().tipo, 'entrou');
  assert.equal(a2.ultima().codigo, ma.codigo);
  assert.deepEqual(a2.ultima().participantes, []);
  assert.equal(a.fechada, true);
});

test('chave errada nao derruba ninguem', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a, 'Ana');
  const mb = await entrar(b, ma.codigo, 'Bia');
  const c = conectar();
  await c.mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'Caio', voltando: { id: mb.id, chave: 'errada' } });
  assert.equal(b.fechada, false);
  assert.equal(c.ultima().participantes.length, 2);
});

test('voltando estranho e ignorado', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const ma = await criar(a);
  for (const voltando of [null, 'x', { id: ma.id }, { id: ma.id, chave: 5 }]) {
    await conectar().mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'Bia', voltando });
  }
  assert.equal(a.fechada, false);
});

test('voltar numa sala cheia funciona (a vaga era da conexao antiga)', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const ma = await criar(a);
  let ultima;
  for (let i = 0; i < 4; i++) ultima = await entrar(conectar(), ma.codigo, `P${i}`);
  const volta = conectar();
  await volta.mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'P3', voltando: { id: ultima.id, chave: ultima.chave } });
  assert.equal(volta.ultima().tipo, 'entrou');
  assert.equal(volta.ultima().participantes.length, 4);
});

test('voltar com codigo errado nao derruba a conexao antiga', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a);
  const mb = await entrar(b, ma.codigo);
  await conectar().mandar({ tipo: 'entrar', codigo: 'ZZZ-ZZZ', apelido: 'Bia', voltando: { id: mb.id, chave: mb.chave } });
  assert.equal(b.fechada, false);
});

test('servidor reiniciou: o primeiro a voltar recria a sala com o mesmo codigo', async () => {
  const { conectar } = mundo();
  const a = conectar();
  const b = conectar();
  const ma = await criar(a, 'Ana');
  const mb = await entrar(b, ma.codigo, 'Bia');
  a.fechar();
  b.fechar(); // sala apagada, como num reinicio
  const a2 = conectar();
  await a2.mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'Ana', voltando: { id: ma.id, chave: ma.chave } });
  assert.equal(a2.ultima().tipo, 'entrou');
  assert.equal(a2.ultima().codigo, ma.codigo);
  const b2 = conectar();
  await b2.mandar({ tipo: 'entrar', codigo: ma.codigo, apelido: 'Bia', voltando: { id: mb.id, chave: mb.chave } });
  assert.deepEqual(b2.ultima().participantes.map((p) => p.apelido), ['Ana']);
});

test('sem voltando, codigo de sala que nao existe continua invalido', async () => {
  const { conectar } = mundo();
  assert.deepEqual(await entrar(conectar(), 'K7P-2QX'), { tipo: 'erro', motivo: 'codigo_invalido' });
});

test('voltando com codigo fora do formato continua invalido', async () => {
  const { conectar } = mundo();
  const c = conectar();
  await c.mandar({ tipo: 'entrar', codigo: 'XXXX', apelido: 'Ana', voltando: { id: 'a', chave: 'b' } });
  assert.deepEqual(c.ultima(), { tipo: 'erro', motivo: 'codigo_invalido' });
});

test('voltando inventado nao escapa do limite', async () => {
  const { conectar } = mundo();
  const tentar = async () => {
    const c = conectar();
    await c.mandar({ tipo: 'entrar', codigo: 'K7P-2QX', apelido: 'X', voltando: { id: 'x', chave: 'x' } });
    const m = c.ultima();
    c.fechar();
    return m;
  };
  for (let i = 0; i < 10; i++) assert.equal((await tentar()).tipo, 'entrou');
  assert.equal((await tentar()).motivo, 'muitas_tentativas');
});

test('criar salas sem parar bloqueia e nao gera mais credencial TURN', async () => {
  let geradas = 0;
  const { conectar } = mundo({ obterIceServers: async () => (geradas++, STUN_PADRAO) });
  for (let i = 0; i < 10; i++) assert.equal((await criar(conectar())).tipo, 'entrou');
  assert.equal((await criar(conectar())).motivo, 'muitas_tentativas');
  assert.equal(geradas, 10);
});
