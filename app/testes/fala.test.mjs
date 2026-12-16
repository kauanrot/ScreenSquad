import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIMIAR_FALA, SEGURA_MS, criarDetectorFala, criarMedidorNivel } from '../renderer/js/fala.js';

function montar() {
  let t = 0;
  const mudancas = [];
  const detector = criarDetectorFala({ aoMudar: (id, falando) => mudancas.push([id, falando]), agora: () => t });
  return { detector, mudancas, passar: (ms) => (t += ms) };
}

test('limiar e tempo que segura o destaque', () => {
  assert.equal(LIMIAR_FALA, 0.03);
  assert.equal(SEGURA_MS, 400);
});

test('acende quando o nivel passa do limiar', () => {
  const { detector, mudancas } = montar();
  detector.atualizar(new Map([['b', 0.01]]));
  assert.deepEqual(mudancas, []);
  detector.atualizar(new Map([['b', 0.2]]));
  assert.deepEqual(mudancas, [['b', true]]);
});

test('nao avisa de novo enquanto continua falando', () => {
  const { detector, mudancas } = montar();
  detector.atualizar(new Map([['b', 0.2]]));
  detector.atualizar(new Map([['b', 0.3]]));
  assert.deepEqual(mudancas, [['b', true]]);
});

test('segura aceso nas pausas curtas entre palavras', () => {
  const { detector, mudancas, passar } = montar();
  detector.atualizar(new Map([['b', 0.2]]));
  passar(300);
  detector.atualizar(new Map([['b', 0]]));
  assert.deepEqual(mudancas, [['b', true]]);
});

test('apaga depois de 400 ms em silencio', () => {
  const { detector, mudancas, passar } = montar();
  detector.atualizar(new Map([['b', 0.2]]));
  passar(400);
  detector.atualizar(new Map([['b', 0]]));
  assert.deepEqual(mudancas, [['b', true], ['b', false]]);
});

test('cada pessoa tem o seu destaque', () => {
  const { detector, mudancas } = montar();
  detector.atualizar(new Map([['b', 0.2], ['c', 0]]));
  detector.atualizar(new Map([['b', 0.2], ['c', 0.5]]));
  assert.deepEqual(mudancas, [['b', true], ['c', true]]);
});

test('quem sumiu da lista apaga', () => {
  const { detector, mudancas } = montar();
  detector.atualizar(new Map([['b', 0.2]]));
  detector.atualizar(new Map());
  assert.deepEqual(mudancas, [['b', true], ['b', false]]);
});

test('quem sumiu sem estar falando nao avisa nada', () => {
  const { detector, mudancas } = montar();
  detector.atualizar(new Map([['b', 0]]));
  detector.atualizar(new Map());
  assert.deepEqual(mudancas, []);
});

test('nivel estranho conta como silencio', () => {
  const { detector, mudancas } = montar();
  detector.atualizar(new Map([['b', undefined], ['c', NaN]]));
  assert.deepEqual(mudancas, []);
});

// --- medidor do meu microfone ---

function contextoFalso(amostra) {
  const ctx = {
    fechado: false,
    ligados: [],
    createMediaStreamSource: (stream) => ({ stream, connect: (no) => ctx.ligados.push(no) }),
    createAnalyser: () => ({
      fftSize: 2048,
      getFloatTimeDomainData: (arr) => arr.fill(amostra),
    }),
    close: async () => {
      ctx.fechado = true;
    },
  };
  return ctx;
}

test('medidor le o volume (RMS) da trilha', () => {
  const ctx = contextoFalso(0.5);
  const medidor = criarMedidorNivel('trilha', { criarContexto: () => ctx, criarStream: (t) => ({ trilhas: t }) });
  assert.equal(medidor.ler(), 0.5);
  assert.equal(ctx.ligados[0].fftSize, 512);
});

test('medidor em silencio le zero', () => {
  const medidor = criarMedidorNivel('trilha', { criarContexto: () => contextoFalso(0), criarStream: () => ({}) });
  assert.equal(medidor.ler(), 0);
});

test('parar fecha o contexto de audio', () => {
  const ctx = contextoFalso(0.1);
  const medidor = criarMedidorNivel('trilha', { criarContexto: () => ctx, criarStream: () => ({}) });
  medidor.parar();
  assert.equal(ctx.fechado, true);
});
