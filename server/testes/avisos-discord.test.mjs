import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisoPessoaNova, criarAvisos, enviarDiscord, nomeSeguro, resumoDoDia } from '../src/avisos-discord.js';

const LINK = 'https://discord.com/api/webhooks/1/segredo';

test('nome vira texto puro: nao marca ninguem, nao vira link nem formatacao', () => {
  assert.equal(nomeSeguro('@everyone'), '`@everyone`');
  assert.equal(nomeSeguro('**x** https://a.b'), '`**x** https://a.b`');
  assert.equal(nomeSeguro('a`b``c'), "`a'b''c`");
  assert.equal(nomeSeguro('a\n# b\u202e'), '`a # b`');
  assert.equal(nomeSeguro('\u200b'), '`(sem nome)`');
});

test('aviso de pessoa nova', () => {
  assert.equal(avisoPessoaNova({ nome: 'Ana' }), 'Pessoa nova no ScreenSquad: `Ana`');
});

test('resumo do dia', () => {
  const texto = resumoDoDia({
    dia: '2026-12-23',
    usaram: [{ perfil: 'a', nome: 'Ana', novo: 1 }, { perfil: 'b', nome: 'Bia', novo: 0 }],
    pessoas: 7, servidores: 2, bytes: 1572864,
  });
  assert.equal(texto, [
    '**ScreenSquad em 23/12/2026**',
    'Usaram: 2 (`Ana`, `Bia`)',
    'Pessoas novas: 1',
    'Total: 7 pessoas e 2 servidores',
    'Espaço usado: 1,5 MB de 5 GB',
  ].join('\n'));
});

test('dois com o mesmo nome aparecem separados', () => {
  const usaram = [{ perfil: 'aaaa11', nome: 'Ana', novo: 0 }, { perfil: 'bbbb22', nome: 'ana', novo: 0 }];
  assert.match(resumoDoDia({ dia: '2026-12-23', usaram, pessoas: 2, servidores: 1, bytes: 0 }), /`Ana #AAAA`, `ana #BBBB`/);
});

test('gente demais: corta antes de 2000 letras e diz quantos faltaram', () => {
  const usaram = Array.from({ length: 300 }, (_, i) => ({ perfil: `p${i}`, nome: `Pessoa numero ${i}`, novo: 0 }));
  const texto = resumoDoDia({ dia: '2026-12-23', usaram, pessoas: 300, servidores: 1, bytes: 0 });
  assert.ok(texto.length < 2000);
  assert.match(texto, /Usaram: 300 \(.* e mais \d+\)/);
  assert.match(texto, /Espaço usado/);
});

test('enviar: manda sem marcar ninguem e diz se deu certo', async () => {
  const pedidos = [];
  const pedir = async (url, opcoes) => (pedidos.push([url, opcoes]), { ok: true, status: 204 });
  assert.equal(await enviarDiscord(` ${LINK}\n`, 'oi', pedir), true);
  assert.equal(pedidos[0][0], LINK);
  assert.deepEqual(JSON.parse(pedidos[0][1].body), { content: 'oi', allowed_mentions: { parse: [] } });
});

test('Discord fora do ar, link apagado ou excesso: false, sem erro e sem mostrar o link', async (t) => {
  const escrito = [];
  t.mock.method(console, 'warn', (...a) => escrito.push(a.join(' ')));
  const falhas = [async () => ({ ok: false, status: 404 }), async () => ({ ok: false, status: 429 }), async (u) => { throw new Error(`falhou ${u}`); }];
  for (const pedir of falhas) assert.equal(await enviarDiscord(LINK, 'oi', pedir), false);
  assert.equal(escrito.length, 3);
  assert.equal(escrito.join().includes('segredo'), false);
});

test('sem link configurado os avisos ficam desligados', () => {
  assert.equal(criarAvisos(undefined), null);
  assert.equal(criarAvisos('  '), null);
  assert.equal(typeof criarAvisos(LINK), 'function');
});
