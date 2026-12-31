// Seletor proprio de telas e janelas para compartilhar.
// Devolve { id, comSom, qualidade } da fonte clicada, ou null se cancelar.
// `fontes` pode ser a lista ou uma promessa dela: o seletor abre na hora
// com "Carregando..." (listar as janelas do Windows leva alguns segundos).

import { sumir } from './animacao.js';
import { QUALIDADES, obterQualidade, textoUpload } from './qualidade.js';

export function abrirSeletor(fontes, somMarcado, qualidadeInicial, tituloTexto = 'O que você quer compartilhar?') {
  return new Promise((resolver, rejeitar) => {
    const fundo = document.createElement('div');
    fundo.className = 'seletor';

    const caixa = document.createElement('div');
    caixa.className = 'seletor-caixa';

    const titulo = document.createElement('h2');
    titulo.textContent = tituloTexto;

    const lista = document.createElement('div');
    lista.className = 'fontes';

    const rotuloSom = document.createElement('label');
    rotuloSom.className = 'opcao-som';
    const som = document.createElement('input');
    som.type = 'checkbox';
    som.checked = !!somMarcado;
    rotuloSom.append(som, ' Incluir som (janela: só o som do programa; tela inteira: som do PC)');

    // linha de qualidade: escolher antes de clicar na fonte
    let qualidade = obterQualidade(qualidadeInicial).id;
    const linhaQualidade = document.createElement('div');
    linhaQualidade.className = 'linha-qualidade';
    const rotuloQualidade = document.createElement('span');
    rotuloQualidade.className = 'rotulo-qualidade';
    rotuloQualidade.textContent = 'Qualidade';
    const upload = document.createElement('p');
    upload.className = 'upload';
    const botoes = Object.values(QUALIDADES).map((q) => {
      const b = document.createElement('button');
      b.className = 'qualidade';
      b.textContent = q.rotulo;
      b.addEventListener('click', () => marcar(q.id));
      return b;
    });
    const marcar = (id) => {
      qualidade = id;
      for (const [i, q] of Object.values(QUALIDADES).entries()) botoes[i].setAttribute('aria-pressed', String(q.id === id));
      upload.textContent = textoUpload(QUALIDADES[id]);
    };
    linhaQualidade.append(rotuloQualidade, ...botoes);
    marcar(qualidade);

    const cancelar = document.createElement('button');
    cancelar.className = 'cancelar';
    cancelar.textContent = 'Cancelar';

    let aberto = true;
    const fechar = (resultado, erro) => {
      if (!aberto) return;
      aberto = false;
      document.removeEventListener('keydown', aoTeclar);
      sumir(fundo, undefined, { encolher: fundo.firstElementChild });
      if (erro) rejeitar(erro);
      else resolver(resultado);
    };
    const aoTeclar = (e) => {
      if (e.key === 'Escape') fechar(null);
    };

    const mostrarFontes = (lista_) => {
      lista.replaceChildren();
      if (lista_.length === 0) {
        const vazio = document.createElement('p');
        vazio.className = 'vazio';
        vazio.textContent = 'Nenhuma tela ou janela encontrada.';
        lista.append(vazio);
      }
      const telas = lista_.filter((f) => f.tipo === 'tela');
      const janelas = lista_.filter((f) => f.tipo !== 'tela');
      for (const [nome, grupo] of [['Telas', telas], ['Janelas', janelas]]) if (grupo.length) lista.append(criarGrupo(nome, grupo));
    };

    const criarGrupo = (nome, grupo) => {
      const secao = document.createElement('section');
      secao.className = 'grupo-fontes';
      const cabecalho = document.createElement('h3');
      cabecalho.textContent = nome;
      const opcoes = document.createElement('div');
      opcoes.className = 'opcoes';
      opcoes.append(...grupo.map(criarOpcao));
      secao.append(cabecalho, opcoes);
      return secao;
    };

    const criarOpcao = (f) => {
      const botao = document.createElement('button');
      botao.className = 'fonte';
      botao.title = f.nome;
      const img = document.createElement('img');
      img.src = f.miniatura;
      img.alt = '';
      const nome = document.createElement('span');
      nome.className = 'nome-fonte';
      nome.textContent = f.nome;
      botao.append(img, nome);
      botao.addEventListener('click', () => fechar({ id: f.id, comSom: som.checked, qualidade }));
      return botao;
    };

    if (Array.isArray(fontes)) {
      mostrarFontes(fontes);
    } else {
      const carregando = document.createElement('p');
      carregando.className = 'carregando';
      carregando.textContent = 'Carregando...';
      lista.append(carregando);
      fontes.then(
        (f) => aberto && mostrarFontes(f),
        (erro) => fechar(null, erro),
      );
    }

    cancelar.addEventListener('click', () => fechar(null));
    document.addEventListener('keydown', aoTeclar);

    const rodape = document.createElement('div');
    rodape.className = 'seletor-rodape';
    rodape.append(rotuloSom, cancelar);

    caixa.append(titulo, lista, linhaQualidade, upload, rodape);
    fundo.append(caixa);
    document.body.append(fundo);
  });
}
