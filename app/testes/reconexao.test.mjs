import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIMITE_VOLTA_MS, pedidoDeVolta, estadoDasTrilhas, avisoDaVolta } from '../renderer/js/reconexao.js';

test('tenta voltar por ate 2 minutos', () => {
  assert.equal(LIMITE_VOLTA_MS, 120000);
});

test('pedido de volta entra na mesma sala dizendo quem era', () => {
  assert.deepEqual(pedidoDeVolta({ servidor: 'S1', id: 'id1', chave: 'abc' }), {
    tipo: 'entrar',
    servidor: 'S1',
    voltando: { id: 'id1', chave: 'abc' },
  });
});

test('sem sala nao ha para onde voltar', () => {
  assert.equal(pedidoDeVolta({ servidor: null, id: 'id1', chave: 'abc' }), null);
});

test('volta recusada: diz o motivo quando ele ajuda', () => {
  assert.equal(avisoDaVolta('fora_do_servidor'), 'fora_do_servidor');
  assert.equal(avisoDaVolta('sala_cheia'), 'sala_cheia');
  assert.equal(avisoDaVolta('qualquer'), 'reconexao_falhou');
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
