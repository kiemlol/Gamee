// BOOK - MyTeam Warlords pages (user 2026-11-01: "หน้า book rules ให้แก้ไขเอาของเกมเก่าออก ให้บอกแค่ของเกมใหม่ และบอกพวกสถานะผิดปกติต่างๆ /
// card เอาออก / monster ให้เหลือแค่ของเกมใหม่ และบอกด้วยไอเทมอะไรดรอปที่ตัวไหนบ้าง / boss ก็เหลือบอสหลักกับบอสเวิดไว้ / item เอาของใหม่มาแสดงด้วย
// ของผ้าเหลืองกับกิเลน"). The Rules pages of the new game (numbers read live from the data), what each foe / boss really drops (the same
// tables the battles roll: game/qilin_hunt.js HUNTS, game/exp_dungeon.js DUNGEONS), the main + World Boss list, and the new gear
// (Yellow Turban set + Lv 1 basics, Qilin set, Explore dungeon gear) for the Items tab. Used by scenes/codex_pages.js.
import { T, Page, INK_SOFT } from './codex_text.js';
import { MTW_FORMULA as MF, V3, LINE_BUFF } from '../data/config.js';
import { HUNTS, huntItem } from '../game/qilin_hunt.js';
import { DUNGEONS } from '../game/exp_dungeon.js';
import { YT_GEAR, YT_BASIC, YT_MATS, YT_SET_BONUS, YT_BASIC_DROP, YT_SET_DROP, statLine } from '../data/yt_items.js';
import { QILIN_GEAR, QILIN_MATS, QILIN_SET_BONUS } from '../data/qilin_items.js';
import { EX_GEAR, EX_MATS, EX_SET_BONUS, exIcon } from '../data/exp_items.js';
import { WB_CALENDAR, WB_TROPHY } from '../data/world_boss.js';
import { CH1_BOSSES } from '../data/enemies_ch1.js';
import { ZS2_BOSSES } from '../data/enemies_zs2.js';
import { EXD_BOSSES } from '../data/enemies_exd.js';
import { itemName, itemIcon, MATERIALS, gearLine } from '../data/items.js';
import { PERSUADE, PRISON } from '../game/captives.js';
import { COMMANDS } from '../game/command.js';

const H = (text, o = {}) => Object.assign({ k: 'h', text }, o);
const Pp = (text, o = {}) => Object.assign({ k: 'p', text }, o);
const NOTE = (text) => ({ k: 'p', text, size: 20, italic: true, color: INK_SOFT });
const BUL = (items) => ({ k: 'bul', items: items.filter(Boolean) });
const pc = (v) => `${Math.round(v * 1000) / 10}%`;

// ================================================================== RULES (the new game only)
const EFFECT_TH = { stun: 'มึน', freeze: 'แช่แข็ง', bleed: 'เลือดไหล', poison: 'พิษ', burn: 'ไฟไหม้', paralysis: 'อัมพาต', wet: 'เปียก', cold: 'หนาว', blind: 'ตาบอด', fear: 'หวาดกลัว' };
const EFFECT_ICON = { stun: 'eye', freeze: 'snow', bleed: 'heart', poison: 'skull', burn: 'flame', paralysis: 'star', wet: 'feather', cold: 'snow', blind: 'eye', fear: 'skull' };
function effectRow(id, d) {
  const parts = [];
  if (d.stun) parts.push(`หยุดนิ่ง ${d.stun} วิ ต่อการโดน`);
  if (d.flat) parts.push(d.flatTotal ? `เสียเลือด ${d.flat} หน่วย ตลอดเวลาที่ติด` : `เสียเลือด ${d.flat} หน่วย/วิ`);
  for (const k of ['Damage', 'M.Dmg', 'Armor', 'M.Def', 'Hit', 'Flee', 'Block', 'Counter', 'Critical', 'Lucky', 'Speed', 'Spell']) if (d[k]) parts.push(`${k} -${d[k]}`);
  return [`**${EFFECT_TH[id] || id}**`, parts.join(' · ')];
}
const JOB_TH = { SW: 'ดาบ', SP: 'ทวน', AC: 'ธนู', AS: 'มีดคู่', AD: 'เวท', SH: 'ดาบโล่', MC: 'ค้อน', BM: 'ระเบิด', GU: 'ปืน', ALL: 'ทุกอาชีพ' };
const jobText = (j) => (Array.isArray(j) ? j.map((x) => JOB_TH[x] || x).join(', ') : JOB_TH[j] || j || 'ทุกอาชีพ');

export const MTW_RULES = [
  { id: 'army', title: 'กองทัพ (MYTEAM)', icon: { art: 'icons/rule_army', glyph: 'shield' }, build: () => [
    H('จัดทัพ 3 แถว', { glyph: 'shield' }),
    Pp('กองทัพมี 3 แถว คือ **ทัพหน้า ทัพกลาง ทัพหลัง** แถวละ 3 ช่อง (รวม 9) ทุก **+1 Summon** ของตัวหลัก (สัตว์เลี้ยง / ไอเทม) ปลดช่องเพิ่มได้ 1 ช่องที่ผู้เล่นเลือกเอง สูงสุด 15 ช่อง'),
    { k: 'table', cols: [0.3, 0.7], head: true, boldFirst: true, rows: [['แถว', 'บัฟประจำแถว'],
      ['ทัพหน้า', `กันกายภาพ / เวท +${pc((LINE_BUFF.front && LINE_BUFF.front.def) || 0)}`],
      ['ทัพกลาง', `ตีกายภาพ / เวท +${pc((LINE_BUFF.mid && LINE_BUFF.mid.atk) || 0)}`],
      ['ทัพหลัง', `Critical +${Math.round(((LINE_BUFF.back && LINE_BUFF.back.crit) || 0) * 100)}`]] },
    Pp(`ทรีต "เมื่อลงในกองทัพ" เพิ่มบัฟให้ **แถวที่ขุนพลตัวนั้นยืน** ซ้อนกันได้ เห็นเป็นป้ายสีเขียวใต้แถวในหน้าจัดทัพ และบนป้ายแถวตอนสู้`),
    BUL(['ตัวที่ผู้เล่นบังคับ และตัวอาชีพหลัก อยู่ในทัพเสมอ', 'ขุนพลตัวซ้ำเป็นขุนพลแยกกัน (เลเวล / ทรีตของตัวเอง) แต่ทัพเดียวกันใส่ได้ตัวเดียว', 'ขุนพลที่ออกสำรวจ เฝ้าป้อม หรือเฝ้าคุก ไม่ไปรบ และต้องเอาออกจากทัพก่อนจึงส่งไปสำรวจได้']),
  ] },
  { id: 'commands', title: 'คำสั่งในสนาม F1-F4', icon: { art: 'icons/rule_commands', glyph: 'sword' }, build: () => [
    H('คำสั่งกองทัพ', { glyph: 'sword' }),
    { k: 'grid', cols: 2, artH: 90, cells: COMMANDS.map((c) => ({ art: c.icon, glyph: 'star', color: c.color, title: `${c.key} ${c.th}`, text: {
      protect: 'ทุกคนรวมตัวรอบผู้นำ ไม่วิ่งไปไกล', line: 'ธนู / เวท / ปืน อยู่หลัง ที่เหลือยืนแถวหน้า', charge: 'ทุกคนบุกตีศัตรูที่ใกล้ที่สุด', guard: 'สายประชิดตั้งกำแพงโล่ สายยิงยืนแถวสอง' }[c.id] || '' })) },
    NOTE('AUTO ให้ CPU บังคับตัวหลักแทน กดสั่งเองเมื่อไรก็ได้ ใช้ได้เฉพาะสมาชิกพรีเมียม'),
  ] },
  { id: 'formula', title: 'สูตรการต่อสู้', icon: { art: 'icons/rule_formula', glyph: 'sword' }, build: () => [
    H('ดาเมจ', { glyph: 'sword' }),
    Pp(`**ดาเมจ = พลังโจมตี - เกราะ + สุ่ม ${MF.rand[0]}-${MF.rand[1]}** (กายภาพใช้ Damage กับ Armor, เวทใช้ M.Dmg กับ M.Def) ติด Critical x${MF.critMult}`),
    H('ลำดับการตัดสินแต่ละฮิต', { glyph: 'shield' }),
    { k: 'table', cols: [0.26, 0.74], head: true, boldFirst: true, rows: [['ขั้น', 'กฎ'],
      ['Critical', 'โอกาส = Critical ของผู้ตี - Lucky ของเป้าหมาย ติดแล้วข้ามขั้นที่เหลือ'],
      ['Block', 'โอกาส = Block ของเป้า - Counter ของผู้ตี **กันได้เฉพาะกายภาพ** ไม่เสียเลือด'],
      ['Counter', 'โอกาส = Counter ของเป้า - Block ของผู้ตี **ประชิดสู้ประชิดเท่านั้น** (สายยิงโดนไม่ได้) เป้าตีสวนกลับ'],
      ['Hit / Miss', `กายภาพเท่านั้น: Hit มากกว่า Flee = โดน ไม่งั้นโอกาสโดน = 100 - (Flee - Hit) อย่างน้อย ${MF.hitFloor}%`],
      ['Lucky', `โอกาสหลบทั้งฮิต = Lucky % (เวทหลบได้ ${pc(V3.luckyMagic)} ของค่า) Lucky 100 = หลบทุกการตีกายภาพ`]] },
    NOTE('ศัตรูไม่มีหน้าค่าพลัง: ใช้ค่ากลางตามระดับ ปกติ / อีลิต / บอส'),
  ] },
  { id: 'effects', title: 'สถานะผิดปกติ', icon: { art: 'icons/rule_effects', glyph: 'skull' }, build: () => [
    H('สถานะผิดปกติ', { glyph: 'skull', color: '#a0302a' }),
    Pp(`โดนสถานะแต่ละครั้ง = **เลเวล +1** (สูงสุด ${MF.effects.maxLvl}) และนับเวลาใหม่ **${MF.effects.dur} วิ** ทุกตัวเลขในตาราง **x เลเวล**`),
    { k: 'table', cols: [0.24, 0.76], head: true, boldFirst: true, rows: [['สถานะ', 'ผล (ต่อเลเวล)']].concat(Object.entries(MF.effects.list).map(([id, d]) => effectRow(id, d))) },
    BUL([`บอสโดนดาเมจต่อเนื่องเพียง ${pc(MF.dotBoss)}`, 'ทรีต PRISONER (นักโทษ) ทำให้สถานะหายเร็วขึ้น 50%', 'ทรีต VAGABOND (คนพเนจร) ไม่โดนสกิลสภาพอากาศของศัตรู']),
  ] },
  { id: 'lives', title: 'หัวใจชุบชีวิต', icon: { art: 'icons/rule_lives', glyph: 'heart' }, build: () => [
    H('หัวใจ', { glyph: 'heart', color: '#a0302a' }),
    Pp('ในด่าน ขุนพลแต่ละตัวมี **หัวใจ 2 ดวง** (ล้มแล้วลุกได้ 2 ครั้ง) ล้มครั้งที่ 3 = ออกจากการรบ หัวใจแสดงมุมขวาบนของการ์ดขุนพลด้านล่างจอ'),
    BUL(['ทรีต BASTARD (ลูกนอกสมรส) +1 หัวใจ', 'ทรีต TRUSTING เสียหัวใจแล้วเรียกสหายระดับ SS มาช่วย 1 คน', 'ถ้าทั้งทัพล้มหมด = แพ้ด่าน']),
  ] },
  { id: 'traits', title: 'ทรีตขุนพล', icon: { art: 'icons/rule_traits', glyph: 'star' }, build: () => [
    H('ทรีตขุนพล', { glyph: 'star' }),
    Pp('ขุนพลทุกตัวสุ่มทรีต **อาชีพเก่า 1 อัน** และ **นิสัย 2 อัน** ตอนได้ตัว ตัวซ้ำสุ่มทรีตไม่ซ้ำกับตัวเดิม'),
    BUL(['ค่าพลังของทรีตบวก / ลบค่าจริงในหน้าขุนพลและในการรบ', 'ความสามารถของทรีตทำงานจริง: บัฟแถว เรียกสหาย ฟื้นเลือด ไอเทมระหว่างสู้ ความเร็วสำรวจ ฯลฯ ดูทุกอันได้ที่แท็บ Traits ในหน้านี้']),
  ] },
  { id: 'captives', title: 'เชลยและคุก', icon: { art: 'icons/rule_captives', glyph: 'shield' }, build: () => [
    H('จับเชลย', { glyph: 'shield' }),
    Pp(`ชนะดวลหรือล้มบอส มีโอกาสจับขุนพลศัตรูเป็นเชลย เลือก **ประหาร** (+${PERSUADE.execute} Gold Token) หรือ **รับเข้าทีม** (ชวนฟรี 1 ครั้ง ไม่สำเร็จส่งเข้าคุก)`),
    Pp('จับได้ทุกครั้ง แม้มีตัวนั้นอยู่แล้ว - รับเข้าทีมได้เป็น **ตัวซ้ำ** (ขุนพลแยก ชื่อเดิม)'),
    BUL([`ในคุก: ชวนครั้งละ ${PERSUADE.cost} Gold Token โอกาส ${pc(PERSUADE.base)} +${pc(PERSUADE.perTry)} ทุกครั้งที่ไม่สำเร็จ (สูงสุด ${pc(PERSUADE.max)})`, `ปล่อยตัวได้ค่าไถ่ ${PERSUADE.ransom} Gold Token`,
      `เชลยพยายามหนีทุกชั่วโมง ส่งขุนพลไปเฝ้าคุกได้ ${PRISON.slots} ช่อง (ตัวละ ${pc(PRISON.perGuard)} + เลเวล, สูงสุด ${pc(PRISON.maxCatch)}) ทรีต SOLDIER +15%`]),
  ] },
  { id: 'warmap', title: 'War Map ป้อมและหมู่บ้าน', icon: { art: 'icons/rule_warmap', glyph: 'star' }, build: () => [
    H('ยึดจุดบน War Map', { glyph: 'star' }),
    Pp('ผ่านบอสเตียวก๊กแล้ว ป้อมและหมู่บ้านบนแผนที่เปิดให้ยึด (ออนไลน์ แย่งกับผู้เล่นอื่น) ยึดได้มีโล่ 1 ชั่วโมง ส่งขุนพลไปเฝ้าด้วยหน้าจัดทัพแบบเดียวกับทัพหลัก'),
    BUL(['ป้อมให้ **ตะกร้าผลไม้** หมู่บ้านให้ **ปลาย่าง** เข้ากระเป๋า กดใช้เพิ่ม Stamina', 'ทรีต FISHERMAN ที่เฝ้าอยู่ เสบียง +20%', 'ถูกยึดคืนจะได้จดหมายแจ้ง ขุนพลกลับบ้าน']),
  ] },
  { id: 'stamina', title: 'Stamina และ ATpower', icon: { art: 'icons/rule_stamina', glyph: 'flame' }, build: () => [
    H('Stamina', { glyph: 'flame' }),
    Pp('เข้าด่านเนื้อเรื่องใช้ Stamina ฟื้น +1 ทุกชั่วโมงจริง ตะกร้าผลไม้ / ปลาย่าง จาก War Map เติมได้'),
    H('ATpower', { glyph: 'sword' }),
    Pp('ATpower ใช้กับ PvP ฟื้น +1 ทุกชั่วโมง ยา ATpower เติมได้เกินเต็ม'),
  ] },
  { id: 'levels', title: 'เลเวล AP SK', icon: { art: 'icons/rule_levels', glyph: 'star' }, build: () => [
    H('เลเวลขุนพล', { glyph: 'star' }),
    Pp('ขุนพลทุกตัวที่ไปรบได้ EXP เต็ม เลเวลอัปได้ AP ไปเพิ่มค่าพลังในหน้าขุนพล และ SK ไปอัปสกิล'),
    BUL(['ขุนพลตัวซ้ำเก็บเลเวลของตัวเอง', 'เปลี่ยนอาชีพที่ร้าน Pip: ฟรีถ้าตัวหลักเลเวลต่ำกว่า 20 คืน AP / SK ทั้งหมด']),
  ] },
  { id: 'tokens', title: 'เหรียญ', icon: { art: 'icons/rule_tokens', glyph: 'sun' }, build: () => [
    H('เหรียญในเกม', { glyph: 'sun' }),
    BUL(['**Silver Token** ดรอปจากศัตรูในด่าน (ทรีต SERVANT +10%)', '**Gold Token** ดรอปจากศัตรู ค่าไถ่ และประหารเชลย (ทรีต TAILOR +10%)', '**Star Token** เหรียญพิเศษ ไม่ดรอปจากการรบ ได้จากรางวัลรายวัน Battle Pass ใช้สุ่มขุนพลและซื้อสกิน']),
  ] },
];

// No **bold** in the Rules text (user 2026-11-01: "แก้คำอธิบายทำไมมีสีแดง แถมทับกับตัวอักษร"): the Book draws bold Thai in the red accent
// and measures it too narrow, so a bold run overlapped the next word. Plain ink only.
const unbold = (x) => (typeof x === 'string' ? x.replace(/\*\*/g, '') : x);
const clean = (b) => {
  if (!b || typeof b !== 'object') return b;
  const o = Object.assign({}, b);
  if (o.text) o.text = unbold(o.text);
  if (Array.isArray(o.items)) o.items = o.items.map(unbold);
  if (Array.isArray(o.rows)) o.rows = o.rows.map((r) => r.map(unbold));
  if (Array.isArray(o.cells)) o.cells = o.cells.map((c) => Object.assign({}, c, { text: unbold(c.text), title: unbold(c.title) }));
  return o;
};
for (const r of MTW_RULES) { const b = r.build; r.build = () => b().map(clean); }

// ================================================================== DROPS (the battle tables)
/** Icon of a drop id (YT / Qilin / Explore materials and gear, or a main-bag item). */
export function dropIcon(id) {
  if (YT_MATS[id] || YT_GEAR[id] || YT_BASIC[id]) return HUNTS.yt.icon(id);
  if (QILIN_MATS[id] || QILIN_GEAR[id]) return HUNTS.qilin.icon(id);
  if (EX_MATS[id] || EX_GEAR[id]) return exIcon(id);
  return itemIcon(id);
}
export function dropName(id) {
  const g = YT_MATS[id] || YT_GEAR[id] || YT_BASIC[id] || QILIN_MATS[id] || QILIN_GEAR[id] || EX_MATS[id] || EX_GEAR[id];
  return (g && (g.th || g.name)) || itemName(id);
}
const cell = (id, text, color = '#6a4a2a') => ({ art: dropIcon(id), glyph: 'star', color, title: dropName(id), text });
/** What foe `id` (def) drops: grid cells, or null. */
export function foeDropCells(id, def) {
  const out = [];
  if (/^ex[zm]_/.test(id)) {   // Explore dungeon foes
    const D = DUNGEONS[id.startsWith('exz_') ? 'zombie' : 'monkey'];
    if (D) { for (const m of D.mats) out.push(cell(m, 'วัตถุดิบดันเจี้ยน')); out.push(cell(D.rare, 'ของหายาก', '#2a6a8a')); }
    return out.length ? out : null;
  }
  for (const h of ['yt', 'qilin']) {
    const U = HUNTS[h], tbl = U.DROPS[id];
    if (!tbl) continue;
    for (const [m, ch] of tbl) out.push(cell(m, `โอกาส ${pc(Math.min(1, ch * U.rate * (U.lootMul || 1)))}`));
    if (def && def.elite) for (const [m, ch] of U.eliteRare(id)) out.push(cell(m, `อีลิต ${pc(ch * (U.lootMul || 1))}`, '#2a6a8a'));
    if (U.mark) out.push(cell(U.mark, def && def.elite ? 'อีลิตดรอปเสมอ' : `โอกาส ${pc(U.markChance * (U.lootMul || 1))}`, '#b8860b'));
    if (U.BASIC) out.push({ art: dropIcon(Object.keys(U.BASIC)[0]), glyph: 'shield', color: '#3a6a2a', title: 'ของสวมใส่ Lv 1', text: `โอกาส ${pc(def && def.elite ? YT_BASIC_DROP.elite : YT_BASIC_DROP.minion)}` });
    if (U.setDrop) out.push({ art: dropIcon(Object.keys(U.GEAR)[0]), glyph: 'shield', color: '#8a6a0a', title: 'ชุดผ้าเหลือง 1 ชิ้น', text: `โอกาส ${pc(def && def.elite ? YT_SET_DROP.elite : YT_SET_DROP.minion)} (ด่าน 1-${YT_SET_DROP.upTo})` });
    return out;
  }
  // a foe with no drop table of its own (Chapter 2 soldiers, duel champions ...): Silver / Gold Tokens and the stage's 1-5 pieces only
  return [{ art: 'items/feather_bundle', glyph: 'star', color: '#6a7a8a', title: 'Silver Token', text: 'ดรอปทุกตัว' }, { art: 'items/gold_coin', glyph: 'sun', color: '#b8860b', title: 'Gold Token', text: 'ดรอปบางครั้ง' }];
}
/** Main bosses (Chapters + Explore dungeons) and the World Bosses. */
export const MAIN_BOSS_IDS = [...Object.keys(CH1_BOSSES), ...Object.keys(ZS2_BOSSES)];
export const EXPLORE_BOSS_IDS = Object.keys(EXD_BOSSES);   // the monkey + zombie dungeon bosses (user 2026-11-04: their own group in the Book)
export const WORLD_BOSS_IDS = WB_CALENDAR.slice();
export function bossDropCells(id) {
  const out = [];
  for (const h of ['yt', 'qilin']) {
    const U = HUNTS[h], part = U.BOSS_DROP[id];
    if (!part) continue;
    out.push(cell(part, 'ชิ้นส่วนบอส ดรอปเสมอ', '#a0302a'));
    for (const [m, ch, a, b] of U.BOSS_EXTRA) out.push(cell(m, `${pc(ch)} x${a === b ? a : `${a}-${b}`}`, '#2a6a8a'));
    if (U.BASIC) out.push({ art: dropIcon(Object.keys(U.BASIC)[0]), glyph: 'shield', color: '#3a6a2a', title: 'ของสวมใส่ Lv 1', text: 'ดรอปเสมอ 1 ชิ้น' });
    return out;
  }
  if (/^ex[zm]_/.test(id)) { const D = DUNGEONS[id.startsWith('exz_') ? 'zombie' : 'monkey']; if (D) { out.push(cell(D.part, 'ชิ้นส่วนบอส', '#a0302a')); out.push(cell(D.rare, 'ของหายาก', '#2a6a8a')); } return out; }
  if (/^ch\d_/.test(id)) {   // a chapter boss without its own part: the shared boss extras of the Yellow Turban table
    for (const [m, ch, a, b] of HUNTS.yt.BOSS_EXTRA) out.push(cell(m, `${pc(ch)} x${a === b ? a : `${a}-${b}`}`, '#2a6a8a'));
    return out;
  }
  if (WB_TROPHY[id]) { out.push(cell(WB_TROPHY[id], 'ถ้วยรางวัลบอสโลก (รางวัลตามดาเมจ / เลเวลที่ล้ม)', '#a0302a')); return out; }
  return out.length ? out : null;
}
/** Which foes drop item `id` (reverse of the tables): [names]. */
export function droppedByFoes(id, nameOf) {
  const out = [];
  for (const h of ['yt', 'qilin']) {
    const U = HUNTS[h];
    for (const f in U.DROPS) if (U.DROPS[f].some(([m]) => m === id) || (U.eliteRare(f) || []).some(([m]) => m === id)) out.push(nameOf(f));
    for (const b in U.BOSS_DROP) if (U.BOSS_DROP[b] === id) out.push(nameOf(b) + ' (บอส)');
  }
  return [...new Set(out)];
}

// ================================================================== ITEMS (the new gear)
/** Groups for the Items tab: [{label, color, items: [{id, name, icon, slot, sub, page()}]}]. */
export function mtwItemGroups(nameOf) {
  const G = [];
  const recipe = (r) => Object.entries(r || {}).map(([m, n]) => cell(m, `x${n}`));
  const page = (id, g, set, bonus) => () => new Page([
    { k: 'feat', icon: { art: dropIcon(id), glyph: 'shield', ring: false }, iconSize: 150, title: g.th || g.name,
      text: [`ช่อง: ${{ weapon: 'อาวุธ', armor: 'ชุดเกราะ', cloak: 'ผ้าคลุม', ring: 'แหวน', accessory: 'เครื่องประดับ', gem: 'อัญมณี' }[g.slot] || g.slot || '-'}`,
        g.jobs || g.job ? `อาชีพ: ${jobText(g.jobs || g.job)}` : null, gearLine(g) ? `ค่าพลัง: ${gearLine(g)}` : g.stat ? `ค่าพลัง: ${g.stat}` : null].filter(Boolean).join('\n') },
    g.recipe ? H('สูตรคราฟ (ช่างตีเหล็ก Bruno)', { glyph: 'star' }) : null,
    g.recipe ? { k: 'grid', cols: 4, artH: 70, cells: recipe(g.recipe) } : null,
    bonus && bonus.length ? H(`โบนัส${set}`, { glyph: 'star' }) : null,
    bonus && bonus.length ? BUL(bonus.map((b) => `ใส่ ${b.n} ชิ้น: ${b.th || b.text}`)) : null,
    (() => { const by = droppedByFoes(id, nameOf); return by.length ? Pp(`**ดรอปจาก:** ${by.join(', ')}`) : null; })(),
  ]);
  const add = (label, color, src, set, bonus) => G.push({ label, color, items: Object.values(src).map((g) => ({ id: g.id, name: g.th || g.name, icon: dropIcon(g.id), sub: gearLine(g) || g.stat || jobText(g.jobs || g.job), page: page(g.id, g, set, bonus) })) });
  // The Book's Items tab (user 2026-11-04): general weapons + wearables first, then Yellow Turban, then zombie, then the bandit cloak + ring. Everything else stays out of the list for now; the game data is untouched.
  const exSet = (set) => Object.values(EX_GEAR).filter((g) => g.set === set);
  add('อาวุธและของสวมใส่ทั่วไป', '#6a8a3a', YT_BASIC, '', null);
  add('ชุดผ้าเหลือง', '#c8a020', YT_GEAR, 'ชุดผ้าเหลือง', YT_SET_BONUS);
  add('ของซอมบี้', '#6a5aa0', exSet('zombie'), 'ของซอมบี้', EX_SET_BONUS.zombie);
  add('ของโจร', '#8a4a3a', exSet('bandit'), '', null);
  return G;
}
