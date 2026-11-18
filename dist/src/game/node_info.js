// Map MISSION panel info for a node (scenes/map.js drawPanel): which monsters this room really spawns, what it can
// really drop, and a 1-5 star difficulty. Mirrors the live rules - game/spawner.js (biome pool + column unlocks, night
// wisps, elites), game/objectives.js (room types: elite node = escort + elite, battle waves may add an elite from Act 2,
// boss node = the biome boss, treasure = a chest, no monsters) and data/items.rollRoomLoot + scenes/room.js (gear with
// the blue `_r` tier from the 2nd act, biome-flavoured materials, small consumables; bosses + Blacksmith scrolls and a
// Star Token). Mythic is never listed (items.MYTHIC_DROPS is off). Node-safe: plain data imports only.
//   nodeInfo(run, node) -> {monsters: [{id, name, sprite, kind: 'normal'|'elite'|'boss', tag}], drops: [{id, entry,
//   label, kind}], lootText, stars (1..5), threat, combat}
import { BIOMES } from '../data/biomes.js';
import { ENEMIES, BOSSES, BOSS_BY_BIOME } from '../data/enemies.js';
import { MATERIALS, EQUIPMENT, ROOM_DROPS, LOOT_RULES, STAR_ID, NO_OLD_GEAR, materialRarity, materialRollable, runDropRate } from '../data/items.js';   // runDropRate: Adventure drop rule
import { MONSTER_DROPS } from '../data/drops.js';

const WISP = 'shadow_wisp';
const COMBAT = new Set(['battle', 'survive', 'altar', 'elite', 'boss']);
const TYPE_STARS = { battle: 0, survive: 0.5, altar: 0.5, elite: 1.5, boss: 2, treasure: -1, event: -0.5, rest: -2 };
const DIFF_STARS = { normal: 0, hard: 1, extreme: 2 };
export const THREAT = ['', 'Easy', 'Fair', 'Tough', 'Deadly', 'Brutal'];
const MAT_W = { common: 1, rare: 0.35, epic: 0.1, legendary: 0.025 };

/** 1..5 stars: act (1 per act) + room type + difficulty setting + curse level (hidden) + depth in the act + Wild Rift. */
export function nodeStars(run, n) {
  if (!n) return 1;
  const act = Math.max(0, Math.min(2, (run && run.act) || 0));
  let s = 1 + act + (TYPE_STARS[n.type] || 0) + (DIFF_STARS[run && run.difficulty] || 0);
  s += Math.min(1, ((run && run.nightmare) || 0) * 0.25) + Math.min(0.5, (n.col || 0) * 0.1) + (n.wild ? 0.5 : 0);
  return Math.max(1, Math.min(5, Math.round(s)));
}

const mon = (id, kind, tag) => {
  const d = (kind === 'boss' ? BOSSES[id] : ENEMIES[id]) || {};
  return { id, name: d.name || id, sprite: d.sprite || (kind === 'boss' ? 'bosses/' : 'enemies/') + id, kind, tag: tag || null };
};

/** Monsters the node's room spawns (same pool / unlock rules as Spawner). */
export function nodeMonsters(run, n) {
  if (!n || !COMBAT.has(n.type)) return [];
  const bid = n.wild || n.biome || 'forest', biome = BIOMES[bid] || BIOMES.forest;
  if (n.type === 'boss') {
    const id = n.bossId || BOSS_BY_BIOME[bid] || biome.boss;
    return BOSSES[id] ? [mon(id, 'boss')] : [];
  }
  const col = n.col || 0, src = biome.pool || {}, out = [];
  const ids = Object.keys(src).filter((id) => ENEMIES[id] && col >= ((biome.unlock && biome.unlock[id]) || 0));
  ids.sort((a, b) => (src[b] || 0) - (src[a] || 0));
  for (const id of ids) out.push(mon(id, 'normal', id === WISP ? 'night' : null));
  if (ENEMIES[WISP] && !ids.includes(WISP)) out.push(mon(WISP, 'normal', 'night'));   // wisps join every room at night
  const elites = (biome.elites || []).filter((id) => ENEMIES[id]);
  const eliteId = n.eliteId && ENEMIES[n.eliteId] ? n.eliteId : elites[0];
  if (n.type === 'elite' && eliteId) out.push(mon(eliteId, 'elite'));
  else if (n.type === 'battle' && (run && run.act) > 0 && eliteId) out.push(mon(eliteId, 'elite', 'rare'));   // last wave, 25 %
  return out;
}

/** Item kinds the node's won room can drop (rollRoomLoot + boss extras), as tile entries. */
export function nodeDrops(run, n) {
  if (!n || !(COMBAT.has(n.type) || n.type === 'treasure')) return [];
  const bid = n.wild || n.biome || 'forest', act = (run && run.act) || 0, out = [];
  // gear: themed base of the room's first monster (any slot can roll), blue `_r` twin from the 2nd act on
  const lead = nodeMonsters(run, n).find((m) => m.kind !== 'boss') || null;
  const showcase = (lead && MONSTER_DROPS[lead.id] && MONSTER_DROPS[lead.id].gear) || [];
  const base = showcase.find((g) => EQUIPMENT[g] && !EQUIPMENT[g].mythic) || null;   // (no 'sword' fallback: the old weapons were removed 2026-11-01)
  const rare = base && act >= LOOT_RULES.rareFromAct && EQUIPMENT[EQUIPMENT[base].upgrade] ? EQUIPMENT[base].upgrade : null;
  if (base) out.push({ id: base, entry: { base, rarity: 'common' }, label: 'Gear', kind: 'gear' });
  if (rare) out.push({ id: rare, entry: { base: rare, rarity: EQUIPMENT[rare].rarity || 'rare' }, label: 'Blue Gear', kind: 'gear' });
  // materials: the two likeliest biome-flavoured ones (x3 weight in their biomes)
  const mats = Object.keys(MATERIALS).filter((m) => materialRollable(m) && (MATERIALS[m].biomes || []).includes(bid))
    .sort((a, b) => (MAT_W[materialRarity(b)] || 1) - (MAT_W[materialRarity(a)] || 1));
  for (const m of mats.slice(0, 2)) out.push({ id: m, entry: { id: m, n: 1 }, label: MATERIALS[m].name, kind: 'material' });
  const sup = ROOM_DROPS.slice().sort((a, b) => b[1] - a[1])[0][0];
  out.push({ id: sup, entry: { id: sup, n: 1 }, label: 'Supplies', kind: 'consumable' });
  if (n.type === 'boss') {
    out.push({ id: STAR_ID, entry: { id: STAR_ID, n: 1 }, label: 'Star Token', kind: 'currency' });
    if (MATERIALS.anti_break_scroll) out.push({ id: 'anti_break_scroll', entry: { id: 'anti_break_scroll', n: 1 }, label: 'Scroll', kind: 'material' });
  }
  return out;
}

export function nodeInfo(run, n) {
  const stars = nodeStars(run, n);
  const combat = !!n && COMBAT.has(n.type);
  const monsters = nodeMonsters(run, n), drops = nodeDrops(run, n);
  // the Adventure item drop rule (config GAME_RULES.dropRate, items.rollRoomLoot ctx.rate) scales the room's drop chance
  const rate = runDropRate(run), fmt = (c) => { const p = c * 100; return (p >= 10 || Number.isInteger(p) ? Math.round(p) : Math.round(p * 10) / 10) + '%'; };
  // the REAL chance of at least 1 item (user 2026-11-06: the panel promised ~5x too much): under NO_OLD_GEAR a roll that
  // lands on the gear share (LOOT_RULES.equipShare) gives nothing, so each item roll only lands with chance s (items.rollRoomLoot)
  const s = NO_OLD_GEAR ? Math.max(0, 1 - LOOT_RULES.equipShare) : 1, P = LOOT_RULES.perRoom;
  const tre = rate, cmb = Math.min(1, LOOT_RULES.roomChance * rate);
  const treP = tre >= 1 ? 1 - (1 - s) * (1 - Math.min(1, tre - 1) * s) : tre * s;   // a chest: 1 roll (+ a 2nd at tre - 1)
  let cmbP = 0; for (let k = 1; k <= P; k++) cmbP += (1 - Math.pow(1 - s, k)) / P; cmbP *= cmb;   // 1..perRoom rolls, even odds
  const lootText = !n ? '' : n.type === 'treasure' ? (treP >= 1 ? (tre > 1 ? `1-2 items (${fmt((tre - 1) * s)} for a 2nd)` : '1 item guaranteed') : treP > 0 ? `${fmt(treP)} chance · 1${tre > 1 ? '-2' : ''} item${tre > 1 ? 's' : ''}` : 'No item drops')
    : combat ? (cmbP > 0 ? `${fmt(cmbP)} chance · 1-${P} items` : 'No item drops') : '';
  const empty = !n ? '' : n.type === 'treasure' ? 'No monsters - just a chest' : n.type === 'rest' ? 'Safe camp - no monsters' : n.type === 'event' ? 'A strange encounter...' : '';
  const noDrops = !n ? '' : n.type === 'rest' ? 'Heal + a boon instead' : n.type === 'event' ? 'A choice, not loot' : '';
  return { stars, threat: THREAT[stars], combat, monsters, drops, lootText, empty, noDrops };
}
