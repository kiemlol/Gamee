// Thai for the prologue cutscene "sucked into the Book of Heroes" (src/scenes/intro.js INTRO_LINES).
// Narration = story text (translated); names stay Latin (ARCADUS, Book of Heroes). The Skip button / UI stays English.
export default {
  'Some books are read...': 'หนังสือบางเล่ม มีไว้ให้คนอ่าน...',
  '...and some books read YOU.': '...แต่หนังสือบางเล่ม กลับเป็นฝ่ายอ่าน "คุณ"',
  'The story pulls you in...': 'เรื่องราวกำลังดึงคุณเข้าไป...',
  'Welcome to ARCADUS': 'ยินดีต้อนรับสู่ ARCADUS',
  'A great library-world where every story ever written lives: legends of the Three Kingdoms, pirate sagas, frost tales...':
    'โลกห้องสมุดอันยิ่งใหญ่ ที่ทุกเรื่องราวซึ่งเคยถูกเขียนขึ้นยังมีชีวิตอยู่ ทั้งตำนานสามก๊ก มหากาพย์โจรสลัด และนิทานแดนน้ำแข็ง...',
  'But a Gloom is smudging the stories... and the Chronicle of Heroes has chosen YOU.':
    'แต่เงามืดกำลังลบเลือนเรื่องราวเหล่านั้น... และ บันทึกวีรชน ได้เลือก "คุณ" แล้ว',
  // modern prologue "zapped into the Book" (src/scenes/intro_modern.js MODERN_LINES)
  'Present day. Long past bedtime...': 'ยุคปัจจุบัน... เลยเวลานอนมานานแล้ว',
  'Just one more scroll through AI Game Dev Thailand...': 'ขอเลื่อนดูกลุ่ม AI Game Dev Thailand อีกนิดเดียวน่า...',
  '*yaaawn*... five more minutes...': '*หาววว*... ขออีกห้านาทีนะ...',
  '3:00 AM.': 'ตีสามตรง',
  'ZZZZT--!!': 'แปร๊บบบ--!!',
  'Wait... what is THAT on the screen?': 'เดี๋ยวนะ... นั่นอะไรอยู่บนจอน่ะ?',
  'The Chronicle of Heroes is pulling you in!': 'บันทึกวีรชน กำลังดูดคุณเข้าไป!',
  'You fall through a storm of pages... through every story ever written...': 'คุณร่วงผ่านพายุหน้ากระดาษ... ผ่านทุกเรื่องราวที่เคยถูกเขียนขึ้นมา...',
  '...toward a world that has been waiting for you.': '...มุ่งสู่โลกที่เฝ้ารอคุณมาแสนนาน',
  'Welcome to the world of the Book!': 'ยินดีต้อนรับสู่โลกแห่งหนังสือ!',
  'Your adventure begins now.': 'การผจญภัยของคุณเริ่มต้นขึ้นแล้ว',
};
/** Lines with the adventurer's name (MODERN_LINES '{name}'). */
export const rules = [
  [/^Welcome to the world of the Book, (.+)!$/, 'ยินดีต้อนรับสู่โลกแห่งหนังสือ $1!'],
];
