import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diaDe, proximaRotina, rodarRotina } from '../src/rotina.js';
import { Cadastro } from '../src/cadastro.js';
import { bancoFalso } from './banco-falso.mjs';

const H = 3600000;
const DIA = 24 * H;
const MEIO_DIA = Date.parse('2026-12-23T12:00:00-03:00');

function novo() {
  let agora = MEIO_DIA;
  const cadastro = new Cadastro(bancoFalso(), () => agora);
  const enviados = [];
  const enviar = async (texto) => (enviados.push(texto), true);
  const rodar = (com = enviar) => rodarRotina({ cadastro, enviar: com, agora });
  return { cadastro, enviados, rodar, ir: (ms) => (agora += ms), agora: () => agora };
}

test('o dia segue o horario de Brasilia', () => {
  assert.equal(diaDe(Date.parse('2026-12-23T23:59:00-03:00')), '2026-12-23');
  assert.equal(diaDe(Date.parse('2026-12-24T00:01:00-03:00')), '2026-12-24');
});

test('a rotina roda 00:05, sempre no futuro', () => {
  const meiaNoite5 = Date.parse('2026-12-24T00:05:00-03:00');
  assert.equal(proximaRotina(MEIO_DIA), meiaNoite5);
  assert.equal(proximaRotina(meiaNoite5 - 1), meiaNoite5);
  assert.equal(proximaRotina(meiaNoite5), meiaNoite5 + DIA);
});

test('manda o dia que acabou uma vez so; o dia de hoje espera', async () => {
  const m = novo();
  m.cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  await m.rodar();
  assert.equal(m.enviados.length, 0);
  m.ir(DIA);
  assert.equal(await m.rodar(), proximaRotina(m.agora()));
  await m.rodar();
  assert.equal(m.enviados.length, 1);
  assert.match(m.enviados[0], /23\/12\/2026[\s\S]*Usaram: 1 \(`Ana`\)\nPessoas novas: 1\nTotal: 1 pessoa e 0 servidores/);
});

test('dia sem uso nao manda nada', async () => {
  const m = novo();
  m.cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  m.ir(DIA);
  await m.rodar();
  m.ir(DIA);
  await m.rodar();
  assert.equal(m.enviados.length, 1);
});

test('Discord fora: tenta em 1 hora, sem perder nem repetir dia', async () => {
  const m = novo();
  m.cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  m.ir(DIA);
  m.cadastro.marcarUso('a');
  m.ir(DIA);
  assert.equal(await m.rodar(async () => false), m.agora() + H);
  let vez = 0;
  const segundoFalha = async (t) => (vez++ ? false : (m.enviados.push(t), true));
  await m.rodar(segundoFalha);
  await m.rodar();
  assert.deepEqual(m.enviados.map((t) => t.match(/\d\d\/\d\d/)[0]), ['23/12', '24/12']);
});

test('sem link: nada e enviado e os dias nao acumulam', async () => {
  const m = novo();
  m.cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  m.ir(DIA);
  assert.equal(await m.rodar(null), proximaRotina(m.agora()));
  assert.deepEqual(m.cadastro.diasAntesDe('9999'), []);
});

test('link quebrado por mais de 7 dias: os dias velhos sao esquecidos', async () => {
  const m = novo();
  m.cadastro.salvarPerfil('a', { nome: 'Ana', foto: null });
  m.ir(9 * DIA);
  assert.equal(await m.rodar(async () => false), proximaRotina(m.agora()));
  assert.deepEqual(m.cadastro.diasAntesDe('9999'), []);
});

test('perfil sem servidor e 180 dias sem uso e apagado; membro fica', async () => {
  const m = novo();
  for (const p of ['velho', 'membro', 'ativo']) m.cadastro.salvarPerfil(p, { nome: p, foto: null });
  m.cadastro.criarServidor({ id: 'S', nome: 'A', cor: '#000000', dono: 'membro', codigo: 'X' });
  m.cadastro.porMembro('membro', 'S');
  m.ir(100 * DIA);
  m.cadastro.marcarUso('ativo');
  m.ir(81 * DIA);
  await m.rodar();
  assert.equal(m.cadastro.perfil('velho'), null);
  assert.ok(m.cadastro.perfil('membro') && m.cadastro.perfil('ativo'));
});
