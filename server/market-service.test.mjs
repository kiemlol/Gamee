import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarketService } from './market-service.mjs';
import { defaultSave } from '../dist/src/core/engine.js';
import { createProfile, storeEntry } from '../dist/src/game/profile.js';
import { countOf } from '../dist/src/game/inventory.js';

function fixture() {
  const data = new Map(), copy = value => value == null ? null : structuredClone(value);
  const store = {
    async get(key) { return copy(data.get(key)); }, async set(key, value) { data.set(key, copy(value)); },
    async delete(key) { data.delete(key); }, async list(prefix) { return [...data].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ key, value: copy(value) })); },
    async compareAndSet(key, prior, next) { if (JSON.stringify(data.get(key) ?? null) !== JSON.stringify(prior)) return false; data.set(key, copy(next)); return true; },
  };
  const profiles = {};
  for (const key of ['alice', 'bob', 'carol']) {
    const game = { save: defaultSave(), persist() {} };
    const p = createProfile(game, key, 'bram'); p.gold = 10000; p.stars = 100; p.stats.runs = 1;
    if (key === 'alice') storeEntry(p, { id: 'herb', n: 20 });
    profiles[key] = p.id; data.set(`save:${key}`, { save: copy(game.save), rev: 1, wipe: 0, sids: [] });
  }
  let clock = Date.UTC(2026, 10, 18);
  const service = createMarketService({ store, now: () => clock });
  return {
    store, data, profiles, service, advance: ms => { clock += ms; },
    async call(op, args = {}, key = 'alice', extra = {}) {
      const r = await service({ key, user: { id: key }, body: { op, pid: profiles[key], args, ...extra } });
      return { status: r.status, ...await r.json() };
    },
    async profile(key) { return (await store.get(`save:${key}`)).save.profiles.find(p => p.id === profiles[key]); },
  };
}
const offer = { o: { key: 'herb', entry: { id: 'herb', n: 1 }, qty: 10, unit: 10, cur: 'gold', durH: 24 } };

test('shared market moves owned goods, tokens, fees and mailbox claims between accounts', async () => {
  const f = fixture();
  const posted = (await f.call('post', offer)).value;
  assert.equal(posted.ok, true);
  assert.equal(countOf(await f.profile('alice'), 'herb'), 10);
  assert.equal((await f.profile('alice')).gold, 9999);
  assert.equal((await f.call('list', {}, 'bob')).value.total, 1);
  const bought = (await f.call('buy', { id: posted.listing.id, qty: 4, maxUnit: 10 }, 'bob')).value;
  assert.equal(bought.ok, true); assert.equal(bought.total, 40);
  assert.equal((await f.profile('bob')).gold, 9960);
  const box = (await f.call('mailbox', {}, 'bob')).value;
  assert.equal(box[0].qty, 4);
  assert.equal((await f.call('claim', { claims: [{ id: box[0].id, qty: 4 }] }, 'bob')).value.ok, true);
  assert.equal(countOf(await f.profile('bob'), 'herb'), 4);
  const sellerBox = (await f.call('mailbox')).value;
  await f.call('claim', { claims: sellerBox.map(m => ({ id: m.id })) });
  assert.equal((await f.profile('alice')).gold, 10036); // 40 proceeds minus ceil(7%) = 37
  assert.equal((await f.call('burned')).value.fees.gold, 3);
});

test('forged goods, own purchases, foreign cancellation, poor buyers and invalid claims are refused', async () => {
  const f = fixture();
  assert.equal((await f.call('post', offer, 'bob')).value.reason, 'ownership');
  assert.equal((await f.call('post', { o: { ...offer.o, qty: 999 } })).value.ok, false);
  const { listing } = (await f.call('post', offer)).value;
  assert.equal((await f.call('buy', { id: listing.id, qty: 1 })).value.reason, 'own');
  assert.equal((await f.call('cancel', { id: listing.id }, 'bob')).value.reason, 'notyours');
  const record = await f.store.get('save:bob'); record.save.profiles[0].gold = 0; await f.store.set('save:bob', record);
  assert.equal((await f.call('buy', { id: listing.id, qty: 1 }, 'bob')).value.reason, 'poor');
  await f.call('cancel', { id: listing.id });
  const mail = (await f.call('mailbox')).value[0];
  assert.equal((await f.call('claim', { claims: [{ id: mail.id, qty: -1 }] })).value.reason, 'qty');
  assert.equal((await f.call('claim', { claims: [{ id: mail.id }, { id: mail.id }] })).value.reason, 'bad');
  assert.equal((await f.call('claim', { claims: [{ id: mail.id }] }, 'bob')).value.reason, 'gone');
  await f.call('claim', { claims: [{ id: mail.id }] });
  assert.equal(countOf(await f.profile('alice'), 'herb'), 20);
  assert.equal((await f.call('claim', { claims: [{ id: mail.id }] })).value.reason, 'gone');
});

test('nonces are idempotent and concurrent buyers cannot oversell escrow', async () => {
  const f = fixture();
  const first = await f.call('post', offer, 'alice', { nonce: 'post-1' });
  assert.deepEqual((await f.call('post', offer, 'alice', { nonce: 'post-1' })).value, first.value);
  assert.equal(countOf(await f.profile('alice'), 'herb'), 10);
  const id = first.value.listing.id;
  const buys = await Promise.all(['bob', 'carol'].map(key => f.call('buy', { id, qty: 10 }, key)));
  assert.equal(buys.filter(r => r.value.ok).length, 1);
  assert.equal((await f.call('list')).value.total, 0);
  assert.equal((await f.profile('bob')).gold + (await f.profile('carol')).gold, 19900);
});

test('prepared transaction recovers after interruption and an unrelated save conflict cancels safely', async () => {
  const f = fixture(), cas = f.store.compareAndSet;
  let interrupted = false;
  f.store.compareAndSet = async (key, prior, next) => {
    if (!interrupted && key === 'market:shared:v1' && prior?.pending && !next.pending) { interrupted = true; throw new Error('simulated interruption'); }
    return cas(key, prior, next);
  };
  await assert.rejects(f.call('post', offer), /simulated interruption/);
  f.store.compareAndSet = cas;
  assert.equal((await f.call('list')).value.total, 1);
  assert.equal(countOf(await f.profile('alice'), 'herb'), 10);
  let conflict = true;
  f.store.compareAndSet = async (key, prior, next) => {
    if (conflict && key === 'save:alice') { conflict = false; const newer = structuredClone(prior); newer.rev++; await f.store.set(key, newer); return false; }
    return cas(key, prior, next);
  };
  assert.equal((await f.call('post', { o: { ...offer.o, qty: 1 } })).status, 409);
  assert.equal((await f.call('list')).value.total, 1);
  assert.equal(countOf(await f.profile('alice'), 'herb'), 10);
});
