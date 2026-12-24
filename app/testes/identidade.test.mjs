import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarChave, validarChave, criarIdentidade } from '../identidade.js';

// disco e protecao do Windows falsos; "cifrar" so inverte o texto
function novo({ disco = {}, protege = true } = {}) {
  const arquivos = {
    existe: (n) => n in disco,
    ler: (n) => disco[n],
    gravar: (n, d) => (disco[n] = d),
    mover: (de, para) => {
      disco[para] = disco[de];
      delete disco[de];
    },
  };
  const cofre = {
    disponivel: () => protege,
    fechar: (t) => Buffer.from([...t].reverse().join('')),
    abrir: (b) => {
      const t = [...String(b)].reverse().join('');
      if (!t.startsWith('SQ1-')) throw new Error('outro usuario do Windows');
      return t;
    },
  };
  return { disco, arquivos, cofre, identidade: criarIdentidade({ arquivos, cofre }) };
}

test('gerarChave: formato que o servidor aceita, nunca repete', () => {
  assert.match(gerarChave(), /^SQ1-[A-Za-z0-9_-]{48}$/);
  assert.notEqual(gerarChave(), gerarChave());
});

test('validarChave aceita a chave com espacos e quebras em volta ou no meio', () => {
  const chave = gerarChave();
  assert.equal(validarChave(`  ${chave.slice(0, 20)}\n${chave.slice(20)} `), chave);
});

test('validarChave pega letra trocada, cortada e outros textos', () => {
  const chave = gerarChave();
  const trocada = chave.slice(0, 10) + (chave[10] === 'A' ? 'B' : 'A') + chave.slice(11);
  for (const ruim of [trocada, chave.slice(0, -1), `${chave}A`, chave.toLowerCase(), 'K7P-2QX', '', null, 5]) {
    assert.equal(validarChave(ruim), null, String(ruim));
  }
});

test('primeira vez cria a chave e guarda protegida; depois usa a mesma', () => {
  const { disco, identidade } = novo();
  const chave = identidade.chave();
  assert.equal(validarChave(chave), chave);
  assert.equal(String(disco.identidade).includes(chave), false);
  assert.equal(identidade.chave(), chave);
  assert.equal(novo({ disco }).identidade.chave(), chave);
});

test('arquivo que nao abre fica guardado de lado e uma chave nova e criada', () => {
  const { disco, identidade } = novo({ disco: { identidade: Buffer.from('lixo') } });
  assert.ok(validarChave(identidade.chave()));
  assert.equal(String(disco['identidade-estragada']), 'lixo');
});

test('trocar guarda a chave anterior; chave errada nao muda nada', () => {
  const { disco, identidade } = novo();
  const antiga = identidade.chave();
  const guardada = disco.identidade;
  assert.equal(identidade.trocar('errada'), false);
  assert.equal(identidade.chave(), antiga);
  const nova = gerarChave();
  assert.equal(identidade.trocar(nova), true);
  assert.equal(identidade.chave(), nova);
  assert.equal(disco['identidade-anterior'], guardada);
});

test('trocar pela mesma chave nao apaga a anterior', () => {
  const { disco, identidade } = novo();
  identidade.chave();
  identidade.trocar(gerarChave());
  const anterior = disco['identidade-anterior'];
  assert.equal(identidade.trocar(identidade.chave()), true);
  assert.equal(disco['identidade-anterior'], anterior);
});

test('trocar que falha (Windows recusou ou disco cheio) mantem a chave de antes no disco', () => {
  for (const onde of ['fechar', 'gravar']) {
    const { disco, identidade, arquivos, cofre } = novo();
    const antiga = identidade.chave();
    (onde === 'fechar' ? cofre : arquivos)[onde] = () => {
      throw new Error('falhou');
    };
    assert.throws(() => identidade.trocar(gerarChave()));
    assert.equal(identidade.chave(), antiga);
    assert.equal(novo({ disco }).identidade.chave(), antiga, onde); // ao abrir o app de novo
  }
});

test('o main.js so troca o arquivo da chave depois de ele estar mesmo no disco', () => {
  const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.match(main, /writeFileSync\([^\n]*flush: true/);
});

test('sem a protecao do Windows nao grava a chave aberta no disco', () => {
  const { disco, identidade } = novo({ protege: false });
  assert.equal(identidade.chave(), null);
  assert.equal(identidade.trocar(gerarChave()), false);
  assert.deepEqual(disco, {});
});

test('o instalador leva todos os arquivos que o main.js e o preload.js usam', () => {
  const ler = (n) => readFileSync(new URL(`../${n}`, import.meta.url), 'utf8');
  const { files } = JSON.parse(ler('package.json')).build;
  const usados = [...(ler('main.js') + ler('preload.js')).matchAll(/require\('\.\/([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(usados.includes('identidade.js'));
  assert.deepEqual(usados.filter((n) => !files.includes(n)), []);
});
