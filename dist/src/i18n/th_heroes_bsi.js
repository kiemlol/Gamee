// Thai for LADY BIAN เปียนซี (heroes.js HEROES.bianshi, C094, 2026-10-31): hero card, voice, camp chatter.
// Kit = OWN (abilities_bianshi.js, 2026-10-31): Water Silk Note basic, trait Flowing Grace, Silk Tide (pull to her + STUN 3 s),
// Leaping Water Orb (bounces up to 6 hits, SLOW 25%); skill looks + ult designs names. (Was the TEMPORARY mageice kitId.)
// Keys = the exact English strings. ข้า / ท่าน (gentle, calm former dancer, Empress Dowager of Wei).
const DICT = {
  'Lady Bian': 'เปียนซี',
  'Dancing Fan of Wei': 'พัดร่ายรำแห่งวุย',
  "Cao Cao's graceful wife, once a singer-dancer and later the Empress Dowager of Wei. Kind, thrifty and calm, she dances through battle with a blue silk fan.":
    'ภรรยาผู้สง่างามของโจโฉ อดีตนางรำและนักร้อง ภายหลังได้เป็นพระพันปีแห่งวุย นางใจดี มัธยัสถ์และสุขุม ร่ายรำผ่านสนามรบด้วยพัดผ้าไหมสีฟ้า',
  'Ranged Magic / Pull / Slow': 'เวทระยะไกล / ดึง / ทำให้ช้า',
  // ---------------------------------------------------------------- kit
  'Water Silk Note': 'โน้ตแพรวารี',
  'A small glowing water orb from her fan (760 px): 12 magic dmg.': 'ลูกน้ำเรืองแสงเล็กๆ จากพัด (760 px) ดาเมจเวท 12',
  'Flowing Grace': 'ลีลาสายน้ำ',
  'Her Water Silk Notes deal 20% more damage to slowed or stunned foes.': 'โน้ตแพรวารีสร้างดาเมจเพิ่ม 20% ต่อศัตรูที่ติดช้าหรือมึนงง',
  'Silk Tide': 'สายแพรกระแสธาร',
  'Glowing ribbons of water and silk flow from her fan to every foe within 300 px of her: 30 magic dmg, and every ground foe is DRAGGED close to her and STUNNED for 3 s - it cannot move or act (bosses are pulled less and stunned shorter; flying foes are not pulled).':
    'สายแพรไหมและสายน้ำเรืองแสงพลิ้วออกจากพัดไปพันศัตรูทุกตัวในระยะ 300 px รอบตัวนาง ดาเมจเวท 30 และศัตรูบนพื้นทุกตัวถูกดึงเข้ามาใกล้ตัวนาง มึนงง 3 วิ ขยับหรือทำอะไรไม่ได้ (บอสถูกดึงน้อยลงและมึนสั้นลง ศัตรูที่บินไม่ถูกดึง)',
  'SILK TIDE': 'สายแพรกระแสธาร!',
  'Leaping Water Orb': 'ลูกแก้ววารีกระโดด',
  'Releases a glowing water orb at the foe nearest the aim (680 px). It BOUNCES from foe to foe (to the nearest foe within 260 px, never the same foe twice in a row), up to 6 hits: 45 magic dmg and SLOW 25% for 3 s per hit. A lone foe is hit only once.':
    'ปล่อยลูกบอลน้ำเรืองแสงใส่ศัตรูที่ใกล้จุดเล็งที่สุด (680 px) ลูกบอลจะเด้งไปมาระหว่างศัตรู (ไปหาตัวที่ใกล้ที่สุดในระยะ 260 px ไม่โดนตัวเดิมติดกันสองครั้ง) สูงสุด 6 ครั้ง ครั้งละดาเมจเวท 45 และทำให้ช้าลง 25% นาน 3 วิ ถ้ามีศัตรูตัวเดียวจะโดนแค่ครั้งเดียว',
  'LEAPING WATER ORB': 'ลูกแก้ววารีกระโดด!',
  'SLOW': 'ช้าลง',
  'Azure Ribbon': 'แพรฟ้าคราม',
  'Silver Moon': 'จันทร์เงิน',
  'Twilight Indigo': 'ครามสนธยา',
  'Moon Pearl': 'ไข่มุกจันทรา',
  'Koi Spirit': 'วิญญาณปลาคาร์ป',
  'Lotus Droplet': 'หยดน้ำบัว',
  'Come closer, dance with me.': 'เข้ามาใกล้ๆ มาร่ายรำกับข้าเถิด',
  'Dance, little wave - from one to the next!': 'ระลอกน้ำน้อยเอ๋ย จงร่ายรำจากตัวหนึ่งไปอีกตัว!',
  // ---------------------------------------------------------------- voice + callouts
  'A small stumble. A dancer always finds her feet.': 'แค่เซนิดหน่อย นางรำย่อมทรงตัวได้เสมอ',
  'So dark... then I shall dance by memory.': 'มืดนัก... งั้นข้าจะร่ายรำตามความจำ',
  'Breathe slowly, everyone. Calm hearts win.': 'หายใจช้า ๆ ทุกคน ใจที่สงบย่อมชนะ',
  'Rise, banner, light as a silk ribbon.': 'ธงเอ๋ย จงตั้งขึ้นเบาดั่งริบบิ้นไหม',
  'The flag is ours. Gently done.': 'ธงเป็นของเราแล้ว ทำได้อย่างนุ่มนวล',
  'They took our flag? How very rude.': 'พวกมันยึดธงของเราหรือ? ช่างเสียมารยาทนัก',
  'Up you get, dear. Wei still needs you.': 'ลุกขึ้นเถิด วุยยังต้องการท่าน',
  'The music... stops...': 'เสียงดนตรี... หยุดลงแล้ว...',
  'The dance is over.': 'การร่ายรำจบลงแล้ว',
  'I am Lady Bian. Shall we dance?': 'ข้าคือเปียนซี มาร่ายรำด้วยกันไหม?',
  // ---------------------------------------------------------------- camp chatter
  'I was a dancer before I was a lady. My feet still remember.': 'ข้าเป็นนางรำก่อนจะเป็นฮูหยิน เท้าของข้ายังจำได้ดี',
  'Cao Cao loves great feasts. I prefer a simple bowl of rice.': 'โจโฉชอบงานเลี้ยงใหญ่โต ข้าชอบข้าวสักชามง่าย ๆ มากกว่า',
  'A kind word wins more hearts than a sharp sword.': 'คำพูดที่อ่อนโยนชนะใจคนได้มากกว่าดาบคม',
};
export default DICT;
