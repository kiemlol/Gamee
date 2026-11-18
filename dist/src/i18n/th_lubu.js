// Thai for LU BU (heroes.js HEROES.lubu, abilities_lubu.js): voice, ability callouts, hero card text, camp chatter
// (scenes/hub_npc.js LINES.lubu), banter pools + duos (game/banter.js). Lu Bu = ลิโป้ (proud warlord: ข้า / เจ้า).
// His horse Red Hare = เซ็กเธาว์. Hero names in UI stay in Latin script.
const DICT = {
  // ---------------------------------------------------------------- hero card (heroes.js HEROES.lubu)
  'Peerless Warlord': 'ขุนศึกไร้เทียมทาน',
  'Melee / Warlord Rider': 'ระยะประชิด / ขุนศึกทัพม้า',
  'The mightiest warrior under heaven: a battle-scarred young warlord in a crimson-and-gold crown with long pheasant-tail feathers and his crescent-bladed halberd. When he steps onto the field the sky turns dark, and when he calls his legendary red steed, nothing can stand in his way.': 'ยอดนักรบผู้แข็งแกร่งที่สุดใต้หล้า ขุนศึกหนุ่มผู้มีรอยแผลจากสนามรบ สวมมงกุฎแดง-ทองประดับขนหางไก่ฟ้ายาว และถือง้าวจันทร์เสี้ยวคู่กาย เมื่อเขาก้าวสู่สนามรบ ฟ้าก็มืดลง และเมื่อเขาเรียกม้าแดงในตำนาน ก็ไม่มีสิ่งใดขวางเขาได้',
  'Peerless Dread': 'ความหวาดกลัวไร้เทียมทาน',
  'When he enters a fight the field turns DARK for 8 s: every foe is terrified for 1.5 s (bosses only stagger) and suffers Darkness (6 damage per second for 5 s). Foes arriving in the dark get it too.': 'เมื่อเข้าสู่การต่อสู้ สนามรบจะ "มืดมิด" 8 วิ.: ศัตรูทุกตัวหวาดกลัว 1.5 วิ. (บอสแค่เซ) และติด "ความมืด" (ดาเมจ 6 ต่อวินาที นาน 5 วิ.) ศัตรูที่โผล่มาระหว่างที่มืดก็โดนด้วย',
  'Sky Halberd': 'ง้าวกวาดฟ้า',
  'A crescent halberd sweep in front (140°, 215 px): 20 dmg and knockback. On the Red Hare it becomes a wide fiery sweep (240°, 265 px).': 'กวาดง้าวจันทร์เสี้ยวไปข้างหน้า (140°, 215 px): ดาเมจ 20 และกระแทกถอย ระหว่างขี่เซ็กเธาว์จะกลายเป็นการกวาดเพลิงวงกว้าง (240°, 265 px)',
  'Sky-Splitting Halberd': 'ง้าวผ่าฟ้า',
  'Hurls his halberd at the aim point (up to 560 px). It plunges into the ground and a SHOCKWAVE bursts out (r 190): 34 dmg and every foe is DIZZY (stunned) for 1.4 s (bosses 0.5 s). Then the halberd flies back to his hand.': 'ขว้างง้าวไปยังจุดที่เล็ง (ไกลสุด 560 px) ง้าวปักลงพื้นแล้วเกิด "คลื่นกระแทก" (รัศมี 190): ดาเมจ 34 และศัตรูทุกตัว "มึนงง" (สตัน) 1.4 วิ. (บอส 0.5 วิ.) จากนั้นง้าวจะบินกลับมาที่มือเขา',
  'Red Hare': 'เซ็กเธาว์',
  'Summons and rides his legendary red steed Red Hare for 7 s: horse and rider blaze with a fiery red aura, +60% move speed, immune to slows, tramples every foe he runs through (14 dmg), all his attacks deal +35% damage, his sweeps grow wide and every hit heals him for 20% of the damage dealt (lifesteal).': 'เรียกและขี่ม้าแดงในตำนาน "เซ็กเธาว์" 7 วิ.: ทั้งม้าและผู้ขี่ลุกโชนด้วยออร่าเพลิงสีแดง ความเร็ว +60% ไม่โดนชะลอ เหยียบศัตรูทุกตัวที่วิ่งผ่าน (ดาเมจ 14) การโจมตีทั้งหมดแรงขึ้น 35% กวาดได้กว้างขึ้น และทุกครั้งที่โจมตีโดนจะฟื้น HP 20% ของดาเมจที่ทำได้ (ดูดเลือด)',
  // ---------------------------------------------------------------- voice
  'A scratch. I have bled worse and won anyway.': 'แค่รอยข่วน ข้าเลือดออกหนักกว่านี้ก็ยังชนะมาแล้ว',
  'Dark? I AM the dark they fear.': 'มืดหรือ? ข้านี่แหละคือความมืดที่พวกมันกลัว',
  'Hmph. Fear is for those who have not met me yet.': 'หึ ความกลัวมีไว้สำหรับคนที่ยังไม่เคยเจอข้า',
  'Rise, banner. Fly where the mightiest warrior stands.': 'ขึ้นไปเถิดธง จงโบกสะบัดตรงที่ยอดนักรบยืนอยู่',
  'The flag is mine. As everything on this field will be.': 'ธงเป็นของข้า เช่นเดียวกับทุกสิ่งในสนามรบนี้',
  'They took the flag? Then they chose to fight me.': 'ชิงธงไปหรือ? งั้นพวกมันก็เลือกที่จะสู้กับข้าแล้ว',
  'Get up. Nobody falls while I hold this halberd.': 'ลุกขึ้น ตราบใดที่ข้ายังถือง้าวนี้ ไม่มีใครต้องล้ม',
  'Impossible... nobody under heaven... can...': 'เป็นไปไม่ได้… ใต้หล้านี้… ไม่มีใคร…',
  'Peerless.': 'ไร้เทียมทาน',
  'I am the mightiest warrior under heaven. Point me at an army.': 'ข้าคือยอดนักรบผู้แข็งแกร่งที่สุดใต้หล้า ชี้ทัพศัตรูมาให้ข้าเลย',
  'Heaven itself splits!': 'แม้ฟ้ายังต้องแยก!',
  'RED HARE! To me!': 'เซ็กเธาว์! มาหาข้า!',
  'Rest, old friend.': 'พักเถิด สหายเก่า',
  'Among men, there is me. Among horses, there is Red Hare.': 'ในหมู่คนมีลิโป้ ในหมู่ม้ามีเซ็กเธาว์',
  'This scar? A souvenir from the last man who called me second best.': 'แผลนี่หรือ? ของที่ระลึกจากคนสุดท้ายที่บอกว่าข้าเป็นที่สอง',
  'I brush Red Hare every night. He bites everyone else.': 'ข้าแปรงขนให้เซ็กเธาว์ทุกคืน คนอื่นมันกัดหมด',
  // ---------------------------------------------------------------- callouts (abilities_lubu.js)
  'DIZZY': 'มึนงง',
  'RED HARE!': 'เซ็กเธาว์!',
  'PEERLESS DREAD': 'ความหวาดกลัวไร้เทียมทาน',
  // ---------------------------------------------------------------- Heroes tab skill rows (skills.js labels)
  'Terrify': 'หวาดกลัว',
  'Darkness': 'ความมืด',
  'Darkness time': 'เวลาความมืด',
  'Boss stun': 'สตันบอส',
  'Mounted damage': 'ดาเมจขณะขี่ม้า',
  // ---------------------------------------------------------------- camp chatter (hub_npc.js LINES.lubu)
  'Red Hare bit the stable boy again. He only likes me.': 'เซ็กเธาว์กัดเด็กเลี้ยงม้าอีกแล้ว มันชอบแค่ข้าคนเดียว',
  'I sharpened my halberd. Then I sharpened it again. It is never sharp enough.': 'ข้าลับง้าวแล้ว แล้วก็ลับอีกรอบ มันไม่เคยคมพอเลย',
  'The dark follows me onto every field. Good. My enemies see less, I see enough.': 'ความมืดตามข้าไปทุกสนามรบ ดีแล้ว ศัตรูมองเห็นน้อยลง ส่วนข้ามองเห็นพอ',
  // ---------------------------------------------------------------- banter (banter.js)
  'Is this all they sent? I expected an army.': 'ส่งมาแค่นี้เองหรือ? ข้านึกว่าจะเป็นทั้งกองทัพ',
  'Red Hare is restless. So am I.': 'เซ็กเธาว์อยู่ไม่สุข ข้าก็เหมือนกัน',
  'Come! Face the mightiest warrior under heaven!': 'มาเลย! เผชิญหน้ากับยอดนักรบผู้แข็งแกร่งที่สุดใต้หล้า!',
  'Run. It will not help, but run.': 'หนีไปสิ ไม่ช่วยอะไรหรอก แต่ก็หนีไป',
  'Peerless!': 'ไร้เทียมทาน!',
  'Next!': 'ตัวต่อไป!',
  'Not bad. Almost worthy of fighting beside me.': 'ไม่เลว เกือบคู่ควรจะสู้เคียงข้างข้าแล้ว',
  'Ha! You have some fire after all!': 'ฮ่า! เจ้าก็มีไฟอยู่บ้างนี่!',
  'Stay behind me! Nobody touches my comrades!': 'อยู่ข้างหลังข้า! ไม่มีใครแตะสหายของข้าได้!',
  'Hold on! The warlord is coming!': 'ทนไว้! ขุนศึกกำลังไป!',
  '...Thank you. Do not tell anyone.': '…ขอบใจ อย่าไปบอกใครล่ะ',
  'I owe you one. I always pay my debts.': 'ข้าติดหนี้เจ้าครั้งนึง ข้าใช้หนี้เสมอ',
  'Finally, a worthy opponent!': 'ในที่สุด คู่ต่อสู้ที่คู่ควร!',
  'Big? Good. More to defeat.': 'ตัวใหญ่หรือ? ดี จะได้มีให้ล้มเยอะ ๆ',
  'The dark? I brought it with me.': 'ความมืดหรือ? ข้าพามันมาเอง',
  'Fear is my weapon, not my enemy.': 'ความกลัวคืออาวุธของข้า ไม่ใช่ศัตรู',
  'The flag stands where I stand.': 'ข้ายืนตรงไหน ธงก็ตั้งตรงนั้น',
  'Let them come for it. I am waiting.': 'ให้พวกมันมาชิงสิ ข้ารออยู่',
  'Too easy. Next room.': 'ง่ายเกินไป ห้องต่อไป',
  'The field is mine.': 'สนามรบนี้เป็นของข้า',
  'A horseman of Xiliang? Your horse is slower than mine.': 'ทหารม้าแห่งซีเหลียงหรือ? ม้าเจ้าช้ากว่าม้าข้า',
  'Red Hare is fast. My spear is faster.': 'เซ็กเธาว์เร็วก็จริง แต่ทวนข้าเร็วกว่า',
  'Then we race. Loser brushes both horses.': 'งั้นมาแข่งกัน ใครแพ้แปรงขนม้าให้ทั้งสองตัว',
  'Three-surnamed slave! Fight me!': 'ไอ้ทาสสามแซ่! มาสู้กับข้า!',
  'You again? Bring your brothers. All three of you.': 'เจ้าอีกแล้วหรือ? พาพี่น้องเจ้ามาด้วยสิ มาทั้งสามคนเลย',
  'Ha! Exactly what we did last time!': 'ฮ่า! ครั้งก่อนเราก็ทำแบบนั้นแหละ!',
};
// camp greetings with the player's name (hub_npc.js LINES.lubu)
const NAMED = {
  '{name}. Good. The mightiest warrior is ready when you are.': '{name} ดี ยอดนักรบพร้อมเมื่อเจ้าพร้อม',
  'You came back, {name}. Point me at something worth fighting.': 'เจ้ากลับมาแล้ว {name} ชี้อะไรที่คู่ควรให้ข้าสู้ที',
  '{name}! Red Hare missed you. ...I did not. Maybe a little.': '{name}! เซ็กเธาว์คิดถึงเจ้า …ข้าไม่ได้คิดถึง ก็อาจจะนิดหน่อย',
  'Peerless, {name}. As always.': 'ไร้เทียมทาน {name} เหมือนทุกครั้ง',
  'A loss? Then the next battle will be twice as fierce, {name}.': 'แพ้หรือ? งั้นศึกหน้าจะดุเดือดเป็นสองเท่า {name}',
};
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(NAMED).map((en) => [
  new RegExp('^' + esc(en).replace('\\{name\\}', '(.{1,40}?)') + '$'),
  (m) => NAMED[en].replace('{name}', () => who(m[1])),
]);
export default Object.assign(DICT, NAMED);
