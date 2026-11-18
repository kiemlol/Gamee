# Hosted backend

`npm run build` bundles the shared backend and the shipped game rule modules to
`dist/server/index.js`, and copies the browser client to `dist/client`.
The deployment needs two bindings:

- `DB`: Cloudflare D1 containing the `game_kv` table from `drizzle/0000_game_kv.sql`.
- `ASSETS`: the files under `dist/client`.

Sites owns the production database identity. The emitted Wrangler metadata does
not invent a production database ID. Apply migrations before starting the Worker;
the request handler never creates or alters database tables.

The same API core serves the portable Node/SQLite and hosted Worker/D1 versions.
The Worker statically bundles the public paid-action and economy rules, and
applies the same balance overrides as the client before those modules initialize.

Run `node scripts/smoke-worker.mjs` after building to exercise the actual bundle
against a SQLite-backed implementation of D1's prepared-statement interface.
This checks the binding adapter and bundled code; it is not a claim that the
Cloudflare deployment or a live browser session was tested.

Accounts, saves, matches, mail and event state persist in D1. Live WebSocket
notifications and chat broadcasts use connections in the current Worker
isolate. A Durable Object would be needed for immediate broadcasts across
different isolates or regions. The HTTP API remains available independently.

This is an independent server implementation reconstructed from the public
client contracts. It does not contain the original private backend or its
anti-cheat service, production player data, OAuth configuration, or payment
integration.
