// Seletor proprio de telas e janelas para compartilhar.
// Devolve { id, comSom } da fonte clicada, ou null se cancelar.
// `fontes` pode ser a lista ou uma promessa dela: o seletor abre na hora
// com "Carregando..." (listar as janelas do Windows leva alguns segundos).

export function abrirSeletor(fontes, somMarcado) {
  return new Promise((resolver, rejeitar) => {
    const fundo = document.createElement('div');
    fundo.className = 'seletor';

    const caixa = document.createElement('div');
    caixa.className = 'seletor-caixa';

    const titulo = document.createElement('h2');
    titulo.textContent = 'Compartilhar tela';

    const lista = document.createElement('div');
    lista.className = 'fontes';

    const rotuloSom = document.createElement('label');
    rotuloSom.className = 'opcao-som';
    const som = document.createElement('input');
    som.type = 'checkbox';
    som.checked = !!somMarcado;
    rotuloSom.append(som, ' Incluir som do PC');

    const cancelar = document.createElement('button');
    cancelar.className = 'cancelar';
    cancelar.textContent = 'Cancelar';

    let aberto = true;
    const fechar = (resultado, erro) => {
      if (!aberto) return;
      aberto = false;
      document.removeEventListener('keydown', aoTeclar);
      fundo.remove();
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
      for (const f of lista_) lista.append(criarOpcao(f));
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
      botao.addEventListener('click', () => fechar({ id: f.id, comSom: som.checked }));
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

    caixa.append(titulo, lista, rodape);
    fundo.append(caixa);
    document.body.append(fundo);
  });
}
