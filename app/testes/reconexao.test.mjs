import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIMITE_VOLTA_MS, pedidoDeVolta, estadoDasTrilhas } from '../renderer/js/reconexao.js';

test('tenta voltar por ate 2 minutos', () => {
  assert.equal(LIMITE_VOLTA_MS, 120000);
});

test('pedido de volta entra na mesma sala dizendo quem era', () => {
  assert.deepEqual(pedidoDeVolta({ codigo: 'K7P-2QX', id: 'id1', chave: 'abc' }), {
    tipo: 'entrar',
    codigo: 'K7P-2QX',
    voltando: { id: 'id1', chave: 'abc' },
  });
});

test('sem sala nao ha para onde voltar', () => {
  assert.equal(pedidoDeVolta({ codigo: null, id: 'id1', chave: 'abc' }), null);
});

test('servidor antigo sem chave: volta mesmo assim, so sem tirar a conexao antiga', () => {
  assert.deepEqual(pedidoDeVolta({ codigo: 'K7P-2QX', id: 'id1', chave: undefined }), { tipo: 'entrar', codigo: 'K7P-2QX' });
});

const trilha = (enabled = true) => ({ enabled });

test('estado reenviado ao voltar: o que estava ligado continua ligado', () => {
  assert.deepEqual(estadoDasTrilhas({ microfone: trilha(), camera: null, tela: trilha(), somTela: null }, '1080p60'), {
    microfone: true,
    camera: false,
    tela: true,
    qualidade: '1080p60',
  });
});

test('estado com tudo desligado', () => {
  assert.deepEqual(estadoDasTrilhas({ microfone: null, camera: null, tela: null, somTela: null }, '1080p60'), {
    microfone: false,
    camera: false,
    tela: false,
  });
});

test('microfone fechado pelo apertar para falar conta como desligado', () => {
  assert.equal(estadoDasTrilhas({ microfone: trilha(false), camera: null, tela: null }, 'x').microfone, false);
});
