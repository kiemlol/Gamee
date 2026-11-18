// TRAIT DETAILS IN BATTLE (user 2026-11-01: "Sk221-Sk270 มาทำส่วนของ Detail ให้ใช้งานได้จริง ทำทุกๆอันให้ใช้งานได้จริง"). The Status
// columns of these traits already count (mtw/stats.js); this file makes the DETAIL text work. Answers of the user (2026-11-01):
//   summons (231, 252-255, 259, 269) = a RANDOM database general of that Class (A / B / SS / SSR) joins as a CPU ally until the battle ends
//   meat / tea / food every 10 s (234, 236, 243) = drops on the battlefield, a hero walks onto it and eats it like a heal orb (user 2026-11-09: never into the bag)
//   team buffs with a shout (246, 257, 266, 268) = once at the start of the battle, 30 s
//   "เมื่อลงในกองทัพ +N%" (228, 230, 235, 239, 240, 241) = the WHOLE army, stacking (two TEACHERs = +10 %)
// Each effect shows a small battle callout so it can be seen working. The trip / economy traits (221-223, 229, 237, 238, 242, 244)
// are read through traitHas / armyTraitCount by the systems they touch (expedition.js, war_points.js, captives.js, march loot).
// Hooks: world.setup -> tfxStart, Player.update -> tfxTick, Player.recalcStats -> tfxSpeedMul / tfxHpMul / tfxAspdMul,
// combat.js dealDamage -> tfxAtkMul / tfxDefMul / tfxDodge / tfxAfterHit / tfxHurt / tfxWeatherImmune / tfxDouble, mtw_hit.js
// statsOf -> tfxStat, combat.js heal -> tfxHealMul, effects.js addEffect -> tfxStatusMul, the world 'kill' / 'miss' events.
import { TRAITS, HEROES as DB } from '../data/heroes_db.js';
import { HEROES, heroDisabled } from '../data/heroes.js';
import { DB_ROW } from '../mtw/db_battle.js';
import { lineTraitSum } from '../data/trait_line.js';   // line traits (TRAINER, TEACHER, PEASANT, LUMBERJACK, MINER, MESSENGER)
import { GAME_RULES } from '../data/config.js';
import { clamp } from '../core/math.js';
// pickups.js (food on the field) loads lazily: a static import here closes an import loop (combat -> trait_fx -> pickups -> entity -> combat)
let PICK = null;
import('./pickups.js').then((m) => { PICK = m; }).catch(() => {});
const guestBuild = (heroId) => ({ heroId, level: 1, alloc: { str: 0, agi: 0, int: 0, luk: 0 }, items: [], pet: null });   // = profile.guestBuild

export const TFX_RANGE = [221, 270];
/** One trait's battle numbers (a table so the หลังบ้าน / tests can read them). */
export const TFX = {
  Sk224: { double: 0.2 },                                   // THIEF: a basic hit strikes TWICE (20 %): a second hit, not x2 (combat.js)
  Sk225: { regen: 5, every: 3 },                            // RETIRED SOLDIER: +5 HP every 3 s
  Sk226: { statusMul: 0.5 },                                // PRISONER: bad effects wear off 50 % faster
  Sk227: { atk: 0.05, duel: 0.10 },                         // CAMPANION: +5 % damage, +10 % more in a duel
  // Sk228 / Sk230 / Sk235 / Sk239 / Sk240 / Sk241 = LINE traits: data/trait_line.js (the buff of the general's own line)
  Sk231: { summon: 'A', n: 1, chance: 0.5 },                // NOBLE: a chance an A general helps
  Sk232: { hearts: 1 },                                     // BASTARD: +1 revive heart
  Sk233: { heal: 0.20 },                                    // PHYSICIAN: HEAL +20 %
  Sk234: { item: 'grilled_meat', every: 10 },               // BUTCHER: meat every 10 s
  Sk236: { item: 'tea_cup', every: 10 },                    // EUNUCH: tea every 10 s
  Sk243: { item: 'dumpling', every: 10 },                   // CHEF: food every 10 s
  Sk245: { noWeather: true },                               // VAGABOND: enemy weather skills miss him
  Sk246: { team: { def: 0.30 }, dur: 30, say: 'จงกล้าหาญ' },                         // BRAVE
  Sk247: { bleed: true },                                   // WRATHFUL: physical hits add BLEED
  Sk248: { mdef: 0.15 },                                    // CALM: M.Def +15 %
  Sk249: { killHeal: 0.01 },                                // AMBITIOUS: +1 % HP per kill
  Sk250: { flee: 5, hit: 5 },                               // DILIGENT: Flee +5, Hit +5
  Sk251: { speed: 0.05 },                                   // VENGEFUL: move speed +5 %
  Sk252: { summon: 'A', n: 1 },                             // GREGARIOUS
  Sk253: { summon: 'A', n: 1 },                             // GENEROUS
  Sk254: { summon: 'B', n: 2 },                             // HONEST
  Sk255: { summon: 'B', n: 2, job: 'AC' },                  // DECEITFUL: two B archers
  Sk256: { def: 0.05, mdef: 0.05 },                         // ARROGANT: Armor + M.Def +5 %
  Sk257: { team: { speed: 0.30 }, dur: 30, say: 'คืนความยุติธรรม' },                  // JUST
  Sk258: { regen: 5, every: 3 },                            // PATIENT
  Sk259: { summonOnFall: 'SS' },                            // TRUSTING: losing a heart calls an SS general (once)
  Sk260: { dodgeEvery: 10 },                                // PARANOID: dodges one hit every 10 s
  Sk261: { dodgeHealInt: 1 },                               // ZEALOUS: a dodge heals INT x 1
  Sk262: { heal: 0.10 },                                    // COMPASSIONATE: HEAL +10 %
  Sk263: { scale: 1.25, hp: 0.10 },                         // GIANT: 25 % bigger, max HP +10 %
  Sk264: { killBuff: 0.10, killDur: 20 },                   // GENIUS: a kill = +10 % damage for 20 s
  Sk265: { reflect: 0.10 },                                 // STRONG: reflects 10 % of physical damage
  Sk266: { team: { aspd: 0.15 }, dur: 30, say: 'มันคือหน้าที่' },                     // DEVOTED
  Sk267: { charm: 0.12, charmR: 150, charmDur: 2 },         // CHARMING: close foes may fall in Love Love (stop 2 s)
  Sk268: { team: { Block: 20, Counter: 20, Critical: 20, Lucky: 20 }, dur: 30, say: 'แผนการสำเร็จ' },   // BOSSY
  Sk269: { summonLowHp: 'SSR', below: 0.5 },                // LOYALTY: below 50 % HP an SSR general joins (once)
  Sk270: { atk: 0.20 },                                     // ROWDY: +20 % damage
};
/** Trip / economy traits (read by their systems). */
export const TFX_TRIP = {
  Sk221: { tripSpeed: 0.20, rare: 0.20 }, Sk222: { rare: 0.30 }, Sk223: { supply: 0.20 }, Sk229: { tripSpeed: 0.50 },
  Sk237: { dropPlus: 1 }, Sk238: { guard: 0.15 }, Sk242: { silver: 0.10 }, Sk244: { gold: 0.10 },
};

/** The Status trait ids of a hero build ([background, ...personality] / build.traits). */
export function traitIdsOfBuild(b) {
  if (!b) return [];
  if (Array.isArray(b.traits)) return b.traits.map(String);
  const t = b.mtwTraits;
  return t ? [t.background, ...(t.personality || [])].filter(Boolean).map(String) : [];
}
const idsOf = (p) => p._tfxIds || (p._tfxIds = traitIdsOfBuild(p.build || (p.slotData && p.slotData.build)).filter((id) => TRAITS[id]));
export const traitHas = (p, id) => !!p && idsOf(p).includes(id);
const T = (p) => p.tfx || (p.tfx = selfFx(p));
function selfFx(p) {
  const o = { atk: 0, def: 0, mdef: 0, speed: 0, hp: 0, hit: 0, flee: 0, heal: 0, scale: 1, list: [] };
  for (const id of idsOf(p)) {
    const f = TFX[id]; if (!f) continue; o.list.push(id);
    for (const k of ['atk', 'def', 'mdef', 'speed', 'hp', 'hit', 'flee', 'heal']) if (f[k]) o[k] += f[k];
    if (f.scale) o.scale *= f.scale;
    for (const k of ['double', 'statusMul', 'duel', 'bleed', 'killHeal', 'killBuff', 'killDur', 'reflect', 'noWeather', 'dodgeEvery', 'dodgeHealInt',
      'charm', 'charmR', 'charmDur', 'summonOnFall', 'summonLowHp', 'below', 'hearts']) if (f[k] != null) o[k] = f[k];
    if (f.regen) o.regen = (o.regen || 0) + f.regen, o.regenEvery = f.every;
    if (f.item) (o.items || (o.items = [])).push({ id, item: f.item, every: f.every, t: 0, n: 0 });
  }
  return o;
}
const blue = (w) => (w.players || []).filter((q) => q && q.team !== 'red' && !q._side);
const pop = (w, u, text, color = '#ffe08a', y = 30) => { if (w && w.fx && u) w.fx.number(u.x, u.y - (u.height || 100) * (u.scaleK || 1) - y, 0, { text, color, size: 26 }); };
/** Timed buffs on a unit: {k: [{v, until}]} -> the sum active now. */
function tb(u, k, w) { const L = u._tfxTb && u._tfxTb[k]; if (!L || !w) return 0; let s = 0; for (const b of L) if (b.until > w.time) s += b.v; return s; }
function addTb(u, k, v, until) { const m = u._tfxTb || (u._tfxTb = {}); (m[k] || (m[k] = [])).push({ v, until }); }
/** LINE traits (data/trait_line.js, user 2026-11-01): each "เมื่อลงในกองทัพ" trait adds to the buff of the LINE its general stands in (front /
 *  mid / back; stacking). -> {atk, def, speed, hit, hp} of unit u's line (cached per world). */
function rowOf(u) { return u.formRow || (u.slotData && u.slotData.row) || 'mid'; }
export function lineFx(w, row) {
  if (!w._tfxArmy) {
    const m = {};
    for (const r of ['front', 'mid', 'back']) m[r] = lineTraitSum(blue(w).filter((p) => !p.tfxSummon && rowOf(p) === r).map((p) => idsOf(p)));
    w._tfxArmy = m;
  }
  return w._tfxArmy[row] || w._tfxArmy.mid;
}
const army = (w, u) => lineFx(w, rowOf(u));
const onSide = (u) => u && u.kind === 'player' && u.team !== 'red' && u.world;

// ------------------------------------------------------------------ stat hooks
export function tfxSpeedMul(p) { const w = p.world; if (!onSide(p)) return 1; return 1 + army(w, p).speed + T(p).speed + tb(p, 'speed', w); }
export function tfxHpMul(p) { const w = p.world; if (!onSide(p)) return 1; return 1 + army(w, p).hp + T(p).hp; }
export function tfxAspdMul(p) { const w = p.world; if (!onSide(p)) return 1; return 1 + tb(p, 'aspd', w); }
/** Outgoing damage multiplier of a hero (army / own / timed). */
export function tfxAtkMul(src, magic, w) {
  if (!onSide(src)) return 1;
  const f = T(src); let k = 1 + army(w, src).atk + f.atk + tb(src, 'atk', w);
  if (f.duel && w.march && w.march.duelist === src) k += f.duel;
  return k;
}
/** Armour multiplier of a hero target (x Armor / M.Def). */
export function tfxDefMul(tgt, magic, w) {
  if (!onSide(tgt)) return 1;
  const f = T(tgt); return 1 + army(w, tgt).def + (magic ? f.mdef : f.def) + tb(tgt, 'def', w);
}
/** Hit / Flee / Block / Counter / Critical / Lucky points added (mtw_hit.js statsOf). */
export function tfxStat(u, k) {
  if (!onSide(u)) return 0;
  const w = u.world, f = T(u);
  return (k === 'Hit' ? army(w, u).hit + f.hit : k === 'Flee' ? f.flee : 0) + tb(u, k, w);
}
export function tfxHealMul(src) { const s = src && src.owner && src.owner.kind === 'player' ? src.owner : src; return onSide(s) ? 1 + T(s).heal : 1; }
export function tfxStatusMul(u) { return onSide(u) && T(u).statusMul ? T(u).statusMul : 1; }
export function tfxWeatherImmune(u) { return onSide(u) && !!T(u).noWeather; }
export function tfxDouble(src) { return onSide(src) ? T(src).double || 0 : 0; }
export function tfxScale(p) { return onSide(p) ? T(p).scale : 1; }

// ------------------------------------------------------------------ start of the battle
/** world.setup: hearts, team shouts, summons. Once per world. */
export function tfxStart(w) {
  if (!w || w._tfxStarted) return;
  w._tfxStarted = true; w._tfxArmy = null;
  const side = blue(w);
  for (const p of side) {
    p.tfx = null; p._tfxIds = null; const f = T(p);
    if (f.hearts && p.slotData && !p.slotData._tfxHeart) { p.slotData.falls = (p.slotData.falls || 0) - f.hearts; p.slotData._tfxHeart = true; pop(w, p, '+1 หัวใจ', '#ff6a8a'); }
    for (const id of f.list) {
      const d = TFX[id];
      if (d.team) {
        const until = w.time + d.dur;
        for (const q of side) for (const k in d.team) addTb(q, k, d.team[k], until);
        if (p.say) p.say(d.say, 3, true);
        if (w.fx && w.fx.sticker) w.fx.sticker(p.x, p.y - (p.height || 100) - 90, d.say, '#ffd23f');
      }
      if (d.summon && (!d.chance || Math.random() < d.chance)) for (let i = 0; i < d.n; i++) summonAlly(w, p, d.summon, d.job);
    }
  }
  for (const p of side) if (p.recalcStats) { p.recalcStats(); p.hp = Math.min(p.maxHp, Math.max(p.hp, Math.round(p.maxHp))); }
  if (w.events && w.events.on) {
    w.events.on('kill', (ev) => tfxKill(w, ev && ev.source));
    w.events.on('miss', (ev) => tfxDodged(w, ev && ev.target));
  }
}

/** A random database general of Class `rank` (A / B / SS / SSR; job filter e.g. 'AC') joins as a CPU ally next to `owner`. */
export function summonAlly(w, owner, rank, job = null) {
  if (!w || !owner || typeof w._tfxNewPlayer !== 'function') return null;
  const used = new Set(w.players.map((q) => q.hero && q.hero.id));
  const pool = Object.entries(DB_ROW).filter(([id, no]) => DB[no] && DB[no].Class === rank && (!job || DB[no].Job === job) && HEROES[id] && !heroDisabled(id) && !used.has(id)).map(([id]) => id);
  if (!pool.length) return null;
  const id = pool[Math.floor(Math.random() * pool.length)];
  const n = (w._tfxN = (w._tfxN || 0) + 1);
  const slot = { slot: 40 + n, heroId: id, isBot: true, dev: 'botT' + n, colorIdx: 8 + n, hpFrac: 1, sanity: 100, energy: 0, maxHpBonus: 0,
    falls: (w.runLives || 2) - 1, row: owner.formRow || 'front', build: Object.assign(guestBuild(id), { level: owner.heroLevel || 1 }),
    track: { dmg: 0, taken: 0, heal: 0, kills: 0, prays: 0, revives: 0 } };
  let p = null;
  try { p = w._tfxNewPlayer(slot, owner.x + 60 * (Math.random() < 0.5 ? -1 : 1), owner.y + (Math.random() - 0.5) * 80); w.add(p); p.formRow = slot.row; p.facing = 1; } catch (e) { console.warn('[trait] summon failed', id, e); return null; }
  if (p) {
    p.tfxSummon = true;
    if (w.fx && w.fx.sticker) w.fx.sticker(p.x, p.y - (p.height || 100) - 70, `สหาย ${rank} มาช่วย!`, '#7fe0ff');
    if (w.particles) w.particles.burst('magic', p.x, p.y - 40, 16, { r: 30 });
  }
  return p;
}

// ------------------------------------------------------------------ every frame
export function tfxTick(p, dt, w) {
  if (!onSide(p) || !w || !w._tfxStarted || p.downed || p.out) return;
  const f = T(p);
  if (f.regen) {
    p._tfxRegen = (p._tfxRegen || 0) + dt;
    if (p._tfxRegen >= f.regenEvery) { p._tfxRegen -= f.regenEvery; if (p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + f.regen); pop(w, p, `+${f.regen} HP`, '#9dff8a'); } }
  }
  if (f.items && !p.tfxSummon) for (const it of f.items) {
    it.t += dt;
    if (it.t < it.every) continue;
    it.t -= it.every;
    if (it.n >= 5) continue;   // at most 5 of each per battle
    if (dropFood(w, p, it.item, it.n)) { it.n++; pop(w, p, ITEM_TH[it.item] || '+1', '#ffd23f', 50); }
  }
  if (f.charm) {
    p._tfxCharm = (p._tfxCharm || 0) + dt;
    if (p._tfxCharm >= 1) {
      p._tfxCharm = 0;
      for (const e of w.enemies || []) {
        if (!e || e.dead || e.boss || (e.status && e.status.stun > 0)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) > f.charmR || Math.random() >= f.charm) continue;
        if (e.status) e.status.stun = Math.max(e.status.stun || 0, f.charmDur);
        pop(w, e, 'Love Love', '#ff7ac8', 40);
        if (w.particles) w.particles.burst('heal', e.x, e.y - 60, 8, { colors: ['#ff7ac8', '#ffc0e0'], r: 18 });
      }
    }
  }
  if (f.summonLowHp && !p._tfxLow && p.maxHp > 0 && p.hp < p.maxHp * f.below) { p._tfxLow = true; summonAlly(w, p, f.summonLowHp); }
}

// ------------------------------------------------------------------ events
/** A hit on a hero: PARANOID dodges one every 10 s. -> true = dodged. */
export function tfxDodge(w, tgt) {
  if (!onSide(tgt)) return false;
  const f = T(tgt); if (!f.dodgeEvery) return false;
  if ((tgt._tfxDodgeAt || 0) > w.time) return false;
  tgt._tfxDodgeAt = w.time + f.dodgeEvery;
  pop(w, tgt, 'หลบ!', '#c8e8ff');
  tfxDodged(w, tgt);
  return true;
}
/** Any dodge of a hero (Miss / Lucky / PARANOID): ZEALOUS heals by INT. */
export function tfxDodged(w, tgt) {
  if (!onSide(tgt)) return;
  const f = T(tgt); if (!f.dodgeHealInt || tgt.downed) return;
  const INT = Math.max(1, Math.round(((tgt.cs && tgt.cs.sheet && tgt.cs.sheet.INT) || 10) * f.dodgeHealInt));
  if (tgt.hp < tgt.maxHp) { tgt.hp = Math.min(tgt.maxHp, tgt.hp + INT); pop(w, tgt, `+${INT} HP (INT)`, '#9dff8a', 60); }
}
function tfxKill(w, src) {
  const s = src && src.owner && src.owner.kind === 'player' ? src.owner : src;
  if (!onSide(s) || s.downed) return;
  const f = T(s);
  if (f.killHeal && s.hp < s.maxHp) { const n = Math.max(1, Math.round(s.maxHp * f.killHeal)); s.hp = Math.min(s.maxHp, s.hp + n); pop(w, s, `+${n} HP`, '#9dff8a'); }
  if (f.killBuff) { addTb(s, 'atk', f.killBuff, w.time + f.killDur); pop(w, s, `โจมตี +${Math.round(f.killBuff * 100)}%`, '#ffb04a', 55); }
}
/** After a hero's hit landed: WRATHFUL adds BLEED on physical hits. addEffect = effects.js addEffect (no import loop). */
export function tfxAfterHit(w, src, tgt, magic, opts, addEffect) {
  if (!onSide(src) || magic || !tgt || tgt.dead || opts.isDot || opts.proc || opts.thorns || opts.effectTick) return;
  if (T(src).bleed && addEffect(tgt, 'bleed', src) === 1) pop(w, tgt, 'BLEED', '#ff4a5a', 50);
}
/** A hero took damage: STRONG reflects 10 % of physical damage. dealDamage passed in (no import loop). */
export function tfxHurt(w, tgt, src, dmg, magic, opts, dealDamage) {
  if (!onSide(tgt) || magic || !(dmg > 0) || opts.thorns || opts.isDot || opts.friendly) return;
  const f = T(tgt); if (!f.reflect) return;
  const att = src && (src.kind === 'enemy' ? src : src.owner && src.owner.kind === 'enemy' ? src.owner : src.kind === 'player' && src.team === 'red' ? src : null);
  if (!att || att.dead) return;
  const n = Math.max(1, dmg * f.reflect);
  dealDamage(w, att, n, { source: tgt, proc: true, thorns: true, crit: false, flatPower: true, ignoreDef: true, color: '#ffb0a0' });
}
/** A hero lost a heart (setDowned, not OUT): TRUSTING calls an SS general once. */
export function tfxFall(w, p) {
  if (!onSide(p)) return;
  const f = T(p); if (!f.summonOnFall || p._tfxFallSummon) return;
  p._tfxFallSummon = true; summonAlly(w, p, f.summonOnFall);
}
/** BUTCHER / EUNUCH / CHEF: food lands a little away from the hero (at his feet he would eat it at once): walk onto it for the heal orb's HP. Same fights as the heal orbs (room.js): not the seeded World Boss / PvP. */
function dropFood(w, p, item, n) {
  const run = w.run, b = w.arena && w.arena.bounds;
  if (!w.game || !run || !PICK || !b || !w.arena.sideView || run.worldBoss || (run.training && run.training.pvp)) return false;
  const side = n % 2 ? -1 : 1, x = clamp(p.x + side * (130 + n * 24), b.x + 40, b.x + b.w - 40), y = clamp(p.y + (n % 3 - 1) * 70, b.y + 40, b.y + b.h - 40);
  w.add(new PICK.FoodMote({ x, y, heal: GAME_RULES.healOrbHp || 20, art: PICK.foodArt(item) }));
  return true;
}

const ITEM_TH = { grilled_meat: '+เนื้อย่าง', tea_cup: '+น้ำชา', dumpling: '+ซาลาเปา' };
