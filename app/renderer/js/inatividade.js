// Esconde um elemento (classe "oculta") depois de um tempo sem mexer o mouse.
// Usado na barra flutuante da tela cheia.

export function ocultarAposInatividade(elemento, { esperaMs = 3000, temporizador = globalThis } = {}) {
  let prazo = null;
  const cancelar = () => {
    if (prazo !== null) temporizador.clearTimeout(prazo);
    prazo = null;
  };
  return {
    mexeu() {
      cancelar();
      elemento.classList.remove('oculta');
      prazo = temporizador.setTimeout(() => {
        prazo = null;
        elemento.classList.add('oculta');
      }, esperaMs);
    },
    parar() {
      cancelar();
      elemento.classList.remove('oculta');
    },
  };
}
