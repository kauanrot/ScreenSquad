// Conversa com o servidor de sinalizacao por WebSocket.
// Cada mensagem recebida vira um evento com o nome do seu "tipo"
// (entrou, chegou, saiu, sinal, erro). Se a conexao cai sem ninguem
// ter pedido, dispara "caiu". Enquanto aberta, manda um "ping" a cada 10 s;
// o servidor responde "pong". Se nada chegar do servidor ate o proximo ping,
// a internet caiu sem o Windows fechar a conexao: tambem conta como "caiu".

const INTERVALO_PING = 10000;
const relogioReal = {
  setInterval: (f, ms) => setInterval(f, ms),
  clearInterval: (id) => clearInterval(id),
};

export class Sinalizacao extends EventTarget {
  constructor(url, ClasseWebSocket = globalThis.WebSocket, temporizador = relogioReal, intervaloPing = INTERVALO_PING) {
    super();
    this.url = url;
    this.ClasseWebSocket = ClasseWebSocket;
    this.temporizador = temporizador;
    this.intervaloPing = intervaloPing;
    this.ping = null;
    this.ws = null;
    this.fechamentoEsperado = false;
    this.esperandoResposta = false;
  }

  conectar() {
    return new Promise((resolver, rejeitar) => {
      const ws = new this.ClasseWebSocket(this.url);
      this.ws = ws;
      let aberto = false;

      ws.addEventListener('open', () => {
        aberto = true;
        this.ping = this.temporizador.setInterval(() => this._pingar(), this.intervaloPing);
        resolver();
      });

      ws.addEventListener('error', () => {
        if (!aberto) rejeitar(new Error('servidor_fora'));
      });

      ws.addEventListener('message', (e) => {
        this.esperandoResposta = false;
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (!msg || typeof msg.tipo !== 'string') return;
        // depois de um erro o servidor fecha a conexao; isso nao e queda
        if (msg.tipo === 'erro') this.fechamentoEsperado = true;
        this.dispatchEvent(new CustomEvent(msg.tipo, { detail: msg }));
      });

      ws.addEventListener('close', () => {
        this._pararPing();
        if (!aberto) {
          rejeitar(new Error('servidor_fora'));
          return;
        }
        if (!this.fechamentoEsperado) this.dispatchEvent(new CustomEvent('caiu'));
      });
    });
  }

  enviar(msg) {
    this.ws?.send(JSON.stringify(msg));
  }

  fechar() {
    this.fechamentoEsperado = true;
    this._pararPing();
    this.ws?.close();
  }

  _pingar() {
    if (this.ping === null) return; // ja parado (fechou ou caiu)
    if (this.esperandoResposta) {
      // nenhuma resposta desde o ultimo ping: conexao morta
      this.fechar();
      this.dispatchEvent(new CustomEvent('caiu'));
      return;
    }
    this.esperandoResposta = true;
    this.enviar({ tipo: 'ping' });
  }

  _pararPing() {
    if (this.ping === null) return;
    this.temporizador.clearInterval(this.ping);
    this.ping = null;
  }
}
