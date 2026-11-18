// 16 NEW YELLOW TURBAN FOES (user 2026-10-29: "วาดบริวารเพิ่มพวกธนูกับตัวใหม่ลงไปอีลิทด้วย", "วาดพวกซอมบี้เพิ่ม", "เอาทุกตัว"): 5 archers,
// 5 elites and 6 infected (humans only). Art assets/src/yt_new (designs ytn_*.png, poses make_poses_ytn.py, walks make_walks_ytn.py,
// install_ytn.py: the 4 poses on one canvas -> enemies/<id>_0..3 + _walk_0..6; height = the canvas drawn so the idle figure stands
// as tall as the old foes of its kind). Moves borrow the old Yellow Turban AIs (enemy_ai.js). Merged into data/enemies.js MARCH_FOES;
// Chapter 1 pools: game/chapter1.js YTN_ADD.
const yt = { biome: 'march', blood: '#c0392b', death: 'smoke' };
const goo = { biome: 'march', blood: '#9ad83a', death: 'goo', glow: '#b8f04a', glowR: 90 };
const elite = { elite: true, mass: 6, knockResist: 0.75, ccResist: 0.4, glowR: 140 };
const F = (base, id, name, th, o) => Object.assign({}, base, { id, name, th, sprite: 'enemies/' + id, boss: false, elite: !!o.elite }, o);
const archer = (o) => Object.assign({ ai: 'archer', keepDist: 400, aimTime: 0.6, cooldown: 2.0, projSpeed: 680, arrowColor: '#f1dfb0' }, o);

export const YTN_FOES = {
  // ---- archers (regulars)
  ytn_a1: F(yt, 'ytn_a1', 'Yellow Turban Crossbowman', 'โจรผ้าเหลืองหน้าไม้', archer({ hp: 26, speed: 120, dmg: 11, r: 20, height: 125, aimTime: 0.75, cooldown: 2.4, projSpeed: 900, arrowColor: '#d8c890' })),
  ytn_a2: F(yt, 'ytn_a2', 'Yellow Turban Fire Archer', 'โจรผ้าเหลืองธนูไฟ', archer({ hp: 24, speed: 125, dmg: 9, r: 20, height: 127, arrowColor: '#ff8a3a', glow: '#ff9a3a', glowR: 80 })),
  ytn_a3: F(yt, 'ytn_a3', 'Yellow Turban Lookout Archer', 'สาวธนูผ้าเหลือง', archer({ hp: 20, speed: 140, dmg: 7, r: 18, height: 124, aimTime: 0.45, cooldown: 1.6 })),
  ytn_a4: F(yt, 'ytn_a4', 'Old Longbow Hunter', 'ตาแก่ธนูยาว', archer({ hp: 26, speed: 110, dmg: 12, r: 20, height: 141, keepDist: 480, aimTime: 0.85, cooldown: 2.6, projSpeed: 820 })),
  ytn_a5: F(yt, 'ytn_a5', 'Yellow Turban Bamboo Archer', 'โจรผ้าเหลืองธนูไผ่', archer({ hp: 30, speed: 120, dmg: 9, r: 21, height: 124 })),
  // ---- elites
  ytn_e1: F(yt, 'ytn_e1', 'Yellow Turban Halberd Guard', 'ทหารง้าวผ้าเหลือง', Object.assign({}, elite, { hp: 360, speed: 112, dmg: 19, sweepDmg: 16, thrustDmg: 14, r: 42, height: 201,
    ai: 'anubis', dashTime: 0.7, dashDist: 480, dashSpeed: 1100, dashEvery: 6, sweepR: 180, sweepTime: 0.8, sweepEvery: 5, range: 165, arc: 60, windup: 0.5, cooldown: 1.6, shield: 0.4, glow: '#ffd060' })),
  ytn_e2: F(yt, 'ytn_e2', 'Hook-Sword Assassin Captain', 'นักฆ่าดาบขอ', Object.assign({}, elite, { hp: 290, speed: 150, dmg: 12, dashDmg: 18, r: 36, height: 177,
    ai: 'knight', comboHits: 4, arc: 120, range: 135, windup: 0.35, comboTime: 0.28, dashTime: 0.55, dashDist: 520, dashSpeed: 1250, cooldown: 1.4, dashEvery: 4, glow: '#ff6a3a' })),
  ytn_e3: F(yt, 'ytn_e3', 'Yellow Turban Drum Warlord', 'ยักษ์ตีกลองผ้าเหลือง', Object.assign({}, elite, { hp: 420, speed: 100, dmg: 23, swingDmg: 15, chargeDmg: 19, r: 46, height: 189,
    ai: 'brute', slamR: 190, slamTime: 0.9, chargeTime: 0.7, chargeSpeed: 720, chargeDist: 560, range: 125, arc: 110, windup: 0.6, cooldown: 1.7, slamEvery: 4, chargeEvery: 8, mass: 8, knockResist: 0.85, glow: '#ff9a3a' })),
  ytn_e4: F(yt, 'ytn_e4', 'Taoist Battle Priest', 'นักพรตดาบยันต์', Object.assign({}, elite, { hp: 240, speed: 105, dmg: 13, r: 30, height: 181,
    ai: 'mage', keepDist: 420, orbSpeed: 290, homing: 1.8, castTime: 0.6, cooldown: 2.4, orbColor: '#ffe04a',
    summonId: 'ytz2_1', summonEvery: 10, summonCount: 2, summonMax: 6, mass: 4, knockResist: 0.5, ccResist: 0.3, glow: '#ffe04a', glowR: 160 })),
  ytn_e5: F(yt, 'ytn_e5', 'Yellow Turban Spear Captain', 'หัวหน้าทวนผ้าเหลือง', Object.assign({}, elite, { hp: 340, speed: 120, dmg: 18, sweepDmg: 14, thrustDmg: 16, r: 40, height: 206,
    ai: 'anubis', dashTime: 0.6, dashDist: 540, dashSpeed: 1200, dashEvery: 5, sweepR: 170, sweepTime: 0.75, sweepEvery: 6, range: 170, arc: 50, windup: 0.45, cooldown: 1.5, shield: 0.3, glow: '#ffd060' })),
  // ---- infected (regulars)
  ytn_z1: F(goo, 'ytn_z1', 'Infected Archer', 'ซอมบี้ธนู', archer({ hp: 34, speed: 115, dmg: 10, r: 22, height: 124, arrowColor: '#b8f04a' })),
  ytn_z2: F(goo, 'ytn_z2', 'Infected Drummer Boy', 'ซอมบี้เด็กตีกลอง', { hp: 30, speed: 120, dmg: 8, r: 20, height: 106,
    ai: 'shaman', keepDist: 380, healR: 260, heal: 12, healEvery: 4, orbSpeed: 280, castTime: 0.5, cooldown: 2.8 }),
  ytn_z3: F(goo, 'ytn_z3', 'Infected Cook', 'ซอมบี้พ่อครัว', { hp: 70, speed: 115, dmg: 16, r: 28, height: 128,
    ai: 'chaser', windup: 0.65, range: 115, arc: 110, cooldown: 1.6, mass: 3, knockResist: 0.4 }),
  ytn_z4: F(goo, 'ytn_z4', 'Infected Taoist', 'ซอมบี้นักพรต', { hp: 36, speed: 110, dmg: 11, r: 22, height: 150,
    ai: 'shaman', keepDist: 430, healR: 200, heal: 8, healEvery: 6, orbSpeed: 300, castTime: 0.5, cooldown: 2.4 }),
  ytn_z5: F(goo, 'ytn_z5', 'Infected Miner', 'ซอมบี้คนงานเหมือง', { hp: 54, speed: 130, dmg: 14, r: 24, height: 155,
    ai: 'chaser', windup: 0.55, range: 115, arc: 100, cooldown: 1.4 }),
  ytn_z6: F(goo, 'ytn_z6', 'Infected Door-Bearer', 'ซอมบี้ถือประตู', { hp: 64, speed: 115, dmg: 11, sweepDmg: 10, thrustDmg: 11, r: 26, height: 122,
    ai: 'anubis', dashTime: 0.6, dashDist: 360, dashSpeed: 900, dashEvery: 8, sweepR: 120, sweepTime: 0.6, sweepEvery: 9, range: 110, arc: 90, windup: 0.5, cooldown: 1.6, shield: 0.6, mass: 3, knockResist: 0.5 }),
};
// walk scale (install_ytn.py: walk figure = idle figure); filled in when the walks are installed
export const YTN_WALK_K = {'ytn_a1': 0.987,  'ytn_a2': 0.957,  'ytn_a3': 0.981,  'ytn_a4': 0.962,  'ytn_a5': 0.987,  'ytn_e1': 0.968,  'ytn_e2': 0.974,  'ytn_e3': 0.938,  'ytn_e4': 0.971,  'ytn_e5': 0.971,  'ytn_z1': 0.965,  'ytn_z2': 0.968,  'ytn_z3': 0.965,  'ytn_z4': 0.781,  'ytn_z5': 0.78,  'ytn_z6': 0.974};
for (const k in YTN_WALK_K) if (YTN_FOES[k]) Object.assign(YTN_FOES[k], { walk: 7, walkK: YTN_WALK_K[k] });
