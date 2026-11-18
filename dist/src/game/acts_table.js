// SERVER ACTS (anti-cheat, user 2026-11-05 "ทำป้องกันโกงให้หมด"): everything a player pays for or rolls dice on. The SAME function runs twice: first on the server, on the save it holds (server/acts_worker.mjs, with server dice), then here on the client with those dice (game/acts.js). The server's books follow its own run; what an uploaded save changes in these fields without an act is put back (server/online.mjs authTake).
// Only acts that CONSERVE go here: something paid or held goes out, a priced thing comes in. A free claim guarded by a counter in the save (quests, daily rewards, tips) must not: an act would go past the daily caps.
import { buyLevel, unlockPage, spentOnLevels, shrineOf } from './shrine.js';
import { GRACE } from '../data/config.js';
import { upgradeItem, rerollOptions, exchange, giftItem, fuseItems } from './forge.js';
import { buyOffer, sellEntry, sellables, shopOffers, useItem, buyBpPremium, removeId, addItem, countOf } from './inventory.js';
import { buyCostume } from './costumes.js';
import { buyPremium, takeRefill } from './premium_act.js';
import { takeBuff } from './premium.js';
import { changeJob } from './job_change.js';
import { giveItem, giveAll, talkTown, levelUp } from './town_bonds.js';
import { hbBuyPart } from './hunt_book.js';
import { HUNTS, loadBag, saveBag, canCraft, craft } from './qilin_hunt.js';
import { CRAFT_EXTRA, CRAFT_GEAR } from '../data/craft_extra.js';

/** The shop page's offer, found again from what identifies it: its price is never taken from the caller. */
function offerOf(p, a, now) { return shopOffers(p, now).find((o) => o.kind === a.kind && o.id === a.id && (a.kind !== 'daily' || o.idx === a.idx)) || null; }
function craftAct(game, p, a) {
  if (String(a.id).startsWith('x:')) {
    const r = CRAFT_EXTRA[String(a.id).slice(2)]; if (!r) return { ok: false, reason: 'bad' };
    if (r.need.some(([m, n]) => countOf(p, m) < n)) return { ok: false, reason: 'mats' };
    for (const [m, n] of r.need) removeId(game, p, m, n);
    const G = CRAFT_GEAR[r.item];
    if (G) { const b = loadBag(G.bag, p); b.gear[r.item] = (b.gear[r.item] || 0) + (r.n || 1); saveBag(b, G.bag, p, game); }
    else addItem(game, p, { id: r.item, n: r.n || 1 });
    return { ok: true };
  }
  if (!HUNTS[a.set] || !HUNTS[a.set].GEAR[a.id]) return { ok: false, reason: 'bad' };
  const bag = loadBag(a.set, p);
  return canCraft(bag, a.id, a.set).ok && craft(bag, a.id, a.set, p, game) ? { ok: true } : { ok: false, reason: 'mats' };
}
const n0 = (v, d = 1) => Math.max(1, Math.floor(+v || d));

export const ACTS = {
  'shrine.buy': (g, p, a) => buyLevel(shrineOf(g.save), a.id),
  'shrine.unlock': (g, p, a) => unlockPage(shrineOf(g.save), a.page),
  'shrine.refund': (g) => { const S = shrineOf(g.save), total = spentOnLevels(S); if (!total) return { ok: false, reason: 'none' }; for (const id in GRACE) S.grace[id] = 0; S.graceOld = {}; S.feathers = (S.feathers || 0) + total; return { ok: true, total }; },
  'forge.up': (g, p, a, rand) => upgradeItem(g, p, a.uid, { scroll: !!a.scroll, pay: a.pay, rand }),
  'forge.opts': (g, p, a, rand) => rerollOptions(g, p, a.uid, { lock: a.lock, lockPay: a.lockPay, rand }),
  'forge.ex': (g, p, a, rand) => exchange(g, p, a.id, a.out, n0(a.n), rand),
  'forge.gift': (g, p, a) => giftItem(g, p, a.uid, n0(a.n)),
  'forge.fuse': (g, p, a, rand) => fuseItems(g, p, Array.isArray(a.uids) ? a.uids.slice(0, 3) : [], { rand }),   // 3 free hunt copies -> 1 new free copy (server dice)
  'forge.craft': (g, p, a) => craftAct(g, p, a),
  'shop.buy': (g, p, a, rand, now) => { const o = offerOf(p, a, now); return o ? Object.assign(buyOffer(g, p, o, n0(a.n)), { offer: o }) : { ok: false, reason: 'bad' }; },
  'shop.sell': (g, p, a) => { const s = sellables(p).find((x) => x.tab === a.tab && x.index === a.index); return s ? sellEntry(g, p, s, n0(a.n)) : { ok: false, reason: 'bad' }; },
  'costume.buy': (g, p, a) => buyCostume(g, p, a.key),
  'premium.buy': (g, p, a, rand, now) => buyPremium(p, now),
  'premium.refill': (g, p, a, rand, now) => takeRefill(p, now),
  'premium.buff': (g, p, a, rand, now) => takeBuff(p, now),
  'bp.buy': (g, p) => buyBpPremium(g, p),
  'job.change': (g, p, a) => changeJob(g, p, a.job, a.gender),
  'item.use': (g, p, a, rand) => useItem(g, p, Math.floor(+a.index), a.hero, rand, a.tab === 'material' ? 'material' : 'consumable'),
  'town.give': (g, p, a) => giveItem(g, p, a.npc, a.item, a.n == null ? Infinity : n0(a.n)),
  'town.giveAll': (g, p, a) => giveAll(g, p, a.npc),
  'town.talk': (g, p, a, rand, now) => talkTown(g, p, a.npc, now, rand),
  'town.level': (g, p, a) => levelUp(g, p, a.npc),
  'book.part': (g, p, a) => hbBuyPart(p, a.boss, Math.floor(+a.i)),
};
