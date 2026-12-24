import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NOMES_ATALHO,
  EXPLICA_ATALHO,
  atalhoDoTeclado,
  atalhoDoMouse,
  textoAtalho,
  lerAtalhos,
  mesmoAtalho,
  acaoDoAtalho,
  escolherTela,
  criarToc,
  microfoneAberto,
} from '../renderer/js/atalhos.js';

const tecla = (code, key, extra = {}) => ({ code, key, ctrlKey: false, shiftKey: false, altKey: false, ...extra });

test('tres atalhos, nessa ordem', () => {
  assert.deepEqual(NOMES_ATALHO, { mutar: 'Mutar microfone', falar: 'Apertar para falar', tela: 'Compartilhar tela' });
});

test('letra vira o codigo do Windows, com os modificadores', () => {
  assert.deepEqual(atalhoDoTeclado(tecla('KeyM', 'M', { ctrlKey: true, shiftKey: true })), {
    tecla: 0x4d, ctrl: true, shift: true, alt: false, nome: 'M',
  });
});

test('letra minuscula aparece maiuscula', () => {
  assert.equal(atalhoDoTeclado(tecla('KeyV', 'v')).nome, 'V');
});

test('numeros, F1-F24, teclado numerico e espaco', () => {
  assert.equal(atalhoDoTeclado(tecla('Digit5', '5')).tecla, 0x35);
  assert.equal(atalhoDoTeclado(tecla('F1', 'F1')).tecla, 0x70);
  assert.equal(atalhoDoTeclado(tecla('F24', 'F24')).tecla, 0x87);
  assert.equal(atalhoDoTeclado(tecla('Numpad0', '0')).tecla, 0x60);
  assert.equal(atalhoDoTeclado(tecla('Numpad0', '0')).nome, 'Num 0');
  assert.deepEqual([atalhoDoTeclado(tecla('Space', ' ')).tecla, atalhoDoTeclado(tecla('Space', ' ')).nome], [0x20, 'Espaço']);
});

test('tecla do teclado brasileiro usa o nome que aparece nela', () => {
  const a = atalhoDoTeclado(tecla('Semicolon', 'ç'));
  assert.deepEqual([a.tecla, a.nome], [0xba, 'Ç']);
});

test('so modificador ainda nao e atalho (espera a outra tecla)', () => {
  assert.equal(atalhoDoTeclado(tecla('ControlLeft', 'Control', { ctrlKey: true })), null);
  assert.equal(atalhoDoTeclado(tecla('ShiftRight', 'Shift', { shiftKey: true })), null);
  assert.equal(atalhoDoTeclado(tecla('AltLeft', 'Alt', { altKey: true })), null);
});

test('tecla desconhecida nao vira atalho', () => {
  assert.equal(atalhoDoTeclado(tecla('Fn', 'Fn')), null);
});

test('botoes laterais e do meio do mouse viram atalho', () => {
  assert.deepEqual(atalhoDoMouse({ button: 3 }), { tecla: 0x05, ctrl: false, shift: false, alt: false, nome: 'Mouse 4' });
  assert.equal(atalhoDoMouse({ button: 4 }).tecla, 0x06);
  assert.equal(atalhoDoMouse({ button: 1 }).nome, 'Botão do meio');
});

test('botao esquerdo e direito do mouse nao viram atalho', () => {
  assert.equal(atalhoDoMouse({ button: 0 }), null);
  assert.equal(atalhoDoMouse({ button: 2 }), null);
});

test('texto do atalho', () => {
  assert.equal(textoAtalho({ tecla: 0x4d, ctrl: true, shift: true, alt: false, nome: 'M' }), 'Ctrl + Shift + M');
  assert.equal(textoAtalho({ tecla: 0x53, ctrl: false, shift: false, alt: true, nome: 'S' }), 'Alt + S');
  assert.equal(textoAtalho(null), 'Nenhum');
});

test('lerAtalhos: nada salvo vem tudo vazio', () => {
  assert.deepEqual(lerAtalhos(null), { mutar: null, falar: null, tela: null });
});

test('lerAtalhos: le o que foi salvo', () => {
  const v = { tecla: 0x56, ctrl: false, shift: false, alt: false, nome: 'V' };
  assert.deepEqual(lerAtalhos(JSON.stringify({ falar: v })), { mutar: null, falar: v, tela: null });
});

test('lerAtalhos: texto quebrado ou atalho estranho vira vazio', () => {
  assert.deepEqual(lerAtalhos('{quebrado'), { mutar: null, falar: null, tela: null });
  assert.deepEqual(lerAtalhos(JSON.stringify({ falar: { tecla: 'V' }, outro: { tecla: 1 } })), { mutar: null, falar: null, tela: null });
});

test('mesmoAtalho compara tecla e modificadores', () => {
  const a = { tecla: 0x56, ctrl: false, shift: false, alt: false, nome: 'V' };
  assert.equal(mesmoAtalho(a, { ...a, nome: 'v' }), true);
  assert.equal(mesmoAtalho(a, { ...a, ctrl: true }), false);
  assert.equal(mesmoAtalho(a, null), false);
});

test('acao de cada atalho', () => {
  assert.equal(acaoDoAtalho('mutar', true), 'alternar-microfone');
  assert.equal(acaoDoAtalho('mutar', false), null);
  assert.equal(acaoDoAtalho('falar', true), 'abrir-microfone');
  assert.equal(acaoDoAtalho('falar', false), 'fechar-microfone');
  assert.equal(acaoDoAtalho('tela', true), 'alternar-tela');
  assert.equal(acaoDoAtalho('tela', false), null);
  assert.equal(acaoDoAtalho('outro', true), null);
});

const TELAS = [
  { id: 'screen:1:0', nome: 'Tela 1', tipo: 'tela' },
  { id: 'window:9:0', nome: 'Jogo', tipo: 'janela' },
  { id: 'screen:2:0', nome: 'Tela 2', tipo: 'tela' },
];

test('escolherTela pega a tela pela posicao, ignorando janelas', () => {
  assert.equal(escolherTela(TELAS, 1).id, 'screen:2:0');
  assert.equal(escolherTela(TELAS, 0).id, 'screen:1:0');
});

test('escolherTela volta para a Tela 1 se a escolhida sumiu', () => {
  assert.equal(escolherTela(TELAS, 5).id, 'screen:1:0');
  assert.equal(escolherTela(TELAS, 'x').id, 'screen:1:0');
});

test('escolherTela sem telas devolve null', () => {
  assert.equal(escolherTela([], 0), null);
});

function contextoFalso() {
  const notas = [];
  const ctx = {
    currentTime: 10,
    destination: {},
    createOscillator: () => {
      const o = { frequency: { value: 0 }, connect: () => {}, start: (t) => notas.push(['inicio', o.frequency.value, t]), stop: (t) => notas.push(['fim', t]) };
      return o;
    },
    createGain: () => ({ gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {} }),
  };
  return { ctx, notas };
}

test('toc agudo ao ligar e grave ao desligar, curtinho', () => {
  const { ctx, notas } = contextoFalso();
  const tocar = criarToc(() => ctx);
  tocar(true);
  tocar(false);
  assert.deepEqual(notas, [['inicio', 880, 10], ['fim', 10.08], ['inicio', 440, 10], ['fim', 10.08]]);
});

test('toc cria o contexto de audio uma vez so', () => {
  let criados = 0;
  const { ctx } = contextoFalso();
  const tocar = criarToc(() => (criados++, ctx));
  tocar(true);
  tocar(true);
  assert.equal(criados, 1);
});

test('microfone aberto so com trilha ligada (falar solto deixa a trilha desligada)', () => {
  assert.equal(microfoneAberto(null), false);
  assert.equal(microfoneAberto({ enabled: true }), true);
  assert.equal(microfoneAberto({ enabled: false }), false);
});

test('todo atalho tem explicacao', () => {
  assert.deepEqual(Object.keys(EXPLICA_ATALHO), Object.keys(NOMES_ATALHO));
});

test('atalho salvo por versao antiga, sem acento, aparece com acento', () => {
  const salvo = { tecla: 0x20, ctrl: true, shift: false, alt: false, nome: 'Espaco' };
  assert.equal(textoAtalho(salvo), 'Ctrl + Espaço');
  assert.equal(textoAtalho({ ...salvo, tecla: 0x04, ctrl: false, nome: 'Botao do meio' }), 'Botão do meio');
});
