// Logica das salas, sem nada de rede.

export const LIMITE = 5;
export const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const FORMATO = new RegExp(`^[${ALFABETO}]{3}-[${ALFABETO}]{3}$`);

export class CodigoInvalido extends Error {}
export class SalaCheia extends Error {}

export function gerarCodigo() {
  const bytes = crypto.getRandomValues(new Uint32Array(6));
  const letras = [...bytes].map((b) => ALFABETO[b % ALFABETO.length]).join('');
  return `${letras.slice(0, 3)}-${letras.slice(3)}`;
}

export function normalizarCodigo(texto) {
  const limpo = String(texto).toUpperCase().replaceAll(' ', '').replaceAll('-', '');
  return limpo.length === 6 ? `${limpo.slice(0, 3)}-${limpo.slice(3)}` : limpo;
}

export class Salas {
  constructor(sortear = gerarCodigo) {
    this.sortear = sortear;
    this.salas = new Map(); // codigo -> Map(id -> apelido), na ordem de chegada
  }

  // remonta as salas a partir das etiquetas das conexoes abertas
  static de(lista) {
    const salas = new Salas();
    for (const { id, codigo, apelido } of lista) {
      if (!salas.salas.has(codigo)) salas.salas.set(codigo, new Map());
      salas.salas.get(codigo).set(id, apelido);
    }
    return salas;
  }

  criar() {
    let codigo = this.sortear();
    while (this.salas.has(codigo)) codigo = this.sortear();
    this.salas.set(codigo, new Map());
    return codigo;
  }

  entrar(codigo, id, apelido) {
    const sala = this.salas.get(normalizarCodigo(codigo));
    if (!sala) throw new CodigoInvalido(codigo);
    if (sala.size >= LIMITE) throw new SalaCheia(codigo);
    const anteriores = this.participantes(codigo);
    sala.set(id, apelido);
    return anteriores;
  }

  sair(codigo, id) {
    const sala = this.salas.get(codigo);
    if (!sala) return;
    sala.delete(id);
    if (sala.size === 0) this.salas.delete(codigo);
  }

  // Devolve a sala com o mesmo codigo para quem esta voltando depois de o
  // servidor reiniciar (as salas sumiram junto com as conexoes). false se o
  // codigo nem tem o formato de um codigo.
  recriar(codigo) {
    if (typeof codigo !== 'string') return false;
    const normal = normalizarCodigo(codigo);
    if (!FORMATO.test(normal)) return false;
    if (!this.salas.has(normal)) this.salas.set(normal, new Map());
    return true;
  }

  // tira a pessoa mas mantem a sala, mesmo vazia: ela esta voltando com outra conexao
  liberar(codigo, id) {
    this.salas.get(codigo)?.delete(id);
  }

  participantes(codigo) {
    const sala = this.salas.get(normalizarCodigo(codigo)) ?? new Map();
    return [...sala].map(([id, apelido]) => ({ id, apelido }));
  }

  existe(codigo) {
    return this.salas.has(normalizarCodigo(codigo));
  }
}
