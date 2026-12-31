// Protocolo de sinalizacao: so apresenta os apps uns aos outros.
// Nenhum video ou audio passa por aqui. Mensagens em docs/arquitetura.md.
//
// Nao guarda estado proprio: as salas sao remontadas a cada mensagem a partir
// das etiquetas das conexoes abertas (no Cloudflare, o Durable Object pode
// hibernar e perder a memoria; as etiquetas sobrevivem). Perfis e servidores
// fixos ficam no banco (cadastro.js), com as regras em servidores.js.
//
// Etiqueta: { ip, perfil, servidor } na tela inicial, depois de provar a chave;
// na sala, mais { id, codigo, apelido, chave, foto, cor }.

import { CodigoInvalido, SalaCheia, Salas, normalizarCodigo } from './salas.js';
import { LimiteTentativas } from './limite.js';
import { STUN_PADRAO } from './turn.js';
import { chaveValida, fotoValida, idDaChave } from './perfis.js';
import { corValida, Recusa, Servidores } from './servidores.js';

export const TAMANHO_APELIDO = 20;
// Sala do servidor fixo. Os dois pontos nao existem em codigo de sessao: ninguem
// chega nela digitando, so sendo membro.
const PREFIXO = 'S:';
const PEDIDOS_SERVIDOR = new Set([
  'criar-servidor',
  'usar-codigo',
  'mudar-servidor',
  'trocar-codigo',
  'remover-membro',
  'passar-dono',
  'sair-do-servidor',
  'excluir-servidor',
]);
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
    cadastro = null,
    limite = new LimiteTentativas(),
    limitePerfil = new LimiteTentativas({ maximo: 60 }),
    limiteNovos = new LimiteTentativas({ maximo: 10, janela: 3600000 }), // perfis criados por hora
    limiteServidores = new LimiteTentativas({ maximo: 10, janela: 3600000 }),
    obterIceServers = async () => STUN_PADRAO,
    aoPessoaNova = () => {},
    gerarId = idAleatorio,
    gerarChave = chaveAleatoria,
  }) {
    this.conexoes = conexoes;
    this.cadastro = cadastro;
    this.servidores = cadastro && new Servidores(cadastro);
    this.limite = limite;
    this.limitePerfil = limitePerfil;
    this.limiteNovos = limiteNovos;
    this.limiteServidores = limiteServidores;
    this.obterIceServers = obterIceServers;
    this.aoPessoaNova = aoPessoaNova;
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
    } else if (!dados.codigo && (msg.tipo === 'inicio' || msg.tipo === 'salvar-perfil')) {
      await this._perfil(conexao, msg);
    } else if (this.cadastro && PEDIDOS_SERVIDOR.has(msg.tipo)) {
      await this._pedidoServidor(conexao, msg);
    } else if (dados.perfil !== undefined && msg.tipo === 'foto') {
      this._foto(conexao, msg);
    } else if (dados.codigo && msg.tipo === 'sinal') {
      const alvo = this._naSala().find((c) => c.dados.codigo === dados.codigo && c.dados.id === msg.para);
      alvo?.enviar({ tipo: 'sinal', de: dados.id, dados: msg.dados });
    }
  }

  // Le ("inicio") ou grava ("salvar-perfil") o perfil de quem tem a chave. De dentro da
  // sala o app grava por uma conexao a parte, e os amigos recebem o servidor atualizado.
  async _perfil(conexao, msg) {
    const ip = conexao.dados?.ip ?? 'desconhecido';
    if (this.limitePerfil.bloqueado(ip)) return this._recusar(conexao, 'muitas_tentativas');
    this.limitePerfil.registrar(ip);
    if (!chaveValida(msg.identidade)) return this._recusar(conexao, 'chave_invalida');
    const id = await idDaChave(msg.identidade);

    if (msg.tipo === 'inicio') {
      const perfil = this.cadastro.perfil(id);
      if (perfil) this.cadastro.marcarUso(id);
      const servidor = this.servidores.de(id);
      // a partir daqui a tela inicial recebe as mudancas do servidor
      if (!conexao.dados?.codigo) conexao.guardar({ ip, perfil: id, servidor: servidor?.id ?? null });
      return conexao.enviar({
        tipo: 'inicio',
        perfil: perfil && { ...perfil, dadosFoto: this.cadastro.fotoDe(id) },
        servidor: this._resumo(servidor),
      });
    }

    const nome = limparApelido(msg.nome);
    const foto = msg.foto ?? null;
    const cor = msg.cor ?? null;
    if (!nome) return this._recusar(conexao, 'apelido_invalido');
    if (foto !== null && !fotoValida(foto)) return this._recusar(conexao, 'foto_invalida');
    if (cor !== null && !corValida(cor)) return this._recusar(conexao, 'cor_invalida');
    const pessoaNova = !this.cadastro.perfil(id);
    if (pessoaNova) {
      if (this.limiteNovos.bloqueado(ip)) return this._recusar(conexao, 'muitas_tentativas');
      this.limiteNovos.registrar(ip);
    }
    const perfil = this.cadastro.salvarPerfil(id, { nome, foto, cor });
    // quem entrar na sala daqui em diante ja ve o perfil novo
    for (const c of this._naSala()) {
      if (c.dados.perfil === id) c.guardar({ ...c.dados, apelido: nome, foto: perfil.foto, cor: perfil.cor });
    }
    conexao.enviar({ tipo: 'perfil-salvo', perfil });
    if (pessoaNova) this.aoPessoaNova({ nome });
    this._avisarServidor(this.servidores.de(id), conexao);
  }

  // ---------- servidor fixo ----------

  // O que os membros veem; "dentro" sai das conexoes, nunca do banco.
  _resumo(servidor) {
    if (!servidor) return null;
    const dentro = new Set(this._naSala().filter((c) => c.dados.servidor === servidor.id).map((c) => c.dados.perfil));
    const membros = this.cadastro.membros(servidor.id).map((m) => ({ ...m, dentro: dentro.has(m.perfil) }));
    return { ...servidor, membros };
  }

  // Quem esta dentro ou na tela inicial recebe o servidor como ficou.
  _avisarServidor(servidor, menos = null) {
    if (!servidor) return;
    const resumo = this._resumo(servidor);
    for (const c of this.conexoes()) {
      if (c !== menos && c.dados?.servidor === servidor.id) c.enviar({ tipo: 'servidor', servidor: resumo });
    }
  }

  // A pessoa deixou de ser membro: sai da sala agora, em qualquer PC.
  _tirarDoServidor(perfil, idServidor, motivo, pediu) {
    for (const c of this.conexoes()) {
      if (c.dados?.perfil !== perfil || c.dados.servidor !== idServidor) continue;
      if (c.dados.codigo) {
        c.enviar({ tipo: 'fora', motivo });
        this._tirar(c);
      } else {
        c.guardar({ ...c.dados, servidor: null });
        if (c !== pediu) c.enviar({ tipo: 'fora', motivo });
      }
    }
  }

  // Pedidos da tela inicial (com a chave) ou de dentro da sala (a etiqueta ja
  // prova quem e). Recusa nao fecha a conexao: quem esta na sala continua nela.
  async _pedidoServidor(conexao, msg) {
    const pedido = msg.tipo;
    const recusar = (motivo) => conexao.enviar({ tipo: 'recusado', pedido, motivo });
    const ip = conexao.dados?.ip ?? 'desconhecido';
    // cada palpite de codigo conta no mesmo limite de entrar nas salas
    const limite = pedido === 'usar-codigo' ? this.limite : this.limitePerfil;
    if (limite.bloqueado(ip)) return recusar('muitas_tentativas');
    limite.registrar(ip);
    if (pedido === 'criar-servidor' && this.limiteServidores.bloqueado(ip)) return recusar('muitas_tentativas');

    let perfil = conexao.dados?.perfil;
    if (!conexao.dados?.codigo && (msg.identidade !== undefined || !perfil)) {
      if (!chaveValida(msg.identidade)) return recusar('chave_invalida');
      perfil = await idDaChave(msg.identidade);
    }
    // daqui em diante nao ha espera: dois pedidos nunca se misturam
    if (!perfil || !this.cadastro.perfil(perfil)) return recusar('sem_perfil');
    const antes = this.servidores.de(perfil);
    const saidas = []; // [perfil, servidor, motivo]
    try {
      if (pedido === 'criar-servidor') {
        this.servidores.criar(perfil, msg);
        this.limiteServidores.registrar(ip);
      } else if (pedido === 'usar-codigo') {
        const { saiuDe } = this.servidores.usarCodigo(perfil, msg.codigo);
        if (saiuDe) saidas.push([perfil, saiuDe, 'saiu']);
      } else if (pedido === 'mudar-servidor') {
        this.servidores.mudar(perfil, msg);
      } else if (pedido === 'trocar-codigo') {
        this.servidores.trocarCodigo(perfil);
      } else if (pedido === 'remover-membro') {
        saidas.push([msg.perfil, this.servidores.remover(perfil, msg.perfil).id, 'removido']);
      } else if (pedido === 'passar-dono') {
        this.servidores.passarDono(perfil, msg.perfil);
      } else if (pedido === 'sair-do-servidor') {
        saidas.push([perfil, this.servidores.sair(perfil), 'saiu']);
      } else {
        const { id, membros } = this.servidores.excluir(perfil);
        for (const membro of membros) saidas.push([membro, id, 'excluido']);
      }
    } catch (erro) {
      if (erro instanceof Recusa) return recusar(erro.motivo);
      throw erro;
    }

    const agora = this.servidores.de(perfil);
    const responder = () => conexao.enviar({ tipo: 'servidor', pedido, servidor: this._resumo(agora) });
    if (!agora) responder(); // antes de a propria conexao ser tirada da sala
    for (const [quem, idServidor, motivo] of saidas) this._tirarDoServidor(quem, idServidor, motivo, conexao);
    for (const c of this.conexoes()) {
      if (!c.dados?.codigo && c.dados?.perfil === perfil) c.guardar({ ...c.dados, servidor: agora?.id ?? null });
    }
    if (!conexao.dados?.codigo) conexao.guardar({ ip, perfil, servidor: agora?.id ?? null });
    if (agora) responder();
    this._avisarServidor(agora, conexao);
    if (antes && antes.id !== agora?.id && pedido !== 'excluir-servidor') this._avisarServidor(antes, conexao);
  }

  // A foto so vai para quem esta na mesma sala ou no mesmo servidor. Pedido demais
  // e ignorado, sem derrubar da sala.
  _foto(conexao, msg) {
    const { codigo, ip, servidor } = conexao.dados;
    if (this.limitePerfil.bloqueado(ip)) return;
    this.limitePerfil.registrar(ip);
    if (typeof msg.perfil !== 'string') return;
    const pode =
      (codigo && this._naSala().some((c) => c.dados.codigo === codigo && c.dados.perfil === msg.perfil)) ||
      (servidor && this.servidores.de(msg.perfil)?.id === servidor);
    const dados = pode && this.cadastro.fotoDe(msg.perfil);
    if (dados) conexao.enviar({ tipo: 'foto', perfil: msg.perfil, versao: this.cadastro.perfil(msg.perfil).foto, dados });
  }

  // Perfil de quem entra; sem chave (app 0.4) ou sem perfil salvo, null
  async _perfilDe(identidade) {
    if (!this.cadastro || !chaveValida(identidade)) return null;
    return this.cadastro.perfil(await idDaChave(identidade));
  }

  async _entrar(conexao, msg) {
    const ip = conexao.dados?.ip ?? 'desconhecido';
    if (this.limite.bloqueado(ip)) return this._recusar(conexao, 'muitas_tentativas');
    const fixo = msg.tipo === 'entrar' && msg.servidor !== undefined; // servidor fixo, sem codigo de sessao
    let apelido = limparApelido(msg.apelido);
    if (!apelido) return this._recusar(conexao, 'apelido_invalido');

    // conta toda tentativa, certa ou errada: cada uma gera uma credencial TURN
    this.limite.registrar(ip);

    // busca antes de entrar: entre entrar na sala e receber o "entrou" nao
    // pode haver espera, senao outro participante ve alguem que ainda nao
    // sabe que esta na sala
    const [iceServers, dono] = await Promise.all([this.obterIceServers(), this._perfilDe(msg.identidade)]);
    const perfil = dono?.id ?? null;
    const foto = dono?.foto ?? 0;
    const cor = dono?.cor ?? null;
    if (conexao.dados?.codigo) return; // um "criar"/"entrar" repetido ja entrou durante a espera
    const servidor = fixo && perfil ? this.servidores.de(perfil) : null;
    if (fixo && (!servidor || servidor.id !== msg.servidor)) return this._recusar(conexao, 'fora_do_servidor');
    if (fixo) apelido = dono.nome;
    const pedida = fixo ? PREFIXO + servidor.id : String(msg.codigo ?? '');
    if (!fixo && pedida.includes(':')) return this._recusar(conexao, 'codigo_invalido');
    const voltou = msg.tipo === 'entrar' ? this._conexaoAntiga(conexao, msg.voltando, pedida) : null;
    // no servidor fixo cada pessoa ocupa uma vaga so: entrar por outro PC tira a antiga
    const outroPC = !voltou && fixo ? this._naSala().find((c) => c.dados.codigo === pedida && c.dados.perfil === perfil) : null;
    const antiga = voltou ?? outroPC;

    const salas = Salas.de(this._naSala().map((c) => c.dados));
    if (antiga) salas.liberar(antiga.dados.codigo, antiga.dados.id);
    // servidor reiniciou e a sala sumiu: quem volta traz ela de volta, com o mesmo codigo
    if (fixo) salas.abrir(pedida);
    else if (msg.tipo === 'entrar' && voltandoValido(msg.voltando)) salas.recriar(pedida);
    const id = this.gerarId();
    let codigo;
    let anteriores;
    try {
      const alvo = msg.tipo === 'criar' ? salas.criar() : pedida;
      anteriores = salas.entrar(alvo, id, apelido);
      codigo = normalizarCodigo(alvo);
    } catch (erro) {
      if (erro instanceof CodigoInvalido) return this._recusar(conexao, 'codigo_invalido');
      if (erro instanceof SalaCheia) return this._recusar(conexao, 'sala_cheia');
      throw erro;
    }

    outroPC?.enviar({ tipo: 'fora', motivo: 'outro_pc' });
    if (antiga) this._tirar(antiga);
    if (perfil) this.cadastro.marcarUso(perfil);
    const etiquetas = new Map(this._naSala().map((c) => [c.dados.id, c.dados]));
    const participantes = anteriores.map((p) => {
      const { perfil: deQuem = null, foto: versao = 0, cor: corDele = null } = etiquetas.get(p.id) ?? {};
      return { ...p, perfil: deQuem, foto: versao, cor: corDele };
    });
    const chave = this.gerarChave();
    conexao.guardar({ ...conexao.dados, id, codigo, apelido, chave, perfil, foto, cor, servidor: servidor?.id ?? null });
    const resumo = fixo ? { servidor: this._resumo(servidor) } : {};
    conexao.enviar({ tipo: 'entrou', codigo, id, chave, perfil, participantes, iceServers, ...resumo });
    for (const outro of this._naSala()) {
      if (outro.dados.codigo === codigo && outro.dados.id !== id) outro.enviar({ tipo: 'chegou', id, apelido, perfil, foto, cor });
    }
    this._avisarServidor(servidor, conexao);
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
    const { codigo, id, servidor, perfil } = conexao.dados ?? {};
    if (!codigo) return;
    for (const outro of this._naSala()) {
      if (outro.dados.codigo === codigo && outro.dados.id !== id) outro.enviar({ tipo: 'saiu', id });
    }
    if (servidor) this._avisarServidor(this.servidores.de(perfil));
  }
}
