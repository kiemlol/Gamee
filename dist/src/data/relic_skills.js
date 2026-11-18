// RELIC SKILLS (user 2026-11-07: "ให้เอาสกิลเหล่านี้ไปใส่ในไอเทมวิเศษของแต่ละตัว เมื่อผู้เล่นสวมใส่ จะแสดง skill ขึ้นด้วย และจะปล่อยท่าของบอส
// ออกเองทุกๆ 30 วิ"): each of the 24 Hunt Book minibosses' relic (hunt gear rl_<boss>) carries the boss move the user picked for its icon
// (assets/src/boss_skill_icons, icon icons/boss/<boss>_sig). The hero wearing it casts the move by itself: ready at the fight start, then
// every GAME_RULES.relicSkillCd s (หลังบ้าน), damage = the hero's Damage / M.Dmg + GAME_RULES.petSkillDmg (the boss-pet skill engine,
// game/pet_skills.js kinds: rain bolt line ring seek spin charge beam wave whirl pool).
const RAINBOW = ['#ff5a6a', '#ffb03a', '#ffe84a', '#5ae07a', '#4ac0ff', '#b07aff'];
const R = (boss, row) => ['rl_' + boss, Object.assign({ boss, icon: 'icons/boss/' + boss + '_sig' }, row)];
export const RELIC_SKILLS = Object.fromEntries([
  R('nb_1', { th: 'พิรุณเพลิงเก้าหาง', en: 'Nine-Tail Fire Rain', kind: 'rain', n: 9, r: 80, c: ['#ff7a1a', '#ffd23f'], text: 'เรียกลูกไฟ 9 ลูกตกใส่ศัตรู' }),
  R('nb_2', { th: 'ขวานหมุนสายรุ้ง', en: 'Rainbow Spinning Axe', kind: 'spin', hits: 7, r: 180, c: RAINBOW, shot: 'axe', text: 'วิ่งเข้าหาศัตรูแล้วหมุนขวานทิ้งวงสายรุ้ง' }),
  R('nb_3', { th: 'พายุกระบองหมุน', en: 'Club Storm', kind: 'spin', hits: 6, r: 170, c: ['#d88a2a', '#ffd27a'], shot: 'club', text: 'วิ่งเข้าหาศัตรูแล้วหมุนกระบองเป็นพายุ' }),
  R('nb_5', { th: 'ฟันจันทร์ร้อยทิศ', en: 'Hundred Moon Slash', kind: 'ring', n: 14, rounds: 2, speed: 620, life: 0.9, R: 26, c: ['#4aa8ff', '#c8ecff'], shot: 'blade', text: 'ปล่อยคมจันทร์สีฟ้ารอบตัว 2 รอบ' }),
  R('nb_10', { th: 'คุกน้ำ', en: 'Water Prison', kind: 'whirl', time: 4, r: 170, hits: 6, c: ['#2ab0e0', '#c0f4ff'], text: 'ขังศัตรูในวังน้ำวน โดนต่อเนื่อง' }),
  R('nb_12', { th: 'เกราะกระดอง', en: 'Shell Armor', kind: 'wave', n: 2, r: 360, guard: 0.3, guardT: 5, c: ['#2a8a8a', '#a0f0e0'], text: 'กระดองเรืองแสง ลดดาเมจที่รับ 30% 5 วิ และคลื่นกระดองดันศัตรู' }),
  R('nb_13', { th: 'ธนูสายรุ้งทั่วทิศ', en: 'Rainbow Arrow Volley', kind: 'ring', n: 18, rounds: 2, speed: 760, life: 0.85, R: 22, c: RAINBOW, shot: 'arrow', text: 'ยิงธนูสายรุ้งออกรอบทิศ 2 รอบ' }),
  R('nb_14', { th: 'จันทราดวงดาว', en: 'Moon and Stars', kind: 'ring', n: 12, rounds: 3, speed: 480, life: 1.1, R: 26, turn: 0.26, c: ['#8a7aff', '#fff2a0'], shot: 'star', text: 'ปล่อยดวงดาวหมุนวนออกรอบตัว 3 รอบ' }),
  R('nb_26', { th: 'ค้อนสายฟ้า', en: 'Thunder Hammer', kind: 'bolt', n: 7, r: 95, gap: 0.16, c: ['#ffe84a', '#7ac8ff'], text: 'ทุบค้อน เรียกสายฟ้า 7 สายฟาดใส่ศัตรู' }),
  R('nb_28', { th: 'พันกระบี่ทั่วทิศ', en: 'Thousand Swords', kind: 'ring', close: true, n: 16, rounds: 3, speed: 820, life: 0.42, R: 24, c: ['#c8f4ff', '#ffffff'], shot: 'sword', text: 'กระบี่บินพุ่งออกรอบตัวระยะใกล้ 3 รอบ' }),
  R('nb_29', { th: 'ฟันสายรุ้งรอบตัว', en: 'Rainbow Whirl Slash', kind: 'spin', hits: 7, r: 175, c: RAINBOW, shot: 'blade', text: 'วิ่งเข้าหาศัตรูแล้วฟันเป็นวงสายรุ้ง' }),
  R('nb_39', { th: 'ปาหิน', en: 'Rock Throw', kind: 'rain', n: 4, r: 115, sprite: 'fx/nb_rock_', c: ['#b89a5a', '#ffe0a0'], text: 'ขว้างก้อนหินใหญ่ 4 ก้อนใส่ศัตรู' }),
  R('nb_52', { th: 'ขวานน้ำแข็งทั่วทิศ', en: 'Ice Axes All Around', kind: 'ring', n: 12, rounds: 2, speed: 640, life: 0.9, R: 28, c: ['#7ae0ff', '#e8fbff'], shot: 'axe', text: 'ขวานน้ำแข็งพุ่งออกรอบทิศ 2 รอบ' }),
  R('nb_55', { th: 'ควันพิษ', en: 'Poison Smoke', kind: 'pool', n: 3, time: 5, r: 120, hits: 6, c: ['#5ad04a', '#c8ff8a'], text: 'ปาควันพิษ 3 วงใต้เท้าศัตรู โดนต่อเนื่อง' }),
  R('nb_61', { th: 'เงาวิ่งฟัน', en: 'Shadow Chain', kind: 'charge', legs: 4, w: 80, c: ['#7a4ac8', '#e0c8ff'], text: 'เงาพุ่งฟันต่อเนื่องไปยังศัตรู 4 ตัว' }),
  R('nb_64', { th: 'หมุนช็อตสายฟ้า', en: 'Spinning Thunder Shock', kind: 'spin', hits: 7, r: 185, c: ['#ffd23f', '#9ac8ff'], text: 'วิ่งเข้าหาศัตรูแล้วหมุนปล่อยไฟฟ้ารอบตัว' }),
  R('nb_66', { th: 'สาดธนูหมู่', en: 'Arrow Rain', kind: 'rain', n: 12, r: 62, fall: 0.3, c: ['#ff5a3a', '#ffe0a0'], text: 'สาดฝนธนูลงใส่ศัตรู 12 จุด' }),
  R('nb_83', { th: 'ลูกไฟเพลิง', en: 'Flame Fireballs', kind: 'seek', n: 4, speed: 640, R: 38, c: ['#ff5a1a', '#ffd23f'], shot: 'orb', text: 'ยิงลูกไฟ 4 ลูกไล่ตามศัตรู' }),
  R('nb_85', { th: 'พุ่งกระแทก', en: 'Ram Charge', kind: 'charge', legs: 2, w: 130, c: ['#ff5a3a', '#ffe0a0'], text: 'พุ่งชนเป็นแนวตรง 2 ครั้ง' }),
  R('nb_102', { th: 'ปาหอกไผ่', en: 'Bamboo Spear Throw', kind: 'seek', n: 5, speed: 760, R: 30, c: ['#5ac04a', '#e0ffb0'], shot: 'arrow', text: 'ขว้างหอกไผ่ 5 เล่มไล่ตามศัตรู' }),
  R('nb_123', { th: 'คลื่นพลังดำขาว', en: 'Black and White Waves', kind: 'wave', n: 4, r: 460, c: ['#2a2a3a', '#ffffff'], text: 'ปล่อยคลื่นพลังดำขาวกระจายรอบตัว 4 ระลอก' }),
  R('nb_125', { th: 'ขวานหมุน', en: 'Whirling Axes', kind: 'spin', hits: 7, r: 180, c: ['#ff5a3a', '#ffd0a0'], shot: 'axe', text: 'วิ่งเข้าหาศัตรูแล้วหมุนขวานคู่' }),
  R('nb_140', { th: 'ฟาดรัว', en: 'Rapid Staff Strikes', kind: 'spin', hits: 9, r: 165, c: ['#ff7a2a', '#9ac8ff'], shot: 'club', text: 'วิ่งเข้าหาศัตรูแล้วฟาดกระบองรัว ไฟและสายฟ้า' }),
  R('nb_151', { th: 'ไม้เท้าแสงหยก', en: 'Jade Light Staff', kind: 'beam', n: 3, w: 66, len: 980, c: ['#4ad08a', '#d8ffe8'], text: 'ยิงลำแสงหยก 3 สายใส่ศัตรู' }),
]);
export const relicSkillOf = (relicId) => RELIC_SKILLS[String(relicId || '').replace(/^hunt:/, '')] || null;
/** The relic skill of a hero's worn hunt gear list ([{id}] from game/hunt_equip.js huntWorn), or null. */
export const wornRelicSkill = (worn) => { for (const g of worn || []) { const S = relicSkillOf(g && g.id); if (S) return S; } return null; };
