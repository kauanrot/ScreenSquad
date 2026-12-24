// O codigo e escrito sem acento, mas o que a pessoa le na tela tem acento.
// Procura palavras sem acento nas frases da pagina e dos arquivos da interface.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const pasta = new URL('../renderer/', import.meta.url);
const SEM_ACENTO =
  /(?<![\w-])(voce|nao|so|sessao|codigo|conexao|versao|camera|combinacao|botao|maximo|possivel|comeca|espaco|vao|ate|ja|audio|video|usuario|proximo|ultimo)(?![\w-])/i;

// frases: textos com espaco ou que comecam com maiuscula (os outros sao nomes do
// codigo); chave de objeto ('texto': ...) nao aparece na tela
function frasesDoCodigo(fonte) {
  const semComentarios = fonte.replace(/(^|\s)\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const textos = [...semComentarios.matchAll(/'([^'\n]*)'(?!:)|`([^`]*)`/g)].map((m) => (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, ''));
  // pedaco de HTML: so o que aparece, nao os nomes das classes
  const partes = textos.flatMap((t) => (/<\w/.test(t) ? frasesDaPagina(t) : [t]));
  return partes.filter((t) => /^[A-Z]/.test(t) || /[a-z] [a-z]/i.test(t));
}

function frasesDaPagina(html) {
  const atributos = [...html.matchAll(/(?:title|aria-label|placeholder)="([^"]*)"/g)].map((m) => m[1]);
  const textos = html.replace(/<!--[\s\S]*?-->/g, '').split(/<[^>]*>/).map((t) => t.trim()).filter(Boolean);
  return [...atributos, ...textos];
}

test('a busca pega frase sem acento e ignora nomes do codigo', () => {
  const pegas = frasesDoCodigo("a('Nao deu'); b('botao-camera'); c('camera'); d = { 'Botao antigo': 1 }; // 'voce aqui'").filter((t) => SEM_ACENTO.test(t));
  assert.deepEqual(pegas, ['Nao deu']);
  assert.deepEqual(frasesDoCodigo('a(`<b class="codigo grande">Meu codigo</b>`)'), ['Meu codigo']);
  assert.deepEqual(frasesDaPagina('<b title="Camera">So eu</b>'), ['Camera', 'So eu']);
});

test('textos da pagina tem acento', () => {
  const html = readFileSync(new URL('index.html', pasta), 'utf8');
  assert.deepEqual(frasesDaPagina(html).filter((t) => SEM_ACENTO.test(t)), []);
});

for (const nome of readdirSync(new URL('js/', pasta)).filter((n) => n.endsWith('.js'))) {
  test(`textos de ${nome} tem acento`, () => {
    const fonte = readFileSync(new URL(`js/${nome}`, pasta), 'utf8');
    assert.deepEqual(frasesDoCodigo(fonte).filter((t) => SEM_ACENTO.test(t)), []);
  });
}
