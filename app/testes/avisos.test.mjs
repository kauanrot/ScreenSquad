import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoAviso, textoAtualizacao } from '../renderer/js/avisos.js';

test('cada motivo tem o texto certo', () => {
  assert.equal(textoAviso('codigo_invalido'), 'Codigo nao encontrado. Confira e tente de novo.');
  assert.equal(textoAviso('sala_cheia'), 'Sala cheia (maximo de 5 pessoas).');
  assert.equal(textoAviso('apelido_invalido'), 'Digite um apelido.');
  assert.equal(textoAviso('servidor_fora'), 'Nao foi possivel falar com o servidor.');
  assert.equal(textoAviso('conexao_caiu'), 'A conexao com o servidor caiu.');
  assert.equal(textoAviso('sem_microfone'), 'Nao foi possivel usar o microfone.');
  assert.equal(textoAviso('sem_camera'), 'Nao foi possivel usar a camera.');
  assert.equal(textoAviso('microfone_desconectado'), 'O microfone foi desconectado.');
  assert.equal(textoAviso('camera_desconectado'), 'A camera foi desconectada.');
  assert.equal(textoAviso('sem_tela'), 'Nao foi possivel compartilhar a tela.');
  assert.equal(textoAviso('sem_som_programa'), 'Nao deu para pegar o som do programa; a tela vai sem som.');
  assert.equal(textoAviso('muitas_tentativas'), 'Muitas tentativas. Espere um minuto e tente de novo.');
  assert.equal(textoAviso('servidor_acordando'), 'Conectando ao servidor, aguarde...');
  assert.equal(textoAviso('reconectando'), 'A conexao caiu. Voltando para a sala...');
  assert.equal(textoAviso('reconexao_falhou'), 'A conexao caiu e nao deu para voltar para a sala.');
});

test('motivo desconhecido tem texto generico', () => {
  assert.equal(textoAviso('qualquer_coisa'), 'Algo deu errado. Tente de novo.');
  assert.equal(textoAviso(undefined), 'Algo deu errado. Tente de novo.');
});

test('texto da versao nova pronta para instalar', () => {
  assert.equal(textoAtualizacao('0.4.1'), 'Versao 0.4.1 pronta.');
});
