// Painel para escolher os atalhos e a tela que o atalho compartilha.
// Devolve { atalhos, telaPadrao } quando fecha (Pronto ou Esc).
// `telas` pode ser a lista ou uma promessa dela (listar telas leva um instante).

import { NOMES_ATALHO, atalhoDoTeclado, atalhoDoMouse, textoAtalho, mesmoAtalho } from './atalhos.js';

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
      'Funcionam com o jogo na frente. Clique em Definir e aperte a tecla ou a combinacao (vale o botao lateral do mouse).';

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
      linha.append(r, t, def, lim);
      linhas[nome] = { t, lim, linha };
    }

    // tela que o atalho "Compartilhar tela" usa
    const linhaTela = document.createElement('label');
    linhaTela.className = 'linha-atalho linha-tela-atalho';
    const seletor = document.createElement('select');
    seletor.className = 'tela-atalho';
    seletor.addEventListener('change', () => (tela = Number(seletor.value)));
    linhaTela.append('Tela que o atalho compartilha ', seletor);
    const mostrarTelas = (lista) => {
      const n = Math.max(1, lista.filter((f) => f.tipo === 'tela').length);
      if (tela >= n) tela = 0;
      seletor.replaceChildren(
        ...Array.from({ length: n }, (_, i) => {
          const o = document.createElement('option');
          o.value = String(i);
          o.textContent = `Tela ${i + 1}`;
          return o;
        }),
      );
      seletor.value = String(tela);
    };
    if (Array.isArray(telas)) mostrarTelas(telas);
    else {
      // enquanto a lista carrega, so a Tela 1 aparece, mas a escolha salva fica guardada
      const salva = tela;
      mostrarTelas([]);
      seletor.disabled = true;
      Promise.resolve(telas).then(
        (lista) => {
          seletor.disabled = false;
          if (tela === 0) tela = salva;
          mostrarTelas(lista);
        },
        () => (seletor.disabled = false),
      );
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
      fundo.remove();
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
