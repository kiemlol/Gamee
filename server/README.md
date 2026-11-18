# Independent Samkok backend

This is a new backend for the mirrored public client, built from its shipped API contracts. It does not contain the original game's private server implementation, production database, accounts, session keys, or live player data. Accounts created here belong only to this installation.

## Run locally

Requires Node.js 24.22.1 or later, with built-in `node:sqlite` and WebCrypto.

```sh
npm start
# or
node server/index.mjs --host 0.0.0.0 --port 3000
```

Open `http://127.0.0.1:3000` and create a new Player ID and password in the game. `PORT`, `HOST`, and `SAMKOK_DB` environment variables override the defaults. The default SQLite file is `data/game.sqlite`, outside the publicly served `dist/` directory. Back up the database using SQLite's backup facilities, or stop the server before copying the file and its WAL sidecar.

No external authentication provider is required. Google OAuth and real payment verification are deliberately unconfigured; the client gets an explicit unavailable response. Passwords use salted PBKDF2-SHA256 with 100,000 iterations, supported by both Node and Cloudflare WebCrypto. Random session tokens are sent in an HttpOnly SameSite cookie and in the client's existing bearer-token contract. Logging out revokes the current session.

## Implemented contracts

- Player registration, login, logout, current-account information and persistent 30-day sessions.
- Per-account cloud saves with revision conflicts, atomic compare-and-set writes and repeated-save request IDs.
- Server execution of the public `ACTS` table: shrine, forge, shop, inventory, costumes, job changes, town bonds and related paid actions. The server returns a random tape for the client's replay. The same shipped balance overrides load before rules on the server and browser.
- Gacha summons, ticket exchanges and trait rerolls using the public game rules. Pull nonce results persist atomically with the save, so retries charge once. The clone uses the returned canonical profile for granted heroes and their traits.
- Saved adventure tickets and server stamina deductions.
- Shared player market with owned inventory escrow, token payments, sale fees, mailbox claims and recoverable compare-and-set transactions.
- Shared market listings, item escrow, buyer payments and seller receipts using the published market rules when `market-service.mjs` is present.
- Independent PvP service, matchmaking/input relay, history and replay records when `pvp.mjs` is present. Its score rules are this server's own rules; see that module/tests for exact behavior.
- World-boss events, reward mail and war-point territory when `world-events.mjs` is present.
- Player-code lookup, blocking, letters with up to five tradable inventory attachments, postage charges and persistent mailboxes. Saved escrow, nonce receipts, and per-day attachment limits prevent duplicate delivery and double debit.
- Recent chat, authenticated WebSocket chat broadcasts, ping/pong and PvP input RPC; Node broadcasts to all connected clients on this server process.
- Static game files with JavaScript, font, image, audio and manifest MIME types. No files outside `dist/` are served.

`core.mjs` is a portable Fetch handler. Its storage contract is async `get(key)`, `set(key,value)`, `delete(key)`, `list(prefix)` returning `{key,value}` entries, and atomic `compareAndSet(key,previous,next)`. `SQLiteStore` implements it locally; the Worker uses a D1 adapter against the same `game_kv(key TEXT PRIMARY KEY,value TEXT NOT NULL)` layout.

## Scope and remaining differences

The uploaded single-player simulation save is accepted for its authenticated owner after structural and revision validation. This backend does **not** reproduce the original production anti-cheat or re-simulate every battle from recorded inputs. PvP uses bounded snapshots and cross-client result reports. World events use tickets and bounded elapsed/damage timelines instead of full authoritative combat re-simulation. Competitive rewards therefore have this installation's trust model.

World-boss weekly leaderboard auto-mail awards are not implemented; weekly event records reset their ticket bank with each new event. Original administrative tooling, moderation workflows, production event history, Google sign-in, real-money purchases are absent. Unsupported endpoints return explicit errors, not fabricated success. Other players' original accounts/data cannot be imported from the public website.

## Verification

```sh
node --test server/*.test.mjs
```

Tests cover account/session isolation, persistent SQLite reopen, save conflicts and duplicate delivery, actual shared-rule gacha charging/idempotency, actual action tapes, HTTP asset MIME types and live WebSocket auth/chat/ping/PvP forwarding. Separate PvP and world-event tests exercise the portable services. `scripts/smoke-worker.mjs` checks the built Worker with a SQLite-backed D1 fixture; it is not proof of a live Cloudflare deployment.

## Hosted asset storage

The hosted Worker serves `/assets/` from R2 `BUCKET`, keeping the deployment bundle small. An administrative PUT route at `/_assets-upload/assets/...` requires the secret `ASSET_UPLOAD_KEY` through `X-Asset-Upload-Key`. The secret is stored only in the hosting environment; it is absent from client code and the source archive. Remove that environment key after asset import to disable upload. The portable Node server serves the same assets directly from disk.
