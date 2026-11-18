// V3 pets (GDD_V3 §8): owned by every profile from the start; each hero equips one (any number of heroes may share a
// pet). Stats are added by stats.js computeStats (build.pet). Art: 'pets/<id>_0..3' = idle, hop, happy, sleep.
// V5: Kumo / Bubbles / Taro give "+1 Summon" (stats.summons: one summon slot each - user 2026-10-20: the ONLY source of summon slots; LDS gives party slots) + a small cute stat.
// start = copies a profile owns when the pet is first seen: 0 for every pet since 2026-10-20 (new adventurers start with NO
// pet; Mochi / Sparky / Hoot, the old free starters, are Rare pets now). legacyStart = what an OLDER save that never stored
// that pet still gets (1 for the old starters) - existing saves keep their pets.
// rarity = explicit Book / Central Market tier (else derived: start pets Rare, start-0 pets Epic). Common pets (Pomchi,
// Nibbles, Sprout) start at 0 copies, are sold by Neko, hatch most often from Pet Eggs (weight PET_EGG_WEIGHT.common).
// stats.spd is flat move speed in px/s (hero class SPD is ~250), so Pomchi's SPD +50 = about +20 % walking speed.
// 2026-10-30: the 9 pets were redrawn as Three Kingdoms-camp animals in the old pets' style (user: "เอาไปแทนตัวที่เอาออกไป"; art
// assets/src/oldgame_redraw/pets_sheet_C.png, one pose so far = frame 0; the old art is in backup/old_game). Ids kept so saves keep their pets.
export const PETS = {
  mochi: { id: 'mochi', name: 'Piglet', look: 'Round pink piglet with a curly tail', desc: 'A sturdy little piglet that soaks up hits for you.',
    stats: { hp: 40, def: 5 }, sprite: 'pets/mochi', color: '#ffb0b8', dark: '#a04a5a', h: 58, start: 0, legacyStart: 1, rarity: 'rare' },
  sparky: { id: 'sparky', name: 'Fox', look: 'Orange fox kit with a big fluffy tail', desc: 'A quick little fox whose spirit makes every hit stronger.',
    stats: { atk: 10, matk: 10 }, sprite: 'pets/sparky', color: '#ff9a40', dark: '#9a4a10', h: 60, start: 0, legacyStart: 1, rarity: 'rare' },
  hoot: { id: 'hoot', name: 'Owl', look: 'Round brown owl chick with a red scarf', desc: 'A wise little owl: magic shield, luck and quick feet.',
    stats: { mdef: 8, lucky: 5, spd: 10 }, sprite: 'pets/hoot', color: '#a8805a', dark: '#4a2a10', h: 60, flies: true, start: 0, legacyStart: 1, rarity: 'rare' },
  kumo: { id: 'kumo', name: 'Kitten', look: 'Fluffy grey kitten with a red topknot bow', desc: 'A purring kitten that calls one more friend to the fight.',
    stats: { summons: 1, hp: 10 }, sprite: 'pets/kumo', color: '#b8b8c0', dark: '#4a4a5a', h: 58, start: 0 },
  bubbles: { id: 'bubbles', name: 'Raccoon', look: 'Grey raccoon kit with a ringed tail and an eye mask', desc: 'A sneaky little raccoon that brings one more friend along.',
    stats: { summons: 1, mdef: 4 }, sprite: 'pets/bubbles', color: '#9a9aa4', dark: '#3a3a44', h: 60, start: 0 },
  taro: { id: 'taro', name: 'Panda', look: 'Chubby baby panda with a red scarf', desc: 'A sleepy panda cub that somehow attracts one more friend.',
    stats: { summons: 1, def: 4 }, sprite: 'pets/taro', color: '#f2f2ea', dark: '#3a3a3a', h: 62, start: 0 },
  pomchi: { id: 'pomchi', name: 'Puppy', look: 'Fluffy brown puppy with a gold bell collar', desc: 'Tiny legs, huge zoomies: everyone has to run to keep up.',
    stats: { spd: 50 }, sprite: 'pets/pomchi', color: '#c8884a', dark: '#6a3a10', h: 60, start: 0, rarity: 'common' },
  nibbles: { id: 'nibbles', name: 'Chick', look: 'Round little yellow chick', desc: 'A tiny chick that shares a snack when you need it.',
    stats: { hp: 25 }, sprite: 'pets/nibbles', color: '#ffe07a', dark: '#9a7a10', h: 40, start: 0, rarity: 'common' },
  sprout: { id: 'sprout', name: 'Frog', look: 'Little round green frog', desc: 'A lucky little frog: hops aside and helps you dodge.',
    stats: { lucky: 3, mdef: 2 }, sprite: 'pets/sprout', color: '#8ad880', dark: '#2e6a1e', h: 40, start: 0, rarity: 'common' },
};
// THE 24 NEW BOSSES' PETS (user 2026-11-04: "เอาบอสใหม่ 24 ตัวไอเทม และสัตว์เลี้ยงเข้าเกม"): the baby of each boss, boss drop only (game/hunt_book.js hbKill): never in eggs, Neko, the Star shop or the Central Market.
// Art assets/src/new_bosses/install_items_pets.py: 'pets/nbp_<n>_0..4' = idle, walk A, attack, KO, walk B (walk2: walking alternates 1 and 4, game/pet.js frameOf). Stats a little over the Rare pets, in the boss's own line.
const NBP = (n, name, th, look, color, dark, stats, h = 62) => ({ id: 'nbp_' + n, name, th, look, desc: `The baby of the Hunt Book boss. Only the boss itself can drop it.`, stats, sprite: 'pets/nbp_' + n, color, dark, h, start: 0, rarity: 'epic', bossPet: true, walk2: true });
export const NB_PET_LIST = [
  NBP(1, 'Fox Scholar Kit', 'ลูกจิ้งจอกบัณฑิต', 'Baby nine-tailed fox in a scholar cap', '#ffb05a', '#8a4a10', { matk: 14, lucky: 4 }),
  NBP(2, 'Bull Calf', 'ลูกกระทิงทอง', 'Baby bull with little gold horns', '#c8884a', '#5a3010', { hp: 50, atk: 8 }),
  NBP(3, 'Leaf Bear Cub', 'ลูกหมีใบไม้', 'Baby brown bear with a leaf sash', '#a8784a', '#4a2a10', { hp: 60, def: 5 }),
  NBP(5, 'Silver Wolf Pup', 'ลูกหมาป่าเงิน', 'Baby silver wolf with a blue scarf', '#c8d4e8', '#4a5a7a', { atk: 12, crit: 3 }),
  NBP(10, 'River Croc Hatchling', 'ลูกจระเข้แม่น้ำ', 'Baby crocodile with a gold shoulder plate', '#6aa86a', '#245a24', { hp: 40, mdef: 8 }),
  NBP(12, 'Black Turtle Hatchling', 'ลูกเต่าดำ', 'Baby turtle with a dark shell', '#5a8a6a', '#1e3a2a', { def: 10, mdef: 5 }),
  NBP(13, 'Spotted Fawn', 'ลูกกวางลายจุด', 'Baby spotted deer with tiny gold antlers', '#e0b070', '#7a5020', { atk: 8, hit: 6, spd: 15 }),
  NBP(14, 'Night Owlet', 'ลูกนกฮูกราตรี', 'Baby night owl with a crescent mark', '#7a7aa8', '#2a2a5a', { matk: 10, mdef: 6 }),
  NBP(26, 'Snow Yak Calf', 'ลูกจามรีหิมะ', 'Fluffy baby yak with a knitted cape', '#d8d4cc', '#5a5048', { hp: 70, mdef: 4 }),
  NBP(28, 'Immortal Crane Chick', 'ลูกนกกระเรียนเซียน', 'Baby white crane with a red crown', '#f4f0e8', '#8a2a2a', { hp: 35, matk: 10, spd: 10 }),
  NBP(29, 'Orange Kitten', 'ลูกแมวส้ม', 'Chubby orange kitten with a blue shoulder guard', '#ffa84a', '#8a4a10', { crit: 5, lucky: 5, atk: 6 }),
  NBP(39, 'Stone Gorilla Baby', 'ลูกกอริลลาหิน', 'Baby silverback with a stone bracelet', '#7a7a80', '#2a2a30', { atk: 14, def: 3 }),
  NBP(52, 'Polar Bear Cub', 'ลูกหมีขาวน้ำแข็ง', 'Baby polar bear with an ice blue guard', '#eef4f8', '#5a7a9a', { def: 8, mdef: 8 }),
  NBP(55, 'Thief Raccoon Kit', 'ลูกแรคคูนจอมโจร', 'Baby raccoon with a red scarf and a coin pouch', '#9a9aa4', '#3a3a44', { crit: 4, flee: 6, atk: 6 }),
  NBP(61, 'Shadow Panther Cub', 'ลูกเสือดำเงา', 'Baby black panther with a grey cape', '#5a5a64', '#16161e', { atk: 10, spd: 30 }),
  NBP(64, 'Fluffy Lamb', 'ลูกแกะขนปุย', 'Fluffy baby ram with little curled horns', '#f4e8d0', '#7a6030', { hp: 50, mdef: 6 }),
  NBP(66, 'Red Hawk Chick', 'ลูกเหยี่ยวแดง', 'Baby red hawk with a leather strap', '#c8603a', '#5a2410', { atk: 10, hit: 6, spd: 15 }),
  NBP(83, 'Golden Tiger Cub', 'ลูกเสือทอง', 'Baby golden tiger in a red and gold robe', '#ffc84a', '#8a5a10', { atk: 10, matk: 10 }),
  NBP(85, 'Saber Tiger Cub', 'ลูกเสือเขี้ยวดาบ', 'Baby saber tiger with two big fangs', '#e89a4a', '#6a3a10', { atk: 15, crit: 2 }),
  NBP(102, 'Bamboo Froglet', 'ลูกกบหอกไผ่', 'Little green frog in a straw cape', '#8ad870', '#2e6a1e', { hp: 40, lucky: 5, mdef: 4 }),
  NBP(123, 'Black Bear Cub', 'ลูกหมีดำ', 'Baby black bear with arm wraps', '#4a4a50', '#14141a', { hp: 30, atk: 11 }),
  NBP(125, 'War Bear Cub', 'ลูกหมีขวานคู่', 'Baby white bear with blue war paint', '#eef0f4', '#2a5aa8', { atk: 12, hp: 20 }),
  NBP(140, 'Staff Monkey Baby', 'ลูกลิงกระบอง', 'Baby brown monkey with a gold headband', '#a0683a', '#4a2a10', { atk: 10, def: 5, spd: 10 }),
  NBP(151, 'Wandering Tiger Cub', 'ลูกเสือพเนจร', 'Baby grey tiger with a patched cloak', '#a8a8a8', '#3a3a3a', { hp: 25, atk: 6, def: 4, lucky: 3 }),
];
// THE WORLD BOSSES' + TIGER + PANDA PETS (user 2026-11-04, all option A, "เอาเข้าเกมเลย"): same rules and frames as above, art assets/src/wb_pets/install_wb.py. The tiger and panda drop from their event bosses.
const WBP = (boss, name, th, look, color, dark, stats) => Object.assign(NBP(boss, name, th, look, color, dark, stats), { id: 'wbp_' + boss, sprite: 'pets/wbp_' + boss });
export const WB_PET_LIST = [
  WBP('thunder_qilin', 'Thunder Qilin Foal', 'ลูกกิเลนสายฟ้า', 'Baby white qilin with a lilac mane and a gold horn', '#f4efdc', '#8a6ab0', { matk: 12, crit: 3 }),
  WBP('jade_dragon', 'Jade Dragon Hatchling', 'ลูกมังกรหยก', 'Baby green dragon with white fur and gold antlers', '#3ab860', '#14602e', { hp: 50, matk: 9 }),
  WBP('black_tortoise', 'Old Shell Hatchling', 'ลูกเต่าดำ', 'Baby stone-blue tortoise with a mossy shell', '#6a8a8a', '#2a3a3a', { hp: 40, def: 9 }),
  WBP('vermilion_phoenix', 'Phoenix Chick', 'ลูกหงส์เพลิง', 'Baby red and orange phoenix with a gold crest', '#ff7a30', '#8a2410', { atk: 11, matk: 7 }),
  WBP('dream_baku', 'Dream Baku Calf', 'ลูกบากุกินฝัน', 'Baby indigo baku in a star nightcap', '#5a50b8', '#241e5a', { matk: 10, mdef: 7 }),
  WBP('lion_dog', 'Guardian Lion Cub', 'ลูกสิงโตเฝ้าศาล', 'Baby golden lion-dog with a curly green mane', '#f0c050', '#7a5a14', { hp: 55, def: 6 }),
  WBP('scarab_pharaoh', 'Sun Scarab Grub', 'ลูกด้วงสุริยะ', 'Baby green and gold scarab with a striped collar', '#3aa84a', '#8a6a10', { def: 8, atk: 9 }),
  WBP('white_tiger', 'White Tiger Cub', 'ลูกเสือขาว', 'Baby white tiger with a red scarf', '#f4f4f0', '#4a4a50', { atk: 14, crit: 2 }),
  WBP('panda_sage', 'Straw Hat Panda Cub', 'ลูกแพนด้าหมวกฟาง', 'Baby panda in a straw hat and wooden beads', '#f2eee0', '#2e2e2e', { hp: 45, atk: 6, matk: 6 }),
];
for (const p of NB_PET_LIST.concat(WB_PET_LIST)) PETS[p.id] = p;
/** The pets anyone can sell or hatch: everything but the boss drops. */
export const PET_TRADE_ORDER = ['mochi', 'sparky', 'hoot', 'kumo', 'bubbles', 'taro', 'pomchi', 'nibbles', 'sprout'];
export const PET_ORDER = PET_TRADE_ORDER.concat(NB_PET_LIST.map((p) => p.id), WB_PET_LIST.map((p) => p.id));
/** Pet Egg hatch weight per rarity (inventory.rollPetEgg / Book odds). */
export const PET_EGG_WEIGHT = { common: 4, rare: 3, epic: 1, boss: 0.04 };   // boss: each boss pet, about 5% for one of the 33 together (user 2026-11-04)
/** What a Pet Egg can hatch: the 9 trade pets + every boss pet. */
export const PET_EGG_POOL = PET_ORDER;
/** Copies a NEW profile starts with (0 for every pet). */
export function petStart(id) { const p = PETS[id]; return p && p.start != null ? p.start : 0; }
/** Copies an OLDER save gets for a pet it never stored (the old free starters: 1). */
export function petLegacyStart(id) { const p = PETS[id]; return p && p.legacyStart != null ? p.legacyStart : petStart(id); }
/** Pet rarity id: explicit `rarity`, else start pets 'rare' and the start-0 (+1 Summon) pets 'epic'. */
export function petRarityId(id) { const p = PETS[id]; if (!p) return 'rare'; return p.rarity || (petStart(id) === 0 ? 'epic' : 'rare'); }
/** Pet Egg weight of a pet. */
export function petEggWeight(id) { return PETS[id] && PETS[id].bossPet ? PET_EGG_WEIGHT.boss : PET_EGG_WEIGHT[petRarityId(id)] || 1; }
export const PET_FRAMES = { idle: 0, hop: 1, happy: 2, sleep: 3 };
// PET BONUS IN THE MYTEAM WARLORDS STAT SHEET (fix 2026-11-01, user: "หน้าสัตว์เลี้ยงหลังบ้าน ค่าพลังมันไม่ตรงกับตัวเกมใหม่ ... มันยังไม่เพิ่ม
// พลังจริงๆในเกมหลัก"): a pet's stats (PETS[id].stats, keys kept so saves / overrides keep working) map 1:1 onto the hero page
// stats (src/mtw/stats.js, battle scale since db_battle K = 1). The hero page (profile.battleSheet) shows them and the battle adds
// exactly the same numbers (game/stats.js computeStats -> petSheetBonus). sheet = combat stat added flat; base = a main stat
// (more STR = more Damage / MaxHP ... by the page's own rules); move / aspd = the old px/s and seconds (battle walk / swing).
export const PET_STAT_INFO = {
  hp:      { sheet: 'MaxHP',    label: 'MaxHP' },
  atk:     { sheet: 'Damage',   label: 'Damage' },
  matk:    { sheet: 'M.Dmg',    label: 'M.Dmg' },
  def:     { sheet: 'Armor',    label: 'Armor' },
  mdef:    { sheet: 'M.Def',    label: 'M.Def' },
  hit:     { sheet: 'Hit',      label: 'Hit' },
  flee:    { sheet: 'Flee',     label: 'Flee' },
  block:   { sheet: 'Block',    label: 'Block' },
  counter: { sheet: 'Counter',  label: 'Counter' },
  crit:    { sheet: 'Critical', label: 'Critical' },
  lucky:   { sheet: 'Lucky',    label: 'Lucky' },
  str:     { base: 'STR', label: 'STR' },
  agi:     { base: 'AGI', label: 'AGI' },
  int:     { base: 'INT', label: 'INT' },
  luk:     { base: 'LUK', label: 'LUK' },
  spd:     { move: true, label: 'Move speed (px/s)' },
  aspd:    { aspd: true, label: 'Attack speed (s faster)' },
  summons: { label: '+1 Summon' },
  lds:     { none: true, label: 'LDS (no effect)' },
};
/** "MaxHP +15 · Armor +5" - the pet's bonus in hero page words (Book, hero page, หลังบ้าน). */
export function petBonusText(stats, sep = ' · ') {
  const s = stats || {};
  return Object.keys(PET_STAT_INFO).filter((k) => +s[k]).map((k) => (k === 'summons' ? `+${s[k]} Summon` : `${PET_STAT_INFO[k].label.replace(/ \(.*\)$/, '')} +${s[k]}`)).join(sep);
}
/** A pet's bonus on the hero sheet: {sheet: {MaxHP, Damage, ...}, base: {STR, ...}, spd, aspd, summons} (missing = 0). */
export function petSheetBonus(stats) {
  const out = { sheet: {}, base: {}, spd: 0, aspd: 0, summons: 0 };
  const s = stats && typeof stats === 'object' ? stats : null;
  if (!s) return out;
  for (const k of Object.keys(s)) {
    const v = +s[k], I = PET_STAT_INFO[k];
    if (!I || !Number.isFinite(v) || !v) continue;
    if (I.sheet) out.sheet[I.sheet] = (out.sheet[I.sheet] || 0) + v;
    else if (I.base) out.base[I.base] = (out.base[I.base] || 0) + v;
    else if (I.move) out.spd += v;
    else if (I.aspd) out.aspd += Math.abs(v);
    else if (k === 'summons') out.summons += Math.max(0, Math.floor(v));
  }
  return out;
}
export function petDef(id) { return (id && PETS[id]) || null; }
export default PETS;
