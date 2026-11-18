// AK-47 TEST HEROES (user 2026-10-29: "ลองทำตัวละครที่ใช้ปืน ak-47", "ลองออกแบบ อาชีพและการยิง แล้วลองใส่ในเกมให้เทส", "ใส่ตัวทดสอบ จะไปยิงกิเลน").
// Six designs (assets/src/ak_hero, install_ak_heroes.py) sharing ONE job kit: the RIFLEMAN, a Gunner (class gunner, code GU) with a
// long gun -> trait +10% crit (memory feedback-gunner-kit-rule: long gun = +10% Crit; GU job = buff skill + AoE ult).
//   akrifle_basic  Burst Fire     a 3-round burst (5 under Full Auto), small spread, fast tracer bullets
//   akrifle_skill  Full Auto      buff `dur` s: +`aspd` attack speed, bursts of `burstUp` rounds, +`crit` crit
//   akrifle_ult    Bullet Storm   `dur` s of full-auto spray sweeping a `sweep` deg arc back and forth: `shots` piercing bullets
// Not in the hero database (no DB row): test heroes for the battle test, e.g. ?scene=battletest&foes=qilin&heroes=ak1,ak2,ak3,ak4,ak5,ak6
const KIT = {
  class: 'gunner', attackType: 'ranged', kitId: 'akrifle', test: true, role: 'Ranged / Rifleman',
  trait: { id: 'stargazer', name: 'Long Barrel', desc: 'Long gun: +10% crit chance.', crit: 0.1, critHeal: 0 },
  hp: 112, speed: 250,
  basic: 'akrifle_basic', skill: 'akrifle_skill', ult: 'akrifle_ult',
  basicName: 'Burst Fire', basicDesc: 'A 3-round burst of rifle bullets (700 px): 7 dmg each.',
  skillName: 'Full Auto', skillDesc: 'For 6 s: bursts of 5 rounds, +25% attack speed and +10% crit.', skillCd: 12,
  ultName: 'Bullet Storm', ultDesc: 'Holds the trigger for 2.4 s, sweeping a wide arc: 36 piercing bullets, 12 dmg each.',
  stats: {
    basic: { dmg: 7, rate: 0.62, speed: 1700, range: 700, burst: 3, gap: 0.07, spread: 3 },
    skill: { cd: 12, dur: 6, aspd: 0.25, crit: 0.1, burstUp: 5 },
    ult: { dur: 2.4, shots: 36, sweep: 70, speed: 1600, range: 780, dmg: 12, pierce: 1 },
  },
  muzzle: { x: 0.62, y: 0.5 }, botRange: 640, ultTarget: true,
  windup: { basic: 0.05, skill: 0.1, ult: 0.18 },
  icons: { skill: 'icons/kongrong_skill', ult: 'icons/kongrong_ult' },   // placeholder icons until the AK icons are drawn
  height: 104, unlock: 'test',
};
const DES = [   // id, name, th, title, tracer colours [main, core, alt, dark], body colour
  ['ak1', 'Red Band', 'หนุ่มผ้าคาดแดง', 'Rifleman of the Red Band', ['#ff5a3a', '#fff2c8', '#ffb04a', '#4a0a0a'], '#2a1418'],
  ['ak2', 'Jade Buns', 'สาวมวยคู่ชุดหยก', 'Jade Rifle Maiden', ['#5adf9a', '#f0fff4', '#c8ff8a', '#0a3a24'], '#1a3024'],
  ['ak3', 'Old Bronze', 'ทหารเก่าเคราดก', 'Bronze Veteran', ['#ffb04a', '#fff6d8', '#ffd84a', '#4a2a08'], '#3a2410'],
  ['ak4', 'Blue Mask', 'มือปืนปิดหน้า', 'Masked Marksman', ['#7ab8ff', '#f0f6ff', '#b8d8ff', '#14284a'], '#141c30'],
  ['ak5', 'Goggles', 'สาวห้าวแว่นกันลม', 'Bandit Gunner', ['#ff8a3a', '#fff0d8', '#ffd08a', '#4a1a08'], '#3a1c10'],
  ['ak6', 'White Crest', 'แม่ทัพหนุ่มขาวทอง', 'General of the White Crest', ['#ffe08a', '#ffffff', '#fff2b8', '#4a3a08'], '#2a2418'],
];
export const AK_HEROES = {};
for (const [id, name, th, title, c, body] of DES) {
  AK_HEROES[id] = Object.assign({}, KIT, { id, name, th, title, desc: 'A test hero of the new Rifleman job: a Han-era warrior with an AK-47.',
    fx: { main: c[0], core: c[1], alt: c[2], dark: c[3] }, sprite: 'heroes/' + id, color: body, lightColor: c[1], projColor: c[0],
    stats: JSON.parse(JSON.stringify(KIT.stats)),
    voice: { kill: 'Target down.', greet: 'Locked and loaded.', auto: 'Full auto!', storm: 'Bullet storm!', low: 'Reloading... cover me!', downed: 'Out of ammo...', revive: 'Back in the fight.' } });
}
export const AK_ORDER = DES.map((d) => d[0]);
