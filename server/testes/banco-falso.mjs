// Imita o ctx.storage.sql do Durable Object com o SQLite do proprio Node.
import { DatabaseSync } from 'node:sqlite';

export function bancoFalso() {
  const db = new DatabaseSync(':memory:');
  return {
    databaseSize: 4096,
    exec(comando, ...valores) {
      const linhas = db.prepare(comando).all(...valores);
      return { toArray: () => linhas.map((l) => ({ ...l })) };
    },
  };
}
