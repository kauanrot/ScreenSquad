import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sinalizacao } from '../renderer/js/sinalizacao.js';
import { WebSocketFalso } from './falsos.mjs';

function nova() {
  return new Sinalizacao('ws://teste/ws', WebSocketFalso, temporizadorFalso());
}

test('conectar resolve quando o socket abre', async () => {
  const s = nova();
  const p = s.conectar();
  assert.equal(WebSocketFalso.ultimo().url, 'ws://teste/ws');
  WebSocketFalso.ultimo().abrir();
  await p;
});

test('conectar rejeita quando o socket da erro antes de abrir', async () => {
  const s = nova();
  const p = s.conectar();
  WebSocketFalso.ultimo().darErro();
  await assert.rejects(p);
});

test('conectar rejeita quando o socket fecha antes de abrir', async () => {
  const s = nova();
  const p = s.conectar();
  WebSocketFalso.ultimo().cair();
  await assert.rejects(p);
});

test('enviar manda JSON', async () => {
  const s = nova();
  const p = s.conectar();
  WebSocketFalso.ultimo().abrir();
  await p;
  s.enviar({ tipo: 'criar', apelido: 'Ana' });
  assert.deepEqual(WebSocketFalso.ultimo().enviados, ['{"tipo":"criar","apelido":"Ana"}']);
});

test('mensagem recebida vira evento com o nome do tipo', async () => {
  const s = nova();
  const p = s.conectar();
  const ws = WebSocketFalso.ultimo();
  ws.abrir();
  await p;
  let recebido = null;
  s.addEventListener('chegou', (e) => (recebido = e.detail));
  ws.receber({ tipo: 'chegou', id: 'b', apelido: 'Bia' });
  assert.deepEqual(recebido, { tipo: 'chegou', id: 'b', apelido: 'Bia' });
});

test('texto que nao e JSON e ignorado', async () => {
  const s = nova();
  const p = s.conectar();
  const ws = WebSocketFalso.ultimo();
  ws.abrir();
  await p;
  assert.doesNotThrow(() => ws.receber('oi'));
});

test('socket que cai sozinho dispara caiu', async () => {
  const s = nova();
  const p = s.conectar();
  const ws = WebSocketFalso.ultimo();
  ws.abrir();
  await p;
  let caiu = false;
  s.addEventListener('caiu', () => (caiu = true));
  ws.cair();
  assert.equal(caiu, true);
});

test('fechar() nao dispara caiu', async () => {
  const s = nova();
  const p = s.conectar();
  WebSocketFalso.ultimo().abrir();
  await p;
  let caiu = false;
  s.addEventListener('caiu', () => (caiu = true));
  s.fechar();
  assert.equal(caiu, false);
  assert.equal(WebSocketFalso.ultimo().fechado, true);
});

test('fechamento depois de um erro do servidor nao dispara caiu', async () => {
  const s = nova();
  const p = s.conectar();
  const ws = WebSocketFalso.ultimo();
  ws.abrir();
  await p;
  let caiu = false;
  let erro = null;
  s.addEventListener('caiu', () => (caiu = true));
  s.addEventListener('erro', (e) => (erro = e.detail.motivo));
  ws.receber({ tipo: 'erro', motivo: 'codigo_invalido' });
  ws.cair();
  assert.equal(erro, 'codigo_invalido');
  assert.equal(caiu, false);
});

function temporizadorFalso() {
  return {
    funcao: null,
    intervalo: null,
    limpos: [],
    setInterval(f, ms) {
      this.funcao = f;
      this.intervalo = ms;
      return 7;
    },
    clearInterval(id) {
      this.limpos.push(id);
    },
  };
}

test('manda ping a cada intervalo depois de abrir', async () => {
  const relogio = temporizadorFalso();
  const s = new Sinalizacao('ws://teste/ws', WebSocketFalso, relogio);
  const p = s.conectar();
  WebSocketFalso.ultimo().abrir();
  await p;
  assert.equal(relogio.intervalo, 10000);
  relogio.funcao();
  assert.deepEqual(JSON.parse(WebSocketFalso.ultimo().enviados.at(-1)), { tipo: 'ping' });
});

test('nao manda ping antes de abrir', () => {
  const relogio = temporizadorFalso();
  const s = new Sinalizacao('ws://teste/ws', WebSocketFalso, relogio);
  s.conectar().catch(() => {});
  assert.equal(relogio.funcao, null);
});

test('para o ping ao fechar', async () => {
  const relogio = temporizadorFalso();
  const s = new Sinalizacao('ws://teste/ws', WebSocketFalso, relogio);
  const p = s.conectar();
  WebSocketFalso.ultimo().abrir();
  await p;
  s.fechar();
  assert.deepEqual(relogio.limpos, [7]);
});

test('para o ping quando a conexao cai', async () => {
  const relogio = temporizadorFalso();
  const s = new Sinalizacao('ws://teste/ws', WebSocketFalso, relogio);
  const p = s.conectar();
  WebSocketFalso.ultimo().abrir();
  await p;
  WebSocketFalso.ultimo().cair();
  assert.deepEqual(relogio.limpos, [7]);
});

// --- perceber a queda: o servidor responde cada ping com pong ---

async function aberta() {
  const relogio = temporizadorFalso();
  const s = new Sinalizacao('ws://teste/ws', WebSocketFalso, relogio);
  const quedas = [];
  s.addEventListener('caiu', () => quedas.push(1));
  const p = s.conectar();
  WebSocketFalso.ultimo().abrir();
  await p;
  return { s, relogio, quedas, ws: WebSocketFalso.ultimo() };
}

test('com pong a conexao segue', async () => {
  const { relogio, quedas, ws } = await aberta();
  relogio.funcao();
  ws.receber({ tipo: 'pong' });
  relogio.funcao();
  ws.receber({ tipo: 'pong' });
  relogio.funcao();
  assert.deepEqual(quedas, []);
  assert.equal(ws.enviados.length, 3);
});

test('sem pong ate o proximo ping a conexao conta como caida', async () => {
  const { relogio, quedas, ws } = await aberta();
  relogio.funcao();
  relogio.funcao();
  assert.deepEqual(quedas, [1]);
  assert.equal(ws.fechado, true);
  assert.deepEqual(relogio.limpos, [7]);
});

test('queda por falta de pong avisa uma vez so', async () => {
  const { relogio, quedas } = await aberta();
  relogio.funcao();
  relogio.funcao();
  relogio.funcao();
  assert.deepEqual(quedas, [1]);
});

test('qualquer mensagem do servidor tambem prova que a conexao esta viva', async () => {
  const { relogio, quedas, ws } = await aberta();
  relogio.funcao();
  ws.receber({ tipo: 'sinal', de: 'b', dados: {} });
  relogio.funcao();
  assert.deepEqual(quedas, []);
});
