// Own-server player market. Published rules handle tradability, fees and escrow;
// a CAS journal bridges marketplace state and the account save without fake success.
import { LocalBackend, Market } from '../dist/src/game/market.js';
import { keyOf } from '../dist/src/data/market.js';
import { loadProfiles, spendGold, spendStars } from '../dist/src/game/profile.js';

const ROOT = 'market:shared:v1';
const clone = value => structuredClone(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const reply = (value, status = 200) => new Response(JSON.stringify({ ok: true, value, serverTime: Date.now() }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const error = (reason, msg, status = 200) => reply({ ok: false, reason, msg }, status);
const trimEntry = entry => {
  const value = clone(entry);
  delete value.uid; delete value.isNew;
  return value;
};
const mutations = new Set(['post', 'buy', 'cancel', 'claim']);

export function createMarketService({ store, now = Date.now }) {
  // Every process can complete a durable prepared transaction after a crash.
  async function settle(state) {
    const pending = state.pending;
    if (!pending) return true;
    const saveKey = `save:${pending.account}`;
    let current = await store.get(saveKey);
    let applied = current?.marketOps?.includes(pending.id);
    if (!applied && equal(current, pending.before)) {
      applied = await store.compareAndSet(saveKey, pending.before, pending.after);
      if (!applied) { current = await store.get(saveKey); applied = current?.marketOps?.includes(pending.id); }
    }
    // A save conflict cancels before publishing the prepared listing/sale.
    const next = { ...state, pending: null };
    if (applied) {
      next.market = pending.market;
      if (pending.nonce) next.receipts = { ...next.receipts, [pending.nonce]: { value: pending.result, at: pending.at } };
    }
    return await store.compareAndSet(ROOT, state, next);
  }

  return async function market({ key, user, body = {} }) {
    const op = body.op, args = body.args || {};
    if (typeof key !== 'string' || !user) return error('auth', 'Sign in first.', 401);
    if (!['sync', 'list', 'mine', 'get', 'post', 'cancel', 'buy', 'history', 'stats', 'mailbox', 'claim', 'receipts', 'news', 'burned', 'pending'].includes(op)) return error('bad', 'Unknown market operation.', 400);
    const nonceRaw = body.nonce || args.nonce;
    if (nonceRaw != null && (typeof nonceRaw !== 'string' || !nonceRaw || nonceRaw.length > 160)) return error('bad', 'Invalid operation nonce.', 400);
    const nonce = mutations.has(op) && nonceRaw ? `${key}:${op}:${nonceRaw}` : null;
    for (let retry = 0; retry < 24; retry++) {
      const prior = await store.get(ROOT);
      const state = prior || { v: 1, market: null, receipts: {}, pending: null };
      if (state.pending) { await settle(state); continue; }
      if (nonce && state.receipts[nonce]) return reply(clone(state.receipts[nonce].value));
      const before = await store.get(`save:${key}`);
      const save = clone(before?.save || null), p = save?.profiles?.find(p => p.id === body.pid);
      if (!p) return error('profile', 'Save this adventurer before trading.', 409);
      const sid = `${String(user.id).toLowerCase()}:${p.id}`;
      const clock = now();
      let currentMarket = clone(state.market);
      const backend = new LocalBackend({ key: 'shared', now: () => clock, storage: { get: () => currentMarket, set: (_, value) => { currentMarket = clone(value); } } });
      const game = { save, params: {}, persist() {} };
      loadProfiles(game);
      const profile = game.save.profiles.find(item => item.id === body.pid);
      const facade = new Market(game, backend);
      facade.seller = () => ({ id: sid, name: profile.name || user.id });
      let result;
      try {
        if (op === 'post') {
          const o = args.o;
          if (!o || !Number.isSafeInteger(o.qty) || !Number.isSafeInteger(o.unit) || o.qty < 1 || o.qty > 100000) return error('bad', 'Invalid quantity or price.');
          const sellable = facade.sellables(profile).find(item => {
            if (item.key !== o.key || keyOf(o.entry || {}) !== item.key) return false;
            if (item.entry.hero) return item.heroId === o.entry.heroId;
            if (item.entry.base) return equal(trimEntry(item.entry), trimEntry(o.entry));
            return true;
          });
          if (!sellable) return error('ownership', 'These goods are not available in your saved inventory.');
          result = facade.postNow(profile, sellable, o, clock);
        } else if (op === 'buy') {
          if (!Number.isSafeInteger(args.qty) || args.qty < 1 || args.qty > 100000) return error('qty', 'Choose a valid quantity.');
          const listing = backend.get(args.id, clock);
          if (!listing) return error('gone', 'That listing has ended.');
          if (listing.seller.id === sid) return error('own', 'You cannot buy your own listing.');
          if (listing.entry.hero && args.qty !== 1) return error('qty', 'One general at a time.');
          if (facade.roomFor(profile, listing.entry, args.qty) < args.qty) return error('full', 'Your inventory has no room.');
          const price = listing.unit * args.qty;
          if (!Number.isSafeInteger(price) || facade.balance(profile, listing.cur) < price) return error('poor', 'Not enough tokens.');
          result = backend.buy(facade.seller(), args.id, args.qty, clock, { maxUnit: args.maxUnit });
          if (result.ok) (listing.cur === 'star' ? spendStars : spendGold)(profile, result.total);
        } else if (op === 'claim') {
          if (!Array.isArray(args.claims) || !args.claims.length || args.claims.length > 200) return error('bad', 'Select mailbox entries.');
          const box = backend.mailbox(sid, clock), ids = new Set(), selected = [];
          for (const claim of args.claims) {
            if (!claim || typeof claim.id !== 'string' || ids.has(claim.id)) return error('bad', 'Invalid claim.');
            ids.add(claim.id);
            const mail = box.find(item => item.id === claim.id);
            if (!mail) return error('gone', 'A mailbox entry has already been collected.');
            if (claim.qty != null && (!Number.isSafeInteger(claim.qty) || claim.qty < 1 || claim.qty > mail.qty)) return error('qty', 'Invalid claim quantity.');
            selected.push({ ...mail, ...(mail.kind === 'item' && claim.qty != null ? { qty: claim.qty } : {}) });
          }
          const proxy = Object.create(backend);
          proxy.mailbox = () => clone(selected);
          proxy.claim = (_, claims) => backend.claim(sid, claims, clock);
          const collector = new Market(game, proxy);
          const collected = collector.collect(profile, clock);
          result = { ok: true, ...collected, left: backend.mailbox(sid, clock).length };
        } else if (op === 'cancel') result = backend.cancel(sid, args.id, clock);
        else if (op === 'list') {
          const q = args.q && typeof args.q === 'object' ? clone(args.q) : {};
          q.per = Math.max(1, Math.min(100, Math.floor(+q.per || 8)));
          q.page = Math.max(0, Math.floor(+q.page || 0));
          if (q.sellerId === profile.id) q.sellerId = sid;
          if (q.hideSeller === profile.id) q.hideSeller = sid;
          q.text = String(q.text || '').slice(0, 160);
          result = backend.list(q, clock);
        } else if (op === 'mine') result = backend.mine(sid, clock);
        else if (op === 'get') result = backend.get(args.id, clock);
        else if (op === 'mailbox') result = backend.mailbox(sid, clock);
        else if (op === 'receipts') result = backend.receipts(sid, clock);
        else if (op === 'pending') result = backend.pending(sid, clock);
        else if (op === 'news') result = backend.news(Math.max(1, Math.min(100, Math.floor(+args.n || 12))), clock);
        else if (op === 'history') result = backend.history(args.key, Math.max(clock - 31 * 86400000, +args.from || clock - 86400000), Math.min(clock, +args.to || clock), clock);
        else if (op === 'stats') result = backend.stats(args.key, clock);
        else if (op === 'burned') result = backend.burned(clock);
        else result = backend.sync(clock);
      } catch (cause) { return error('bad', cause.message || 'Market operation failed.', 400); }
      if (result?.ok === false) return reply(result);
      const receipts = Object.fromEntries(Object.entries(state.receipts || {}).filter(([, v]) => v.at > clock - 7 * 86400000).slice(-499));
      if (!mutations.has(op)) {
        if (await store.compareAndSet(ROOT, prior, { ...state, market: currentMarket, receipts })) return reply(result);
        continue;
      }
      const id = crypto.randomUUID();
      const after = { ...before, save: game.save, updatedAt: clock, marketOps: [...(before.marketOps || []).slice(-255), id] };
      const pending = { id, account: key, before, after, market: currentMarket, result, nonce, at: clock };
      const prepared = { ...state, receipts, pending };
      if (!await store.compareAndSet(ROOT, prior, prepared)) continue;
      await settle(prepared);
      const committed = await store.get(`save:${key}`);
      if (!committed?.marketOps?.includes(id)) return error('conflict', 'Your save changed. Save and try again.', 409);
      // Resolve the prepared record if another worker raced the final CAS.
      const final = await store.get(ROOT);
      if (final?.pending?.id === id) await settle(final);
      return reply(result);
    }
    return error('busy', 'The market is busy. Try again.', 409);
  };
}
