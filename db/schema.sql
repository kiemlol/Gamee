-- Local and hosted schema; hosted migrations live in drizzle/.
CREATE TABLE IF NOT EXISTS game_kv (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
