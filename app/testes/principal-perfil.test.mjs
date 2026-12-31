// Confere o perfil ligado no principal.js: envio ao abrir, foto, nomes iguais e volume.
import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { WebSocketFalso } = await import('./falsos.mjs');

const html = readFileSync(new URL('../renderer/index.html', import.meta.url), 'utf8');
document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/, '');
globalThis.WebSocket = WebSocketFalso;
const nada = () => {};
window.screensquad = {
  servidor: 'ws://teste', soTurn: false,
  aoSomPrograma: nada, aoFimSomPrograma: nada, desligarSomPrograma: nada, compartilhandoTela: nada,
  definirAtalhos: nada, aoAtualizacaoPronta: nada, versaoPronta: async () => null, aoAtalho: nada,
  chavePerfil: async () => 'CHAVE',
};
localStorage.setItem('apelido', 'Caio');
localStorage.setItem('perfilConfirmado', '1');
localStorage.setItem('volumes', JSON.stringify({ Bia: { voz: 0.3, tela: 1 } }));
await import('../renderer/js/principal.js');

const $ = (id) => document.getElementById(id);
const ws = () => WebSocketFalso.ultimo();
const passar = () => new Promise((r) => setTimeout(r, 5));
const mandou = () => ws().enviados.map((m) => JSON.parse(m));
const nome = (id) => document.querySelector(`#grade [data-id="${id}"] .nome`).textContent;
const FOTO = '/9j/AAAA';

after(() => {
  $('botao-sair').click();
  setTimeout(() => process.exit(), 50); // a tela inicial continua tentando conectar
});
const S = { id: 'S1', nome: 'Bairro', cor: '#5C6F85', dono: 'aaaa11', codigo: 'AAAAA-BBBBB', membros: [{ perfil: 'aaaa11', nome: 'Caio', foto: 1, dentro: true }] };

test('ao abrir, pega o nome e a foto que estao no servidor', async () => {
  await passar();
  ws().abrir();
  await passar();
  assert.deepEqual(mandou(), [{ tipo: 'inicio', identidade: 'CHAVE' }]);
  const conversa = ws();
  conversa.receber({ tipo: 'inicio', perfil: { id: 'aaaa11', nome: 'Caio', foto: 1, dadosFoto: FOTO } });
  await passar();
  assert.equal($('nome-apelido').textContent, 'Caio');
  assert.ok($('meu-avatar').querySelector('img'));
  assert.equal(conversa.fechado, true);
  assert.equal($('aviso').hidden, true); // fechar a conversa nao e queda
});

test('entra dizendo quem e, com a propria foto no quadro', async () => {
  ws().abrir(); // a conexao da tela inicial
  await passar();
  ws().receber({ tipo: 'inicio', perfil: { id: 'aaaa11', nome: 'Caio', foto: 1 }, servidor: S });
  $('botao-entrar-servidor').click();
  ws().abrir();
  await passar();
  assert.deepEqual(mandou()[0], { tipo: 'entrar', servidor: 'S1', apelido: 'Caio', identidade: 'CHAVE' });
  ws().receber({ tipo: 'entrou', codigo: 'S:S1', id: 'a', chave: 'c', perfil: 'aaaa11', participantes: [], iceServers: [], servidor: S });
  await passar();
  assert.ok(document.querySelector('#grade [data-id="a"] .inicial img'));
});

test('amigo com foto: pede e mostra; sem foto: inicial', () => {
  ws().receber({ tipo: 'chegou', id: 'b', apelido: 'Bia', perfil: 'bbbb22', foto: 3 });
  assert.deepEqual(mandou().at(-1), { tipo: 'foto', perfil: 'bbbb22' });
  assert.equal(document.querySelector('#grade [data-id="b"] .inicial').textContent, 'B');
  ws().receber({ tipo: 'foto', perfil: 'bbbb22', versao: 3, dados: FOTO });
  assert.ok(document.querySelector('#grade [data-id="b"] .inicial img'));
});

test('volume salvo pelo apelido na 0.4 continua valendo', () => {
  assert.equal(document.querySelector('#painel-volume [data-pessoa="b"] [data-volume="voz"] input').value, '30');
});

test('dois com o mesmo nome aparecem diferentes; quando um sai, volta ao normal', () => {
  ws().receber({ tipo: 'chegou', id: 'c', apelido: 'caio', perfil: 'cccc33', foto: 0 });
  assert.deepEqual([nome('a'), nome('c')], ['Caio #AAAA (você)', 'caio #CCCC']);
  assert.equal(document.querySelector('#painel-volume [data-pessoa="c"] .nome-pessoa').textContent, 'caio #CCCC');
  ws().receber({ tipo: 'saiu', id: 'c' });
  assert.equal(nome('a'), 'Caio (você)');
});

test('amigo num servidor ou app antigo (sem perfil) entra normalmente', () => {
  ws().receber({ tipo: 'chegou', id: 'd', apelido: 'Velho' });
  assert.equal(nome('d'), 'Velho');
});

const inicial = (id) => document.querySelector(`#grade [data-id="${id}"] .inicial`);
const cor = (id) => document.querySelector(`#grade [data-id="${id}"]`).style.backgroundColor;
const servidorCom = (...membros) => ({ ...S, membros });
const EU = { perfil: 'aaaa11', nome: 'Caio', foto: 1, cor: null, dentro: true };
const BIA = { perfil: 'bbbb22', nome: 'Bia', foto: 3, cor: null, dentro: true };

test('amigo muda nome, cor e foto no meio da chamada: o quadro muda sem ele sair', () => {
  ws().receber({ tipo: 'servidor', servidor: servidorCom(EU, { ...BIA, nome: 'Bela', cor: '#E01B24', foto: 4 }) });
  assert.equal(nome('b'), 'Bela');
  assert.ok(cor('b'));
  assert.ok(inicial('b').querySelector('img')); // a de antes, enquanto a nova vem
  assert.deepEqual(mandou().at(-1), { tipo: 'foto', perfil: 'bbbb22' });
  assert.equal(document.querySelector('#painel-volume [data-pessoa="b"] .nome-pessoa').textContent, 'Bela');
  assert.equal(document.querySelector('#painel-volume [data-pessoa="b"] [data-volume="voz"] input').value, '30');
  ws().receber({ tipo: 'servidor', servidor: servidorCom(EU, { ...BIA, foto: 0 }) });
  assert.equal(inicial('b').textContent, 'B');
  assert.equal(cor('b'), '');
});

test('editar o meu perfil dentro da chamada: muda na hora e a chamada continua', async () => {
  const sala = ws();
  $('botao-membros').click();
  document.querySelector('#painel-membros .eu-membro').click();
  assert.deepEqual([$('tela-perfil').hidden, $('tela-sala').hidden, $('painel-membros').hidden], [false, false, true]);
  $('campo-apelido').value = 'Zeca';
  $('cores-perfil').children[2].click();
  $('form-perfil').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  assert.equal(nome('a'), 'Zeca (você)');
  assert.ok(cor('a'));
  assert.deepEqual([$('tela-perfil').hidden, $('tela-sala').hidden, sala.fechado], [true, false, false]);
  await passar();
  ws().abrir(); // a conversa a parte que grava
  await passar();
  assert.equal(mandou()[0].tipo, 'salvar-perfil');
  assert.equal(mandou()[0].nome, 'Zeca');
});

test('Esc e o botao Membros fecham o perfil sem salvar', () => {
  const abrir = () => {
    if ($('painel-membros').hidden) $('botao-membros').click();
    document.querySelector('#painel-membros .eu-membro').click();
    $('campo-apelido').value = 'Outro';
  };
  abrir();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal($('tela-perfil').hidden, true);
  abrir();
  $('botao-membros').click();
  assert.deepEqual([$('tela-perfil').hidden, $('painel-membros').hidden], [true, false]);
  abrir();
  $('botao-volume').click();
  assert.equal($('tela-perfil').hidden, true);
  assert.equal(nome('a'), 'Zeca (você)');
});
