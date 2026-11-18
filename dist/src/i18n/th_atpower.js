// Thai for ATpower (PvP energy), the former Stamina items (now ATpower items, same ids), Star Score (the PvP ladder
// score, was "Sun Score") and the "while you were away" PVP letter (server/online.mjs flushAway; one rule per line -
// scenes/mailbox.js translates letter bodies line by line). Labels stay English (UI rule); descriptions / messages Thai.
const WON = { won: 'ชนะ', lost: 'แพ้' };
export default {
  // items (names are labels on the item cards; descriptions Thai)
  'ATpower Potion': 'ยา ATpower',
  'Grand ATpower Potion': 'ยา ATpower ขวดใหญ่',
  'Minor ATpower Potion': 'ยา ATpower ขวดเล็ก',
  'Mega ATpower Potion': 'ยา ATpower ขวดยักษ์',
  'ATpower Cookie': 'คุกกี้ ATpower',
  '+5 ATpower (PvP energy). Can go above 20 (max 99).': '+5 ATpower (พลังประลอง PvP) เติมเกิน 20 ได้ (สูงสุด 99)',
  '+20 ATpower (PvP energy). Can go above 20 (max 99).': '+20 ATpower (พลังประลอง PvP) เติมเกิน 20 ได้ (สูงสุด 99)',
  '+2 ATpower. A quick sip before the next PvP match.': '+2 ATpower จิบสักนิดก่อนประลอง PvP ครั้งถัดไป',
  '+50 ATpower! Can go above 20 (max 99).': '+50 ATpower! เกิน 20 ได้ (สูงสุด 99)',
  'A crunchy lightning-bolt cookie: +3 ATpower.': 'คุกกี้รูปสายฟ้ากรอบๆ: +3 ATpower',
  'Fizzy, orange and loud: +10 ATpower.': 'ซ่า ส้ม และเสียงดัง: +10 ATpower',
  'Sweet and fluffy: +4 ATpower.': 'หวานและนุ่มฟู: +4 ATpower',
  'With marshmallows: +3 ATpower.': 'ใส่มาร์ชเมลโลว์: +3 ATpower',
  'Golden crust: +5 ATpower.': 'แป้งกรอบสีทอง: +5 ATpower',
  'A trusty snack: +2 ATpower.': 'ขนมคู่ใจ: +2 ATpower',
  'Steamy: +2 ATpower and +50 EXP to the selected hero.': 'ร้อนๆ: +2 ATpower และ +50 EXP ให้ฮีโร่ที่เลือก',
  'Minty: +2 ATpower.': 'หอมมินต์: +2 ATpower',
  'He looks brave. +3 ATpower and +80 EXP to the selected hero.': 'ดูกล้าหาญดี +3 ATpower และ +80 EXP ให้ฮีโร่ที่เลือก',
  '+3 ATpower and +300 EXP to the selected hero.': '+3 ATpower และ +300 EXP ให้ฮีโร่ที่เลือก',
  'Full ATpower Refill': 'เติม ATpower เต็ม',
  'Refills your ATpower (PvP energy) to full (20) right now.': 'เติม ATpower (พลังประลอง PvP) จนเต็ม (20) ทันที',
  'Your ATpower is already full!': 'ATpower ของคุณเต็มอยู่แล้ว!',
  'ATpower': 'ATpower',
  // codex (Stamina page)
  'ATpower is your PvP energy: **20 / 20**, +1 every real hour like Stamina. Every PvP match costs **1**.': 'ATpower คือพลังสำหรับประลอง PvP: **20 / 20** ฟื้นฟู +1 ทุกชั่วโมงจริงเหมือนสตามินา การประลอง PvP แต่ละครั้งใช้ **1**',
  'Cancelling a search costs nothing. At 0 you cannot start a PvP match.': 'ยกเลิกการค้นหาไม่เสียอะไร เมื่อเหลือ 0 จะเริ่มประลอง PvP ไม่ได้',
  'A won adventure gives an ATpower Potion.': 'ผจญภัยชนะจะได้ยา ATpower 1 ขวด',
  // PvP / camp
  'No ATpower left - it refills +1 every hour': 'ATpower หมดแล้ว - ฟื้นฟู +1 ทุกชั่วโมง',
  'Open the PVP Arena': 'เปิดลานประลอง PVP',
  'PVP Arena (log in to get a Star Score)': 'ลานประลอง PVP (เข้าสู่ระบบเพื่อรับ Star Score)',
  'While you were away': 'ระหว่างที่คุณไม่อยู่',
};
export const rules = [
  [/^ATpower \+(\d+)  \((\d+)\)$/, 'ATpower +$1  ($2)'],
  [/^ATpower is already overflowing \((\d+)\)!$/, 'ATpower ล้นเต็มที่แล้ว ($1)!'],
  [/^ATpower refilled!  -(\d+) Star Tokens$/, 'เติม ATpower แล้ว!  -$1 Star Token'],
  [/^ATpower now: (\d+)\/20$/, 'ATpower ตอนนี้: $1/20'],
  [/^ATpower (\d+)\/20$/, 'ATpower $1/20'],
  [/^\+1 Stamina in ([\d:]+)$/, '+1 สตามินาใน $1'],
  // Balance Editor Items tab: items that restore Stamina (only when the user sets it in the editor)
  [/^Stamina \+(\d+)  \((\d+)\)$/, 'สตามินา +$1  ($2)'],
  [/^(.+)  ·  Stamina \+(\d+)  \((\d+)\)$/, (m, tr) => `${tr(m[1])}  ·  สตามินา +${m[2]}  (${m[3]})`],
  [/^Out of Stamina! \+1 in (.+)$/, 'สตามินาหมด! +1 ใน $1'],
  [/^ATpower Potions \(\+(\d+)\) and Grand ATpower Potions \(\+(\d+)\) can fill it above (\d+) \(max (\d+)\)\.$/, 'ยา ATpower (+$1) และยา ATpower ขวดใหญ่ (+$2) เติมเกิน $3 ได้ (สูงสุด $4)'],
  // the "while you were away" letter (title + one rule per body line)
  [/^While you were away: Star Score ([+-]?\d+)$/, 'ระหว่างที่คุณไม่อยู่: Star Score $1'],
  [/^- (.+) attacked your team \((raid|revenge)\): you (won|lost), (.+)$/, (m) => `- ${m[1]} โจมตีทีมของคุณ (${m[2] === 'raid' ? 'บุกโจมตี' : 'แก้แค้น'}): คุณ${WON[m[3]]} ${m[4].replace(/item\(s\) won/, 'ชิ้นที่ได้').replace(/item\(s\) lost/, 'ชิ้นที่เสีย')}`],
  [/^- and (\d+) more fights\.$/, '- และการต่อสู้อีก $1 ครั้ง'],
  [/^- Weekly reset: you finished #(.+) with (\d+) - everyone is back to (\d+)\.$/, '- รีเซ็ตประจำสัปดาห์: คุณจบอันดับ #$1 ด้วย $2 แต้ม - ทุกคนกลับไปที่ $3'],
  [/^Your Star Score is now (\d+)\.$/, 'Star Score ของคุณตอนนี้: $1'],
];
