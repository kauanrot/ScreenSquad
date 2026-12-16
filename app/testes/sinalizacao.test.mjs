import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sinalizacao } from '../renderer/js/sinalizacao.js';
import { WebSocketFalso } from './falsos.mjs';

function nova() {
  return new Sinalizacao('ws://teste/ws', WebSocketFalso);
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
