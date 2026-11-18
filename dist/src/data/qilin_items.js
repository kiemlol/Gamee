// QILIN HUNT items (user 2026-10-29: "เนื้อเรื่องบทที่ 1 โดยการล่ากิเลนก่อน ให้ออกแบบไอเทมสำหรับดรอปจากบอส ... ชุดสวมใส่เซ็ทแรกคือเซ็ทกิเลน",
// "ทดสอบในนี้ก่อน", "อาวุธควรจะทำครบทุกอาชีพ"). BATTLE TEST only for now: drops go to a TEST BAG in localStorage (game/qilin_hunt.js),
// never the save; crafting on ?scene=qilincraft. Icons assets/img/items/qilin/<id>.png (assets/src/qilin_stage/items/cut_items.py).
// 18 materials: 9 common (minions) + 2 rare (elite minions) + 1 token (every kill) + 6 legendary boss parts (one per baby qilin).
export const QILIN_MATS = {
  cloud_fur:      { name: 'Cloud Fur', th: 'ขนเมฆ', tier: 'common' },
  feather:        { name: 'Spirit Feather', th: 'ขนนกวิญญาณ', tier: 'common' },
  jade_scale:     { name: 'Jade Scale', th: 'เกล็ดหยก', tier: 'common' },
  horn_shard:     { name: 'Horn Shard', th: 'เศษเขา', tier: 'common' },
  fang_claw:      { name: 'Fang & Claw', th: 'เขี้ยวและกรงเล็บ', tier: 'common' },
  tortoise_shell: { name: 'Jade Shell', th: 'กระดองหยก', tier: 'common' },
  ember_coal:     { name: 'Ember Coal', th: 'ถ่านเพลิง', tier: 'common' },
  thunder_spark:  { name: 'Thunder Spark', th: 'ผลึกสายฟ้า', tier: 'common' },
  moon_mist:      { name: 'Moon Mist', th: 'หมอกจันทร์', tier: 'common' },
  spirit_pearl:   { name: 'Spirit Pearl', th: 'ไข่มุกวิญญาณ', tier: 'rare' },
  jade_essence:   { name: 'Jade Essence', th: 'แก่นหยก', tier: 'rare' },
  qilin_mark:     { name: 'Qilin Mark', th: 'เหรียญตรากิเลน', tier: 'token' },
  jade_horn:      { name: 'Jade Qilin Horn', th: 'เขาหยกกิเลน', tier: 'legend', boss: 'ql_jade' },
  flame_mane:     { name: 'Golden Flame Mane', th: 'แผงคอเพลิงทอง', tier: 'legend', boss: 'ql_gold' },
  thunder_hoof:   { name: 'Thunder Hoof', th: 'กีบสายฟ้า', tier: 'legend', boss: 'ql_azure' },
  ember_heart:    { name: 'Ember Heart', th: 'หัวใจเพลิงแดง', tier: 'legend', boss: 'ql_crimson' },
  moon_scale:     { name: 'Moon Silver Scale', th: 'เกล็ดจันทร์เงิน', tier: 'legend', boss: 'ql_silver' },
  star_tail:      { name: 'Star Tail Tuft', th: 'พู่หางดวงดาว', tier: 'legend', boss: 'ql_star' },
};
// minion -> its materials (1-2 each by its body), [id, chance, min, max]; every kill also gives 1 qilin_mark; elites roll a rare
const C = (id, ch = 0.55, a = 1, b = 2) => [id, ch, a, b];
// fewer drops (user 2026-10-29: "ของดรอปเยอะไปมาก"): every minion chance x DROP_RATE, max 1 of each, the mark only sometimes
export const DROP_RATE = 0.4, MARK_CHANCE = 0.35;
export const QILIN_DROPS = {
  qm_cloudfox:   [C('cloud_fur'), C('fang_claw', 0.35)],
  qm_fawn:       [C('jade_scale'), C('horn_shard', 0.4)],
  qm_pixiu:      [C('feather'), C('horn_shard', 0.4)],
  qm_liondog:    [C('ember_coal'), C('fang_claw', 0.4)],
  qm_tortoise:   [C('tortoise_shell', 0.9, 2, 3), C('jade_scale', 0.5)],
  qm_crane:      [C('feather'), C('thunder_spark', 0.4)],
  qm_cloudwolf:  [C('cloud_fur'), C('fang_claw', 0.45)],
  qm_spiritdeer: [C('horn_shard'), C('moon_mist', 0.4)],
  qm_firebird:   [C('feather'), C('ember_coal', 0.45)],
  qm_tiger:      [C('fang_claw'), C('cloud_fur', 0.35)],
  qm_carp:       [C('jade_scale'), C('moon_mist', 0.35)],
  qm_monkey:     [C('cloud_fur'), C('feather', 0.3)],
  qm_boar:       [C('thunder_spark', 0.9, 1, 3), C('fang_claw', 0.5)],
  qm_rabbit:     [C('moon_mist'), C('cloud_fur', 0.35)],
  qm_xiezhi:     [C('horn_shard', 0.9, 2, 3), C('jade_scale', 0.4)],
  qm_stonelion:  [C('fang_claw', 0.8, 1, 2), C('tortoise_shell', 0.4)],
  qm_sheep:      [C('cloud_fur', 0.9, 2, 3), C('horn_shard', 0.4)],
  qm_panda:      [C('moon_mist', 0.8, 1, 2), C('fang_claw', 0.4)],
};
export const ELITE_RARE = [['spirit_pearl', 0.25], ['jade_essence', 0.2]];
export const BOSS_DROP = { ql_jade: 'jade_horn', ql_gold: 'flame_mane', ql_azure: 'thunder_hoof', ql_crimson: 'ember_heart', ql_silver: 'moon_scale', ql_star: 'star_tail' };
export const BOSS_EXTRA = [['spirit_pearl', 1, 1, 2], ['jade_essence', 0.6, 1, 1], ['qilin_mark', 1, 5, 8]];

// THE QILIN SET: every job's own weapon (9, all need the Jade Qilin Horn) + armour / cloak / ring / amulet / jewel (one boss part each).
// Set bonus counts distinct slots worn: 2 = HP +10%, 4 = Damage +10%, 6 = "Qilin's Blessing" (heal 8% max HP at each stage start).
const W = (id, name, th, job, mats) => ({ id, name, th, slot: 'weapon', job, recipe: Object.assign({ jade_horn: 1, spirit_pearl: 1, qilin_mark: 20 }, mats) });
export const QILIN_GEAR = {
  qilin_blade:  W('qilin_blade', 'Qilin Horn Blade', 'ดาบเขากิเลน', 'SW', { fang_claw: 12, jade_scale: 10 }),
  qilin_spear:  W('qilin_spear', 'Qilin Horn Spear', 'ทวนเขากิเลน', 'SP', { horn_shard: 12, cloud_fur: 10 }),
  qilin_bow:    W('qilin_bow', 'Qilin Horn Bow', 'ธนูเขากิเลน', 'AC', { feather: 12, horn_shard: 10 }),
  qilin_fangs:  W('qilin_fangs', 'Qilin Twin Fangs', 'คู่เขี้ยวกิเลน', 'AS', { fang_claw: 14, moon_mist: 8 }),
  qilin_staff:  W('qilin_staff', 'Qilin Horn Staff', 'คทาเขากิเลน', 'AD', { moon_mist: 12, cloud_fur: 10 }),
  qilin_guard:  W('qilin_guard', 'Qilin Guard Sword & Shield', 'ดาบโล่กิเลน', 'SH', { tortoise_shell: 12, jade_scale: 10 }),
  qilin_hammer: W('qilin_hammer', 'Qilin Hammer', 'ค้อนกิเลน', 'MC', { tortoise_shell: 10, horn_shard: 12 }),
  qilin_bomb:   W('qilin_bomb', 'Qilin Thunder Bomb', 'ระเบิดอัสนีกิเลน', 'BM', { ember_coal: 12, thunder_spark: 10 }),
  qilin_cannon: W('qilin_cannon', 'Qilin Hand Cannon', 'ปืนใหญ่มือกิเลน', 'GU', { thunder_spark: 12, ember_coal: 10 }),
  qilin_armor:  { id: 'qilin_armor', name: 'Qilin Scale Armour', th: 'เกราะเกล็ดกิเลน', slot: 'armor', job: 'ALL', recipe: { moon_scale: 1, jade_essence: 1, jade_scale: 15, tortoise_shell: 10, qilin_mark: 20 } },
  qilin_cloak:  { id: 'qilin_cloak', name: 'Qilin Mane Cloak', th: 'ผ้าคลุมแผงคอกิเลน', slot: 'cloak', job: 'ALL', recipe: { flame_mane: 1, spirit_pearl: 1, cloud_fur: 15, feather: 10, qilin_mark: 20 } },
  qilin_ring:   { id: 'qilin_ring', name: 'Qilin Hoof Ring', th: 'แหวนกีบกิเลน', slot: 'ring', job: 'ALL', recipe: { thunder_hoof: 1, spirit_pearl: 1, thunder_spark: 12, horn_shard: 8, qilin_mark: 20 } },
  qilin_amulet: { id: 'qilin_amulet', name: 'Qilin Heart Amulet', th: 'จี้หัวใจกิเลน', slot: 'accessory', job: 'ALL', recipe: { ember_heart: 1, jade_essence: 1, ember_coal: 12, fang_claw: 8, qilin_mark: 20 } },
  qilin_jewel:  { id: 'qilin_jewel', name: 'Qilin Star Jewel', th: 'มณีดาวกิเลน', slot: 'gem', job: 'ALL', recipe: { star_tail: 1, jade_essence: 1, moon_mist: 12, spirit_pearl: 1, qilin_mark: 20 } },
};
export const QILIN_SET_BONUS = [
  { n: 2, text: 'HP +10%', th: 'HP +10%' },
  { n: 4, text: 'Damage +10%', th: 'Damage +10%' },
  { n: 6, text: "Qilin's Blessing: heal 8% max HP at each stage start", th: 'พรกิเลน: ฟื้นเลือด 8% ทุกครั้งที่เริ่มสเตจ' },
];
// SET OPTIONS (user 2026-10-29: "เหรียญกิเลนเอาไว้คราฟออฟชั่นของเซ็ทกิเลนเอง"): every crafted Qilin piece has 3 option slots, rolled with
// Qilin Marks (เหรียญตรากิเลน). Slot cost grows; with all 3 filled the button re-rolls the weakest line. Grade: normal / rare (x1.5) / legend (x2.2).
export const QILIN_OPT_COST = [5, 10, 20], QILIN_OPT_REROLL = 8;
export const QILIN_OPTS = [
  { k: 'HP', th: 'HP', pct: true, a: 3, b: 8 }, { k: 'Damage', th: 'Damage', pct: true, a: 3, b: 8 }, { k: 'M.Dmg', th: 'M.Dmg', pct: true, a: 3, b: 8 },
  { k: 'Armor', th: 'Armor', pct: true, a: 3, b: 8 }, { k: 'M.Def', th: 'M.Def', pct: true, a: 3, b: 8 }, { k: 'Critical', th: 'Critical', a: 2, b: 5 },
  { k: 'Hit', th: 'Hit', a: 3, b: 8 }, { k: 'Flee', th: 'Flee', a: 3, b: 8 }, { k: 'Speed', th: 'Speed', pct: true, a: 2, b: 5 },
];
export const QILIN_OPT_GRADE = { normal: { mul: 1, ch: 0.7, col: '#d8e0ec' }, rare: { mul: 1.5, ch: 0.25, col: '#7ae8ff' }, legend: { mul: 2.2, ch: 0.05, col: '#ffb04a' } };
export const qilinIcon = (id) => 'items/qilin/' + id;
// COINS = the game's own TOKENS (user 2026-10-29: "เหรียญที่ดรอป คือ token ในเกม ให้เอาภาพอันนั้นมาใช้เลยทั้ง 3 แบบ"):
// Silver Token from beasts, Gold Token from elites, Star Token from the baby qilin. [kind, chance, min, max]
export const COINS = { silver: { th: 'Silver Token', col: '#dfe8f8', icon: 'icons/feather' }, gold: { th: 'Gold Token', col: '#ffd84a', icon: 'items/gold_coin' }, star: { th: 'Star Token', col: '#d8b0ff', icon: 'items/star_token' } };
export const COIN_KINDS = ['silver', 'gold', 'star'];
export const COIN_DROP = { minion: [['silver', 0.45, 2, 6]], elite: [['silver', 1, 8, 15], ['gold', 0.3, 1, 1]], boss: [['gold', 1, 8, 14]] };   // no Star Token drops (user 2026-10-29: "ห้ามดรอป star token ใครให้เอามาดรอปเอาออกทุกด่าน")
