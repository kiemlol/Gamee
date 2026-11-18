// EXPLORE v2 monsters (docs/ARCH.md §21): gloom-touched wildlife, a ruin guardian, a gloom caster and the chapter boss.
// Same pattern as the mission modes (game/modes/monsters.js): registered at run time into data/enemies.js ALL_ENEMIES
// (never ENEMIES, so biome pools / the Codex stay untouched). Each def CLONES an existing monster (its AI + numbers) and
// overrides look / name / stats, so no new AI code is needed; the boss reuses the Cinder Drake attack kit.
// Art: enemies/<id>_0..3 (idle, walk, wind-up, attack) and bosses/gloom_drake_0..3 (Codex sheets, prompts in
// assets/src/prompts_explore/); missing art falls back to the cloned monster's frames with a violet tint.
// V9 (docs/STORY_V9.md §9, §11e): the 36 + 2 story monsters of Explore Volumes 2-4 (game/explore_monsters_v9.js) are
// merged in. Registrar fields: kind 'enemies' | 'bosses' | 'minions', kit (boss kit alias), attacks (deep-merged into the
// cloned attacks: summon pools), minions ({void_crystal: 'ink_pot'}: summoned minion swap, read by the boss kits),
// sticker (def.phase2Sticker: the kits' phase-2 sticker), vol (VOL_SCALE in rooms + gearMax 'rare' for non-bosses).
import { ALL_ENEMIES } from '../data/enemies.js';
import { assets } from '../core/assets.js';
import { KITS } from './bosses_kits.js';
import { KITS_V2 } from './bosses_v2.js';
import { KITS_V3 } from './bosses_v3.js';
import { EXPLORE_MONSTERS_V9 } from './explore_monsters_v9.js';

/** id -> {base: cloned monster id, kind: 'enemies'|'bosses', over: overrides}. */
export const EXPLORE_MONSTERS = {
  gloom_wolf: {
    base: 'frost_wolf', kind: 'enemies',
    over: { name: 'Gloomfang Wolf', hp: 40, dmg: 12, chill: 0, blood: '#6b3ab0', death: 'smoke', glow: '#9b6bff', glowR: 80, tint: '#5a2a9a' },
  },
  bramble_boar: {
    base: 'obsidian_beetle', kind: 'enemies',
    over: { name: 'Bramble Boar', hp: 76, speed: 118, dmg: 15, blood: '#7a4a2a', death: 'goo', tint: '#6a5a2a' },
  },
  ruin_guardian: {
    base: 'cursed_knight', kind: 'enemies',
    over: { name: 'Sunstone Guardian', subtitle: 'Keeper of the Sun Temple', hp: 420, dmg: 15, dashDmg: 22, blood: '#e0c080', death: 'rock', glow: '#ffd23f', glowR: 160, tint: '#c8a050', elite: true },
  },
  gloom_shaman: {
    base: 'skeleton_mage', kind: 'enemies',
    over: { name: 'Gloom Shaman', hp: 36, dmg: 11, orbSpeed: 280, blood: '#6aa832', death: 'smoke', glow: '#9b6bff', glowR: 140, tint: '#5a2a9a' },
  },
  gloom_drake: {
    base: 'cinder_drake', kind: 'bosses', kit: 'cinder_drake',
    over: { name: 'Morrowmaw the Gloomheart Drake', subtitle: 'Heart of the Maw', hp: 3000, aura: '#9b6bff', blood: '#7a3ad0', tint: '#5a2a9a' },
  },
  // ---------------------------------------------------------------- V8 Hero Tales (data/explore_heroes.js ARCS)
  // Rook's pirate crew + Morgash's Shadow Clan: own Codex sheets enemies/<id>_0..3 (prompts assets/src/prompts_v8/story_mon_*)
  pirate_deckhand: {
    base: 'goblin_grunt', kind: 'enemies',
    over: { name: 'Pirate Deckhand', hp: 34, dmg: 9, speed: 150, height: 104, blood: '#c03030', death: 'smoke', tint: '#3a5aa0' },
  },
  pirate_gunner: {
    base: 'goblin_archer', kind: 'enemies',
    over: { name: 'Pirate Gunner', hp: 26, dmg: 9, projSpeed: 780, arrowColor: '#ffd890', height: 104, blood: '#c03030', death: 'smoke', tint: '#2a6a4a' },
  },
  shadow_orc: {
    base: 'goblin_grunt', kind: 'enemies',
    over: { name: 'Shadow Clan Orc', hp: 56, dmg: 12, speed: 132, r: 26, height: 116, blood: '#3a4a7a', death: 'smoke', glow: '#5a7aff', glowR: 70, tint: '#2a3a6a' },
  },
  // Elites drawn with a HERO's frames (heroes/<id>_0..3 = idle, move, wind-up, strike, like monster sheets); `sprite` +
  // `alt` (the brief's source skin) are tried in order, else the cloned monster's art with a tint.
  // Heights x the old costume scale (skin promotion 2026-10-19: rook r10 x0.862, morgash w10 x0.978 became the base
  // art, which is no longer shrunk by assets.skinK) -> same on-screen size as before.
  rook_captain: {
    base: 'cursed_knight', kind: 'enemies', sprite: 'heroes/rook', alt: 'heroes/skins/bram_pirate',
    over: { name: 'Captain Rook', subtitle: 'The Sea Fox of the Seven Puddles', hp: 380, dmg: 13, dashDmg: 18, r: 34, height: 134.5, blood: '#c03030', death: 'smoke', glow: '#ffb070', glowR: 110, tint: '#a03020' },
  },
  morgash_duel1: {
    base: 'goblin_brute', kind: 'enemies', sprite: 'heroes/morgash', alt: 'heroes/skins/brakka_shadow',
    over: { name: 'Morgash', subtitle: 'Shadow Clan · Duel 1 of 3', hp: 460, dmg: 18, swingDmg: 12, chargeDmg: 15, r: 36, height: 144.8, blood: '#3a4a7a', death: 'smoke', glow: '#5a7aff', glowR: 120, tint: '#2a3a6a' },
  },
  morgash_duel2: {
    base: 'goblin_brute', kind: 'enemies', sprite: 'heroes/morgash', alt: 'heroes/skins/brakka_shadow',
    over: { name: 'Morgash', subtitle: 'Shadow Clan · Duel 2 of 3', hp: 760, dmg: 22, swingDmg: 15, chargeDmg: 19, speed: 108, r: 37, height: 150.7, blood: '#3a4a7a', death: 'smoke', glow: '#5a7aff', glowR: 140, tint: '#2a3a6a' },
  },
  morgash_duel3: {
    base: 'goblin_brute', kind: 'enemies', sprite: 'heroes/morgash', alt: 'heroes/skins/brakka_shadow',
    over: { name: 'Morgash Unchained', subtitle: 'Shadow Clan · Duel 3 of 3', hp: 1150, dmg: 27, swingDmg: 18, chargeDmg: 24, speed: 116, slamEvery: 4, r: 38, height: 156.6, blood: '#3a4a7a', death: 'smoke', glow: '#7a9aff', glowR: 170, tint: '#2a3a6a' },
  },
  snuggles_yeti: {   // Nova's tale: the yeti who keeps everything that glows (frost troll art, renamed)
    base: 'frost_troll', kind: 'enemies',
    over: { name: 'Big Snuggles', subtitle: 'Keeper of Shiny Things', hp: 640, glow: '#bfe8ff', glowR: 150 },
  },
};
// V9 Volumes 2-4 (story-only; never in ENEMIES, so the Codex / biome pools / roguelite runs stay untouched)
Object.assign(EXPLORE_MONSTERS, EXPLORE_MONSTERS_V9);
export const EXPLORE_MONSTER_IDS = Object.keys(EXPLORE_MONSTERS);
/** V9: ids of the Volume 2-4 story monsters (+ the 2 minions). */
export const V9_MONSTER_IDS = Object.keys(EXPLORE_MONSTERS_V9);
/** V9: a Volume 2-4 story monster id (def.vol > 1). */
export function isV9Monster(id) { return !!(EXPLORE_MONSTERS_V9[id]); }

const clone = (o) => JSON.parse(JSON.stringify(o));
/** Deep-merge plain objects (arrays and scalars replace). */
function deepMerge(dst, src) {
  for (const k in src) {
    const v = src[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) deepMerge(dst[k], v);
    else dst[k] = v && typeof v === 'object' ? clone(v) : v;
  }
  return dst;
}
/** A boss attack kit by id (V2 / V3 kits are merged into KITS by bosses.js; read them directly so Node tools work too). */
const kitOf = (id) => (id && ((KITS && KITS[id]) || KITS_V2[id] || KITS_V3[id])) || null;
/** Is a sprite loaded? Static monsters (crystals, ink pots) use one image, the rest frames <id>_0..3. */
const hasArt = (s, stat) => !!s && assets.has(stat ? s : s + '_0');
/** Own art of a def, in order: V8 hero frames + their alt skin, then the def's sheet (<kind>/<id>, minions: over.sprite,
 *  static minions props/<id>). */
function artOf(m, id, base) {
  const own = (m.over && m.over.sprite) || (m.kind === 'minions' ? (base && base.static ? 'props/' : 'enemies/') + id : m.kind + '/' + id);
  return [m.sprite, m.alt, own].filter(Boolean);
}

let done = false;
/** Register the defs (with art fallbacks) + the boss kits. Cheap and idempotent; call before a room spawns them.
 *  (Re-runs while a stand-in is in use and its art has loaded since.) */
export function registerExploreMonsters(force = false) {
  if (done && !force && !EXPLORE_MONSTER_IDS.some((id) => {
    const d = ALL_ENEMIES[id], m = EXPLORE_MONSTERS[id];
    return d && d.standIn && artOf(m, id, ALL_ENEMIES[m.base]).some((s) => hasArt(s, d.static));
  })) return;
  for (const id in EXPLORE_MONSTERS) {
    const m = EXPLORE_MONSTERS[id], base = ALL_ENEMIES[m.base];
    if (!base || base.explore) continue;   // never clone a clone
    const d = Object.assign({}, base, m.over, { id, biome: 'explore', explore: true });
    if (base.attacks) d.attacks = clone(base.attacks);
    if (m.attacks) d.attacks = deepMerge(d.attacks || {}, m.attacks);   // V9: re-pointed summon pools
    const art = artOf(m, id, base);
    d.sprite = art.find((s) => hasArt(s, d.static)) || null;
    if (!d.sprite) { d.sprite = base.sprite; d.standIn = true; } else { delete d.tint; delete d.standIn; }
    d.boss = m.kind === 'bosses'; d.elite = !d.boss && !!d.elite;
    if (m.kind === 'minions') d.minion = true;
    if (m.minions) d.minions = Object.assign({}, m.minions);
    if (m.sticker) d.phase2Sticker = m.sticker;
    if (m.vol) { d.vol = m.vol; if (!d.boss) d.gearMax = 'rare'; }   // V9: Rare gear cap for normal / elite story rooms
    ALL_ENEMIES[id] = d;
    if (d.boss) { const k = kitOf(m.kit || m.base); if (k && KITS) KITS[id] = k; }   // KITS.<new> = KITS.<base>
  }
  done = true;
}
/** Display info for UI (fight card, codex-like strip): {id, name, sprite (frame 0 id), boss, elite}. */
export function monsterInfo(id) {
  registerExploreMonsters();
  const d = ALL_ENEMIES[id];
  if (!d) return null;
  return { id, name: d.name, sprite: d.static ? d.sprite : (d.sprite || 'enemies/' + id) + '_0', boss: !!d.boss, elite: !!d.elite, tint: d.standIn ? d.tint : null, height: d.height, vol: d.vol || 1 };
}
