// Painel Membros da sala: quem esta aqui, quem esta fora e o codigo.

import { mostrarAvatar } from './avatar.js';
import { copiarNoBotao } from './botao-copiar.js';
import { nomesNaSala } from './perfil.js';

// nome de cada membro; dois iguais aparecem diferentes
export const nomesDosMembros = (membros) => nomesNaSala(membros.map((m) => ({ id: m.perfil, apelido: m.nome, perfil: m.perfil })));

export function criarLinhaMembro({ nome, foto, souEu, estado = '', falando = false }) {
  const linha = document.createElement('li');
  linha.className = 'membro';
  const avatar = document.createElement('span');
  avatar.className = 'avatar pequeno';
  avatar.classList.toggle('falando', falando);
  mostrarAvatar(avatar, nome, foto);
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

function textoEstado({ tela, camera } = {}, dono) {
  if (tela) return 'Compartilhando a tela';
  if (camera) return 'Com câmera';
  return dono ? 'Dono do servidor' : '';
}

export class PainelMembros {
  // aoGerir: editar (dono) ou sair (os outros)
  constructor(elemento, { fotoDe, copiar, aoGerir, aoAlternar = () => {} }) {
    this.elemento = elemento;
    this.fotoDe = fotoDe;
    this.aoAlternar = aoAlternar;
    elemento.innerHTML = `
      <div class="parte-dentro"><h3>Aqui agora</h3><ul class="dentro"></ul></div>
      <div class="parte-fora"><h3>Fora</h3><ul class="fora"></ul></div>
      <div class="linha-codigo">
        <span><span class="rotulo-codigo">Código do servidor</span><span class="codigo"></span></span>
        <button type="button" class="copiar-codigo">Copiar</button>
      </div>
      <button type="button" class="link gerir"></button>`;
    this.$ = (seletor) => elemento.querySelector(seletor);
    this.$('.copiar-codigo').addEventListener('click', (e) => copiarNoBotao(e.currentTarget, this.$('.codigo').textContent, copiar));
    this.$('.gerir').addEventListener('click', () => aoGerir());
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
    const linha = (m, extra) =>
      criarLinhaMembro({ nome: nomes.get(m.perfil), foto: this.fotoDe(m), souEu: m.perfil === eu, ...extra });
    const dentro = servidor.membros.filter((m) => m.dentro);
    const fora = servidor.membros.filter((m) => !m.dentro);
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
}
