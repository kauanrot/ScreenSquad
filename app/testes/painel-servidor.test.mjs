import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
Element.prototype.animate = undefined; // fecha na hora; a saida animada e de animacao.test
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { PainelServidor } from '../renderer/js/painel-servidor.js';
import { CORES } from '../renderer/js/emblema.js';

const membro = (perfil, nome) => ({ perfil, nome, foto: 0, dentro: false });
const S = { id: 'S1', nome: 'Bairro', cor: CORES[0], dono: 'ana', codigo: 'AAAAA-BBBBB', membros: [membro('ana', 'Ana'), membro('bia', 'Bia')] };
let painel, pedidos, perguntas, avisos, resposta, falha, eventos;
const caixa = () => document.querySelector('.painel-servidor');
const passar = () => new Promise((r) => setTimeout(r));
const clicar = async (seletor) => { caixa().querySelector(seletor).click(); await passar(); };

beforeEach(() => {
  [pedidos, perguntas, avisos, eventos] = [[], [], [], []];
  [resposta, falha] = [{ opcao: false }, null];
  painel = new PainelServidor({
    pedir: async (m) => { pedidos.push(m); if (falha) throw new Error(falha); },
    confirmar: async (p) => (perguntas.push(p), resposta),
    avisar: (m) => avisos.push(m),
    fotoDe: () => null,
    aoAlternar: (a) => eventos.push(a),
  });
  painel.abrir(S, 'ana');
});
afterEach(() => painel.fechar());

test('mostra nome, cor, codigo e membros; no dono nao ha botoes', () => {
  assert.equal(caixa().querySelector('.campo-nome').value, 'Bairro');
  assert.equal(caixa().querySelector('.codigo-atual').textContent, 'AAAAA-BBBBB');
  assert.equal(caixa().querySelector('h3').textContent, 'Membros, 2 de 20');
  const [ana, bia] = caixa().querySelectorAll('li');
  assert.match(ana.textContent, /Ana \(você\).*Dono/);
  assert.equal(ana.querySelector('button'), null);
  assert.equal(bia.querySelectorAll('button').length, 2);
  assert.deepEqual(eventos, [true]);
});

test('salvar manda nome e cor e fecha; nome vazio avisa; recusa mantem aberto', async () => {
  const nome = caixa().querySelector('.campo-nome');
  nome.value = ' ';
  await clicar('.salvar');
  assert.deepEqual(avisos, ['nome_invalido']);
  nome.value = ' Novo ';
  caixa().querySelectorAll('.cores button')[2].click();
  falha = 'servidor_fora';
  await clicar('.salvar');
  assert.deepEqual(pedidos.at(-1), { tipo: 'mudar-servidor', nome: 'Novo', cor: CORES[2] });
  assert.equal(avisos.at(-1), 'servidor_fora');
  assert.ok(caixa());
  falha = null;
  await clicar('.salvar');
  assert.equal(caixa(), null);
});

test('trocar codigo, tornar dono, remover e excluir pedem confirmacao', async () => {
  resposta = null;
  for (const b of ['.trocar-codigo', '.tornar-dono', '.remover', '.excluir']) await clicar(b);
  assert.equal(perguntas.length, 4);
  assert.deepEqual(pedidos, []);
  resposta = { opcao: false };
  for (const b of ['.trocar-codigo', '.tornar-dono', '.remover', '.excluir']) await clicar(b);
  assert.deepEqual(pedidos, [
    { tipo: 'trocar-codigo' }, { tipo: 'passar-dono', perfil: 'bia' }, { tipo: 'remover-membro', perfil: 'bia' }, { tipo: 'excluir-servidor' },
  ]);
});

test('remover sugere trocar o codigo junto; remove primeiro', async () => {
  resposta = { opcao: true };
  await clicar('.remover');
  assert.match(perguntas[0].opcao, /código/);
  assert.deepEqual(pedidos.map((p) => p.tipo), ['remover-membro', 'trocar-codigo']);
});

test('novidade atualiza codigo e membros sem apagar o nome que esta sendo digitado', () => {
  caixa().querySelector('.campo-nome').value = 'Digitan';
  painel.atualizar({ ...S, codigo: 'CCCCC-DDDDD', membros: [S.membros[0]] }, 'ana');
  assert.equal(caixa().querySelector('.campo-nome').value, 'Digitan');
  assert.equal(caixa().querySelector('.codigo-atual').textContent, 'CCCCC-DDDDD');
  assert.equal(caixa().querySelectorAll('li').length, 1);
});

test('deixou de ser dono ou o servidor sumiu: fecha sozinho', () => {
  painel.atualizar({ ...S, dono: 'bia' }, 'ana');
  assert.equal(caixa(), null);
  painel.abrir(S, 'ana');
  painel.atualizar(null, 'ana');
  assert.equal(caixa(), null);
  painel.atualizar(S, 'ana'); // fechado: nao reabre
  assert.equal(caixa(), null);
  assert.deepEqual(eventos, [true, false, true, false]);
});

test('Esc e Cancelar fecham sem mandar nada', () => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(caixa(), null);
  painel.abrir(S, 'ana');
  caixa().querySelector('.cancelar').click();
  assert.equal(caixa(), null);
  assert.deepEqual(pedidos, []);
});

test('clicar duas vezes enquanto espera nao manda duas vezes', async () => {
  let soltar;
  painel.pedir = (m) => (pedidos.push(m), new Promise((r) => (soltar = r)));
  caixa().querySelector('.salvar').click();
  caixa().querySelector('.salvar').click();
  await passar();
  assert.equal(pedidos.length, 1);
  soltar();
});
