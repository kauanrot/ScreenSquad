// Quadrado do servidor: a inicial do nome na cor escolhida. As mesmas cores
// servem para o quadro de cada pessoa.

export const CORES = [
  '#000000', '#FFFFFF', '#E01B24', '#FFD60A', '#22C55E', '#1463F3', '#8A2BE2', '#FF3D9A', '#5C6F85', '#5F7A66',
  '#856458', '#6F6590', '#836A3D', '#A84444', '#A85A2A', '#A34D78', '#2F7A80', '#3D68B0', '#6B2F42', '#4A4E54',
];
const NOMES = [
  'Preto', 'Branco', 'Vermelho vivo', 'Amarelo', 'Verde vivo', 'Azul vivo', 'Roxo vivo', 'Rosa choque', 'Azul acinzentado', 'Verde',
  'Marrom', 'Roxo', 'Mostarda', 'Vermelho', 'Laranja', 'Rosa', 'Turquesa', 'Azul', 'Vinho', 'Grafite',
];
export const COR_PADRAO = '#5C6F85';

// quanto a cor reflete de luz, de 0 (preto) a 1 (branco), como na regra de contraste da WCAG
function luzDe(cor) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(cor.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Cor de fundo escolhida (null: nenhuma). Em cor clara a letra fica escura; o
// preto ganha uma borda para nao sumir no fundo da sala.
export function pintar(elemento, cor) {
  const luz = /^#[0-9a-f]{6}$/i.test(cor ?? '') ? luzDe(cor) : null;
  elemento.style.backgroundColor = luz === null ? '' : cor;
  elemento.classList.toggle('letra-escura', luz !== null && 1.05 / (luz + 0.05) < 4.5);
  elemento.classList.toggle('com-borda', luz !== null && luz < 0.01);
}

export function mostrarEmblema(elemento, { nome, cor }) {
  elemento.textContent = ([...nome.trim()][0] ?? '').toUpperCase();
  pintar(elemento, cor);
}

// Os botoes de cor (null: nenhuma marcada); devolve { marcar(cor), atual() }
export function criarCores(elemento, aoMudar = () => {}) {
  let cor = COR_PADRAO;
  const botoes = CORES.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cor';
    b.setAttribute('aria-label', NOMES[i]);
    b.title = NOMES[i];
    pintar(b, c);
    b.addEventListener('click', () => {
      marcar(c);
      aoMudar(c);
    });
    return b;
  });
  function marcar(nova) {
    cor = nova;
    botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(CORES[i] === cor)));
  }
  elemento.replaceChildren(...botoes);
  marcar(cor);
  return { marcar, atual: () => cor };
}
