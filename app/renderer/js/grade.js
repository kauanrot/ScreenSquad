// Grade de quadros: um por pessoa, com video (camera ou tela) ou o apelido.

import { QUALIDADES } from './qualidade.js';

// O que mostrar no quadro de alguem: a tela tem prioridade sobre a camera.
export function escolherVisual(estado = {}, trilhas = {}) {
  if (estado?.tela && trilhas.tela) return trilhas.tela;
  if (estado?.camera && trilhas.camera) return trilhas.camera;
  return null;
}

// Selo do quadro de quem compartilha a tela: "Caio · 1080p 60". Sem tela, null.
// Quem esta numa versao antiga nao manda a qualidade: fica so o apelido.
export function textoSelo(apelido, estado = {}) {
  if (!estado?.tela) return null;
  const q = Object.hasOwn(QUALIDADES, estado.qualidade) ? QUALIDADES[estado.qualidade] : null;
  return q ? `${apelido} \u00B7 ${q.rotulo}` : apelido;
}

export class Grade {
  // aoPedirTelaCheia(id): botao de tela cheia de um quadro (quem liga a tela
  // cheia do Windows e o principal.js); aoSairTelaCheia(): o quadro em tela
  // cheia sumiu (a pessoa saiu da sala).
  constructor(elemento, criarStream = (trilhas) => new MediaStream(trilhas), { aoPedirTelaCheia = () => {}, aoSairTelaCheia = () => {} } = {}) {
    this.elemento = elemento;
    this.criarStream = criarStream;
    this.aoPedirTelaCheia = aoPedirTelaCheia;
    this.aoSairTelaCheia = aoSairTelaCheia;
    this.quadros = new Map(); // id -> { quadro, video, trilha }
    this.ampliadoId = null;
    this.telaCheiaId = null;
    this._atualizarQuantidade();
  }

  adicionar(id, apelido, local) {
    if (this.quadros.has(id)) return;
    const quadro = document.createElement('div');
    quadro.className = 'quadro';
    quadro.dataset.id = id;

    const video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.muted = local; // o proprio video nunca toca som
    video.hidden = true;

    const inicial = document.createElement('div');
    inicial.className = 'inicial';
    inicial.textContent = (apelido[0] ?? '?').toUpperCase();

    const rodape = document.createElement('div');
    rodape.className = 'rodape';
    const nome = document.createElement('span');
    nome.className = 'nome';
    nome.textContent = local ? `${apelido} (voce)` : apelido;
    const mic = document.createElement('span');
    mic.className = 'mic-desligado';
    mic.title = 'Microfone desligado';
    mic.textContent = 'mic off';
    rodape.append(nome, mic);

    const selo = document.createElement('div');
    selo.className = 'selo';
    selo.hidden = true;

    const botaoTelaCheia = document.createElement('button');
    botaoTelaCheia.className = 'botao-tela-cheia';
    botaoTelaCheia.title = 'Tela cheia';
    botaoTelaCheia.textContent = '\u26F6';
    botaoTelaCheia.addEventListener('click', (e) => {
      e.stopPropagation(); // nao conta como clique no quadro
      this.aoPedirTelaCheia(id);
    });

    quadro.append(video, inicial, rodape, selo, botaoTelaCheia);
    quadro.title = 'Clique para ampliar';
    // clicar amplia; clicar no ampliado volta para a grade (menos em tela cheia)
    quadro.addEventListener('click', () => {
      if (this.telaCheiaId !== null) return;
      this.ampliar(this.ampliadoId === id ? null : id);
    });
    this.elemento.append(quadro);
    this.quadros.set(id, { quadro, video, trilha: null });
    this._atualizarQuantidade();
  }

  remover(id) {
    const q = this.quadros.get(id);
    if (!q) return;
    q.quadro.remove();
    this.quadros.delete(id);
    if (this.telaCheiaId === id) {
      this.sairTelaCheia();
      this.aoSairTelaCheia();
    }
    if (this.ampliadoId === id) this.ampliar(null);
    this._atualizarQuantidade();
  }

  ampliar(id) {
    const alvo = this.quadros.get(id) ? id : null;
    this.ampliadoId = alvo;
    for (const [qid, q] of this.quadros) {
      q.quadro.classList.toggle('ampliado', qid === alvo);
      q.quadro.title = qid === alvo ? 'Clique para voltar' : 'Clique para ampliar';
    }
    this.elemento.classList.toggle('tem-ampliado', alvo !== null);
  }

  entrarTelaCheia(id) {
    if (!this.quadros.has(id)) return;
    this.telaCheiaId = id;
    this.ampliar(id);
    this.elemento.classList.add('tela-cheia');
  }

  sairTelaCheia() {
    this.telaCheiaId = null;
    this.elemento.classList.remove('tela-cheia');
    this.ampliar(null);
  }

  // texto no canto do quadro, ex.: "Caio · 1080p 60"; null esconde
  mostrarSelo(id, texto) {
    const q = this.quadros.get(id);
    if (!q) return;
    const selo = q.quadro.querySelector('.selo');
    selo.textContent = texto ?? '';
    selo.hidden = !texto;
  }

  _atualizarQuantidade() {
    this.elemento.dataset.quantidade = String(this.quadros.size);
  }

  mostrarVideo(id, track) {
    const q = this.quadros.get(id);
    if (!q || q.trilha === track) return;
    q.trilha = track;
    q.video.srcObject = track ? this.criarStream([track]) : null;
    q.video.hidden = !track;
    q.quadro.classList.toggle('com-video', !!track);
    // a tela que estava em tela cheia parou: volta para a grade
    if (!track && this.telaCheiaId === id) {
      this.sairTelaCheia();
      this.aoSairTelaCheia();
    }
  }

  mostrarMicDesligado(id, desligado) {
    const q = this.quadros.get(id);
    if (!q) return;
    q.quadro.querySelector('.mic-desligado').hidden = !desligado;
  }
}
