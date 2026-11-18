// Thai for the Heroes > SKILLS tab (scenes/heroes_skills.js) + the hero-select card (scenes/profile.js).
// Skill NAMES / DESCRIPTIONS of the heroes live in the shared dictionary (th_codex.js, th_v5.js ... — the Book hero pages
// use the same strings through codex_text T()); the default export below is for ones still missing. Everything else here is NOT merged into the global dictionary (generic words such as 'Attack' / 'Damage'
// already mean other things in other screens): heroes_skills.js reads SKILLS_UI / STAT_LABEL_TH / the helpers directly.
// English mode never touches this file's helpers (callers check isThai()).

// ------------------------------------------------------------------ hero skill text still missing in the dictionary
// (empty: every hero's skill text is already in th_codex / th_v5 / th_v7 / th_v8_* / th_v10_* — Ma Chao's in th_v10_machao.js;
// tools/skills_th_test.mjs fails when a hero skill has no Thai, add it here then)
// 2026-11-06: the camp NPC heroes (Neko, Margaret, Bruno, Misa, Pip, Seera) + Wen Chou's reworded ult
export default {
  // wenchou (เหวินโฉ่ว): the ult text now says "only ONCE per battle"
  'Marks himself for 20 s: if he falls while marked, he rises again (only ONCE per battle) with 40% HP and a purple-black blast - every foe within 260 px gets FEAR level 5 and flees in terror for 2.5 s.': 'ประทับตราตัวเองนาน 20 วิ: ถ้าล้มลงระหว่างมีตรา จะลุกขึ้นใหม่พร้อม HP 40% (ได้ครั้งเดียวต่อการต่อสู้) และระเบิดพลังสีม่วงดำ ศัตรูทุกตัวในระยะ 260 px ติดหวาดกลัวระดับ 5 และวิ่งหนีอย่างขวัญหนีดีฝ่อนาน 2.5 วิ',
  // snowjade = Neko (เนโกะ)
  'Frost Shot': 'กระสุนน้ำแข็ง',
  'One musket ball (720 px): 15 dmg. Under Winter Volley: three balls in a fan.': 'กระสุนปืนคาบศิลาหนึ่งนัด (720 px): 15 ดาเมจ ระหว่างห่ากระสุนเหมันต์: ยิงสามนัดกระจายเป็นรูปพัด',
  'Ice Focus': 'สมาธิน้ำแข็ง',
  'For 12 s: +50 Critical (+50% crit chance).': 'เป็นเวลา 12 วิ: คริติคอล +50 (โอกาสคริติคอล +50%)',
  'Winter Volley': 'ห่ากระสุนเหมันต์',
  'For 10 s: every shot fires 3 bullets in a fan, and she deals +25% damage.': 'เป็นเวลา 10 วิ: ทุกนัดยิงกระสุน 3 นัดกระจายเป็นรูปพัด และสร้างดาเมจ +25%',
  // ironbloom = Margaret (มาร์กาเร็ต)
  'Throws a bomb at the aim (420 px): 16 dmg around where it lands.': 'ขว้างระเบิดไปยังจุดเล็ง (420 px): 16 ดาเมจรอบจุดที่ตก',
  'Fire Smoke Bomb': 'ระเบิดควันเพลิง',
  'A fire bomb: 26 dmg around it and every foe hit BURNS; then a smoke cloud stays for 5 s and BLINDS every foe inside.': 'ระเบิดเพลิง: 26 ดาเมจรอบตัว ศัตรูทุกตัวที่โดนติดเผาไหม้ จากนั้นกลุ่มควันค้างอยู่ 5 วิ ทำให้ศัตรูทุกตัวในควันตาบอด',
  'Giant Bomb': 'ระเบิดยักษ์',
  'Hurls a HUGE bomb: 60 dmg in a wide blast; every foe hit BURNS and is STUNNED for 2 s.': 'ขว้างระเบิดลูกมหึมา: 60 ดาเมจในวงระเบิดกว้าง ศัตรูทุกตัวที่โดนติดเผาไหม้และติดสตันนาน 2 วิ',
  'Short Fuse': 'ชนวนสั้น',
  'Her bombs explode a little faster.': 'ระเบิดของเธอระเบิดเร็วขึ้นเล็กน้อย',
  // bruno (บรูโน่)
  'Mallet Swing': 'เหวี่ยงค้อนไม้',
  'Swings his wooden mallet in front (110°, 118 px): 16 dmg.': 'เหวี่ยงค้อนไม้ไปข้างหน้า (110°, 118 px): 16 ดาเมจ',
  'Hammer Toss': 'ขว้างค้อน',
  'Throws his hammer at the nearest foe (460 px): 24 dmg and a 3 s STUN.': 'ขว้างค้อนใส่ศัตรูที่ใกล้ที่สุด (460 px): 24 ดาเมจ และสตัน 3 วิ',
  'Tea Guard': 'ชาคุ้มกาย',
  'For 10 s: +25% physical and magic defence, and heals 1% of his max HP every 2 s.': 'เป็นเวลา 10 วิ: ป้องกันกายภาพและเวท +25% และฟื้น HP 1% ของ HP สูงสุดทุก 2 วิ',
  'Marmalade': 'มาร์มาเลด',
  'Marmalade, his orange tabby cat, follows him and pounces on foes near him.': 'มาร์มาเลด แมวลายส้มของเขา เดินตามและกระโจนใส่ศัตรูที่อยู่ใกล้',
  // misa (มิสะ)
  'Thrusts the spear forward (150 px): 16 dmg to every foe on the line.': 'แทงหอกไปข้างหน้า (150 px): 16 ดาเมจแก่ศัตรูทุกตัวในแนว',
  'Triple Thrust': 'แทงสามจังหวะ',
  'Three fast thrusts at the nearest foe (200 px): 14 dmg each and HEAVY BLEED (level 3).': 'แทงเร็วสามครั้งใส่ศัตรูที่ใกล้ที่สุด (200 px): ครั้งละ 14 ดาเมจ และเลือดไหลหนัก (ระดับ 3)',
  'Night Veil': 'ม่านราตรี',
  'For 8 s she VANISHES (foes cannot target her) and deals +25% physical damage with +25% attack speed.': 'เป็นเวลา 8 วิ เธอหายตัว (ศัตรูเล็งเป้าเธอไม่ได้) และสร้างดาเมจกายภาพ +25% ความเร็วโจมตี +25%',
  'Night Reach': 'หอกราตรี',
  'Her spear reaches a little farther than most.': 'หอกของเธอยาวกว่าคนอื่นเล็กน้อย',
  // pip (พิป)
  'Owl Bolt': 'ลูกเวทนกฮูก',
  'A glowing magic bolt (760 px): 13 magic dmg.': 'ลูกเวทเรืองแสง (760 px): 13 ดาเมจเวท',
  'Boulder Drop': 'หินยักษ์ถล่ม',
  'A huge glowing boulder falls on the aim (520 px): 34 magic dmg to every foe in a wide circle and a 3 s STUN.': 'หินยักษ์เรืองแสงตกลงที่จุดเล็ง (520 px): 34 ดาเมจเวทแก่ศัตรูทุกตัวในวงกว้าง และสตัน 3 วิ',
  'Earthquake Inferno': 'แผ่นดินไหวนรกเพลิง',
  'For 8 s the sky darkens and the ground cracks around him (300 px) with glowing lava and falling embers: every 0.8 s every foe inside takes 9 magic dmg, is FEARED and has a 20% chance to be stunned for 1 s.': 'เป็นเวลา 8 วิ ฟ้ามืดลงและพื้นรอบตัวเขาแตกระแหง (300 px) มีลาวาเรืองแสงและถ่านไฟร่วง: ทุก 0.8 วิ ศัตรูทุกตัวในวงรับ 9 ดาเมจเวท ติดหวาดกลัว และมีโอกาส 20% ติดสตัน 1 วิ',
  'Owl Eyes': 'ตานกฮูก',
  'His owl watches the field: his spells reach a little farther.': 'นกฮูกของเขาเฝ้ามองสนาม: เวทของเขาไปได้ไกลขึ้นเล็กน้อย',
  // seera (ซีร่า)
  'A glowing star bolt (760 px): 13 magic dmg.': 'ลูกเวทดวงดาวเรืองแสง (760 px): 13 ดาเมจเวท',
  'Starfall Wave': 'คลื่นดาวตก',
  'A line of glowing stars falls straight down along the aim (560 px): each star hits on its own for 14 magic dmg, and the first hit SILENCES for 3 s.': 'ดวงดาวเรืองแสงตกลงมาแนวดิ่งเป็นแถวตามทิศที่เล็ง (560 px): แต่ละดวงทำดาเมจแยกกัน ดวงละ 14 ดาเมจเวท และครั้งแรกที่โดนจะใบ้ 3 วินาที',
  'Rainbow Starfall': 'ฝนดาวสายรุ้ง',
  'For 7 s glowing rainbow stars rain on foes near her (480 px): one star every 0.25 s, 16 magic dmg around where it lands.': 'เป็นเวลา 7 วิ ดาวสายรุ้งเรืองแสงตกใส่ศัตรูรอบตัวเธอ (480 px): ดาวหนึ่งดวงทุก 0.25 วิ 16 ดาเมจเวทรอบจุดที่ตก',
  'Star Reader': 'ผู้อ่านดวงดาว',
  'The stars guide her: her spells hit a little harder at night.': 'ดวงดาวนำทางเธอ: เวทของเธอแรงขึ้นเล็กน้อยในยามค่ำคืน',
};

// ------------------------------------------------------------------ Skills tab UI text (local, not in the global dictionary)
export const SKILLS_UI = {
  // type tags (data/skills.js SKILL_TYPES labels)
  Attack: 'โจมตีปกติ', Skill: 'สกิล', Ultimate: 'อัลติเมต', Passive: 'ติดตัว',
  // card
  Skills: 'สกิล',
  'always active': 'ทำงานตลอดเวลา',
  '{n} s cooldown': 'คูลดาวน์ {n} วิ.',
  'charges by dealing damage': 'ชาร์จจากการสร้างดาเมจ',
  'Details ›': 'รายละเอียด ›',
  'Always on': 'ติดตัวตลอด',
  'Coming soon': 'เร็วๆ นี้',
  'MAX LEVEL': 'เลเวลสูงสุด',
  UPGRADE: 'อัปเกรด',
  'Skill upgrades: spend SK, Gold and Magic Ink to raise a skill up to Lv 5.': 'อัปเกรดสกิล: ใช้ SK, ทอง และหมึกเวทมนตร์ เพื่อเพิ่มเลเวลสกิลได้ถึง Lv 5',
  'SKILL UPGRADES — COMING SOON': 'อัปเกรดสกิล — เร็วๆ นี้',
  'Each level: Attack +6% dmg · Skill +8% dmg, -4% cooldown · Ultimate +8% dmg. Lv 2 costs {sk} SK + {gold} Gold + {n} {mat}.':
    'ทุกเลเวล: โจมตีปกติ ดาเมจ +6% · สกิล ดาเมจ +8%, คูลดาวน์ -4% · อัลติเมต ดาเมจ +8%  Lv 2 ใช้ {sk} SK + ทอง {gold} + {mat} {n} ชิ้น',
  // detail panel
  Numbers: 'ค่าของสกิล',
  'Numbers at Lv {lv}': 'ค่าของสกิลที่ Lv {lv}',
  'No numbers: this effect is always on.': 'ไม่มีตัวเลข: เอฟเฟกต์นี้ทำงานตลอดเวลา',
  Upgrade: 'อัปเกรด',
  'Passive traits are always active and cannot be upgraded.': 'ความสามารถติดตัวทำงานตลอดเวลาและอัปเกรดไม่ได้',
  'Lv {lv}: {lines}': 'Lv {lv}: {lines}',
  'Lv {lv} reached: {lines}': 'ถึง Lv {lv} แล้ว: {lines}',
  'Cost:': 'ใช้:',
  'Skill upgrades are coming soon — keep your SK!': 'การอัปเกรดสกิลกำลังจะมาเร็วๆ นี้ — เก็บ SK ไว้ก่อนนะ!',
  '‹  Prev': '‹  ก่อนหน้า',
  'Next  ›': 'ถัดไป  ›',
  'LIVE PREVIEW': 'ตัวอย่างสด',
  'base damage': 'ดาเมจพื้นฐาน',
  'x{m} damage': 'ดาเมจ x{m}',
  '+{n}% DMG': 'ดาเมจ +{n}%',
  BUFF: 'บัฟ',
  // materials / currencies on the cost line
  'Magic Ink': 'หมึกเวทมนตร์',
  Gold: 'ทอง',
  // hint row (Skills tab + detail)
  Select: 'เลือก', Details: 'รายละเอียด', Stats: 'ค่าพลัง', Hero: 'ฮีโร่', Camp: 'แคมป์', Close: 'ปิด',
  // hero-select card (profile.js) section rules
  Trait: 'ความสามารถติดตัว',
  // upgrade toasts
  'Skill upgrades are coming soon!': 'การอัปเกรดสกิลกำลังจะมาเร็วๆ นี้!',
  'Passive skills cannot be upgraded.': 'สกิลติดตัวอัปเกรดไม่ได้',
};

/** Stat row labels (data/skills.js fmtStat label, incl. the auto "human" labels of keys without an entry). */
export const STAT_LABEL_TH = {
  'Pet damage (- Armor, +1~50)': 'ดาเมจสัตว์เลี้ยง (หักเกราะ +1~50)', 'Stun move every': 'ท่าสตันทุกๆ', 'Stun move radius': 'รัศมีท่าสตัน', 'Pet damage per owner STR': 'ดาเมจสัตว์เลี้ยงต่อ STR เจ้าของ', 'Owner Armor + (physical, pet awake)': 'เกราะเจ้าของ + (กายภาพ ขณะสัตว์เลี้ยงตื่น)',
  'Takes owner damage': 'รับดาเมจแทนเจ้าของ', 'Guard: takes owner damage': 'ตอนปกป้อง รับดาเมจแทน', 'Guard when owner HP below': 'ปกป้องเมื่อ HP เจ้าของต่ำกว่า',
  'Pet HP (of owner)': 'HP สัตว์เลี้ยง (ของเจ้าของ)', 'Back after knocked out': 'ฟื้นกลับมาหลังล้ม',
  Damage: 'ดาเมจ', Cooldown: 'คูลดาวน์', 'Attack interval': 'ช่วงห่างการโจมตี', Range: 'ระยะ', Radius: 'รัศมี',
  Arc: 'มุมโจมตี', 'Dash distance': 'ระยะพุ่ง', Duration: 'ระยะเวลา', Stun: 'สตัน', 'Tick every': 'ทำดาเมจทุก',
  Knockback: 'แรงผลัก', 'Move speed': 'ความเร็วเคลื่อนที่', Count: 'จำนวน', Spread: 'มุมกระจาย', Area: 'พื้นที่',
  Burn: 'เผาไหม้', 'Burn time': 'เวลาเผาไหม้', Pierce: 'ทะลุ', Homing: 'ติดตามเป้า', Heal: 'ฟื้น HP',
  'Heal per second': 'ฟื้น HP ต่อวินาที', Slow: 'ทำให้ช้า', Freeze: 'แช่แข็ง', Chill: 'หนาวเหน็บ', 'Chill chance': 'โอกาสหนาวเหน็บ',
  'Attack speed': 'ความเร็วโจมตี', 'Damage buff': 'บัฟดาเมจ', 'Buff time': 'เวลาบัฟ', Waves: 'จำนวนระลอก',
  'Damage taken': 'ดาเมจที่ได้รับ', Courage: 'ความกล้า', Lifesteal: 'ดูดเลือด', 'Slam damage': 'ดาเมจกระแทก',
  'Slam radius': 'รัศมีกระแทก', 'Ground damage': 'ดาเมจบนพื้น', 'Ground time': 'เวลาบนพื้น', 'Blast damage': 'ดาเมจระเบิด',
  'Blast radius': 'รัศมีระเบิด', 'Blast arc': 'มุมระเบิด', Width: 'ความกว้าง', Length: 'ความยาว', Hits: 'จำนวนครั้งโจมตี',
  Shots: 'จำนวนนัด', 'Fire damage': 'ดาเมจไฟ', 'Fire time': 'เวลาไฟลุก', Fuse: 'เวลาชนวน', 'Splash radius': 'รัศมีกระเซ็น',
  'Tick damage': 'ดาเมจต่อจังหวะ', 'Slash damage': 'ดาเมจฟัน', Venom: 'พิษ', 'Venom time': 'เวลาพิษ',
  'Instant heal': 'ฟื้นทันที', 'Heal over time': 'ฟื้นต่อเนื่อง', Shield: 'โล่', 'Shield time': 'เวลาโล่',
  'Cast reach': 'ระยะร่าย', 'Hit radius': 'รัศมีโจมตี', 'Field damage': 'ดาเมจในวง', 'Field time': 'เวลาของวง',
  'Trail damage': 'ดาเมจตามรอย', Ricochet: 'เด้งต่อ', 'Crit chance': 'โอกาสคริติคอล', 'Regen per second': 'ฟื้นฟูต่อวินาที',
  'Per hit': 'ต่อครั้ง', Max: 'สูงสุด', Every: 'ทุกๆ', Splash: 'กระเซ็น', 'Stand still': 'ยืนนิ่ง', 'Below HP': 'เมื่อ HP ต่ำกว่า',
  'Heal on crit': 'ฟื้นเมื่อคริติคอล', 'Burn damage': 'ดาเมจเผาไหม้', 'Slow time': 'เวลาช้า', Lasts: 'คงอยู่',
  Poison: 'พิษ', 'Poison time': 'เวลาพิษ', Stars: 'จำนวนดาว', Size: 'ขนาด', Volleys: 'จำนวนชุดยิง',
  'Stun chance': 'โอกาสสตัน', 'Thrust damage': 'ดาเมจแทง', 'Thrust range': 'ระยะแทง', 'Thrust arc': 'มุมแทง',
  'Final sweep damage': 'ดาเมจกวาดปิดท้าย', 'Final sweep radius': 'รัศมีกวาดปิดท้าย', 'Light wave damage': 'ดาเมจคลื่นแสง', 'Ally shield': 'โล่ให้เพื่อน', 'Shatter damage': 'ดาเมจโดมแตก', 'Shatter radius': 'รัศมีโดมแตก', Dragons: 'จำนวนมังกร',
  'Storm damage': 'ดาเมจพายุ', 'Enemy miss chance': 'โอกาสศัตรูโจมตีพลาด', 'Skill cooldown': 'คูลดาวน์สกิล', Charge: 'ชาร์จ',
  // auto labels (keys without an entry in data/skills.js L)
  Trail: 'รอยทาง', 'Fire radius': 'รัศมีไฟ', 'Bounce radius': 'รัศมีเด้ง', 'Physical DEF': 'ป้องกันกายภาพ', Targets: 'จำนวนเป้า', 'Damage per DEF': 'ดาเมจต่อ DEF', 'Freeze chance': 'โอกาสแช่แข็ง', 'Storm damage per tick': 'ดาเมจพายุต่อครั้ง',
  'Mounted sweep arc': 'มุมกวาดขณะขี่ม้า', 'Mounted sweep range': 'ระยะกวาดขณะขี่ม้า', 'Mounted damage': 'ดาเมจขณะขี่ม้า',
  Horses: 'จำนวนม้า', 'Gallop speed': 'ความเร็วม้า', 'Trample damage': 'ดาเมจเหยียบ', 'Roar damage': 'ดาเมจคำราม',
  'Trample radius': 'รัศมีเหยียบ', 'Trample each foe every': 'เหยียบศัตรูตัวเดิมได้ทุก', 'Trample knockback': 'แรงผลักจากการเหยียบ',
  'Roar radius': 'รัศมีคำราม', Terrify: 'หวาดกลัว', 'Boss stagger': 'บอสเซ', 'Enemy damage down': 'ศัตรูดาเมจลดลง',
  'Damage-down time': 'เวลาลดดาเมจ', 'Seal damage': 'ดาเมจตราประทับ', Root: 'ตรึงอยู่กับที่', Untouchable: 'อมตะชั่วคราว', 'Ally radius': 'รัศมีเพื่อน', 'Bloom Dur': 'เวลาดอกไม้บาน', 'Bloom Hps': 'ฟื้น HP จากดอกไม้',
  Back: 'ความเร็วขากลับ', 'Bolt damage': 'ดาเมจสายฟ้า', Horn: 'เวลาเป่าแตร', Bolts: 'จำนวนสายฟ้า', 'Bolt radius': 'รัศมีสายฟ้า',
  'Buff radius': 'รัศมีบัฟ', 'Clone damage': 'ดาเมจเงาร่าง', 'Clone radius': 'รัศมีเงาร่าง', Slashes: 'จำนวนครั้งฟัน',
  'Slash W': 'ความกว้างการฟัน', 'Burst damage': 'ดาเมจระเบิดแตก', 'Burst radius': 'รัศมีระเบิดแตก', 'Flake damage': 'ดาเมจเกล็ดหิมะ',
  'Flake Every': 'เกล็ดหิมะตกทุก', 'Flake radius': 'รัศมีเกล็ดหิมะ', Mul: 'ตัวคูณ', Dives: 'จำนวนครั้งโฉบ', Stacks: 'จำนวนชั้น',
  'Boss Stun': 'สตันบอส', 'Boss Slow': 'บอสช้าลง', 'Boom radius': 'รัศมีระเบิด', Bonus: 'โบนัส', Links: 'จำนวนเพื่อนที่เชื่อม',
  Ward: 'เกราะแสง', 'Ward Dur': 'เวลาเกราะแสง', Gather: 'เวลารวมฝูง', Swarm: 'ขนาดฝูง', Divers: 'จำนวนตัวที่โฉบ',
  Frenzy: 'เวลาคลั่ง', Roots: 'จำนวนราก', Cdr: 'ลดคูลดาวน์', Spires: 'จำนวนยอดแหลม', Chains: 'จำนวนครั้งที่สายฟ้ากระโดด',
  'Chain radius': 'รัศมีสายฟ้ากระโดด', Falloff: 'ลดลงต่อการกระโดด', Pillars: 'จำนวนเสาแสง', Drones: 'จำนวนโดรน',
  'Orbit radius': 'รัศมีวงโคจร', 'Beam W': 'ความกว้างลำแสง', 'Max Stacks': 'ซ้อนได้สูงสุด', 'Finale damage': 'ดาเมจปิดท้าย',
  Pop: 'เวลาเด้งเปิด', 'Finale radius': 'รัศมีปิดท้าย', 'Vs Poison': 'ดาเมจใส่ศัตรูติดพิษ', Hop: 'กระโดดถอย',
  'Stake damage': 'ดาเมจลิ่มเงิน', Stakes: 'จำนวนลิ่มเงิน', Rain: 'เวลาฝนลิ่ม', 'Stake radius': 'รัศมีลิ่มเงิน',
  'Vs Big': 'ดาเมจใส่อีลีทและบอส', 'Spin damage': 'ดาเมจหมุน', 'Spin radius': 'รัศมีหมุน', Strikes: 'จำนวนครั้งโจมตี',
  'Per Coin': 'ต่อเหรียญ', Chance: 'โอกาส', 'Heal radius': 'รัศมีฟื้น HP', 'End damage': 'ดาเมจปิดท้าย',
  'Dart damage': 'ดาเมจลูกดอก', Darts: 'จำนวนลูกดอก', 'Dart Speed': 'ความเร็วลูกดอก', 'Dart Range': 'ระยะลูกดอก',
  'Speed Dur': 'เวลาเร่งความเร็ว', Birds: 'จำนวนนก', 'Mirage damage': 'ดาเมจภาพลวง', 'Mirage Dur': 'เวลาภาพลวง',
  'Push distance': 'ระยะผลัก', 'Roll distance': 'ระยะกลิ้ง', 'Roll time': 'เวลากลิ้ง', 'Roll damage': 'ดาเมจกลิ้งทับ', 'Ice spike damage': 'ดาเมจหนามน้ำแข็ง',
  'Damage Kuri takes': 'ดาเมจที่คุริรับแทน', 'Kuri HP (of his max HP)': 'HP คุริ (จาก HP สูงสุดของเขา)', 'Kuri back after': 'คุริกลับมาใน', Fruits: 'จำนวนผลไม้', 'Fruit pickup heal': 'ฮีลเมื่อเก็บผลไม้', 'Pickup radius': 'รัศมีเก็บ', 'Heal per second (max HP)': 'ฮีลต่อวินาที (จาก HP สูงสุด)',
  'Aim pick radius': 'รัศมีเลือกเป้า', 'Heal per INT': 'ฟื้นต่อ INT', 'Physical damage': 'ดาเมจกายภาพ', 'Heal per INT (ult)': 'ฟื้นต่อ INT (อัลติ)', 'Farther than': 'ไกลกว่า', 'Daze chance': 'โอกาสมึนงง', 'Daze': 'มึนงง', 'Heal (max HP)': 'ฟื้น (HP สูงสุด)', 'Damage the pup takes': 'ดาเมจที่ลูกหมารับแทน', 'Yip every': 'เห่าทุก ๆ', 'Base heal': 'การฟื้นพื้นฐาน', 'Heal on yourself': 'ฟื้นตัวเอง',
  'Meteors': 'อุกกาบาต', 'Meteor gap': 'ระยะห่างอุกกาบาต', 'Fire patch radius': 'รัศมีพื้นไฟ', 'Fire patch time': 'เวลาพื้นไฟ', 'Fire patch tick': 'พื้นไฟทุก ๆ', 'Fire patch damage': 'ดาเมจพื้นไฟ', 'Damage per second frozen': 'ดาเมจต่อวินาทีขณะแช่แข็ง',
  'Double attack chance': 'โอกาสโจมตีสองครั้ง', 'Luck (LUK)': 'โชค (LUK)', 'Attack (ATK)': 'พลังโจมตี (ATK)', 'Dodge (LUCKY)': 'หลบหลีก (LUCKY)',
  'Heal per tick (max HP)': 'ฟื้นต่อครั้ง (HP สูงสุด)', 'Base damage': 'ดาเมจพื้นฐาน', 'Damage per STR': 'ดาเมจต่อ STR', 'Damage taken': 'ดาเมจที่ได้รับ',
  'CC immunity': 'กันสถานะผิดปกติ', 'Cooldown speed': 'ความเร็วคูลดาวน์', 'Ult energy to allies': 'พลังอัลติให้พันธมิตร', 'Energy per freed ally': 'พลังต่อพันธมิตรที่ปลดปล่อย', 'Breaks beyond': 'ขาดเมื่อห่างเกิน', 'Damage reduction': 'ลดดาเมจที่ได้รับ', 'Second chance HP': 'HP เมื่อรอดตาย', 'Heal bonus': 'โบนัสการฟื้นฟู',
  'Flight time': 'เวลาลอย', Pulses: 'จำนวนครั้ง', 'Pulse every': 'ทุก ๆ', 'Max Gleam stacks': 'แสงประกายสูงสุด', 'Damage per Gleam': 'ดาเมจต่อแสงประกาย',
  'Opener bonus damage': 'ดาเมจโจมตีเปิดฉากเพิ่ม', 'Crit damage': 'ดาเมจคริติคอล', 'Cooldown back on opener': 'คืนคูลดาวน์เมื่อเปิดฉาก',
  'DEF / M.DEF': 'พลังป้องกัน DEF / M.DEF', 'Lasts after leaving': 'คงอยู่หลังออกจากวง', 'Damage Tofu takes': 'ดาเมจที่โทฟุรับแทน', 'Damage Tofu takes on guard': 'ดาเมจที่โทฟุรับแทนตอนป้องกัน', 'Guard time': 'เวลาป้องกัน', 'Tofu back after': 'โทฟุกลับมาใน',
  'Turret HP (of his max HP)': 'HP ป้อม (จาก HP สูงสุดของเขา)', 'Overcharge time': 'เวลาโอเวอร์ชาร์จ', 'Overcharge fire rate': 'อัตรายิงตอนโอเวอร์ชาร์จ', 'Cooldown if destroyed': 'คูลดาวน์เมื่อป้อมพัง',
  'Pierce damage': 'ดาเมจทะลุ', 'Charged bolt damage': 'ดาเมจลูกศรชาร์จ',
  'Damage per poison stack': 'ดาเมจต่อชั้นพิษ', 'Poison stacks per hit': 'ชั้นพิษต่อครั้ง', 'Burst damage per stack': 'ดาเมจระเบิดต่อชั้นพิษ',
  Bolts: 'จำนวนสายฟ้า', 'Chain damage': 'ดาเมจสายฟ้ากระโดด',
  Whirls: 'จำนวนรอบหมุนดาบ', 'Shockwave damage': 'ดาเมจคลื่นกระแทก', 'Shockwave radius': 'รัศมีคลื่นกระแทก', 'Rally radius': 'รัศมีปลุกใจ', 'Heavy cut damage': 'ดาเมจฟันหนัก',
  'Mirage radius': 'รัศมีภาพลวง', 'Flare damage': 'ดาเมจเปลวสุริยะ', Blades: 'จำนวนใบมีด', 'Blade radius': 'รัศมีใบมีด',
  Darkness: 'ความมืด', 'Darkness time': 'เวลาความมืด', 'Boss stun': 'สตันบอส',   // Lu Bu
  Taunt: 'ยั่วยุ', 'Boss taunt': 'ยั่วยุบอส', 'Valor Shield (max HP)': 'โล่ความกล้า (HP สูงสุด)', 'Burst bonus from absorbed damage': 'ระเบิดแรงขึ้นตามดาเมจที่ดูดซับ', 'Max burst bonus': 'ดาเมจระเบิดเพิ่มสูงสุด',   // Odo
  'Splash damage': 'ดาเมจกระเซ็น', 'Lure radius': 'รัศมีล่อศัตรู',   // Nell
  // 2026-10-28 (user: "เพิ่มคำแปลไทย ... ชื่อค่าพลังที่ยังขาดให้ครบ"): auto "human" labels of the newer heroes' stat keys
  "Regen Dur": "เวลาฟื้นฟู", "Style": "รูปแบบเอฟเฟกต์", "Stun Ch": "โอกาสสตัน", "Travel": "ระยะเดินทาง", "Wet Armor": "เกราะลดตอนเปียก",
  "Wet Dur": "เวลาเปียก", "Mdef": "ป้องกันเวท", "Block": "บล็อก", "Last Mul": "ตัวคูณครั้งสุดท้าย", "Dash": "ระยะพุ่ง",
  "Carry": "ระยะพาไป", "Hit": "ความแม่นยำ", "Wet": "เปียก", "Spins": "จำนวนรอบหมุน", "Matk": "พลังเวท",
  "Wet Lv": "เลเวลเปียก", "Foxes": "จำนวนจิ้งจอก", "Silence": "ใบ้", "Trig": "จุดทำงาน", "Burn Lv": "เลเวลเผาไหม้",
  "Min": "ต่ำสุด", "Per Agi": "ต่อ AGI", "Hop radius": "รัศมีกระโดด", "Arrows": "จำนวนลูกธนู", "Para Lv": "เลเวลชา",
  "Bolt Gap": "ช่วงห่างสายฟ้า", "Blind Lv": "เลเวลตาบอด", "Final Mul": "ตัวคูณครั้งสุดท้าย", "Jumps": "จำนวนกระโดด", "Jump radius": "รัศมีกระโดด",
  "Lunge": "ระยะพุ่งแทง", "Lunge T": "เวลาพุ่งแทง", "Bullets": "จำนวนกระสุน", "Bombs": "จำนวนระเบิด", "Smoke T": "เวลาควัน",
  "Counter": "สวนกลับ", "Lure": "เวลาล่อ", "Boss Lure": "เวลาล่อบอส", "Leap T": "เวลากระโดด", "Height": "ความสูง",
  "Speed Mul": "ตัวคูณความเร็ว", "Dodge": "หลบหลีก", "Stand Off": "ระยะยืนห่าง", "Seek": "ระยะค้นหาเป้า", "Back T": "เวลากลับ",
  "Lock": "เวลาล็อกเป้า", "Boss Lock": "เวลาล็อกบอส", "Fear Lv": "เลเวลหวาดกลัว", "Boss Hold": "เวลาตรึงบอส", "Pct": "เปอร์เซ็นต์",
  "Boss Pull": "แรงดึงบอส", "Burst": "ดาเมจระเบิด", "Bleed": "เลือดไหล", "Link": "ระยะเชื่อม", "Stun1": "สตันครั้งแรก",
  "Stun2": "สตันครั้งที่สอง", "Stun Mul": "ตัวคูณสตัน", "Spin": "หมุน", "Drain": "ดูดพลัง", "Spread Poison": "พิษที่แพร่",
  "Boss Freeze": "แช่แข็งบอส", "Dbl Mul": "ตัวคูณตีเบิ้ล", "Burn Ch": "โอกาสเผาไหม้", "W": "ความกว้าง", "Windup": "เวลาง้าง",
  "Min N": "จำนวนต่ำสุด", "Max N": "จำนวนสูงสุด", "Smoke": "ควัน", "Cloud": "เมฆ", "Para Ch": "โอกาสชา",
  "Back Mul": "ตัวคูณด้านหลัง", "Bleed Lv": "เลเวลเลือดไหล", "Push Dur": "เวลาผลัก", "Alpha": "ความทึบ", "Trample": "เหยียบย่ำ",
  "Step": "ระยะก้าว", "Bleed Ch": "โอกาสเลือดไหล", "Depth": "ความลึก", "Push T": "เวลาผลัก", "Field": "พื้นที่",
  "Burn Hard": "เผาไหม้รุนแรง", "Walk Chance": "โอกาสเดิน", "Walk Cd": "คูลดาวน์เดิน", "Boss Root": "ตรึงบอส", "Fly": "ระยะบิน",
  "Embers": "จำนวนถ่านไฟ", "Toss": "ระยะโยน", "Ticks": "จำนวนครั้ง", "Reflect": "สะท้อนดาเมจ", "Hp": "พลังชีวิต",
  "Pull radius": "รัศมีดึง", "Pull Speed": "ความเร็วดึง", "Pass Mul": "ตัวคูณทะลุ", "Knock": "แรงผลัก", "Ahead": "ระยะด้านหน้า",
  "Root damage": "ดาเมจตรึง", "Guard radius": "รัศมีปกป้อง", "Crater": "หลุมยุบ", "Flat": "ค่าคงที่", "Boss Flat": "ค่าคงที่บอส",
  "Spears": "จำนวนหอก", "Para": "ชา", "Drift": "ระยะลอยไป", "Beam radius": "รัศมีลำแสง", "Min Beams": "ลำแสงต่ำสุด",
  "Max Beams": "ลำแสงสูงสุด", "Boss Lift": "ยกบอส", "First": "ครั้งแรก", "Per Def": "ต่อ DEF", "Stun Dur": "เวลาสตัน",
  "Bear": "หมี", "Armor": "เกราะ", "Mres": "ต้านเวท", "Spin Gap": "ช่วงห่างการหมุน", "Trigger": "จุดทำงาน",
  "Burn radius": "รัศมีเผาไหม้", "Burn Tick": "เผาไหม้ทุก", "Thrust W": "ความกว้างแทง", "Bleed damage/s": "ดาเมจเลือดไหล/วิ", "Bleed Chance": "โอกาสเลือดไหล",
  "Bleed Dur": "เวลาเลือดไหล", "Def Up": "DEF เพิ่ม", "Heal Per Def": "ฟื้น HP ต่อ DEF",
  // 2026-11-06: Yan Liang, Guan Yinping, Zhen Luo, Huang Yueying
  "Out Mul": "ตัวคูณต่อแทง", "Stay": "เวลาค้าง", "Pop radius": "รัศมีฟองแตก", "Pop Mul": "ตัวคูณฟองแตก", "Wet Bonus": "โบนัสเป้าเปียก",
  "Fx S": "เวลาสถานะ", "Lock S": "ช่วงกันติดซ้ำ", "Ult Fx S": "เวลาสถานะอัลติ",
  "Pool Bonus": "โบนัสในวังน้ำวน", "H": "ความสูง", "Burn Bonus": "โบนัสเป้าติดไฟ", "Out": "เวลากระจายออก", "Lane": "ความกว้างแนว",
  "Lv": "ระดับ", "Blast": "ดาเมจระเบิด", "Line W": "ความกว้างลำแสง", "Line Mul": "ตัวคูณลำแสง", "Spark Bonus": "โบนัสเป้าติดไฟ/ช็อต",
  "Tick Base": "ฟื้นต่อจังหวะ (ฐาน)", "Tick Per Int": "ฟื้นต่อจังหวะต่อ INT", "Low Bonus": "โบนัสเมื่อ HP ต่ำ", "Rocks": "จำนวนก้อนหิน",
  "Stun Bonus": "โบนัสเป้าติดสตัน", "Bleed Cap": "เลือดไหลสูงสุด", "Near": "ระยะใกล้", "Pull T": "เวลาดึง", "Boss Pct": "เปอร์เซ็นต์กับบอส",
  "Cap K": "เพดานดาเมจ", "Spill": "ส่วนที่ล้น", "Spill radius": "รัศมีส่วนที่ล้น", "Form": "เวลาก่อตัว", "Per Foe": "ต่อศัตรูหนึ่งตัว",
  "Land damage": "ดาเมจตอนลงพื้น", "Land radius": "รัศมีตอนลงพื้น", "Spread Deg": "มุมกระจาย (องศา)", "Arrow Mul": "ตัวคูณลูกธนู",
  "Burn Cap": "เผาไหม้สูงสุด", "Fan Deg": "มุมพัด (องศา)", "Smoke radius": "รัศมีควัน", "Smoke Dur": "เวลาควัน",
};

/** Thai stat label (falls back to the English label: tools/skills_th_test.mjs reports those). */
export function statLabelTh(label) { return STAT_LABEL_TH[label] || label; }
/** Thai stat value: units only ("6 s" -> "6 วิ.", "100 energy", "% max HP", Yes / No); numbers stay exactly the same. */
export function statValueTh(v) {
  const s = String(v);
  if (s === 'Yes') return 'ใช่';
  if (s === 'No') return 'ไม่';
  return s
    .replace(/^(\d+(?:\.\d+)?) energy$/, 'พลัง $1')
    .replace(/% max HP$/, '% ของ HP สูงสุด')
    .replace(/^(-?\d+(?:\.\d+)?) s$/, '$1 วิ.')
    .replace(/^(-?\d+(?:\.\d+)?)\/s$/, '$1/วิ.');
}
/** One upgrade bonus line ("+8% damage", "-4% cooldown", "-3% attack interval", "+4% ult charge"). */
export function bonusLineTh(l) {
  const m = /^([+-]\d+(?:\.\d+)?%) (damage|cooldown|attack interval|ult charge)$/.exec(l);
  if (!m) return l;
  return { damage: 'ดาเมจ', cooldown: 'คูลดาวน์', 'attack interval': 'ช่วงห่างการโจมตี', 'ult charge': 'ชาร์จอัลติเมต' }[m[2]] + ' ' + m[1];
}
/** Upgrade refusal messages of game/skills.js canUpgradeSkill. */
export function upgradeMsgTh(s) {
  if (SKILLS_UI[s]) return SKILLS_UI[s];
  let m;
  if ((m = /^Already at max level \(Lv (\d+)\)\.$/.exec(s))) return `อยู่ที่เลเวลสูงสุดแล้ว (Lv ${m[1]})`;
  if ((m = /^Needs (\d+) SK \(level up the hero to earn SK\)\.$/.exec(s))) return `ต้องใช้ ${m[1]} SK (เลเวลอัปฮีโร่เพื่อรับ SK)`;
  if ((m = /^Needs (\d+) Gold\.$/.exec(s))) return `ต้องใช้ทอง ${m[1]}`;
  if ((m = /^Needs (\d+) (.+)\.$/.exec(s))) return `ต้องใช้${SKILLS_UI[m[2]] || m[2]} ${m[1]} ชิ้น`;
  return s;
}
