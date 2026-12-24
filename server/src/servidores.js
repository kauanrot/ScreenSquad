// Regras do servidor fixo: um por pessoa, com um codigo que nao muda. Aqui se
// decide quem pode o que; o banco (cadastro.js) so grava e o protocolo.js so
// avisa as conexoes. "perfil" e sempre o identificador ja provado pela chave.

import { ALFABETO } from './salas.js';

export const LIMITE_MEMBROS = 20;
export const TAMANHO_NOME_SERVIDOR = 30;

const FORMATO = new RegExp(`^[${ALFABETO}]{10}$`);
const comHifen = (letras) => `${letras.slice(0, 5)}-${letras.slice(5)}`;

export class Recusa extends Error {
  constructor(motivo) {
    super(motivo);
    this.motivo = motivo;
  }
}

export function gerarCodigoServidor() {
  const bytes = crypto.getRandomValues(new Uint32Array(10));
  return comHifen([...bytes].map((b) => ALFABETO[b % ALFABETO.length]).join(''));
}

// maiusculo, so letras; o prefixo da sala nunca muda ao normalizar o codigo
const gerarIdServidor = () =>
  [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();

// Codigo como a pessoa digitou ou colou -> XXXXX-XXXXX, ou null
export function normalizarCodigoServidor(texto) {
  if (typeof texto !== 'string') return null;
  const letras = texto.toUpperCase().replace(/[\s-]/g, '');
  return FORMATO.test(letras) ? comHifen(letras) : null;
}

export function limparNomeServidor(texto) {
  if (typeof texto !== 'string') return '';
  const limpo = texto.replace(/[\s\p{Cc}]+/gu, ' ').trim();
  return [...limpo].slice(0, TAMANHO_NOME_SERVIDOR).join('').trim();
}

export const corValida = (cor) => typeof cor === 'string' && /^#[0-9a-f]{6}$/i.test(cor);

function conferirDados({ nome, cor }) {
  const limpo = limparNomeServidor(nome);
  if (!limpo) throw new Recusa('nome_invalido');
  if (!corValida(cor)) throw new Recusa('cor_invalida');
  return { nome: limpo, cor };
}

export class Servidores {
  constructor(cadastro, { sortear = gerarCodigoServidor, gerarId = gerarIdServidor } = {}) {
    this.cadastro = cadastro;
    this.sortear = sortear;
    this.gerarId = gerarId;
  }

  // o servidor da pessoa, ou null
  de(perfil) {
    return this.cadastro.servidorDe(perfil);
  }

  _codigoLivre() {
    let codigo = this.sortear();
    while (this.cadastro.servidorDoCodigo(codigo)) codigo = this.sortear();
    return codigo;
  }

  _meu(perfil) {
    const servidor = this.de(perfil);
    if (!servidor) throw new Recusa('sem_servidor');
    return servidor;
  }

  _comoDono(perfil) {
    const servidor = this._meu(perfil);
    if (servidor.dono !== perfil) throw new Recusa('so_o_dono');
    return servidor;
  }

  _membro(servidor, alvo) {
    if (typeof alvo !== 'string' || this.de(alvo)?.id !== servidor.id) throw new Recusa('nao_e_membro');
  }

  criar(perfil, dados) {
    if (this.de(perfil)) throw new Recusa('ja_tem_servidor');
    const { nome, cor } = conferirDados(dados);
    const id = this.gerarId();
    this.cadastro.criarServidor({ id, nome, cor, dono: perfil, codigo: this._codigoLivre() });
    this.cadastro.porMembro(perfil, id);
    return this.de(perfil);
  }

  // saiuDe: o servidor que a pessoa largou para entrar neste (o app confirma antes)
  usarCodigo(perfil, texto) {
    const codigo = normalizarCodigoServidor(texto);
    const servidor = codigo && this.cadastro.servidorDoCodigo(codigo);
    if (!servidor) throw new Recusa('codigo_invalido');
    const atual = this.de(perfil);
    if (atual?.id === servidor.id) return { servidor, saiuDe: null };
    if (atual?.dono === perfil) throw new Recusa('dono_nao_sai');
    if (this.cadastro.membros(servidor.id).length >= LIMITE_MEMBROS) throw new Recusa('servidor_cheio');
    this.cadastro.porMembro(perfil, servidor.id);
    return { servidor, saiuDe: atual?.id ?? null };
  }

  mudar(perfil, dados) {
    const { id } = this._comoDono(perfil);
    this.cadastro.mudarServidor(id, conferirDados(dados));
    return this.de(perfil);
  }

  trocarCodigo(perfil) {
    const { id } = this._comoDono(perfil);
    this.cadastro.mudarServidor(id, { codigo: this._codigoLivre() });
    return this.de(perfil);
  }

  remover(perfil, alvo) {
    const servidor = this._comoDono(perfil);
    if (alvo === perfil) throw new Recusa('dono_nao_sai');
    this._membro(servidor, alvo);
    this.cadastro.tirarMembro(alvo);
    return servidor;
  }

  passarDono(perfil, alvo) {
    const servidor = this._comoDono(perfil);
    this._membro(servidor, alvo);
    this.cadastro.mudarServidor(servidor.id, { dono: alvo });
    return this.de(perfil);
  }

  // devolve o id do servidor que a pessoa largou
  sair(perfil) {
    const { id, dono } = this._meu(perfil);
    if (dono === perfil) throw new Recusa('dono_nao_sai');
    this.cadastro.tirarMembro(perfil);
    return id;
  }

  excluir(perfil) {
    const { id } = this._comoDono(perfil);
    const membros = this.cadastro.membros(id).map((m) => m.perfil);
    this.cadastro.apagarServidor(id);
    return { id, membros };
  }
}
