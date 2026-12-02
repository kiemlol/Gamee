# Samkok Monster — independent reconstruction

This project mirrors the publicly delivered game client and its assets from
https://game.samkokmonster.io and supplies a separately implemented backend.
The original private server code and production player data were not obtained.

## Run on your computer

Requires Node.js 24.22.1 or newer.

```sh
npm start
```

Open http://localhost:3000 and create a new account on this independent server.
Game assets are included locally; the original game host is not required at runtime.
The Node backend uses a local SQLite database. See `server/README.md` for its
implemented API contracts, persistence, configuration, and limitations.

No npm dependencies are needed to run the Node server. Run `npm ci` before tests or building the hosted Worker. Hosted builds store large game assets in the private R2 binding `BUCKET`; the portable Node server continues to use the included local assets.

## Source layout

- `dist/index.html`, `dist/src/`, `dist/assets/`: captured browser client and assets.
- `server/`: independent portable API and Node server.
- `worker/`, `drizzle/`: hosted Worker adapter and D1 schema.
- `scripts/build-worker.mjs`: builds the hosted Worker and static client output.
- `scripts/smoke-game.mjs`: imports all game scenes and simulates a seeded battle.

```sh
npm test
node scripts/smoke-game.mjs
npm run build
```

## Provenance

Client snapshot: `v/1e1bb17917d1`, checked 2026-12-02 (previous `v/eb72336e322b`).
See [upstream analysis](docs/UPSTREAM_UPDATE_2026-12-02.md) for changes and compatibility details.
REA 6.9.0 inspected the shipped JavaScript statically. Full Evidence, source
inventory, and asset SHA-256 records are retained in `/workspace/samkok-research`
in the build workspace. REA parent Evidence:
`ev_4e1eee6d92be2c0d9cd4a00b3ecbe9e89e7776c5edf705a9af06b5f998f39948`.
Static inspection does not establish runtime equivalence with the original server.

Original game code, artwork, names and assets remain attributable to their
original authors. The independent-server notice distinguishes this recreation.

Browser QA could not run in the build environment because the managed preview relay failed to open. Server tests, the bundled Worker API fixture and a seeded gameplay simulation are verified; visual runtime equivalence is unverified.
