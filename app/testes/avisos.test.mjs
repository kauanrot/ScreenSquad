import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoAviso, textoAtualizacao, textoPessoas, textoQuemEsta } from '../renderer/js/avisos.js';

test('cada motivo tem o texto certo', () => {
  assert.equal(textoAviso('codigo_invalido'), 'Código não encontrado. Confira e tente de novo.');
  assert.equal(textoAviso('sala_cheia'), 'O servidor está cheio (máximo de 5 pessoas ao mesmo tempo).');
  assert.equal(textoAviso('apelido_invalido'), 'Digite um nome.');
  assert.equal(textoAviso('foto_invalida'), 'Não deu para usar essa imagem. Escolha uma foto JPG, PNG ou WebP.');
  assert.equal(textoAviso('chave_invalida'), 'Essa chave não está certa. Copie de novo no outro PC.');
  assert.match(textoAviso('chave_sem_perfil'), /não tem perfil salvo/);
  assert.equal(textoAviso('servidor_fora'), 'Não foi possível falar com o servidor.');
  assert.equal(textoAviso('conexao_caiu'), 'A conexão com o servidor caiu.');
  assert.equal(textoAviso('sem_microfone'), 'Não foi possível usar o microfone.');
  assert.equal(textoAviso('sem_camera'), 'Não foi possível usar a câmera.');
  assert.equal(textoAviso('microfone_desconectado'), 'O microfone foi desconectado.');
  assert.equal(textoAviso('camera_desconectado'), 'A câmera foi desconectada.');
  assert.equal(textoAviso('sem_tela'), 'Não foi possível compartilhar a tela.');
  assert.equal(textoAviso('sem_som_programa'), 'Não deu para pegar o som do programa; a tela vai sem som.');
  assert.equal(textoAviso('muitas_tentativas'), 'Muitas tentativas. Espere um minuto e tente de novo.');
  assert.equal(textoAviso('servidor_acordando'), 'Conectando ao servidor, aguarde...');
  assert.equal(textoAviso('reconectando'), 'A conexão caiu. Voltando para a sala...');
  assert.equal(textoAviso('reconexao_falhou'), 'A conexão caiu e não deu para voltar para a sala.');
});

test('motivo desconhecido tem texto generico', () => {
  assert.equal(textoAviso('qualquer_coisa'), 'Algo deu errado. Tente de novo.');
  assert.equal(textoAviso(undefined), 'Algo deu errado. Tente de novo.');
});

test('texto da versao nova pronta para instalar', () => {
  assert.equal(textoAtualizacao('0.4.1'), 'Versão 0.4.1 pronta.');
});

test('textoPessoas conta quem esta na sala', () => {
  assert.equal(textoPessoas(1), 'Só você aqui');
  assert.equal(textoPessoas(4), '4 pessoas aqui');
});

test('todo motivo que o servidor manda tem texto proprio', () => {
  const motivos = [
    'fora_do_servidor', 'removido', 'excluido', 'outro_pc', 'so_o_dono', 'dono_nao_sai', 'ja_tem_servidor', 'sem_servidor',
    'sem_perfil', 'nao_e_membro', 'servidor_cheio', 'nome_invalido', 'cor_invalida', 'sem_chave',
  ];
  for (const m of motivos) assert.notEqual(textoAviso(m), textoAviso('qualquer_coisa'), m);
});

test('quem esta no servidor', () => {
  assert.equal(textoQuemEsta([]), 'Ninguém aqui agora');
  assert.equal(textoQuemEsta(['Caio']), 'Caio está aqui');
  assert.equal(textoQuemEsta(['Caio', 'Bia']), 'Caio e Bia estão aqui');
  assert.equal(textoQuemEsta(['Caio', 'Bia', 'Duda', 'Rafa']), 'Caio, Bia e mais 2 estão aqui');
});
