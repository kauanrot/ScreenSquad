// Animacoes que o CSS sozinho nao faz: sair da tela e as outras se ajeitarem.
// Curtas e uma vez so; entrar na tela e com o CSS (@starting-style).

const SAIDA_MS = 120;
const AJEITAR_MS = 450;
const CURVA = 'cubic-bezier(0.77, 0, 0.175, 1)'; // mover na tela: acelera e freia

// Animacoes desligadas: so esmaece. O CSS olha a mesma classe.
export const semMovimento = () => document.documentElement.classList.contains('sem-movimento');

// A caixinha "Animacoes". Sem escolha segue os "Efeitos de animacao" do Windows;
// quem desliga la por causa dos jogos pode ligar so aqui.
export function ligarAnimacoes(
  caixa,
  { armazenamento = localStorage, consulta = window.matchMedia('(prefers-reduced-motion: reduce)') } = {},
) {
  const aplicar = () => {
    const escolha = armazenamento.getItem('animacoes');
    const ligadas = escolha === 'sim' || (escolha !== 'nao' && !consulta.matches);
    document.documentElement.classList.toggle('sem-movimento', !ligadas);
    caixa.checked = ligadas;
  };
  caixa.addEventListener('change', () => {
    armazenamento.setItem('animacoes', caixa.checked ? 'sim' : 'nao');
    aplicar();
  });
  consulta.addEventListener('change', aplicar);
  aplicar();
}

// Esmaece e remove. Desde ja nao recebe clique nem foco. O relogio remove, nao
// o fim da animacao: assim nada fica para tras se a janela estiver escondida.
export function sumir(elemento, ms = SAIDA_MS) {
  if (!elemento.animate) return elemento.remove();
  elemento.inert = true;
  elemento.animate({ opacity: 0 }, { duration: ms, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => elemento.remove(), ms);
}

// Como sumir, mas a vaga dele fica livre na hora para os outros.
export function sumirNoLugar(elemento, ms = SAIDA_MS) {
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight, parentNode } = elemento;
  if (!offsetWidth || !elemento.animate) return elemento.remove();
  delete elemento.dataset.id; // a mesma pessoa pode voltar antes de terminar
  Object.assign(elemento.style, {
    position: 'absolute',
    left: `${offsetLeft}px`,
    top: `${offsetTop}px`,
    width: `${offsetWidth}px`,
    height: `${offsetHeight}px`,
  });
  parentNode.append(elemento); // por ultimo: nao conta na ordem da grade
  sumir(elemento, ms);
}

const andando = new WeakMap(); // elemento -> animacao de agora

// Sai da caixa antiga (lugar e tamanho) e chega onde o elemento esta agora. A
// escala e a mesma nos dois sentidos, para nao esticar rosto nem letra.
function mover(e, de) {
  andando.get(e)?.cancel();
  const para = e.getBoundingClientRect();
  if (!de.width || !para.width || !e.animate) return;
  const x = de.left + de.width / 2 - para.left - para.width / 2;
  const y = de.top + de.height / 2 - para.top - para.height / 2;
  const escala = Math.min(de.width / para.width, de.height / para.height);
  if (Math.abs(x) < 1 && Math.abs(y) < 1 && Math.abs(escala - 1) < 0.01) return;
  const quadros = [{ translate: `${x}px ${y}px`, scale: String(escala) }, { translate: '0px 0px', scale: '1' }];
  andando.set(e, e.animate(quadros, { duration: AJEITAR_MS, easing: CURVA }));
}

// A imagem grande nasce do quadro de quem compartilhou (de: a caixa dele)
export function crescerDe(elemento, de, { parado = semMovimento() } = {}) {
  if (!parado) mover(elemento, de);
}

// Roda mudar() e faz os elementos irem do lugar e tamanho antigos para os novos.
export function ajeitar(elementos, mudar, { parado = semMovimento() } = {}) {
  if (parado) return mudar();
  const antes = elementos.map((e) => e.getBoundingClientRect());
  mudar();
  elementos.forEach((e, i) => mover(e, antes[i]));
}
