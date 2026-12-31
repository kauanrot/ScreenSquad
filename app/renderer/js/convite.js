// Servidor so com voce: no lugar da grade, o codigo grande para chamar os amigos.

import { ajeitar } from './animacao.js';
import { mostrarAvatar } from './avatar.js';
import { copiarNoBotao } from './botao-copiar.js';

export class Convite {
  constructor(raiz, { copiar }) {
    this.$ = (id) => raiz.querySelector(`#${id}`);
    this.$('botao-copiar-convite').addEventListener('click', (e) =>
      copiarNoBotao(e.currentTarget, this.$('codigo-convite').textContent, copiar));
  }

  // recem: acabou de criar; grande: tem uma imagem ocupando a janela
  mostrar({ servidor, eu, recem = false, grande = false }) {
    const visivel = !!servidor && servidor.membros.length === 1 && !grande;
    this.$('convite').hidden = !visivel;
    const grade = this.$('grade');
    if (grade.classList.contains('convidando') !== visivel) {
      // o meu quadro vira miniatura; quando chega alguem, cresce de volta
      ajeitar([...grade.querySelectorAll('.quadro')], () => grade.classList.toggle('convidando', visivel));
    }
    if (!visivel) return;
    mostrarAvatar(this.$('avatar-convite'), eu.nome, eu.foto, eu.cor);
    this.$('titulo-convite').textContent = recem ? 'Servidor criado. Chame seus amigos.' : 'Chame seus amigos.';
    this.$('codigo-convite').textContent = servidor.codigo;
  }
}
