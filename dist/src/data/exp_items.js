// EXPLORE DUNGEON items (user 2026-10-30): the Zombie Mine crafts GREEN ARMOUR ("ชุดเกราะ 3 แบบ เกราะเขียวๆ"), the Waterfall Cave crafts
// RINGS and ACCESSORIES ("ส่วนของลิงเป็น แหวนและเครื่องประดับ"); "เอาทั้งหมด" = both designs of each (assets/src/exp_craft, icons items/ex/<id>).
// Pure data, Node-safe.
//   EX_MATS  8 dungeon materials (main bag, like the Yellow Turban ones): 3 per dungeon + 1 boss part each
//   EX_GEAR  18 wearables crafted at Bruno (worn from the wearable bag profile.huntBags.yt.gear like the Yellow Turban pieces,
//            game/hunt_equip.js): 6 armours (Ghost-Jade A / Undead General B: heavy, light, robe) + 12 monkey pieces
//            (Monkey King A / Waterfall Spirit B: 3 rings, an accessory, an accessory, a gem each)
// Recipes mix the dungeon materials with the old game's basic resources (iron ore, leather, cloth, silk, pearls...), never story items.
// `jobs` = the jobs that may wear it (heavy armour: front-liners, light: ranged / assassins, robe: mages), 'ALL' = everyone.
import { HB_ROWS, HB_RETIRED_RELICS, hbRelicId } from './hunt_book.js';
export const EX_MATS = {
  ex_ghost_jade:    { name: 'Ghost-Jade Ore', th: 'แร่หยกผี', tier: 'common', from: 'zombie' },
  ex_rotten_cloth:  { name: 'Rotten Yellow Cloth', th: 'ผ้าโพกเหลืองเน่า', tier: 'common', from: 'zombie' },
  ex_cursed_bone:   { name: 'Cursed Bone Shard', th: 'เศษกระดูกต้องสาป', tier: 'rare', from: 'zombie' },
  ex_ghostfire:     { name: 'Ghost-Fire Core', th: 'แก่นไฟผี', tier: 'legend', from: 'zombie', boss: true },
  ex_monkey_fur:    { name: 'Monkey Fur Tuft', th: 'ขนลิง', tier: 'common', from: 'monkey' },
  ex_fall_pearl:    { name: 'Waterfall Pearl', th: 'ไข่มุกน้ำตก', tier: 'common', from: 'monkey' },
  ex_spirit_vine:   { name: 'Spirit Vine', th: 'เถาวัลย์วิญญาณ', tier: 'rare', from: 'monkey' },
  ex_golden_hair:   { name: "Monkey King's Golden Hair", th: 'เส้นผมทองราชาวานร', tier: 'legend', from: 'monkey', boss: true },
};
const FRONT = ['SW', 'SP', 'SH', 'MC'], BACK = ['AC', 'AS', 'GU', 'BM'], MAGE = ['AD'];
const G = (id, set, design, name, th, slot, jobs, stats, recipe) => ({ id, set, design, name, th, slot, job: jobs === 'ALL' ? 'ALL' : jobs[0], jobs, lv: 1, stats, recipe });
export const EX_GEAR = {
  // ---- Zombie Mine: A = Ghost-Jade (Normal materials), B = Undead General (more cursed bone + 2 boss cores)
  zm_jade_plate: G('zm_jade_plate', 'zombie', 'A', 'Ghost-Jade Plate', 'เกราะหนักหยกผี', 'armor', FRONT, { hp: 40, def: 4 },
    { ex_ghost_jade: 12, ex_rotten_cloth: 6, iron_ore: 10, leather: 4, ex_ghostfire: 1 }),
  zm_jade_scale: G('zm_jade_scale', 'zombie', 'A', 'Ghost-Jade Scale Vest', 'เกราะเบาหยกผี', 'armor', BACK, { hp: 28, def: 2, crit: 0.02 },
    { ex_ghost_jade: 8, ex_rotten_cloth: 8, leather: 10, ex_cursed_bone: 2, ex_ghostfire: 1 }),
  zm_jade_robe: G('zm_jade_robe', 'zombie', 'A', 'Ghost-Jade Battle Robe', 'เสื้อคลุมรบหยกผี', 'armor', MAGE, { hp: 24, mdef: 3, matk: 2 },
    { ex_rotten_cloth: 12, ex_ghost_jade: 6, cloth: 10, ex_cursed_bone: 2, ex_ghostfire: 1 }),
  zm_dead_plate: G('zm_dead_plate', 'zombie', 'B', 'Undead General Plate', 'เกราะหนักแม่ทัพผี', 'armor', FRONT, { hp: 45, def: 3, atk: 2 },
    { ex_ghost_jade: 14, ex_cursed_bone: 4, iron_ore: 14, leather: 6, ex_ghostfire: 2 }),
  zm_dead_brig: G('zm_dead_brig', 'zombie', 'B', 'Undead General Brigandine', 'เกราะเบาแม่ทัพผี', 'armor', BACK, { hp: 30, atk: 2, crit: 0.03 },
    { ex_rotten_cloth: 10, ex_cursed_bone: 4, leather: 12, iron_ore: 6, ex_ghostfire: 2 }),
  zm_dead_robe: G('zm_dead_robe', 'zombie', 'B', 'Undead General War Robe', 'เสื้อคลุมรบแม่ทัพผี', 'armor', MAGE, { hp: 26, matk: 4, mdef: 2 },
    { ex_rotten_cloth: 14, ex_cursed_bone: 4, silk_thread: 8, cloth: 6, ex_ghostfire: 2 }),
  // ---- Waterfall Cave: A = Monkey King (gold / jade), B = Waterfall Spirit (blue / gold)
  mk_king_ring:   G('mk_king_ring', 'monkey', 'A', 'Monkey King Ring', 'แหวนหัวราชาวานร', 'ring', 'ALL', { atk: 3, crit: 0.02 },
    { ex_monkey_fur: 10, ex_fall_pearl: 4, gold_ore: 6, ex_golden_hair: 1 }),
  mk_pearl_ring:  G('mk_pearl_ring', 'monkey', 'A', 'Clawed Pearl Ring', 'แหวนไข่มุกกรงเล็บ', 'ring', 'ALL', { matk: 3, mdef: 1 },
    { ex_fall_pearl: 10, ex_monkey_fur: 4, silver_ore: 6, ex_golden_hair: 1 }),
  mk_vine_ring:   G('mk_vine_ring', 'monkey', 'A', 'Vine-wrapped Jade Ring', 'แหวนหยกเถาวัลย์', 'ring', 'ALL', { hp: 15, spd: 5 },
    { ex_spirit_vine: 3, ex_monkey_fur: 8, emerald_shard: 3, ex_golden_hair: 1 }),
  mk_fang_lace:   G('mk_fang_lace', 'monkey', 'A', 'Monkey Fang Necklace', 'สร้อยเขี้ยวลิง', 'accessory', 'ALL', { atk: 2, crit: 0.03 },
    { ex_monkey_fur: 12, ex_fall_pearl: 6, monster_fang: 6, ex_golden_hair: 1 }),
  mk_tail_band:   G('mk_tail_band', 'monkey', 'A', 'Golden Tail Armband', 'กำไลหางทอง', 'accessory', 'ALL', { spd: 8, crit: 0.02 },
    { ex_monkey_fur: 10, ex_spirit_vine: 2, gold_ore: 8, ex_golden_hair: 1 }),
  mk_king_jade:   G('mk_king_jade', 'monkey', 'A', 'Monkey King Jade Token', 'ป้ายหยกราชาวานร', 'gem', 'ALL', { crit: 0.04 },
    { ex_spirit_vine: 3, ex_fall_pearl: 6, emerald_shard: 4, ex_golden_hair: 1 }),
  mk_drop_ring:   G('mk_drop_ring', 'monkey', 'B', 'Water-drop Ring', 'แหวนหยดน้ำ', 'ring', 'ALL', { matk: 3, crit: 0.02 },
    { ex_fall_pearl: 12, ex_spirit_vine: 2, silver_ore: 8, ex_golden_hair: 2 }),
  mk_hug_ring:    G('mk_hug_ring', 'monkey', 'B', 'Pearl-hugging Monkey Ring', 'แหวนลิงกอดไข่มุก', 'ring', 'ALL', { atk: 2, spd: 6 },
    { ex_monkey_fur: 12, ex_fall_pearl: 6, gold_ore: 8, ex_golden_hair: 2 }),
  mk_stone_ring:  G('mk_stone_ring', 'monkey', 'B', 'River-stone Crystal Ring', 'แหวนหินผลึกน้ำ', 'ring', 'ALL', { hp: 20, mdef: 2 },
    { ex_spirit_vine: 4, ex_fall_pearl: 8, sapphire_shard: 4, ex_golden_hair: 2 }),
  mk_cloud_amulet: G('mk_cloud_amulet', 'monkey', 'B', 'Cloud Pearl Amulet', 'จี้ไข่มุกเมฆ', 'accessory', 'ALL', { hp: 20, mdef: 2, matk: 2 },
    { ex_fall_pearl: 14, ex_spirit_vine: 3, pearl: 4, ex_golden_hair: 2 }),
  mk_bead_band:   G('mk_bead_band', 'monkey', 'B', 'Waterfall Bead Bracelet', 'กำไลลูกปัดน้ำตก', 'accessory', 'ALL', { spd: 10 },
    { ex_fall_pearl: 10, ex_monkey_fur: 8, gold_ore: 6, ex_golden_hair: 2 }),
  mk_wind_gourd:  G('mk_wind_gourd', 'monkey', 'B', 'Wind Gourd Charm', 'เครื่องรางน้ำเต้าลม', 'gem', 'ALL', { crit: 0.03, matk: 2 },
    { ex_spirit_vine: 4, ex_monkey_fur: 8, sapphire_shard: 4, ex_golden_hair: 2 }),
};
// ---- Forest bandits (user 2026-10-30: "อยากให้ดรอป ผ้าคลุมโจร critical+5 แหวนโจร critical+5"): DROP ONLY (no recipe) from the
// black-clad bandits met on Explore trips (data/expeditions_mtw.js exp_bandits); worn from the same bag as the other set gear.
EX_GEAR.bb_cloak = G('bb_cloak', 'bandit', 'A', 'Bandit Cloak', 'ผ้าคลุมโจร', 'cloak', 'ALL', { crit: 0.05 }, null);
EX_GEAR.bb_ring = G('bb_ring', 'bandit', 'A', 'Bandit Ring', 'แหวนโจร', 'ring', 'ALL', { crit: 0.05 }, null);
/** Waterfall Cave jewellery worn together (distinct pieces of the monkey set): 2 = Crit +3 %, 3 = attack speed +6 %. The armour is one
 *  slot only, so the Zombie Mine set has no piece-count bonus. */
export const EX_SET_BONUS = {
  zombie: [],
  monkey: [{ n: 2, text: 'Crit +3%', th: 'คริติคอล +3%' }, { n: 3, text: 'Monkey Agility: attack speed +6%', th: 'ความว่องไวลิง: ความเร็วโจมตี +6%' }],
};
// PANDA MASTER SET (user 2026-11-01, the panda event: game/qilin_event.js EVENTS.panda, drops game/panda_event.js): 9 job weapons + 5 pieces any job can wear,
// Lv 1 gear for new players, the same size as the Yellow Turban Set (user 2026-11-01: "ทำบอสแพนด้าให้ง่ายหน่อยสำหรับมือใหม่ ของเลเวล 1"), crafted at Bruno from the event's materials (the boss's Bamboo Heart in every recipe). Icons assets/src/panda_event/cut_pd_items.py.
Object.assign(EX_MATS, {
  pd_fur: { name: 'Panda Fur', th: 'ขนแพนด้า', tier: 'common', from: 'panda' },
  pd_bamboo: { name: 'Jade Bamboo Node', th: 'ข้อไผ่หยก', tier: 'common', from: 'panda' },
  pd_tea: { name: 'Golden Tea Leaves', th: 'ใบชาทอง', tier: 'common', from: 'panda' },
  pd_beads: { name: 'Temple Prayer Beads', th: 'ลูกประคำวัด', tier: 'rare', from: 'panda' },
  pd_token: { name: 'Panda Token', th: 'เหรียญแพนด้า', tier: 'token', from: 'panda' },
  pd_heart: { name: 'Bamboo Heart', th: 'หัวใจไผ่', tier: 'legend', from: 'panda', boss: true },
});
const PW = (fur, bamboo) => ({ pd_heart: 1, pd_beads: 1, pd_token: 10, pd_bamboo: bamboo, pd_fur: fur });
const PA = (fur, tea) => ({ pd_heart: 1, pd_beads: 1, pd_token: 10, pd_fur: fur, pd_tea: tea });
const PG = (id, name, th, slot, jobs, stats, recipe) => { EX_GEAR[id] = G(id, 'panda', 'A', name, th, slot, jobs, stats, recipe); };
PG('pd_sword', 'Jade Bamboo Sword', 'ดาบไผ่หยก', 'weapon', ['SW'], { atk: 4, hp: 6 }, PW(5, 8));
PG('pd_spear', 'Stone Bamboo Spear', 'ทวนไผ่ศิลา', 'weapon', ['SP'], { atk: 4, def: 1 }, PW(5, 8));
PG('pd_bow', 'Golden Bamboo Bow', 'ธนูไผ่ทอง', 'weapon', ['AC'], { atk: 4, crit: 0.02 }, PW(5, 8));
PG('pd_claws', 'Panda Claw Knives', 'มีดคู่กรงเล็บแพนด้า', 'weapon', ['AS'], { atk: 3, crit: 0.03 }, PW(8, 5));
PG('pd_staff', 'Prayer Bead Staff', 'คทาลูกประคำ', 'weapon', ['AD'], { matk: 5, mdef: 1 }, PW(5, 8));
PG('pd_guard', 'Pot-Lid Sword and Shield', 'ดาบกับโล่ฝาหม้อ', 'weapon', ['SH'], { atk: 3, def: 2, hp: 6 }, PW(5, 8));
PG('pd_hammer', 'Stone Mortar Hammer', 'ค้อนครกหิน', 'weapon', ['MC'], { atk: 5 }, PW(5, 8));
PG('pd_bomb', 'Teapot Bomb', 'หม้อชาระเบิด', 'weapon', ['BM'], { atk: 4, crit: 0.01 }, { pd_heart: 1, pd_beads: 1, pd_token: 10, pd_tea: 8, pd_fur: 5 });
PG('pd_cannon', 'Bamboo Hand Cannon', 'ปืนใหญ่กระบอกไผ่', 'weapon', ['GU'], { atk: 4, crit: 0.02 }, PW(5, 8));
PG('pd_robe', 'Master Monk Robe', 'จีวรปรมาจารย์', 'armor', 'ALL', { hp: 25, def: 2 }, PA(8, 6));
PG('pd_cloak', 'Panda Fur Cloak', 'ผ้าคลุมขนแพนด้า', 'cloak', 'ALL', { hp: 10, mdef: 2 }, PA(10, 4));
PG('pd_ring', 'Bamboo Node Ring', 'แหวนข้อไผ่', 'ring', 'ALL', { atk: 2, matk: 2 }, { pd_heart: 1, pd_beads: 1, pd_token: 10, pd_bamboo: 8, pd_tea: 6 });
PG('pd_beadlace', 'Prayer Bead Necklace', 'สร้อยลูกประคำ', 'accessory', 'ALL', { hp: 20, mdef: 1 }, PA(6, 8));
PG('pd_jade', 'Bamboo Leaf Jade', 'หยกใบไผ่', 'gem', 'ALL', { crit: 0.03, atk: 1, matk: 1 }, { pd_heart: 1, pd_beads: 1, pd_token: 10, pd_bamboo: 6, pd_tea: 8 });
EX_SET_BONUS.panda = [{ n: 2, text: 'HP +5%', th: 'HP +5%' }, { n: 4, text: 'Heal 1% max HP every 5 s', th: 'ฟื้นเลือด 1% ทุก 5 วินาที' }, { n: 6, text: 'Meditation: under 30% HP heal 15% (60 s cooldown)', th: 'นั่งสมาธิ: เลือดต่ำกว่า 30% ฟื้น 15% (คูลดาวน์ 60 วิ)' }];
// TIGER KING SET (user 2026-11-01, the tiger event: "ไม่ต้องทำไอเทมทุกอาชีพ ทำแค่บางชิ้นพอ 2-5 ชิ้น", "ของระดับ เลเวล1"): 5 Lv 1 pieces any job can wear, no weapons. Icons assets/src/tiger_event.
Object.assign(EX_MATS, {
  tg_fur: { name: 'Tiger Fur Tuft', th: 'ขนเสือพู่', tier: 'common', from: 'tiger' },
  tg_fang: { name: 'Tiger Fang', th: 'เขี้ยวเสือ', tier: 'common', from: 'tiger' },
  tg_leather: { name: 'Striped Leather', th: 'หนังลายเสือ', tier: 'common', from: 'tiger' },
  tg_token: { name: 'Tiger Token', th: 'เหรียญเสือ', tier: 'token', from: 'tiger' },
  tg_paw: { name: 'Golden Tiger Paw', th: 'อุ้งเท้าเสือทอง', tier: 'legend', from: 'tiger', boss: true },
});
const TG = (id, name, th, slot, stats, recipe) => { EX_GEAR[id] = G(id, 'tiger', 'A', name, th, slot, 'ALL', stats, Object.assign({ tg_paw: 1, tg_token: 8 }, recipe)); };
TG('tg_armor', 'Tiger Hide Vest', 'เกราะหนังเสือ', 'armor', { hp: 25, def: 2 }, { tg_leather: 8, tg_fur: 6 });
TG('tg_cloak', 'Tiger Stripe Cloak', 'ผ้าคลุมลายเสือ', 'cloak', { hp: 10, mdef: 2 }, { tg_fur: 10, tg_leather: 4 });
TG('tg_ring', 'Tiger Fang Ring', 'แหวนเขี้ยวเสือ', 'ring', { atk: 2, matk: 2 }, { tg_fang: 8, tg_fur: 6 });
TG('tg_charm', 'Tiger Claw Charm', 'เครื่องรางกรงเล็บ', 'accessory', { hp: 20, mdef: 1 }, { tg_fang: 8, tg_leather: 6 });
TG('tg_gem', "Tiger's Eye", 'อัญมณีตาเสือ', 'gem', { crit: 0.03, atk: 1, matk: 1 }, { tg_fang: 6, tg_leather: 8 });
EX_SET_BONUS.tiger = [{ n: 2, text: 'HP +5%', th: 'HP +5%' }, { n: 4, text: 'Damage +5%', th: 'Damage +5%' }, { n: 5, text: 'Tiger Spirit: attack speed +6%', th: 'วิญญาณเสือ: ความเร็วโจมตี +6%' }];
// HUNT BOOK relics (data/hunt_book.js): boss drop only, no recipe, every job can wear them. Icons items/ex/rl_<boss> (assets/src/hunt_book/make_hb_items.py cut).
for (const r of HB_ROWS.concat(HB_RETIRED_RELICS)) { const id = hbRelicId(r.boss); EX_GEAR[id] = G(id, 'relic', 'A', r.relic.th, r.relic.th, r.relic.slot, 'ALL', r.relic.stats, null); }
export const exIcon = (id) => 'items/ex/' + id;
