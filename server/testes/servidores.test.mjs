import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cadastro } from '../src/cadastro.js';
import { LIMITE_MEMBROS, Recusa, Servidores, corValida, gerarCodigoServidor, limparNomeServidor, normalizarCodigoServidor } from '../src/servidores.js';
import { bancoFalso } from './banco-falso.mjs';

const COR = '#7A5C8E';

function novo() {
  const sql = bancoFalso();
  const cadastro = new Cadastro(sql);
  for (const p of ['ana', 'bia', 'caio']) cadastro.salvarPerfil(p, { nome: p, foto: null });
  return { sql, cadastro, servidores: new Servidores(cadastro) };
}
const recusa = (f, motivo) => assert.throws(f, (e) => e instanceof Recusa && e.motivo === motivo);
const quem = (cadastro, id) => cadastro.membros(id).map((m) => m.perfil);

test('codigo tem 10 letras e aceita digitado de qualquer jeito', () => {
  assert.match(gerarCodigoServidor(), /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.equal(normalizarCodigoServidor(' abcde fghjk '), 'ABCDE-FGHJK');
  assert.equal(normalizarCodigoServidor('abcde-fghjk'), 'ABCDE-FGHJK');
  for (const ruim of ['ABC-DEF', '', null, {}, 'ABCDE-FGHJKL']) assert.equal(normalizarCodigoServidor(ruim), null);
});

test('nome do servidor: sem espaco sobrando, sem quebra de linha, ate 30 letras inteiras', () => {
  assert.equal(limparNomeServidor('  Os\n\tdo   bairro '), 'Os do bairro');
  assert.equal([...limparNomeServidor('😀'.repeat(40))].length, 30);
  for (const ruim of ['  ', null, 5]) assert.equal(limparNomeServidor(ruim), '');
});

test('cor so no formato #RRGGBB', () => {
  assert.equal(corValida(COR), true);
  for (const ruim of ['red', '#fff', 'url(x)', null, '#12345G']) assert.equal(corValida(ruim), false);
});

test('criar: quem cria e dono e membro, e ja sai com o codigo', () => {
  const { cadastro, servidores } = novo();
  const s = servidores.criar('ana', { nome: ' Bairro ', cor: COR });
  assert.equal(s.nome, 'Bairro');
  assert.equal(s.dono, 'ana');
  assert.deepEqual(quem(cadastro, s.id), ['ana']);
  assert.deepEqual(servidores.de('ana'), s);
  recusa(() => servidores.criar('ana', { nome: 'Outro', cor: COR }), 'ja_tem_servidor');
  recusa(() => servidores.criar('bia', { nome: ' ', cor: COR }), 'nome_invalido');
  recusa(() => servidores.criar('bia', { nome: 'X', cor: 'red' }), 'cor_invalida');
});

test('codigo sorteado que ja existe e sorteado de novo', () => {
  const { cadastro } = novo();
  const sorteio = ['AAAAA-AAAAA', 'AAAAA-AAAAA', 'BBBBB-BBBBB'];
  const servidores = new Servidores(cadastro, { sortear: () => sorteio.shift() });
  servidores.criar('ana', { nome: 'A', cor: COR });
  assert.equal(servidores.criar('bia', { nome: 'B', cor: COR }).codigo, 'BBBBB-BBBBB');
});

test('usar codigo entra; repetir nao muda nada; codigo errado recusa', () => {
  const { cadastro, servidores } = novo();
  const s = servidores.criar('ana', { nome: 'A', cor: COR });
  assert.deepEqual(servidores.usarCodigo('bia', s.codigo.toLowerCase()), { servidor: s, saiuDe: null });
  servidores.usarCodigo('bia', s.codigo);
  assert.deepEqual(quem(cadastro, s.id), ['ana', 'bia']);
  recusa(() => servidores.usarCodigo('caio', 'ZZZZZ-ZZZZZ'), 'codigo_invalido');
  recusa(() => servidores.usarCodigo('caio', 'x'), 'codigo_invalido');
});

test('usar outro codigo troca de servidor; o dono nao pode largar o dele', () => {
  const { cadastro, servidores } = novo();
  const a = servidores.criar('ana', { nome: 'A', cor: COR });
  const b = servidores.criar('bia', { nome: 'B', cor: COR });
  servidores.usarCodigo('caio', a.codigo);
  assert.equal(servidores.usarCodigo('caio', b.codigo).saiuDe, a.id);
  assert.deepEqual(quem(cadastro, a.id), ['ana']);
  recusa(() => servidores.usarCodigo('ana', b.codigo), 'dono_nao_sai');
  recusa(() => servidores.sair('ana'), 'dono_nao_sai');
  assert.equal(servidores.de('ana').id, a.id);
});

test('servidor com membros demais recusa, e quem tentou continua onde estava', () => {
  const { cadastro, servidores } = novo();
  const s = servidores.criar('ana', { nome: 'A', cor: COR });
  for (let i = 1; i < LIMITE_MEMBROS; i++) {
    cadastro.salvarPerfil(`p${i}`, { nome: 'P', foto: null });
    servidores.usarCodigo(`p${i}`, s.codigo);
  }
  const b = servidores.criar('bia', { nome: 'B', cor: COR });
  servidores.usarCodigo('caio', b.codigo);
  recusa(() => servidores.usarCodigo('caio', s.codigo), 'servidor_cheio');
  assert.equal(servidores.de('caio').id, b.id);
});

test('quem nao e dono nao mexe em nada; quem nao tem servidor tambem nao', () => {
  const { servidores } = novo();
  const s = servidores.criar('ana', { nome: 'A', cor: COR });
  servidores.usarCodigo('bia', s.codigo);
  const pedidos = (p) => [
    () => servidores.mudar(p, { nome: 'X', cor: COR }),
    () => servidores.trocarCodigo(p),
    () => servidores.remover(p, 'ana'),
    () => servidores.passarDono(p, p),
    () => servidores.excluir(p),
  ];
  for (const f of pedidos('bia')) recusa(f, 'so_o_dono');
  for (const f of [...pedidos('caio'), () => servidores.sair('caio')]) recusa(f, 'sem_servidor');
  assert.deepEqual(servidores.de('ana'), s);
});

test('dono muda nome e cor, e troca o codigo: o velho para de valer, membros ficam', () => {
  const { cadastro, servidores } = novo();
  const s = servidores.criar('ana', { nome: 'A', cor: COR });
  servidores.usarCodigo('bia', s.codigo);
  assert.equal(servidores.mudar('ana', { nome: 'Novo', cor: '#112233' }).nome, 'Novo');
  const novoCodigo = servidores.trocarCodigo('ana').codigo;
  assert.notEqual(novoCodigo, s.codigo);
  recusa(() => servidores.usarCodigo('caio', s.codigo), 'codigo_invalido');
  servidores.usarCodigo('caio', novoCodigo);
  assert.deepEqual(quem(cadastro, s.id), ['ana', 'bia', 'caio']);
});

test('remover, passar para outro dono e sair', () => {
  const { cadastro, servidores } = novo();
  const s = servidores.criar('ana', { nome: 'A', cor: COR });
  servidores.usarCodigo('bia', s.codigo);
  recusa(() => servidores.remover('ana', 'ana'), 'dono_nao_sai');
  recusa(() => servidores.remover('ana', 'caio'), 'nao_e_membro');
  recusa(() => servidores.passarDono('ana', 'caio'), 'nao_e_membro');
  assert.equal(servidores.passarDono('ana', 'bia').dono, 'bia');
  recusa(() => servidores.excluir('ana'), 'so_o_dono');
  assert.equal(servidores.sair('ana'), s.id);
  assert.deepEqual(quem(cadastro, s.id), ['bia']);
  servidores.usarCodigo('caio', s.codigo);
  servidores.remover('bia', 'caio');
  assert.equal(servidores.de('caio'), null);
});

test('excluir apaga de verdade e devolve quem estava', () => {
  const { sql, servidores } = novo();
  const s = servidores.criar('ana', { nome: 'A', cor: COR });
  servidores.usarCodigo('bia', s.codigo);
  assert.deepEqual(servidores.excluir('ana'), { id: s.id, membros: ['ana', 'bia'] });
  assert.equal(sql.exec('SELECT * FROM servidores').toArray().length + sql.exec('SELECT * FROM membros').toArray().length, 0);
});

test('reiniciar mantem servidor, dono e membros', () => {
  const { sql, servidores } = novo();
  const s = servidores.criar('ana', { nome: 'A', cor: COR });
  servidores.usarCodigo('bia', s.codigo);
  const depois = new Servidores(new Cadastro(sql));
  assert.deepEqual(depois.de('bia'), s);
});
