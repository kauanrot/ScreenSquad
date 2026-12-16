import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { INTERVALO_BUSCA, criarAtualizador } from '../atualizacao.js';

// electron-updater falso: conta as buscas e deixa o teste disparar os eventos
function updaterFalso({ buscaFalha = false } = {}) {
  const u = new EventEmitter();
  u.buscas = 0;
  u.instalou = null;
  u.checkForUpdates = () => {
    u.buscas++;
    return buscaFalha ? Promise.reject(new Error('sem internet')) : Promise.resolve(null);
  };
  u.quitAndInstall = (silencioso, abrirDepois) => (u.instalou = [silencioso, abrirDepois]);
  return u;
}

function relogioFalso() {
  return {
    funcao: null,
    intervalo: null,
    limpos: [],
    setInterval(f, ms) {
      this.funcao = f;
      this.intervalo = ms;
      return 3;
    },
    clearInterval(id) {
      this.limpos.push(id);
    },
  };
}

function novo(opcoes = {}) {
  const updater = opcoes.updater ?? updaterFalso();
  const relogio = relogioFalso();
  const prontas = [];
  const a = criarAtualizador({
    updater,
    empacotado: opcoes.empacotado ?? true,
    aoPronta: (versao) => prontas.push(versao),
    temporizador: relogio,
  });
  return { a, updater, relogio, prontas };
}

test('procura versao nova a cada 6 horas', () => {
  assert.equal(INTERVALO_BUSCA, 6 * 60 * 60 * 1000);
});

test('ao iniciar procura na hora, baixa sozinho e instala ao fechar', () => {
  const { a, updater, relogio } = novo();
  a.iniciar();
  assert.equal(updater.buscas, 1);
  assert.equal(updater.autoDownload, true);
  assert.equal(updater.autoInstallOnAppQuit, true);
  assert.equal(relogio.intervalo, INTERVALO_BUSCA);
  relogio.funcao();
  assert.equal(updater.buscas, 2);
});

test('rodando do codigo (npm start) nao procura nada', () => {
  const { a, updater, relogio } = novo({ empacotado: false });
  a.iniciar();
  assert.equal(updater.buscas, 0);
  assert.equal(relogio.funcao, null);
});

test('versao baixada avisa a interface uma vez e para de procurar', () => {
  const { a, updater, relogio, prontas } = novo();
  a.iniciar();
  updater.emit('update-downloaded', { version: '0.4.1' });
  assert.deepEqual(prontas, ['0.4.1']);
  assert.equal(a.versaoPronta(), '0.4.1');
  assert.deepEqual(relogio.limpos, [3]);
});

test('sem versao baixada nao ha o que mostrar', () => {
  const { a } = novo();
  a.iniciar();
  assert.equal(a.versaoPronta(), null);
});

test('sem internet ou erro do GitHub nao derruba o app', async () => {
  const { a, updater } = novo({ updater: updaterFalso({ buscaFalha: true }) });
  a.iniciar();
  updater.emit('error', new Error('404'));
  await new Promise((r) => setImmediate(r));
  assert.equal(a.versaoPronta(), null);
});

test('instalar com versao pronta fecha, instala sem perguntar e abre de novo', () => {
  const { a, updater } = novo();
  a.iniciar();
  updater.emit('update-downloaded', { version: '0.4.1' });
  assert.equal(a.instalar(), true);
  assert.deepEqual(updater.instalou, [true, true]);
});

test('instalar sem versao pronta nao faz nada', () => {
  const { a, updater } = novo();
  a.iniciar();
  assert.equal(a.instalar(), false);
  assert.equal(updater.instalou, null);
});

test('iniciar duas vezes nao cria duas buscas periodicas', () => {
  const { a, updater } = novo();
  a.iniciar();
  a.iniciar();
  assert.equal(updater.buscas, 1);
});
