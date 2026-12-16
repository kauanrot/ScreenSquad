// Protocolo de sinalizacao: so apresenta os apps uns aos outros.
// Nenhum video ou audio passa por aqui. Mensagens em docs/arquitetura.md.
//
// Nao guarda estado proprio: as salas sao remontadas a cada mensagem a partir
// das etiquetas das conexoes abertas (no Cloudflare, o Durable Object pode
// hibernar e perder a memoria; as etiquetas sobrevivem).

import { CodigoInvalido, SalaCheia, Salas, normalizarCodigo } from './salas.js';
import { LimiteTentativas } from './limite.js';
import { STUN_PADRAO } from './turn.js';

export const TAMANHO_APELIDO = 20;
export const TAMANHO_MAXIMO = 65536; // caracteres de uma mensagem; acima disso e ignorada

export function limparApelido(texto) {
  return typeof texto === 'string' ? texto.trim().slice(0, TAMANHO_APELIDO) : '';
}

export function ipDoCliente(cabecalhos) {
  return cabecalhos.get('cf-connecting-ip') || 'desconhecido';
}

const idAleatorio = () => [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, '0')).join('');

export class Protocolo {
  // conexoes(): conexoes abertas, cada uma com dados (etiqueta), guardar(dados), enviar(msg), fechar()
  constructor({ conexoes, limite = new LimiteTentativas(), obterIceServers = async () => STUN_PADRAO, gerarId = idAleatorio }) {
    this.conexoes = conexoes;
    this.limite = limite;
    this.obterIceServers = obterIceServers;
    this.gerarId = gerarId;
  }

  _naSala() {
    return this.conexoes().filter((c) => c.dados?.codigo);
  }

  _recusar(conexao, motivo) {
    conexao.enviar({ tipo: 'erro', motivo });
    conexao.fechar();
  }

  async aoMensagem(conexao, texto) {
    if (typeof texto !== 'string' || texto.length > TAMANHO_MAXIMO) return;
    let msg;
    try {
      msg = JSON.parse(texto);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
    const dados = conexao.dados ?? {};

    if (!dados.codigo && (msg.tipo === 'criar' || msg.tipo === 'entrar')) {
      await this._entrar(conexao, msg);
    } else if (dados.codigo && msg.tipo === 'sinal') {
      const alvo = this._naSala().find((c) => c.dados.codigo === dados.codigo && c.dados.id === msg.para);
      alvo?.enviar({ tipo: 'sinal', de: dados.id, dados: msg.dados });
    }
  }

  async _entrar(conexao, msg) {
    const ip = conexao.dados?.ip ?? 'desconhecido';
    if (this.limite.bloqueado(ip)) return this._recusar(conexao, 'muitas_tentativas');
    const apelido = limparApelido(msg.apelido);
    if (!apelido) return this._recusar(conexao, 'apelido_invalido');

    // busca antes de entrar: entre entrar na sala e receber o "entrou" nao
    // pode haver espera, senao outro participante ve alguem que ainda nao
    // sabe que esta na sala
    const iceServers = await this.obterIceServers();
    if (conexao.dados?.codigo) return; // um "criar"/"entrar" repetido ja entrou durante a espera

    const salas = Salas.de(this._naSala().map((c) => c.dados));
    const id = this.gerarId();
    let codigo;
    let anteriores;
    try {
      const alvo = msg.tipo === 'criar' ? salas.criar() : String(msg.codigo ?? '');
      anteriores = salas.entrar(alvo, id, apelido);
      codigo = normalizarCodigo(alvo);
    } catch (erro) {
      if (erro instanceof CodigoInvalido) {
        this.limite.registrarFalha(ip);
        return this._recusar(conexao, 'codigo_invalido');
      }
      if (erro instanceof SalaCheia) return this._recusar(conexao, 'sala_cheia');
      throw erro;
    }

    conexao.guardar({ ...conexao.dados, id, codigo, apelido });
    conexao.enviar({ tipo: 'entrou', codigo, id, participantes: anteriores, iceServers });
    for (const outro of this._naSala()) {
      if (outro.dados.codigo === codigo && outro.dados.id !== id) outro.enviar({ tipo: 'chegou', id, apelido });
    }
  }

  aoFechar(conexao) {
    const { codigo, id } = conexao.dados ?? {};
    if (!codigo) return;
    for (const outro of this._naSala()) {
      if (outro.dados.codigo === codigo && outro.dados.id !== id) outro.enviar({ tipo: 'saiu', id });
    }
  }
}
