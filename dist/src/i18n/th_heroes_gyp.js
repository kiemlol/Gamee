// Thai for GUAN YINPING กวนอิ๋นผิง (heroes.js HEROES.guanyinping, 2026-10-31): hero card, voice, ability callouts, camp chatter.
// Kit (abilities_gyp.js): Tiger's Blood + Rain of Guandao; the basic Glaive Sweep is in th_skills_fill_2.js.
// Keys = the exact English strings. ข้า / ท่าน (proud cheerful girl general).
const DICT = {
  'Guan Yinping': 'กวนอิ๋นผิง',
  'Tiger Daughter': 'ธิดาพยัคฆ์',
  'Melee / Sustain / Area Bleed': 'ระยะประชิด / ดูดเลือด / เลือดไหลวงกว้าง',
  "Tiger's Daughter": 'ธิดาพยัคฆ์',
  'Raised by the War God himself: -10% damage taken.': 'เติบโตมากับเทพเจ้าแห่งสงครามเอง: รับดาเมจน้อยลง 10%',
  // ---------------------------------------------------------------- kit
  "Tiger's Blood": 'โลหิตพยัคฆ์',
  'For 10 s every hit she lands heals her 25% of the damage dealt.': 'บัฟตัวเอง 10 วิ: ทุกครั้งที่โจมตีโดน ดูดเลือดคืน 25% ของดาเมจที่ทำได้',
  "TIGER'S BLOOD!": 'โลหิตพยัคฆ์!',
  'Rain of Guandao': 'ฝนง้าวพิฆาต',
  '18 see-through glowing copies of her guandao, in many colours, rain down fast over the aim (up to 560 px) and stab into the ground: each one hits every foe within 85 px for 12 dmg and adds BLEED +1 level.':
    'ร่างเงาง้าวของนางแบบใสเรืองแสงหลากสี 18 เล่ม ร่วงลงมาปักพื้นรัวๆ ตรงจุดที่เล็ง (ไกลสุด 560 px): แต่ละเล่มโจมตีศัตรูทุกตัวในระยะ 85 px 12 ดาเมจ และติดเลือดไหล +1 ระดับ',
  'RAIN OF GUANDAO!': 'ฝนง้าวพิฆาต!',
  "Guan Yu's proud daughter, who carries a guandao like her father's. When Sun Quan asked for her hand for his son, the answer was: a tiger's daughter will never marry a dog's son.":
    'ธิดาผู้ทระนงของกวนอู ถือง้าวเช่นเดียวกับบิดา เมื่อซุนกวนส่งคนมาสู่ขอนางให้บุตรชาย คำตอบที่ได้คือ ลูกเสือจะแต่งกับลูกหมาได้อย่างไร',
  // ---------------------------------------------------------------- voice + callouts
  "A tiger's daughter does not kneel.": 'ลูกเสือไม่มีวันคุกเข่า',
  'Father would walk on. So will I.': 'ท่านพ่อจะเดินต่อไป ข้าก็เช่นกัน',
  'Father, guide my blade!': 'ท่านพ่อ นำทางง้าวของข้าด้วย!',
  'Heaven, guard the house of Guan.': 'ฟ้าเบื้องบน โปรดคุ้มครองตระกูลกวน',
  'The flag is ours!': 'ธงเป็นของเราแล้ว!',
  'Take it back - for Shu!': 'ชิงคืนมา เพื่อจ๊กก๊ก!',
  'Up! The Guan blade is still here.': 'ลุกขึ้น! ง้าวตระกูลกวนยังอยู่ตรงนี้',
  'Father... forgive me...': 'ท่านพ่อ... อภัยให้ข้าด้วย...',
  'For the house of Guan!': 'เพื่อตระกูลกวน!',
  'Guan Yinping, daughter of Guan Yunchang.': 'ข้าคือกวนอิ๋นผิง ธิดาของกวนหยุนเตี๋ยง',
  "Tiger's blood!": 'โลหิตพยัคฆ์!',
  'Rain of Guandao!': 'ฝนง้าวพิฆาต!',
  // ---------------------------------------------------------------- camp chatter
  'Father let me hold his blade once. It was heavier than the whole sky.': 'ท่านพ่อเคยให้ข้าถือง้าวของท่านครั้งหนึ่ง มันหนักยิ่งกว่าท้องฟ้าทั้งผืน',
  "A tiger's daughter marries no dog's son.": 'ลูกเสือไม่แต่งกับลูกหมา',
  'Brother Ping says I swing too wide. Brother Ping is too slow.': 'พี่ผิงบอกว่าข้าเหวี่ยงง้าวกว้างเกินไป แต่พี่ผิงน่ะช้าเกินไปต่างหาก',
};
export default DICT;
