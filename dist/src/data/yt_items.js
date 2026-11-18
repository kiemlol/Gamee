// YELLOW TURBAN HUNT items (user 2026-10-29: "ในด่านนี้ จะให้ดรอปไอเทม พื้นฐานทั่วไป ที่ใช้ใส่ในทุกอาชีพเหมือนดันกิเลน ลองออกแบบหน่อย ของแค่เลเวล 1 พอ
// และของคราฟ ที่จะดรอปจากพวกนี้ คราฟของเซ็ทผ้าเหลืองทำออกมาด้วย และคำนวนเลยว่า จะให้ตัวไหนดรอปอะไรแล้วคราฟเป็นอะไร"). BATTLE TEST only, like the
// qilin hunt: drops go to the TEST BAG 'mtw_yt_bag' (game/qilin_hunt.js HUNTS.yt), crafting on ?scene=qilincraft&hunt=yt.
// Icons assets/img/items/yt/<id>.png (assets/src/yt_hunt/cut_yt_items.py).
//   YT_MATS   15 materials: 9 common (soldiers) + 2 rare (Xu Zhu / Dian Wei elites) + 1 token (Yellow Turban Badge) + 3 boss parts
//   YT_BASIC  14 LEVEL-1 basic pieces that DROP ready-made: every job's starter weapon + 5 pieces any job can wear
//   YT_GEAR   the YELLOW TURBAN SET (Lv 1): 9 job weapons + 5 pieces, CRAFTED from the materials (each needs one Zhang brother's part)
export const YT_MATS = {
  yellow_cloth:  { name: 'Yellow Headcloth', th: 'ผ้าโพกเหลือง', tier: 'common' },
  rusty_iron:    { name: 'Rusty Iron', th: 'เหล็กสนิม', tier: 'common' },
  wood_shaft:    { name: 'Spear Shaft', th: 'ด้ามทวนไม้', tier: 'common' },
  rough_leather: { name: 'Rough Leather', th: 'หนังดิบ', tier: 'common' },
  straw_rope:    { name: 'Straw Rope', th: 'เชือกฟาง', tier: 'common' },
  gunpowder:     { name: 'Gunpowder', th: 'ดินปืน', tier: 'common' },
  clay_shard:    { name: 'Clay Pot Shard', th: 'เศษหม้อดิน', tier: 'common' },
  talisman:      { name: 'Talisman Paper', th: 'กระดาษยันต์', tier: 'common' },
  herb_pouch:    { name: 'Herb Pouch', th: 'ถุงสมุนไพร', tier: 'common' },
  tiger_fur:     { name: 'Tiger Fur', th: 'ขนเสือ', tier: 'rare' },
  halberd_shard: { name: 'Twin Halberd Shard', th: 'เศษง้าวคู่', tier: 'rare' },
  yt_badge:      { name: 'Yellow Turban Badge', th: 'เหรียญตราผ้าเหลือง', tier: 'token' },
  arrow_plume:   { name: "Zhang Liang's Arrow Plume", th: 'พู่ศรเตียวเหลียง', tier: 'legend', boss: 'ch1_zhangliang' },
  earth_seal:    { name: "Zhang Bao's Earth Seal", th: 'ตราปฐพีเตียวโป้', tier: 'legend', boss: 'ch1_zhangbao' },
  peace_scroll:  { name: 'Scroll of the Way of Peace', th: 'คัมภีร์ไท่ผิง', tier: 'legend', boss: 'ch1_zhangjiao' },
};
// who drops what: [id, chance, min, max] (x DROP_RATE, max 1 of each, like the qilin hunt). The badge: elites always, soldiers BADGE_CHANCE.
const C = (id, ch = 0.55, a = 1, b = 1) => [id, ch, a, b];
export const YT_DROP_RATE = 0.5, YT_BADGE_CHANCE = 0.35;
// every drop of the Yellow Turban fights x YT_LOOT_MUL (user 2026-10-29: "ปรับของหล่นในฉากสู้กับบอทลดลง 80%"): materials, badges, boss extras and
// coins - NOT the wearables (Lv 1 basic / set pieces keep YT_BASIC_DROP / YT_SET_DROP: "ไม่เคยได้ไอเทมสวมใส่เลย") nor the boss's own part
export const YT_LOOT_MUL = 0.2;
// Chapter 1 (the real game) too (user 2026-10-29: "ใช้กับเกมหลักถูกแล้ว"): x0.2 - about 2 drops in stage 1, 9 in stage 5, 15 in stage 12
export const YT_MAIN_MUL = YT_LOOT_MUL;
// Chapter 1: every stage gives 1..5 pieces in all (user 2026-10-29: "1-5 ชิ้นต่อด่าน ไม่เกิน"; game/qilin_hunt.js installQilinDrops)
export const YT_PER_STAGE = [1, 5];
// of those 1-5, a wearable place: a Lv 1 basic piece in 40 % of the stages, a Yellow Turban Set piece in 12 % of stages 1-8
export const YT_WEAR_STAGE = { basic: 0.4, set: 0.12 };
// (2026-10-29: the BOT foes are out - the Yellow Turban soldiers / elites / infected carry the drops)
export const YT_DROPS = {
  yt_spear:      [C('wood_shaft'), C('yellow_cloth', 0.45), C('rusty_iron', 0.3)],      // spear / bow weapons
  yt_archer:     [C('wood_shaft'), C('straw_rope', 0.45), C('yellow_cloth', 0.3)],
  yt_raider:     [C('rusty_iron'), C('rough_leather', 0.45)],                            // knives / hammer
  yt_shield:     [C('rough_leather'), C('rusty_iron', 0.45), C('straw_rope', 0.3)],     // armour / cloak / shield
  yt_greatsword: [C('rusty_iron'), C('yellow_cloth', 0.45)],
  yt_bomber:     [C('gunpowder'), C('clay_shard', 0.5), C('yellow_cloth', 0.3)],        // bomb / cannon
  yt_priest:     [C('talisman'), C('herb_pouch', 0.5), C('yellow_cloth', 0.3)],         // staff / amulet / jewel
  ytz2_1: [C('herb_pouch', 0.5), C('yellow_cloth', 0.4)], ytz2_2: [C('herb_pouch', 0.5), C('wood_shaft', 0.4)], ytz2_3: [C('clay_shard', 0.5), C('herb_pouch', 0.4)],
  ytz2_5: [C('herb_pouch', 0.6), C('talisman', 0.3)],
  // elites: 1-2 of each (+ the rare, YT_ELITE_RARE)
  yt_captain:   [C('rusty_iron', 0.9, 1, 2), C('rough_leather', 0.6, 1, 2)],
  yt_brute:     [C('rough_leather', 0.9, 1, 2), C('straw_rope', 0.6, 1, 2)],
  yt_berserker: [C('rusty_iron', 0.9, 1, 2), C('rough_leather', 0.6, 1, 2)],
  yt_general:   [C('rusty_iron', 0.9, 1, 2), C('wood_shaft', 0.6, 1, 2)],
  yt_sorcerer:  [C('talisman', 0.9, 1, 2), C('herb_pouch', 0.6, 1, 2)],
  ytz2_4:       [C('herb_pouch', 0.9, 1, 2), C('rough_leather', 0.6, 1, 2)],
  // Chapter 2 foes (data/enemies_zs2.js; user 2026-11-01: "เพิ่มตารางดรอป"), same materials and rates as the Chapter 1 foes of the same kind
  zs2_1: [C('straw_rope'), C('yellow_cloth', 0.4)], zs2_2: [C('rusty_iron'), C('rough_leather', 0.4)], zs2_4: [C('wood_shaft'), C('straw_rope', 0.45)], zs2_5: [C('talisman', 0.5), C('herb_pouch', 0.4)],
  zs2_6: [C('rough_leather'), C('herb_pouch', 0.4)], zs2_7: [C('rusty_iron', 0.5), C('wood_shaft', 0.4)], zs2_8: [C('rusty_iron'), C('wood_shaft', 0.4)], zs2_15: [C('wood_shaft'), C('straw_rope', 0.4)],
  zs2_25: [C('rusty_iron'), C('yellow_cloth', 0.4)], zs2_26: [C('wood_shaft'), C('yellow_cloth', 0.4)], zs2_27: [C('rough_leather'), C('rusty_iron', 0.4)], zs2_28: [C('gunpowder'), C('clay_shard', 0.5)],
  zs2_29: [C('talisman'), C('yellow_cloth', 0.4)], zs2_30: [C('rusty_iron'), C('rough_leather', 0.35)], zs2_31: [C('rusty_iron'), C('clay_shard', 0.4)], zs2_32: [C('yellow_cloth'), C('wood_shaft', 0.4)],
  zs2_33: [C('rusty_iron', 0.9, 1, 2), C('yellow_cloth', 0.6, 1, 2)], zs2_34: [C('rough_leather', 0.9, 1, 2), C('rusty_iron', 0.6, 1, 2)], zs2_35: [C('talisman', 0.9, 1, 2), C('herb_pouch', 0.6, 1, 2)],
  // the 16 new foes (data/enemies_ytn.js)
  ytn_a1: [C('wood_shaft'), C('rusty_iron', 0.4)], ytn_a2: [C('wood_shaft'), C('gunpowder', 0.35)], ytn_a3: [C('straw_rope'), C('yellow_cloth', 0.4)],
  ytn_a4: [C('wood_shaft'), C('straw_rope', 0.45)], ytn_a5: [C('wood_shaft'), C('rough_leather', 0.35)],
  ytn_z1: [C('herb_pouch', 0.5), C('wood_shaft', 0.4)], ytn_z2: [C('herb_pouch', 0.5), C('rough_leather', 0.3)], ytn_z3: [C('rusty_iron', 0.5), C('herb_pouch', 0.4)],
  ytn_z4: [C('talisman', 0.5), C('herb_pouch', 0.4)], ytn_z5: [C('rusty_iron', 0.5), C('clay_shard', 0.4)], ytn_z6: [C('wood_shaft', 0.5), C('rough_leather', 0.4)],
  ytn_e1: [C('rusty_iron', 0.9, 1, 2), C('wood_shaft', 0.6, 1, 2)], ytn_e2: [C('rusty_iron', 0.9, 1, 2), C('yellow_cloth', 0.6, 1, 2)],
  ytn_e3: [C('rough_leather', 0.9, 1, 2), C('straw_rope', 0.6, 1, 2)], ytn_e4: [C('talisman', 0.9, 1, 2), C('herb_pouch', 0.6, 1, 2)],
  ytn_e5: [C('rusty_iron', 0.9, 1, 2), C('wood_shaft', 0.6, 1, 2)],
};
export const YT_ELITE_RARE = { zs2_33: [['halberd_shard', 0.35]], zs2_34: [['tiger_fur', 0.35]], zs2_35: [['tiger_fur', 0.2], ['halberd_shard', 0.2]], ytn_e1: [['halberd_shard', 0.35]], ytn_e2: [['halberd_shard', 0.35]], ytn_e3: [['tiger_fur', 0.35]], ytn_e4: [['tiger_fur', 0.2], ['halberd_shard', 0.2]], ytn_e5: [['halberd_shard', 0.35]],
  yt_brute: [['tiger_fur', 0.35]], yt_berserker: [['tiger_fur', 0.35]], ytz2_4: [['tiger_fur', 0.35]],
  yt_captain: [['halberd_shard', 0.35]], yt_general: [['halberd_shard', 0.35]], yt_sorcerer: [['halberd_shard', 0.2], ['tiger_fur', 0.2]] };
export const YT_BOSS_DROP = { ch1_zhangliang: 'arrow_plume', ch1_zhangbao: 'earth_seal', ch1_zhangjiao: 'peace_scroll' };
export const YT_BOSS_EXTRA = [['tiger_fur', 0.6, 1, 1], ['halberd_shard', 0.6, 1, 1], ['yt_badge', 1, 4, 7]];

// LEVEL-1 BASIC GEAR: drops ready-made (soldier 3 %, elite 12 %, boss 1 piece for sure). Starter numbers; 'stat' is shown, not applied yet.
const B = (id, name, th, slot, job, stat) => ({ id, name, th, slot, job, lv: 1, basic: true, stat });
export const YT_BASIC = {
  iron_sword:    B('iron_sword', 'Iron Sword', 'ดาบเหล็ก', 'weapon', 'SW', 'ATK +6'),
  wooden_spear:  B('wooden_spear', 'Wooden Spear', 'ทวนไม้', 'weapon', 'SP', 'ATK +6'),
  hunting_bow:   B('hunting_bow', 'Hunting Bow', 'ธนูพราน', 'weapon', 'AC', 'ATK +5 · Hit +2'),
  twin_knives:   B('twin_knives', 'Twin Knives', 'มีดคู่', 'weapon', 'AS', 'ATK +5 · Crit +1'),
  peach_staff:   B('peach_staff', 'Peach-wood Staff', 'คทาไม้ท้อ', 'weapon', 'AD', 'M.ATK +6'),
  buckler_sabre: B('buckler_sabre', 'Sabre & Buckler', 'ดาบโล่ไม้', 'weapon', 'SH', 'ATK +4 · DEF +2'),
  iron_hammer:   B('iron_hammer', 'Iron Hammer', 'ค้อนเหล็ก', 'weapon', 'MC', 'ATK +6'),
  clay_bomb:     B('clay_bomb', 'Clay Fire-pot', 'ระเบิดหม้อดิน', 'weapon', 'BM', 'ATK +6'),
  bamboo_gun:    B('bamboo_gun', 'Bamboo Hand-gun', 'ปืนไผ่', 'weapon', 'GU', 'ATK +5 · Crit +1'),
  padded_coat:   B('padded_coat', 'Padded Cloth Coat', 'เกราะผ้านวม', 'armor', 'ALL', 'HP +40 · DEF +2'),
  straw_cape:    B('straw_cape', 'Straw Rain Cape', 'ผ้าคลุมฟาง', 'cloak', 'ALL', 'M.DEF +2 · Flee +1'),
  copper_ring:   B('copper_ring', 'Copper Ring', 'แหวนทองแดง', 'ring', 'ALL', 'ATK +2 · M.ATK +2'),
  wood_charm:    B('wood_charm', 'Wooden Charm', 'เครื่องรางไม้', 'accessory', 'ALL', 'HP +20'),
  plain_jade:    B('plain_jade', 'Plain Jade', 'หยกธรรมดา', 'gem', 'ALL', 'Hit +2'),
};
// WEARABLE (user 2026-10-29: "ไอเทมสวมใส่ผ้าเหลือง ... ทำเลย"): every basic / set piece has real stats (game/hunt_equip.js puts the worn pieces
// into the hero's build: stats.js keys atk / matk / def / mdef / hp / crit (0.01 = 1 %) / spd). Lv 1 numbers: see the note under YT_GEAR_STATS.
const BASIC_STATS = { iron_sword: { atk: 2 }, wooden_spear: { atk: 2 }, hunting_bow: { atk: 2, crit: 0.01 }, twin_knives: { atk: 2, crit: 0.01 },
  peach_staff: { matk: 3 }, buckler_sabre: { atk: 1, def: 1 }, iron_hammer: { atk: 2 }, clay_bomb: { atk: 2 }, bamboo_gun: { atk: 2, crit: 0.01 },
  padded_coat: { hp: 12, def: 1 }, straw_cape: { mdef: 1, spd: 4 }, copper_ring: { atk: 1, matk: 1 }, wood_charm: { hp: 8 }, plain_jade: { crit: 0.01 } };
for (const id in BASIC_STATS) if (YT_BASIC[id]) YT_BASIC[id].stats = BASIC_STATS[id];
export const YT_GEAR_STATS = { yt_blade: { atk: 4, hp: 6 }, yt_spear: { atk: 4, def: 1 }, yt_bow: { atk: 4, crit: 0.02 }, yt_knives: { atk: 3, crit: 0.03 },
  yt_staff: { matk: 5, mdef: 1 }, yt_guard: { atk: 3, def: 2, hp: 6 }, yt_hammer: { atk: 5 }, yt_bomb: { atk: 4, crit: 0.01 }, yt_cannon: { atk: 4, crit: 0.02 },
  yt_armor: { hp: 25, def: 2 }, yt_cloak: { hp: 10, mdef: 2 }, yt_ring: { atk: 2, matk: 2 }, yt_amulet: { hp: 20, mdef: 1 }, yt_jewel: { crit: 0.03, atk: 1, matk: 1 } };
// (numbers tuned 2026-10-29: game/stats.js grows a database hero's ATK by (level-1 ATK + gear) / level-1 ATK, about +5 % per gear ATK -
//  a full worn set is about +35-40 % ATK / HP, one basic weapon about +10 %)
const STAT_TH = { atk: 'Damage', matk: 'M.Dmg', def: 'Armor', mdef: 'M.Def', hp: 'MaxHP',   // hero page names, added 1:1 (user 2026-11-06)
  crit: 'Crit', spd: 'SPD' };
/** One shown line of a piece's stats: "ATK +14 · HP +20". */
export const statLine = (s) => Object.entries(s || {}).map(([k, v]) => `${STAT_TH[k] || k} +${k === 'crit' ? Math.round(v * 100) + '%' : v}`).join(' · ');
for (const id in YT_BASIC) if (YT_BASIC[id].stats) YT_BASIC[id].stat = statLine(YT_BASIC[id].stats);   // the shown line = the real stats
export const YT_BASIC_DROP = { minion: 0.03, elite: 0.12, boss: 1 };
// the YELLOW TURBAN SET pieces drop ready-made too, but rarely and only in the early stages (user 2026-10-29: "ไอเทมสวมใส่ผ้าเหลือง
// ให้ดรอปด้วยแต่ไม่เยอะมาก เอามาใส่ช่วงแรก"): Chapter 1 stages 1..upTo (the test hunt: always); one random piece of YT_GEAR
export const YT_SET_DROP = { minion: 0.005, elite: 0.04, boss: 0.15, upTo: 8 };

// THE YELLOW TURBAN SET (Lv 1): weapons need one boss part each (archers / spears / guns = Zhang Liang's plume, blades / shields /
// hammers = Zhang Bao's seal, staffs / bombs / knives = Zhang Jiao's scroll); armour Bao, cloak Liang, ring / amulet / jewel Jiao.
// Set bonus = distinct pieces worn: 2 HP +5 %, 4 Damage +5 %, 6 "Yellow Sky" attack speed +8 %.
const W = (id, name, th, job, part, rare, mats) => ({ id, name, th, slot: 'weapon', job, lv: 1, recipe: Object.assign({ [part]: 1, [rare]: 1, yt_badge: 10 }, mats) });
export const YT_GEAR = {
  yt_blade:    W('yt_blade', 'Yellow Turban Dao', 'ดาบผ้าเหลือง', 'SW', 'earth_seal', 'tiger_fur', { rusty_iron: 8, yellow_cloth: 5 }),
  yt_spear:    W('yt_spear', 'Yellow Turban Spear', 'ทวนผ้าเหลือง', 'SP', 'arrow_plume', 'halberd_shard', { wood_shaft: 8, rusty_iron: 5 }),
  yt_bow:      W('yt_bow', 'Yellow Turban Bow', 'ธนูผ้าเหลือง', 'AC', 'arrow_plume', 'tiger_fur', { wood_shaft: 8, straw_rope: 5 }),
  yt_knives:   W('yt_knives', 'Yellow Turban Twin Knives', 'มีดคู่ผ้าเหลือง', 'AS', 'peace_scroll', 'halberd_shard', { rusty_iron: 8, rough_leather: 5 }),
  yt_staff:    W('yt_staff', 'Way of Peace Staff', 'คทาไท่ผิง', 'AD', 'peace_scroll', 'tiger_fur', { talisman: 8, herb_pouch: 5 }),
  yt_guard:    W('yt_guard', 'Yellow Sun Shield & Sabre', 'ดาบโล่ตะวันเหลือง', 'SH', 'earth_seal', 'halberd_shard', { rough_leather: 8, rusty_iron: 5 }),
  yt_hammer:   W('yt_hammer', 'Yellow Turban Mallet', 'ค้อนผ้าเหลือง', 'MC', 'earth_seal', 'tiger_fur', { rusty_iron: 8, wood_shaft: 5 }),
  yt_bomb:     W('yt_bomb', 'Talisman Fire-pot', 'ระเบิดยันต์', 'BM', 'peace_scroll', 'halberd_shard', { gunpowder: 8, clay_shard: 5 }),
  yt_cannon:   W('yt_cannon', 'Yellow Turban Hand Cannon', 'ปืนใหญ่มือผ้าเหลือง', 'GU', 'arrow_plume', 'halberd_shard', { gunpowder: 8, rusty_iron: 5 }),
  yt_armor:    { id: 'yt_armor', name: 'Yellow Turban Coat', th: 'เกราะผ้าเหลือง', slot: 'armor', job: 'ALL', lv: 1, recipe: { earth_seal: 1, tiger_fur: 1, rough_leather: 10, yellow_cloth: 6, yt_badge: 10 } },
  yt_cloak:    { id: 'yt_cloak', name: 'Yellow Banner Cloak', th: 'ผ้าคลุมธงเหลือง', slot: 'cloak', job: 'ALL', lv: 1, recipe: { arrow_plume: 1, tiger_fur: 1, yellow_cloth: 10, straw_rope: 6, yt_badge: 10 } },
  yt_ring:     { id: 'yt_ring', name: 'Yellow Sky Ring', th: 'แหวนฟ้าเหลือง', slot: 'ring', job: 'ALL', lv: 1, recipe: { peace_scroll: 1, halberd_shard: 1, rusty_iron: 8, talisman: 6, yt_badge: 10 } },
  yt_amulet:   { id: 'yt_amulet', name: 'Taiping Talisman', th: 'เครื่องรางไท่ผิง', slot: 'accessory', job: 'ALL', lv: 1, recipe: { peace_scroll: 1, tiger_fur: 1, talisman: 10, herb_pouch: 6, yt_badge: 10 } },
  yt_jewel:    { id: 'yt_jewel', name: 'Yellow Heaven Jade', th: 'หยกฟ้าเหลือง', slot: 'gem', job: 'ALL', lv: 1, recipe: { peace_scroll: 1, halberd_shard: 1, herb_pouch: 8, clay_shard: 6, yt_badge: 10 } },
};
for (const id in YT_GEAR_STATS) if (YT_GEAR[id]) YT_GEAR[id].stats = YT_GEAR_STATS[id];
export const YT_SET_BONUS = [
  { n: 2, text: 'HP +5%', th: 'HP +5%' },
  { n: 4, text: 'Damage +5%', th: 'Damage +5%' },
  { n: 6, text: 'Yellow Sky: attack speed +8%', th: 'ฟ้าเหลือง: ความเร็วโจมตี +8%' },
];
export const ytIcon = (id) => (/^(zm|mk|ex|bb|pd|tg|rl)_/.test(id) ? 'items/ex/' : 'items/yt/') + id;   // + the Explore dungeon gear / materials (data/exp_items.js)
