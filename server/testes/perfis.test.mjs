import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chaveValida, fotoValida, idDaChave, FOTO_MAXIMA } from '../src/perfis.js';

const jpeg = (bytes = 100) => {
  const b = Buffer.alloc(bytes, 1);
  b.set([0xff, 0xd8, 0xff]);
  b.set([0xff, 0xd9], bytes - 2);
  return b.toString('base64');
};
const CHAVE = `SQ1-${'a'.repeat(48)}`;

test('chaveValida so aceita o formato da chave do app', () => {
  assert.equal(chaveValida(CHAVE), true);
  for (const ruim of [undefined, null, 5, {}, '', 'SQ1-curta', `${CHAVE}x`, ` ${CHAVE}`, `SQ1-${'%'.repeat(48)}`]) {
    assert.equal(chaveValida(ruim), false, String(ruim));
  }
});

test('idDaChave: sempre o mesmo, diferente por chave, e nao mostra a chave', async () => {
  const id = await idDaChave(CHAVE);
  assert.match(id, /^[0-9a-f]{32}$/);
  assert.equal(await idDaChave(CHAVE), id);
  assert.notEqual(await idDaChave(`SQ1-${'b'.repeat(48)}`), id);
});

test('fotoValida aceita JPEG pequeno', () => {
  assert.equal(fotoValida(jpeg()), true);
  assert.equal(fotoValida(jpeg(FOTO_MAXIMA)), true);
});

test('fotoValida recusa grande demais, outro tipo, base64 quebrado e outros valores', () => {
  assert.equal(fotoValida(jpeg(FOTO_MAXIMA + 1)), false);
  assert.equal(fotoValida(Buffer.from('<svg onload=alert(1)>').toString('base64')), false);
  assert.equal(fotoValida(`data:image/jpeg;base64,${jpeg()}`), false);
  assert.equal(fotoValida('/9j/%%%%'), false);
  assert.equal(fotoValida(jpeg().slice(0, -8)), false); // cortada no meio
  for (const ruim of [undefined, null, 5, {}, '']) assert.equal(fotoValida(ruim), false);
});
