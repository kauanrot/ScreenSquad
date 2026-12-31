// Menu pequeno do botao direito. Um por vez; fecha ao escolher, com Esc,
// clicando fora ou quando a janela muda de tamanho. Devolve a funcao que fecha.

import { sumir } from './animacao.js';

const FOLGA = 8; // distancia minima da borda da janela

// Canto do menu: abre para baixo e para a direita do ponto; sem espaco, vira
export function lugarDoMenu({ x, y }, menu, janela) {
  const vira = (ponto, tamanho, total) => Math.max(FOLGA, ponto + tamanho + FOLGA > total ? ponto - tamanho : ponto);
  return { left: vira(x, menu.width, janela.width), top: vira(y, menu.height, janela.height) };
}

let fecharAtual = () => {};

// itens: [{ texto, acao }]
export function abrirMenu(ponto, itens) {
  fecharAtual();
  const foco = document.activeElement;
  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('role', 'menu');

  const fechar = () => {
    if (fecharAtual !== fechar) return;
    fecharAtual = () => {};
    document.removeEventListener('pointerdown', aoApertarFora, true);
    document.removeEventListener('keydown', aoTeclar, true);
    window.removeEventListener('resize', fechar);
    if (menu.contains(document.activeElement)) foco?.focus?.();
    sumir(menu);
  };
  const aoApertarFora = (e) => {
    if (!menu.contains(e.target)) fechar();
  };
  const aoTeclar = (e) => {
    const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key !== 'Escape' && !passo) return;
    e.preventDefault();
    e.stopPropagation(); // o Esc fecha so o menu, nao o que esta atras
    if (!passo) return fechar();
    const botoes = [...menu.children];
    botoes[(botoes.indexOf(document.activeElement) + passo + botoes.length) % botoes.length].focus();
  };

  for (const { texto, acao } of itens) {
    const botao = document.createElement('button');
    botao.setAttribute('role', 'menuitem');
    botao.textContent = texto;
    botao.addEventListener('click', (e) => {
      e.stopPropagation();
      if (fecharAtual !== fechar) return; // ja escolheu: esta sumindo
      fechar();
      acao();
    });
    menu.append(botao);
  }
  document.body.append(menu);
  const { left, top } = lugarDoMenu(ponto, { width: menu.offsetWidth, height: menu.offsetHeight }, { width: innerWidth, height: innerHeight });
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  menu.firstElementChild.focus({ preventScroll: true });

  fecharAtual = fechar;
  document.addEventListener('pointerdown', aoApertarFora, true);
  document.addEventListener('keydown', aoTeclar, true);
  window.addEventListener('resize', fechar);
  return fechar;
}
