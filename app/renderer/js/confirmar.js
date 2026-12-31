// Pergunta antes de algo que nao tem volta. Devolve { opcao } se a pessoa
// aceitou (opcao: a caixinha marcada) ou null se cancelou.

import { sumir } from './animacao.js';

export function confirmar({ titulo, texto, acao, perigo = false, opcao = null }) {
  return new Promise((resolver) => {
    const fundo = document.createElement('div');
    fundo.className = 'seletor confirmacao';
    const caixa = document.createElement('div');
    caixa.className = 'seletor-caixa caixa-confirmacao';
    caixa.setAttribute('role', 'alertdialog');
    caixa.setAttribute('aria-label', titulo);
    const h2 = document.createElement('h2');
    h2.textContent = titulo;
    const p = document.createElement('p');
    p.textContent = texto;
    caixa.append(h2, p);

    let marca = null;
    if (opcao) {
      const rotulo = document.createElement('label');
      rotulo.className = 'opcao-som';
      marca = document.createElement('input');
      marca.type = 'checkbox';
      marca.checked = true;
      const texto = document.createElement('span');
      texto.textContent = opcao;
      rotulo.append(marca, texto);
      caixa.append(rotulo);
    }

    const botao = (classe, rotulo, resposta) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = classe;
      b.textContent = rotulo;
      b.addEventListener('click', () => fechar(resposta()));
      return b;
    };
    const cancelar = botao('cancelar', 'Cancelar', () => null);
    const aceitar = botao(perigo ? 'aceitar perigo' : 'aceitar primario', acao, () => ({ opcao: marca?.checked ?? false }));
    const botoes = document.createElement('div');
    botoes.className = 'botoes-confirmacao';
    botoes.append(cancelar, aceitar);
    caixa.append(botoes);

    function fechar(resposta) {
      window.removeEventListener('keydown', aoTeclar, true);
      sumir(fundo, undefined, { encolher: fundo.firstElementChild });
      resolver(resposta);
    }
    // na janela e antes de todos: o Esc fecha so a pergunta, nao o que esta atras
    function aoTeclar(e) {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      fechar(null);
    }
    window.addEventListener('keydown', aoTeclar, true);

    fundo.append(caixa);
    document.body.append(fundo);
    cancelar.focus();
  });
}
