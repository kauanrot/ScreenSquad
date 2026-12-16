import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  BUILD_MINIMO,
  BYTES_POR_QUADRO,
  suportaSomDoPrograma,
  hwndDaFonte,
  criarCortador,
  criarCapturaSom,
  criarPidDeJanelaWindows,
} from '../som-programa.js';

// --- quando da para pegar o som de um programa so ---

test('captura por programa existe a partir do build 20348 do Windows', () => {
  assert.equal(BUILD_MINIMO, 20348);
});

test('Windows 11 com o capturador: suporta', () => {
  assert.equal(suportaSomDoPrograma({ plataforma: 'win32', versao: '10.0.26300', existe: () => true }), true);
  assert.equal(suportaSomDoPrograma({ plataforma: 'win32', versao: '10.0.20348', existe: () => true }), true);
});

test('Windows 10 nao suporta (usa o som do PC)', () => {
  assert.equal(suportaSomDoPrograma({ plataforma: 'win32', versao: '10.0.19045', existe: () => true }), false);
});

test('sem o capturador compilado ou fora do Windows nao suporta', () => {
  assert.equal(suportaSomDoPrograma({ plataforma: 'win32', versao: '10.0.26300', existe: () => false }), false);
  assert.equal(suportaSomDoPrograma({ plataforma: 'linux', versao: '6.1.0', existe: () => true }), false);
  assert.equal(suportaSomDoPrograma({ plataforma: 'win32', versao: 'estranho', existe: () => true }), false);
});

// --- de qual janela e o som ---

test('janela do seletor vira o numero da janela no Windows', () => {
  assert.equal(hwndDaFonte('window:132456:0'), 132456);
});

test('tela inteira ou id estranho nao tem janela', () => {
  assert.equal(hwndDaFonte('screen:0:0'), null);
  assert.equal(hwndDaFonte('window:abc:0'), null);
  assert.equal(hwndDaFonte('window:0:0'), null);
  assert.equal(hwndDaFonte(undefined), null);
});

test('dono da janela pelo Windows (GetWindowThreadProcessId)', () => {
  const assinaturas = [];
  const koffi = {
    load: () => ({
      func: (assinatura) => {
        assinaturas.push(assinatura);
        return (hwnd, saida) => {
          saida[0] = hwnd === 132456 ? 4321 : 0;
          return 1;
        };
      },
    }),
  };
  const pidDeJanela = criarPidDeJanelaWindows({ plataforma: 'win32', carregar: () => koffi });
  assert.equal(pidDeJanela(132456), 4321);
  assert.equal(pidDeJanela(999), null);
  assert.match(assinaturas[0], /GetWindowThreadProcessId/);
});

test('sem koffi ou fora do Windows nao acha o dono', () => {
  assert.equal(criarPidDeJanelaWindows({ plataforma: 'linux', carregar: () => assert.fail() })(1), null);
  assert.equal(criarPidDeJanelaWindows({ plataforma: 'win32', carregar: () => { throw new Error('x'); } })(1), null);
});

// --- o som chega em pedacos de qualquer tamanho ---

test('cada quadro de som tem 8 bytes (2 canais de float 32)', () => {
  assert.equal(BYTES_POR_QUADRO, 8);
});

test('cortador so entrega quadros inteiros e guarda o resto', () => {
  const cortar = criarCortador();
  assert.equal(cortar(Buffer.alloc(5)).length, 0);
  assert.equal(cortar(Buffer.alloc(13)).length, 16);
  assert.equal(cortar(Buffer.alloc(8)).length, 8);
});

test('cortador nao perde nem troca bytes', () => {
  const cortar = criarCortador();
  const a = cortar(Buffer.from([1, 2, 3]));
  const b = cortar(Buffer.from([4, 5, 6, 7, 8, 9]));
  assert.deepEqual([...a, ...b], [1, 2, 3, 4, 5, 6, 7, 8]);
});

// --- ligar e desligar o capturador ---

function processoFalso() {
  const p = new EventEmitter();
  p.stdout = new EventEmitter();
  p.stderr = new EventEmitter();
  p.stdin = { fechado: false, end() { this.fechado = true; } };
  p.mortos = 0;
  p.kill = () => p.mortos++;
  p.sair = (codigo) => p.emit('exit', codigo);
  return p;
}

function captura() {
  const processos = [];
  const dados = [];
  const fins = [];
  const c = criarCapturaSom({
    iniciar: (pid) => {
      const p = processoFalso();
      p.pid = pid;
      processos.push(p);
      return p;
    },
    aoDados: (b) => dados.push(b),
    aoFim: (motivo) => fins.push(motivo),
  });
  return { c, processos, dados, fins };
}

test('ligar espera o capturador dizer ok', async () => {
  const { c, processos } = captura();
  let ligou = false;
  const p = c.ligar(4321).then(() => (ligou = true));
  await Promise.resolve();
  assert.equal(processos[0].pid, 4321);
  assert.equal(ligou, false);
  processos[0].stderr.emit('data', Buffer.from('ok\n'));
  await p;
  assert.equal(ligou, true);
});

test('som do capturador chega em quadros inteiros', async () => {
  const { c, processos, dados } = captura();
  const p = c.ligar(1);
  processos[0].stderr.emit('data', Buffer.from('ok\n'));
  await p;
  processos[0].stdout.emit('data', Buffer.alloc(12));
  processos[0].stdout.emit('data', Buffer.alloc(4));
  assert.deepEqual(dados.map((d) => d.length), [8, 8]);
});

test('Windows sem suporte (saida 2): ligar falha', async () => {
  const { c, processos } = captura();
  const p = c.ligar(1);
  processos[0].sair(2);
  await assert.rejects(p, /2/);
});

test('capturador que nao abre (erro ao iniciar): ligar falha', async () => {
  const { c, processos } = captura();
  const p = c.ligar(1);
  processos[0].emit('error', new Error('ENOENT'));
  await assert.rejects(p, /ENOENT/);
});

test('desligar fecha a entrada do capturador e nao avisa fim', async () => {
  const { c, processos, fins } = captura();
  const p = c.ligar(1);
  processos[0].stderr.emit('data', Buffer.from('ok\n'));
  await p;
  c.desligar();
  assert.equal(processos[0].stdin.fechado, true);
  processos[0].sair(0);
  assert.deepEqual(fins, []);
});

test('capturador que para sozinho avisa o fim', async () => {
  const { c, processos, fins } = captura();
  const p = c.ligar(1);
  processos[0].stderr.emit('data', Buffer.from('ok\n'));
  await p;
  processos[0].sair(4);
  assert.deepEqual(fins, [4]);
});

test('ligar de novo desliga o capturador anterior', async () => {
  const { c, processos, dados } = captura();
  const p1 = c.ligar(1);
  processos[0].stderr.emit('data', Buffer.from('ok\n'));
  await p1;
  const p2 = c.ligar(2);
  assert.equal(processos[0].stdin.fechado, true);
  processos[1].stderr.emit('data', Buffer.from('ok\n'));
  await p2;
  processos[0].stdout.emit('data', Buffer.alloc(8)); // atrasado do anterior: ignora
  assert.deepEqual(dados, []);
});

test('desligar sem nada ligado nao quebra', () => {
  const { c } = captura();
  c.desligar();
});
