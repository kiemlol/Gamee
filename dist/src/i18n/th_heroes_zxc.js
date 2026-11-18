// Thai for ZHANG XINGCAI เตียวซี (heroes.js HEROES.xingcai, C096, 2026-10-31): hero card, voice, camp chatter.
// Kit (abilities_xingcai.js): Sun Fan Petal / Fan Burst (5 fans explode + STUN 2 s) / Thousand Fan Storm, trait Rising Sun Heart; skill looks
// a/b/c (XC_LOOK) + ult designs a/b/c (XC_ULT).
// Keys = the exact English strings. ข้า / ท่าน (bright, brave daughter of Zhang Fei).
const DICT = {
  'Zhang Xingcai': 'เตียวซี',
  'Rising Sun of Shu': 'ตะวันรุ่งแห่งจ๊ก',
  "Zhang Fei's bright and brave daughter, who became the empress of Shu. She has her father's fearless heart and a much gentler smile, and she fights with magic through her red-sun fan.":
    'ธิดาผู้สดใสและกล้าหาญของเตียวหุย ผู้ได้เป็นฮองเฮาแห่งจ๊ก นางมีหัวใจไม่หวั่นเกรงเหมือนบิดา แต่รอยยิ้มอ่อนโยนกว่ามาก และต่อสู้ด้วยเวทผ่านพัดตะวันแดงของนาง',
  'Ranged Magic / Stun': 'เวทระยะไกล / สตั้น',
  // ---------------------------------------------------------------- kit (abilities_xingcai.js)
  'Rising Sun Heart': 'หัวใจตะวันรุ่ง',
  'Her Sun Fan Petals and Fan Burst deal 15% more damage to STUNNED foes.': 'กลีบพัดตะวันและพัดระเบิดของนางทำดาเมจแรงขึ้น 15% ใส่ศัตรูที่ติดสตั้น',
  'Sun Fan Petal': 'กลีบพัดตะวัน',
  'A small spinning glowing fan from her fan (760 px): 12 magic dmg.': 'พัดเล็กเรืองแสงหมุนติ้วพุ่งจากพัดของนาง (760 px): ดาเมจเวท 12',
  'Fan Burst': 'พัดระเบิด',
  'Throws 5 glowing fans outward in a wide spread (640 px). A fan that hits a foe explodes (r 90): 24 magic dmg to every foe in the blast and STUN 2 s (bosses less; each foe is stunned only once per cast).':
    'ปาพัดเรืองแสง 5 เล่มกระจายออกไป 5 ทิศ (640 px) พัดที่โดนศัตรูจะระเบิด (รัศมี 90): ศัตรูทุกตัวในแรงระเบิดโดนดาเมจเวท 24 และติดสตั้น 2 วิ (บอสสั้นกว่า; ศัตรูแต่ละตัวติดสตั้นได้ครั้งเดียวต่อการใช้สกิล)',
  'FAN BURST': 'พัดระเบิด',
  'Thousand Fan Storm': 'พายุพันพัด',
  'Gathers 36 glowing fans around her, then sends them flying one after another at foes within 420 px: 8 magic dmg per fan (at most 12 fans on one foe).':
    'เรียกพัดเรืองแสง 36 เล่มมาล้อมรอบตัว แล้วส่งให้บินพุ่งเข้าใส่ศัตรูรอบตัวในระยะ 420 px ทีละเล่ม: ดาเมจเวท 8 ต่อพัดหนึ่งเล่ม (ศัตรูหนึ่งตัวโดนได้สูงสุด 12 เล่ม)',
  'THOUSAND FAN STORM': 'พายุพันพัด',
  'Red Sun': 'ตะวันแดง',
  'Silver Moon': 'จันทร์เงิน',
  'Plum Blossom': 'ดอกเหมย',
  'Sun Fan Storm': 'พายุพัดตะวัน',
  'Phoenix Fan Wings': 'ปีกพัดหงส์เพลิง',
  'Peony Fan Blossom': 'บุปผาพัดโบตั๋น',
  // ---------------------------------------------------------------- voice + callouts
  'A scratch! Father would laugh at me for noticing.': 'แค่รอยข่วน! ถ้าท่านพ่อรู้ว่าข้าสนใจคงหัวเราะเยาะ',
  'Dark? I am a daughter of Zhang Fei. I do not scare.': 'มืดหรือ? ข้าคือธิดาเตียวหุย ข้าไม่กลัวหรอก',
  'Chin up, everyone! The sun always rises.': 'เงยหน้าขึ้นเถิดทุกคน! ตะวันย่อมขึ้นเสมอ',
  'Rise, banner, like the morning sun!': 'ธงเอ๋ย จงตั้งตระหง่านดั่งตะวันยามเช้า!',
  'The flag is ours! Father would roar with joy.': 'ธงเป็นของเราแล้ว! ท่านพ่อคงคำรามด้วยความดีใจ',
  'Our flag?! Oh, they will regret that.': 'ธงของเราหรือ?! พวกมันต้องเสียใจแน่',
  'Up you get! Shu needs you.': 'ลุกขึ้นเถิด! จ๊กยังต้องการท่าน',
  'Father... I tried...': 'ท่านพ่อ... ข้าพยายามแล้ว...',
  'The sun sets on you.': 'ตะวันของเจ้าลับฟ้าแล้ว',
  'I am Zhang Xingcai. Nice to meet you!': 'ข้าคือเตียวซี ยินดีที่ได้รู้จัก!',
  'Bloom, my fans!': 'เบ่งบานเถิด พัดของข้า!',
  'A thousand fans for the rising sun!': 'พันพัดเพื่อตะวันรุ่ง!',
  // ---------------------------------------------------------------- camp chatter
  'Father shouts at the enemy. I smile at them. Both work.': 'ท่านพ่อตะโกนใส่ศัตรู ข้ายิ้มให้พวกมัน ได้ผลทั้งคู่',
  'A fan is for cooling tea... and for winning battles.': 'พัดมีไว้พัดชาให้เย็น... และไว้ชนะศึก',
  'Liu Shan is kind. Someone in the palace has to be brave.': 'เล่าเสี้ยนใจดี ในวังต้องมีใครสักคนที่กล้าหาญ',
};
export default DICT;
