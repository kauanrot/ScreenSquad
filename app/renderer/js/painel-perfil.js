// Telas do perfil: "primeira" vez, "editar", "sala" (o mesmo formulario num
// painel por cima da chamada) e colar a chave de outro PC.
// O HTML fica no index.html; nada muda no perfil ate a pessoa confirmar.

import { mostrarAvatar } from './avatar.js';
import { criarCores, pintar } from './emblema.js';

const TEXTOS = {
  primeira: { titulo: 'Quem é você?', salvar: 'Entrar' },
  editar: { titulo: 'Editar perfil', salvar: 'Salvar' },
  sala: { titulo: 'Editar perfil', salvar: 'Salvar' },
};

export class PainelPerfil {
  // perfil: criarPerfil; preparar(arquivo): foto pronta; copiar(texto)
  // mostrar('perfil' | 'chave'): troca de tela; avisar(motivo)
  // aoFechar(modo): salvou ou desistiu; fora da sala, volta ao inicio
  constructor(raiz, { perfil, preparar, copiar, mostrar, avisar, aoFechar }) {
    this.$ = (id) => raiz.querySelector(`#${id}`);
    Object.assign(this, { perfil, preparar, copiar, mostrar, avisar, aoFechar });
    this.modo = 'primeira';
    this.foto = null;
    this.vez = 0; // muda a cada abertura e escolha: resposta atrasada nao vale
    this.cores = criarCores(this.$('cores-perfil'), (cor) => this._pintar(cor));
    this._ligar();
  }

  // aberto por cima da sala
  get naSala() {
    return this.modo === 'sala' && !this.$('tela-perfil').hidden;
  }

  // sem salvar; nao faz nada fora da sala
  fecharNaSala() {
    if (!this.naSala) return;
    this.vez++;
    this.$('tela-perfil').hidden = true;
  }

  _fechar() {
    this.fecharNaSala();
    this.aoFechar(this.modo);
  }

  abrir(modo) {
    this.modo = modo;
    this.vez++;
    const { nome, foto, cor = null } = this.perfil.dados();
    this.$('tela-perfil').dataset.modo = modo;
    this.$('titulo-perfil').textContent = TEXTOS[modo].titulo;
    this.$('botao-salvar-perfil').textContent = TEXTOS[modo].salvar;
    this.$('botao-copiar-chave').disabled = !this.perfil.chave();
    this.$('campo-apelido').value = nome;
    this._mostrarFoto(foto);
    this.cores.marcar(cor);
    this._pintar(cor);
    if (modo === 'sala') this.$('tela-perfil').hidden = false; // a sala continua atras
    else this.mostrar('perfil');
    this.$('campo-apelido').focus();
  }

  // o quadro como os amigos vao ver
  _pintar(cor) {
    pintar(this.$('previa-perfil'), cor);
  }

  _mostrarFoto(foto) {
    this.foto = foto;
    this._atualizarAvatar();
    this.$('texto-foto').textContent = foto ? 'Trocar foto' : 'Escolher foto';
    this.$('botao-sem-foto').hidden = !foto;
  }

  _atualizarAvatar() {
    const nome = this.$('campo-apelido').value.trim();
    mostrarAvatar(this.$('avatar-perfil'), nome, this.foto);
    this.$('nome-previa').textContent = nome;
    this.$('nome-previa').hidden = !nome;
  }

  async _escolherFoto(arquivo) {
    if (!arquivo) return;
    const minha = ++this.vez;
    try {
      const foto = await this.preparar(arquivo);
      if (this.vez === minha) this._mostrarFoto(foto);
    } catch (erro) {
      if (this.vez === minha) this.avisar(erro.message);
    }
  }

  _salvar() {
    const nome = this.$('campo-apelido').value.trim();
    if (!nome) return this.avisar('apelido_invalido');
    this.vez++;
    this.perfil.salvar({ nome, foto: this.foto, cor: this.cores.atual() }); // o envio segue sozinho
    this._fechar();
  }

  async _copiarChave() {
    await this.copiar(this.perfil.chave());
    const botao = this.$('botao-copiar-chave');
    botao.textContent = 'Chave copiada';
    setTimeout(() => (botao.textContent = 'Copiar chave'), 1500);
  }

  async _usarChave() {
    const botao = this.$('botao-usar-chave');
    if (botao.disabled) return;
    const minha = ++this.vez;
    botao.disabled = true;
    try {
      await this.perfil.usarChave(this.$('campo-chave').value);
      this.$('campo-chave').value = '';
      if (this.vez === minha) this.aoFechar();
    } catch (erro) {
      if (this.vez === minha) this.avisar(erro.message);
    } finally {
      botao.disabled = false;
    }
  }

  _ligar() {
    const aoClicar = (id, f) => this.$(id).addEventListener('click', f);
    aoClicar('botao-foto', () => this.$('arquivo-foto').click());
    aoClicar('botao-sem-foto', () => {
      this.vez++;
      this._mostrarFoto(null);
    });
    aoClicar('botao-voltar-perfil', () => {
      this.vez++;
      this._fechar();
    });
    aoClicar('botao-copiar-chave', () => this._copiarChave());
    aoClicar('botao-ja-uso', () => {
      this.$('campo-chave').value = '';
      this.mostrar('chave');
      this.$('campo-chave').focus();
    });
    aoClicar('botao-voltar-chave', () => this.abrir(this.modo));
    this.$('campo-apelido').addEventListener('input', () => this._atualizarAvatar());
    this.$('arquivo-foto').addEventListener('change', (e) => {
      this._escolherFoto(e.target.files[0]);
      e.target.value = ''; // escolher o mesmo arquivo de novo tambem conta
    });
    this.$('form-perfil').addEventListener('submit', (e) => {
      e.preventDefault();
      this._salvar();
    });
    this.$('form-chave').addEventListener('submit', (e) => {
      e.preventDefault();
      this._usarChave();
    });
  }
}
