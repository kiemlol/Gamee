// WAR MAP CAPTURE POINTS (user 2026-10-31, on the world map around Jizhou: "วง ส้ม วง เขียว จะมีกองทัพบอทเฝ้าอยู่ คือ ให้จัดกองทัพผ้าเหลือง
// เฝ้า 9 ตัว ระดับเก่งกว่าผ้าเหลืองด่านสุดท้าย เป็นโหมตออนไลน์ ให้ผู้เล่นได้แย่งพื้นที่กัน เมื่อใครเอาชนะได้ จะสามารถส่งกองทัพลงไปเฝ้าเมืองนี้ จะได้
// ทรัพยากรณ์เช่น อาหารเพิ่มพลังงาน stamina+5 ทุกๆ 6 ชั่วโมง กดรับ หรือเมืองแตกก็ส่งจดหมายมา ... เมืองแตก จะมีเวลาตั้งตัว 1 ชั่วโมง จะไม่โดนใครตีได้").
// PURE + Node-safe: the rules and the point state machine, shared by the client (game/wp_play.js, offline fallback in the save) and the
// server (server/war_points.mjs, the real online state). Tunables: data/config.js GAME_RULES wp* (หลังบ้าน Rules tab 'War map towers').
//   point state {id, owner: null (the Yellow Turban bots) | {key, name, heroId, bot?}, guard: [{heroId, level}] (<= 9; [] = militia),
//                capturedAt, shieldUntil, lastClaim}
//   Guards: the bots = 9 Yellow Turban units (WAR_POINTS[id].guard) at Chapter 1 stage 20's power x wpGuardPower, each with x wpGuardHp
//   HP and x wpGuardDmg damage; a player's stationed generals fight as CPU heroes at the same strength; an owned point with nobody
//   stationed = 9 militia (the bot list) at x wpMilitia. Food: wpStamina Stamina per wpClaimHours, up to wpClaimCap portions.
//   Shield: wpShieldMin minutes after every change of owner. Offline: rival raids (localRaids) stand in for the other players.
import { GAME_RULES } from '../data/config.js';
import { CH1_LEVELS, CH1_FOE, CH1_COUNT, ch1Of } from './chapter1.js';
import { EXTRA_SEATS, MAX_UNLOCK } from './army_seats.js';   // the guard army uses the army page's seats (front / mid / back + Summon seats)

export const WP_LAST_YT = 'ch1_' + String(CH1_COUNT).padStart(2, '0');   // the last Yellow Turban stage (Zhang Jiao)
export const WP_MAX_GUARD = 15;   // 9 base seats + up to 6 Summon seats, like the main army (user 2026-11-01: "จัดทัพให้หน้าเดียวกับ หน้าหลักจัดทัพ")
export const GUARD_ROWS = ['front', 'mid', 'back'];
const HOUR = 3600 * 1000;

/** The two watchtowers on bg/warmap (x / y = fraction of the painting). guard = the 9 Yellow Turban bots (enemy ids). bt = battle background. */
export const WAR_POINTS = {
  wp_west: { id: 'wp_west', name: 'West Beacon Tower', th: 'หอสัญญาณตะวันตก', type: 'watchtower', x: 0.263, y: 0.673, bt: 6,
    landTh: 'หอไฟสัญญาณริมธารฝั่งตะวันตกของกิจิ๋ว ใครยึดได้คุมทางเสบียงจากเขาไท่หาง',
    guard: ['yt_general', 'yt_berserker', 'ytn_e5', 'yt_sorcerer', 'yt_shield', 'yt_shield', 'yt_spear', 'yt_archer', 'yt_priest'] },
  wp_east: { id: 'wp_east', name: 'East Beacon Tower', th: 'หอสัญญาณตะวันออก', type: 'watchtower', x: 0.537, y: 0.62, bt: 7,
    landTh: 'หอไฟสัญญาณริมแม่น้ำฝั่งตะวันออก เฝ้าทางไปแคว้นจงซาน',
    guard: ['yt_general', 'yt_brute', 'ytz2_4', 'ytn_e3', 'yt_bomber', 'yt_greatsword', 'yt_spear', 'yt_archer', 'yt_archer'] },
  // the 2 WORLD MAP VILLAGES are capture points too (user 2026-11-01: "จุดที่เป็นหมู่บ้าน ไม่ใช่ เอาเหมือนกับจุดที่เป็นป้อง แต่ดรอปอาหาร แก้ไข ไม่ต้องส่งของอะไร"):
  // kind 'village' = their own food rules (wpv*) and a lighter guard (x wpVillageGuard); same shield / letter / announcement / station picker
  v_mill: { id: 'v_mill', kind: 'village', name: 'Water Mill Village', th: 'หมู่บ้านกังหันน้ำ', type: 'village', x: 0.306, y: 0.779, bt: 1,
    landTh: 'หมู่บ้านโรงสีริมธาร กังหันน้ำบดข้าวให้ทั้งแถบ ใครยึดได้มีข้าวเลี้ยงทัพ',
    guard: ['yt_captain', 'yt_brute', 'yt_spear', 'yt_spear', 'yt_shield', 'yt_archer', 'yt_archer', 'yt_raider', 'yt_priest'] },
  v_paddy: { id: 'v_paddy', kind: 'village', name: 'Riverside Paddy Village', th: 'หมู่บ้านนาริมน้ำ', type: 'village', x: 0.573, y: 0.708, bt: 2,
    landTh: 'หมู่บ้านชาวนาริมแม่น้ำ นาข้าวเขียวขจี ใครยึดได้มีเสบียงส่งมาทุกวัน',
    guard: ['yt_berserker', 'yt_captain', 'yt_spear', 'yt_greatsword', 'yt_shield', 'yt_archer', 'yt_bomber', 'yt_raider', 'yt_priest'] },
};
/** The FOOD item of a point (one per portion, used from the bag for Stamina; data/items.js): towers = fruit basket, villages = grilled fish. */
export const foodOf = (id) => (WAR_POINTS[id] && WAR_POINTS[id].kind === 'village' ? 'wp_grilled_fish' : 'wp_fruit_basket');
export const FOOD_TH = { wp_fruit_basket: 'ตะกร้าผลไม้', wp_grilled_fish: 'ปลาย่าง' };
/** The place word of a point: หอ (tower) / หมู่บ้าน (village). */
export const pointWord = (id) => (WAR_POINTS[id] && WAR_POINTS[id].kind === 'village' ? 'หมู่บ้าน' : 'หอ');
export const WP_ORDER = Object.keys(WAR_POINTS);
/** Rival lords of offline play (they take a tower back now and then). */
export const WP_RIVALS = ['ขุนศึกเร่ร่อนแห่งเหอเจียน', 'กองโจรเขาไท่หาง', 'ทัพผ้าเหลืองที่หลงเหลือ', 'ขุนนางโลภแห่งเมืองจัวกุ๋น'];

const num = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
/** The tower rules (clamped). src = GAME_RULES (client) or {rule: value} (server: defaults + หลังบ้าน overrides). */
export function wpRules(src = GAME_RULES, kind = null) {
  const R = src || {};
  if (kind === 'village') {   // villages: own food rules + a lighter guard
    const T = wpRules(R);
    return Object.assign(T, { guardPower: T.guardPower * num(R.wpVillageGuard, 0.2, 2, 0.85), stamina: Math.round(num(R.wpvStamina, 0, 20, 5)),
      claimHours: num(R.wpvClaimHours, 0.5, 48, 6), claimCap: Math.round(num(R.wpvClaimCap, 1, 12, 4)) });
  }
  return {
    guardPower: num(R.wpGuardPower, 0.5, 5, 1.25), guardHp: num(R.wpGuardHp, 1, 20, 3), guardDmg: num(R.wpGuardDmg, 0.5, 10, 1.2), militia: num(R.wpMilitia, 0.1, 2, 0.6),
    stamina: Math.round(num(R.wpStamina, 0, 20, 5)), claimHours: num(R.wpClaimHours, 0.5, 48, 6), claimCap: Math.round(num(R.wpClaimCap, 1, 12, 4)),
    shieldMin: Math.round(num(R.wpShieldMin, 0, 1440, 60)), raidHours: num(R.wpRaidHours, 1, 72, 12), raidChance: num(R.wpRaidChance, 0, 1, 0.3),
  };
}
/** The rules of one point (towers / villages). */
export const rulesOf = (id, src = GAME_RULES) => wpRules(src, WAR_POINTS[id] && WAR_POINTS[id].kind);
/** The scrolling announcement of a capture: {th, en} (server/announce.mjs + the offline banner). old = the previous owner's name | null (the bots). */
export function captureText(id, attacker, old) {
  const P = WAR_POINTS[id] || { th: id, name: id }, o = old || null;
  return { th: `ศึกชิงเมือง! ${attacker} ตี${P.th}แตก! ยึดจาก${o || 'กองทัพโพกผ้าเหลือง'}`, en: `War map! ${attacker} broke ${P.name}! Taken from ${o || 'the Yellow Turbans'}` };   // (no emoji: the game font has none)
}
/** The towers open with the new region, after Zhang Jiao (Chapter 1 stage 20; old 30-stage saves are migrated by ch1Of). */
export function wpUnlocked(p) { return !!p && ch1Of(p).cleared >= CH1_COUNT; }

/** Per-unit strength: {power, hpBoost, foeDmg, hpMul, dmgMul} of the guards, and `last` = one foe of the last Yellow Turban stage.
 *  militia = an empty garrison. (game/march.js spawnWave: hp x power x hpBoost, damage x power x foeDmg.) */
export function guardStrength(rules = wpRules(), militia = false) {
  const L = CH1_LEVELS[WP_LAST_YT] || { power: 1.7 }, k = militia ? rules.militia : 1;
  const power = L.power * rules.guardPower * k, hpBoost = CH1_FOE.hp * rules.guardHp, foeDmg = CH1_FOE.dmg * rules.guardDmg;
  return { power, hpBoost, foeDmg, hpMul: power * hpBoost, dmgMul: power * foeDmg, last: { power: L.power, hpMul: L.power * CH1_FOE.hp, dmgMul: L.power * CH1_FOE.dmg } };
}

export function blankPoint(id) { return { id, owner: null, guard: [], capturedAt: 0, shieldUntil: 0, lastClaim: 0 }; }
/** Repair one point record (bad / old data). */
export function fixPoint(id, st) {
  const b = Object.assign(blankPoint(id), st && typeof st === 'object' ? st : {});
  b.id = id;
  b.owner = b.owner && typeof b.owner === 'object' && b.owner.key ? { key: String(b.owner.key).slice(0, 40), name: String(b.owner.name || b.owner.key).slice(0, 40),
    heroId: typeof b.owner.heroId === 'string' ? b.owner.heroId.slice(0, 40) : null, ...(b.owner.bot ? { bot: true } : {}) } : null;
  b.unlocked = cleanUnlocked(b.unlocked);
  b.guard = cleanGuard(b.guard, null, b.unlocked);
  for (const k of ['capturedAt', 'shieldUntil', 'lastClaim']) b[k] = Math.max(0, +b[k] || 0);
  return b;
}
/** The Summon seats opened in a guard army ('front:3' ...; the army page's EXTRA_SEATS), at most 6. */
export const cleanUnlocked = (u) => (Array.isArray(u) ? [...new Set(u.filter((k) => EXTRA_SEATS.includes(k)))].slice(0, MAX_UNLOCK) : []);
/** [{heroId, level, row, seat}] -> a valid guard army: different generals, each in ONE open seat of his line (seats 0-2 always, 3-4 when
 *  that Summon seat is unlocked). Entries with no / a taken / a closed seat (old saves: plain lists) are laid out in the free seats,
 *  front -> middle -> back. heroOk: an extra check (HEROES[id] on the server). */
export function cleanGuard(list, heroOk = null, unlocked = null) {
  const open = [];
  for (const k of GUARD_ROWS) for (let i = 0; i < 5; i++) if (i < 3 || cleanUnlocked(unlocked).includes(`${k}:${i}`)) open.push(`${k}:${i}`);
  const taken = new Set(), seen = new Set(), out = [], later = [];
  for (const h of Array.isArray(list) ? list : []) {
    const id = typeof h === 'string' ? h : h && h.heroId;
    if (typeof id !== 'string' || !/^[a-z0-9_]{1,40}$/.test(id) || seen.has(id) || (heroOk && !heroOk(id))) continue;
    seen.add(id);
    const level = Math.max(1, Math.min(99, Math.floor(+(h && h.level) || 1))), key = h && GUARD_ROWS.includes(h.row) && Number.isInteger(h.seat) ? `${h.row}:${h.seat}` : null;
    if (key && open.includes(key) && !taken.has(key)) { taken.add(key); out.push({ heroId: id, level, row: h.row, seat: h.seat }); } else later.push({ heroId: id, level });
  }
  for (const e of later) {   // old saves / closed seats: the first free open seat
    const key = open.find((k) => !taken.has(k)); if (!key) break;
    taken.add(key); const [row, seat] = key.split(':'); out.push(Object.assign(e, { row, seat: +seat }));
  }
  return out.slice(0, WP_MAX_GUARD);
}
export const isShielded = (st, now = Date.now()) => !!st && st.shieldUntil > now;
export const ownedBy = (st, key) => !!(st && st.owner && key && st.owner.key === key);
/** Who guards it now: 'bots' (never taken), 'army' (stationed generals) or 'militia' (owned, nobody stationed). */
export const guardKind = (st) => (!st || !st.owner || st.owner.bot ? 'bots' : st.guard && st.guard.length ? 'army' : 'militia');
/** -> null when `key` may attack it now, else 'own' | 'shield'. */
export function attackBlock(st, key, now = Date.now()) {
  if (ownedBy(st, key)) return 'own';
  if (isShielded(st, now)) return 'shield';
  return null;
}
/** A win: the attacker takes it. Nobody stationed yet (the picker comes next), the shield starts, the food clock starts. -> the old owner | null */
export function capturePoint(st, who, now = Date.now(), rules = rulesOf(st.id)) {
  const prev = st.owner || null;
  st.owner = { key: String(who.key), name: String(who.name || who.key), heroId: who.heroId || null, ...(who.bot ? { bot: true } : {}) };
  st.guard = []; st.capturedAt = now; st.shieldUntil = now + rules.shieldMin * 60 * 1000; st.lastClaim = now;
  return prev;
}
/** Station generals (the owner only; replaces the old guard and its Summon seats). -> the cleaned list */
export function stationGuard(st, heroes, heroOk = null, unlocked = undefined) {
  if (unlocked !== undefined) st.unlocked = cleanUnlocked(unlocked);
  st.guard = cleanGuard(heroes, heroOk, st.unlocked); return st.guard;
}
/** A guard army as the army page shows it: {army: {back, mid, front: [ids]}, seats: {k: [id | null] x5}, unlocked}. */
export function guardLayout(st) {
  const seats = { back: [null, null, null, null, null], mid: [null, null, null, null, null], front: [null, null, null, null, null] };
  for (const h of (st && st.guard) || []) if (seats[h.row]) seats[h.row][h.seat] = h.heroId;
  return { army: Object.fromEntries(Object.keys(seats).map((k) => [k, seats[k].filter(Boolean)])), seats, unlocked: (st && st.unlocked) || [] };
}
/** Food of the tower: {stacks (portions ready, <= cap), stamina, nextAt (ms when the next portion is ready; 0 = full)}. */
export function claimInfo(st, now = Date.now(), rules = rulesOf(st && st.id)) {
  if (!st || !st.owner) return { stacks: 0, stamina: 0, nextAt: 0 };
  const iv = rules.claimHours * HOUR, last = Math.min(now, st.lastClaim || st.capturedAt || now), n = Math.floor((now - last) / iv);
  const stacks = Math.min(rules.claimCap, n);
  return { stacks, stamina: stacks * rules.stamina, nextAt: stacks >= rules.claimCap ? 0 : last + (n + 1) * iv };
}
/** รับเสบียง: -> the number of food portions (items) ready (0 = nothing). The clock keeps its phase, or restarts when the pile was full. */
export function claimPoint(st, now = Date.now(), rules = rulesOf(st && st.id)) {
  const c = claimInfo(st, now, rules);
  if (!c.stacks) return 0;
  const iv = rules.claimHours * HOUR, last = Math.min(now, st.lastClaim || st.capturedAt || now);
  st.lastClaim = c.stacks >= rules.claimCap ? now : last + c.stacks * iv;
  return c.stacks;
}

/** The "เมืองแตก" letter to the old owner (game/mail.js shape; the server sends it through its mail box). */
export function fallLetter(id, byName, heroes = [], nameOf = (h) => h) {
  const P = WAR_POINTS[id] || { th: id };
  const back = heroes.length ? `\nขุนพลที่เฝ้าอยู่ (${heroes.map(nameOf).join(', ')}) กลับค่ายแล้ว พร้อมออกรบอีกครั้ง` : '';
  return { kind: 'wp_fall', from: 'กองสอดแนมหอสัญญาณ', title: `เมืองแตก! ${P.th} ถูกยึด`,
    body: `${P.th} ถูก ${byName} ตีแตกและยึดไปแล้ว${back}\nเมืองที่เพิ่งเปลี่ยนมือมีเวลาตั้งตัว 1 ชั่วโมง หลังจากนั้นบุกยึดคืนได้ที่แผนที่สงคราม` };
}

// ------------------------------------------------------------------ offline play (the save: profile.warPts)
/** profile.warPts = {v, points: {id: state}, guards: {id: [heroId]} (the generals stationed there = busy), raidAt: {id: ms}}. */
const FIXED = new WeakSet();   // repaired once per object (the point objects stay the same: the war map keeps references)
export function wpLocal(p) {
  if (!p) return null;
  let w = p.warPts;
  if (w && FIXED.has(w)) return w;
  if (!w || typeof w !== 'object' || Array.isArray(w)) w = p.warPts = {};
  w.v = 1;
  if (!w.points || typeof w.points !== 'object') w.points = {};
  if (!w.guards || typeof w.guards !== 'object') w.guards = {};
  if (!w.raidAt || typeof w.raidAt !== 'object') w.raidAt = {};
  for (const id of WP_ORDER) { w.points[id] = fixPoint(id, w.points[id]); if (!Array.isArray(w.guards[id])) w.guards[id] = []; }
  for (const k of Object.keys(w.points)) if (!WAR_POINTS[k]) delete w.points[k];
  FIXED.add(w);
  return w;
}
/** Generals stationed at any tower (they stay there: no march, off the army page; game/march.js armyParty, scenes/army.js). */
export function wpBusy(p) {
  const out = new Set(), g = p && p.warPts && p.warPts.guards;
  if (g && typeof g === 'object') for (const k in g) if (Array.isArray(g[k])) for (const id of g[k]) if (typeof id === 'string') out.add(id);
  return out;
}
/** OFFLINE rival raids on the towers this save holds: every raidHours after the shield one roll (fewer stationed generals = likelier).
 *  -> [{id, by, heroes}] the towers that fell (owner -> the rival, guards back home; the caller sends the letters). */
export function localRaids(p, now = Date.now(), rand = Math.random, rules0 = null) {
  const w = wpLocal(p), out = [];
  if (!w) return out;
  for (const id of WP_ORDER) {
    const st = w.points[id], rules = rules0 || rulesOf(id);
    if (!ownedBy(st, 'me')) { delete w.raidAt[id]; continue; }
    const from = Math.max(st.shieldUntil, st.capturedAt), iv = rules.raidHours * HOUR;
    let at = Math.max(+w.raidAt[id] || 0, from);
    while (at + iv <= now) {
      at += iv;
      const n = st.guard.length, chance = Math.max(0.02, Math.min(0.95, rules.raidChance * (n ? 1 - 0.05 * n : 1.5)));
      if (rand() < chance) {
        const by = WP_RIVALS[Math.floor(rand() * WP_RIVALS.length) % WP_RIVALS.length], heroes = (w.guards[id] || []).slice();
        capturePoint(st, { key: 'rival', name: by, bot: true }, at, rules);
        w.guards[id] = [];
        out.push({ id, by, heroes, at });
        break;
      }
    }
    w.raidAt[id] = at;
  }
  return out;
}
