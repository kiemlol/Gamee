// THE NEW BEAST BOSSES (user 2026-11-04: "ให้นายคิดสกิลทั้งหมด แต่ผมจะคิดสกิลเฉพาะตัว", "ทำไมไม่ทำสกิลในเกม"). Art assets/src/new_bosses -> assets/img/bosses/nb_<n>_0..3 + _walk_0..6. Kits game/bosses_ch1.js KITS.nb_<n>, moves game/enemy_nb.js.
// No event yet: test fight only, ?scene=battletest&foes=nb&boss=<n> (game/march.js nb<bg>_<n> levels). Hunt Book rows wait in data/hunt_book_new.js. Merged into data/enemies.js BOSSES.
export const NB_BOSSES = {
  nb_1: { id: 'nb_1', name: 'Kyubi the Nine-Tailed Strategist', th: 'จิ้งจอกเก้าหาง ยอดกุนซือ', subtitle: 'Strategist of the Burning Tails', biome: 'forest', ai: 'boss', boss: true,
    hp: 1300, speed: 110, dmg: 20, r: 66, height: 300, sprite: 'bosses/nb_1', walk: 7, walkK: 1.0, mass: 60, knockResist: 1, ccResist: 0.7, keepDist: 320, aura: '#ff9a3a', blood: '#ffcf8a', music: 'boss',
    phase2Sticker: 'เก้าหางคลั่ง!', gap: [1.5, 2.3], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      firerain: { cast: 1.0, n: 26, gap: 0.09, r: 92, time: 0.85, dmg: 18, reach: 1050, cd: 13, label: 'พิรุณเพลิงเก้าหาง!' },   // the user's move, look A
      spirits: { cast: 0.7, n: 6, speed: 520, life: 5, r: 52, dmg: 15, hitGap: 0.7, reach: 1050, cd: 17, label: 'ภูตไฟจิ้งจอก!' },   // the user's move, look C: each splits on its first bounce
      fan: { cast: 0.5, n: 5, spread: 0.2, speed: 520, life: 2.4, dmg: 13 },
      blink: { cast: 0.45, r: 210, time: 0.7, dist: 430, dmg: 18, cd: 9, label: 'กลจิ้งจอก!' },
      sweep: { r: 250, time: 0.75, dmg: 20, near: 330, cd: 6, label: 'กวาดเก้าหาง!' },
    } },
  nb_2: { id: 'nb_2', name: 'Gyuma the Buffalo Warlord', th: 'ขุนศึกปีศาจกระทิง', subtitle: 'Warlord of the Rainbow Charge', biome: 'forest', ai: 'boss', boss: true,
    hp: 1500, speed: 105, dmg: 22, r: 72, height: 320, sprite: 'bosses/nb_2', walk: 7, walkK: 1.014, mass: 90, knockResist: 1, ccResist: 0.8, keepDist: 220, aura: '#ffe14d', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'กระทิงคลั่ง!', gap: [1.5, 2.3], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      charge: { n: 3, time: 0.42, speed: 1800, dist: 1500, over: 300, dmg: 22, cd: 11, label: 'พุ่งชนสายรุ้ง!' },   // the user's move: a fast charge, glowing rainbow
      stomp: { crouch: 0.3, air: 1.05, high: 620, r: 300, dmg: 30, stun: 0.5, cracks: 7, len: 720, width: 76, delay: 0.55, crackDmg: 20, cd: 14, label: 'กระทืบแผ่นดินแตก!' },   // the user's move: leaps, lands, the ground splits and erupts
      axe: { cast: 0.6, speed: 1050, back: 1250, dist: 1050, R: 118, dmg: 20, hitGap: 0.45, fan: 0.38, cd: 9, label: 'ขวานหมุนสายรุ้ง!' },   // the user's move: throws its axe, spinning, see-through and glowing; it comes back
      chop: { reach: 130, r: 190, time: 0.65, dmg: 24, stun: 0.3, near: 340, cd: 5, label: 'จามขวาน!' },
      fissure: { len: 900, width: 90, time: 0.75, dmg: 20, cast: 0.55 },
      roar: { r: 380, time: 0.8, dmg: 12, knock: 340, slow: { amt: 0.35, dur: 2 }, cd: 16, label: 'คำรามศึก!' },
    } },
  nb_3: { id: 'nb_3', name: 'Dakuma the Deep Forest Wrestler', th: 'หมีศึกแห่งป่าลึก', subtitle: 'Wrestler of the Deep Forest', biome: 'forest', ai: 'boss', boss: true,
    hp: 1600, speed: 115, dmg: 20, r: 74, height: 300, sprite: 'bosses/nb_3', walk: 7, walkK: 1.01, mass: 90, knockResist: 1, ccResist: 0.8, keepDist: 150, aura: '#a8f070', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'หมีคลั่ง!', gap: [1.4, 2.2], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      spin: { cast: 0.45, time: 4, tick: 0.4, r: 240, dmg: 13, chase: 165, tough: 0.8, cd: 13, label: 'พายุกระบองหมุน!' },   // the user's move: spins, hits all around, takes 80% less damage while it spins
      leap: { crouch: 0.3, air: 0.85, high: 460, r: 240, dmg: 28, stun: 0.6, cracks: 5, cd: 8, label: 'กระโดดฟาดกระบอง!' },   // the user's move: jumps onto a hero and smashes the club down; twice in phase 2
      hurl: { cast: 0.55, dash: 0.42, dist: 560, stop: 300, fly: 0.3, dmg: 46, stun: 0.6, cd: 11, label: 'พุ่งปากระบอง!' },   // user 2026-11-08: dashes, then throws the club hard at one hero
      swing: { reach: 130, r: 180, time: 0.6, dmg: 22, near: 330, cd: 4, label: 'เหวี่ยงกระบอง!' },
      honey: { cast: 0.5, n: 3, spread: 170, r: 115, fly: 0.75, life: 3.5, tick: 0.7, dmg: 4, slow: { amt: 0.45, dur: 1 }, reach: 700, cd: 9, label: 'ไหน้ำผึ้ง!' },
    } },
  nb_5: { id: 'nb_5', name: 'Ginro the Silver Wolf General', th: 'แม่ทัพหมาป่าเงิน', subtitle: 'General of the Blue Moon', biome: 'forest', ai: 'boss', boss: true,
    hp: 1300, speed: 135, dmg: 18, r: 62, height: 300, sprite: 'bosses/nb_5', walk: 7, walkK: 1.003, mass: 60, knockResist: 1, ccResist: 0.7, keepDist: 240, aura: '#5fb4ff', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'จันทร์คลั่ง!', gap: [1.3, 2.0], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      slash: { cast: 0.6, rounds: 3, gap: 0.55, dirs: 6, len: 680, width: 74, time: 0.42, dmg: 15, turn: 0.52, cd: 11, label: 'ฟันจันทร์ร้อยทิศ!' },   // the user's move: blue glowing slashes in many directions, with an aura
      thrust: { cast: 0.55, n: 16, gap: 0.1, len: 820, width: 46, cone: 0.36, dmg: 8, cd: 12, label: 'กระหน่ำแทงลำแสง!' },   // the user's move: rapid thrusts of blue light
      lunge: { time: 0.5, speed: 1500, dist: 900, over: 160, dmg: 18, cd: 6, label: 'พุ่งแทง!' },
      sweep: { r: 230, time: 0.6, dmg: 20, near: 300, cd: 5, label: 'กวาดง้าว!' },
    } },
  nb_10: { id: 'nb_10', name: 'Wani the River Lord', th: 'จระเข้เจ้าแห่งสายน้ำ', subtitle: 'Lord of the Great River', biome: 'forest', ai: 'boss', boss: true,
    hp: 1500, speed: 100, dmg: 20, r: 78, height: 300, sprite: 'bosses/nb_10', walk: 7, walkK: 1.003, mass: 90, knockResist: 1, ccResist: 0.8, keepDist: 240, aura: '#39d6e0', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'แม่น้ำคลั่ง!', gap: [1.5, 2.3], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      storm: { cast: 0.7, n: 3, speed: 320, life: 6.5, r: 95, dmg: 14, hitGap: 0.6, pull: 70, reach: 1050, cd: 15, label: 'พายุน้ำหมุน!' },   // the user's move: water storms that spin and sweep everywhere
      prison: { n: 2, r: 115, cast: 0.8, time: 1.0, hold: 5, pct: 0.05, cd: 16, label: 'คุกน้ำ!' },   // the user's move: the koi's water prison (game/enemy_fish.js)
      spear: { cast: 0.55, n: 16, gap: 0.1, len: 800, width: 46, cone: 0.34, dmg: 8, cd: 11, label: 'แทงตรีศูลรัว!' },   // the user's move: rapid thrusts, green and blue in turn
      bite: { reach: 130, r: 175, time: 0.55, dmg: 24, near: 320, cd: 4, label: 'งับ!' },
      geyser: { cast: 0.5, n: 4, spread: 240, r: 105, time: 0.8, gap: 0.16, dmg: 16, cd: 8, label: 'น้ำพุพิโรธ!' },
    } },
  nb_12: { id: 'nb_12', name: 'Genbu the Iron Turtle', th: 'เต่าดำเกราะเหล็ก', subtitle: 'Guardian of the Black Waters', biome: 'forest', ai: 'boss', boss: true,
    hp: 1800, speed: 85, dmg: 18, r: 80, height: 300, sprite: 'bosses/nb_12', walk: 7, walkK: 1.0, mass: 120, knockResist: 1, ccResist: 0.85, keepDist: 200, aura: '#5fe07a', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'เต่าดำคลั่ง!', gap: [1.6, 2.4], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      shell: { cast: 0.6, time: 9, reflect: 0.1, cd: 16, label: 'เกราะกระดอง!' },   // the user's move: a shell buff, reflects 10% of the physical damage taken
      spin: { n: 3, time: 0.5, speed: 1250, dist: 1200, over: 260, dmg: 20, cd: 10, label: 'กระดองหมุนพุ่งชน!' },   // the user's move: spins inside the shell and charges
      slam: { crouch: 0.3, air: 0.95, high: 520, r: 260, dmg: 26, stun: 0.4, bubbles: 22, speed: 250, life: 3.2, R: 30, bubbleDmg: 12, cd: 12, label: 'กระแทกกระดอง!' },   // the user's move: jumps, lands on its shell, glowing bubbles of many colours fly out and leave heroes wet
      mace: { reach: 130, r: 175, time: 0.6, dmg: 22, near: 320, cd: 4, label: 'ฟาดตะบอง!' },
      spit: { cast: 0.5, n: 5, spread: 0.24, speed: 330, life: 3, R: 26, dmg: 9 },
    } },
  nb_13: { id: 'nb_13', name: 'Shika the Star Deer Archer', th: 'กวางดาวยอดนักธนู', subtitle: 'Archer of the Starlit Forest', biome: 'forest', ai: 'boss', boss: true,
    hp: 1250, speed: 125, dmg: 20, r: 60, height: 310, sprite: 'bosses/nb_13', walk: 7, walkK: 1.01, mass: 50, knockResist: 1, ccResist: 0.65, keepDist: 420, aura: '#ffd23f', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'กวางดาวคลั่ง!', gap: [1.4, 2.1], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      volley: { cast: 0.6, rounds: 4, gap: 0.42, n: 14, speed: 640, life: 2.6, dmg: 12, r: 26, turn: 0.2, cd: 12, label: 'ธนูสายรุ้งทั่วทิศ!' },   // the user's move: arrows everywhere, many glowing colours
      rainbow: { charge: 1.8, speed: 820, turn: 3.4, life: 4, r: 44, dmg: 75, cd: 15, label: 'ศรสายรุ้งไล่ล่า!' },   // the user's move: a long charge, then one rainbow arrow that hunts one hero, hits hard
      fan: { cast: 0.45, n: 5, spread: 0.2, speed: 760, life: 1.8, dmg: 14, r: 26, cd: 3.5 },
      hop: { cast: 0.3, air: 0.55, high: 200, dist: 460, near: 300, n: 3, spread: 0.32, speed: 700, life: 1.6, dmg: 12, r: 26, cd: 7, label: 'กระโดดถอย!' },
    } },
  nb_14: { id: 'nb_14', name: 'Yoru the Night Owl', th: 'นกฮูกราตรี', subtitle: 'Watcher of the Moonless Night', biome: 'forest', ai: 'boss', boss: true,
    hp: 1250, speed: 120, dmg: 20, r: 62, height: 300, sprite: 'bosses/nb_14', walk: 7, walkK: 1.003, mass: 50, knockResist: 1, ccResist: 0.7, keepDist: 330, aura: '#8fa8ff', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'ราตรีคลั่ง!', gap: [1.4, 2.1], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      dark: { cast: 0.7, time: 3, lvl: 5, cd: 18, label: 'ราตรีมืดมิด!' },   // the user's move: the screen goes dark for 3 s, every hero blind at level 5
      stars: { cast: 0.7, rounds: 5, gap: 0.34, n: 11, speed: 420, life: 3, r: 30, S: 30, dmg: 13, turn: 0.17, cd: 12, label: 'จันทราดวงดาว!' },   // the user's move: glowing stars shot everywhere
      feathers: { cast: 0.45, n: 5, spread: 0.2, speed: 640, life: 1.8, r: 26, S: 24, dmg: 13, cd: 3.5 },
      swoop: { time: 0.55, speed: 1350, dist: 950, over: 180, high: 170, dmg: 20, cd: 7 },
    } },
  nb_26: { id: 'nb_26', name: 'Yukitan the Thunder Yak', th: 'จามรีหิมะ', subtitle: 'Hammer of the Snow Peaks', biome: 'forest', ai: 'boss', boss: true,
    hp: 1700, speed: 95, dmg: 22, r: 82, height: 300, sprite: 'bosses/nb_26', walk: 7, walkK: 1.0, mass: 110, knockResist: 1, ccResist: 0.8, keepDist: 220, aura: '#7fd8ff', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'จามรีคลั่ง!', gap: [1.5, 2.3], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      hammer: { cast: 0.7, slams: 3, gap: 0.8, tel: 0.5, r: 200, dirs: 8, len: 780, width: 60, dmg: 18, boltDmg: 16, stun: 0.25, cd: 12, label: 'ค้อนสายฟ้า!' },   // the user's move: thunder hammer blows, lightning runs out in every direction
      storm: { cast: 0.8, n: 30, gap: 0.1, r: 85, time: 0.55, dmg: 16, reach: 1100, cd: 15, label: 'เรียกอัสนีบาต!' },   // the user's move: calls lightning, bolts come down fast all over
      stomp: { r: 240, time: 0.6, dmg: 20, stun: 0.35, near: 320, cd: 6, label: 'กระทืบไฟฟ้า!' },
      zap: { cast: 0.5, r: 90, time: 0.6, dmg: 18, cd: 5 },
    } },
  nb_28: { id: 'nb_28', name: 'Tsuru the Sage Crane', th: 'เซียนนกกระเรียน', subtitle: 'Sword Sage of the Jade Lake', biome: 'forest', ai: 'boss', boss: true,
    hp: 1200, speed: 175, dmg: 24, r: 56, height: 300, sprite: 'bosses/nb_28', walk: 7, walkK: 1.007, mass: 45, knockResist: 1, ccResist: 0.65, keepDist: 90, aura: '#7fffc0', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'เซียนคลั่ง!', gap: [0.8, 1.4], phase2: { at: 0.5, speedMul: 1.2, gapMul: 0.7 },
    attacks: {
      flurry: { cast: 0.4, n: 24, gap: 0.075, len: 430, width: 46, dmg: 9, chase: 240, cd: 9, label: 'พันกระบี่ทั่วทิศ!' },   // the user's move: sword thrusts in every direction, close, fast and hard
      dance: { n: 4, time: 0.3, speed: 1900, dist: 800, over: 170, dmg: 20, cd: 8, label: 'ก้าวเซียนพริบตา!' },
      blades: { cast: 0.6, rounds: 4, n: 7, gap: 0.34, tel: 0.42, len: 380, width: 62, dmg: 12, reach: 1050, cd: 12, label: 'ดาบฟันกระจาย!' },   // user 2026-11-08: glowing sword cuts of many colours, everywhere
      lotus: { cast: 0.5, r: 300, ring: 3, gap: 0.2, dmg: 18, cd: 7, label: 'บัวกระบี่!' },
      basic: { n: 3, gap: 0.26, step: 240, reach: 110, r: 150, time: 0.26, dmg: 16, cd: 1.1 },
    } },
  nb_29: { id: 'nb_29', name: 'Tora the Orange Cat Warlord', th: 'แมวส้มขุนศึก', subtitle: 'The Round General', biome: 'forest', ai: 'boss', boss: true,
    hp: 1500, speed: 125, dmg: 20, r: 78, height: 300, sprite: 'bosses/nb_29', walk: 7, walkK: 1.0, mass: 100, knockResist: 1, ccResist: 0.75, keepDist: 170, aura: '#ffb347', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'แมวคลั่ง!', gap: [1.3, 2.0], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      prism: { cast: 0.7, rings: 4, n: 16, gap: 0.44, speed: 500, life: 3, radius: 17, dmg: 12, cd: 13, label: 'แสงเจ็ดสีกระจาย!' },   // user 2026-11-08: light of many colours shot all around
      belly: { n: 3, time: 0.55, speed: 1500, dist: 1200, over: 200, dmg: 22, kb: 420, r: 210, waveDmg: 14, stun: 0.3, cd: 10, label: 'พุ่งพุงกระแทก!' },   // the user's move: charges belly first, heroes bounce off it
      slash: { cast: 0.45, time: 2.6, tick: 0.22, r: 270, dmg: 10, chase: 130, cd: 12, label: 'ฟันสายรุ้งรอบตัว!' },   // the user's move: slashes all around in many colours
      pounce: { crouch: 0.25, air: 0.6, high: 300, r: 190, dmg: 22, near: 700, cd: 7, label: 'ตะครุบ!' },
      yarn: { cast: 0.45, n: 4, spread: 220, r: 100, fly: 0.75, dmg: 15, cd: 8, label: 'ลูกไหมระเบิด!' },
    } },
  nb_39: { id: 'nb_39', name: 'Goro the Stone Gorilla', th: 'กอริลลาศิลา', subtitle: 'Thrower of Mountains', biome: 'forest', ai: 'boss', boss: true,
    hp: 1800, speed: 100, dmg: 23, r: 84, height: 310, sprite: 'bosses/nb_39', walk: 7, walkK: 1.0, mass: 120, knockResist: 1, ccResist: 0.8, keepDist: 260, aura: '#ffc23f', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'วานรหินคลั่ง!', gap: [1.5, 2.2], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      throw: { cast: 0.45, n: 3, gap: 0.42, fly: 0.75, r: 130, size: 150, dmg: 20, stun: 0.2, cd: 8, label: 'ปาหิน!' },   // the user's move: throws big glowing rocks, one after another
      hurl: { cast: 1.1, fly: 1.05, r: 280, size: 330, dmg: 42, stun: 0.6, cracks: 7, cd: 15, label: 'ทุ่มหินยักษ์!' },   // the user's move: lifts a huge rock over its head and hurls it
      roll: { cast: 0.6, n: 3, speed: 620, life: 3.2, r: 72, size: 150, spread: 0.32, dmg: 20, hitGap: 0.6, cd: 11, label: 'กลิ้งหิน!' },   // the user's move: bowls rocks along the ground
      leap: { crouch: 0.3, air: 0.95, high: 560, r: 270, dmg: 32, stun: 0.5, cracks: 7, cd: 10, label: 'กระโดดทุบ!' },   // the user's move: jumps and smashes down with both fists
      beat: { time: 0.7, r: 330, dmg: 14, knock: 340, near: 340, cd: 8, label: 'ทุบอก!' },
    } },
  nb_52: { id: 'nb_52', name: 'Hyoga the Ice Bear', th: 'หมีขาวน้ำแข็ง', subtitle: 'Warlord of the Frozen North', biome: 'forest', ai: 'boss', boss: true,
    hp: 1700, speed: 100, dmg: 22, r: 82, height: 300, sprite: 'bosses/nb_52', walk: 7, walkK: 1.0, mass: 110, knockResist: 1, ccResist: 0.8, keepDist: 240, aura: '#a8e4ff', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'หมีน้ำแข็งคลั่ง!', gap: [1.5, 2.2], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      axes: { cast: 0.7, n: 8, rounds: 2, gap: 1.0, speed: 900, back: 1100, dist: 820, R: 88, dmg: 16, hitGap: 0.45, cd: 12, label: 'ขวานน้ำแข็งทั่วทิศ!' },   // the user's move: glowing axes thrown everywhere, they fly back
      spikes: { cast: 0.6, rows: 4, step: 135, n: 7, gap: 0.075, tel: 0.42, r: 72, dmg: 18, stun: 0.5, cd: 11, label: 'น้ำแข็งพุ่งเสียบ!' },   // the user's move: ice spears burst out of the ground in lines at the heroes
      nova: { time: 0.7, r: 290, dmg: 18, slow: { amt: 0.45, dur: 2.5 }, near: 330, cd: 7, label: 'ไอเย็นระเบิด!' },
      shards: { cast: 0.55, n: 3, spread: 0.3, len: 800, width: 54, dmg: 18, cd: 5 },
    } },
  nb_55: { id: 'nb_55', name: 'Kuro the Poison Raccoon', th: 'แรคคูนควันพิษ', subtitle: 'Thief of the Green Mist', biome: 'forest', ai: 'boss', boss: true,
    hp: 1400, speed: 125, dmg: 20, r: 72, height: 280, sprite: 'bosses/nb_55', walk: 7, walkK: 1.007, mass: 80, knockResist: 1, ccResist: 0.8, keepDist: 150, aura: '#7dff5a', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'ควันพิษคลุ้ง!', gap: [1.2, 1.9], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      smoke: { cast: 0.7, r: 125, life: 5, tick: 0.8, dmg: 5, cd: 12, label: 'ควันพิษ!' },   // the user's move: a small poison ring under each hero's feet (user: "เอาพิษวงเล็กๆใต้เท้าพอ")
      crit: { time: 0.34, run: 950, n: 4, gap: 0.15, reach: 100, r: 130, maxRun: 0.9, dmg: 15, cd: 5.5, label: 'CRITICAL!' },   // the user's move: fast, heavy critical cuts
      bombs: { cast: 0.5, flight: 0.65, r: 125, life: 3.5, tick: 0.7, dmg: 5, burst: 14, cd: 9 },
      tail: { time: 0.55, r: 250, dmg: 16, near: 280, cd: 7 },
    } },
  nb_61: { id: 'nb_61', name: 'Yami the Shadow Panther', th: 'เสือดำแห่งเงา', subtitle: 'Blade in the Dark', biome: 'forest', ai: 'boss', boss: true,
    hp: 1300, speed: 185, dmg: 20, r: 70, height: 280, sprite: 'bosses/nb_61', walk: 7, walkK: 1.007, mass: 75, knockResist: 1, ccResist: 0.8, keepDist: 70, aura: '#a56bff', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'เงาคลั่ง!', gap: [0.8, 1.3], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      rush: { time: 0.32, run: 1150, n: 6, gap: 0.11, reach: 100, r: 125, maxRun: 1.1, dmg: 11, cd: 4.5, label: 'CRITICAL!' },   // the user's move: runs in and cuts critical again and again
      haste: { cast: 0.35, time: 7, speedK: 1.7, cdK: 2, gapK: 0.7, cd: 15, label: 'เร็วขึ้น!' },   // the user's move: faster feet, faster cuts, faster attacks
      warp: { cast: 0.28, behind: 115, tel: 0.3, r: 140, n: 2, dmg: 17, cd: 5.5, label: 'วาปฟันหลัง!' },   // the user's move: warps behind a hero and cuts
      chain: { n: 3, time: 0.34, speed: 1700, dist: 1000, over: 170, dmg: 13, cd: 10, label: 'เงาวิ่งฟัน!' },
    } },
  nb_64: { id: 'nb_64', name: 'Baalu the Thunder Ram', th: 'แกะขนปุยสายฟ้า', subtitle: 'Keeper of the Golden Bell', biome: 'forest', ai: 'boss', boss: true,
    hp: 1600, speed: 105, dmg: 20, r: 80, height: 300, sprite: 'bosses/nb_64', walk: 7, walkK: 1.003, mass: 100, knockResist: 1, ccResist: 0.8, keepDist: 260, aura: '#ffd21e', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'ขนฟูสายฟ้า!', gap: [1.4, 2.1], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      spin: { cast: 0.5, time: 3, tick: 0.26, R: 340, run: 210, dmg: 7, stun: 0.2, cd: 12, label: 'หมุนช็อตสายฟ้า!' },   // the user's move: spins and shocks with yellow lightning
      beams: { rounds: 3, n: 8, gap: 0.8, tel: 0.45, len: 1100, width: 62, cast: 0.55, dmg: 15, cd: 11, label: 'ลำแสงสีทอง!' },   // the user's move: golden beams all around
      orbs: { cast: 0.6, n: 6, R: 36, speed: 330, turn: 2.6, life: 5.5, blast: 135, dmg: 17, cd: 9, label: 'ลูกบอลแสง!' },   // the user's move: balls of light
      bell: { time: 0.8, r: 430, dmg: 18, stun: 0.6, near: 440, cd: 8, label: 'ระฆังทอง!' },
    } },
  nb_66: { id: 'nb_66', name: 'Sora the Rainbow Hawk', th: 'เหยี่ยวรุ้งพันศร', subtitle: 'Thousand Arrows of the Sky', biome: 'forest', ai: 'boss', boss: true,
    hp: 1300, speed: 115, dmg: 18, r: 72, height: 290, sprite: 'bosses/nb_66', walk: 7, walkK: 1.003, mass: 75, knockResist: 1, ccResist: 0.8, keepDist: 520, aura: '#ffe14d', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'ฝนธนูรุ้ง!', gap: [1.1, 1.7], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      rain: { cast: 0.55, n: 44, time: 2.4, tel: 0.45, r: 82, dmg: 12, cd: 11, label: 'สาดธนูหมู่!' },   // the user's move: arrows thrown over the whole field
      barrage: { cast: 0.4, n: 26, gap: 0.07, sway: 0.55, speed: 1350, life: 1.1, r: 32, dmg: 8, cd: 5.5, label: 'ยิงรัว!' },   // the user's move: shoots and shoots
      spiral: { cast: 0.5, n: 60, gap: 0.035, turns: 3, arms: 2, speed: 740, life: 1.5, r: 28, dmg: 8, cd: 10, label: 'ธนูวนทั่วทิศ!' },   // the user's move: arrows everywhere, all colours
      gust: { time: 0.45, r: 300, dmg: 12, near: 330, n: 14, speed: 820, life: 1, cd: 7, label: 'ปีกพัด!' },
    } },
  nb_83: { id: 'nb_83', name: 'Kinko the Golden Tiger', th: 'เสือทอง', subtitle: 'Emperor of Molten Earth', biome: 'forest', ai: 'boss', boss: true,
    hp: 1700, speed: 110, dmg: 22, r: 82, height: 300, sprite: 'bosses/nb_83', walk: 7, walkK: 1.01, mass: 110, knockResist: 1, ccResist: 0.8, keepDist: 280, aura: '#ff8a14', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'แผ่นดินเดือด!', gap: [1.4, 2.1], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      fireballs: { cast: 0.55, rounds: 3, n: 10, gap: 0.5, turn: 0.31, speed: 620, life: 1.5, R: 30, blast: 95, dmg: 15, poolEvery: 4, poolR: 110, poolLife: 3.5, tick: 0.7, poolDmg: 5, cd: 8, label: 'ลูกไฟเพลิง!' },   // the user's move: fireballs
      lava: { cast: 0.7, n: 7, tel: 0.7, r: 190, life: 6.5, tick: 0.7, dmg: 6, burst: 14, cd: 12, label: 'ลาวาเดือด!' },   // the user's move: glowing lava on the ground
      pounce: { cast: 0.45, air: 0.6, high: 300, r: 210, dmg: 20, poolR: 170, poolLife: 4, tick: 0.7, poolDmg: 5, cd: 9, label: 'เสือทองตะครุบ!' },
      claw: { time: 0.42, reach: 140, r: 170, near: 300, dmg: 18, cd: 5 },
    } },
  nb_85: { id: 'nb_85', name: 'Garou the Saber Tiger', th: 'เสือเขี้ยวดาบ', subtitle: 'Hunter of the Marked', biome: 'forest', ai: 'boss', boss: true,
    hp: 1600, speed: 135, dmg: 22, r: 80, height: 300, sprite: 'bosses/nb_85', walk: 7, walkK: 1.0, mass: 100, knockResist: 1, ccResist: 0.8, keepDist: 220, aura: '#ffb03a', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'เสือคลั่งล่าเหยื่อ!', gap: [1.2, 1.9], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      fangs: { cast: 0.75, n: 7, gap: 0.13, speed: 820, turn: 6, R: 40, life: 2.6, dmg: 13, cd: 11, label: 'เขี้ยวเจ็ดสีพุ่งทะลวง!' },   // user 2026-11-08: glowing fangs of many colours rush at the target
      axes: { cast: 0.7, n: 3, gap: 0.4, speed: 800, turn: 5.5, R: 84, life: 3.6, dmg: 21, cd: 8, label: 'ล็อกเป้า!' },   // the user's move: axes thrown at a locked target
      ram: { n: 2, time: 0.5, speed: 1500, dist: 1200, over: 190, width: 190, dmg: 22, burst: 16, r: 240, stun: 0.4, cd: 9, label: 'พุ่งกระแทก!' },   // the user's move: charges and slams
      cleave: { time: 0.6, reach: 170, r: 210, dmg: 22, near: 340, cd: 6 },
      roar: { cast: 0.6, r: 560, dmg: 11, slow: { amt: 0.35, dur: 3 }, cd: 14, label: 'คำรามขู่!' },
    } },
  nb_102: { id: 'nb_102', name: 'Takegaeru the Bamboo Frog', th: 'กบหอกไผ่', subtitle: 'Spear of the Rainbow Pond', biome: 'forest', ai: 'boss', boss: true,
    hp: 1400, speed: 110, dmg: 20, r: 74, height: 290, sprite: 'bosses/nb_102', walk: 7, walkK: 1.0, mass: 80, knockResist: 1, ccResist: 0.8, keepDist: 340, aura: '#7df0a0', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'บึงรุ้งเดือด!', gap: [1.3, 2], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      bubbles: { cast: 0.6, rounds: 4, n: 10, gap: 0.6, turn: 0.31, speed: 300, life: 3.6, R: 36, dmg: 11, cd: 10, label: 'ฟองน้ำหลากสี!' },   // the user's move: glowing bubbles of every colour
      spears: { cast: 0.45, rounds: 3, gap: 0.5, tel: 0.28, spread: 0.2, speed: 1250, life: 1.3, len: 1500, width: 40, dmg: 13, cd: 7, label: 'ปาหอกไผ่!' },   // the user's move: glowing bamboo spears thrown
      tongue: { time: 0.5, len: 760, width: 56, dmg: 12, pull: 720, cd: 8, label: 'ลิ้นตวัด!' },
      hop: { cast: 0.4, air: 0.55, high: 320, r: 200, n: 12, speed: 340, life: 2.2, R: 30, dmg: 16, cd: 9 },
    } },
  nb_123: { id: 'nb_123', name: 'Kuroma the Black Bear', th: 'หมีดำดาบทิวาราตรี', subtitle: 'Blade of Night and Day', biome: 'forest', ai: 'boss', boss: true,
    hp: 1700, speed: 130, dmg: 22, r: 82, height: 300, sprite: 'bosses/nb_123', walk: 7, walkK: 1.0, mass: 110, knockResist: 1, ccResist: 0.8, keepDist: 180, aura: '#e8e8ff', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'กลางวันกลางคืนปะทะ!', gap: [1.2, 1.9], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      chop: { time: 0.34, run: 950, n: 8, gap: 0.13, reach: 110, r: 135, maxTime: 2.4, dmg: 10, waveLife: 0.5, waveR: 90, speed: 800, waveDmg: 7, cd: 6, label: 'สับรัว!' },   // the user's move: chops again and again
      waves: { cast: 0.6, rounds: 3, n: 14, gap: 0.55, turn: 0.22, speed: 640, life: 1.8, R: 115, dmg: 15, cd: 9, label: 'คลื่นพลังดำขาว!' },   // the user's move: black and white waves over the whole screen
      wall: { cast: 0.6, rounds: 3, rows: 7, gap: 0.9, holes: 2, speed: 620, life: 2.4, R: 95, dmg: 16, cd: 11, label: 'กำแพงคลื่น!' },
      burst: { time: 0.55, r: 300, dmg: 18, near: 330, cd: 7 },
    } },
  nb_125: { id: 'nb_125', name: 'Sogeki the War Bear', th: 'หมีขวานคู่', subtitle: 'The Axes That Never Stop', biome: 'forest', ai: 'boss', boss: true,
    hp: 1600, speed: 155, dmg: 21, r: 80, height: 300, sprite: 'bosses/nb_125', walk: 7, walkK: 1.014, mass: 100, knockResist: 1, ccResist: 0.8, keepDist: 90, aura: '#4fa8ff', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'หมีคลั่งศึก!', gap: [0.9, 1.5], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      rage: { cast: 0.4, time: 8, speedK: 1.5, gapK: 0.62, dmgK: 1.35, cdK: 1.7, cd: 15, label: 'พลังศึก!' },   // the user's move: more power, faster cuts
      chase: { time: 0.32, run: 1050, n: 9, gap: 0.14, reach: 105, r: 135, maxTime: 2.8, dmg: 11, cd: 5, label: 'ไล่ฟัน!' },   // the user's move: chases and cuts again and again
      whirl: { cast: 0.4, time: 2.2, tick: 0.3, r: 210, run: 300, dmg: 9, cd: 10, label: 'ขวานหมุน!' },
      cross: { cast: 0.4, air: 0.55, high: 300, r: 230, dmg: 21, cd: 9 },
    } },
  nb_140: { id: 'nb_140', name: 'Goku the Staff Monkey', th: 'วานรกระบองไฟอัสนี', subtitle: 'Lord of Fire and Thunder', biome: 'forest', ai: 'boss', boss: true,
    hp: 1600, speed: 145, dmg: 22, r: 78, height: 300, sprite: 'bosses/nb_140', walk: 7, walkK: 1.007, mass: 95, knockResist: 1, ccResist: 0.8, keepDist: 170, aura: '#ffb03a', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'ฟ้าผ่าไฟลุก!', gap: [1.2, 1.9], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      thunder: { cast: 0.45, n: 3, gap: 0.55, tel: 0.3, len: 760, width: 62, fan: [-0.5, -0.25, 0, 0.25, 0.5], dmg: 14, stun: 0.25, cd: 8, label: 'กระบองสายฟ้า!' },   // the user's move: the thunder staff
      flame: { cast: 0.45, n: 3, gap: 0.55, tel: 0.3, len: 720, width: 86, fan: [-0.42, 0, 0.42], blasts: 6, dmg: 15, cd: 8, label: 'กระบองไฟ!' },   // the user's move: the fire staff
      pillar: { cast: 0.5, tel: 0.75, r: 175, dmg: 21, stun: 0.4, cd: 11, label: 'กระบองยักษ์!' },
      flurry: { time: 0.32, run: 1000, n: 8, gap: 0.15, reach: 110, r: 140, maxTime: 2.6, dmg: 11, cd: 6, label: 'ฟาดรัว!' },
    } },
  nb_151: { id: 'nb_151', name: 'Tabi the Wandering Tiger', th: 'เสือพเนจร', subtitle: 'Walker of the Jade Road', biome: 'forest', ai: 'boss', boss: true,
    hp: 1500, speed: 125, dmg: 20, r: 76, height: 300, sprite: 'bosses/nb_151', walk: 7, walkK: 1.0, mass: 90, knockResist: 1, ccResist: 0.8, keepDist: 300, aura: '#5ff0d8', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'แสงหยกลุกโชน!', gap: [1.3, 2], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    attacks: {
      leaves: { cast: 0.55, n: 12, rings: 2, gap: 0.5, speed: 300, spin: 1.5, life: 2.7, R: 34, dmg: 13, cd: 9, label: 'ใบหยกหมุนวน!' },
      bundle: { cast: 0.55, n: 20, time: 1.8, tel: 0.5, r: 95, dmg: 14, cd: 11, label: 'ห่อผ้าแตก!' },
      staff: { cast: 0.45, tel: 0.32, len: 980, width: 66, fan: [-0.36, -0.12, 0.12, 0.36], rounds: 2, gap: 0.55, dmg: 15, cd: 7, label: 'ไม้เท้าแสงหยก!' },
      steps: { n: 2, time: 0.42, speed: 1300, dist: 1100, over: 130, dmg: 15, every: 105, fuse: 0.75, r: 125, burst: 13, cd: 10, label: 'รอยเท้าแสง!' },
    } },
};
// (user 2026-11-04: "ปรับเลือดบอสให้เยอะขึ้น 3 เท่า และบอสใหม่ๆที่จะทำด้วย", then "บอส 24 ตัวนี้ปรับเลือดชึ้นอีก 5 เท่า") every boss in this file; write each row's hp before this
export const NB_HP_MUL = 3 * 5;
// (user 2026-11-04: "ปรับดาเมจบอส 24 ตัวให้แรงขึ้น 3 เท่า") the base hit and every move's damage; write each row's numbers before this
export const NB_DMG_MUL = 3;
// (user 2026-11-04: "ให้นายใส่ท่าทั่วไปของบอสด้วย แล้วเสริมด้วยท่าพิเศษที่บอกไป") the general moves every boss here has (game/bosses_ch1.js): a two-hit weapon swing, Xu Zhu's slam with its shock wave, his charge. A boss's own move of the same name wins.
const GENERAL = (d) => ({ basic: { n: 2, gap: 0.42, step: 150, reach: 120, r: 165, time: 0.42, dmg: Math.round(d * 0.8), cd: 2.2 }, slam: { r: 230, time: 1.0, dmg: Math.round(d * 1.2), wave: { r1: 620, speed: 470, width: 56, dmg: Math.round(d * 0.6) } }, charge: { time: 0.8, speed: 960, dmg: d, width: 160 } });
for (const id in NB_BOSSES) {
  const B = NB_BOSSES[id]; B.nbHunt = true; B.attacks = Object.assign(GENERAL(B.dmg), B.attacks); B.hp *= NB_HP_MUL; B.dmg *= NB_DMG_MUL;
  if (B.attacks.slam.wave) B.attacks.slam.wave.dmg *= NB_DMG_MUL;
  for (const k in B.attacks) for (const f of ['dmg', 'crackDmg', 'bubbleDmg', 'boltDmg', 'waveDmg', 'burst', 'poolDmg']) if (B.attacks[k][f]) B.attacks[k][f] *= NB_DMG_MUL;
}
