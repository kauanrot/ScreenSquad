import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modoDoSom, emQuadros, criarSomDoPrograma } from '../renderer/js/som-programa.js';

test('janela com som e Windows 11: so o som do programa', () => {
  assert.equal(modoDoSom({ id: 'window:1:0', comSom: true }, true), 'programa');
});

test('tela inteira com som: som do PC', () => {
  assert.equal(modoDoSom({ id: 'screen:0:0', comSom: true }, true), 'pc');
});

test('janela com som no Windows 10: som do PC', () => {
  assert.equal(modoDoSom({ id: 'window:1:0', comSom: true }, false), 'pc');
});

test('sem som marcado: nenhum', () => {
  assert.equal(modoDoSom({ id: 'window:1:0', comSom: false }, true), 'nenhum');
  assert.equal(modoDoSom({ id: 'screen:0:0', comSom: false }, true), 'nenhum');
});

test('bytes do processo principal viram floats (mesmo fora do alinhamento)', () => {
  const f = new Float32Array([0.25, -0.5]);
  const bytes = new Uint8Array(12);
  bytes.set(new Uint8Array(f.buffer), 3);
  const desalinhado = bytes.subarray(3, 11);
  assert.deepEqual([...emQuadros(desalinhado)], [0.25, -0.5]);
});

// ponte e tocador falsos
function mundo({ liga = true } = {}) {
  const ponte = {
    pedidos: [],
    desligados: 0,
    aoDados: null,
    aoFim: null,
    ligarSomPrograma: async (id) => {
      ponte.pedidos.push(id);
      return liga;
    },
    desligarSomPrograma: () => ponte.desligados++,
    aoSomPrograma: (f) => (ponte.aoDados = f),
    aoFimSomPrograma: (f) => (ponte.aoFim = f),
  };
  const tocadores = [];
  const criarTocador = async () => {
    const t = { recebidos: [], parado: false, trilha: { kind: 'audio', stop() { t.parado = true; } } };
    t.receber = (q) => t.recebidos.push(q);
    t.parar = () => (t.parado = true);
    tocadores.push(t);
    return t;
  };
  return { ponte, tocadores, som: criarSomDoPrograma({ ponte, criarTocador }) };
}

test('ligar pede o som da janela e devolve a trilha', async () => {
  const { ponte, tocadores, som } = mundo();
  const trilha = await som.ligar('window:7:0');
  assert.deepEqual(ponte.pedidos, ['window:7:0']);
  assert.equal(trilha, tocadores[0].trilha);
});

test('som que chega vai para o tocador', async () => {
  const { ponte, tocadores, som } = mundo();
  await som.ligar('window:7:0');
  ponte.aoDados(new Uint8Array(new Float32Array([0.5, 0.5]).buffer));
  assert.deepEqual([...tocadores[0].recebidos[0]], [0.5, 0.5]);
});

test('se o processo principal nao conseguir, nao ha trilha', async () => {
  const { tocadores, som } = mundo({ liga: false });
  assert.equal(await som.ligar('window:7:0'), null);
  assert.equal(tocadores.length, 0);
});

test('desligar para o capturador e o tocador', async () => {
  const { ponte, tocadores, som } = mundo();
  await som.ligar('window:7:0');
  som.desligar();
  assert.equal(ponte.desligados, 1);
  assert.equal(tocadores[0].parado, true);
  ponte.aoDados(new Uint8Array(8)); // atrasado: ignora
  assert.equal(tocadores[0].recebidos.length, 0);
});

test('desligar sem nada ligado nao quebra nem chama o principal', () => {
  const { ponte, som } = mundo();
  som.desligar();
  assert.equal(ponte.desligados, 0);
});

test('o capturador parou sozinho: para o tocador', async () => {
  const { ponte, tocadores, som } = mundo();
  await som.ligar('window:7:0');
  ponte.aoFim();
  assert.equal(tocadores[0].parado, true);
});

test('tocador que nao abre: desliga o capturador e segue sem trilha', async () => {
  const ponte = {
    desligados: 0,
    ligarSomPrograma: async () => true,
    desligarSomPrograma: () => ponte.desligados++,
    aoSomPrograma: () => {},
    aoFimSomPrograma: () => {},
  };
  const som = criarSomDoPrograma({ ponte, criarTocador: async () => { throw new Error('worklet'); } });
  assert.equal(await som.ligar('window:7:0'), null);
  assert.equal(ponte.desligados, 1);
});
