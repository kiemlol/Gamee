// HUNT BOOK minions + what they drop, read from the real levels and the real drop rolls: each roll function is sampled and cached, so the book never promises a drop the game cannot give.
// Used by the screen only (imports game/march.js).
import { HB_BY_BOSS } from '../data/hunt_book.js';
import { miniPower } from './mini_hunt.js';
import { MARCH_LEVELS, bossPower } from './march.js';
import { ALL_ENEMIES, ENEMY_TUNING } from '../data/enemies.js';
import { KITS } from './bosses_kits.js';
import { SIG } from './boss_signatures.js';
import { MOVE_TH, moveFacts, SIG_SHAPE } from '../data/hunt_book_moves.js';
import { EX_MATS } from '../data/exp_items.js';
import { itemIcon, itemName } from '../data/items.js';
import { GAME_RULES, DIFFICULTY, bossHpMul, ENEMY_SCALE, V3 } from '../data/config.js';
import { tr } from '../core/i18n.js';
import { YT_MAIN_MUL } from '../data/yt_items.js';
import { rollDrops, HUNTS, huntItem } from './qilin_hunt.js';
import { rollPandaDrops, rollTigerDrops, rollDragonDrops, rollFishDrops, rollWhaleDrops, rollJellyDrops, rollNewBossDrops } from './panda_event.js';

const SAMPLES = 400;
const kindOf = (def) => (def.boss ? 'boss' : def.elite ? 'elite' : 'minion');
const evRate = () => (GAME_RULES.eventDropRate == null ? 0.5 : GAME_RULES.eventDropRate);
const mainName = (id) => (EX_MATS[id] || {}).th || tr(itemName(id));
/** The level this boss leads (its main fight). */
function levelOf(row) {
  const w = row.where;
  if (w.kind === 'event') return w.id === 'panda' ? 'pe17' : w.id === 'tiger' ? 'te17' : w.id === 'fish' ? 'fe17' : w.id === 'whale' ? 'we17' : w.id === 'jelly' ? 'je17' : 'qe1';
  return w.level;   // the dragons: their own dh_ level
}
function rollerOf(row, def) {
  const w = row.where;
  if (row.tab === 'new') return { fn: () => rollNewBossDrops(kindOf(def)), k: evRate(), icon: itemIcon, name: mainName };
  if (w.kind === 'hunt') return { fn: () => rollDragonDrops(kindOf(def)), k: evRate(), icon: itemIcon, name: mainName };
  if (w.id === 'panda') return { fn: () => rollPandaDrops(kindOf(def)), k: evRate(), icon: itemIcon, name: mainName };
  if (w.id === 'tiger') return { fn: () => rollTigerDrops(kindOf(def)), k: evRate(), icon: itemIcon, name: mainName };
  if (w.id === 'fish') return { fn: () => rollFishDrops(kindOf(def)), k: evRate(), icon: itemIcon, name: mainName };
  if (w.id === 'whale') return { fn: () => rollWhaleDrops(kindOf(def)), k: evRate(), icon: itemIcon, name: mainName };
  if (w.id === 'jelly') return { fn: () => rollJellyDrops(kindOf(def)), k: evRate(), icon: itemIcon, name: mainName };
  return { fn: () => rollDrops(def, 'qilin', 0, YT_MAIN_MUL), k: evRate(), icon: HUNTS.qilin.icon, name: (id) => (huntItem('qilin', id) || {}).th || mainName(id) };
}
const BD = new Map();
/** What the boss itself drops (the real roll, sampled): [{id, icon, name, chance}]. A count cut by the event rate still pays when it stays at 1 or more, the boss part is never cut. */
export function hbBossDrops(boss) {
  if (BD.has(boss)) return BD.get(boss);
  const row = HB_BY_BOSS[boss], def = ALL_ENEMIES[boss], R = rollerOf(row, def), sum = {};
  for (let i = 0; i < SAMPLES; i++) for (const [id, n] of R.fn()) { const k = (EX_MATS[id] && EX_MATS[id].boss) ? 1 : R.k; sum[id] = (sum[id] || 0) + Math.min(1, (n || 1) * k); }
  const out = Object.keys(sum).map((id) => ({ id, icon: R.icon(id), name: R.name(id), chance: sum[id] / SAMPLES })).sort((a, b) => b.chance - a.chance);
  BD.set(boss, out); return out;
}
/** The boss's real moves: its signature (event fights) first, then its kit. [{id, th, facts, power, sig}] */
export function hbMoves(boss) {
  const def = ALL_ENEMIES[boss], kit = KITS[boss] || KITS[def.kitOf], out = [], S = SIG[boss], A = def.attacks || {};
  if (S) out.push({ id: 'signature', th: S.th, sig: true, power: Math.round(def.dmg * S.k), facts: `${SIG_SHAPE[S.shape][0]} · ทุก ${S.cd} วิ · เฉพาะอีเวนต์` });
  for (const a of (kit && kit.attacks) || []) { if (a.id === 'signature') continue; const n = A[a.id]; out.push({ id: a.id, th: (/^nb_/.test(boss) && n && n.label && n.label.replace(/!+$/, '')) || MOVE_TH[a.id] || a.id, power: n && n.dmg, facts: moveFacts(a.id, n) }); }
  return out;
}
export const hbTip = (boss) => (SIG[boss] ? SIG_SHAPE[SIG[boss].shape][1] : '');
/** HP of the boss in its own fight with an army of nP generals of average level lvl, the formula of game/march.js + game/enemy.js + game/modifiers.js. */
export function hbBossHp(boss, nP = 1, lvl = 1) {
  if (/^nb_/.test(boss)) return Math.round(ALL_ENEMIES[boss].hp * DIFFICULTY.normal.hp * miniPower(boss, lvl, nP).hp * ENEMY_TUNING.bossHp * ENEMY_SCALE);   // lvl = the main character's level here
  const row = HB_BY_BOSS[boss], def = ALL_ENEMIES[boss], L = MARCH_LEVELS[levelOf(row)] || {}, ev = row.where.kind === 'event' ? (GAME_RULES.eventBossHpMul == null ? 1 : GAME_RULES.eventBossHpMul) : 1;
  return Math.round(def.hp * DIFFICULTY.normal.hp * bossHpMul(nP) * bossPower(L) * (L.hpBoost || 1) * (L.bossHpK || 1) * ev * (1 + V3.lvlHp * (lvl - 1)) * ENEMY_TUNING.bossHp * ENEMY_SCALE);
}
const CACHE = new Map();
/** -> [{id, def, drops: [{id, icon, name, chance}]}] for the boss's minions, best drops first. */
export function hbFoes(boss) {
  if (CACHE.has(boss)) return CACHE.get(boss);
  const row = HB_BY_BOSS[boss], lvId = row && levelOf(row), L = lvId && MARCH_LEVELS[lvId], ids = new Set();
  for (const s of (L && L.stages) || []) for (const w of s.waves || []) Object.keys(w).forEach((k) => ids.add(k));
  const out = [];
  for (const id of ids) {
    const def = ALL_ENEMIES[id]; if (!def || def.boss) continue;
    const R = rollerOf(row, def), hit = {};
    for (let i = 0; i < SAMPLES; i++) for (const did of new Set(R.fn().map((d) => d[0]))) hit[did] = (hit[did] || 0) + 1;
    out.push({ id, def, drops: Object.keys(hit).map((d) => ({ id: d, icon: R.icon(d), name: R.name(d), chance: (hit[d] / SAMPLES) * R.k })).sort((a, b) => b.chance - a.chance) });
  }
  out.sort((a, b) => (a.def.elite ? 1 : 0) - (b.def.elite ? 1 : 0));
  CACHE.set(boss, out);
  return out;
}
