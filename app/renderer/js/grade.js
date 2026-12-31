// Grade de quadros: um por pessoa, com video (camera ou tela), a foto ou a inicial.
// Quando alguem fica grande, a imagem vai para o palco (na janela toda) e os
// quadros viram miniaturas embaixo. A miniatura de quem esta grande mostra a
// foto e a cor da pessoa, para nao repetir a imagem (ver .ampliado no estilo.css).

import { ajeitar, crescerDe, renovar, sumirNoLugar } from './animacao.js';
import { QUALIDADES } from './qualidade.js';
import { criarIcone } from './icones.js';
import { mostrarAvatar } from './avatar.js';
import { pintar } from './emblema.js';

// O que mostrar no quadro de alguem: a tela tem prioridade sobre a camera.
export function escolherVisual(estado = {}, trilhas = {}) {
  if (estado?.tela && trilhas.tela) return trilhas.tela;
  if (estado?.camera && trilhas.camera) return trilhas.camera;
  return null;
}

// Selo do quadro de quem compartilha a tela: "Ao vivo, 1080p 60". Sem tela, null.
// Quem esta numa versao antiga nao manda a qualidade: fica so "Ao vivo".
export function textoSelo(estado = {}) {
  if (!estado?.tela) return null;
  const q = Object.hasOwn(QUALIDADES, estado.qualidade) ? QUALIDADES[estado.qualidade] : null;
  return q ? `Ao vivo, ${q.rotulo}` : 'Ao vivo';
}

export function mostrandoTela(estado = {}, trilhas = {}) {
  return !!(estado?.tela && trilhas.tela);
}

// Em cima da sala: de quem e a imagem grande e em que qualidade
export function textoLegenda(apelido, estado = {}, local = false) {
  if (estado?.tela) {
    const q = Object.hasOwn(QUALIDADES, estado.qualidade) ? QUALIDADES[estado.qualidade] : null;
    return (local ? 'Sua tela' : `Tela de ${apelido}`) + (q ? `, ${q.rotulo}` : '');
  }
  if (estado?.camera) return local ? 'Sua câmera' : `Câmera de ${apelido}`;
  return apelido;
}

// "Caio, Bia e Duda"; ninguem falando, null
export function textoFalando(nomes) {
  if (nomes.length === 0) return null;
  if (nomes.length === 1) return nomes[0];
  return `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
}

// aviso por cima do video parado; na miniatura so cabe o comeco (ver estilo.css)
function criarSemConexao() {
  const aviso = document.createElement('div');
  aviso.className = 'sem-conexao';
  const resto = document.createElement('span');
  resto.className = 'resto';
  resto.textContent = ' com este amigo. Tentando de novo...';
  aviso.append('Sem conexão', resto);
  aviso.hidden = true;
  return aviso;
}

export class Grade {
  // aoPedirTelaCheia(id): botao de tela cheia de um quadro (quem liga a tela
  // cheia do Windows e o principal.js); aoSairTelaCheia(): o quadro em tela
  // cheia sumiu (a pessoa saiu da sala).
  // aoMudarGrande(id): mudou quem esta no palco (null: ninguem)
  constructor(
    elemento,
    criarStream = (trilhas) => new MediaStream(trilhas),
    { aoPedirTelaCheia = () => {}, aoSairTelaCheia = () => {}, aoMudarGrande = () => {} } = {},
  ) {
    this.elemento = elemento;
    this.criarStream = criarStream;
    this.aoPedirTelaCheia = aoPedirTelaCheia;
    this.aoSairTelaCheia = aoSairTelaCheia;
    this.aoMudarGrande = aoMudarGrande;
    this.quadros = new Map(); // id -> { quadro, video, inicial, trilha, local, tela }
    this.ampliadoId = null;
    this.telaCheiaId = null;
    this._criarPalco();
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
    mostrarAvatar(inicial, apelido, null);

    const rodape = document.createElement('div');
    rodape.className = 'rodape';
    const nome = document.createElement('span');
    nome.className = 'nome';
    const mic = document.createElement('span');
    mic.className = 'mic-desligado';
    mic.title = 'Microfone desligado';
    mic.setAttribute('aria-label', 'Microfone desligado');
    mic.append(criarIcone('mic-desligado'));
    rodape.append(nome, mic);

    const selo = document.createElement('div');
    selo.className = 'selo';
    selo.hidden = true;

    const botaoTelaCheia = document.createElement('button');
    botaoTelaCheia.className = 'botao-tela-cheia';
    botaoTelaCheia.title = 'Tela cheia';
    botaoTelaCheia.append(criarIcone('tela-cheia'));
    botaoTelaCheia.addEventListener('click', (e) => {
      e.stopPropagation(); // nao conta como clique no quadro
      this.aoPedirTelaCheia(id);
    });

    quadro.append(video, inicial, rodape, selo, criarSemConexao(), botaoTelaCheia);
    quadro.title = 'Clique para ampliar';
    quadro.tabIndex = 0;
    quadro.addEventListener('click', () => this._escolher(id));
    quadro.addEventListener('keydown', (e) => {
      if (e.target !== quadro || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      this._escolher(id);
    });
    const outros = this._quadrosNaTela();
    this.quadros.set(id, { quadro, video, inicial, apelido, trilha: null, local, tela: false });
    this.mudarNome(id, apelido);
    ajeitar(outros, () => {
      this.elemento.insertBefore(quadro, this.palco); // o palco fica depois de todos
      this._atualizarQuantidade();
    });
  }

  _quadrosNaTela() {
    return [...this.quadros.values()].map((q) => q.quadro);
  }

  // clicar amplia; clicar no ampliado volta para a grade. Em tela cheia, so troca.
  _escolher(id) {
    if (this.telaCheiaId === null) this.ampliar(this.ampliadoId === id ? null : id);
    else if (this.telaCheiaId !== id) this.entrarTelaCheia(id);
  }

  remover(id) {
    const q = this.quadros.get(id);
    if (!q) return;
    this.quadros.delete(id);
    ajeitar(this._quadrosNaTela(), () => {
      sumirNoLugar(q.quadro);
      this._atualizarQuantidade();
    });
    if (this.ampliadoId === id) this._passarAdiante(id);
  }

  // Abrir e fechar a imagem grande anima: os quadros encolhem e descem, e ela
  // cresce do quadro de quem compartilhou. Trocar uma pela outra e so um toque leve.
  ampliar(id, { animar = true } = {}) {
    const alvo = this.quadros.has(id) ? id : null;
    const mudou = alvo !== this.ampliadoId;
    const anima = animar && (alvo === null) !== (this.ampliadoId === null);
    const origem = this.quadros.get(alvo)?.quadro.getBoundingClientRect();
    this.ampliadoId = alvo;
    if (anima) ajeitar(this._quadrosNaTela(), () => this._mostrarGrande(alvo));
    else this._mostrarGrande(alvo);
    if (anima && origem) crescerDe(this.palco, origem);
    else if (animar && mudou && alvo !== null) renovar(this.palco);
    if (mudou) this.aoMudarGrande(alvo);
  }

  _mostrarGrande(alvo) {
    for (const [qid, q] of this.quadros) {
      q.quadro.classList.toggle('ampliado', qid === alvo);
      q.quadro.title = qid === alvo ? 'Clique para voltar' : 'Clique para ampliar';
    }
    this.elemento.classList.toggle('tem-ampliado', alvo !== null);
    this._atualizarPalco();
  }

  // Comecou ou parou de compartilhar a tela (chamar depois de mostrarVideo).
  // A tela de um amigo fica grande sozinha; a minha nao (seria um espelho).
  mostrarTela(id, compartilhando) {
    const q = this.quadros.get(id);
    if (!q || q.tela === compartilhando) return;
    q.tela = compartilhando;
    if (compartilhando) {
      const grandeETela = !!this.quadros.get(this.ampliadoId)?.tela;
      if (!q.local && !grandeETela && this.telaCheiaId === null) this.ampliar(id);
    } else if (this.ampliadoId === id) {
      // em tela cheia, sem outra tela, continua na camera da pessoa
      if (this.telaCheiaId === null || this._outraTela(id) !== null || !q.trilha) this._passarAdiante(id);
    }
  }

  // O que o botao de tela cheia da barra mostra; null: nada para mostrar
  alvoTelaCheia() {
    if (this.ampliadoId !== null) return this.ampliadoId;
    const comVideo = [...this.quadros].find(([, q]) => q.trilha);
    return this._outraTela(null) ?? comVideo?.[0] ?? null;
  }

  // a tela de outro amigo, para nao ficar com a imagem grande vazia
  _outraTela(id) {
    for (const [qid, q] of this.quadros) if (qid !== id && q.tela && !q.local) return qid;
    return null;
  }

  // quem estava grande sumiu: outra tela toma o lugar, ou volta para a grade
  _passarAdiante(id) {
    const outra = this._outraTela(id);
    if (this.telaCheiaId === null) return this.ampliar(outra);
    if (outra !== null) return this.entrarTelaCheia(outra);
    this.sairTelaCheia();
    this.aoSairTelaCheia();
  }

  _criarPalco() {
    this.palco = document.createElement('div');
    this.palco.className = 'palco';
    this.palco.hidden = true;
    const video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.muted = true; // o som sai pelos <audio> da sala
    const inicial = document.createElement('div');
    inicial.className = 'inicial';
    this.palco.append(video, inicial, criarSemConexao());
    this.palco.addEventListener('click', () => {
      if (this.telaCheiaId === null) this.ampliar(null);
    });
    this.elemento.append(this.palco);
  }

  // copia para o palco o que o quadro ampliado mostra (o mesmo stream, sem decodificar de novo)
  _atualizarPalco() {
    const q = this.quadros.get(this.ampliadoId);
    const [video, inicial, aviso] = this.palco.children;
    const stream = q?.video.srcObject ?? null;
    this.palco.hidden = !q;
    if (video.srcObject !== stream) video.srcObject = stream;
    video.hidden = !stream;
    inicial.hidden = !!stream;
    inicial.replaceChildren(...[...(q?.inicial.childNodes ?? [])].map((n) => n.cloneNode(true)));
    aviso.hidden = q?.quadro.querySelector('.sem-conexao').hidden ?? true;
  }

  entrarTelaCheia(id) {
    if (!this.quadros.has(id)) return;
    this.telaCheiaId = id;
    this.ampliar(id, { animar: false });
    this.elemento.classList.add('tela-cheia');
  }

  sairTelaCheia() {
    this.telaCheiaId = null;
    this.elemento.classList.remove('tela-cheia');
    this.ampliar(null, { animar: false });
  }

  // nome mostrado (dois iguais na sala ganham um final, ver nomesNaSala)
  mudarNome(id, nome) {
    const q = this.quadros.get(id);
    if (!q) return;
    q.quadro.querySelector('.nome').textContent = q.local ? `${nome} (você)` : nome;
    q.quadro.querySelector('.botao-tela-cheia').setAttribute('aria-label', `Tela cheia: ${nome}`);
  }

  // nome do perfil, de onde sai a inicial (mostrarFoto redesenha)
  mudarApelido(id, apelido) {
    const q = this.quadros.get(id);
    if (q) q.apelido = apelido;
  }

  // foto do perfil no lugar da inicial; null volta para a inicial
  mostrarFoto(id, foto) {
    const q = this.quadros.get(id);
    if (!q) return;
    mostrarAvatar(q.inicial, q.apelido, foto);
    this._atualizarPalco();
  }

  // cor que a pessoa escolheu, no fundo do quadro; null: cinza
  mostrarCor(id, cor) {
    const q = this.quadros.get(id);
    if (q) pintar(q.quadro, cor);
  }

  // borda acesa enquanto a pessoa fala
  mostrarFalando(id, falando) {
    this.quadros.get(id)?.quadro.classList.toggle('falando', falando);
  }

  mostrarSemConexao(id, semConexao) {
    const q = this.quadros.get(id);
    if (!q) return;
    q.quadro.querySelector('.sem-conexao').hidden = !semConexao;
    this._atualizarPalco();
  }

  // texto no canto do quadro, ex.: "Ao vivo, 1080p 60"; null esconde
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
    this._atualizarPalco();
    // a imagem que estava em tela cheia parou
    if (!track && this.telaCheiaId === id) this._passarAdiante(id);
  }

  mostrarMicDesligado(id, desligado) {
    const q = this.quadros.get(id);
    if (!q) return;
    q.quadro.querySelector('.mic-desligado').hidden = !desligado;
  }
}
