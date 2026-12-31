import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recorteQuadrado, caberNoFundo, prepararFoto, prepararFundo, desfocarFundo, enderecoDaFoto, LADO, FOTO_MAXIMA, FUNDO_MAXIMO, ARQUIVO_MAXIMO } from '../renderer/js/foto.js';

const jpeg = (bytes) => {
  const b = Buffer.alloc(bytes, 1);
  b.set([0xff, 0xd8, 0xff]);
  return b.toString('base64');
};

// tela de desenho falsa: tamanhoPor(qualidade) diz quantos bytes o JPEG teria
function falsos({ largura = 4000, altura = 3000, tamanhoPor = () => 900, abrirFalha = false } = {}) {
  const registro = { desenhos: [], qualidades: [], fechada: false };
  return {
    registro,
    abrir: async () => {
      if (abrirFalha) throw new Error('nao e imagem');
      return { width: largura, height: altura, close: () => (registro.fechada = true) };
    },
    criarTela: () => ({
      getContext: () => ({
        fillRect() {},
        drawImage(...a) {
          registro.filtro = this.filter;
          registro.desenhos.push(a.slice(1));
        },
      }),
      toDataURL: (tipo, q) => {
        registro.qualidades.push(q);
        return `data:${tipo};base64,${jpeg(tamanhoPor(q))}`;
      },
    }),
  };
}
const arquivo = (size = 1000) => ({ size, type: 'image/png' });

test('recorteQuadrado pega o meio, deitada, em pe e quadrada', () => {
  assert.deepEqual(recorteQuadrado(400, 200), { x: 100, y: 0, lado: 200 });
  assert.deepEqual(recorteQuadrado(200, 500), { x: 0, y: 150, lado: 200 });
  assert.deepEqual(recorteQuadrado(90, 90), { x: 0, y: 0, lado: 90 });
});

test('prepararFoto corta em quadrado e reduz para 128x128', async () => {
  const f = falsos();
  assert.equal(await prepararFoto(arquivo(), f), jpeg(900));
  assert.deepEqual(f.registro.desenhos, [[500, 0, 3000, 3000, 0, 0, LADO, LADO]]);
  assert.equal(f.registro.fechada, true);
});

test('prepararFoto baixa a qualidade ate caber', async () => {
  const f = falsos({ tamanhoPor: (q) => (q > 0.6 ? FOTO_MAXIMA + 1 : 5000) });
  assert.equal(await prepararFoto(arquivo(), f), jpeg(5000));
  assert.ok(f.registro.qualidades.length > 1);
});

test('prepararFoto recusa o que nao e imagem, arquivo gigante e imagem vazia', async () => {
  const recusa = { message: 'foto_invalida' };
  await assert.rejects(prepararFoto(arquivo(), falsos({ abrirFalha: true })), recusa);
  await assert.rejects(prepararFoto(arquivo(ARQUIVO_MAXIMO + 1), falsos()), recusa);
  await assert.rejects(prepararFoto(arquivo(), falsos({ largura: 0 })), recusa);
  await assert.rejects(prepararFoto(arquivo(), falsos({ tamanhoPor: () => FOTO_MAXIMA + 1 })), recusa);
  await assert.rejects(prepararFoto(null, falsos()), recusa);
});

test('enderecoDaFoto so aceita JPEG em base64', () => {
  assert.equal(enderecoDaFoto('/9j/AAAA'), 'data:image/jpeg;base64,/9j/AAAA');
  for (const ruim of [null, undefined, '', 5, 'PHN2Zz4=', '/9j/"><script>', 'https://x']) assert.equal(enderecoDaFoto(ruim), null);
});

test('caberNoFundo reduz sem esticar e nunca aumenta', () => {
  assert.deepEqual(caberNoFundo(5120, 2880), { largura: 2560, altura: 1440 });
  assert.deepEqual(caberNoFundo(1000, 4000), { largura: 360, altura: 1440 });
  assert.deepEqual(caberNoFundo(1200, 750), { largura: 1200, altura: 750 });
});

test('prepararFundo guarda a imagem inteira e baixa a qualidade ate caber', async () => {
  const f = falsos({ largura: 5120, altura: 2880, tamanhoPor: (q) => (q > 0.8 ? FUNDO_MAXIMO + 3 : 6000) });
  assert.equal(await prepararFundo(arquivo(), f), jpeg(6000));
  assert.deepEqual(f.registro.desenhos, [[0, 0, 5120, 2880, 0, 0, 2560, 1440]]);
  await assert.rejects(prepararFundo(arquivo(), falsos({ abrirFalha: true })), { message: 'foto_invalida' });
  await assert.rejects(prepararFundo(arquivo(), falsos({ largura: 0 })), { message: 'foto_invalida' });
});

test('desfocarFundo devolve a imagem pequena e desfocada; a foto do perfil nao leva filtro', async () => {
  const f = falsos({ largura: 2560, altura: 1440 });
  assert.equal(await desfocarFundo(arquivo(), f), jpeg(900));
  assert.deepEqual(f.registro.desenhos, [[0, 0, 2560, 1440, 0, 0, 160, 90]]);
  assert.match(f.registro.filtro, /blur/);
  await prepararFoto(arquivo(), f);
  assert.equal(f.registro.filtro, undefined);
});
