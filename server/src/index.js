// Worker + Durable Object: so liga o Protocolo ao Cloudflare.
// Regras ficam em protocolo.js, salas.js, limite.js e turn.js (com testes).

import { DurableObject } from 'cloudflare:workers';
import { Protocolo, ipDoCliente } from './protocolo.js';
import { LimiteTentativas } from './limite.js';
import { gerarIceServers } from './turn.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return Response.json({ ok: true });
    if (pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Esperava WebSocket', { status: 426 });
      // um unico Durable Object segura todas as salas (grupo pequeno de amigos)
      return env.CENTRAL.getByName('central').fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  },
};

// A conexao como o Protocolo enxerga: a etiqueta sobrevive a hibernacao.
function conexao(ws) {
  return {
    get dados() {
      return ws.deserializeAttachment();
    },
    guardar(dados) {
      ws.serializeAttachment(dados);
    },
    enviar(msg) {
      try {
        ws.send(JSON.stringify(msg));
      } catch {
        // socket fechando; o webSocketClose dele limpa o resto
      }
    },
    fechar() {
      try {
        ws.close(1000, 'fim');
      } catch {
        // ja fechado
      }
    },
  };
}

export class Central extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // o ping do app e respondido sem acordar o objeto (nao gasta cota)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"tipo":"ping"}', '{"tipo":"pong"}'));
    this.protocolo = new Protocolo({
      conexoes: () =>
        ctx
          .getWebSockets()
          .filter((ws) => ws.readyState === WebSocket.OPEN)
          .map(conexao),
      limite: new LimiteTentativas(),
      obterIceServers: () => gerarIceServers(env.TURN_KEY_ID, env.TURN_API_TOKEN),
    });
  }

  async fetch(request) {
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    servidor.serializeAttachment({ ip: ipDoCliente(request.headers) });
    return new Response(null, { status: 101, webSocket: cliente });
  }

  async webSocketMessage(ws, mensagem) {
    await this.protocolo.aoMensagem(conexao(ws), typeof mensagem === 'string' ? mensagem : '');
  }

  async webSocketClose(ws) {
    this.protocolo.aoFechar(conexao(ws));
  }

  async webSocketError(ws) {
    this.protocolo.aoFechar(conexao(ws));
  }
}
