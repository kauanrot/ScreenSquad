// Esconde um elemento (classe "oculta") depois de um tempo sem mexer o mouse.
// Usado nos controles da sala quando ha uma imagem grande. Enquanto segurar()
// disser que sim (ex.: painel de volume aberto), nao esconde e espera de novo.

export function ocultarAposInatividade(elemento, { esperaMs = 3000, temporizador = globalThis, segurar = () => false } = {}) {
  let prazo = null;
  const cancelar = () => {
    if (prazo !== null) temporizador.clearTimeout(prazo);
    prazo = null;
  };
  const marcar = () => {
    prazo = temporizador.setTimeout(() => {
      prazo = null;
      if (segurar()) marcar();
      else elemento.classList.add('oculta');
    }, esperaMs);
  };
  return {
    mexeu() {
      cancelar();
      elemento.classList.remove('oculta');
      marcar();
    },
    parar() {
      cancelar();
      elemento.classList.remove('oculta');
    },
  };
}
