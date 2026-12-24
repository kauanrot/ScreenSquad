// Worker + Durable Object: so liga o Protocolo ao Cloudflare.
// Regras ficam em protocolo.js, servidores.js, perfis.js, cadastro.js, salas.js, limite.js,
// turn.js, avisos-discord.js e rotina.js (com testes).

import { DurableObject } from 'cloudflare:workers';
import { Protocolo, ipDoCliente } from './protocolo.js';
import { Cadastro } from './cadastro.js';
import { LimiteTentativas } from './limite.js';
import { gerarIceServers } from './turn.js';
import { avisoPessoaNova, criarAvisos } from './avisos-discord.js';
import { proximaRotina, rodarRotina } from './rotina.js';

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
// Sempre o mesmo objeto para o mesmo socket: o Protocolo compara com ===.
const conhecidas = new WeakMap();
function conexao(ws) {
  if (!conhecidas.has(ws)) conhecidas.set(ws, embrulhar(ws));
  return conhecidas.get(ws);
}

function embrulhar(ws) {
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
    this.cadastro = new Cadastro(ctx.storage.sql);
    this.enviarAviso = criarAvisos(env.DISCORD_WEBHOOK);
    this.protocolo = new Protocolo({
      conexoes: () =>
        ctx
          .getWebSockets()
          .filter((ws) => ws.readyState === WebSocket.OPEN)
          .map(conexao),
      cadastro: this.cadastro,
      limite: new LimiteTentativas(),
      obterIceServers: () => gerarIceServers(env.TURN_KEY_ID, env.TURN_API_TOKEN),
      // sem esperar: o app nunca depende do Discord
      aoPessoaNova: (perfil) => this.enviarAviso && ctx.waitUntil(this.enviarAviso(avisoPessoaNova(perfil))),
    });
    ctx.blockConcurrencyWhile(async () => {
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(proximaRotina(Date.now()));
    });
  }

  async alarm() {
    const proxima = await rodarRotina({ cadastro: this.cadastro, enviar: this.enviarAviso, agora: Date.now() });
    await this.ctx.storage.setAlarm(proxima);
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
