// Thai strings for the in-run game layer (src/game/*: HUD, banners, objectives, day/night, flags, callouts,
// map node labels / objectives, run rewards, inventory messages). Keys are the exact English strings the code
// draws (lookup is also case-insensitive). Boss / enemy / hero / place names and quest names stay English.
// Speech-bubble chatter (.say lines) lives elsewhere. See i18n_style.md.
export default {
  // ---------------------------------------------------------------- center announcements (hud.js / hud_banners.js / objectives.js)
  'MISSION START': 'เริ่มมิชชั่น',
  'QUEST': 'เควสต์',
  'START': 'เริ่ม',
  'MISSION': 'มิชชั่น',
  'WAVE': 'ระลอก',
  'FINAL WAVE': 'ระลอกสุดท้าย',
  'WAVE CLEAR!': 'ผ่านระลอก!',
  'SURVIVE!': 'เอาชีวิตรอด!',
  'HALFWAY!': 'ครึ่งทางแล้ว!',
  'HOLD ON!': 'อึดไว้อีกนิด!',
  'CAPTURE THE FLAGS': 'ยึดธงให้หมด',
  'MIGHTY MONSTER!': 'มอนสเตอร์ทรงพลัง!',
  'TREASURE!': 'สมบัติ!',
  'OPEN': 'เปิด',
  'CLEAR!': 'สำเร็จ!',
  'QUEST FAILED': 'เควสต์ล้มเหลว',
  'The party has fallen...': 'ปาร์ตี้ล้มกันหมดแล้ว...',
  'ENRAGED': 'คลั่ง',
  'Boss': 'บอส',
  'The Boss': 'บอส',
  'Quest': 'เควสต์',

  // ---------------------------------------------------------------- quest tracker (hud_widgets.js + objectives.js lines)
  'WILD RIFT': 'รอยแยกลี้ลับ',
  'Defeat waves of monsters': 'ปราบมอนสเตอร์ให้ครบทุกระลอก',
  'Withstand the monster raid': 'ต้านการบุกของมอนสเตอร์',
  'Capture the flags': 'ยึดธงให้หมด',
  'Break the escort': 'ฝ่าวงล้อมผู้คุ้มกัน',
  'Defeat the elite': 'ปราบอีลิท',
  'Defeat the Mighty Monster': 'ปราบมอนสเตอร์ทรงพลัง',
  'Defeat the boss': 'ปราบบอส',
  'Open the treasure chest': 'เปิดหีบสมบัติ',
  'the elite': 'อีลิท',
  'the Mighty Monster': 'มอนสเตอร์ทรงพลัง',
  'the boss': 'บอส',

  // ---------------------------------------------------------------- quest headings (data/config.js QUEST_HEADINGS) + node type names (run.js)
  'Eliminate the Monster': 'กำจัดมอนสเตอร์',
  'Survival': 'เอาชีวิตรอด',
  'Flag Capture': 'ยึดธง',
  'Treasure': 'สมบัติ',
  'Nightmare': 'ฝันร้าย',
  'Campfire': 'แคมป์ไฟ',
  'Battle': 'ต่อสู้',
  'Mighty Monster': 'มอนสเตอร์ทรงพลัง',

  // ---------------------------------------------------------------- map node objectives (run.js NODE_OBJECTIVE)
  'Eliminate the monster waves': 'กำจัดมอนสเตอร์ทุกระลอก',
  'Survive the monster raid': 'เอาชีวิตรอดจากฝูงมอนสเตอร์',
  'Capture the 3 flags': 'ยึดธงให้ครบ 3 ผืน',
  'Claim the hidden treasure': 'เก็บสมบัติที่ซ่อนอยู่',
  'Strike an Eclipse Bargain': 'ทำข้อตกลงกับคราส',
  'Rest by the campfire': 'พักข้างกองไฟ',
  // map node descriptions without a place name
  'The eclipse whispers a bargain... Accept a **shared curse** and earn **Challenge Rewards**.': 'สุริยุปราคากระซิบยื่นข้อเสนอ... รับ**คำสาปร่วม** แล้วรับ**รางวัลท้าทาย**',
  'A safe fire in the dark. **Heal 50% HP**, restore **courage** and choose a small boon.': 'กองไฟอันปลอดภัยกลางความมืด **ฟื้นฟู HP 50%** เติม**ความกล้า** แล้วเลือกของขวัญชิ้นเล็กๆ',
  // acts (run.js ACT_NAMES)
  'ACT I': 'บทที่ 1',
  'ACT II': 'บทที่ 2',
  'ACT III': 'บทที่ 3',
  'ACT': 'บท',

  // ---------------------------------------------------------------- day / night (hud_daynight.js, daynight.js, data/config.js DAYNIGHT)
  'DAY': 'กลางวัน',
  'DUSK': 'พระอาทิตย์ตก',
  'NIGHT': 'กลางคืน',
  'DAWN': 'รุ่งอรุณ',
  'BLOOD MOON': 'จันทร์สีเลือด',
  'ECLIPSE': 'สุริยุปราคา',
  'THE SUN SETS': 'พระอาทิตย์ลับฟ้า',
  'Monsters grow restless': 'มอนสเตอร์เริ่มอยู่ไม่สุข',
  'NIGHT FALLS': 'ราตรีมาเยือน',
  'Stay near your flags  -  Courage drains in the dark': 'อยู่ใกล้ธงไว้  -  ความกล้าจะลดลงในความมืด',
  'NIGHT TIME': 'ยามค่ำคืน',
  'Courage drains in the dark  -  stay near your flags': 'ความกล้าลดลงในความมืด  -  อยู่ใกล้ธงไว้',
  'DAWN BREAKS': 'รุ่งอรุณมาถึง',
  'Heroes heal 10%  -  Courage restored': 'ฮีโร่ฟื้นฟู 10%  -  ความกล้ากลับคืนมา',
  'A NEW DAY': 'วันใหม่มาถึง',
  'Sunlit: heroes move 5% faster': 'แดดส่อง: ฮีโร่เดินเร็วขึ้น 5%',
  'BLOOD MOON RISES!': 'จันทร์สีเลือดขึ้นแล้ว!',
  'Monsters empowered  -  EXP & Silver Tokens x2': 'มอนสเตอร์แกร่งขึ้น  -  EXP และ Silver Token x2',
  'THE ECLIPSE': 'สุริยุปราคา',
  'The sky goes dark for good': 'ท้องฟ้ามืดมิดไปตลอดกาล',

  // ---------------------------------------------------------------- flags (altar.js / flag_zone.js)
  'FLAG CAPTURED!': 'ยึดธงแล้ว!',
  'FLAG LOST!': 'เสียธง!',
  'CONTESTED': 'กำลังแย่งชิง',
  'READY...': 'เตรียมตัว...',
  'CAPTURE': 'ยึด',
  'RESTORE': 'กู้ธง',
  'MEND': 'ฟื้นฟู',
  'HASTE': 'เร่งเร็ว',
  'FURY': 'ดุดัน',
  'SPIRIT': 'วิญญาณ',
  '+1% HP / 3s': '+1% HP / 3 วิ.',
  '-30% cooldowns': 'คูลดาวน์ -30%',
  '+25% ranged/magic dmg': 'ดาเมจระยะไกล/เวท +25%',
  'summons a spirit ally': 'เรียกวิญญาณมาช่วยสู้',
  // flag type line above the flag ("NAME - desc") and the capture pop ("NAME: desc")
  'MEND - +1% HP / 3s': 'ฟื้นฟู - +1% HP / 3 วิ.',
  'HASTE - -30% cooldowns': 'เร่งเร็ว - คูลดาวน์ -30%',
  'FURY - +25% ranged/magic dmg': 'ดุดัน - ดาเมจระยะไกล/เวท +25%',
  'SPIRIT - summons a spirit ally': 'วิญญาณ - เรียกวิญญาณมาช่วยสู้',
  'MEND: +1% HP / 3s': 'ฟื้นฟู: +1% HP / 3 วิ.',
  'HASTE: -30% cooldowns': 'เร่งเร็ว: คูลดาวน์ -30%',
  'FURY: +25% ranged/magic dmg': 'ดุดัน: ดาเมจระยะไกล/เวท +25%',
  'SPIRIT: summons a spirit ally': 'วิญญาณ: เรียกวิญญาณมาช่วยสู้',

  // ---------------------------------------------------------------- heroes: overhead labels, HUD panels (player.js / hud_panels.js / spirit.js)
  'LIFT': 'พยุง',
  'LIFTED!': 'ลุกแล้ว!',
  'DOWN!': 'ล้ม!',
  'ULTIMATE!': 'ท่าไม้ตาย!',
  'SPIRIT ALLY!': 'วิญญาณมาช่วยแล้ว!',
  'FADED': 'สลายไป',
  'Spirit': 'วิญญาณ',
  'NO COURAGE!': 'หมดความกล้า!',
  'Phew!': 'เฮ้อ รอดแล้ว!',

  // ---------------------------------------------------------------- combat pops / multi-kill stickers (combat.js, world.js, abilities*.js)
  'BLOCK': 'กันได้',
  'AEGIS': 'โล่แสง', 'REFLECT': 'สะท้อน!',   // Bram's Aegis of Dawn (abilities_bram.js)
  'SUPER!': 'สุดยอด!',
  'AMAZING!': 'เยี่ยมไปเลย!',
  'LEGENDARY!': 'ระดับตำนาน!',
  'STUNNED!': 'มึน!',
  'RAGE': 'คลั่ง',
  'EARTHSPLITTER!': 'ทุบแผ่นดินแยก!',

  // ---------------------------------------------------------------- boss / monster mechanic callouts (bosses*.js, enemy*.js)
  'ENRAGED!': 'คลั่งแล้ว!',
  'RALLY!': 'รวมพล!',
  'RISE!': 'ลุกขึ้นมา!',
  'GRUBNAK SMASH!': 'GRUBNAK ทุบ!',
  'EXTINGUISH!': 'ดับแสง!',
  'THE ECLIPSE DEEPENS': 'สุริยุปราคามืดลึกขึ้น',
  'HOWL!': 'หอนเรียกฝูง!',
  'BROOD!': 'ฝูงลูกสมุน!',
  'TAKE OFF!': 'ทะยานขึ้นฟ้า!',
  'BLIZZARD!': 'พายุหิมะ!',
  'SANDSTORM!': 'พายุทราย!',
  'SKY FIRE!': 'ไฟถล่มจากฟ้า!',
  'YANK!': 'กระชาก!',
  'CROAK!': 'อ๊บบบ!',
  'TAKE TO THE SKY!': 'บินขึ้นฟ้า!',
  'SHARD STORM!': 'พายุเศษผลึก!',
  'SWAMP GAS!': 'ก๊าซหนองน้ำ!',
  'THE STORM BREAKS!': 'พายุโหมกระหน่ำ!',
  'DARK PULSE': 'คลื่นความมืด',
  'GRABBED!': 'โดนจับ!',
  'ARMOR': 'เกราะ',
  'REGEN STOPPED': 'หยุดฟื้นตัวแล้ว',
  'REGENERATING': 'กำลังฟื้นตัว',
  'SHATTERED!': 'แตกกระจาย!',
  'STONE SKIN': 'ผิวหิน',

  // ---------------------------------------------------------------- blessing / curse cards (run_ui.js)
  'Player Action': 'การกระทำ',
  'Reaction': 'ปฏิกิริยา',
  'Faith': 'ศรัทธา',
  'Reroll chance': 'สิทธิ์สุ่มใหม่',
  'None left': 'หมดแล้ว',

  // ---------------------------------------------------------------- run rewards (profile.js)
  'Blood Moon bonus': 'โบนัสจันทร์สีเลือด',
  'Night bonus': 'โบนัสกลางคืน',
  'Victory!': 'ชนะ!',
  'Retreat  (keep 70%)': 'ถอยทัพ  (เก็บไว้ 70%)',
  'Participation': 'รางวัลร่วมผจญภัย',
  // adventurer titles + ranks
  'Legend': 'ตำนาน',
  'Hero': 'ฮีโร่',
  'Champion': 'แชมเปี้ยน',
  'Veteran': 'ผู้ช่ำชอง',
  'Adventurer': 'นักผจญภัย',
  'Wanderer': 'นักพเนจร',
  'Novice': 'มือใหม่',
  'Bronze': 'ทองแดง',
  'Silver': 'เงิน',
  'Gold': 'ทอง',
  'Platinum': 'แพลทินัม',
  'Diamond': 'เพชร',

  // ---------------------------------------------------------------- inventory messages (inventory.js)
  'Nothing there.': 'ตรงนี้ไม่มีอะไรเลย',
  'This cannot be used.': 'ของชิ้นนี้ใช้ไม่ได้',
  'Stamina is already overflowing (99)!': 'สตามินาล้นเต็มที่แล้ว (99)!',
  'This hero is already level 30!': 'ฮีโร่ตัวนี้เลเวล 30 แล้ว!',
  'No AP spent on this hero yet.': 'ฮีโร่ตัวนี้ยังไม่ได้ใช้ AP เลย',
  'This hero has no pet equipped.': 'ฮีโร่ตัวนี้ยังไม่มีสัตว์เลี้ยงติดตัว',
  // ---- Inventory OPEN ALL (inventory.js / game/inventory.openAll)
  'No boxes to open.': 'ไม่มีกล่องให้เปิดเลย',
  'Nothing to open.': 'ไม่มีอะไรให้เปิด',
  'Bag full! Make room before opening more boxes.': 'กระเป๋าเต็ม! เคลียร์ที่ก่อนแล้วค่อยเปิดกล่องต่อนะ',
  'Every box left needs a key.': 'กล่องที่เหลือต้องใช้กุญแจทั้งหมด',
  // ---- box keys (Balance Editor Boxes tab: any box may need any key, new keys can be added)
  'No box needs this key right now.': 'ตอนนี้ยังไม่มีกล่องไหนใช้กุญแจนี้',
  'Opens no box right now': 'ยังไม่เปิดกล่องไหน',
  'A special key for locked boxes. Use the box (or this key) in the Inventory.': 'กุญแจพิเศษสำหรับกล่องที่ล็อกอยู่ ใช้กล่อง (หรือกุญแจนี้) ในกระเป๋าเพื่อเปิด',
  // ---- NEW item tags (inventory.js / game/newitems.js)
  'Every new item marked as seen.': 'ดูของใหม่ครบทุกชิ้นแล้ว',
  'Mark all seen': 'ดูแล้วทั้งหมด',
  'NEW': 'ใหม่',
};

// Runtime-built strings (anchored; tried after exact / case-insensitive lookups).
/** A place name inside a Thai sentence: its translation if someone has one, else the English minus a leading "the ". */
const place = (s, tr) => { const t = tr(s); return t !== s ? t : s.replace(/^the /i, ''); };
/** Thai text around a name that may stay in Latin script: pad Latin edges with a space. */
const pad = (s) => (/^[A-Za-z0-9]/.test(s) ? ' ' : '') + s + (/[A-Za-z0-9.!?]$/.test(s) ? ' ' : '');
export const rules = [
  [/^Mark all seen \((\d+)( new)?\)$/, (m) => `ดูแล้วทั้งหมด (${m[1]}${m[2] ? ' ชิ้นใหม่' : ''})`],   // NEW item tags
  // ---- announcements / quest tracker (objectives.js, hud.js, hud_widgets.js)
  [/^WAVE (\d+)$/, 'ระลอก $1'],
  [/^FLAG (\d+)\/(\d+)$/, 'ธง $1/$2'],
  [/^Defeat waves of monsters \[(\d+)\/(\d+)\]$/, 'ปราบมอนสเตอร์ให้ครบทุกระลอก [$1/$2]'],
  [/^Capture the flags \[(\d+)\/(\d+)\]$/, 'ยึดธงให้หมด [$1/$2]'],
  [/^Survive (\d+:\d+)$/, 'เอาชีวิตรอด $1'],
  [/^Defeat (.+)$/, (m, tr) => 'ปราบ ' + tr(m[1])],
  [/^WILD RIFT  ·  (.+)$/, (m, tr) => 'รอยแยกลี้ลับ  ·  ' + tr(m[1])],

  // ---- HUD panels / overhead tags (hud_panels.js, spirit.js, enemy_ai.js)
  [/^REVIVE (\d+)%$/, 'ชุบชีวิต $1%'],
  [/^(SPIRIT|SUMMON) Lv(\d+)$/, (m, tr) => tr(m[1]) + ' Lv' + m[2]],
  [/^-(\d+) HOLD$/, '-$1 พลังธง'],
  [/^-(\d+) LIGHT$/, '-$1 แสง'],

  // ---- map (run.js): act title, Wild Rift titles, node descriptions with a place / boss name
  //      (th_ui.js has the same map-panel rules and is tried first; these keep its wording as a fallback)
  [/^(ACT I{1,3}) · (.+)$/, (m, tr) => tr(m[1]) + ' · ' + tr(m[2])],
  [/^A Rift to (.+)!$/, (m, tr) => 'รอยแยกสู่ ' + tr(m[1]) + '!'],
  [/^Pulled into (.+)$/, (m, tr) => 'ถูกดูดเข้าสู่ ' + tr(m[1])],
  [/^Wild Rift: (.+)$/, (m, tr) => 'รอยแยกลี้ลับ: ' + tr(m[1])],
  [/^Monsters are swarming \*\*(.+?)\*\*\. Capture a \*\*flag\*\* for light and \*\*defeat 3 waves\*\* of monsters\.$/,
    (m, tr) => `มอนสเตอร์บุกเต็ม **${place(m[1], tr)}** แล้ว! **ยึดธง**เพื่อแสงสว่าง แล้ว**กำจัดให้ครบ 3 ระลอก**`],
  [/^A monster raid is coming to \*\*(.+?)\*\*! \*\*Hold out until the timer ends\*\*, and keep your flag flying\.$/,
    (m, tr) => `ฝูงมอนสเตอร์กำลังบุก **${place(m[1], tr)}**! **ต้านไว้จนหมดเวลา** และอย่าให้ธงล้ม`],
  [/^The old war \*\*flags\*\* of (.+?) have fallen\. \*\*Capture all 3 flags\*\* while the monsters close in\.$/,
    (m, tr) => `**ธงศึก**เก่าแห่ง ${place(m[1], tr)} ล้มลงหมดแล้ว **ยึดธงให้ครบ 3 ผืน** ขณะที่มอนสเตอร์รุมเข้ามา`],
  [/^A \*\*mighty monster\*\* prowls (.+?)\. Bring it down to earn a \*\*rare blessing\*\*\.$/,
    (m, tr) => `**มอนสเตอร์ทรงพลัง**ด้อมๆ มองๆ อยู่แถว ${place(m[1], tr)} ล้มมันให้ได้เพื่อรับ**พรหายาก**`],
  [/^Something glitters in (.+?)\. \*\*Open the chest\*\* and choose a \*\*free rare blessing\*\*\.$/,
    (m, tr) => `มีอะไรระยิบระยับอยู่ใน ${place(m[1], tr)} **เปิดหีบ**แล้วเลือก**พรหายากฟรี**`],
  [/^\*\*(.+?)\*\* waits at the end of the road\. Defeat it to push back the eclipse!$/,
    (m, tr) => `**${tr(m[1])}** รออยู่สุดทาง ปราบมันเพื่อผลักสุริยุปราคาให้ถอยไป!`],
  [/^A \*\*wild rift\*\* tore open to \*\*(.+?)\*\*! Clear out its monsters and earn \*\*\+(\d+) Silver Tokens\*\*\.$/,
    (m, tr) => `**รอยแยกลี้ลับ**ฉีกเปิดไปยัง **${place(m[1], tr)}**! กวาดล้างมอนสเตอร์แล้วรับ **Silver Token +${m[2]}**`],
  [/^A \*\*wild rift\*\* tore open to \*\*(.+?)\*\*! \*\*Survive\*\* the raid pouring through it for \*\*\+(\d+) Silver Tokens\*\*\.$/,
    (m, tr) => `**รอยแยกลี้ลับ**ฉีกเปิดไปยัง **${place(m[1], tr)}**! **เอาชีวิตรอด**จากฝูงที่ทะลักออกมาเพื่อรับ **Silver Token +${m[2]}**`],

  // ---- blessing screen reroll hint (run_ui.js)
  [/^(\d+) Left$/, 'เหลือ $1'],

  // ---- run rewards (profile.js)
  [/^Rooms cleared  x(\d+)$/, 'ผ่านห้อง  x$1'],
  [/^Battles won  x(\d+)$/, 'ชนะศึก  x$1'],   // MARCH adventure
  [/^Monsters defeated  x(\d+)$/, 'กำจัดมอนสเตอร์  x$1'],
  [/^Speed bonus  \((.+)\)$/, 'โบนัสความเร็ว  ($1)'],

  // ---- inventory messages (inventory.js)
  [/^x(\d+) \((\d+) free\)$/, 'x$1 (ว่าง $2)'],
  [/^Stamina \+(\d+)  \((\d+)\)$/, 'สตามินา +$1  ($2)'],
  [/^\+(\d+) EXP  ·  LEVEL UP! Lv (\d+)  \(\+(\d+) AP\)$/, '+$1 EXP  ·  เลเวลอัป! Lv $2  (+$3 AP)'],
  [/^LEVEL UP! Lv (\d+)  \(\+(\d+) AP\)$/, 'เลเวลอัป! Lv $1  (+$2 AP)'],
  [/^(\d+) AP refunded$/, 'คืน AP แล้ว $1 แต้ม'],
  [/^(.+) loves it! \+(\d+) EXP(  ·  Lv \d+)?$/, '$1 ชอบมาก! +$2 EXP$3'],
  [/^(.+) opened!$/, (m, tr) => 'เปิด' + pad(tr(m[1])) + 'แล้ว!'],

  // ---- Inventory OPEN ALL
  [/^Locked! (\d+) needs? a (.+)\.$/, (m, tr) => `ล็อกอยู่! ยังมี ${m[1]} กล่องที่ต้องใช้` + pad(tr(m[2])).trimEnd()],
  [/^No (.+) to open\.$/, (m, tr) => 'ไม่มี' + pad(tr(m[1])) + 'ให้เปิด'],
  // ---- box keys (game/inventory.js useItem, scenes/inventory.js buttons + tooltip line)
  [/^Locked! It needs a (.+)\.$/, (m, tr) => 'ล็อกอยู่! ต้องใช้' + pad(tr(m[1])).trimEnd()],
  [/^Needs a (.+)  ·  you have (\d+)$/, (m, tr) => 'ต้องใช้' + pad(tr(m[1])) + ' ·  มีอยู่ ' + m[2]],
  [/^Needs a (.{1,40})$/, (m, tr) => 'ต้องใช้' + pad(tr(m[1])).trimEnd()],
  [/^Open \(uses (.+)\)$/, (m, tr) => 'เปิด (ใช้' + pad(tr(m[1])).trimEnd() + ')'],
  [/^Open a (.{1,40})$/, (m, tr) => { const t = tr(m[1]); return t === m[1] && !/[฀-๿]/.test(t) && /\s\w+\s\w+\s/.test(m[1]) ? null : 'เปิด' + pad(t).trimEnd(); }],
  [/^(.+) in your bag: (\d+)$/, (m, tr) => pad(tr(m[1])).trim() + ' ในกระเป๋า: ' + m[2]],
  [/^Open All \(no (.+)\)$/, (m, tr) => 'เปิดทั้งหมด (ไม่มี' + pad(tr(m[1])).trimEnd() + ')'],
  [/^No (.+) to open\. Find one first!$/, (m, tr) => 'ไม่มี' + pad(tr(m[1])) + 'ให้เปิด ไปหามาก่อนนะ!'],

  // ---- ultimate callouts "WHIRLWIND!" (player.js: hero ultName upper-cased + "!"): reuse the skill-name
  //      translation when another dictionary has one; null lets later rules try
  [/^([A-Z][A-Z0-9 '\-]*[A-Z0-9])!$/, (m, tr) => { const t = tr(m[1]); return t === m[1] ? null : t + '!'; }],
];
