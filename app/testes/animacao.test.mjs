import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register();
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ajeitar, crescerDe, ligarAnimacoes, semMovimento, sumir, sumirNoLugar } from '../renderer/js/animacao.js';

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

test('Animacoes: sem escolha segue o Windows; a escolha no app vale mais e fica salva', () => {
  const nova = (reduzido, salvo = {}) => {
    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    const consulta = { matches: reduzido, addEventListener: (_, f) => (consulta.mudou = f) };
    const armazenamento = { getItem: (c) => salvo[c] ?? null, setItem: (c, v) => (salvo[c] = v) };
    ligarAnimacoes(caixa, { armazenamento, consulta });
    return { caixa, consulta, salvo };
  };
  const { caixa, consulta, salvo } = nova(true);
  assert.equal(semMovimento(), true);
  assert.equal(caixa.checked, false);
  consulta.matches = false;
  consulta.mudou(); // mudou no Windows com o app aberto
  assert.equal(semMovimento(), false);
  consulta.matches = true;
  caixa.checked = true;
  caixa.dispatchEvent(new Event('change'));
  assert.equal(semMovimento(), false);
  consulta.mudou();
  assert.equal(semMovimento(), false);
  nova(true, salvo);
  assert.equal(semMovimento(), false);
  nova(false, { animacoes: 'nao' });
  assert.equal(semMovimento(), true);
  nova(false, { animacoes: 'estranho' });
  assert.equal(semMovimento(), false);
});

// --- regras do plano para o CSS ---
const css = readFileSync(new URL('../renderer/estilo.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('CSS so anima o que e leve para a placa de video', () => {
  const leves = ['transform', 'translate', 'scale', 'opacity', 'visibility', 'display', 'overlay', 'filter', 'background-color', 'none'];
  const usadas = [...css.matchAll(/transition:([^;]+);/g)].flatMap((m) => m[1].replace(/\([^)]*\)/g, '').split(',').map((t) => t.trim().split(/\s+/)[0]));
  assert.ok(usadas.length > 5);
  assert.deepEqual(usadas.filter((p) => !leves.includes(p)), []);
});

test('CSS: nada passa de 280 ms e so o indicador de espera repete', () => {
  const tempos = [...css.matchAll(/transition:([^;]+);/g)].flatMap((m) => [...m[1].matchAll(/(\d+)ms/g)].map((t) => Number(t[1])));
  assert.ok(Math.max(...tempos) <= 280);
  const repetem = [...css.matchAll(/([^{}]+)\{[^{}]*infinite[^{}]*\}/g)].map((m) => m[1].trim());
  assert.deepEqual([...new Set(repetem)], ['.aviso.esperando::before']);
});

test('CSS: com movimento reduzido nada desloca nem cresce', () => {
  const reduzido = css.slice(css.indexOf(':root.sem-movimento'));
  assert.match(reduzido, /--desloca: 0px/);
  assert.match(reduzido, /--encolhe: 1;/);
  assert.match(reduzido, /esperando::before[^}]*animation-name: pulsar/);
});
