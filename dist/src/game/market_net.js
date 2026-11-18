// The central market on the server (step 5 of the anti-cheat plan, user 2026-11-05): same methods as LocalBackend in game/market.js, every call goes to POST /api/market. The server holds listings, mailboxes and history, moves the money in the wallet and checks the goods against the ledger.
import { api, online } from './online.js';
import { syncNow, whileHolding } from './cloud_save.js';
import { activeProfile } from './profile.js';

export class ServerBackend {
  constructor(game) { this.game = game; this.local = false; }
  async call(op, args = {}) {
    const p = activeProfile(this.game);
    const r = await api('/api/market', { body: { op, pid: p && p.id, args } });
    if (r.ok) return this.mineIds(r.data.value, p && p.id);
    return { ok: false, reason: r.offline ? 'offline' : (r.data && r.data.reason) || 'server', msg: r.error || 'ทำไม่สำเร็จ', rows: [], total: 0, page: 0, pages: 1, events: [] };
  }
  /** The server names a seller by account + character; the market pages compare with the character's id. */
  mineIds(v, pid) {
    if (v == null || !online.user || !pid) return v;
    const sid = JSON.stringify(`${String(online.user.id).toLowerCase()}:${pid}`);
    return JSON.parse(JSON.stringify(v).split(sid).join(JSON.stringify(pid)));
  }
  /** The server checks goods against the save it holds: send the latest first. */
  ready() { return syncNow(this.game); }
  sync() { return this.call('sync'); }
  list(q) { return this.call('list', { q }); }
  search(text, q) { return this.call('list', { q: Object.assign({}, q, { text }) }); }
  mine() { return this.call('mine').then(asList); }
  get(id) { return this.call('get', { id }); }
  post(seller, o) { return whileHolding(this.game, async () => { await syncNow(this.game); return this.call('post', { o }); }); }   // the save first: the server checks a general against ITS copy (gacha mark, army, trips)
  cancel(sellerId, id) { return this.call('cancel', { id }); }
  buy(buyer, id, qty, now, opts) { return whileHolding(this.game, () => this.call('buy', { id, qty, maxUnit: opts && opts.maxUnit })); }
  history(key, from, to) { return this.call('history', { key, from, to }).then(asList); }
  stats(key) { return this.call('stats', { key }); }
  mailbox() { return this.call('mailbox').then(asList); }
  claim(pid, claims) { return whileHolding(this.game, () => this.call('claim', { claims })); }
  receipts() { return this.call('receipts').then(asList); }
  news(n) { return this.call('news', { n }).then(asList); }
  burned() { return this.call('burned'); }
  pending() { return this.call('pending'); }
}
const asList = (v) => (Array.isArray(v) ? v : []);
