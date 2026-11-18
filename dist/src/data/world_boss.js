// WORLD BOSS (docs/design/world_boss.md v2 + user decisions 2026-10-21) - shared rules, pure + Node-safe (no imports):
// the game client, the LAN server (server/world_boss.mjs), the back office (tools/editor/editor_worldboss.js) and the
// tests all read this module.
//   * One of the 12 beast bosses per WEEK, in the Beast Calendar order, looping forever. The week changes on
//     SUNDAY 12:00 (noon) server local time = Thai time, server.js pins TZ (user 2026-10-21; editable in the back office: schedule.day / hour / minute).
//     The weekly tally + World Boss rank mail run at that same moment.
//   * Shared server HP pool: hpPerPlayer x max(minPlayers, active players of the last activeDays) x levelHpMul^(level-1).
//     Pool at 0 = a level kill: everyone who hit that level gets the kill reward, the boss RISES AGAIN at Lv +1 (max
//     maxLevel; at the max level the pool stays at 1 HP - endless for the rest of the week).
//   * A hunt = 90 s room (attemptSecs). The boss never dies in the room (noDeath), enrages at 60 s, frenzy when the
//     server pool is below 20 %. Hunt Tickets: 3 free a day (reset 05:00), unused tickets bank up to 6, none for sale.
//   * Unlock: the first clear of Story Chapter 1 stage 11 (Old Blackback, the black monkey boss) - user 2026-10-21.
// The back office stores edits in balance_overrides.json `worldboss` (validated by data/overrides_schema.js
// cleanWorldBoss); wbConfig(ov) = the defaults below with those edits merged in.

export const WB_V = 2;   // engine version of a hunt (bump when the room changes in a way that alters re-simulated damage). 2 = boss rage, game/boss_rage.js (2026-11-05)
/** Beast Calendar order (the 12 beast bosses, docs/design/world_boss.md §1.2). */
export const WB_CALENDAR = ['panda_sage', 'thunder_qilin', 'jade_dragon', 'white_tiger', 'black_tortoise', 'vermilion_phoenix',
  'lotus_koi', 'dream_baku', 'lion_dog', 'scarab_pharaoh', 'cloud_whale', 'star_jelly'];
/** Trophy material of each beast (an existing material item; reward rows may say id 'trophy' = this week's one). */
export const WB_TROPHY = { panda_sage: 'bamboo', thunder_qilin: 'storm_feather', jade_dragon: 'dragon_scale', white_tiger: 'beast_horn',
  black_tortoise: 'sea_glass', vermilion_phoenix: 'phoenix_ash', lotus_koi: 'pearl', dream_baku: 'moon_stone', lion_dog: 'rune_stone',
  scarab_pharaoh: 'sun_stone', cloud_whale: 'coral', star_jelly: 'star_dust' };
/** Short arena / place names for the calendar teaser (English UI; Thai in i18n/th_world_boss.js). */
export const WB_PLACE = { panda_sage: 'Bamboo Grove', thunder_qilin: 'Thunder Peaks', jade_dragon: 'Jade Cloud Temple', white_tiger: 'Iron Claw Fort',
  black_tortoise: 'Crystal Shoals', vermilion_phoenix: 'Ember Crater', lotus_koi: 'Lotus Mire', dream_baku: 'Dream Hollow', lion_dog: 'Guardian Gate',
  scarab_pharaoh: 'Sun Tomb', cloud_whale: 'Sky Harbor', star_jelly: 'Star Reef' };
export const WB_TROPHY_ID = 'trophy';
export const WB_UNLOCK_STAGE = 8;   // MTW Chapter 1 stage 8 = the first boss (profile.ch1.cleared >= 8; was the old TK4 story stage s11, changed 2026-10-30)
export const WB_GRADES = ['B', 'A', 'S', 'SS'];
export const WB_ANNOUNCE_TYPES = ['spawn', 'kill', 'ending', 'preview'];
export const WB_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const R = (...rows) => rows.map(([id, n]) => ({ id, n }));
/** Defaults (every number editable in the back office World Boss tab). No Stamina-restoring item in any table. */
export const WB_DEFAULTS = {
  enabled: true,
  schedule: { day: 0, hour: 12, minute: 0, epoch: '2026-10-18' },   // Sunday 12:00; week 0 of the calendar = the week of 2026-10-18
  order: WB_CALENDAR.slice(),
  pool: { mode: 'kill', hpPerPlayer: 300000, minPlayers: 5, activeDays: 7, levelHpMul: 1.35, maxLevel: 6, minDmg: 1000 },
  hunt: { attemptSecs: 90, ticketsPerDay: 3, ticketBank: 6, resetHour: 5, refundsPerDay: 1 },
  room: { hpScale: 8, dmgScale: 1.25, enrageAt: 60, enrageDmg: 2, enrageSpeed: 1.3, frenzyAt: 0.2, frenzyDmg: 1.2 },
  perBoss: { black_tortoise: { par: 0.8 } },   // per beast: hpScale / dmgScale / enrageAt / enrageDmg / enrageSpeed / par (grade multiplier)
  grades: { B: 15000, A: 35000, S: 60000, SS: 90000 },
  announce: {   // server-wide scrolling marquee (server/announce.mjs, game/announce.js); {boss} {place} {level} {next} {name} {nextBoss} {nextPlace}
    speed: 170, passes: 2, windowMin: 10,
    types: {
      spawn: { on: true, en: 'A World Boss has appeared! {boss} descends upon the {place} - hunters, to arms!', th: 'บอสโลกปรากฏตัวแล้ว! {boss} ลงมาที่{place} - นักล่าทั้งหลาย ออกล่าได้!' },
      kill: { on: true, en: '{boss} Lv {level} was slain by the server! It rises again at Lv {next}!', th: '{boss} Lv {level} ถูกนักล่าทั้งเซิร์ฟเวอร์ปราบแล้ว! มันฟื้นคืนชีพอีกครั้งที่ Lv {next}!' },
      ending: { on: true, en: 'The World Boss hunt ends in 1 hour! Last chance to strike {boss}!', th: 'การล่าบอสโลกจะจบในอีก 1 ชั่วโมง! โอกาสสุดท้ายที่จะโจมตี {boss}!' },
      preview: { on: true, en: "Next week's World Boss: {nextBoss} at the {nextPlace} - get your team ready!", th: 'บอสโลกสัปดาห์หน้า: {nextBoss} ที่{nextPlace} - เตรียมทีมให้พร้อม!' },
    },
  },
  anti: { capFactor: 1.25, capAbs: 3000000, minSecs: 8, lateSecs: 60, verify: true, verifyTol: 0.25, verifyBacklog: 20, verifyTop: 10, verifySample: 25, badLimit: 3 },
  rewards: {
    hunt: R(['gold_coin', 150], ['star_shard', 1], ['trophy', 1]),
    grade: { B: R(['gold_coin', 100]), A: R(['material_crate', 1], ['key_bronze', 1]), S: R(['gem_pouch', 1]), SS: R(['sun_ore', 1]) },
    milestones: [{ at: 100000, items: R(['gold_coin', 800]) }, { at: 250000, items: R(['gem_pouch', 1]) }, { at: 500000, items: R(['sun_ore', 3]) },
      { at: 2000000, items: R(['gold_coin', 450]) }],   // (the 1,000,000 Legendary Equipment Box step removed 2026-11-06)
    kill: R(['gold_coin', 300], ['gold_coin', 500], ['trophy', 3]),
    killLv2: [],   // (was a Legendary Equipment Box, removed 2026-11-06)
    killLv4: R(['anti_break_scroll', 1]),
  },
};
/** Limits of the editable numbers (validator + back office inputs). */
export const WB_LIMITS = {
  schedule: { day: [0, 6], hour: [0, 23], minute: [0, 59] },
  pool: { hpPerPlayer: [1000, 1e9], minPlayers: [1, 1000], activeDays: [1, 60], levelHpMul: [1, 10], maxLevel: [1, 30], minDmg: [0, 1e7] },
  hunt: { attemptSecs: [30, 300], ticketsPerDay: [0, 20], ticketBank: [0, 60], resetHour: [0, 23], refundsPerDay: [0, 5] },
  room: { hpScale: [0.1, 100], dmgScale: [0.1, 20], enrageAt: [0, 300], enrageDmg: [1, 10], enrageSpeed: [1, 5], frenzyAt: [0, 0.9], frenzyDmg: [1, 10] },
  perBoss: { hpScale: [0.1, 100], dmgScale: [0.1, 20], enrageAt: [0, 300], enrageDmg: [1, 10], enrageSpeed: [1, 5], par: [0.1, 5] },
  grades: { B: [0, 1e8], A: [0, 1e8], S: [0, 1e8], SS: [0, 1e8] },
  announce: {   // server-wide scrolling marquee (server/announce.mjs, game/announce.js); {boss} {place} {level} {next} {name} {nextBoss} {nextPlace}
    speed: 170, passes: 2, windowMin: 10,
    types: {
      spawn: { on: true, en: 'A World Boss has appeared! {boss} descends upon the {place} - hunters, to arms!', th: 'บอสโลกปรากฏตัวแล้ว! {boss} ลงมาที่{place} - นักล่าทั้งหลาย ออกล่าได้!' },
      kill: { on: true, en: '{boss} Lv {level} was slain by the server! It rises again at Lv {next}!', th: '{boss} Lv {level} ถูกนักล่าทั้งเซิร์ฟเวอร์ปราบแล้ว! มันฟื้นคืนชีพอีกครั้งที่ Lv {next}!' },
      ending: { on: true, en: 'The World Boss hunt ends in 1 hour! Last chance to strike {boss}!', th: 'การล่าบอสโลกจะจบในอีก 1 ชั่วโมง! โอกาสสุดท้ายที่จะโจมตี {boss}!' },
      preview: { on: true, en: "Next week's World Boss: {nextBoss} at the {nextPlace} - get your team ready!", th: 'บอสโลกสัปดาห์หน้า: {nextBoss} ที่{nextPlace} - เตรียมทีมให้พร้อม!' },
    },
  },
  anti: { capFactor: [1, 100], capAbs: [1000, 1e9], minSecs: [0, 120], lateSecs: [5, 600], verifyTol: [0, 10], verifyBacklog: [0, 1000], verifyTop: [0, 100], verifySample: [0, 100], badLimit: [1, 100] },
  announce: { speed: [40, 800], passes: [1, 5], windowMin: [1, 240], text: 200 },
  rewardRows: 8, milestones: 12, qty: 999, currencyQty: 999999,
};

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = (o) => JSON.parse(JSON.stringify(o));
/** Defaults + the back office edits (overrides.worldboss, already validated) -> the live config. */
export function wbConfig(ov) {
  const c = clone(WB_DEFAULTS), o = isObj(ov) ? ov : {};
  if (typeof o.enabled === 'boolean') c.enabled = o.enabled;
  for (const g of ['schedule', 'pool', 'hunt', 'room', 'grades', 'anti']) if (isObj(o[g])) Object.assign(c[g], clone(o[g]));
  if (Array.isArray(o.order) && o.order.length) c.order = o.order.filter((id) => WB_CALENDAR.includes(id));
  if (!c.order.length) c.order = WB_CALENDAR.slice();
  if (isObj(o.announce)) {
    for (const k of ['speed', 'passes', 'windowMin']) if (typeof o.announce[k] === 'number') c.announce[k] = o.announce[k];
    if (isObj(o.announce.types)) for (const t in c.announce.types) if (isObj(o.announce.types[t])) Object.assign(c.announce.types[t], clone(o.announce.types[t]));
  }
  if (isObj(o.perBoss)) c.perBoss = clone(o.perBoss);
  if (isObj(o.rewards)) {
    for (const k of ['hunt', 'kill', 'killLv2', 'killLv4']) if (Array.isArray(o.rewards[k])) c.rewards[k] = clone(o.rewards[k]);
    if (Array.isArray(o.rewards.milestones)) c.rewards.milestones = clone(o.rewards.milestones).sort((a, b) => a.at - b.at);
    if (isObj(o.rewards.grade)) for (const gname of WB_GRADES) if (Array.isArray(o.rewards.grade[gname])) c.rewards.grade[gname] = clone(o.rewards.grade[gname]);
  }
  return c;
}

// ------------------------------------------------------------------ schedule (server local time)
/** The latest week start (schedule day + hour:minute, local time) at or before `now`. */
export function weekStartAt(now, sched = WB_DEFAULTS.schedule) {
  const d = new Date(now), day = sched.day | 0, h = sched.hour | 0, mi = sched.minute | 0;
  const back = (d.getDay() - day + 7) % 7;
  let c = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, h, mi, 0, 0);
  if (c.getTime() > now) c = new Date(c.getFullYear(), c.getMonth(), c.getDate() - 7, h, mi, 0, 0);
  return c.getTime();
}
/** The next week start after `now` (the boss changes then). */
export function nextWeekAt(now, sched = WB_DEFAULTS.schedule) {
  const c = new Date(weekStartAt(now, sched));
  return new Date(c.getFullYear(), c.getMonth(), c.getDate() + 7, sched.hour | 0, sched.minute | 0, 0, 0).getTime();
}
const dayNum = (y, m, d) => Math.round(Date.UTC(y, m, d) / 86400000);
function epochDay(epoch) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(epoch || ''));
  return m ? dayNum(+m[1], +m[2] - 1, +m[3]) : dayNum(2026, 9, 18);
}
/** Calendar week number of a week start (0 = the week of schedule.epoch; may be negative before it). */
export function weekNoOf(start, sched = WB_DEFAULTS.schedule) {
  const c = new Date(start);
  return Math.floor((dayNum(c.getFullYear(), c.getMonth(), c.getDate()) - epochDay(sched.epoch)) / 7);
}
/** Boss of a calendar week: the order loops forever (offset = admin "force next boss" steps). */
export function bossOfWeek(no, order = WB_CALENDAR, offset = 0) {
  const L = order && order.length ? order : WB_CALENDAR, n = L.length;
  return L[(((no + offset) % n) + n) % n];
}
/** The week around `now`: {no, start, end, slot, bossId}. */
export function weekAt(now, cfg = WB_DEFAULTS, offset = 0) {
  const start = weekStartAt(now, cfg.schedule), end = nextWeekAt(now, cfg.schedule), no = weekNoOf(start, cfg.schedule);
  const n = cfg.order.length, slot = (((no + offset) % n) + n) % n;
  return { no, start, end, slot, bossId: cfg.order[slot] };
}

// ------------------------------------------------------------------ pool, grades, room
export function poolHp(level, active, cfg = WB_DEFAULTS) {
  const P = cfg.pool;
  return Math.max(1, Math.round(P.hpPerPlayer * Math.max(P.minPlayers, active | 0) * Math.pow(P.levelHpMul, Math.max(0, (level | 0) - 1))));
}
export const parOf = (cfg, bossId) => { const pb = cfg.perBoss && cfg.perBoss[bossId]; return pb && pb.par > 0 ? pb.par : 1; };
/** Grade of one hunt: 'C' | 'B' | 'A' | 'S' | 'SS' (thresholds x the beast's par multiplier). */
export function gradeOf(dmg, bossId, cfg = WB_DEFAULTS) {
  const k = parOf(cfg, bossId);
  let g = 'C';
  for (const name of WB_GRADES) if (dmg >= cfg.grades[name] * k) g = name;
  return g;
}
/** world.worldBoss for the hunt room (game/bosses.js applyWorldBoss + game/wb_fight.js): the beast's own tunables,
 *  then the config, then the per-beast edits; frenzy (pool < frenzyAt) multiplies the damage. */
export function roomConfig(cfg, bossId, poolFrac = 1) {
  const R0 = cfg.room, pb = (cfg.perBoss && cfg.perBoss[bossId]) || {};
  const pick = (k) => (pb[k] != null ? pb[k] : R0[k]);
  const frenzy = poolFrac < R0.frenzyAt;
  return { on: true, players: 1, perPlayerHp: 0, noDeath: true, hpScale: pick('hpScale'), dmgScale: pick('dmgScale') * (frenzy ? R0.frenzyDmg : 1),
    enrageAt: pick('enrageAt'), enrageDmg: pick('enrageDmg'), enrageSpeed: pick('enrageSpeed'), startFrac: Math.max(0.02, Math.min(1, poolFrac)), frenzy };
}

// ------------------------------------------------------------------ hunt tickets (counted on the server only)
/** The ticket day of `now`: the calendar date of the last daily reset (resetHour local) as 'YYYY-MM-DD'. */
export function ticketDay(now, resetHour = 5) {
  const d = new Date(now);
  let c = new Date(d.getFullYear(), d.getMonth(), d.getDate(), resetHour | 0, 0, 0, 0);
  if (c.getTime() > now) c = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, resetHour | 0, 0, 0, 0);
  const z = (n) => String(n).padStart(2, '0');
  return `${c.getFullYear()}-${z(c.getMonth() + 1)}-${z(c.getDate())}`;
}
export function nextTicketAt(now, resetHour = 5) {
  const d = new Date(now);
  let c = new Date(d.getFullYear(), d.getMonth(), d.getDate(), resetHour | 0, 0, 0, 0);
  if (c.getTime() <= now) c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, resetHour | 0, 0, 0, 0);
  return c.getTime();
}
const dayKeyNum = (k) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || '')); return m ? dayNum(+m[1], +m[2] - 1, +m[3]) : null; };
/** A player's tickets now: rec {day, left, refunds} (null = never hunted) -> fresh record (not stored). Every daily reset
 *  since rec.day adds ticketsPerDay, capped at ticketBank (tickets granted by the admin above the bank are kept). */
export function ticketsNow(rec, now, cfg = WB_DEFAULTS) {
  const H0 = cfg.hunt, today = ticketDay(now, H0.resetHour);
  if (!rec || typeof rec !== 'object' || dayKeyNum(rec.day) == null) return { day: today, left: Math.min(H0.ticketBank, H0.ticketsPerDay), refunds: 0 };
  if (rec.day === today) return { day: today, left: Math.max(0, rec.left | 0), refunds: rec.refunds | 0 };
  const days = Math.max(1, dayKeyNum(today) - dayKeyNum(rec.day)), left = Math.max(0, rec.left | 0);
  return { day: today, left: Math.max(left, Math.min(H0.ticketBank, left + H0.ticketsPerDay * days)), refunds: 0 };
}
/** Reward rows with 'trophy' resolved to this week's trophy material (same ids merged). */
export function resolveRewards(rows, bossId) {
  const out = [];
  for (const r of rows || []) {
    if (!r || !r.id) continue;
    const id = r.id === WB_TROPHY_ID ? WB_TROPHY[bossId] || 'bamboo' : r.id, n = Math.max(1, r.n | 0);
    const e = out.find((x) => x.id === id);
    if (e) e.n += n; else out.push({ id, n });
  }
  return out;
}
/** Level kill reward of `level` (base + Lv 2+ / Lv 4+ extras). */
export function killRewards(cfg, level, bossId) {
  const R0 = cfg.rewards;
  return resolveRewards([].concat(R0.kill, level >= 2 ? R0.killLv2 : [], level >= 4 ? R0.killLv4 : []), bossId);
}
/** Story gate: Chapter 1 cleared up to stage WB_UNLOCK_STAGE (the first boss). p = profile (profile.ch1.cleared, game/chapter1.js). */
export function wbUnlockedStory(p) {
  return !!(p && p.ch1 && (p.ch1.cleared | 0) >= WB_UNLOCK_STAGE);
}
