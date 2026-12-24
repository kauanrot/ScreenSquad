// Painel de volume da sala: Voz e Som da tela de cada amigo, so para mim.
// "Som da tela" so aparece para quem esta compartilhando.

import { textoVolume } from './volume.js';

const TIPOS = [['voz', 'Voz'], ['tela', 'Som da tela']];

export class PainelVolume {
  // aoMudarVolume(id, tipo, valor): 'voz' ou 'tela', de 0 a 1; aoAlternar(aberto)
  constructor(elemento, { aoMudarVolume = () => {}, aoAlternar = () => {} } = {}) {
    this.elemento = elemento;
    this.aoMudarVolume = aoMudarVolume;
    this.aoAlternar = aoAlternar;
    this.pessoas = new Map(); // id -> { grupo, linhas: { voz, tela } }
    this.vazio = document.createElement('p');
    this.vazio.className = 'vazio';
    this.vazio.textContent = 'Quando um amigo entrar, o volume dele aparece aqui.';
    elemento.replaceChildren(this.vazio);
  }

  get aberto() {
    return !this.elemento.hidden;
  }

  alternar() {
    this.elemento.hidden = !this.elemento.hidden;
    this.aoAlternar(this.aberto);
  }

  fechar() {
    if (this.aberto) this.alternar();
  }

  adicionar(id, apelido) {
    if (this.pessoas.has(id)) return;
    const grupo = document.createElement('div');
    grupo.className = 'grupo-volume';
    grupo.dataset.pessoa = id;
    const nome = document.createElement('div');
    nome.className = 'nome-pessoa';
    nome.textContent = apelido;
    grupo.append(nome);
    const linhas = {};
    for (const [tipo, rotulo] of TIPOS) {
      linhas[tipo] = this._criarLinha(id, tipo, rotulo);
      grupo.append(linhas[tipo].linha);
    }
    linhas.tela.linha.hidden = true;
    this.elemento.append(grupo);
    this.pessoas.set(id, { grupo, linhas });
    this.vazio.hidden = true;
  }

  remover(id) {
    this.pessoas.get(id)?.grupo.remove();
    this.pessoas.delete(id);
    this.vazio.hidden = this.pessoas.size > 0;
  }

  mudarNome(id, nome) {
    const p = this.pessoas.get(id);
    if (p) p.grupo.querySelector('.nome-pessoa').textContent = nome;
  }

  mostrarTela(id, compartilhando) {
    const p = this.pessoas.get(id);
    if (p) p.linhas.tela.linha.hidden = !compartilhando;
  }

  mostrarVolume(id, volume) {
    const p = this.pessoas.get(id);
    if (!p) return;
    for (const [tipo] of TIPOS) {
      p.linhas[tipo].controle.value = String(Math.round(volume[tipo] * 100));
      p.linhas[tipo].valor.textContent = textoVolume(volume[tipo]);
    }
  }

  _criarLinha(id, tipo, rotulo) {
    const linha = document.createElement('label');
    linha.className = 'linha-volume';
    linha.dataset.volume = tipo;
    const nome = document.createElement('span');
    nome.className = 'nome-volume';
    nome.textContent = rotulo;
    const controle = document.createElement('input');
    controle.type = 'range';
    controle.min = '0';
    controle.max = '100';
    controle.step = '1';
    controle.value = '100';
    const valor = document.createElement('span');
    valor.className = 'valor-volume';
    valor.textContent = textoVolume(1);
    controle.addEventListener('input', () => {
      const v = Number(controle.value) / 100;
      valor.textContent = textoVolume(v);
      this.aoMudarVolume(id, tipo, v);
    });
    linha.append(nome, controle, valor);
    return { linha, controle, valor };
  }
}
