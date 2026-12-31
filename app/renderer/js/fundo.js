// Imagem de fundo das telas de entrada e, desfocada, da sala: a do app ou a que a pessoa escolheu.
// Fica so neste PC; o estilo.css usa a do app quando a variavel nao existe.

import { desfocarFundo, enderecoDaFoto, prepararFundo } from './foto.js';

const desfocarDoEndereco = async (endereco) => desfocarFundo(await (await fetch(endereco)).blob());

export function ligarFundo(
  pagina,
  { avisar, armazenamento = localStorage, raiz = document.documentElement, preparar = prepararFundo, desfocar = desfocarDoEndereco },
) {
  const $ = (id) => pagina.querySelector(`#${id}`);
  let vez = 0; // imagem lenta nao desfaz uma escolha mais nova

  let desenho = 0; // o desfoque atrasado de uma imagem trocada nao entra

  // sem conseguir desfocar, a sala fica com a do app
  async function aplicarNaSala(endereco) {
    const minha = ++desenho;
    raiz.style.removeProperty('--imagem-sala');
    if (!endereco) return;
    const pronta = enderecoDaFoto(await desfocar(endereco).catch(() => null));
    if (pronta && desenho === minha) raiz.style.setProperty('--imagem-sala', `url("${pronta}")`);
  }

  function aplicar() {
    const endereco = enderecoDaFoto(armazenamento.getItem('fundo'));
    aplicarNaSala(endereco);
    if (endereco) {
      raiz.style.setProperty('--imagem-entrada', `url("${endereco}")`);
      raiz.style.setProperty('--lugar-entrada', '50%'); // a do app fica mais para a direita, por causa do carro
    } else {
      raiz.style.removeProperty('--imagem-entrada');
      raiz.style.removeProperty('--lugar-entrada');
    }
    $('botao-fundo-original').hidden = !endereco;
  }

  $('botao-fundo').addEventListener('click', () => $('arquivo-fundo').click());
  $('botao-fundo-original').addEventListener('click', () => {
    vez++;
    armazenamento.removeItem('fundo');
    aplicar();
  });
  $('arquivo-fundo').addEventListener('change', async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = ''; // escolher o mesmo arquivo de novo tambem conta
    if (!arquivo) return;
    const minha = ++vez;
    try {
      const imagem = await preparar(arquivo);
      if (vez !== minha) return;
      armazenamento.setItem('fundo', imagem); // sem espaco: rejeita e fica a de antes
      aplicar();
    } catch {
      if (vez === minha) avisar('foto_invalida');
    }
  });
  aplicar();
}
