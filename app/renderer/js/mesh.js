// Uma conexao WebRTC direta com cada outra pessoa da sala (mesh).
//
// Cada conexao nasce com 4 canais fixos, na ordem de SLOTS. Ligar ou
// desligar microfone, camera ou tela e so trocar a trilha do canal
// (replaceTrack): nunca precisa renegociar a conexao.
//
// Quem acabou de chegar oferece (conectarCom); quem ja estava responde
// (receberSinal). Assim os dois lados nunca oferecem ao mesmo tempo. Se a
// conexao falhar, quem ofereceu oferece de novo, ate voltar.

import { QUALIDADE_PADRAO, obterQualidade, aplicarParametros } from './qualidade.js';

export const SLOTS = ['microfone', 'camera', 'tela', 'somTela'];
const TIPOS = ['audio', 'video', 'video', 'audio'];
const CONFIG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const CODEC_PREFERIDO = 'video/H264';

// H264 primeiro: no Windows ele costuma ser codificado pela placa de video
// (NVIDIA/AMD/Intel), sem pesar a CPU do jogo. VP8/VP9 ficam como reserva.
export function ordenarCodecs(codecs) {
  const preferidos = codecs.filter((c) => c.mimeType === CODEC_PREFERIDO);
  return [...preferidos, ...codecs.filter((c) => c.mimeType !== CODEC_PREFERIDO)];
}

const codecsDoNavegador = (kind) => globalThis.RTCRtpReceiver?.getCapabilities?.(kind)?.codecs ?? [];

export class Mesh extends EventTarget {
  constructor(sinalizacao, criarConexao = (cfg) => new RTCPeerConnection(cfg), obterCodecs = codecsDoNavegador) {
    super();
    this.sinalizacao = sinalizacao;
    this.criarConexao = criarConexao;
    this.obterCodecs = obterCodecs;
    this.pares = new Map(); // id -> { pc, fila, ofereci }
    this.trilhasLocais = { microfone: null, camera: null, tela: null, somTela: null };
    this.estado = { microfone: false, camera: false, tela: false };
    this.config = CONFIG;
    this.qualidadeTela = obterQualidade(QUALIDADE_PADRAO);
  }

  // Servidores STUN/TURN vindos do servidor no "entrou". soRelay forca o
  // TURN (opcao --so-turn, para testar). Lista vazia mantem o STUN padrao.
  definirIceServers(lista, soRelay = false) {
    if (!Array.isArray(lista) || lista.length === 0) return;
    this.config = soRelay ? { iceServers: lista, iceTransportPolicy: 'relay' } : { iceServers: lista };
  }

  async conectarCom(id) {
    const par = this._criarPar(id);
    par.ofereci = true;
    for (const tipo of TIPOS) par.pc.addTransceiver(tipo, { direction: 'sendrecv' });
    this._preferirCodecs(par);
    await this._aplicarTodas(par);
    await this._oferecer(id, par);
  }

  async receberSinal(de, dados) {
    if (!dados || typeof dados !== 'object') return;

    if (dados.estado) {
      this.dispatchEvent(new CustomEvent('estado', { detail: { id: de, estado: dados.estado } }));
      return;
    }

    if (dados.descricao) {
      let par = this.pares.get(de);
      if (!par) {
        if (dados.descricao.type !== 'offer') return;
        par = this._criarPar(de);
      }
      await par.pc.setRemoteDescription(dados.descricao);
      if (dados.descricao.type === 'offer') {
        for (const t of par.pc.getTransceivers()) t.direction = 'sendrecv';
        this._preferirCodecs(par);
        await this._aplicarTodas(par);
        await par.pc.setLocalDescription(await par.pc.createAnswer());
        this._sinal(de, { descricao: par.pc.localDescription });
      }
      for (const c of par.fila.splice(0)) await par.pc.addIceCandidate(c);
      return;
    }

    if (dados.candidato) {
      const par = this.pares.get(de);
      if (!par) return;
      if (par.pc.remoteDescription) await par.pc.addIceCandidate(dados.candidato);
      else par.fila.push(dados.candidato);
    }
  }

  remover(id) {
    const par = this.pares.get(id);
    if (!par) return;
    par.pc.close();
    this.pares.delete(id);
  }

  async trocarTrilha(slot, track) {
    this.trilhasLocais[slot] = track;
    await Promise.all([...this.pares.values()].map((par) => this._aplicar(par, slot)));
  }

  // Qualidade da tela que eu compartilho; com a tela ligada, vale na hora.
  async definirQualidadeTela(id) {
    this.qualidadeTela = obterQualidade(id);
    await Promise.all([...this.pares.values()].map((par) => this._aplicarParametrosTela(par)));
  }

  definirEstado(estado) {
    this.estado = { ...this.estado, ...estado };
    for (const id of this.pares.keys()) this._sinal(id, { estado: this.estado });
  }

  // Nivel da voz de cada amigo (0 a 1), lido do canal do microfone sem custo extra.
  niveisDeVoz() {
    const niveis = new Map();
    for (const [id, par] of this.pares) {
      const t = par.pc.getTransceivers()[SLOTS.indexOf('microfone')];
      const fonte = t?.receiver?.getSynchronizationSources?.()?.[0];
      niveis.set(id, fonte?.audioLevel ?? 0);
    }
    return niveis;
  }

  fecharTudo() {
    for (const par of this.pares.values()) par.pc.close();
    this.pares.clear();
  }

  // --- interno ---

  _criarPar(id) {
    const pc = this.criarConexao(this.config);
    const par = { pc, fila: [], ofereci: false };
    this.pares.set(id, par);

    pc.addEventListener('icecandidate', (e) => {
      if (e.candidate) this._sinal(id, { candidato: e.candidate });
    });

    pc.addEventListener('track', (e) => {
      const slot = SLOTS[pc.getTransceivers().indexOf(e.transceiver)];
      if (!slot) return;
      this.dispatchEvent(new CustomEvent('trilha', { detail: { id, slot, track: e.track } }));
    });

    pc.addEventListener('connectionstatechange', () => {
      const falhou = pc.connectionState === 'failed';
      if (falhou || pc.connectionState === 'connected') {
        this.dispatchEvent(new CustomEvent('conexao', { detail: { id, falhou } }));
      }
      // cada nova tentativa leva uns 15 s para falhar, entao isto nao dispara em rajada
      if (falhou && par.ofereci) this._oferecer(id, par, { iceRestart: true }).catch(() => {}); // fechou no meio
      // resolve quem entra atrasado: ja ve o que esta ligado
      if (pc.connectionState === 'connected') {
        this._sinal(id, { estado: this.estado });
        this._aplicarParametrosTela(par);
      }
    });

    return par;
  }

  async _oferecer(id, par, opcoes) {
    await par.pc.setLocalDescription(await par.pc.createOffer(opcoes));
    this._sinal(id, { descricao: par.pc.localDescription });
  }

  _preferirCodecs(par) {
    const codecs = ordenarCodecs(this.obterCodecs('video'));
    if (codecs.length === 0) return;
    par.pc.getTransceivers().forEach((t, i) => {
      if (TIPOS[i] !== 'video') return;
      try {
        t.setCodecPreferences?.(codecs);
      } catch {
        // navegador recusou: segue com a ordem padrao
      }
    });
  }

  async _aplicarTodas(par) {
    for (const slot of SLOTS) await this._aplicar(par, slot);
  }

  async _aplicar(par, slot) {
    const t = par.pc.getTransceivers()[SLOTS.indexOf(slot)];
    if (!t) return;
    const track = this.trilhasLocais[slot];
    await t.sender.replaceTrack(track);
    if (slot === 'tela') await this._aplicarParametrosTela(par);
  }

  // Limite de bitrate e fps da qualidade escolhida. Antes da negociacao
  // terminar o navegador pode recusar: por isso tambem roda no 'connected'.
  async _aplicarParametrosTela(par) {
    if (!this.trilhasLocais.tela) return;
    const t = par.pc.getTransceivers()[SLOTS.indexOf('tela')];
    if (!t) return;
    try {
      await t.sender.setParameters(aplicarParametros(t.sender.getParameters(), this.qualidadeTela));
    } catch {
      // recusado: a trilha ja foi trocada; tenta de novo no 'connected'
    }
  }

  _sinal(para, dados) {
    this.sinalizacao.enviar({ tipo: 'sinal', para, dados });
  }
}
