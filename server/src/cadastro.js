// O que fica guardado no banco (SQLite do Durable Object). So le e grava:
// quem pode fazer o que fica no servidores.js e no protocolo.js.

import { diaDe } from './rotina.js';

const UMA_HORA = 3600000;

export class Cadastro {
  // sql: ctx.storage.sql do Durable Object
  constructor(sql, relogio = Date.now) {
    this.sql = sql;
    this.relogio = relogio;
    // foto_versao so cresce: os amigos guardam a foto pela versao
    sql.exec(`CREATE TABLE IF NOT EXISTS perfis (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      foto TEXT,
      foto_versao INTEGER NOT NULL,
      cor TEXT,
      criado_em INTEGER NOT NULL,
      visto_em INTEGER NOT NULL
    )`);
    sql.exec(`CREATE TABLE IF NOT EXISTS servidores (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      cor TEXT NOT NULL,
      dono TEXT NOT NULL,
      codigo TEXT NOT NULL UNIQUE,
      criado_em INTEGER NOT NULL
    )`);
    // a pessoa e a chave da tabela: cada uma so cabe em um servidor
    sql.exec(`CREATE TABLE IF NOT EXISTS membros (
      perfil TEXT PRIMARY KEY,
      servidor TEXT NOT NULL,
      entrou_em INTEGER NOT NULL
    )`);
    // quem usou em cada dia, ate o resumo ser enviado (rotina.js)
    sql.exec(`CREATE TABLE IF NOT EXISTS uso (
      dia TEXT NOT NULL,
      perfil TEXT NOT NULL,
      novo INTEGER NOT NULL,
      PRIMARY KEY (dia, perfil)
    )`);
    sql.exec('CREATE INDEX IF NOT EXISTS membros_do_servidor ON membros (servidor)');
  }

  _linha(id) {
    return this.sql.exec('SELECT nome, foto, foto_versao, cor FROM perfis WHERE id = ?', id).toArray()[0] ?? null;
  }

  // { id, nome, foto, cor }: foto e a versao (0: sem foto), cor pode ser null; null se nao existe
  perfil(id) {
    const linha = this._linha(id);
    return linha && { id, nome: linha.nome, foto: linha.foto ? linha.foto_versao : 0, cor: linha.cor };
  }

  fotoDe(id) {
    return this._linha(id)?.foto ?? null;
  }

  salvarPerfil(id, { nome, foto, cor = null }) {
    const antes = this._linha(id);
    const agora = this.relogio();
    const nova = foto !== null && foto !== (antes?.foto ?? null);
    const versao = (antes?.foto_versao ?? 0) + (nova ? 1 : 0);
    this.sql.exec(
      `INSERT INTO perfis (id, nome, foto, foto_versao, cor, criado_em, visto_em) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, foto = excluded.foto,
         foto_versao = excluded.foto_versao, cor = excluded.cor, visto_em = excluded.visto_em`,
      id, nome, foto, versao, cor, agora, agora,
    );
    this._contar(id, antes ? 0 : 1);
    return this.perfil(id);
  }

  // no maximo uma gravacao por hora (o plano gratis limita as gravacoes)
  marcarUso(id) {
    const agora = this.relogio();
    this.sql.exec('UPDATE perfis SET visto_em = ? WHERE id = ? AND visto_em <= ?', agora, id, agora - UMA_HORA);
    if (this._linha(id)) this._contar(id, 0);
  }

  // ---------- uso do app ----------

  _contar(perfil, novo) {
    this.sql.exec('INSERT OR IGNORE INTO uso (dia, perfil, novo) VALUES (?, ?, ?)', diaDe(this.relogio()), perfil, novo);
  }

  diasAntesDe(dia) {
    return this.sql.exec('SELECT DISTINCT dia FROM uso WHERE dia < ? ORDER BY dia', dia).toArray().map((l) => l.dia);
  }

  usoDoDia(dia) {
    return this.sql
      .exec('SELECT u.perfil, p.nome, u.novo FROM uso u JOIN perfis p ON p.id = u.perfil WHERE u.dia = ? ORDER BY u.rowid', dia)
      .toArray();
  }

  esquecerDia(dia) {
    this.sql.exec('DELETE FROM uso WHERE dia = ?', dia);
  }

  totais() {
    const contar = (tabela) => this.sql.exec(`SELECT COUNT(*) AS n FROM ${tabela}`).toArray()[0].n;
    return { pessoas: contar('perfis'), servidores: contar('servidores'), bytes: this.sql.databaseSize };
  }

  // quem e membro de um servidor nunca e apagado
  apagarSemUso(antesDe) {
    this.sql.exec('DELETE FROM perfis WHERE visto_em < ? AND id NOT IN (SELECT perfil FROM membros)', antesDe);
  }
  // ---------- servidor fixo ----------

  _servidor(filtro, valor) {
    return this.sql.exec(`SELECT id, nome, cor, dono, codigo FROM servidores WHERE ${filtro}`, valor).toArray()[0] ?? null;
  }

  servidorDe(perfil) {
    return this._servidor('id = (SELECT servidor FROM membros WHERE perfil = ?)', perfil);
  }

  servidorDoCodigo(codigo) {
    return this._servidor('codigo = ?', codigo);
  }

  // na ordem em que entraram: [{ perfil, nome, foto, cor }], foto e a versao
  membros(servidor) {
    return this.sql
      .exec(
        `SELECT p.id AS perfil, p.nome, CASE WHEN p.foto IS NULL THEN 0 ELSE p.foto_versao END AS foto, p.cor
         FROM membros m JOIN perfis p ON p.id = m.perfil WHERE m.servidor = ? ORDER BY m.entrou_em, m.rowid`,
        servidor,
      )
      .toArray()
      .map((linha) => ({ ...linha }));
  }

  criarServidor({ id, nome, cor, dono, codigo }) {
    this.sql.exec(
      'INSERT INTO servidores (id, nome, cor, dono, codigo, criado_em) VALUES (?, ?, ?, ?, ?, ?)',
      id, nome, cor, dono, codigo, this.relogio(),
    );
  }

  // muda so o que vier: { nome, cor, dono, codigo }
  mudarServidor(id, { nome = null, cor = null, dono = null, codigo = null }) {
    this.sql.exec(
      `UPDATE servidores SET nome = COALESCE(?, nome), cor = COALESCE(?, cor),
         dono = COALESCE(?, dono), codigo = COALESCE(?, codigo) WHERE id = ?`,
      nome, cor, dono, codigo, id,
    );
  }

  apagarServidor(id) {
    this.sql.exec('DELETE FROM membros WHERE servidor = ?', id);
    this.sql.exec('DELETE FROM servidores WHERE id = ?', id);
  }

  // poe no servidor; se estava em outro, sai dele
  porMembro(perfil, servidor) {
    this.tirarMembro(perfil);
    this.sql.exec('INSERT INTO membros (perfil, servidor, entrou_em) VALUES (?, ?, ?)', perfil, servidor, this.relogio());
  }

  tirarMembro(perfil) {
    this.sql.exec('DELETE FROM membros WHERE perfil = ?', perfil);
  }
}
