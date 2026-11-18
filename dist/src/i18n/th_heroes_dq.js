// Thai for DA QIAO ไต้เกี้ยว (heroes.js HEROES.daqiao, C046, 2026-10-31): hero card, voice, camp chatter, costumes.
// Kit (abilities_daqiao.js): Ember Petal / Fire Pillar (BURN +3 per hit, 8 s) / Meteor Rain (3 s cast, BURN + STUN 2 s), trait Blossom Flame.
// Keys = the exact English strings. ข้า / ท่าน (graceful, kind court lady).
const DICT = {
  'Da Qiao': 'ไต้เกี้ยว',
  'Elder Flower of Wu': 'บุปผาพี่แห่งกังตั๋ง',
  'The elder of the two Qiao sisters of Wu, the most beautiful women of the south and the wife of Sun Ce. Graceful, kind and calm, she fights with magic through her painted folding fan.':
    'พี่สาวแห่งสองพี่น้องตระกูลเกี้ยวแห่งง่อ หญิงงามที่สุดแห่งแดนใต้และภรรยาของซุนเซ็ก สง่างาม ใจดีและสุขุม นางต่อสู้ด้วยเวทมนตร์ผ่านพัดจีบลายวาด',
  'Ranged Magic / Burn / Area Control': 'เวทระยะไกล / ติดไฟไหม้ / คุมพื้นที่',
  // ---------------------------------------------------------------- kit
  'Blossom Flame': 'เปลวบุปผา',
  'Her Ember Petals, Fire Pillar and meteors deal 10% more damage to BURNING foes.': 'ลูกไฟกลีบบุปผา เสาเพลิง และอุกกาบาตของนางทำดาเมจแรงขึ้น 10% ใส่ศัตรูที่ติดไฟไหม้',
  'Ember Petal': 'ลูกไฟกลีบบุปผา',
  'A small glowing fire orb from her fan (760 px): 12 magic dmg.': 'ลูกไฟเรืองแสงเล็กๆ จากพัด (760 px): ดาเมจเวท 12',
  'Fire Pillar': 'เสาเพลิงหมุนวน',
  'A swirling, spinning pillar of fire bursts up from the ground on the foe nearest the aim (720 px) and burns there for 8 s. Every 1 s every foe inside (r 90) takes 10 magic dmg and BURN +3 levels.':
    'เสาไฟหมุนวนพุ่งขึ้นจากพื้นใต้ศัตรูที่ใกล้จุดเล็งที่สุด (720 px) และลุกไหม้อยู่ตรงนั้น 8 วิ ทุก 1 วิ ศัตรูทุกตัวที่อยู่ในเสาไฟ (รัศมี 90) โดนดาเมจเวท 10 และติดไฟไหม้ +3 เลเวล',
  'FIRE PILLAR': 'เสาเพลิงหมุนวน',
  'Meteor Rain': 'ฝนอุกกาบาตเพลิง',
  'Casts for 3 s (she cannot move and cannot be interrupted) while a glowing target circle (r 250, up to 720 px away) marks the ground, then 12 blazing meteors fall into it. EVERY meteor hits on its own: 26 magic dmg + BURN +2 levels to every foe within 85 px (a foe under 3 meteors is hit 3 times), and each hit has a 30% chance to STUN for 2 s (bosses less; stuns refresh, never stack).':
    'ร่ายเวท 3 วิ (เดินไม่ได้และถูกขัดไม่ได้) วงเป้าหมายเรืองแสง (รัศมี 250 ไกลสุด 720 px) ปรากฏบนพื้น แล้วอุกกาบาตเพลิง 12 ลูกตกลงมาในวง อุกกาบาตทุกลูกทำดาเมจแยกกัน: ดาเมจเวท 26 + ติดไฟไหม้ +2 เลเวล ใส่ศัตรูทุกตัวในระยะ 85 px (โดน 3 ลูกก็โดน 3 ครั้ง) และแต่ละครั้งมีโอกาส 30% ทำให้มึนงง 2 วิ (บอสสั้นลง มึนงงซ้ำจะรีเฟรชเวลา ไม่บวกเพิ่ม)',
  'STUN!': 'มึนงง!',
  'METEOR RAIN!': 'ฝนอุกกาบาตเพลิง!',
  'CASTING...': 'กำลังร่าย...',
  'BURN + STUN': 'ไฟไหม้ + มึนงง',
  'Phoenix Flame': 'เพลิงหงส์ทอง',
  'Sakura Flame': 'เพลิงซากุระ',
  'Azure Flame': 'เพลิงคราม',
  'Comet Rain': 'ฝนดาวหางเพลิง',
  'Phoenix Plume': 'อุกกาบาตหงส์เพลิง',
  'Molten Boulder': 'อุกกาบาตหินลาวา',
  'Rise, flames!': 'เปลวเพลิงเอ๋ย จงลุกโชน!',
  'Stars of fire - fall!': 'ดาวเพลิงเอ๋ย จงร่วงหล่น!',
  // ---------------------------------------------------------------- costumes (data/skins.js SKINS.daqiao)
  'Blossom of Wu': 'บุปผาแห่งง่อ',
  'Peony Fan': 'พัดโบตั๋น',
  'Feather Fan': 'พัดขนนก',
  'White-and-pink robe with pink blossom patterns and crimson-gold trim, a white fur stole and a dark green sash, a high ponytail with a gold crown, a pink folding fan with black ribs (design c046_daqiao #1).':
    'ชุดคลุมขาวชมพูลายดอกไม้ชมพู ขลิบแดงทอง ผ้าคลุมไหล่ขนสัตว์สีขาวกับผ้าคาดเอวเขียวเข้ม ผมหางม้าสูงกับมงกุฎทอง พัดจีบสีชมพูก้านดำ',
  'Pale pink robe with white plum blossoms and crimson cape-sleeves, long straight hair with a small gold crown, a white folding fan painted with pink peonies (design c046_daqiao #2).':
    'ชุดคลุมชมพูอ่อนลายดอกเหมยขาวกับแขนเสื้อคลุมสีแดงเข้ม ผมยาวตรงกับมงกุฎทองเล็ก พัดจีบสีขาววาดลายดอกโบตั๋นสีชมพู',
  'Pink-and-white robe with cherry-blossom patterns and a dark green sash, long wavy hair with a pink blossom and a gold crown, a feather-edged fan with a pink handle (design c046_daqiao #6).':
    'ชุดคลุมชมพูขาวลายดอกซากุระกับผ้าคาดเอวเขียวเข้ม ผมยาวลอนประดับดอกไม้ชมพูกับมงกุฎทอง พัดขอบขนนกด้ามสีชมพู',
  // ---------------------------------------------------------------- voice + callouts
  'A petal fell... but the flower still blooms.': 'กลีบหนึ่งร่วงไป... แต่ดอกไม้ยังคงเบ่งบาน',
  'The river at night is dark. I am not afraid.': 'สายน้ำยามค่ำคืนมืดมิด แต่ข้าไม่กลัว',
  'Breathe... and open the fan.': 'หายใจลึกๆ... แล้วคลี่พัดออก',
  'Rise, banner, like spring over the river of Wu.': 'จงโบกสะบัด ธงเอ๋ย ดั่งวสันต์เหนือสายน้ำแห่งง่อ',
  'The flag is ours. Sun Ce would smile.': 'ธงเป็นของเราแล้ว ท่านซุนเซ็กคงยิ้มได้',
  'They took our flag? We will take it back gently.': 'พวกมันชิงธงเราไปหรือ? เราจะชิงคืนมาอย่างนุ่มนวล',
  'Rise. The flowers are still waiting for you.': 'ลุกขึ้นเถิด ดอกไม้ยังรอท่านอยู่',
  'My little sister... stay safe...': 'น้องสาวข้า... จงปลอดภัย...',
  'Forgive me.': 'โปรดอภัยให้ข้าด้วย',
  'Da Qiao of Wu. I will stand beside you.': 'ข้าคือไต้เกี้ยวแห่งง่อ ข้าจะยืนเคียงข้างท่าน',
  'Hold still, please.': 'โปรดหยุดนิ่งเถิด',
  // ---------------------------------------------------------------- camp chatter
  'My sister Xiao Qiao is the lively one. I am the one who remembers the tea.': 'น้องเสียวเกี้ยวเป็นคนร่าเริง ส่วนข้าเป็นคนที่จำได้ว่าต้องชงชา',
  'Sun Ce charges in first. Someone has to bring the bandages.': 'ท่านซุนเซ็กบุกเข้าไปก่อนเสมอ ต้องมีใครสักคนถือผ้าพันแผลตามไป',
  'A fan cools the summer and calms the storm. Mine does both.': 'พัดช่วยคลายร้อนยามฤดูร้อนและสงบพายุ พัดของข้าทำได้ทั้งสองอย่าง',
};
export default DICT;
