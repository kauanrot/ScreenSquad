import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ajeitar, crescerDe, ligarAnimacoes, renovar, semMovimento, sumir, sumirNoLugar, trocarTela, vaiParaFrente } from '../renderer/js/animacao.js';

const passar = (ms) => new Promise((r) => setTimeout(r, ms));
let feitas;
// elemento com lugar na tela e animate() falso
function novo(caixa = { left: 0, top: 0, width: 100, height: 50 }) {
  const el = document.createElement('div');
  el.caixa = caixa;
  el.getBoundingClientRect = () => el.caixa;
  for (const [p, c] of [['offsetLeft', 'left'], ['offsetTop', 'top'], ['offsetWidth', 'width'], ['offsetHeight', 'height']]) {
    Object.defineProperty(el, p, { get: () => el.caixa[c] });
  }
  el.animate = (quadros, opcoes) => {
    const a = { el, quadros, opcoes, cancelada: false, cancel() { this.cancelada = true; } };
    feitas.push(a);
    return a;
  };
  return el;
}
beforeEach(() => {
  feitas = [];
  document.body.replaceChildren();
});

test('sumir: nao recebe mais clique na hora, esmaece e depois sai', async () => {
  const el = novo();
  document.body.append(el);
  sumir(el, 10);
  assert.equal(el.inert, true);
  assert.deepEqual(feitas[0].quadros, { opacity: 0 }); // parte de como estiver: escondido nao pisca
  assert.equal(el.isConnected, true);
  await passar(30);
  assert.equal(el.isConnected, false);
});

test('sumir sem animacao no navegador: sai na hora', () => {
  const el = document.createElement('div');
  el.animate = undefined;
  document.body.append(el);
  sumir(el);
  assert.equal(el.isConnected, false);
});

test('sumirNoLugar: fica onde estava, sem ocupar vaga e sem o id de quem saiu', async () => {
  const grade = document.createElement('main');
  const el = novo({ left: 30, top: 40, width: 100, height: 50 });
  const palco = document.createElement('div');
  el.dataset.id = 'b';
  grade.append(el, palco);
  sumirNoLugar(el, 10);
  assert.equal(grade.lastChild, el);
  assert.deepEqual([el.style.position, el.style.left, el.style.top, el.style.width, el.style.height], ['absolute', '30px', '40px', '100px', '50px']);
  assert.equal(el.dataset.id, undefined);
  await passar(30);
  assert.equal(grade.children.length, 1);
});

test('sumirNoLugar com a sala escondida: sai na hora', () => {
  const el = novo({ left: 0, top: 0, width: 0, height: 0 });
  document.body.append(el);
  sumirNoLugar(el);
  assert.equal(el.isConnected, false);
});

test('ajeitar: quem mudou de lugar desliza; quem ficou parado nao', () => {
  const [a, b] = [novo(), novo()];
  ajeitar([a, b], () => (a.caixa = { left: 200, top: 0, width: 60, height: 50 }), { parado: false });
  assert.equal(feitas.length, 1);
  assert.equal(feitas[0].quadros[0].translate, '-180px 0px'); // do centro antigo para o novo
});

test('ajeitar de novo no meio: parte de onde esta e larga a anterior', () => {
  const a = novo();
  ajeitar([a], () => (a.caixa = { left: 200, top: 0, width: 100, height: 50 }), { parado: false });
  ajeitar([a], () => (a.caixa = { left: 0, top: 0, width: 100, height: 50 }), { parado: false });
  assert.equal(feitas[0].cancelada, true);
  assert.equal(feitas.length, 2);
});

test('movimento reduzido ou sala escondida: muda sem deslizar', () => {
  const a = novo();
  let mudou = 0;
  ajeitar([a], () => { mudou++; a.caixa = { ...a.caixa, left: 90 }; }, { parado: true });
  a.caixa = { left: 0, top: 0, width: 0, height: 0 };
  ajeitar([a], () => { mudou++; a.caixa = { left: 90, top: 0, width: 10, height: 10 }; }, { parado: false });
  assert.equal(mudou, 2);
  assert.equal(feitas.length, 0);
});

test('ajeitar: quem muda de tamanho encolhe do tamanho antigo, sem esticar a imagem', () => {
  const a = novo({ left: 0, top: 0, width: 600, height: 600 });
  ajeitar([a], () => (a.caixa = { left: 0, top: 700, width: 200, height: 100 }), { parado: false });
  assert.equal(feitas[0].quadros[0].scale, '3');
  assert.equal(feitas[0].quadros[0].translate, '200px -450px');
  assert.equal(feitas[0].quadros[1].scale, '1');
});

test('crescerDe: comeca no lugar e no tamanho do quadro; parado ou escondido nao anima', () => {
  const palco = novo({ left: 0, top: 0, width: 1000, height: 500 });
  crescerDe(palco, { left: 0, top: 0, width: 100, height: 100 }, { parado: false });
  assert.deepEqual(feitas[0].quadros[0], { translate: '-450px -200px', scale: '0.1' });
  crescerDe(palco, { left: 0, top: 0, width: 0, height: 0 }, { parado: false });
  crescerDe(palco, { left: 0, top: 0, width: 100, height: 100 }, { parado: true });
  assert.equal(feitas.length, 1);
});

test('Animacoes: ja vem ligadas; so ficam desligadas para quem desligou no app', () => {
  const nova = (salvo = {}) => {
    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    ligarAnimacoes(caixa, { armazenamento: { getItem: (c) => salvo[c] ?? null, setItem: (c, v) => (salvo[c] = v) } });
    return { caixa, salvo };
  };
  const { caixa, salvo } = nova();
  assert.deepEqual([semMovimento(), caixa.checked], [false, true]);
  caixa.checked = false;
  caixa.dispatchEvent(new Event('change'));
  assert.equal(semMovimento(), true);
  assert.equal(nova(salvo).caixa.checked, false); // continua na proxima vez
  nova({ animacoes: 'sim' });
  assert.equal(semMovimento(), false);
});

// ---------- troca de telas ----------

function tela(classe, dentro = '') {
  const el = novo();
  el.className = `tela ${classe}`;
  el.innerHTML = dentro;
  for (const e of el.querySelectorAll('*')) {
    e.animate = (quadros, opcoes) => {
      const a = { el: e, quadros, opcoes, cancelada: false, cancel() { this.cancelada = true; } };
      feitas.push(a);
      return a;
    };
    Object.defineProperty(e, 'offsetWidth', { get: () => (e.closest('[hidden]') && !e.closest('.saindo') ? 0 : 100) });
  }
  document.body.append(el);
  return el;
}
const entrada = () => tela('entrada', '<div class="cartao"><div class="marca"></div><div class="coluna"><h1></h1><p></p></div></div>');
const sala = () => tela('sala', '<main><div class="quadro"></div><div class="quadro"></div></main><header class="topo"></header><nav class="barra"></nav>');
const dos = (el) => feitas.filter((a) => a.el === el);

test('trocar de tela: a antiga sai sem receber clique e o "hidden" continua valendo', async () => {
  const [a, b] = [entrada(), entrada()];
  a.hidden = true;
  trocarTela(a, b, { parado: false });
  assert.deepEqual([a.inert, a.hidden, a.className], [true, true, 'tela entrada saindo so-conteudo']);
  assert.equal(b.inert, false);
  assert.equal(dos(b.querySelector('.cartao')).length, 0); // o cartao fica parado
  assert.equal(dos(a.querySelector('h1'))[0].quadros.translate, '-36px 0px');
  assert.equal(dos(b.querySelector('h1'))[0].quadros[0].translate, '48px 0px');
  await passar(700);
  assert.deepEqual([a.inert, a.className], [false, 'tela entrada']);
  assert.ok(feitas.every((x) => x.cancelada)); // nada fica preso no estilo
});

test('cartoes de alturas diferentes: a altura acompanha; iguais ou desligado, nao', () => {
  const alto = (el, n) => (Object.defineProperty(el.querySelector('.cartao'), 'offsetHeight', { configurable: true, value: n }), el);
  const alturas = () => feitas.filter((x) => [x.quadros].flat().some((q) => q.height)).map((x) => x.quadros.map((q) => q.height));
  trocarTela(alto(entrada(), 300), alto(entrada(), 500), { parado: false });
  assert.deepEqual(alturas(), [['300px', '500px']]);
  trocarTela(alto(entrada(), 300), alto(entrada(), 300), { parado: false });
  trocarTela(alto(entrada(), 300), alto(entrada(), 500), { parado: true });
  assert.equal(alturas().length, 1);
});

test('voltar anda para o outro lado', () => {
  const [a, b] = [entrada(), entrada()];
  trocarTela(a, b, { frente: false, parado: false });
  assert.equal(dos(a.querySelector('h1'))[0].quadros.translate, '36px 0px');
  assert.equal(dos(b.querySelector('h1'))[0].quadros[0].translate, '-48px 0px');
});

test('entrar no servidor: a foto avanca, quadros chegam um depois do outro, com a barra', () => {
  const [a, b] = [entrada(), sala()];
  trocarTela(a, b, { parado: false });
  assert.equal(dos(a)[0].quadros.scale, '1.1');
  const [q1, q2] = b.querySelectorAll('.quadro');
  assert.ok(dos(q1)[0].opcoes.delay < dos(q2)[0].opcoes.delay);
  assert.equal(dos(b.querySelector('.barra')).length, 1);
  assert.ok(feitas.every((x) => x.opcoes.duration + x.opcoes.delay <= 700));
});

test('outra troca no meio encerra a primeira; abrir o app e mesma tela', () => {
  const [a, b, c] = [entrada(), entrada(), sala()];
  trocarTela(null, a, { parado: false });
  assert.equal(dos(a.querySelector('.cartao')).length, 1);
  trocarTela(a, b, { parado: false });
  const antes = [...feitas];
  trocarTela(b, c, { parado: false });
  assert.ok(antes.every((x) => x.cancelada));
  assert.equal(a.className, 'tela entrada');
  const n = feitas.length;
  trocarTela(c, c, { parado: false });
  assert.equal(feitas.length, n);
});

test('animacoes desligadas: a troca so esmaece', () => {
  trocarTela(entrada(), entrada(), { parado: true });
  trocarTela(entrada(), sala(), { parado: true });
  for (const { quadros, opcoes } of feitas) {
    for (const q of [quadros].flat()) assert.deepEqual([q.translate ?? '0px 0px', q.scale ?? '1', opcoes.delay], ['0px 0px', '1', 0]);
  }
});

test('vaiParaFrente: do inicio para dentro e frente; voltar nao; a primeira vez segue', () => {
  assert.deepEqual([vaiParaFrente('inicio', 'criar'), vaiParaFrente('perfil', 'inicio'), vaiParaFrente('perfil', 'inicio', true), vaiParaFrente('criar', 'sala'), vaiParaFrente(null, 'inicio')], [true, false, true, true, true]);
});

test('renovar: a imagem grande troca de leve; desligado, nada', () => {
  renovar(novo(), { parado: false });
  assert.equal(feitas.length, 1);
  renovar(novo(), { parado: true });
  assert.equal(feitas.length, 1);
});

// --- regras do plano para o CSS ---
const css = readFileSync(new URL('../renderer/estilo.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('CSS so anima o que e leve para a placa de video', () => {
  const leves = ['transform', 'translate', 'scale', 'opacity', 'visibility', 'display', 'overlay', 'filter', 'background-color', 'none'];
  const usadas = [...css.matchAll(/transition:([^;]+);/g)].flatMap((m) => m[1].replace(/\([^)]*\)/g, '').split(',').map((t) => t.trim().split(/\s+/)[0]));
  assert.ok(usadas.length > 5);
  assert.deepEqual(usadas.filter((p) => !leves.includes(p)), []);
});

test('CSS: nada passa de 420 ms e so o indicador de espera repete', () => {
  const tempos = [...css.matchAll(/transition:([^;]+);/g)].flatMap((m) => [...m[1].matchAll(/(\d+)ms/g)].map((t) => Number(t[1])));
  assert.ok(Math.max(...tempos) <= 420);
  const repetem = [...css.matchAll(/([^{}]+)\{[^{}]*infinite[^{}]*\}/g)].map((m) => m[1].trim());
  assert.deepEqual([...new Set(repetem)], ['.aviso.esperando::before']);
});

test('CSS: com movimento reduzido nada desloca nem cresce', () => {
  const reduzido = css.slice(css.indexOf(':root.sem-movimento'));
  assert.match(reduzido, /--desloca: 0px/);
  assert.match(reduzido, /--encolhe: 1;/);
  assert.match(reduzido, /esperando::before[^}]*animation-name: pulsar/);
});
