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

const hexAleatorio = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
const idAleatorio = () => hexAleatorio(4);
const voltandoValido = (v) => !!v && typeof v.id === 'string' && typeof v.chave === 'string';
// chave secreta de cada conexao: so quem entrou recebe; serve para voltar depois de uma queda
const chaveAleatoria = () => hexAleatorio(16);

export class Protocolo {
  // conexoes(): conexoes abertas, cada uma com dados (etiqueta), guardar(dados), enviar(msg), fechar()
  constructor({
    conexoes,
    limite = new LimiteTentativas(),
    obterIceServers = async () => STUN_PADRAO,
    gerarId = idAleatorio,
    gerarChave = chaveAleatoria,
  }) {
    this.conexoes = conexoes;
    this.limite = limite;
    this.obterIceServers = obterIceServers;
    this.gerarId = gerarId;
    this.gerarChave = gerarChave;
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

    // conta toda tentativa, certa ou errada: cada uma gera uma credencial TURN
    this.limite.registrar(ip);

    // busca antes de entrar: entre entrar na sala e receber o "entrou" nao
    // pode haver espera, senao outro participante ve alguem que ainda nao
    // sabe que esta na sala
    const iceServers = await this.obterIceServers();
    if (conexao.dados?.codigo) return; // um "criar"/"entrar" repetido ja entrou durante a espera
    const antiga = msg.tipo === 'entrar' ? this._conexaoAntiga(conexao, msg.voltando, String(msg.codigo ?? '')) : null;

    const salas = Salas.de(this._naSala().map((c) => c.dados));
    if (antiga) salas.liberar(antiga.dados.codigo, antiga.dados.id);
    // servidor reiniciou e a sala sumiu: quem volta traz ela de volta, com o mesmo codigo
    if (msg.tipo === 'entrar' && voltandoValido(msg.voltando)) salas.recriar(String(msg.codigo ?? ''));
    const id = this.gerarId();
    let codigo;
    let anteriores;
    try {
      const alvo = msg.tipo === 'criar' ? salas.criar() : String(msg.codigo ?? '');
      anteriores = salas.entrar(alvo, id, apelido);
      codigo = normalizarCodigo(alvo);
    } catch (erro) {
      if (erro instanceof CodigoInvalido) return this._recusar(conexao, 'codigo_invalido');
      if (erro instanceof SalaCheia) return this._recusar(conexao, 'sala_cheia');
      throw erro;
    }

    if (antiga) this._tirar(antiga);
    const chave = this.gerarChave();
    conexao.guardar({ ...conexao.dados, id, codigo, apelido, chave });
    conexao.enviar({ tipo: 'entrou', codigo, id, chave, participantes: anteriores, iceServers });
    for (const outro of this._naSala()) {
      if (outro.dados.codigo === codigo && outro.dados.id !== id) outro.enviar({ tipo: 'chegou', id, apelido });
    }
  }

  // Quem caiu e voltou manda o id e a chave da conexao antiga. Se o servidor
  // ainda nao percebeu a queda, a antiga continua na sala (segurando a vaga e,
  // se estava sozinha, a propria sala) e os outros veriam a pessoa duas vezes.
  _conexaoAntiga(conexao, voltando, codigo) {
    if (!voltandoValido(voltando)) return null;
    const alvo = normalizarCodigo(codigo);
    return (
      this._naSala().find(
        (c) => c !== conexao && c.dados.codigo === alvo && c.dados.id === voltando.id && c.dados.chave === voltando.chave,
      ) ?? null
    );
  }

  // A antiga sai agora (os outros recebem "saiu") e fecha.
  _tirar(antiga) {
    const { codigo, id, ip } = antiga.dados;
    antiga.guardar({ ip }); // fora da sala: o fechamento dela nao avisa "saiu" de novo
    for (const outro of this._naSala()) {
      if (outro.dados.codigo === codigo) outro.enviar({ tipo: 'saiu', id });
    }
    antiga.fechar();
  }

  aoFechar(conexao) {
    const { codigo, id } = conexao.dados ?? {};
    if (!codigo) return;
    for (const outro of this._naSala()) {
      if (outro.dados.codigo === codigo && outro.dados.id !== id) outro.enviar({ tipo: 'saiu', id });
    }
  }
}
