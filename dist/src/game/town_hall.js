// TOWN BONDS screen logic (camp UI v2.1, user 2026-10-19; scenes/town_bonds.js). Pure + Node-safe. Reads the existing
// systems, never replaces them: Explore Bonds (game/explore_bonds.js: hearts, perks of the townsfolk living in the
// camp - perks stay active while they are away, perksOf only reads `recruited`), NPC2 fetch trips (game/npc_fetch.js),
// Town Friendship (game/town_bonds.js: Neko, Margaret) and Bruno's Bond (game/forge.js).
//   residents(p, now)               -> [{id, kind: 'service'|'townsfolk', name, title, color, sprite, lv, lvMax, frac,
//                                      tier, hearts, perk, perkNext, status: 'camp'|'home'|'away'|'back', remainMs, place,
//                                      seeking [itemId], loot [[item, n]], likes, loved}]
//   townSummary(p, now)             -> {residents, perks, away, back, nextBackMs, score, level, next, frac, claimable}
//   TOWN_LEVELS / townLevel(score)  -> milestone table (score = townsfolk hearts + Neko / Margaret levels x2 + Bruno level)
//   claimTownLevel(game, p)         -> pays the lowest unclaimed reached milestone (Mailbox when the bag is full)
//   callBackCost(remainMs)          -> Gold Tokens to call an away townsfolk home now (CALL_RATE per started hour)
//   callBack(game, p, id, now)      -> {ok, msg, cost}      (spends gold, the trip ends now: 'back' with its haul)
//   sendNow(game, p, id, now)       -> {ok, msg}            (a townsfolk at home leaves on its next trip right away)
//   townRequests(p, now)            -> today's request board [{i, npc, item, n, gold, bond, done, have}] (3 a day)
//   deliverRequest(game, p, i, now) -> {ok, msg, gold}      (+gold, +bond, quest 'gift')
import { NPC_ROSTER, PERKS } from '../data/explore_npcs.js';
import { TOWN_NPCS, TOWN_ORDER, townMax } from '../data/town_npcs.js';
import { MATERIALS } from '../data/items.js';
import { campNpcs, bondOf, hearts, tierOf, addBond, gainOf, seedBondsDemo } from './explore_bonds.js';
import { syncFetch, fetchState, fetchOf, gatherPlace, likedOf, HOUR } from './npc_fetch.js';
import { bondOfTown, townInfo } from './town_bonds.js';
import { bondInfo, BOND_PERKS, BOND_MAX } from './forge.js';
import { countOf, removeId, grantLoot } from './inventory.js';
import { addGold, addStars, spendGold } from './profile.js';
import { addMail, MAIL_FROM_CAMP } from './mail.js';
import { questEvent } from './quest_events.js';
import { expStoryOf } from './exp_story.js';   // townDemo: the MTW story townsfolk (profile.expStory.camp)
import { TOWNSFOLK_QUESTS } from '../data/exp_story.js';

export const CALL_RATE = 40;           // Gold Tokens per started hour still away
export const REQ_PER_DAY = 3;
export const TOWN_LEVELS = [
  { score: 0, reward: null },
  { score: 4, reward: { gold: 300 } },
  { score: 10, reward: { gold: 500, items: [{ id: 'wooden_box', n: 2 }] } },
  { score: 18, reward: { stars: 1, items: [{ id: 'material_crate', n: 1 }, { id: 'key_bronze', n: 1 }] } },
  { score: 28, reward: { gold: 1200, items: [{ id: 'golden_box', n: 1 }] } },
  { score: 40, reward: { stars: 2, items: [{ id: 'gem_pouch', n: 2 }] } },
  { score: 55, reward: { stars: 3, items: [] } },   // (Legendary Equipment Box removed 2026-11-06)
  { score: 75, reward: { stars: 5, gold: 3000 } },
];
// Speech (Thai in src/i18n/th_camp_ui.js; tools/speechcheck.mjs --static reads *LINES* constants)
export const TOWN_CALL_LINES = [
  'You called? I ran all the way back!',
  'Home early! I grabbed what I could carry.',
  'I heard the camp bell. Here I am!',
];
export const TOWN_REQUEST_LINES = [
  'You found them! Thank you so much!',
  'Exactly what I needed. You are the best!',
  'Wonderful! Here, take this for your trouble.',
];

const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function hallOf(p) {
  const h = p.townHall && typeof p.townHall === 'object' ? p.townHall : (p.townHall = {});
  h.claimed = Math.max(0, Math.floor(+h.claimed || 0));   // milestones paid (1 = level 1's reward)
  if (!h.req || typeof h.req !== 'object') h.req = { day: '', list: [] };
  return h;
}
const SMITH = { id: 'bruno', name: 'Bruno', title: 'Blacksmith', sprite: 'props/npc_smith', color: '#ff9a5a' };

export function residents(p, now = Date.now()) {
  if (!p) return [];
  try { syncFetch(p, now); } catch (e) { /* */ }
  const out = [];
  for (const id of TOWN_ORDER) {
    const N = TOWN_NPCS[id], ti = townInfo(p, id, now), max = townMax(id);
    out.push({ id, kind: 'service', name: N.name, title: N.title, color: N.color, sprite: N.sprite, lv: ti.lv, lvMax: max, frac: ti.maxed ? 1 : ti.pct / 100,
      tier: ti.maxed ? 'Best Friends' : `Friendship ${Math.round(ti.pct)}%`, hearts: null, perk: ti.perk, perkNext: ti.nextPerk, status: 'camp', remainMs: 0,
      place: 'the camp', seeking: [], loot: [], likes: [], talkToday: ti.talkToday, ready: ti.ready });
  }
  const bi = bondInfo(p);
  out.push({ id: 'bruno', kind: 'service', name: SMITH.name, title: SMITH.title, color: SMITH.color, sprite: SMITH.sprite, lv: bi.lv, lvMax: BOND_MAX, frac: bi.max ? 1 : bi.frac,
    tier: bi.max ? 'Max Bond' : `Bond ${bi.pts}/${bi.next}`, hearts: null,
    perk: bi.lv ? BOND_PERKS.filter((x) => x.lv <= bi.lv).map((x) => x.text).join('  ·  ') : 'No forge perk yet', perkNext: bi.max ? null : BOND_PERKS[bi.lv].text,
    status: 'camp', remainMs: 0, place: 'the forge', seeking: [], loot: [], likes: [] });
  for (const id of campNpcs(p)) {
    const N = NPC_ROSTER[id], b = bondOf(p, id), f = fetchOf(p, id, now), tr = tierOf(b.pts), pk = PERKS[N.perk];
    out.push({ id, kind: 'townsfolk', name: N.name, title: N.title, color: N.color, sprite: null, lv: hearts(b.pts), lvMax: 5, frac: Math.min(1, b.pts / 100),
      tier: tr.name, hearts: hearts(b.pts), perk: pk ? pk.name : 'No perk', perkNext: null,
      status: f.st, remainMs: f.remainMs, place: gatherPlace(id), seeking: likedOf(id), loot: f.loot || [], likes: N.likes || [], loved: N.loved || null });
  }
  return out;
}
export function townScore(p) {
  let s = 0;
  for (const id of campNpcs(p)) s += hearts(bondOf(p, id).pts);
  for (const id of TOWN_ORDER) s += 2 * (bondOfTown(p, id).lv || 0);
  s += bondInfo(p).lv;
  return s;
}
export function townLevel(score) { let lv = 0; TOWN_LEVELS.forEach((L, i) => { if (score >= L.score) lv = i; }); return lv; }
export function townSummary(p, now = Date.now()) {
  const R = residents(p, now), folk = R.filter((r) => r.kind === 'townsfolk');
  const away = folk.filter((r) => r.status === 'away'), back = folk.filter((r) => r.status === 'back');
  const score = townScore(p), level = townLevel(score), nx = TOWN_LEVELS[level + 1] || null, cur = TOWN_LEVELS[level];
  const h = hallOf(p);
  return {
    residents: R.length, townsfolk: folk.length, perks: folk.filter((r) => PERKS[NPC_ROSTER[r.id].perk]).length + R.filter((r) => r.kind === 'service' && r.lv > 0).length,
    away: away.length, back: back.length, nextBackMs: away.length ? Math.min(...away.map((r) => r.remainMs)) : 0,
    score, level, next: nx ? nx.score : null, frac: nx ? (score - cur.score) / (nx.score - cur.score) : 1, claimable: Math.max(0, level - h.claimed),
    nextReward: TOWN_LEVELS[h.claimed + 1] ? TOWN_LEVELS[h.claimed + 1].reward : null,
  };
}
function pay(game, p, r, title, now, mailId = 'town-' + now.toString(36)) {
  if (r.gold) addGold(p, r.gold);
  if (r.stars) addStars(p, r.stars);
  const g = r.items ? grantLoot(game, p, r.items) : { got: [], lost: [] };
  if (g.lost.length) addMail(p, { id: mailId, from: MAIL_FROM_CAMP, title, body: 'Your bag was full, so we kept these items safe for you. Claim them when you have room.', items: g.lost.map((e) => ({ id: e.id || e.base, n: e.n || 1 })), at: now });
  return g;
}
export function claimTownLevel(game, p, now = Date.now()) {
  const h = hallOf(p), lv = townLevel(townScore(p));
  if (h.claimed >= lv) return { ok: false, msg: 'Raise your town bonds to reach the next level.' };
  h.claimed += 1;
  const L = TOWN_LEVELS[h.claimed];
  pay(game, p, L.reward || {}, `Town Lv ${h.claimed} reward`, now, 'town-lv' + h.claimed);   // one letter id per level (two claims in one ms never collide)
  if (game && game.persist) game.persist();
  return { ok: true, level: h.claimed, reward: L.reward, msg: `Town Lv ${h.claimed} reward claimed!` };
}

export function callBackCost(remainMs) { return CALL_RATE * Math.max(1, Math.ceil(Math.max(0, remainMs) / HOUR)); }
export function callBack(game, p, id, now = Date.now()) {
  syncFetch(p, now);
  const r = fetchState(p)[id];
  if (!r || r.st !== 'away') return { ok: false, msg: 'They are not away right now.' };
  const cost = callBackCost(r.until - now);
  if (!spendGold(p, cost)) return { ok: false, msg: `Not enough Gold Tokens (${cost} needed).`, cost };
  r.until = now;
  syncFetch(p, now);
  if (game && game.persist) game.persist();
  return { ok: true, cost, msg: `${NPC_ROSTER[id].name} is back with gifts!` };
}
export function sendNow(game, p, id, now = Date.now()) {
  syncFetch(p, now);
  const r = fetchState(p)[id];
  if (!r || r.st !== 'home') return { ok: false, msg: r && r.st === 'back' ? 'Collect their gifts first.' : 'They are already out.' };
  r.until = now;
  syncFetch(p, now);
  if (game && game.persist) game.persist();
  return { ok: true, msg: `${NPC_ROSTER[id].name} set out to ${gatherPlace(id)}.` };
}

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** Today's request board (rolled once a day from the townsfolk living in the camp; Neko / Margaret fill in). */
export function townRequests(p, now = Date.now()) {
  const h = hallOf(p), day = dayKey(now);
  if (h.req.day !== day) {
    const folk = campNpcs(p);
    const who = folk.length ? folk : TOWN_ORDER;
    let s = hash(day + ':' + (p.id || '')) || 1;
    const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const list = [];
    const pool = who.slice();
    for (let i = 0; i < REQ_PER_DAY && (pool.length || who.length); i++) {
      const npc = pool.length ? pool.splice(Math.floor(rand() * pool.length) % pool.length, 1)[0] : who[Math.floor(rand() * who.length) % who.length];
      const likes = NPC_ROSTER[npc] ? likedOf(npc) : TOWN_NPCS[npc].levels[0].need.map((x) => x[0]);
      const mats = likes.filter((m) => MATERIALS[m]);
      const item = mats.length ? mats[Math.floor(rand() * mats.length) % mats.length] : 'herb';
      const n = 3 + Math.floor(rand() * 6);
      list.push({ npc, item, n, gold: 60 + n * 30, bond: NPC_ROSTER[npc] ? 1 : 0, done: false });
    }
    h.req = { day, list };
  }
  return h.req.list.map((r, i) => Object.assign({ i, have: countOf(p, r.item) }, r));
}
export function deliverRequest(game, p, i, now = Date.now()) {
  townRequests(p, now);
  const r = hallOf(p).req.list[i];
  if (!r) return { ok: false, msg: 'No such request.' };
  if (r.done) return { ok: false, msg: 'Already delivered.' };
  if (countOf(p, r.item) < r.n) return { ok: false, msg: `You need ${r.n} of them.` };
  removeId(null, p, r.item, r.n);
  r.done = true;
  addGold(p, r.gold);
  let bond = 0;
  if (NPC_ROSTER[r.npc]) { try { bond = addBond(p, r.npc, gainOf(r.npc, 'gift')); } catch (e) { /* */ } }
  questEvent(p, 'gift', 1, now);
  if (game && game.persist) game.persist();
  return { ok: true, gold: r.gold, bond, msg: `Delivered! +${r.gold} Gold Tokens` };
}

/** Debug / shots / tests: a few townsfolk living in the camp in every trip state (home, away x2, back) + some bond. */
export function townDemo(game, p, now = Date.now()) {
  seedBondsDemo(game, p, 'demo');
  // the old Explore NPCs are off (config EXPLORE_NPCS): the camp townsfolk are the MTW story ones (explore_bonds expTownsfolk) -
  // move them in for the demo, or it has nobody (fix 2026-11-06)
  if (!campNpcs(p).length) {
    const s = expStoryOf(p);
    for (const id of Object.keys(TOWNSFOLK_QUESTS)) if (NPC_ROSTER[id] && !s.camp.includes(id)) { s.camp.push(id); const b = bondOf(p, id); if (!b.pts) b.pts = 100; }   // full hearts, like the old demo's camp NPCs
  }
  syncFetch(p, now);
  const S = fetchState(p), ids = campNpcs(p);
  const states = ['back', 'away', 'home', 'away'];
  ids.forEach((id, i) => {
    const r = S[id], st = states[i % states.length];
    if (st === 'back') { r.st = 'back'; r.loot = [[likedOf(id)[0], 6], [likedOf(id)[1] || likedOf(id)[0], 3]]; r.until = now; r.trips = 2; }
    else if (st === 'away') { r.st = 'away'; r.loot = []; r.left = now - HOUR; r.until = now + (i === 1 ? 83 : 14 * 60) * 60000; }
    else { r.st = 'home'; r.loot = []; r.until = now + 12 * 60000; }
  });
  if (game && game.persist) game.persist();
  return ids;
}
