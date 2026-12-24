// Circulo de cada pessoa: a foto do perfil ou a inicial do nome.

import { enderecoDaFoto } from './foto.js';

// primeira letra inteira (emoji ocupa dois codigos)
export const inicialDe = (nome) => ([...nome][0] ?? '?').toUpperCase();

export function mostrarAvatar(elemento, nome, foto) {
  const endereco = enderecoDaFoto(foto);
  if (!endereco) return elemento.replaceChildren(inicialDe(nome));
  const img = document.createElement('img');
  img.src = endereco;
  img.alt = ''; // o nome esta sempre ao lado
  elemento.replaceChildren(img);
}
