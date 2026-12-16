// Grade de quadros: um por pessoa, com video (camera ou tela) ou o apelido.

// O que mostrar no quadro de alguem: a tela tem prioridade sobre a camera.
export function escolherVisual(estado = {}, trilhas = {}) {
  if (estado?.tela && trilhas.tela) return trilhas.tela;
  if (estado?.camera && trilhas.camera) return trilhas.camera;
  return null;
}

export class Grade {
  constructor(elemento, criarStream = (trilhas) => new MediaStream(trilhas)) {
    this.elemento = elemento;
    this.criarStream = criarStream;
    this.quadros = new Map(); // id -> { quadro, video, trilha }
    this.ampliadoId = null;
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

    quadro.append(video, inicial, rodape);
    quadro.title = 'Clique para ampliar';
    // clicar amplia; clicar no ampliado volta para a grade
    quadro.addEventListener('click', () => this.ampliar(this.ampliadoId === id ? null : id));
    this.elemento.append(quadro);
    this.quadros.set(id, { quadro, video, trilha: null });
    this._atualizarQuantidade();
  }

  remover(id) {
    const q = this.quadros.get(id);
    if (!q) return;
    q.quadro.remove();
    this.quadros.delete(id);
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
  }

  mostrarMicDesligado(id, desligado) {
    const q = this.quadros.get(id);
    if (!q) return;
    q.quadro.querySelector('.mic-desligado').hidden = !desligado;
  }
}
