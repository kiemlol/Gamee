// Thai: blessing / curse card names + categories (descs live in DESC_TH of src/data/blessings.js / curses.js),
// hero display text from src/data/heroes.js (titles, roles, bios, traits, abilities). Hero names stay Latin.
// src/game/stats.js and src/data/defense.js have no display strings (only ids / numbers).

// ------------------------------------------------------------------ card categories
const CATEGORIES = {
  'Player Action': 'การกระทำ',
  'Reaction': 'ปฏิกิริยา',
  'Faith': 'ศรัทธา',
  'Nightmare': 'ฝันร้าย',
};

// ------------------------------------------------------------------ blessing names
const BLESSING_NAMES = {
  'Sharp Edges': 'คมกริบ',
  'Swift Feet': 'ฝีเท้าลม',
  'Vampiric Glow': 'แสงแวมไพร์',
  'Lucky Star': 'ดาวนำโชค',
  'Chain Spark': 'สายฟ้าลูกโซ่',
  'Ember Touch': 'สัมผัสเพลิง',
  'Frost Bite': 'หนาวเหน็บ',
  'Kaboom!': 'ตูมตาม!',
  'Guardian Orbs': 'ลูกแสงพิทักษ์',
  'Bright Heart': 'ใจสว่างไสว',
  'Calm Mind': 'จิตสงบ',
  'Faithful Step': 'ก้าวแห่งศรัทธา',
  'Second Wind': 'ฮึดอีกเฮือก',
  'Sturdy Soul': 'วิญญาณทรหด',
  'Quick Hands': 'มือไว',
  'Split Shot': 'ยิงแยกร่าง',
  'Soul Harvest': 'เก็บเกี่ยววิญญาณ',
  'Focus Flow': 'สมาธิไหลลื่น',
};

// ------------------------------------------------------------------ curse names
const CURSE_NAMES = {
  'Heavy Dark': 'มืดหนักอึ้ง',
  'Restless Dead': 'ผีนอนไม่หลับ',
  'Frenzy': 'คลุ้มคลั่ง',
  'Fragile Bones': 'กระดูกเปราะ',
  'Capture Pressure': 'ยึดธงสุดกดดัน',
  'Whispers': 'เสียงกระซิบ',
  'Glass Blades': 'ดาบแก้ว',
  'Elite Tide': 'อีลิททะลัก',
  'Slow Dawn': 'รุ่งอรุณอืดอาด',
};

// ------------------------------------------------------------------ hero titles / roles / trait names / ability names
const HERO_TITLES = {
  'Knight': 'อัศวิน',
  'Pyromancer': 'จอมเวทไฟ',
  'Ranger': 'พรานป่า',
  'Cleric': 'นักบวช',
  'Frost Witch': 'แม่มดน้ำแข็ง',
  'Bard': 'กวีพเนจร',
  'Orc Berserker': 'ออร์คคลั่งศึก',
  'Flame Sorceress': 'จอมเวทเปลวเพลิง',
  'Musketeer': 'มือปืนคาบศิลา',
  'Star Mage': 'จอมเวทดวงดาว',
};
const HERO_ROLES = {
  'Tank / Melee': 'แทงก์ / ประชิด',
  'Ranged Burst': 'ระเบิดดาเมจระยะไกล',
  'Ranged DPS': 'ดาเมจระยะไกล',
  'Healer / Support': 'ฮีลเลอร์ / ซัพพอร์ต',
  'Control': 'ควบคุม',
  'Buffer / Crowd': 'บัฟ / คุมฝูง',
  'Melee Bruiser': 'สายบู๊ประชิด',
  'Ranged Burst / Control': 'ระเบิดดาเมจระยะไกล / ควบคุม',
  'Long-range Sniper': 'สไนเปอร์ระยะไกล',
  'Ranged Magic / Area Control': 'เวทระยะไกล / คุมพื้นที่',
};
const TRAIT_NAMES = {
  'Stalwart': 'แกร่งไม่หวั่น',
  'Kindling': 'เชื้อไฟ',
  'Swift': 'ว่องไว',
  'Faithful': 'ผู้ศรัทธา',
  'Cold Blood': 'เลือดเย็น',
  'Morale': 'ขวัญกำลังใจ',
  'Bloodlust': 'กระหายเลือด',
  'Blazing Heart': 'หัวใจลุกโชน',
  'Steady Aim': 'เล็งนิ่ง',
  'Stargazer': 'ผู้เฝ้าดูดาว',
};
const ULT_NAMES = {
  'Aegis of Dawn': 'โล่ศักดิ์สิทธิ์รุ่งอรุณ',   // Bram (2026-10-20 redesign)
  'Whirlwind': 'พายุหมุน',
  'Meteor Rain': 'ฝนดาวตก',
  'Arrow Storm': 'พายุลูกธนู',
  'Sanctuary': 'แดนศักดิ์สิทธิ์',
  'Blizzard': 'พายุหิมะ',
  'Encore': 'เอาอีก',
  'Blood Rage': 'โทสะเลือด',
  'Phoenix': 'วิหคเพลิง',
  'Bayonet Charge': 'บุกดาบปลายปืน',
  'Constellation Nova': 'โนวากลุ่มดาว',
};
const ABILITY_NAMES = {
  'Sunburst Bash': 'โล่ตะวันฉาย',   // Bram skill (2026-10-20 redesign)
  // basic attacks
  'Sword Slash': 'ฟันดาบ',
  'Firebolt': 'กระสุนไฟ',
  'Arrow': 'ลูกธนู',
  'Holy Orb': 'ลูกแสงศักดิ์สิทธิ์',
  'Ice Shards': 'เศษน้ำแข็ง',
  'Sound Wave': 'คลื่นเสียง',
  'Cleave': 'จามขวาน',
  'Flame Lance': 'หอกเพลิง',
  'Musket Shot': 'ยิงคาบศิลา',
  'Star Bolt': 'ดาวพุ่ง',
  // skills
  'Shield Bash': 'กระแทกโล่',
  'Fireball': 'ลูกไฟ',
  'Volley': 'ยิงกระจาย',
  'Healing Pulse': 'คลื่นเยียวยา',
  'Frost Nova': 'ระเบิดเยือกแข็ง',
  'Rally Song': 'เพลงปลุกใจ',
  'Axe Whirl': 'ขวานหมุนติ้ว',
  'Inferno Field': 'ลานเพลิงนรก',
  'Heavy Shot': 'กระสุนหนัก',
  'Starfall': 'ดาวตก',
};

// ------------------------------------------------------------------ hero bios
const HERO_BIOS = {
  'A brave (and not very bright) squire in a pot helmet. Stands in front so nobody else has to.':
    'เด็กฝึกอัศวินผู้กล้าหาญ (แต่หัวไม่ค่อยไว) สวมหมวกหม้อแกง ยืนแถวหน้าเพื่อให้คนอื่นไม่ต้องยืน',
  'Bookish fire mage with round glasses and a sharp tongue. Has read about monsters. Has opinions.':
    'จอมเวทไฟหนอนหนังสือ แว่นกลม ปากจัด อ่านเรื่องมอนสเตอร์มาหมดแล้ว และมีความเห็นเยอะด้วย',
  'Hyperactive forest ranger. Faster than her own arrows, or so she claims.':
    'พรานป่าไฮเปอร์ที่อยู่นิ่งไม่เป็น เร็วกว่าลูกธนูของตัวเอง... อย่างน้อยเธอก็ว่างั้น',
  'A sleepy, kind priestess-in-training. Her staff glows brighter than she does in the morning.':
    'นักบวชฝึกหัดใจดีขี้เซา ตอนเช้าคทาของเธอยังสว่างกว่าตัวเธอเสียอีก',
  'Cool, blunt and unimpressed. Freezes problems. Also people who talk too much.':
    'เย็นชา พูดตรง ไม่ประทับใจอะไรง่ายๆ แช่แข็งทุกปัญหา รวมถึงคนที่พูดมากด้วย',
  'A loud, hairy bard with a lute and no volume knob. Believes every fight needs a soundtrack.':
    'กวีพเนจรขนดก เสียงดัง ถือพิณลูทแต่ไม่มีปุ่มลดเสียง เชื่อว่าทุกการต่อสู้ต้องมีเพลงประกอบ',
  'A big red orc with a bigger axe and an even bigger heart. Loud, proud, and always first into the fight.':
    'ออร์คแดงตัวโต ขวานโตกว่า และหัวใจโตยิ่งกว่า เสียงดัง ภูมิใจในตัวเอง และพุ่งเข้าศึกก่อนใครเสมอ',
  'A golden-haired red witch with a big crimson hat and a fire-crystal broom-staff. Dramatic, a little vain, and much kinder than she lets on.':
    'แม่มดชุดแดงผมทอง สวมหมวกแดงฉานใบโต ถือคทาไม้กวาดคริสตัลไฟ ดราม่า หลงตัวเองนิดๆ แต่ใจดีกว่าที่แสดงออกเยอะ',
  'A veteran of the old royal musket corps. Disciplined, bone-dry humour, polished helmet. Never forgets to reload.':
    'ทหารผ่านศึกจากกองปืนคาบศิลาหลวงรุ่นเก่า มีวินัย มุกแห้งสนิท หมวกขัดเงาวับ ไม่เคยลืมบรรจุกระสุน',
  'A dreamy star mage with a silver bob, a starry blue robe and a crescent-moon staff. Speaks softly; the sky answers loudly.':
    'จอมเวทดวงดาวช่างฝัน ผมบ็อบสีเงิน เสื้อคลุมสีฟ้าลายดาว ถือคทาจันทร์เสี้ยว พูดเบาๆ แต่ท้องฟ้าตอบกลับกึกก้อง',
};

// ------------------------------------------------------------------ trait descriptions
const TRAIT_DESCS = {
  '-15% damage taken': 'รับดาเมจ -15%',
  'Burning enemies take +15% damage': 'ศัตรูที่ติดไฟรับดาเมจ +15%',
  '+10% move speed': 'ความเร็วเดิน +10%',
  'Captures flags and revives 40% faster': 'ยึดธงและชุบชีวิตเร็วขึ้น 40%',
  'Chilled enemies take +15% damage': 'ศัตรูที่ถูกแช่เย็นรับดาเมจ +15%',
  'Allies within 300 px deal +5% damage': 'เพื่อนในระยะ 300 px ทำดาเมจ +5%',
  '+1% damage for every 4% HP missing (max +25%)': 'ดาเมจ +1% ทุกๆ HP ที่หายไป 4% (สูงสุด +25%)',
  'Her burns deal +30%; immune to chill and slow': 'ไฟเผาของเธอแรงขึ้น +30% และไม่ติดเย็นหรือช้าลงเลย',
  'After standing still 0.5 s, his next shot deals +20% and has +20% crit': 'ยืนนิ่ง 0.5 วิ. แล้วนัดถัดไปแรงขึ้น +20% และโอกาสคริติคอล +20%',
  '+10% crit chance; crits restore 2% max HP': 'โอกาสคริติคอล +10%; ติดคริติคอลแล้วฟื้น HP 2% ของ HP สูงสุด',
};

// ------------------------------------------------------------------ ability descriptions (basic / skill / ult)
const ABILITY_DESCS = {
  // bram
  '120° slash in front, 115 px, 16 dmg, knockback.': 'ฟันด้านหน้า 120°, 115 px, ดาเมจ 16, ผลักกระเด็น',
  'A short shield lunge (18 dmg, 0.9 s stun) that releases a crescent wall of dawn light: it rushes 400 px forward (width 190) for 20 dmg, knockback and a 30% slow.':
    'พุ่งกระแทกโล่ระยะสั้น (ดาเมจ 18 สตัน 0.9 วิ) แล้วปล่อยกำแพงแสงอรุณรูปจันทร์เสี้ยวพุ่งไปข้างหน้า 400 px (กว้าง 190) ดาเมจ 20 กระเด็น และช้าลง 30%',
  'A shield-light dome follows Bram for 4.5 s (r 215): allies inside get a 40 HP shield, enemy shots are reflected, it pulses 10 dmg every 0.5 s and taunts, Bram takes 40% less damage; then it shatters for 60 dmg (r 270).':
    'โดมโล่แสงติดตามแบรม 4.5 วิ (รัศมี 215) เพื่อนในโดมได้โล่ 40 HP สะท้อนกระสุนศัตรู ส่งคลื่นดาเมจ 10 ทุก 0.5 วิ พร้อมยั่วศัตรู แบรมรับดาเมจ -40% แล้วโดมแตก ดาเมจ 60 (รัศมี 270)',
  'Dash 260 px forward, dealing 30 dmg and stunning everything hit for 1 s.': 'พุ่งไปข้างหน้า 260 px ดาเมจ 30 และทำให้ทุกตัวที่โดนมึน 1 วิ.',
  'Spin for 2.5 s: 12 dmg every 0.2 s around you, taunts monsters and halves damage taken.':
    'หมุนติ้ว 2.5 วิ.: ดาเมจ 12 ทุก 0.2 วิ. รอบตัว ยั่วมอนสเตอร์ให้เข้ามาหา และรับดาเมจแค่ครึ่งเดียว',
  // mira
  'Fast fire bolt, 12 dmg.': 'ยิงกระสุนไฟความเร็วสูง ดาเมจ 12',
  'A slow, big fireball that explodes for 45 dmg (r 140) and burns 6 dps for 3 s.':
    'ลูกไฟลูกโตลอยช้าๆ ระเบิดดาเมจ 45 (r 140) และเผาต่อ 6 ดาเมจ/วิ. นาน 3 วิ.',
  '10 meteors fall over 2.5 s around the aim point, 40 dmg each.': 'อุกกาบาต 10 ลูกถล่มรอบจุดเล็งภายใน 2.5 วิ. ดาเมจลูกละ 40',
  // fen
  'Rapid piercing arrows, 9 dmg.': 'ยิงธนูทะลุทะลวงรัวๆ ดาเมจ 9',
  'Fan of 7 arrows (60°), 14 dmg each.': 'ยิงธนู 7 ดอกแผ่เป็นรูปพัด (60°) ดาเมจดอกละ 14',
  '40 arrows rain down around the aim point for 3 s, 10 dmg each.': 'ธนู 40 ดอกโปรยลงรอบจุดเล็งนาน 3 วิ. ดาเมจดอกละ 10',
  // rosa
  'Slow homing orb of light, 9 dmg.': 'ลูกแสงลอยช้าๆ ไล่ตามเป้า ดาเมจ 9',
  'Heal allies within 280 px for 25 HP and 25 courage; 15 dmg to nearby monsters.':
    'ฮีลเพื่อนในระยะ 280 px 25 HP และความกล้า 25; มอนสเตอร์ใกล้ๆ โดนดาเมจ 15',
  'A dome of light for 6 s: counts as light, heals 8 HP/s, slows monsters 40%.':
    'โดมแสงนาน 6 วิ.: นับเป็นพื้นที่แสง ฮีล 8 HP/วิ. และทำให้มอนสเตอร์ช้าลง 40%',
  // yuki
  '3-shard fan (20°), 6 dmg each, 25% chance to chill.': 'ยิงน้ำแข็ง 3 ชิ้นแผ่เป็นพัด (20°) ดาเมจชิ้นละ 6 มีโอกาส 25% แช่เย็น',
  'Burst of frost (r 200): 22 dmg and freeze for 1.6 s.': 'ระเบิดไอเย็น (r 200): ดาเมจ 22 และแช่แข็ง 1.6 วิ.',
  'A storm at the aim point for 5 s: 9 dmg every 0.25 s, 50% slow.': 'พายุถล่มจุดเล็งนาน 5 วิ.: ดาเมจ 9 ทุก 0.25 วิ. และทำให้ช้าลง 50%',
  // gus
  '60° cone, 210 px, 10 dmg, big knockback.': 'คลื่นรูปกรวย 60°, 210 px, ดาเมจ 10, ผลักกระเด็นไกล',
  'Allies within 400 px: +30% attack speed and +15% move speed for 5 s, heal 10.':
    'เพื่อนในระยะ 400 px: ความเร็วโจมตี +30% และความเร็วเดิน +15% นาน 5 วิ. พร้อมฮีล 10',
  '3 shockwaves 0.4 s apart (r 320): 25 dmg + 0.8 s stun each; allies +25% damage for 6 s.':
    'คลื่นกระแทก 3 ครั้ง ห่างกัน 0.4 วิ. (r 320): ครั้งละ 25 ดาเมจ + มึน 0.8 วิ.; เพื่อนดาเมจ +25% นาน 6 วิ.',
  // brakka
  'Huge 160° axe swing, 125 px, 18 dmg, knockback.': 'เหวี่ยงขวานกว้าง 160°, 125 px, ดาเมจ 18, ผลักกระเด็น',
  'Spin for 1.4 s: 12 dmg every 0.15 s within 175 px, dragging light monsters in. You can move at 70% speed.':
    'หมุนตัว 1.4 วิ.: ดาเมจ 12 ทุก 0.15 วิ. ในระยะ 175 px ดูดมอนสเตอร์ตัวเบาเข้ามา ระหว่างหมุนเดินได้ที่ความเร็ว 70%',
  '7 s of +40% attack speed, +25% damage and 12% lifesteal. Ends with Earthsplitter: a 70 dmg slam (r 230) that stuns for 1 s.':
    'นาน 7 วิ.: ความเร็วโจมตี +40% ดาเมจ +25% และดูดเลือด 12% ปิดท้ายด้วยทุบแยกปฐพี: ทุบพื้นดาเมจ 70 (r 230) และมึน 1 วิ.',
  // sera
  'Fast lance of fire, 13 dmg, sets a light burn.': 'หอกไฟพุ่งเร็ว ดาเมจ 13 และติดไฟเผาเบาๆ',
  'Fire erupts at the aim point (r 170): 28 dmg and STUN for 1.6 s, then the ground burns for 3.5 s.':
    'ไฟปะทุที่จุดเล็ง (r 170): ดาเมจ 28 และทำให้มึน 1.6 วิ. จากนั้นพื้นลุกไหม้ต่อ 3.5 วิ.',
  'A giant phoenix sweeps 1000 px ahead: 75 dmg + heavy burn, leaves a fire trail and heals allies it passes by 20.':
    'วิหคเพลิงยักษ์โฉบไปข้างหน้า 1000 px: ดาเมจ 75 + เผาไหม้หนัก ทิ้งรอยไฟไว้ และฮีลเพื่อนที่บินผ่าน 20',
  // garrick
  'Slow, heavy musket ball: 28 dmg, very long range, knockback.': 'กระสุนคาบศิลาหนักแต่ช้า: ดาเมจ 28 ระยะไกลมาก ผลักกระเด็น',
  'Aim for 0.45 s, then fire a massive round: 72 dmg, pierces everything, huge knockback.':
    'เล็ง 0.45 วิ. แล้วยิงกระสุนยักษ์: ดาเมจ 72 ทะลุทุกสิ่ง ผลักกระเด็นไกลสุดๆ',
  'Charge 520 px (invulnerable): 38 dmg + 1.2 s stun to everything in the path, then a point-blank blast (90°, r 220) for 50 dmg.':
    'พุ่งชาร์จ 520 px (ไม่รับดาเมจ): ดาเมจ 38 + มึน 1.2 วิ. ทุกตัวที่ขวางทาง แล้วยิงระยะเผาขน (90°, r 220) ดาเมจ 50',
  // sora
  'A glowing star that gently homes in on monsters, 12 dmg.': 'ดาวเรืองแสงที่ค่อยๆ ไล่ตามมอนสเตอร์ ดาเมจ 12',
  '8-10 stars rain down on the aim point (r 190), 16 dmg each (r 80). The starlit ground glows for 2 s: 8 dmg/s to monsters and it counts as light.':
    'ดาว 8-10 ดวงร่วงลงที่จุดเล็ง (r 190) ดาเมจดวงละ 16 (r 80) พื้นต้องแสงดาวเรืองรอง 2 วิ.: มอนสเตอร์โดน 8 ดาเมจ/วิ. และนับเป็นพื้นที่แสง',
  'Draws a constellation of 5 stars around Sora (r 300) that detonate in sequence: 45 dmg (r 120) + 0.8 s stun each. The field glows for 3 s.':
    'วาดกลุ่มดาว 5 ดวงรอบตัว Sora (r 300) แล้วระเบิดทีละดวง: ดาเมจดวงละ 45 (r 120) + มึน 0.8 วิ. ลานดาวเรืองแสงต่ออีก 3 วิ.',
};

export default Object.assign({}, CATEGORIES, BLESSING_NAMES, CURSE_NAMES, HERO_TITLES, HERO_ROLES, TRAIT_NAMES, ULT_NAMES, ABILITY_NAMES,
  HERO_BIOS, TRAIT_DESCS, ABILITY_DESCS);

// ------------------------------------------------------------------ runtime-built strings
// (`${title}  ·  ${role}`, `**${trait.name}**  ${trait.desc}` and `${name} the ${title}` are handled by the generic
// rules in th_ui.js / th_ui_meta.js, which run first.)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alt = (o) => Object.keys(o).sort((a, b) => b.length - a.length).map(esc).join('|');
const lc = (o) => { const r = {}; for (const k in o) r[k.toLowerCase()] = o[k]; return r; };
const ULT_LC = lc(ULT_NAMES);

export const rules = [
  // ult callout over the hero: `${ultName.toUpperCase()}!`
  [new RegExp(`^(${alt(ULT_NAMES)})!$`, 'i'), (m) => ULT_LC[m[1].toLowerCase()] + '!'],
  // curse card title with its stack numeral: `${name} II`
  [new RegExp(`^(${alt(CURSE_NAMES)}) ([IVX]+)$`), (m) => CURSE_NAMES[m[1]] + ' ' + m[2]],
];
