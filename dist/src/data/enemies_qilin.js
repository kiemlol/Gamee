// QILIN STAGE (user 2026-10-29: "ลองทำมอนเตอร์ กิเลน เป็นบอส แล้วก็พวกบริวาร ไม่เอาพวกใส่ชุดเกราะแบบมนุษย์", "กิเลน ... ตัวเด็ก",
// "เอาบริวารทั้งหมด ... เนื้อเรื่องบทที่ 1 โดยการล่ากิเลน", "ทดสอบในนี้ก่อน"): 6 baby qilin bosses + 18 mythic beast minions, BATTLE TEST
// only for now (game/march.js qilin levels). Art assets/src/qilin_stage (enemies/<id>_0..3 = idle, run, wind-up, strike, <id>_4..5 = boss
// roar / charge, <id>_walk_0..6). Merged into data/enemies.js ALL_ENEMIES. Boss kits: game/bosses_ch1.js addQilinKit.
// Drops: data/qilin_items.js (each minion drops its own materials, each boss its one legendary part).
const scale = { biome: 'march', death: 'smoke' };
const chaser = (o) => Object.assign({ ai: 'chaser', windup: 0.38, range: 85, arc: 90, cooldown: 1.05 }, o);
const hound = (o) => Object.assign({ ai: 'hound', pounceTime: 0.5, pounceDist: 420, pounceSpeed: 1100, pounceEvery: 3.0, windup: 0.4, range: 72, arc: 100, cooldown: 1.2 }, o);
const brute = (o) => Object.assign({ ai: 'brute', elite: true, slamR: 150, slamTime: 0.85, chargeTime: 0.65, chargeSpeed: 700, chargeDist: 480, range: 105, arc: 110,
  windup: 0.55, cooldown: 1.6, slamEvery: 6, chargeEvery: 6, mass: 6, knockResist: 0.7, ccResist: 0.35 }, o);
const flyer = (o) => Object.assign({ ai: 'harpy', flying: true, hover: 52, diveTime: 0.55, diveDist: 520, diveSpeed: 1050, diveEvery: 3.4, windup: 0.38, range: 62, arc: 110, cooldown: 1.3 }, o);
const F = (id, name, th, o) => Object.assign({}, scale, { id, name, th }, o);
export const QILIN_FOES = {
  qm_cloudfox:   F('qm_cloudfox', 'Cloud Fox', 'จิ้งจอกเมฆ', chaser({ hp: 30, speed: 210, dmg: 9, r: 24, height: 96, blood: '#bfe8ff', glow: '#8ae8ff', glowR: 80 })),
  qm_fawn:       F('qm_fawn', 'Qilin Fawn', 'ลูกกิเลนน้อย', chaser({ hp: 34, speed: 200, dmg: 10, r: 24, height: 100, blood: '#5adf9a' })),
  qm_pixiu:      F('qm_pixiu', 'Pixiu Cub', 'ลูกผีซิ่ว', hound({ hp: 50, speed: 215, dmg: 12, r: 28, height: 104, blood: '#ffd04a', glow: '#ffe08a', glowR: 90 })),
  qm_liondog:    F('qm_liondog', 'Flame Lion-Dog', 'สิงโตเพลิง', hound({ hp: 58, speed: 220, dmg: 12, r: 28, height: 104, blood: '#ff7a2a', glow: '#ff9a3a', glowR: 90 })),
  qm_tortoise:   F('qm_tortoise', 'Jade Horn Tortoise', 'เต่าหยกเขา', brute({ hp: 220, speed: 85, dmg: 19, swingDmg: 12, chargeDmg: 16, r: 44, height: 124, mass: 8, knockResist: 0.85, blood: '#3aa86a', glow: '#5adf9a', glowR: 110 })),
  qm_crane:      F('qm_crane', 'Thunder Crane', 'กระเรียนอัสนี', flyer({ hp: 28, speed: 225, dmg: 10, clawDmg: 7, r: 22, height: 110, blood: '#bfe0ff', glow: '#ffe45a', glowR: 80 })),
  qm_cloudwolf:  F('qm_cloudwolf', 'Cloud Wolf', 'หมาป่าเมฆ', hound({ hp: 48, speed: 230, dmg: 11, r: 28, height: 100, blood: '#9ab4ff' })),
  qm_spiritdeer: F('qm_spiritdeer', 'Spirit Deer', 'กวางวิญญาณ', chaser({ hp: 40, speed: 215, dmg: 11, r: 24, height: 108, range: 95, blood: '#c8a8ff', glow: '#7ae8ff', glowR: 90 })),
  qm_firebird:   F('qm_firebird', 'Fire Sparrow', 'นกเพลิงชาด', flyer({ hp: 26, speed: 230, dmg: 10, clawDmg: 7, r: 22, height: 100, blood: '#ff7a2a', glow: '#ffb04a', glowR: 90 })),
  qm_tiger:      F('qm_tiger', 'White Tiger Cub', 'ลูกเสือขาว', hound({ hp: 52, speed: 235, dmg: 13, r: 28, height: 100, blood: '#c0392b' })),
  qm_carp:       F('qm_carp', 'Jade Carp', 'ปลาหลีหยก', chaser({ hp: 32, speed: 195, dmg: 9, r: 24, height: 96, blood: '#5adfb0', glow: '#7affd0', glowR: 70 })),
  qm_monkey:     F('qm_monkey', 'Golden Monkey', 'วานรทอง', chaser({ hp: 30, speed: 240, dmg: 9, r: 22, height: 96, cooldown: 0.85, blood: '#c0392b' })),
  qm_boar:       F('qm_boar', 'Thunder Boar', 'หมูป่าอัสนี', brute({ hp: 160, speed: 120, dmg: 17, swingDmg: 12, chargeDmg: 20, r: 38, height: 112, chargeEvery: 4, slamEvery: 9, blood: '#8a3aa8', glow: '#ffe45a', glowR: 100 })),
  qm_rabbit:     F('qm_rabbit', 'Moon Rabbit', 'กระต่ายจันทร์', hound({ hp: 26, speed: 245, dmg: 9, r: 22, height: 100, pounceEvery: 2.4, blood: '#d8c8ff', glow: '#e0d0ff', glowR: 70 })),
  qm_xiezhi:     F('qm_xiezhi', 'Xiezhi Beast', 'เซียะจื้อ', brute({ hp: 190, speed: 105, dmg: 18, swingDmg: 12, chargeDmg: 20, r: 40, height: 116, chargeEvery: 5, blood: '#5a7aa8' })),
  qm_stonelion:  F('qm_stonelion', 'Stone Lion Pup', 'สิงโตหิน', brute({ hp: 210, speed: 95, dmg: 18, swingDmg: 12, chargeDmg: 16, r: 40, height: 112, mass: 8, knockResist: 0.85, blood: '#9a9a9a' })),
  qm_sheep:      F('qm_sheep', 'Cloud Sheep', 'แกะเมฆ', brute({ hp: 150, speed: 110, dmg: 15, swingDmg: 10, chargeDmg: 17, r: 38, height: 108, chargeEvery: 5, blood: '#e8e8f0' })),
  qm_panda:      F('qm_panda', 'Mo Beast', 'สัตว์มอ', brute({ hp: 200, speed: 95, dmg: 18, swingDmg: 13, chargeDmg: 16, r: 42, height: 116, slamEvery: 5, blood: '#555' })),
};
// 6 baby qilin bosses, one per chapter-1 boss stage (BATTLE TEST: one at random per fight). Base = the Thunder Qilin's stomp + zig-zag
// charge + a roar that calls qilin minions; each colour adds its own element (bosses_ch1.js addQilinKit).
const POOL_ALL = ['qm_cloudfox', 'qm_fawn', 'qm_monkey', 'qm_carp', 'qm_rabbit', 'qm_cloudwolf', 'qm_crane', 'qm_firebird'];
const qilin = (id, name, th, subtitle, aura, blood, sticker, extra) => ({
  id, name, th, subtitle, biome: 'march', hp: 2200, speed: 150, dmg: 24, r: 70, height: 230, ai: 'boss', boss: true, mass: 60, knockResist: 1,
  ccResist: 0.75, keepDist: 220, aura, blood, phase2Sticker: sticker,
  attacks: Object.assign({
    stomp: { r: 210, time: 0.9, dmg: 22, stun: 0.45 },
    zigzag: { legs: 3, leg: 360, angle: 35, speed: 1450, time: 0.5, width: 120, dmg: 16 },
    horn: { summon: [2, 3], pool: POOL_ALL, max: 8 },
  }, extra),
  gap: [1.5, 2.4], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.8 }, music: 'boss',
});
export const QILIN_BOSSES = {
  ql_jade:    qilin('ql_jade', 'Bixu, the Jade Qilin', 'กิเลนหยก', 'Child of the Cloud Peaks', '#5adf9a', '#3aa86a', 'THE JADE CLOUDS STIR!',
    { orbs: { n: 3, speed: 240, dmg: 12, life: 5, homing: 1.5, chain: 2, chainR: 280, chainDmg: 7 } }),
  ql_gold:    qilin('ql_gold', 'Jinyan, the Golden Flame Qilin', 'กิเลนเพลิงทอง', 'Child of the Sun Altar', '#ffb04a', '#ff8a2a', 'THE SUN BLAZES!',
    { breath: { arc: 70, sweep: 100, r: 460, time: 0.9, dur: 1.4, dmg: 6, tick: 0.4, burn: { dps: 3, dur: 2 } } }),
  ql_azure:   qilin('ql_azure', 'Leiyun, the Azure Thunder Qilin', 'กิเลนอัสนีคราม', 'Child of the Storm', '#7ac8ff', '#3a8aff', 'THUNDER ANSWERS!',
    { lightning: { count: [5, 7], r: 95, time: 1.1, dmg: 14, stun: 0.35 } }),
  ql_crimson: qilin('ql_crimson', 'Chiyan, the Crimson Ember Qilin', 'กิเลนเพลิงชาด', 'Child of the Ember Valley', '#ff5a3a', '#ff3a2a', 'THE EMBERS RAIN!',
    { embers: { count: [6, 8], r: 92, time: 1.1, dmg: 13, burn: { dps: 3, dur: 2 } } }),
  ql_silver:  qilin('ql_silver', 'Yueshuang, the Silver Moon Qilin', 'กิเลนจันทร์เงิน', 'Child of the Frozen Moon', '#bfe8ff', '#8ad0ff', 'MOONFROST FALLS!',
    { snowballs: { count: [5, 7], r: 100, time: 1.1, dmg: 15, chill: 2 } }),
  ql_star:    qilin('ql_star', 'Xingluo, the Violet Star Qilin', 'กิเลนดาราม่วง', 'Child of the Night Sky', '#c88aff', '#8a5aff', 'THE STARS FALL!',
    { lightning: { count: [6, 8], r: 90, time: 1.15, dmg: 13, stun: 0.3 }, orbs: { n: 3, speed: 230, dmg: 11, life: 5, homing: 1.4, chain: 2, chainR: 280, chainDmg: 6 } }),
};
export const QILIN_BOSS_IDS = Object.keys(QILIN_BOSSES);
for (const k in QILIN_FOES) { const e = QILIN_FOES[k]; e.sprite = 'enemies/' + k; e.boss = false; e.elite = !!e.elite; }
for (const k in QILIN_BOSSES) QILIN_BOSSES[k].sprite = 'enemies/' + k;
// Milo-rule 7-frame walks (assets/src/qilin_stage/make_walks.py + cut_walks.py): walkK filled in by assets/src/qilin_stage/install.py
export const QILIN_WALK_K = { ql_jade: 1.003, ql_gold: 1.007, ql_azure: 1.003, ql_crimson: 1.007, ql_silver: 1.013, ql_star: 1.007, qm_cloudfox: 1.01, qm_fawn: 1.007, qm_pixiu: 1.013, qm_liondog: 1.007, qm_tortoise: 1.013, qm_cloudwolf: 1.01, qm_spiritdeer: 1.01, qm_tiger: 1.007, qm_monkey: 1.0, qm_boar: 1.003, qm_rabbit: 1.003, qm_xiezhi: 1.013, qm_stonelion: 1.02, qm_sheep: 1.003, qm_crane: 1.22, qm_firebird: 1.083, qm_carp: 1.007, qm_panda: 1.007 };   // crane / firebird / carp: the walk_cut 'bounce' is the beating wings / fins, the body stays level (checked 2026-10-29)
for (const k in QILIN_WALK_K) Object.assign(QILIN_FOES[k] || QILIN_BOSSES[k], { walk: 7, walkK: QILIN_WALK_K[k] });
