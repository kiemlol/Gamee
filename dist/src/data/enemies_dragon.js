// DRAGON STAGE (user 2026-10-28: "ลองทำด่านที่บอสเป็นมังกรเวิด แล้วทำมอนต์มังกรใหม่ๆมาร่วมด่านเป็นมอนเตอร์", picks "บอส 1 + มอน 1-8").
// Art assets/src/dragon_stage (enemies/<id>_0..3 = idle, run, wind-up, strike + <id>_walk_0..6). Only the BATTLE TEST uses them for now
// (game/march.js bt levels). Merged into data/enemies.js ALL_ENEMIES. Boss kit: game/bosses_ch1.js addDragonKit.
const scale = { biome: 'march', death: 'smoke' };
export const DRAGON_FOES = {   // beasts only (user 2026-10-29: "บริวารมังกร 4 5 6 เอาออก" - the spearman, archer and priest are gone; art in assets_archive/dragon_humanoids)
  dr_imp: Object.assign({}, scale, { id: 'dr_imp', name: 'Fire Drakeling', th: 'ลูกมังกรไฟ', hp: 30, speed: 200, dmg: 9, r: 22, height: 90,
    ai: 'chaser', windup: 0.35, range: 85, arc: 90, cooldown: 1.0, blood: '#ff7a2a', glow: '#ff9a3a', glowR: 80 }),
  dr_turtle: Object.assign({}, scale, { id: 'dr_turtle', name: 'Dragon Turtle', th: 'เต่ามังกร', hp: 240, speed: 85, dmg: 20, swingDmg: 13, chargeDmg: 17,
    r: 44, height: 130, ai: 'brute', elite: true, slamR: 170, slamTime: 0.9, chargeTime: 0.7, chargeSpeed: 600, chargeDist: 420, range: 115, arc: 110,
    windup: 0.6, cooldown: 1.7, slamEvery: 5, chargeEvery: 8, mass: 8, knockResist: 0.85, ccResist: 0.4, blood: '#3aa86a', glow: '#5adf9a', glowR: 120 }),
  dr_wyvern: Object.assign({}, scale, { id: 'dr_wyvern', name: 'Wyvern Hatchling', th: 'ไวเวิร์นน้อย', hp: 26, speed: 225, dmg: 10, clawDmg: 7, r: 22, height: 100,
    ai: 'harpy', flying: true, hover: 52, diveTime: 0.55, diveDist: 520, diveSpeed: 1100, diveEvery: 3.4, windup: 0.38, range: 62, arc: 110,
    cooldown: 1.3, blood: '#8a5aff', glow: '#a07aff', glowR: 80 }),
  dr_thunder: Object.assign({}, scale, { id: 'dr_thunder', name: 'Thunder Drake', th: 'มังกรสายฟ้า', hp: 60, speed: 230, dmg: 12, r: 28, height: 100,
    ai: 'hound', pounceTime: 0.5, pounceDist: 420, pounceSpeed: 1150, pounceEvery: 2.8, windup: 0.4, range: 70, arc: 100, cooldown: 1.2,
    blood: '#3a7aff', glow: '#ffe45a', glowR: 100 }),
  dr_hound: Object.assign({}, scale, { id: 'dr_hound', name: 'Horned Dragon Hound', th: 'สุนัขมังกรเขา', hp: 150, speed: 125, dmg: 18, swingDmg: 12, chargeDmg: 20,
    r: 38, height: 120, ai: 'brute', slamR: 140, slamTime: 0.8, chargeTime: 0.6, chargeSpeed: 820, chargeDist: 600, range: 100, arc: 100,
    windup: 0.5, cooldown: 1.5, slamEvery: 9, chargeEvery: 4, mass: 5, knockResist: 0.6, ccResist: 0.3, blood: '#8a3aa8', glow: '#ff8a3a', glowR: 110 }),
};
export const DRAGON_BOSSES = {
  dr_boss: {
    id: 'dr_boss', name: 'Qinglong, Jade Cloud Dragon', th: 'มังกรหยกเมฆา', subtitle: 'Lord of the Storm Clouds', biome: 'march', hp: 2400, speed: 120, dmg: 26,
    r: 80, height: 300, ai: 'boss', boss: true, mass: 70, knockResist: 1, ccResist: 0.8, keepDist: 260, aura: '#5adf9a', blood: '#3aa86a',
    phase2Sticker: 'STORM OF THE JADE DRAGON!',
    attacks: {
      breath: { arc: 70, sweep: 100, r: 520, time: 0.9, dur: 1.5, dmg: 7, tick: 0.4, burn: { dps: 3, dur: 2 } },
      tail: { arc: 150, r: 290, time: 0.7, dmg: 24 },
      lightning: { count: [5, 7], r: 100, time: 1.1, dmg: 16, stun: 0.35 },
      horn: { summon: [2, 4], pool: ['dr_imp', 'dr_imp', 'dr_thunder', 'dr_wyvern', 'dr_wyvern'], max: 9 },
    },
    gap: [1.6, 2.5], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.78 }, music: 'boss',
  },
};
// bosses 2-5 (user 2026-10-28: "ทำบอสมังกรทุกแบบให้แรนด่อมออกมา"): one is picked at random per fight (game/march.js, stage boss = a list).
// Their attack numbers are copied from the bosses whose moves they borrow (data/enemies.js after the merge: DRAGON_BORROW).
const dragon = (id, name, th, subtitle, aura, blood, sticker, extra) => Object.assign({}, DRAGON_BOSSES.dr_boss, {
  id, name, th, subtitle, aura, blood, phase2Sticker: sticker, attacks: Object.assign({ tail: DRAGON_BOSSES.dr_boss.attacks.tail, horn: DRAGON_BOSSES.dr_boss.attacks.horn }, extra) });
Object.assign(DRAGON_BOSSES, {
  dr_boss2: dragon('dr_boss2', 'Zhuque Flame, Crimson Dragon', 'มังกรเพลิงชาด', 'Lord of the Burning Sky', '#ff7a2a', '#ff6a1a', 'THE SKY IS ON FIRE!',
    { breath: DRAGON_BOSSES.dr_boss.attacks.breath, meteors: { count: [8, 10], r: 100, time: 1.15, dmg: 16, burn: { dps: 3, dur: 2 } } }),   // + meteors (numbers were the old cinder drake's)
  dr_boss3: dragon('dr_boss3', 'Canglan, Azure Tide Dragon', 'มังกรวารีคราม', 'Lord of the Deep Tides', '#5ab4ff', '#3a8aff', 'THE TIDE RISES!',
    { breath: Object.assign({}, DRAGON_BOSSES.dr_boss.attacks.breath, { burn: null }), orbs: { n: 3, speed: 260, dmg: 14, life: 5, homing: 1.6, chain: 2, chainR: 300, chainDmg: 8 } }),   // + homing orbs (numbers were the old thunder qilin's)
  dr_boss4: dragon('dr_boss4', 'Xuanjia, Black-Gold War Dragon', 'มังกรศึกทมิฬ', 'Lord of the Iron Legion', '#ffcc33', '#5a3a1a', 'IRON LEGION, MARCH!', {}),   // + slam / charge (Xu Zhu)
  dr_boss5: dragon('dr_boss5', 'Baishuang, Silver Frost Dragon', 'มังกรน้ำแข็งเงิน', 'Lord of the Endless Winter', '#bfe8ff', '#8ad0ff', 'ENDLESS WINTER!', { breath: { arc: 90, arc2: 140, sweepArc: 70, r: 440, time: 0.85, dur: 1.2, dmg: 9, chill: 2.2 }, snowballs: { count: [5, 8], r: 105, time: 1.1, dmg: 18, chill: 2 } }),   // + frost breath / snowballs (yeti king)
});
for (const k in DRAGON_BOSSES) { const B = DRAGON_BOSSES[k]; B.height = Math.round(B.height * 1.2); B.r = Math.round(B.r * 1.2); }   // user 2026-11-04: "ปรับบอสมังกรให้ตัวใหญ่ขึ้น 20%"
export const DRAGON_BORROW = { dr_boss4: { yt_xuzhu: ['slam', 'charge'] } };   // the old TK4 boss moves are written in above (2026-10-30)
export const DRAGON_BOSS_IDS = ['dr_boss', 'dr_boss2', 'dr_boss3', 'dr_boss4', 'dr_boss5'];
for (const k in DRAGON_FOES) { const e = DRAGON_FOES[k]; e.sprite = 'enemies/' + k; e.boss = false; e.elite = !!e.elite; e.dragonEv = true; }
for (const k in DRAGON_BOSSES) { DRAGON_BOSSES[k].sprite = 'enemies/' + k; DRAGON_BOSSES[k].dragonEv = true; }
// Milo-rule 7-frame walks (assets/src/dragon_stage/make_walks.py + cut_walks2.py): walkK = H(walk_0) / H(idle), assets/src/dragon_stage/install.py
// wyvern / thunder drake: their walk_cut "bounce" (body-top row) is the beating wings / spiky mane; the EYE moves 1 / 5 px (cut_walks2.py
// redraw c, checked 2026-10-28) - within the Milo rule
export const DRAGON_WALK_K = { dr_boss: 1.003, dr_boss2: 1.003, dr_boss3: 1.003, dr_boss4: 1.003, dr_boss5: 1.017, dr_imp: 1.003, dr_turtle: 1.013, dr_wyvern: 1.06, dr_thunder: 1.003, dr_hound: 1.003 };
for (const k in DRAGON_WALK_K) Object.assign(DRAGON_FOES[k] || DRAGON_BOSSES[k], { walk: 7, walkK: DRAGON_WALK_K[k] });
