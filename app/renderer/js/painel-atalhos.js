// Painel para escolher os atalhos e a tela que o atalho compartilha.
// Devolve { atalhos, telaPadrao } quando fecha (Pronto ou Esc).
// `telas` pode ser a lista ou uma promessa dela (listar telas leva um instante).

import { sumir } from './animacao.js';
import { NOMES_ATALHO, EXPLICA_ATALHO, atalhoDoTeclado, atalhoDoMouse, textoAtalho, mesmoAtalho } from './atalhos.js';

export function abrirPainelAtalhos({ atalhos: iniciais, telas, telaPadrao }) {
  return new Promise((resolver) => {
    const atalhos = { ...iniciais };
    let tela = Number(telaPadrao) || 0;
    let definindo = null;

    const fundo = document.createElement('div');
    fundo.className = 'seletor painel-atalhos';
    const caixa = document.createElement('div');
    caixa.className = 'seletor-caixa caixa-atalhos';

    const titulo = document.createElement('h2');
    titulo.textContent = 'Atalhos';
    const dica = document.createElement('p');
    dica.className = 'dica-atalhos';
    dica.textContent =
      'Funcionam com o jogo na frente. Clique em Definir e aperte a tecla ou a combinação (vale o botão lateral do mouse).';

    const linhas = {};
    for (const [nome, rotulo] of Object.entries(NOMES_ATALHO)) {
      const linha = document.createElement('div');
      linha.className = 'linha-atalho';
      linha.dataset.atalho = nome;
      const r = document.createElement('span');
      r.className = 'rotulo-atalho';
      r.textContent = rotulo;
      const t = document.createElement('span');
      t.className = 'tecla-atalho';
      const def = document.createElement('button');
      def.className = 'definir';
      def.textContent = 'Definir';
      def.addEventListener('click', () => {
        definindo = nome;
        atualizar();
      });
      const lim = document.createElement('button');
      lim.className = 'limpar';
      lim.textContent = 'Limpar';
      lim.addEventListener('click', () => {
        atalhos[nome] = null;
        if (definindo === nome) definindo = null;
        atualizar();
      });
      const explica = document.createElement('span');
      explica.className = 'explica-atalho';
      explica.textContent = EXPLICA_ATALHO[nome];
      linha.append(r, explica, t, def, lim);
      linhas[nome] = { t, lim, linha };
    }

    // tela que o atalho "Compartilhar tela" usa
    const linhaTela = document.createElement('div');
    linhaTela.className = 'linha-tela-atalho';
    const rotuloTela = document.createElement('span');
    rotuloTela.textContent = 'Tela que o atalho compartilha';
    const opcoesTela = document.createElement('div');
    opcoesTela.className = 'opcoes-tela';
    linhaTela.append(rotuloTela, opcoesTela);
    // carregando: so a Tela 1 aparece, desligada, e a escolha salva fica guardada
    const mostrarTelas = (lista, carregando = false) => {
      const n = Math.max(1, lista.filter((f) => f.tipo === 'tela').length);
      if (!carregando && tela >= n) tela = 0;
      const marcar = () => botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(i === tela)));
      const botoes = Array.from({ length: n }, (_, i) => {
        const b = document.createElement('button');
        b.className = 'tela-atalho';
        b.textContent = `Tela ${i + 1}`;
        b.disabled = carregando;
        b.addEventListener('click', () => {
          tela = i;
          marcar();
        });
        return b;
      });
      opcoesTela.replaceChildren(...botoes);
      marcar();
    };
    if (Array.isArray(telas)) mostrarTelas(telas);
    else {
      mostrarTelas([], true);
      // se a lista falhar, continua valendo a tela salva
      Promise.resolve(telas).then((lista) => mostrarTelas(lista), () => {});
    }

    const botaoPronto = document.createElement('button');
    botaoPronto.className = 'pronto';
    botaoPronto.textContent = 'Pronto';

    function atualizar() {
      for (const [nome, { t, lim, linha }] of Object.entries(linhas)) {
        const esperando = definindo === nome;
        t.textContent = esperando ? 'Aperte a tecla...' : textoAtalho(atalhos[nome]);
        linha.classList.toggle('definindo', esperando);
        lim.disabled = !atalhos[nome];
      }
    }

    function gravar(atalho) {
      for (const outro of Object.keys(atalhos)) if (mesmoAtalho(atalhos[outro], atalho)) atalhos[outro] = null;
      atalhos[definindo] = atalho;
      definindo = null;
      atualizar();
    }

    function fechar() {
      document.removeEventListener('keydown', aoTeclar, true);
      document.removeEventListener('mousedown', aoClicar, true);
      sumir(fundo, undefined, { encolher: fundo.firstElementChild });
      resolver({ atalhos, telaPadrao: tela });
    }

    function aoTeclar(e) {
      if (!definindo) {
        if (e.key === 'Escape') fechar();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        definindo = null;
        return atualizar();
      }
      const atalho = atalhoDoTeclado(e);
      if (atalho) gravar(atalho);
    }

    function aoClicar(e) {
      if (!definindo) return;
      const atalho = atalhoDoMouse(e);
      if (!atalho) return;
      e.preventDefault();
      gravar(atalho);
    }

    botaoPronto.addEventListener('click', fechar);
    document.addEventListener('keydown', aoTeclar, true);
    document.addEventListener('mousedown', aoClicar, true);

    const rodape = document.createElement('div');
    rodape.className = 'seletor-rodape';
    rodape.append(document.createElement('span'), botaoPronto);

    caixa.append(titulo, dica, ...Object.values(linhas).map((l) => l.linha), linhaTela, rodape);
    fundo.append(caixa);
    document.body.append(fundo);
    atualizar();
  });
}
