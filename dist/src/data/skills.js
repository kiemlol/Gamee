// Hero skills as the Heroes screen shows them (Skills tab) + the SKILL UPGRADE groundwork. Pure data / math, Node-safe.
// Every hero has 4 skills, all read from data/heroes.js: basic (Attack), skill (Skill), ult (Ultimate), trait (Passive).
//
// Skill upgrades ("coming soon"): profile.skillLv[heroId][skillId] = 2..SKILL_UPGRADE.maxLv (missing = Lv 1, old saves
// need nothing). Upgrading costs SK (the hero's skill points, +1 per hero level) + Gold + Magic Ink (game/skills.js
// upgradeSkill). Effect per level above 1 (SKILL_UPGRADE.per):
//   Attack    +6 % damage, -3 % attack interval
//   Skill     +8 % damage, -4 % cooldown
//   Ultimate  +8 % damage, +4 % ult charge gain
//   Passive   not upgradable
// Combat: Player.applyBuild -> skillStatsFor(hero, build.skillLv) scales every damage number of hero.stats[slot]
// (abilities read `p.skStats || p.hero.stats`), recalcStats applies the cooldown / charge multipliers.
// The whole feature is behind SKILL_UPGRADES_ENABLED: while false the UI shows "Coming soon" and skillLvMul() is always 1
// (combat identical to before). Tests flip SKILL_FLAGS.enabled at runtime (a module constant cannot be reassigned).
import { HEROES } from './heroes.js';
import { ENEMY_SCALE } from './config.js';

export const SKILL_UPGRADES_ENABLED = false;
/** Runtime switch (tests / dev tools only): starts as SKILL_UPGRADES_ENABLED. */
export const SKILL_FLAGS = { enabled: SKILL_UPGRADES_ENABLED };
export function skillUpgradesOn() { return !!SKILL_FLAGS.enabled; }

export const SKILL_SLOTS = ['basic', 'skill', 'ult', 'trait'];
export const UPGRADABLE = ['basic', 'skill', 'ult'];
export const SKILL_TYPES = {
  basic: { label: 'Attack', color: '#c0502a', glyph: 'sword', action: 'attack' },
  skill: { label: 'Skill', color: '#2a6ad0', glyph: 'flame', action: 'skill' },
  ult: { label: 'Ultimate', color: '#a04ae0', glyph: 'star', action: 'ult' },
  trait: { label: 'Passive', color: '#2f8a4a', glyph: 'shield', action: null },
};

export const SKILL_MATERIAL = 'magic_ink';   // data/items.js MATERIALS (rare, castle / crystal) - "writes by itself"
export const SKILL_UPGRADE = {
  maxLv: 5,
  per: {
    basic: { dmg: 0.06, cd: 0.03 },
    skill: { dmg: 0.08, cd: 0.04 },
    ult: { dmg: 0.08, charge: 0.04 },
  },
  // cost to reach Lv N (index = target level)
  cost: {
    2: { sk: 1, gold: 200, mat: SKILL_MATERIAL, n: 1 },
    3: { sk: 1, gold: 500, mat: SKILL_MATERIAL, n: 2 },
    4: { sk: 2, gold: 1000, mat: SKILL_MATERIAL, n: 3 },
    5: { sk: 2, gold: 2000, mat: SKILL_MATERIAL, n: 5 },
  },
};

/** Cost to go from `lv` to lv+1 (null at max / not upgradable). */
export function upgradeCostFor(slot, lv) {
  if (!UPGRADABLE.includes(slot)) return null;
  return SKILL_UPGRADE.cost[(lv | 0) + 1] || null;
}
/** Multiplier of a skill at level lv: kind 'dmg' (x damage), 'cd' (x cooldown / attack interval), 'charge' (x ult gain).
 *  Ignores the flag (pure math); skillLvMul() is the flag-aware version. */
export function lvMul(slot, lv, kind = 'dmg') {
  const P = SKILL_UPGRADE.per[slot], n = Math.max(0, Math.min(SKILL_UPGRADE.maxLv, lv | 0) - 1);
  if (!P || !n || !P[kind]) return 1;
  return kind === 'cd' ? Math.max(0.1, 1 - P[kind] * n) : 1 + P[kind] * n;
}
/** Flag-aware multiplier for a level map {basic: 3, ...} (a build's skillLv). 1 while upgrades are disabled. */
export function skillLvMul(lvMap, slot, kind = 'dmg') {
  if (!skillUpgradesOn() || !lvMap) return 1;
  return lvMul(slot, lvMap[slot] || 1, kind);
}
/** Next-level bonus lines ("+8% damage", "-4% cooldown") of one level step. */
export function bonusLines(slot) {
  const P = SKILL_UPGRADE.per[slot];
  if (!P) return [];
  const out = [];
  if (P.dmg) out.push(`+${Math.round(P.dmg * 100)}% damage`);
  if (P.cd) out.push(`-${Math.round(P.cd * 100)}% ${slot === 'basic' ? 'attack interval' : 'cooldown'}`);
  if (P.charge) out.push(`+${Math.round(P.charge * 100)}% ult charge`);
  return out;
}

// ------------------------------------------------------------------ combat: scaled stat blocks
/** Damage keys of hero.stats blocks (dmg, burnDps, slamDmg, tickDmg, venom ...). */
export const DMG_KEY = /(^dmg$|Dmg$|^dps$|Dps$|^venom$)/;
/** Fractional "+X % damage" buffs stored under `dmg` (Blood Rage 0.25, Vanish 0.4, Drunken Fury 0.5). */
const isBuffFrac = (k, v) => k === 'dmg' && v > 0 && v < 1;
/** Copy of a stats block with every damage number x m (buff fractions: (1+v) x m - 1). */
export function scaleBlock(block, m) {
  if (!block || m === 1) return block;
  const o = {};
  for (const [k, v] of Object.entries(block)) {
    if (typeof v === 'number' && DMG_KEY.test(k)) o[k] = isBuffFrac(k, v) ? Math.round(((1 + v) * m - 1) * 1000) / 1000 : v * m;
    else o[k] = v;
  }
  return o;
}
/** Per-player stats (hero.stats with upgraded damage) or null when nothing changes (disabled / all Lv 1). */
export function skillStatsFor(hero, lvMap) {
  if (!hero || !hero.stats || !lvMap || !skillUpgradesOn()) return null;
  let changed = false;
  const out = Object.assign({}, hero.stats);
  for (const s of UPGRADABLE) {
    const m = skillLvMul(lvMap, s, 'dmg');
    if (m !== 1 && hero.stats[s]) { out[s] = scaleBlock(hero.stats[s], m); changed = true; }
  }
  return changed ? out : null;
}

// ------------------------------------------------------------------ UI: skill list + readable numbers
/** The 4 skills of a hero: [{id, slot, type, name, desc, icon, stats, cd}] (stats = raw numbers block). */
export function heroSkills(heroId) {
  const h = HEROES[heroId];
  if (!h) return [];
  const st = h.stats || {};
  const tr = h.trait || {};
  return [
    { id: 'basic', slot: 'basic', name: h.basicName || 'Attack', desc: h.basicDesc || '', icon: null, stats: st.basic || {} },
    { id: 'skill', slot: 'skill', name: h.skillName || 'Skill', desc: h.skillDesc || '', icon: (h.icons && h.icons.skill) || null, stats: st.skill || {}, cd: h.skillCd || (st.skill && st.skill.cd) || 6 },
    { id: 'ult', slot: 'ult', name: h.ultName || 'Ultimate', desc: h.ultDesc || '', icon: (h.icons && h.icons.ult) || null, stats: st.ult || {} },
    { id: 'trait', slot: 'trait', name: tr.name || 'Passive', desc: tr.desc || '', icon: null, stats: h.companion ? petStats(h.companion) : Object.fromEntries(Object.entries(tr).filter(([, v]) => typeof v === 'number')) },
  ].map((s) => Object.assign(s, { type: SKILL_TYPES[s.slot] }));
}

/** A pet hero's passive = the pet (user 2026-10-25: "สกิลติดตัว สัตว์เลี้ยงควรจะบอกว่า ดาเมจตัวนี้เท่าไหร่และมันทำอะไรได้บ้าง"): its hit
 *  (def dmg x ENEMY_SCALE, then - the target's Armor + 1..50 like every hit, combat.js opts.pet), how often / how far it attacks,
 *  its stun move (<name>Cd / <name>R / <name>Stun), how much of the owner's damage it takes and its HP / come-back time. */
function petStats(c) {
  const o = { petDmg: Math.round((c.dmg || 0) * ENEMY_SCALE), rate: c.rate, range: c.range };
  if (c.perStr) o.petPerStr = +(c.perStr * ENEMY_SCALE).toFixed(1);   // C097 Jinbao: + perStr x the owner's STR (x ENEMY_SCALE like petDmg)
  const mv = Object.keys(c).find((k) => /^[a-z]+Cd$/.test(k) && k !== 'guardCd'), m = mv && mv.slice(0, -2);
  if (m) { o.petMoveCd = c[mv]; if (c[m + 'R']) o.petMoveR = c[m + 'R']; if (c[m + 'Stun']) o.stun = c[m + 'Stun']; }
  if (c.share) o.petShare = c.share;
  if (c.guardShare) { o.petGuard = c.guardShare; if (c.guardBelow) o.petGuardBelow = c.guardBelow; }
  if (c.hpMul) o.petHp = c.hpMul;
  if (c.respawn) o.petBack = c.respawn;
  if (c.armor) o.petArmor = c.armor;   // C097 Jinbao: owner ARMOR + while the pet is awake (physical only)
  return o;
}

// label, format: 'n' number, 's' seconds, 'px', '%' fraction -> percent, 'x' multiplier, 'deg', '/s'
const L = {
  petDmg: ['Pet damage (- Armor, +1~50)', 'n'], petMoveCd: ['Stun move every', 's'], petMoveR: ['Stun move radius', 'px'],
  petShare: ['Takes owner damage', '%'], petGuard: ['Guard: takes owner damage', '%'], petGuardBelow: ['Guard when owner HP below', '%'],
  petHp: ['Pet HP (of owner)', '%'], petBack: ['Back after knocked out', 's'],
  petPerStr: ['Pet damage per owner STR', 'n'], petArmor: ['Owner Armor + (physical, pet awake)', 'n'],
  dmg: ['Damage', 'n'], cd: ['Cooldown', 's'], rate: ['Attack interval', 's'], range: ['Range', 'px'], r: ['Radius', 'px'],
  arc: ['Arc', 'deg'], dist: ['Dash distance', 'px'], dur: ['Duration', 's'], stun: ['Stun', 's'], tick: ['Tick every', 's'],
  knockback: ['Knockback', 'n'], speed: ['Move speed', '+%'], count: ['Count', 'n'], spread: ['Spread', 'deg'],
  area: ['Area', 'px'], burnDps: ['Burn', '/s'], burnDur: ['Burn time', 's'], pierce: ['Pierce', 'n'], homing: ['Homing', 'n'],
  heal: ['Heal', 'n'], hps: ['Heal per second', '/s'], slow: ['Slow', '%'], freeze: ['Freeze', 's'], chill: ['Chill', 's'],
  chillChance: ['Chill chance', '%'], aspd: ['Attack speed', '+%'], spd: ['Move speed', '+%'], buff: ['Damage buff', '+%'],
  buffDur: ['Buff time', 's'], waves: ['Waves', 'n'], dr: ['Damage taken', 'x'], sanity: ['Courage', 'n'], steal: ['Lifesteal', '%'],
  slamDmg: ['Slam damage', 'n'], slamR: ['Slam radius', 'px'], groundDps: ['Ground damage', '/s'], groundDur: ['Ground time', 's'],
  blastDmg: ['Blast damage', 'n'], blastR: ['Blast radius', 'px'], blastArc: ['Blast arc', 'deg'], width: ['Width', 'px'],
  len: ['Length', 'px'], hits: ['Hits', 'n'], shots: ['Shots', 'n'], fireDps: ['Fire damage', '/s'], fireDur: ['Fire time', 's'],
  fuse: ['Fuse', 's'], splashR: ['Splash radius', 'px'], tickDmg: ['Tick damage', 'n'], slashDmg: ['Slash damage', 'n'],
  venom: ['Venom', '/s'], venomDur: ['Venom time', 's'], healNow: ['Instant heal', '%'], healOver: ['Heal over time', '%'],
  shield: ['Shield', '%'], shieldDur: ['Shield time', 's'], reach: ['Cast reach', 'px'], hitR: ['Hit radius', 'px'],
  fieldDps: ['Field damage', '/s'], fieldDur: ['Field time', 's'], trailDps: ['Trail damage', '/s'], bounce: ['Ricochet', '%'],
  crit: ['Crit chance', '+%'], regen: ['Regen per second', '%'], takenMul: ['Damage taken', 'x'], per: ['Per hit', '%'],
  max: ['Max', '%'], every: ['Every', 'n'], splash: ['Splash', '%'], still: ['Stand still', 's'], below: ['Below HP', '%'],
  critHeal: ['Heal on crit', '%'], burnMul: ['Burn damage', 'x'], slowDur: ['Slow time', 's'], keep: ['Lasts', 's'],
  poisonDps: ['Poison', '/s'], poisonDur: ['Poison time', 's'], stars: ['Stars', 'n'], scale: ['Size', 'x'], volleys: ['Volleys', 'n'],
  stunChance: ['Stun chance', '%'], thrustDmg: ['Thrust damage', 'n'], thrustR: ['Thrust range', 'px'], thrustArc: ['Thrust arc', 'deg'],
  finalDmg: ['Final sweep damage', 'n'], finalR: ['Final sweep radius', 'px'],
  waveDmg: ['Light wave damage', 'n'], shieldHp: ['Ally shield', 'n'], shatterDmg: ['Shatter damage', 'n'], shatterR: ['Shatter radius', 'px'],   // Bram (Sunburst Bash / Aegis of Dawn)
  dragons: ['Dragons', 'n'], matkDmg: ['Storm damage', 'matk'], miss: ['Enemy miss chance', '%'], cdMul: ['Skill cooldown', 'x'],
  horses: ['Horses', 'n'], gallop: ['Gallop speed', 'px/s'], sweepArc: ['Mounted sweep arc', 'deg'], sweepRange: ['Mounted sweep range', 'px'], sweepMul: ['Mounted damage', 'x'],
  trampleDmg: ['Trample damage', 'n'], trampleR: ['Trample radius', 'px'], trampleCd: ['Trample each foe every', 's'], trampleKnock: ['Trample knockback', 'n'],
  roarDmg: ['Roar damage', 'n'], roarR: ['Roar radius', 'px'], terror: ['Terrify', 's'], bossStagger: ['Boss stagger', 's'],
  dmgDown: ['Enemy damage down', '%'], weakDur: ['Damage-down time', 's'],
  fear: ['Terrify', 's'], darkDps: ['Darkness', '/s'], darkDur: ['Darkness time', 's'], bossStun: ['Boss stun', 's'], dmgMul: ['Mounted damage', 'x'],   // Lu Bu
  root: ['Root', 's'], invuln: ['Untouchable', 's'],   // V10 Pang Tong (chains / Phoenix Rebirth)
  sealDmg: ['Seal damage', 'n'], wardDur: ['Ward Dur', 's'],   // V10 elves (Sumi's scroll seal; ward time in seconds)
  push: ['Push distance', 'px'], rollLen: ['Roll distance', 'px'], rollDur: ['Roll time', 's'], rollDmg: ['Roll damage', 'n'],   // V10 Invo (crescent push, rolling meteor)
  spikeDmg: ['Ice spike damage', 'n'],   // V10 Zenvoker (Glacial Sanctum)
  whirls: ['Whirls', 'n'], ringDmg: ['Shockwave damage', 'n'], ringR: ['Shockwave radius', 'px'], buffR: ['Rally radius', 'px'], heavyMul: ['Heavy cut damage', 'x'],   // V10 Brynn
  bolts: ['Bolts', 'n'], chainMul: ['Chain damage', '%'], chainR: ['Chain radius', 'px'],
  perStack: ['Damage per poison stack', '+%'], stacksPer: ['Poison stacks per hit', 'n'], maxStacks: ['Max Stacks', 'n'], stackDmg: ['Burst damage per stack', 'n'],   // V10 Ayame
  pierceMul: ['Pierce damage', '%'], chargeMul: ['Charged bolt damage', 'x'],   // V10 Tobin
  share: ['Damage Kuri takes', '%'], hpMul: ['Kuri HP (of his max HP)', '%'], respawn: ['Kuri back after', 's'], fruits: ['Fruits', 'n'], pickHeal: ['Fruit pickup heal', '%'], pickR: ['Pickup radius', 'px'], hpsPct: ['Heal per second (max HP)', '%'],   // V10 Barley
  turretHp: ['Turret HP (of his max HP)', '%'], ocDur: ['Overcharge time', 's'], ocRate: ['Overcharge fire rate', 'x'], lostCd: ['Cooldown if destroyed', 'x'],   // V10 Tobin's owl
  defBuff: ['DEF / M.DEF', '+%'], linger: ['Lasts after leaving', 's'], tofuShare: ['Damage Tofu takes', '%'], guardShare: ['Damage Tofu takes on guard', '%'], guardDur: ['Guard time', 's'], tofuBack: ['Tofu back after', 's'],   // V10 Nils   // V10 Raija
  opener: ['Opener bonus damage', '+%'], critDmg: ['Crit damage', '+%'], refund: ['Cooldown back on opener', 's'],   // V10 Oren
  flight: ['Flight time', 's'], pulses: ['Pulses', 'n'], pulseEvery: ['Pulse every', 's'], maxGleam: ['Max Gleam stacks', 'n'], gleamDmg: ['Damage per Gleam', '+%'],   // V10 Aurel
  immuneT: ['CC immunity', 's'], haste: ['Cooldown speed', '+%'], energy: ['Ult energy to allies', 'n'], energyPer: ['Energy per freed ally', 'n'], breakR: ['Breaks beyond', 'px'], dmgCut: ['Damage reduction', '%'], saveHeal: ['Second chance HP', '%'], bonus: ['Heal bonus', '+%'],   // V10 Corin / Celine
  healPct: ['Heal per tick (max HP)', '%'], base: ['Base damage', 'n'], perStr: ['Damage per STR', 'n'], cut: ['Damage taken', '-%'],   // Swordman
  luk: ['Luck (LUK)', '+n'], atk: ['Attack (ATK)', '+%'], doubleChance: ['Double attack chance', '%'], lucky: ['Dodge (LUCKY)', '+n'],   // THIEF
  meteors: ['Meteors', 'n'], stagger: ['Meteor gap', 's'], patchR: ['Fire patch radius', 'px'], patchDur: ['Fire patch time', 's'], patchTick: ['Fire patch tick', 's'], patchDmg: ['Fire patch damage', 'n'], tickDmg: ['Damage per second frozen', 'n'],   // MAGE
  aimR: ['Aim pick radius', 'px'], healBase: ['Base heal', 'n'], selfMul: ['Heal on yourself', 'x'], perInt: ['Heal per INT', 'n'], patk: ['Physical damage', '+%'], healPerInt: ['Heal per INT (ult)', 'n'], def: ['DEF / M.DEF', '+%'], rangeMul: ['Range', 'x'], far: ['Farther than', 'px'], dazeChance: ['Daze chance', '%'], daze: ['Daze', 's'], snackHeal: ['Heal (max HP)', '%'], pupShare: ['Damage the pup takes', '%'], yipCd: ['Yip every', 's'],   // ACOLYTE job
  taunt: ['Taunt', 's'], bossTaunt: ['Boss taunt', 's'], shieldPct: ['Valor Shield (max HP)', '%'], absorbMul: ['Burst bonus from absorbed damage', '%'], bonusCap: ['Max burst bonus', 'n'],   // Odo
  n: ['Count', 'n'], splashMul: ['Splash damage', '%'], lureR: ['Lure radius', 'px'],   // Nell
  pdef: ['Physical DEF', '+%'], targets: ['Targets', 'n'], perDef: ['Damage per DEF', 'n'], bounceR: ['Bounce radius', 'px'], freezeChance: ['Freeze chance', '%'], stormDmg: ['Storm damage per tick', 'n'],   // Tie Ping + Xue Ming
};
/** Timing / presentation keys never shown to players. */
const HIDE = new Set(['tel', 'draw', 'sail', 'life', 'hover', 'fall', 'drop', 'rise', 'throwT', 'dashT', 'hopT', 'arm', 'start', 'store',
  'search', 'place', 'over', 'glow', 'r0', 'r1', 'behind', 'gap', 'flight', 'delay', 'leap', 'moveMul', 'pull', 'recoil', 'recoilT',
  'drink', 'air', 'scatter', 'coins', 'cloneDelay', 'stagger', 'fallAt', 'hold', 'allyW', 'trailW', 'bloomW', 'countMax', 'immune', 'scale', 'warp', 'lift', 'horseH', 'horseX', 'turn', 'turnUp', 'unroll', 'wave', 'hitCd']);
const human = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).replace(/\bR\b/, 'radius').replace(/ Dmg$/, ' damage').replace(/ Dps$/, ' damage/s');
const num = (v) => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(Math.round(v * 100) / 100));
/** One stat as display text: {key, label, value, dmg (true = scales with upgrades)}. */
export function fmtStat(key, v, slot) {
  if (typeof v === 'boolean') return { key, label: (L[key] && L[key][0]) || human(key), value: v ? 'Yes' : 'No', dmg: false };
  const [label, f] = L[key] || [human(key), /Dmg$|Dps$/.test(key) ? (key.endsWith('Dps') ? '/s' : 'n') : 'n'];
  let s;
  if (key === 'heal' && v > 0 && v < 1) return { key, label: 'Heal', value: `${Math.round(v * 100)}% max HP`, dmg: false };
  if (slot === 'ult' && key === 'dmg' && v > 0 && v < 1) return { key, label: 'Damage buff', value: `+${Math.round(v * 100)}%`, dmg: true };
  switch (f) {
    case 's': s = `${num(v)} s`; break;
    case 'px': s = `${num(v)} px`; break;
    case 'px/s': s = `${num(v)} px/s`; break;
    case 'deg': s = `${num(v)}°`; break;
    case '/s': s = `${num(v)}/s`; break;
    case '%': s = `${Math.round(v * 100)}%`; break;
    case '+%': s = `+${Math.round(v * 100)}%`; break;
    case '-%': s = `-${Math.round(v * 100)}%`; break;
    case '+n': s = `+${num(v)}`; break;
    case 'x': s = `x${num(v)}`; break;
    case 'matk': s = `${Math.round(v * 100)}% M.ATK`; break;   // V10 Zhuge Liang's storm (x his M.ATK, ignores DEF)
    default: s = num(v);
  }
  return { key, label, value: s, dmg: DMG_KEY.test(key) };
}
/** Display rows for a skill (damage first, then cooldown, then the rest), at upgrade level lv (damage x lvMul). */
export function skillRows(skill, lv = 1, opts = {}) {
  const st = skill.stats || {}, rows = [];
  const m = opts.forceMul != null ? opts.forceMul : lvMul(skill.slot, lv, 'dmg');
  const cdm = lvMul(skill.slot, lv, 'cd');
  const keys = Object.keys(st).filter((k) => !HIDE.has(k) && !(k === 'speed' && st[k] >= 5));   // speed >= 5 = projectile speed (noise)
  const order = (k) => (DMG_KEY.test(k) ? 0 : k === 'cd' || k === 'rate' ? 1 : 2);
  keys.sort((a, b) => order(a) - order(b));
  for (const k of keys) {
    let v = st[k];
    if (typeof v === 'number' && DMG_KEY.test(k) && skill.slot !== 'trait') v = scaleBlock({ [k]: v }, m)[k];
    if (typeof v === 'number' && (k === 'cd' || (k === 'rate' && skill.slot === 'basic'))) v = v * cdm;
    if (typeof v !== 'number' && typeof v !== 'boolean') continue;
    rows.push(fmtStat(k, v, skill.slot));
  }
  if (skill.slot === 'skill' && !('cd' in st) && skill.cd) rows.splice(0, 0, fmtStat('cd', skill.cd * cdm, 'skill'));
  if (skill.slot === 'ult') rows.push({ key: 'energy', label: 'Charge', value: '100 energy', dmg: false });
  return rows;
}
