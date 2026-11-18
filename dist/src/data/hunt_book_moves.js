// HUNT BOOK trophy hall text (user 2026-11-03: "แจกแจงทุกรายละเอียดของบอสแต่ละตัว", design "หอถ้วยรางวัล"): Thai names of the boss moves by kit attack id; all numbers come from the boss's own def.attacks, so a balance change shows here by itself.
// The move list itself = the boss's real kit (game/hunt_book_foes.js hbMoves).
export const MOVE_TH = {
  slam: 'ทุบพื้น', charge: 'พุ่งชน', spin: 'หมุนตัวกวาด', horn: 'เรียกบริวาร', volley: 'ยิงชุด', embers: 'ฝนไฟตก', lightning: 'สายฟ้าฟาด', orbs: 'ลูกแก้วไล่ล่า',
  stomp: 'กระทืบพื้น', zigzag: 'พุ่งซิกแซก', breath: 'พ่นลมหายใจ', snowballs: 'ลูกหิมะตก', roll: 'กลิ้งพุ่ง', spikes: 'หนามไผ่', meditate: 'นั่งสมาธิฟื้นเลือด', split: 'แยกร่างเงาไผ่',
  claws: 'พุ่งกรงเล็บ', sweep: 'กวาดดาบ', waves: 'คลื่นดาบ', roar: 'คำรามเรียกพล', bubbles: 'ฟองน้ำ', jet: 'ลำน้ำ', splash: 'กระโจนน้ำ', prison: 'คุกน้ำ', spout: 'พ่นน้ำขึ้นฟ้า', dive: 'ดิ่งพุ่ง', tail: 'ฟาดหาง',
  fissure: 'แผ่นดินแยก', spit: 'พ่นฟอง', swoop: 'โฉบลง', feathers: 'ยิงขนนก', zap: 'ช็อตไฟฟ้า', basic: 'ฟาดสองครั้ง', fan: 'ยิงกระจาย', sweep2: 'กวาด', shards: 'ยิงน้ำแข็ง', claw: 'กรงเล็บไฟ', pounce: 'ตะครุบ', burst: 'ระเบิดรอบตัว', cleave: 'ฟันใหญ่', hop: 'กระโดดทับ', cross: 'ฟันกากบาท', bombs: 'ปาถุงพิษ', nova: 'ไอเย็นระเบิด', beam: 'ลำแสง', gust: 'ปีกพัด',
  thunderfall: 'สายฟ้าฟาด', tsunami: 'คลื่นยักษ์', chainstorm: 'สายฟ้าลูกโซ่', tentacle: 'ฟาดหนวด', starfall: 'ฝนดาวตก', orbit: 'ดาววงโคจร', chain: 'สายฟ้าแพร่', constellation: 'กรงกลุ่มดาว', galaxy: 'ทะเลดาราหมุน', abyss: 'ห้วงลึกดูดกลืน', supernova: 'ซูเปอร์โนวา', meteors: 'อุกกาบาตตก',
};
export const MOVE_NOTE = { split: 'เฉพาะอีเวนต์ · แยกออก 3 ร่าง', supernova: 'เฉพาะตอนคลั่ง · หลบเข้าฟองทะเล' };
const N = (v) => (Array.isArray(v) ? `${v[0]}-${v[1]}` : v);
/** Short facts of one move from its numbers. */
export function moveFacts(id, a) {
  const o = [];
  if (MOVE_NOTE[id]) o.push(MOVE_NOTE[id]);
  if (!a) return o.join(' · ');
  const n = a.count || a.n || a.rounds || a.shots || a.hits || a.legs || a.passes || a.hops;
  if (n != null) o.push(`${N(n)} ครั้ง`);
  if (a.summon != null) o.push(`เรียก ${N(a.summon)} ตัว`);
  if (a.r) o.push(`รัศมี ${a.r}`);
  else if (a.len) o.push(`ยาว ${a.len}`);
  else if (a.dist) o.push(`ระยะ ${a.dist}`);
  const w = a.cast || a.time; if (w) o.push(`ง้าง ${w} วิ`);
  if (a.stun) o.push(`ชะงัก ${a.stun} วิ`);
  if (a.hold) o.push(`ขัง ${a.hold} วิ`);
  if (a.healPct) o.push(`ฟื้น ${Math.round(a.healPct * 100)}%`);
  if (a.cd) o.push(`ทุก ${a.cd} วิ`);
  return o.slice(0, 4).join(' · ');
}
/** What the signature move asks of the player, by its shape (game/boss_signatures.js). */
export const SIG_SHAPE = {
  rush: ['พุ่งใส่ติดกัน', 'กดหลบผ่านตอนมันพุ่งเข้ามา'], pull: ['ดูดทุกคนเข้าหาตัว แล้วระเบิด', 'กดหลบออกจากวงก่อนดูดจบ'], ring: ['คลื่นแผ่จากตัวบอสหลายระลอก', 'กดหลบทะลุคลื่นทีละระลอก'],
  chase: ['วงตามตัวฮีโร่ แล้วล็อกระเบิด', 'วิ่งออกจากวงตอนมันหยุดตาม'], chain: ['ฟาดลงทางที่ฮีโร่กำลังเดินไป', 'เปลี่ยนทิศเดินบ่อย ๆ'], rain: ['วงตกทั่วสนาม', 'ดูวงแล้วเดินออก อย่ายืนนิ่ง'], grid: ['ลำแสงเป็นแถวสลับกัน', 'ขยับสองจังหวะตามแถวที่ว่าง'],
};
