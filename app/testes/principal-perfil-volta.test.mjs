// Quem vem da 0.4 confirma o nome antes de qualquer envio.
// O PC perdeu o nome salvo mas ainda tem a chave: o perfil volta sozinho.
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
localStorage.setItem('apelido', 'Aninha'); // da 0.4
await import('../renderer/js/principal.js');
after(() => setTimeout(() => process.exit(), 50)); // a tela inicial continua tentando conectar
const passar = () => new Promise((r) => setTimeout(r, 5));

test('da tela "Quem é você?" passa para o inicio com o perfil da nuvem', async () => {
  assert.equal(document.getElementById('tela-perfil').hidden, false);
  assert.equal(document.getElementById('titulo-perfil').textContent, 'Quem é você?');
  assert.equal(document.getElementById('campo-apelido').value, 'Aninha');
  await passar();
  WebSocketFalso.ultimo().abrir();
  await passar();
  WebSocketFalso.ultimo().receber({ tipo: 'inicio', perfil: { id: 'x', nome: 'Ana', foto: 1, dadosFoto: '/9j/AAAA' } });
  await passar();
  assert.equal(document.getElementById('tela-inicio').hidden, false);
  assert.equal(document.getElementById('nome-apelido').textContent, 'Ana');
  assert.ok(document.querySelector('#meu-avatar img'));
});

test('aviso de erro some quando a pessoa volta para o inicio', () => {
  const $ = (id) => document.getElementById(id);
  $('botao-editar-perfil').click();
  $('campo-apelido').value = ' ';
  $('form-perfil').dispatchEvent(new Event('submit', { cancelable: true }));
  assert.equal($('aviso').hidden, false);
  $('botao-voltar-perfil').click();
  assert.equal($('aviso').hidden, true);
  assert.equal($('nome-apelido').textContent, 'Ana');
});
