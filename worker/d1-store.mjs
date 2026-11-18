/** JSON key/value repository shared by the portable API and Cloudflare D1. */
export function createD1Store(database) {
  if (!database || typeof database.prepare !== 'function') throw new Error('Missing DB binding');
  return {
    async get(key) {
      const row = await database.prepare('SELECT value FROM game_kv WHERE key = ?').bind(key).first();
      return row ? JSON.parse(row.value) : null;
    },
    async set(key, value) {
      await database.prepare('INSERT INTO game_kv(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
        .bind(key, JSON.stringify(value)).run();
    },
    async delete(key) {
      await database.prepare('DELETE FROM game_kv WHERE key = ?').bind(key).run();
    },
    async list(prefix) {
      const result = await database.prepare('SELECT key,value FROM game_kv WHERE key >= ? AND key < ? ORDER BY key')
        .bind(prefix, prefix + '\uffff').all();
      return result.results.map(row => ({key: row.key, value: JSON.parse(row.value)}));
    },
    async compareAndSet(key, previous, next) {
      const statement = previous === null
        ? database.prepare('INSERT INTO game_kv(key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING').bind(key, JSON.stringify(next))
        : database.prepare('UPDATE game_kv SET value = ? WHERE key = ? AND value = ?').bind(JSON.stringify(next), key, JSON.stringify(previous));
      const result = await statement.run();
      return result.meta.changes === 1;
    }
  };
}
