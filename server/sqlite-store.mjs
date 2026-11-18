import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export class SQLiteStore {
  constructor(filename) {
    if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(filename);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS game_kv(key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  }
  async get(key) { const row = this.db.prepare('SELECT value FROM game_kv WHERE key=?').get(key); return row ? JSON.parse(row.value) : null; }
  async set(key, value) { this.db.prepare('INSERT INTO game_kv(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value)); }
  async delete(key) { this.db.prepare('DELETE FROM game_kv WHERE key=?').run(key); }
  async list(prefix) { return this.db.prepare('SELECT key,value FROM game_kv WHERE substr(key,1,?)=? ORDER BY key').all(prefix.length, prefix).map((r) => ({ key: r.key, value: JSON.parse(r.value) })); }
  async compareAndSet(key, previous, next) {
    const result = previous === null
      ? this.db.prepare('INSERT OR IGNORE INTO game_kv(key,value) VALUES(?,?)').run(key, JSON.stringify(next))
      : this.db.prepare('UPDATE game_kv SET value=? WHERE key=? AND value=?').run(JSON.stringify(next), key, JSON.stringify(previous));
    return result.changes === 1;
  }
  close() { this.db.close(); }
}
