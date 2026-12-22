// Versoes falsas das coisas do mundo real (rede, WebRTC, camera) para os testes.

export class WebSocketFalso extends EventTarget {
  static instancias = [];

  constructor(url) {
    super();
    this.url = url;
    this.enviados = [];
    this.fechado = false;
    WebSocketFalso.instancias.push(this);
  }

  static ultimo() {
    return WebSocketFalso.instancias.at(-1);
  }

  send(texto) {
    this.enviados.push(texto);
  }

  close() {
    if (this.fechado) return;
    this.fechado = true;
    this.dispatchEvent(new Event('close'));
  }

  // --- comandos usados pelos testes ---
  abrir() {
    this.dispatchEvent(new Event('open'));
  }

  receber(msg) {
    const data = typeof msg === 'string' ? msg : JSON.stringify(msg);
    this.dispatchEvent(new MessageEvent('message', { data }));
  }

  darErro() {
    this.dispatchEvent(new Event('error'));
  }

  cair() {
    this.close();
  }
}

export function trilhaFalsa(kind = 'audio') {
  return Object.assign(new EventTarget(), {
    kind,
    enabled: true,
    parada: false,
    contentHint: '',
    configuracoes: {},
    stop() {
      this.parada = true;
    },
    getSettings() {
      return this.configuracoes;
    },
  });
}

class SenderFalso {
  constructor() {
    this.track = null;
    this.trocas = [];
    this.parametros = { encodings: [{}] };
    this.parametrosAplicados = [];
  }

  async replaceTrack(track) {
    this.track = track;
    this.trocas.push(track);
  }

  getParameters() {
    return structuredClone(this.parametros);
  }

  async setParameters(p) {
    this.parametros = p;
    this.parametrosAplicados.push(p);
  }
}

// receiver: os testes poem em `fontes` o que getSynchronizationSources devolve
class ReceiverFalso {
  constructor() {
    this.fontes = [];
  }

  getSynchronizationSources() {
    return this.fontes;
  }
}

class TransceiverFalso {
  constructor(kind, direction) {
    this.kind = kind;
    this.direction = direction;
    this.sender = new SenderFalso();
    this.receiver = new ReceiverFalso();
    this.preferencias = null;
  }

  setCodecPreferences(codecs) {
    this.preferencias = codecs;
  }
}

export const CODECS_VIDEO = [
  { mimeType: 'video/VP8' },
  { mimeType: 'video/H264', sdpFmtpLine: 'profile-level-id=42e01f' },
  { mimeType: 'video/VP9' },
  { mimeType: 'video/H264', sdpFmtpLine: 'profile-level-id=640c1f' },
];

// Imita RTCPeerConnection no que o Mesh usa.
export class ConexaoFalsa extends EventTarget {
  static instancias = [];

  constructor(config) {
    super();
    this.config = config;
    this.transceivers = [];
    this.local = null;
    this.remota = null;
    this.candidatos = [];
    this.ofertas = []; // opcoes de cada createOffer
    this.fechada = false;
    this.connectionState = 'new';
    ConexaoFalsa.instancias.push(this);
  }

  addTransceiver(kind, opcoes = {}) {
    const t = new TransceiverFalso(kind, opcoes.direction ?? 'sendrecv');
    this.transceivers.push(t);
    return t;
  }

  getTransceivers() {
    return this.transceivers;
  }

  async createOffer(opcoes) {
    this.ofertas.push(opcoes ?? {});
    return { type: 'offer', sdp: 'oferta-falsa' };
  }

  async createAnswer() {
    return { type: 'answer', sdp: 'resposta-falsa' };
  }

  async setLocalDescription(d) {
    this.local = d;
  }

  get localDescription() {
    return this.local;
  }

  get remoteDescription() {
    return this.remota;
  }

  async setRemoteDescription(d) {
    this.remota = d;
    // como no navegador: a oferta remota cria os transceivers que faltam
    if (d.type === 'offer' && this.transceivers.length === 0) {
      for (const kind of ['audio', 'video', 'video', 'audio']) {
        this.transceivers.push(new TransceiverFalso(kind, 'recvonly'));
      }
    }
  }

  async addIceCandidate(c) {
    this.candidatos.push(c);
  }

  close() {
    this.fechada = true;
    this.connectionState = 'closed';
  }

  // --- comandos usados pelos testes ---
  mudarEstado(estado) {
    this.connectionState = estado;
    this.dispatchEvent(new Event('connectionstatechange'));
  }

  emitirTrilha(indice, track) {
    const ev = new Event('track');
    ev.track = track;
    ev.transceiver = this.transceivers[indice];
    this.dispatchEvent(ev);
  }

  emitirCandidato(candidato) {
    const ev = new Event('icecandidate');
    ev.candidate = candidato;
    this.dispatchEvent(ev);
  }
}

// Sinalizacao falsa: guarda o que o Mesh mandou.
export class SinalizacaoFalsa extends EventTarget {
  constructor() {
    super();
    this.enviados = [];
  }

  enviar(msg) {
    this.enviados.push(msg);
  }

  sinaisPara(id) {
    return this.enviados.filter((m) => m.tipo === 'sinal' && m.para === id);
  }
}

// Espera as promessas pendentes rodarem.
export function esperar() {
  return new Promise((r) => setTimeout(r, 0));
}
