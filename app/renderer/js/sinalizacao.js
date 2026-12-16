// Conversa com o servidor de sinalizacao por WebSocket.
// Cada mensagem recebida vira um evento com o nome do seu "tipo"
// (entrou, chegou, saiu, sinal, erro). Se a conexao cai sem ninguem
// ter pedido, dispara "caiu".

export class Sinalizacao extends EventTarget {
  constructor(url, ClasseWebSocket = globalThis.WebSocket) {
    super();
    this.url = url;
    this.ClasseWebSocket = ClasseWebSocket;
    this.ws = null;
    this.fechamentoEsperado = false;
  }

  conectar() {
    return new Promise((resolver, rejeitar) => {
      const ws = new this.ClasseWebSocket(this.url);
      this.ws = ws;
      let aberto = false;

      ws.addEventListener('open', () => {
        aberto = true;
        resolver();
      });

      ws.addEventListener('error', () => {
        if (!aberto) rejeitar(new Error('servidor_fora'));
      });

      ws.addEventListener('message', (e) => {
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
    this.ws?.close();
  }
}
