// Situacoes do servidor fixo com varias conexoes: entrar, cheio, outro PC, permissoes, exclusao.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Protocolo } from '../src/protocolo.js';
import { Cadastro } from '../src/cadastro.js';
import { LimiteTentativas } from '../src/limite.js';
import { bancoFalso } from './banco-falso.mjs';

const chave = (letra) => `SQ1-${letra.repeat(48)}`;
const FOTO = Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3, 0xff, 0xd9]).toString('base64');
const COR = '#7A5C8E';
const solto = () => new LimiteTentativas({ maximo: 1000 });

function mundo(opcoes = {}) {
  const abertas = [];
  const sql = bancoFalso();
  let ids = 0;
  let protocolo;
  const ligar = () => {
    abertas.length = 0;
    protocolo = new Protocolo({
      conexoes: () => abertas,
      cadastro: new Cadastro(sql),
      gerarId: () => `id${++ids}`,
      limite: solto(),
      limiteNovos: solto(),
      ...opcoes,
    });
  };
  ligar();
  const conectar = (ip = '1.1.1.1') => {
    const c = {
      dados: { ip },
      recebidas: [],
      fechada: false,
      enviar: (msg) => c.fechada || c.recebidas.push(structuredClone(msg)),
      guardar: (dados) => (c.dados = structuredClone(dados)),
      fechar() {
        if (c.fechada) return;
        c.fechada = true;
        if (abertas.includes(c)) abertas.splice(abertas.indexOf(c), 1);
        protocolo.aoFechar(c);
      },
      mandar: (msg) => protocolo.aoMensagem(c, JSON.stringify(msg)),
      ultima: (tipo) => c.recebidas.findLast((m) => !tipo || m.tipo === tipo),
      quantas: (tipo) => c.recebidas.filter((m) => m.tipo === tipo).length,
    };
    abertas.push(c);
    return c;
  };
  // conexao da tela inicial, com o perfil ja salvo
  const casa = async (letra, nome = letra, foto = null) => {
    const c = conectar();
    await c.mandar({ tipo: 'salvar-perfil', identidade: chave(letra), nome, foto });
    await c.mandar({ tipo: 'inicio', identidade: chave(letra) });
    c.perfil = c.ultima('inicio').perfil.id;
    return c;
  };
  const entrar = async (letra, servidor, extra = {}) => {
    const c = conectar();
    await c.mandar({ tipo: 'entrar', servidor, identidade: chave(letra), apelido: 'mentira', ...extra });
    return c;
  };
  return { conectar, casa, entrar, reiniciar: ligar, sql };
}

async function comServidor(m, amigos = 'b') {
  const a = await m.casa('a', 'Ana', FOTO);
  await a.mandar({ tipo: 'criar-servidor', nome: 'Bairro', cor: COR });
  const s = a.ultima('servidor').servidor;
  const casas = { a };
  for (const l of amigos) {
    casas[l] = await m.casa(l);
    await casas[l].mandar({ tipo: 'usar-codigo', codigo: s.codigo });
  }
  return { ...casas, s };
}

test('criar e usar o codigo: os dois veem o servidor e os membros, sem o codigo interno', async () => {
  const m = mundo();
  const { a, b, s } = await comServidor(m);
  assert.deepEqual(Object.keys(s).sort(), ['codigo', 'cor', 'dono', 'id', 'membros', 'nome']);
  assert.deepEqual(s.membros, [{ perfil: a.perfil, nome: 'Ana', foto: 1, cor: null, dentro: false }]);
  assert.equal(b.ultima('servidor').pedido, 'usar-codigo');
  assert.deepEqual(a.ultima('servidor').servidor, b.ultima('servidor').servidor);
  assert.equal(a.ultima('servidor').servidor.membros.length, 2);
});

test('sem perfil salvo ou com chave estragada nao cria servidor', async () => {
  const c = mundo().conectar();
  await c.mandar({ tipo: 'criar-servidor', identidade: chave('z'), nome: 'X', cor: COR });
  assert.deepEqual(c.ultima(), { tipo: 'recusado', pedido: 'criar-servidor', motivo: 'sem_perfil' });
  await c.mandar({ tipo: 'criar-servidor', identidade: 'errada', nome: 'X', cor: COR });
  assert.equal(c.ultima().motivo, 'chave_invalida');
  await c.mandar({ tipo: 'criar-servidor', nome: 'X', cor: COR });
  assert.equal(c.ultima().motivo, 'chave_invalida');
});

test('entrar no servidor: usa o nome do perfil, avisa quem esta dentro e a tela inicial', async () => {
  const m = mundo();
  const { a, s } = await comServidor(m);
  const sa = await m.entrar('a', s.id);
  const sb = await m.entrar('b', s.id);
  const e = sb.ultima('entrou');
  assert.deepEqual(e.participantes.map((p) => p.apelido), ['Ana']);
  assert.equal(e.servidor.nome, 'Bairro');
  assert.equal(sa.ultima('chegou').apelido, 'b');
  assert.deepEqual(a.ultima('servidor').servidor.membros.map((x) => x.dentro), [true, true]);
  sb.fechar();
  assert.deepEqual(a.ultima('servidor').servidor.membros.map((x) => x.dentro), [true, false]);
  assert.equal(sa.quantas('saiu'), 1);
});

test('quem nao e membro nao entra, nem com o codigo interno digitado', async () => {
  const m = mundo();
  const { s } = await comServidor(m);
  await m.casa('z');
  await m.entrar('a', s.id);
  for (const pedido of [
    { tipo: 'entrar', servidor: s.id, identidade: chave('z'), apelido: 'Z' },
    { tipo: 'entrar', servidor: s.id, apelido: 'Z' },
    { tipo: 'entrar', servidor: { a: 1 }, identidade: chave('a'), apelido: 'Z' },
  ]) {
    const c = m.conectar();
    await c.mandar(pedido);
    assert.deepEqual(c.ultima(), { tipo: 'erro', motivo: 'fora_do_servidor' });
    assert.equal(c.fechada, true);
  }
  for (const codigo of [`S:${s.id}`, `s:${s.id}`.toLowerCase(), s.id, s.codigo]) {
    for (const voltando of [undefined, { id: 'x', chave: 'y' }]) {
      const c = m.conectar();
      await c.mandar({ tipo: 'entrar', codigo, apelido: 'Z', voltando });
      assert.deepEqual(c.ultima(), { tipo: 'erro', motivo: 'codigo_invalido' });
    }
  }
});

test('todos saem, o servidor reinicia: continua la com o mesmo codigo, dono e membros', async () => {
  const m = mundo();
  const { s } = await comServidor(m);
  (await m.entrar('a', s.id)).fechar();
  m.reiniciar();
  const b = await m.casa('b');
  const depois = b.ultima('inicio').servidor;
  assert.equal(depois.codigo, s.codigo);
  assert.equal(depois.dono, s.dono);
  assert.equal(depois.membros.length, 2);
  assert.equal((await m.entrar('b', s.id)).ultima().tipo, 'entrou');
});

test('sexta pessoa recebe cheio; duas ao mesmo tempo na ultima vaga: so uma entra', async () => {
  const m = mundo();
  const { s } = await comServidor(m, 'bcdef');
  for (const l of 'abcd') await m.entrar(l, s.id);
  const [e, f] = await Promise.all([m.entrar('e', s.id), m.entrar('f', s.id)]);
  assert.deepEqual([e.ultima().tipo, f.ultima().tipo].sort(), ['entrou', 'erro']);
  assert.equal([e, f].find((c) => c.fechada).ultima().motivo, 'sala_cheia');
});

test('mesma pessoa por outro PC: a antiga sai com motivo e a vaga e uma so', async () => {
  const m = mundo();
  const { s } = await comServidor(m, 'bcde');
  const todos = [];
  for (const l of 'abcde') todos.push(await m.entrar(l, s.id));
  const outroPC = await m.entrar('b', s.id);
  assert.equal(outroPC.ultima('entrou').participantes.length, 4);
  assert.deepEqual(todos[1].ultima(), { tipo: 'fora', motivo: 'outro_pc' });
  assert.equal(todos[1].fechada, true);
  assert.equal(todos[0].quantas('saiu'), 1);
});

test('queda: volta com a mesma vaga, sem aparecer duas vezes', async () => {
  const m = mundo();
  const { s } = await comServidor(m);
  const sa = await m.entrar('a', s.id);
  const caiu = await m.entrar('b', s.id);
  const { id, chave: segredo } = caiu.ultima('entrou');
  const volta = await m.entrar('b', s.id, { voltando: { id, chave: segredo } });
  assert.equal(volta.ultima('entrou').participantes.length, 1);
  assert.equal(caiu.quantas('fora'), 0);
  assert.equal(sa.quantas('saiu'), 1);
  m.reiniciar();
  assert.equal((await m.entrar('b', s.id, { voltando: { id, chave: segredo } })).ultima('entrou').tipo, 'entrou');
});

test('mensagem forjada de quem nao e dono e recusada, sem derrubar da sala', async () => {
  const m = mundo();
  const { a, s } = await comServidor(m);
  const sb = await m.entrar('b', s.id);
  for (const msg of [
    { tipo: 'mudar-servidor', nome: 'Meu', cor: COR },
    { tipo: 'trocar-codigo' },
    { tipo: 'remover-membro', perfil: a.perfil },
    { tipo: 'passar-dono', perfil: sb.dados.perfil },
    { tipo: 'excluir-servidor' },
    // dizer que e outra pessoa nao adianta dentro da sala
    { tipo: 'excluir-servidor', identidade: chave('a'), dono: a.perfil },
  ]) {
    await sb.mandar(msg);
    assert.deepEqual(sb.ultima(), { tipo: 'recusado', pedido: msg.tipo, motivo: 'so_o_dono' });
  }
  assert.equal(sb.fechada, false);
  await a.mandar({ tipo: 'inicio', identidade: chave('a') });
  assert.equal(a.ultima('inicio').servidor.nome, 'Bairro');
});

test('dono muda o nome de dentro da sala: todos recebem', async () => {
  const m = mundo();
  const { b, s } = await comServidor(m);
  const sa = await m.entrar('a', s.id);
  await sa.mandar({ tipo: 'mudar-servidor', nome: 'Novo', cor: '#112233' });
  assert.equal(sa.ultima('servidor').servidor.nome, 'Novo');
  assert.equal(b.ultima('servidor').servidor.nome, 'Novo');
  assert.equal(b.ultima('servidor').pedido, undefined);
});

test('remover quem esta dentro: sai com aviso e nao volta sem codigo', async () => {
  const m = mundo();
  const { a, b, s } = await comServidor(m);
  const sa = await m.entrar('a', s.id);
  const sb = await m.entrar('b', s.id);
  const voltando = { id: sb.ultima('entrou').id, chave: sb.ultima('entrou').chave };
  await a.mandar({ tipo: 'remover-membro', perfil: b.perfil });
  assert.deepEqual(sb.ultima(), { tipo: 'fora', motivo: 'removido' });
  assert.equal(sb.fechada, true);
  assert.deepEqual(b.ultima(), { tipo: 'fora', motivo: 'removido' });
  assert.equal(b.fechada, false);
  assert.equal(sa.quantas('saiu'), 1);
  assert.equal(a.ultima('servidor').servidor.membros.length, 1);
  assert.equal((await m.entrar('b', s.id, { voltando })).ultima().motivo, 'fora_do_servidor');
  const antes = b.recebidas.length;
  await a.mandar({ tipo: 'trocar-codigo' });
  assert.equal(b.recebidas.length, antes); // o codigo novo nao chega em quem saiu
});

test('excluir com gente dentro: todos saem com aviso e o codigo para de valer', async () => {
  const m = mundo();
  const { a, b, s } = await comServidor(m);
  const sa = await m.entrar('a', s.id);
  const sb = await m.entrar('b', s.id);
  await sa.mandar({ tipo: 'excluir-servidor' });
  assert.deepEqual(sa.recebidas.slice(-2), [
    { tipo: 'servidor', pedido: 'excluir-servidor', servidor: null },
    { tipo: 'fora', motivo: 'excluido' },
  ]);
  for (const c of [sb, a, b]) assert.deepEqual(c.ultima(), { tipo: 'fora', motivo: 'excluido' });
  assert.deepEqual([sa.fechada, sb.fechada, a.fechada, b.fechada], [true, true, false, false]);
  await b.mandar({ tipo: 'usar-codigo', codigo: s.codigo });
  assert.equal(b.ultima().motivo, 'codigo_invalido');
});

test('sair do servidor e trocar por outro codigo avisam quem fica', async () => {
  const m = mundo();
  const { a, b, s } = await comServidor(m, 'bc');
  await b.mandar({ tipo: 'sair-do-servidor' });
  assert.deepEqual(b.ultima('servidor'), { tipo: 'servidor', pedido: 'sair-do-servidor', servidor: null });
  assert.equal(a.ultima('servidor').servidor.membros.length, 2);
  await b.mandar({ tipo: 'criar-servidor', nome: 'Outro', cor: COR });
  const outro = b.ultima('servidor').servidor;
  const c = await m.casa('c');
  const sc = await m.entrar('c', s.id);
  await c.mandar({ tipo: 'usar-codigo', codigo: outro.codigo });
  assert.deepEqual(sc.ultima(), { tipo: 'fora', motivo: 'saiu' });
  assert.equal(c.ultima('servidor').servidor.id, outro.id);
  assert.equal(a.ultima('servidor').servidor.membros.length, 1);
});

test('mudar o proprio nome aparece para os outros membros', async () => {
  const m = mundo();
  const { a, b } = await comServidor(m);
  await b.mandar({ tipo: 'salvar-perfil', identidade: chave('b'), nome: 'Beatriz', foto: null });
  assert.equal(a.ultima('servidor').servidor.membros[1].nome, 'Beatriz');
});

test('foto de membro: vale da tela inicial, nao para quem e de fora', async () => {
  const m = mundo();
  const { a, b } = await comServidor(m);
  await b.mandar({ tipo: 'foto', perfil: a.perfil });
  assert.deepEqual(b.ultima(), { tipo: 'foto', perfil: a.perfil, versao: 1, dados: FOTO });
  const z = await m.casa('z');
  const antes = z.recebidas.length;
  await z.mandar({ tipo: 'foto', perfil: a.perfil });
  assert.equal(z.recebidas.length, antes);
});

test('muitos palpites de codigo e muitos servidores criados sao bloqueados', async () => {
  const m = mundo({ limite: new LimiteTentativas({ maximo: 3 }), limiteServidores: new LimiteTentativas({ maximo: 1 }) });
  const { s } = await comServidor(m, '');
  const z = await m.casa('z');
  for (let i = 0; i < 3; i++) await z.mandar({ tipo: 'usar-codigo', codigo: 'ZZZZZ-ZZZZZ' });
  await z.mandar({ tipo: 'usar-codigo', codigo: s.codigo });
  assert.equal(z.ultima().motivo, 'muitas_tentativas');
  await z.mandar({ tipo: 'criar-servidor', nome: 'X', cor: COR });
  assert.equal(z.ultima().motivo, 'muitas_tentativas');
});

test('sessao de 6 letras (app 0.4) funciona ao lado, sem misturar', async () => {
  const m = mundo();
  const { s } = await comServidor(m);
  const sa = await m.entrar('a', s.id);
  const v = m.conectar();
  await v.mandar({ tipo: 'criar', apelido: 'Velho' });
  const w = m.conectar();
  await w.mandar({ tipo: 'entrar', codigo: v.ultima('entrou').codigo, apelido: 'Outro' });
  assert.equal(w.ultima().participantes.length, 1);
  assert.equal(sa.quantas('chegou'), 0);
  assert.equal(w.ultima().servidor, undefined);
});

test('mudar o perfil dentro da sala avisa todos, sem ninguem sair', async () => {
  const m = mundo();
  const { a, s } = await comServidor(m);
  const [ana, bia] = [await m.entrar('a', s.id), await m.entrar('b', s.id)];
  const saidas = bia.quantas('saiu');
  // outra conexao, como o app faz
  await m.conectar().mandar({ tipo: 'salvar-perfil', identidade: chave('a'), nome: 'Ana Nova', foto: null, cor: '#E01B24' });
  for (const c of [ana, bia]) {
    const eu = c.ultima('servidor').servidor.membros.find((x) => x.perfil === a.perfil);
    assert.deepEqual(eu, { perfil: a.perfil, nome: 'Ana Nova', foto: 0, cor: '#E01B24', dentro: true });
  }
  assert.equal(bia.quantas('saiu'), saidas);
  assert.equal(ana.fechada, false);
});

test('quem entra depois da mudanca ja recebe o perfil novo', async () => {
  const m = mundo();
  const { a, s } = await comServidor(m);
  await m.entrar('a', s.id);
  await m.conectar().mandar({ tipo: 'salvar-perfil', identidade: chave('a'), nome: 'Ana Nova', foto: null, cor: '#E01B24' });
  const bia = await m.entrar('b', s.id);
  const [p] = bia.ultima('entrou').participantes;
  assert.deepEqual([p.apelido, p.foto, p.cor, p.perfil], ['Ana Nova', 0, '#E01B24', a.perfil]);
});
