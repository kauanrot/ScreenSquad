// Painel Membros da sala: eu (com o Editar perfil), quem esta aqui, quem esta fora e o codigo.

import { mostrarAvatar } from './avatar.js';
import { copiarNoBotao } from './botao-copiar.js';
import { mostrarEmblema } from './emblema.js';
import { nomesNaSala } from './perfil.js';

// nome de cada membro; dois iguais aparecem diferentes
export const nomesDosMembros = (membros) => nomesNaSala(membros.map((m) => ({ id: m.perfil, apelido: m.nome, perfil: m.perfil })));

export function criarLinhaMembro({ nome, foto, cor, souEu, estado = '', falando = false }) {
  const linha = document.createElement('li');
  linha.className = 'membro';
  const avatar = document.createElement('span');
  avatar.className = 'avatar pequeno';
  avatar.classList.toggle('falando', falando);
  mostrarAvatar(avatar, nome, foto, cor);
  const textos = document.createElement('span');
  textos.className = 'textos-membro';
  const n = document.createElement('span');
  n.className = 'nome-membro';
  n.textContent = souEu ? `${nome} (você)` : nome;
  textos.append(n);
  if (estado) {
    const e = document.createElement('span');
    e.className = 'estado-membro';
    e.textContent = estado;
    textos.append(e);
  }
  linha.append(avatar, textos);
  return linha;
}

// o que a pessoa esta fazendo, do mais importante para o menos
export function textoEstado({ tela, falando, camera, microfone } = {}, dono = false) {
  if (tela) return 'Compartilhando a tela';
  if (falando) return 'Falando';
  if (camera) return 'Com câmera';
  if (microfone === false) return 'Microfone desligado';
  return dono ? 'Dono do servidor' : '';
}

export class PainelMembros {
  // aoGerir: editar (dono) ou sair (os outros); aoEditarPerfil: o meu perfil
  constructor(elemento, { fotoDe, copiar, aoGerir, aoEditarPerfil = () => {}, aoAlternar = () => {} }) {
    this.elemento = elemento;
    this.fotoDe = fotoDe;
    this.aoAlternar = aoAlternar;
    elemento.innerHTML = `
      <div class="capa"><span class="emblema" aria-hidden="true"></span><h2 class="nome-capa"></h2></div>
      <button type="button" class="eu-membro membro">
        <span class="avatar pequeno"></span>
        <span class="textos-membro"><span class="nome-membro"></span><span class="estado-membro"></span></span>
        <span class="editar">Editar perfil</span>
      </button>
      <ul class="dentro"></ul>
      <div class="parte-fora"><h3>Fora</h3><ul class="fora"></ul></div>
      <div class="linha-codigo">
        <span><span class="rotulo-codigo">Código do servidor</span><span class="codigo"></span></span>
        <button type="button" class="copiar-codigo">Copiar</button>
      </div>
      <button type="button" class="link gerir"></button>`;
    this.$ = (seletor) => elemento.querySelector(seletor);
    this.$('.copiar-codigo').addEventListener('click', (e) => copiarNoBotao(e.currentTarget, this.$('.codigo').textContent, copiar));
    this.$('.gerir').addEventListener('click', () => aoGerir());
    this.$('.eu-membro').addEventListener('click', () => aoEditarPerfil());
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

  // atividades: perfil -> { tela, camera, falando } de quem esta na sala
  mostrar(servidor, eu, atividades) {
    const nomes = nomesDosMembros(servidor.membros);
    const linha = (m, extra) => criarLinhaMembro({ nome: nomes.get(m.perfil), foto: this.fotoDe(m), cor: m.cor, souEu: false, ...extra });
    const outros = servidor.membros.filter((m) => m.perfil !== eu);
    const dentro = outros.filter((m) => m.dentro);
    const fora = outros.filter((m) => !m.dentro);
    mostrarEmblema(this.$('.capa .emblema'), servidor);
    this.$('.nome-capa').textContent = servidor.nome;
    this._mostrarEu(servidor.membros.find((m) => m.perfil === eu), nomes.get(eu), atividades.get(eu), servidor.dono === eu);
    this.$('.dentro').replaceChildren(
      ...dentro.map((m) => {
        const fazendo = atividades.get(m.perfil);
        return linha(m, { estado: textoEstado(fazendo, m.perfil === servidor.dono), falando: !!fazendo?.falando });
      }),
    );
    this.$('.fora').replaceChildren(...fora.map((m) => linha(m, { estado: 'Offline' })));
    this.$('.parte-fora').hidden = fora.length === 0;
    this.$('.codigo').textContent = servidor.codigo;
    this.$('.gerir').textContent = servidor.dono === eu ? 'Editar servidor' : 'Sair do servidor';
  }

  // A minha linha nunca e trocada por outra: o painel redesenha a cada fala, e
  // um botao trocado entre apertar e soltar o mouse perderia o clique.
  _mostrarEu(membro, nome, fazendo, dono) {
    const linha = this.$('.eu-membro');
    linha.hidden = !membro;
    if (!membro) return;
    const avatar = linha.querySelector('.avatar');
    const foto = this.fotoDe(membro);
    const desenho = JSON.stringify([nome, foto, membro.cor]);
    if (this.desenhoEu !== desenho) mostrarAvatar(avatar, nome, foto, membro.cor);
    this.desenhoEu = desenho;
    avatar.classList.toggle('falando', !!fazendo?.falando);
    linha.querySelector('.nome-membro').textContent = `${nome} (você)`;
    linha.querySelector('.estado-membro').textContent = textoEstado(fazendo, dono);
  }
}
