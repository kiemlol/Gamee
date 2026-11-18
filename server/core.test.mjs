import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createGameServer } from './index.mjs';
import { SQLiteStore } from './sqlite-store.mjs';
import { createApiHandler } from './core.mjs';
import { defaultSave } from '../dist/src/core/engine.js';
import { createProfile } from '../dist/src/game/profile.js';

const call = async (api, path, body, token, extraHeaders = {}) => {
  const response = await api(new Request(`http://localhost${path}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extraHeaders }, ...(body ? { body: JSON.stringify(body) } : {}) }));
  return { status: response.status, data: await response.json(), headers: response.headers };
};
const register = async (api, id) => { const r = await call(api, '/api/register', { id, password: 'owned-test-password' }); assert.equal(r.status, 200); return r.data; };
const makeSave = (name) => { const game = { save: defaultSave(), persist() {}, params: {} }; const p = createProfile(game, name, 'guanyu', { starter: true, own: ['liubei'] }); p.stars = 2000; return game.save; };

test('accounts, session revocation, private saves, optimistic revisions and SQLite restart', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'samkok-backend-'));
  const filename = join(directory, 'game.sqlite'); let store = new SQLiteStore(filename);
  try {
    let api = createApiHandler({ store });
    const alice = await register(api, 'Alice_Test'), bob = await register(api, 'Bob_Test');
    assert.equal((await call(api, '/api/register', { id: 'ALICE_TEST', password: 'something-else' })).status, 409);
    assert.equal((await call(api, '/api/login', { id: 'Alice_Test', password: 'incorrect-password' })).status, 401);
    const aliceSave = makeSave('Alice hero');
    assert.equal((await call(api, '/api/save', { rev: 0, wipe: 0, save: aliceSave, sid: 'first-save' }, alice.token)).data.rev, 1);
    assert.equal((await call(api, '/api/save', { rev: 0, wipe: 0, save: aliceSave, sid: 'first-save' }, alice.token)).data.duplicate, true);
    assert.equal((await call(api, '/api/save', { rev: 0, wipe: 0, save: aliceSave, sid: 'different-stale-save' }, alice.token)).status, 409);
    assert.equal((await call(api, '/api/save', undefined, bob.token)).data.save, null);
    assert.equal((await call(api, '/api/save')).status, 401);
    const me = await call(api, '/api/me', undefined, alice.token); assert.equal(me.data.user.id, 'Alice_Test');
    assert.ok(!('hash' in me.data.user)); assert.ok(!('salt' in me.data.user));
    store.close(); store = new SQLiteStore(filename); api = createApiHandler({ store });
    const restored = await call(api, '/api/save', undefined, alice.token);
    assert.equal(restored.data.rev, 1); assert.equal(restored.data.save.profiles[0].name, 'Alice hero');
    assert.equal((await call(api, '/api/logout', {}, alice.token)).status, 200);
    assert.equal((await call(api, '/api/me', undefined, alice.token)).status, 401);
    const logged = await call(api, '/api/login', { id: 'alice_test', password: 'owned-test-password' });
    assert.equal(logged.status, 200); assert.match(logged.headers.get('set-cookie'), /HttpOnly/);
    const cookie = logged.headers.get('set-cookie').split(';')[0];
    assert.equal((await call(api, '/api/me', undefined, undefined, { Cookie: cookie })).status, 200);
  } finally { store.close(); await rm(directory, { recursive: true, force: true }); }
});

test('shared action rules and server gacha charge once per nonce', async () => {
  const app = await createGameServer({ database: ':memory:' });
  try {
    const user = await register(app.api, 'Economy_Test'), save = makeSave('Economy hero'), pid = save.activeProfile;
    await call(app.api, '/api/save', { rev: 0, wipe: 0, save, sid: 'economy-save' }, user.token);
    const act = await call(app.api, '/api/act', { rev: 1, pid, act: 'shrine.refund', args: {} }, user.token);
    assert.equal(act.status, 200); assert.equal(typeof act.data.tape.seed, 'number'); assert.ok(Array.isArray(act.data.tape.r));
    assert.equal((await call(app.api, '/api/act', { rev: 1, pid, act: '__proto__', args: {} }, user.token)).status, 400);
    const payload = { pid, n: 1, nonce: 'one-and-only-summon' };
    const first = await call(app.api, '/api/gacha/pull', payload, user.token);
    assert.equal(first.status, 200); assert.equal(first.data.ok, true); assert.equal(first.data.res.length, 1);
    assert.equal(first.data.stars, 2000 - first.data.cost); assert.ok(first.data.profile);
    const second = await call(app.api, '/api/gacha/pull', payload, user.token);
    assert.deepEqual(second.data.res, first.data.res); assert.equal(second.data.stars, first.data.stars);
    const stored = await call(app.api, '/api/save', undefined, user.token);
    assert.equal(stored.data.save.profiles[0].stars, first.data.stars);
    assert.equal((await call(app.api, '/api/gacha/pull', { pid, n: 999, nonce: 'bad-pull' }, user.token)).status, 400);
    assert.equal((await call(app.api, '/api/save', { rev: 1, wipe: 0, save: stored.data.save, sid: 'cross-origin-save' }, user.token, { Origin: 'https://other.example' })).status, 403);
  } finally { app.store.close(); }
});

test('HTTP static MIME and websocket auth/chat/ping/PvP RPC use independent server', async () => {
  const app = await createGameServer({ database: ':memory:' });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const port = app.server.address().port, base = `http://127.0.0.1:${port}`;
  let socket;
  try {
    const user = await register(app.api, 'Socket_Test');
    const page = await fetch(base); assert.equal(page.status, 200); assert.match(page.headers.get('content-type'), /text\/html/);
    const script = await fetch(`${base}/src/main.js`); assert.equal(script.status, 200); assert.match(script.headers.get('content-type'), /javascript/);
    socket = new WebSocket(`ws://127.0.0.1:${port}/ws`); await once(socket, 'open');
    const next = () => new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('WebSocket response timed out')), 5000); socket.addEventListener('message', (event) => { clearTimeout(timer); resolve(JSON.parse(event.data)); }, { once: true }); });
    let result = next(); socket.send(JSON.stringify({ t: 'auth', token: user.token })); assert.equal((await result).t, 'ok');
    result = next(); socket.send(JSON.stringify({ t: 'ping' })); assert.equal((await result).t, 'pong');
    result = next(); socket.send(JSON.stringify({ t: 'chat', text: 'Independent server test message' })); const chat = await result;
    assert.equal(chat.t, 'chat'); assert.equal(chat.m.k, 'say'); assert.equal(chat.m.text, 'Independent server test message');
    result = next(); socket.send(JSON.stringify({ t: 'rpc', n: 7, path: 'pvp/input', body: {} })); const rpc = await result;
    assert.equal(rpc.t, 'rpc'); assert.equal(rpc.n, 7); assert.notEqual(rpc.error, 'Use HTTP transport'); assert.equal(typeof rpc.data.ok, 'boolean');
  } finally { socket?.close(); await new Promise((resolve) => app.server.close(resolve)); }
});
