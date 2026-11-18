// V3 monster defenses (GDD_V3 §3). Pure data + one lookup. DEF blocks physical hero hits, MDEF magic ones.
// Values are the act-1 table (normal 0-3, elite 5-8, boss 8-14; armored = more DEF, ghosts/casters = more MDEF).
// combat.js scales them x act number (1, 2, 3, ...) and ramps them in with the party's average hero level
// (V3.defRamp in config.js), so a level-1 party hits exactly as hard as before V3.
// melee / ranged = damage type of the monster's close / distant hits ('physical' | 'magic'); elemental hit kinds
// (fire, ice, dark, holy, lightning, poison, ...) are always magic.
// Unknown ids (new monsters) fall back to tier defaults + name/ai heuristics, so every monster is covered.

export const MONSTER_DEF = {
  // MYTEAM WARLORDS - Yellow Turbans + Chapter 1 (2026-10-25, user: "เกราะศัตรูใช้ค่าไหน" -> "ทำต่อ"): own values on the battle-size
  // database scale (a level-1 hero hits ~15-30). Full value at stage 30 / party level 30 (combat.js monsterDef ramp).
  yt_spear: { def: 3, mdef: 1, ranged: 'physical' }, yt_archer: { def: 2, mdef: 1, ranged: 'physical' }, yt_raider: { def: 3, mdef: 1, ranged: 'physical' },
  yt_priest: { def: 1, mdef: 5, ranged: 'magic' }, yt_greatsword: { def: 4, mdef: 1 }, yt_shield: { def: 7, mdef: 2 }, yt_bomber: { def: 2, mdef: 2 },
  yt_brute: { def: 9, mdef: 3 }, yt_captain: { def: 8, mdef: 4 }, yt_sorcerer: { def: 3, mdef: 9, ranged: 'magic' }, yt_berserker: { def: 6, mdef: 3 },
  yt_general: { def: 10, mdef: 5 },
  ytz2_1: { def: 4, mdef: 2 }, ytz2_2: { def: 4, mdef: 2, ranged: 'physical' }, ytz2_3: { def: 3, mdef: 3 }, ytz2_4: { def: 10, mdef: 4 }, ytz2_5: { def: 6, mdef: 6 },
  ytzb_1: { def: 3, mdef: 1 }, ytzb_2: { def: 7, mdef: 2 }, ytzb_3: { def: 9, mdef: 4 },
  duel_liaohua: { def: 6, mdef: 5, ranged: 'physical' }, duel_guanhai: { def: 9, mdef: 4 }, duel_heyi: { def: 11, mdef: 6 }, duel_dengmao: { def: 6, mdef: 5, ranged: 'physical' },
  ch1_zhangliang: { def: 9, mdef: 8, ranged: 'physical' }, ch1_zhangbao: { def: 13, mdef: 7 }, ch1_zhangjiao: { def: 8, mdef: 14, ranged: 'magic' },
  yt_xuzhu: { def: 14, mdef: 6 },
  // forest
  goblin_grunt: { def: 2, mdef: 0 },
  goblin_archer: { def: 1, mdef: 1, ranged: 'physical' },
  goblin_shaman: { def: 0, mdef: 3, ranged: 'magic' },
  shadow_wisp: { def: 0, mdef: 3, melee: 'magic' },
  mushroom_bomber: { def: 1, mdef: 1 },
  goblin_brute: { def: 8, mdef: 4 },
  // castle
  skeleton_warrior: { def: 3, mdef: 1 },
  skeleton_archer: { def: 2, mdef: 1, ranged: 'physical' },
  skeleton_mage: { def: 1, mdef: 3, ranged: 'magic' },
  vampire_bat: { def: 0, mdef: 2 },
  cursed_knight: { def: 8, mdef: 5 },
  // rift
  void_imp: { def: 1, mdef: 3, ranged: 'magic' },
  shadow_hound: { def: 2, mdef: 1 },
  eye_watcher: { def: 0, mdef: 3, ranged: 'magic' },
  nightmare_reaper: { def: 5, mdef: 8, melee: 'magic' },
  void_crystal: { def: 3, mdef: 3, ranged: 'magic' },
  // snow
  frost_wolf: { def: 1, mdef: 1 },
  yeti_cub: { def: 3, mdef: 0, ranged: 'physical' },
  snow_shaman: { def: 0, mdef: 3, ranged: 'magic' },
  ice_wraith: { def: 0, mdef: 3, melee: 'magic', ranged: 'magic' },
  frost_troll: { def: 8, mdef: 5 },
  // desert
  sand_scorpion: { def: 3, mdef: 0 },
  mummy: { def: 1, mdef: 2 },
  dune_raider: { def: 2, mdef: 1, ranged: 'physical' },
  sand_worm: { def: 2, mdef: 2 },
  anubis_guard: { def: 7, mdef: 7 },
  // volcano
  fire_imp: { def: 0, mdef: 3, ranged: 'magic' },
  magma_slime: { def: 1, mdef: 2 },
  magma_slimelet: { def: 0, mdef: 1 },
  lava_salamander: { def: 2, mdef: 1, ranged: 'magic' },
  obsidian_beetle: { def: 3, mdef: 1 },
  lava_golem: { def: 8, mdef: 6 },
  // bosses
  goblin_king: { def: 10, mdef: 8 },
  bone_duke: { def: 11, mdef: 10, ranged: 'magic' },
  eclipse_colossus: { def: 14, mdef: 12, ranged: 'magic' },
  yeti_king: { def: 12, mdef: 9, ranged: 'physical' },
  scorpion_queen: { def: 13, mdef: 9, ranged: 'magic' },
  cinder_drake: { def: 10, mdef: 13, ranged: 'magic' },
  // V4 / V5 rotation bosses
  jade_dragon: { def: 10, mdef: 13, ranged: 'magic' },
  white_tiger: { def: 13, mdef: 9 },
  black_tortoise: { def: 15, mdef: 10, ranged: 'magic' },
  vermilion_phoenix: { def: 9, mdef: 12, ranged: 'magic' },
  thunder_qilin: { def: 10, mdef: 11, ranged: 'magic' },
  panda_sage: { def: 11, mdef: 9 },
  lotus_koi: { def: 9, mdef: 12, ranged: 'magic' },
  dream_baku: { def: 10, mdef: 12, ranged: 'magic' },
  lion_dog: { def: 14, mdef: 9, ranged: 'physical' },
  scarab_pharaoh: { def: 14, mdef: 10, ranged: 'magic' },
  cloud_whale: { def: 11, mdef: 11, ranged: 'magic' },
  star_jelly: { def: 9, mdef: 13, ranged: 'magic' },
};

/** Tier defaults (normal / elite / boss) for monsters missing from the table. */
export const TIER_DEF = {
  normal: { def: 1, mdef: 1 },
  elite: { def: 6, mdef: 6 },
  boss: { def: 11, mdef: 11 },
};
const ARMORED = /knight|golem|beetle|troll|scorpion|turtle|armor|crab|brute|guard|tortoise|construct|statue|bulwark|shell/;
const GHOSTLY = /wisp|wraith|ghost|spirit|phantom|specter|spectre|shade|reaper|banshee/;
const CASTER = /shaman|mage|witch|wizard|imp|eye|crystal|oracle|priest|sorc|caster|totem|lich|sprite|harpy|storm|elemental/;
const SHOOTER = /archer|raider|thrower|slinger|spear|hunter|gunner|cub/;

const cache = new Map();
/** {def, mdef, melee, ranged} for an enemy (entity, def object or id). Act-1 values; combat.js scales them. */
export function monsterDefense(e) {
  const def = e && (e.def || e);
  const id = typeof e === 'string' ? e : def && def.id;
  if (id && cache.has(id)) return cache.get(id);
  const tier = def && def.boss || (e && e.boss) ? 'boss' : def && def.elite || (e && e.elite) ? 'elite' : 'normal';
  const key = `${id || ''} ${(def && def.ai) || ''}`;
  let row = id && MONSTER_DEF[id];
  if (!row) {
    const t = TIER_DEF[tier];
    const add = tier === 'boss' ? 3 : tier === 'elite' ? 2 : 2;
    if (ARMORED.test(key)) row = { def: t.def + add, mdef: Math.max(0, t.mdef - 1) };
    else if (GHOSTLY.test(key)) row = { def: Math.max(0, t.def - add), mdef: t.mdef + add, melee: 'magic', ranged: 'magic' };
    else if (CASTER.test(key)) row = { def: Math.max(0, t.def - 1), mdef: t.mdef + add, ranged: 'magic' };
    else row = { def: t.def, mdef: t.mdef, ranged: SHOOTER.test(key) ? 'physical' : tier === 'boss' ? 'magic' : 'physical' };
  }
  const out = { def: row.def || 0, mdef: row.mdef || 0, melee: row.melee || 'physical', ranged: row.ranged || 'physical', tier };
  if (id) cache.set(id, out);
  return out;
}

/** Hit kinds that always count as magic damage. */
export const MAGIC_KINDS = new Set(['fire', 'ice', 'frost', 'holy', 'dark', 'shadow', 'lightning', 'poison', 'arcane', 'void', 'magic', 'light', 'sound', 'water', 'wind', 'storm', 'crystal', 'acid']);
