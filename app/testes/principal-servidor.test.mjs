// Confere o servidor fixo ligado no principal.js: criar, trocar, sair, ser removido, cair.
import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
Element.prototype.animate = undefined; // fecha na hora; a saida animada e de animacao.test
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { WebSocketFalso, trilhaFalsa } = await import('./falsos.mjs');

const html = readFileSync(new URL('../renderer/index.html', import.meta.url), 'utf8');
document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/, '');
globalThis.WebSocket = WebSocketFalso;
const trilhas = [];
Object.defineProperty(navigator, 'mediaDevices', {
  configurable: true,
  value: { getUserMedia: async ({ video }) => {
    const t = trilhaFalsa(video ? 'video' : 'audio');
    trilhas.push(t);
    return { getAudioTracks: () => [t], getVideoTracks: () => [t] };
  } },
});
const no = () => ({ connect() {}, getFloatTimeDomainData() {} });
globalThis.AudioContext = class { createAnalyser = no; createMediaStreamSource = no; close() {} };
const nada = () => {};
window.screensquad = {
  servidor: 'ws://teste', soTurn: false,
  aoSomPrograma: nada, aoFimSomPrograma: nada, desligarSomPrograma: nada, compartilhandoTela: nada,
  definirAtalhos: nada, aoAtualizacaoPronta: nada, versaoPronta: async () => null, aoAtalho: nada,
  chavePerfil: async () => 'CHAVE',
};
localStorage.setItem('apelido', 'Ana');
localStorage.setItem('perfilConfirmado', '1');
await import('../renderer/js/principal.js');

const $ = (id) => document.getElementById(id);
const ws = () => WebSocketFalso.ultimo();
const passar = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const ultimo = () => JSON.parse(ws().enviados.at(-1));
const enviar = (id) => $(id).dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
const membro = (perfil, nome, dentro = false) => ({ perfil, nome, foto: 0, dentro });
const S = { id: 'S1', nome: 'Bairro', cor: '#5C6F85', dono: 'ana', codigo: 'AAAAA-BBBBB', membros: [membro('ana', 'Ana', true)] };
const COM_BIA = { ...S, membros: [...S.membros, membro('bia', 'Bia')] };
const perfil = { id: 'ana', nome: 'Ana', foto: 0 };
const aviso = () => ($('aviso').hidden ? null : $('aviso').textContent);
const salvo = () => JSON.parse(localStorage.getItem('servidor'))?.servidor ?? null;

// a tela inicial abre duas conexoes: a conversa do perfil e a que fica
async function ligarInicio(servidor) {
  await passar();
  for (let i = 0; i < 2; i++) {
    ws().abrir();
    await passar();
    assert.equal(ultimo().tipo, 'inicio');
    ws().receber({ tipo: 'inicio', perfil, servidor });
    await passar();
  }
}
async function entrar(servidor, id = 'a') {
  ws().abrir();
  await passar();
  ws().receber({ tipo: 'entrou', codigo: 'S:S1', id, chave: 'c', perfil: 'ana', participantes: [], iceServers: [], servidor });
  await passar();
}
test('tela cheia pega a pagina toda: janelas e avisos ficam fora da sala no HTML', () => {
  const codigo = readFileSync(new URL('../renderer/js/principal.js', import.meta.url), 'utf8');
  assert.match(codigo, /document\.documentElement\.requestFullscreen\(\)/);
  assert.equal($('tela-sala').contains($('aviso')), false);
});

after(() => {
  $('botao-sair').click();
  setTimeout(() => process.exit(), 50);
});

test('sem servidor: criar manda nome e cor, entra sozinho e mostra o codigo', async () => {
  await ligarInicio(null);
  $('botao-criar').click();
  assert.equal($('tela-criar').hidden, false);
  $('campo-nome-servidor').value = 'Bairro';
  enviar('form-criar');
  assert.deepEqual(ultimo(), { tipo: 'criar-servidor', nome: 'Bairro', cor: '#5C6F85' });
  const casa = ws();
  casa.receber({ tipo: 'servidor', pedido: 'criar-servidor', servidor: S });
  await passar();
  await entrar(S);
  assert.equal(ultimo().tipo === 'entrar' && ultimo().servidor, 'S1');
  assert.equal(casa.fechado, true); // na sala basta uma conexao
  assert.equal($('titulo-convite').textContent, 'Servidor criado. Chame seus amigos.');
  assert.equal($('nome-sala').textContent, 'Bairro');
  assert.equal(salvo().id, 'S1');
});

test('novidade com a sala aberta: o convite some, o painel Membros mostra quem chegou', () => {
  $('botao-membros').click();
  ws().receber({ tipo: 'servidor', servidor: COM_BIA });
  assert.equal($('convite').hidden, true);
  assert.equal(document.querySelector('#painel-membros .fora .nome-membro').textContent, 'Bia');
  ws().receber({ tipo: 'chegou', id: 'b', apelido: 'Bia', perfil: 'bia', foto: 0 });
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal($('painel-membros').hidden, true);
  assert.equal($('botao-membros').getAttribute('aria-expanded'), 'false');
});

test('dono edita de dentro da sala, pela mesma conexao; recusa vira aviso e nao tira da sala', async () => {
  $('botao-membros').click();
  document.querySelector('#painel-membros .gerir').click();
  document.querySelector('.painel-servidor .salvar').click();
  assert.equal(ultimo().tipo, 'mudar-servidor');
  ws().receber({ tipo: 'recusado', pedido: 'mudar-servidor', motivo: 'so_o_dono' });
  await passar();
  assert.equal(aviso(), 'Só o dono do servidor pode fazer isso.');
  assert.equal($('tela-sala').hidden, false);
  // foto que chega com a janela aberta aparece nela
  ws().receber({ tipo: 'servidor', servidor: { ...COM_BIA, membros: [S.membros[0], { ...membro('bia', 'Bia'), foto: 1 }] } });
  assert.equal(document.querySelectorAll('.painel-servidor .membro img').length, 0);
  ws().receber({ tipo: 'foto', perfil: 'bia', versao: 1, dados: '/9j/AAAA' });
  assert.equal(document.querySelectorAll('.painel-servidor .membro img').length, 1);
  document.querySelector('.painel-servidor .cancelar').click();
});

test('caiu: volta sozinho para o mesmo servidor, com o microfone ligado', async () => {
  $('botao-microfone').click();
  await passar();
  ws().cair();
  await entrar(COM_BIA, 'a2');
  assert.deepEqual(JSON.parse(ws().enviados[0]).voltando, { id: 'a', chave: 'c' });
  assert.equal($('botao-microfone').getAttribute('aria-pressed'), 'true');
  assert.equal(document.querySelectorAll('#grade .quadro').length, 1);
});

test('entrou por outro PC: sai daqui com aviso e nao volta sozinho; o servidor continua salvo', async () => {
  const sala = ws();
  sala.receber({ tipo: 'fora', motivo: 'outro_pc' });
  sala.cair();
  assert.equal($('tela-inicio').hidden, false);
  assert.match(aviso(), /outro PC/);
  assert.equal(trilhas.at(-1).parada, true);
  assert.equal($('nome-servidor').textContent, 'Bairro');
  await passar();
  assert.ok(WebSocketFalso.instancias.every((w) => w.enviados.filter((m) => m.includes('"entrar"')).length <= 1));
});

test('removido enquanto usava: tudo desliga, avisa, e a tela inicial fica sem servidor', async () => {
  await ligarInicio(COM_BIA);
  $('botao-entrar-servidor').click();
  await entrar(COM_BIA, 'a3');
  $('botao-camera').click();
  $('botao-microfone').click();
  await passar();
  ws().receber({ tipo: 'fora', motivo: 'removido' });
  assert.equal(aviso(), 'Você foi removido do servidor.');
  assert.ok(trilhas.every((t) => t.parada));
  assert.equal(salvo(), null);
  assert.equal($('bloco-sem-servidor').hidden, false);
});

test('removido enquanto a internet estava fora: a volta diz o motivo', async () => {
  await ligarInicio(COM_BIA);
  $('botao-entrar-servidor').click();
  await entrar(COM_BIA, 'a4');
  ws().cair();
  ws().abrir();
  await passar();
  ws().receber({ tipo: 'erro', motivo: 'fora_do_servidor' });
  assert.equal(aviso(), 'Você não faz mais parte desse servidor.');
  assert.equal($('tela-inicio').hidden, false);
});

test('servidor cheio ao entrar: avisa e a tela inicial continua funcionando', async () => {
  await ligarInicio(COM_BIA);
  $('botao-entrar-servidor').click();
  ws().abrir();
  await passar();
  ws().receber({ tipo: 'erro', motivo: 'sala_cheia' });
  assert.match(aviso(), /máximo de 5/);
  assert.equal($('botao-entrar-servidor').disabled, false);
  assert.equal($('botao-gerir').disabled, false);
  assert.equal($('linha-quem-esta').hidden, false);
  // volta ao zero para o proximo teste
  $('botao-entrar-servidor').click();
  await entrar(COM_BIA, 'a5');
  $('botao-sair').click();
});

test('membro com servidor: usar outro codigo pede confirmacao antes de trocar', async () => {
  await ligarInicio({ ...COM_BIA, dono: 'bia' });
  $('botao-usar-outro').click();
  $('campo-codigo').value = 'ccccc-ddddd';
  const antes = ws().enviados.length;
  enviar('form-codigo');
  document.querySelector('.confirmacao .cancelar').click();
  await passar();
  assert.equal(ws().enviados.length, antes);
  enviar('form-codigo');
  document.querySelector('.confirmacao .aceitar').click();
  await passar();
  assert.deepEqual(ultimo(), { tipo: 'usar-codigo', codigo: 'ccccc-ddddd' });
  ws().receber({ tipo: 'servidor', pedido: 'usar-codigo', servidor: { ...S, id: 'S2', nome: 'Outro', dono: 'x' } });
  await passar();
  assert.equal($('nome-servidor').textContent, 'Outro');
  assert.equal($('bloco-servidor').hidden, false);
});

test('membro sai pela tela inicial, com confirmacao', async () => {
  $('botao-gerir').click();
  document.querySelector('.confirmacao .aceitar').click();
  await passar();
  assert.deepEqual(ultimo(), { tipo: 'sair-do-servidor' });
  ws().receber({ tipo: 'servidor', pedido: 'sair-do-servidor', servidor: null });
  await passar();
  assert.equal($('bloco-sem-servidor').hidden, false);
});

test('sem internet: o servidor salvo fica na tela com aviso', async () => {
  ws().receber({ tipo: 'servidor', servidor: COM_BIA });
  ws().cair();
  assert.equal($('nome-servidor').textContent, 'Bairro');
  assert.match($('estado-conexao').textContent, /Tentando de novo/);
});
