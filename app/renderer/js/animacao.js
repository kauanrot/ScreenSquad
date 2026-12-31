// Animacoes que o CSS sozinho nao faz: sair da tela e as outras se ajeitarem.
// Curtas e uma vez so; entrar na tela e com o CSS (@starting-style).

const SAIDA_MS = 160;
const AJEITAR_MS = 480;
const CURVA = 'cubic-bezier(0.32, 0.72, 0, 1)'; // mover na tela: responde na hora e pousa macio
const CHEGAR = 'cubic-bezier(0.23, 1, 0.32, 1)'; // entrar e sair

// Animacoes desligadas: so esmaece. O CSS olha a mesma classe.
export const semMovimento = () => document.documentElement.classList.contains('sem-movimento');

// A caixinha "Animacoes". Ligadas para todos, mesmo com os "Efeitos de animacao"
// do Windows desligados (pedido do usuario); so nao para quem desligou aqui.
export function ligarAnimacoes(caixa, { armazenamento = localStorage } = {}) {
  const aplicar = () => {
    const ligadas = armazenamento.getItem('animacoes') !== 'nao';
    document.documentElement.classList.toggle('sem-movimento', !ligadas);
    caixa.checked = ligadas;
  };
  caixa.addEventListener('change', () => {
    armazenamento.setItem('animacoes', caixa.checked ? 'sim' : 'nao');
    aplicar();
  });
  aplicar();
}

// Esmaece e remove. Desde ja nao recebe clique nem foco. O relogio remove, nao
// o fim da animacao: assim nada fica para tras se a janela estiver escondida.
export function sumir(elemento, ms = SAIDA_MS, { encolher = null, parado = semMovimento() } = {}) {
  if (!elemento.animate) return elemento.remove();
  elemento.inert = true;
  elemento.animate({ opacity: 0 }, { duration: ms, easing: 'ease-out', fill: 'forwards' });
  if (encolher && !parado) encolher.animate({ scale: '0.94' }, { duration: ms, easing: CHEGAR, fill: 'forwards' });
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
  sumir(elemento, ms, { encolher: elemento });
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

// A imagem grande trocou de pessoa: chega de leve, sem apagar a tela
export function renovar(elemento, { parado = semMovimento() } = {}) {
  if (parado) return;
  elemento.animate?.([{ opacity: 0.35, scale: '0.975' }, { opacity: 1, scale: '1' }], { duration: 260, easing: CHEGAR });
}

// ---------- troca de telas ----------

const NIVEL = { inicio: 0, perfil: 1, criar: 1, chave: 2, sala: 3 };

// para onde o conteudo anda. Quem acabou de dizer quem e segue em frente, nao volta
export const vaiParaFrente = (de, para, primeira = false) => (primeira && para === 'inicio') || NIVEL[para] >= (NIVEL[de] ?? 0);

// cada um comeca um pouco depois do outro, cada vez menos, e anda menos
const ATRASOS = [0, 45, 80, 105, 125, 140];
const naVez = (lista, i) => lista[Math.min(i, lista.length - 1)];
const naTela = (tela, seletor) => [...tela.querySelectorAll(seletor)].filter((e) => e.offsetWidth > 0);
const CONTEUDO = '.eu, .coluna > :not(.bloco), .bloco > *, .pe';

let encerrarTroca = () => {};

// Chamar depois de trocar o "hidden". A tela antiga fica por cima, sem receber
// clique, ate terminar de sair; a nova ja funciona desde o comeco.
//   entrada -> entrada: o cartao so muda de altura e o conteudo passa para o lado
//   entrada -> sala: a foto avanca e some; os quadros e a barra chegam
//   sala -> entrada: o contrario
// de null: o app acabou de abrir
export function trocarTela(de, para, { frente = true, parado = semMovimento() } = {}) {
  if (de === para) return;
  encerrarTroca(); // outra troca no meio: a de antes termina na hora
  if (!para.animate) return;
  const feitas = [];
  let fim = 0;
  const animar = (e, quadros, duration, delay = 0) => {
    if (!e) return;
    fim = Math.max(fim, duration + delay);
    feitas.push(e.animate(quadros, { duration, delay, easing: CHEGAR, fill: 'both' }));
  };
  const andar = (x, y) => (parado ? '0px 0px' : `${x}px ${y}px`);
  const tamanho = (n) => (parado ? '1' : String(n));
  const atraso = (i) => (parado ? 0 : naVez(ATRASOS, i));
  const chegar = (e, x, y, escala, duration, delay) =>
    animar(e, [{ opacity: 0, translate: andar(x, y), scale: tamanho(escala) }, { opacity: 1, translate: '0px 0px', scale: '1' }], duration, delay);

  const paraSala = para.classList.contains('sala');
  const lado = frente ? 1 : -1;
  const soConteudo = !!de && !paraSala && !de.classList.contains('sala');
  // a altura mexe no layout: so aqui, na entrada, nunca com um jogo aberto
  const cartao = para.querySelector('.cartao');
  const altura = cartao?.offsetHeight;

  if (de) {
    de.inert = true;
    de.classList.add('saindo');
    de.classList.toggle('so-conteudo', soConteudo);
  }
  if (soConteudo) {
    const antes = de.querySelector('.cartao')?.offsetHeight;
    if (!parado && antes && altura && antes !== altura) animar(cartao, [{ height: `${antes}px` }, { height: `${altura}px` }], 440);
    for (const e of naTela(de, CONTEUDO)) animar(e, { opacity: 0, translate: andar(-36 * lado, 0) }, 180);
  } else if (de) {
    animar(de, { opacity: 0, scale: tamanho(paraSala ? 1.1 : 0.94) }, paraSala ? 560 : 300);
    if (paraSala) animar(de.querySelector('.cartao'), { opacity: 0, translate: andar(-64, 0) }, 260);
  }

  if (paraSala) {
    chegar(para.querySelector('.topo'), 0, -28, 1, 480, atraso(2));
    chegar(para.querySelector('.barra'), 0, 56, 1, 560, atraso(3));
    naTela(para, '.quadro, .convite').forEach((e, i) => chegar(e, 0, 44, 0.88, 560, atraso(i)));
  } else {
    if (!soConteudo) {
      if (!parado) animar(para, [{ scale: '1.06' }, { scale: '1' }], 640);
      chegar(cartao, -56, 0, 1, 520);
    } else {
      naTela(para, CONTEUDO).forEach((e, i) => chegar(e, naVez([48, 40, 32, 26, 22], i) * lado, 0, 1, 440, atraso(i)));
    }
  }

  const relogio = setTimeout(() => encerrarTroca(), fim);
  encerrarTroca = () => {
    clearTimeout(relogio);
    encerrarTroca = () => {};
    for (const a of feitas) {
      a.finished?.catch(() => {}); // cancelar no meio nao e erro
      a.cancel();
    }
    if (!de) return;
    de.classList.remove('saindo', 'so-conteudo');
    de.inert = false;
  };
}
