import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUN_PADRAO, filtrarPorta53, gerarIceServers } from '../src/turn.js';

const RESPOSTA = {
  iceServers: [
    { urls: ['stun:stun.cloudflare.com:3478'] },
    {
      urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp'],
      username: 'u',
      credential: 'c',
    },
  ],
};

function pedirFalso({ resposta, erro } = {}) {
  const pedir = async (keyId, token) => {
    pedir.chamadas.push([keyId, token]);
    if (erro) throw erro;
    return resposta;
  };
  pedir.chamadas = [];
  return pedir;
}

test('gerarIceServers sem chave devolve so STUN e nao chama a Cloudflare', async () => {
  const pedir = pedirFalso({ resposta: RESPOSTA });
  assert.deepEqual(await gerarIceServers(undefined, undefined, pedir), STUN_PADRAO);
  assert.deepEqual(await gerarIceServers('k', '', pedir), STUN_PADRAO);
  assert.deepEqual(pedir.chamadas, []);
});

test('gerarIceServers com chave devolve o TURN sem a porta 53', async () => {
  const pedir = pedirFalso({ resposta: RESPOSTA });
  const r = await gerarIceServers('k', 't', pedir);
  const turn = r.filter((s) => s.urls.some((u) => u.startsWith('turn:')));
  assert.deepEqual(turn, [{ urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'u', credential: 'c' }]);
  assert.deepEqual(pedir.chamadas, [['k', 't']]);
});

test('gerarIceServers com falha devolve so STUN', async () => {
  assert.deepEqual(await gerarIceServers('k', 't', pedirFalso({ erro: new Error('rede') })), STUN_PADRAO);
});

test('gerarIceServers com resposta estranha devolve so STUN', async () => {
  for (const resposta of [{}, { iceServers: 'x' }, { iceServers: [] }, null]) {
    assert.deepEqual(await gerarIceServers('k', 't', pedirFalso({ resposta })), STUN_PADRAO);
  }
});

test('filtrarPorta53 tira as urls da porta 53 e servidores vazios', () => {
  const lista = [
    { urls: ['turn:a:53?transport=udp', 'turn:a:3478?transport=udp'] },
    { urls: ['turn:b:53'] },
    { urls: 'stun:c:3478' },
  ];
  assert.deepEqual(filtrarPorta53(lista), [{ urls: ['turn:a:3478?transport=udp'] }, { urls: ['stun:c:3478'] }]);
});
