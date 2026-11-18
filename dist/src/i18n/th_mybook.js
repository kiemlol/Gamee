// Thai for MyBook (data/mybook.js): Misa the bookkeeper's speech (camp bubbles, MyBook screen, Town Friendship chat) and
// the book blurbs (story text). Misa's Thai name is มิสะ. UI labels of the MyBook screen stay English on purpose (user rule).
const DICT = {
  'Summon Generals': 'อัญเชิญขุนพล',   // Misa's station label (the summon page, 2026-10-31)
  'Summon Keeper': 'ผู้ดูแลการอัญเชิญ',   // Misa's title since the book is gone
  'No summon perk yet': 'ยังไม่มีสิทธิพิเศษการอัญเชิญ',
  'Free x1 daily': 'สุ่ม x1 ฟรีวันละครั้ง',
  'Every hero in this book is already yours!': 'ฮีโร่ทุกตัวในเล่มนี้เป็นของคุณแล้ว!',   // user 2026-10-20: owned heroes are hidden
  // ---------------------------------------------------------------- greetings (camp)
  'Welcome to MyBook! Every book here is full of heroes.': 'ยินดีต้อนรับสู่ MyBook! หนังสือทุกเล่มที่นี่มีฮีโร่อยู่เต็มเลยนะ',
  'Oh! A reader! Come in, come in.': 'อ๊ะ! นักอ่านมาแล้ว! เข้ามาเลย เข้ามาเลย',
  'Looking for a new friend? They are all waiting between the pages.': 'กำลังหาเพื่อนใหม่อยู่เหรอ? ทุกคนรออยู่ระหว่างหน้ากระดาษนะ',
  'Hello! Mind the stacks, they wobble a little.': 'สวัสดีจ้า! ระวังกองหนังสือนิดนึงนะ มันโยกเยกนิดหน่อย',
  'My favourite reader is back! I saved you the best seat.': 'นักอ่านคนโปรดของมิสะกลับมาแล้ว! มิสะจองที่นั่งดีที่สุดไว้ให้เลยนะ',
  // ---------------------------------------------------------------- idle chatter (camp)
  'Books do not choose you. You choose them!': 'หนังสือไม่ได้เลือกเรานะ เราต่างหากที่เลือกหนังสือ!',
  'Careful with the gold ones. The light inside is very bright.': 'ระวังเล่มสีทองหน่อยนะ แสงข้างในสว่างมากเลย',
  'A cup of tea, a good book and a quiet camp. Perfect.': 'ชาสักถ้วย หนังสือดีๆ สักเล่ม กับค่ายเงียบๆ สมบูรณ์แบบ',
  'I found a quill that writes by itself. It only writes poems.': 'มิสะเจอขนนกที่เขียนเองได้ด้วย แต่มันเขียนแต่กลอนเท่านั้นแหละ',
  'Each book keeps its heroes safe until the right reader comes.': 'หนังสือแต่ละเล่มจะปกป้องฮีโร่ของมัน จนกว่านักอ่านที่ใช่จะมาถึง',
  'Ink, parchment and tea. That is all a bookkeeper needs.': 'หมึก กระดาษ และชา คนดูแลร้านหนังสือต้องการแค่นั้นแหละ',
  'The locked books open for 1000 Silver Tokens. They are worth it!': 'เล่มที่ล็อกอยู่เปิดได้ด้วยเหรียญเงิน 1000 เหรียญ คุ้มค่ามากเลยนะ!',
  // ---------------------------------------------------------------- Town Friendship chat
  'I read three books today. One of them read me back, I think.': 'วันนี้มิสะอ่านหนังสือไปสามเล่ม แล้วรู้สึกว่ามีเล่มนึงอ่านมิสะกลับด้วยนะ',
  'My glasses fog up when I drink hot tea. Every single time!': 'แว่นของมิสะฝ้าทุกทีที่ดื่มชาร้อน ทุกครั้งเลย!',
  'Did you know? The Peach Garden book smells like real peaches.': 'รู้ไหม? หนังสือสวนท้อมีกลิ่นลูกท้อจริงๆ เลยนะ',
  'I sort my books by colour. Then by mood. Then by colour again.': 'มิสะเรียงหนังสือตามสี แล้วก็ตามอารมณ์ แล้วก็กลับมาเรียงตามสีอีกรอบ',
  'A quill from a griffin writes the bravest stories.': 'ขนนกจากกริฟฟินเขียนเรื่องที่กล้าหาญที่สุดเลยล่ะ',
  'Friends of MyBook get the best prices. That is a promise!': 'เพื่อนของ MyBook ได้ราคาดีที่สุดเสมอ สัญญาเลย!',
  'Shh... the Starlit Grimoire is sleeping. It glows when it dreams.': 'ชู่ว์... ตำราเวทแห่งดวงดาวกำลังหลับอยู่ มันจะเรืองแสงตอนฝันนะ',
  // ---------------------------------------------------------------- MyBook screen
  'Here it comes... hold on to your hat!': 'มาแล้ว... จับหมวกไว้ให้แน่นนะ!',
  'Open gently. The heroes are shy at first.': 'เปิดเบาๆ นะ ตอนแรกฮีโร่ยังขี้อายอยู่',
  'Look at that light! They are excited to meet you.': 'ดูแสงนั่นสิ! พวกเขาตื่นเต้นที่จะได้เจอเธอ',
  'A wonderful choice! Take good care of them.': 'เลือกได้ดีมาก! ดูแลเขาดีๆ นะ',
  'They jumped right out of the page! Welcome to the camp!': 'กระโดดออกมาจากหน้ากระดาษเลย! ยินดีต้อนรับสู่ค่ายนะ!',
  'Another hero joins your story!': 'ฮีโร่อีกคนเข้าร่วมเรื่องราวของเธอแล้ว!',
  'The clasp is open! This book is yours to read now.': 'ตัวล็อกเปิดแล้ว! ตอนนี้หนังสือเล่มนี้เป็นของเธอแล้วนะ',
  'Oh, I love this one. Enjoy every page!': 'โอ้ มิสะชอบเล่มนี้มากเลย อ่านให้สนุกทุกหน้านะ!',
  'Hmm, not quite enough tokens yet. Adventure a little more!': 'อืม... เหรียญยังไม่พอนะ ไปผจญภัยเพิ่มอีกนิดนะ!',
  'Come back with a few more tokens and they are yours.': 'กลับมาพร้อมเหรียญอีกนิด แล้วเขาจะเป็นของเธอ',
  'That hero already travels with you!': 'ฮีโร่คนนั้นเดินทางกับเธออยู่แล้วนะ!',
  'You have that one already. Pick another friend?': 'มีคนนั้นอยู่แล้วนี่นา เลือกเพื่อนคนอื่นไหม?',
  'A little bookmark for my favourite reader. Silver Tokens inside!': 'ที่คั่นหนังสือเล็กๆ สำหรับนักอ่านคนโปรด ข้างในมีเหรียญเงินด้วยนะ!',
  'Here, a gift tucked between the pages. See you tomorrow!': 'นี่ ของขวัญที่สอดไว้ระหว่างหน้ากระดาษ เจอกันพรุ่งนี้นะ!',
  // ---------------------------------------------------------------- book blurbs (story text)
  'Chronicle of Heroes': 'บันทึกวีรชน',
  'The six friends who lit the very first campfire in the Chronicle of Heroes.': 'เพื่อนทั้งหกผู้จุดกองไฟกองแรกในบันทึกวีรชน',
  'Sworn brothers, a sleeping dragon and the young phoenix ride out of an old war chronicle.': 'พี่น้องร่วมสาบาน มังกรหลับ และหงส์ดรุณ ควบม้าออกมาจากพงศาวดารสงครามเก่าแก่',
  'Witches, star mages and elf archmages whose spells still glow between the pages.': 'แม่มด จอมเวทดวงดาว และอัครเวทเอลฟ์ ผู้ซึ่งเวทมนตร์ยังเรืองแสงอยู่ระหว่างหน้ากระดาษ',
  'Travellers, tinkers, peddlers and holy friars met on the long roads between the chapters.': 'นักเดินทาง ช่างประดิษฐ์ พ่อค้าเร่ และนักบวช ที่พบกันบนเส้นทางยาวไกลระหว่างบทต่างๆ',
  // ---------------------------------------------------------------- Misa = Mira's younger sister
  'Big sis! Did you set anything on fire today?': 'พี่สาว! วันนี้เผาอะไรไปหรือยังเนี่ย?',
  'Sis! Please do not cast fireballs near my books again.': 'พี่! อย่าร่ายลูกไฟใกล้หนังสือของมิสะอีกนะ',
  'Mira! You came to visit your little sister? I am so happy!': 'พี่มิร่า! มาเยี่ยมน้องสาวเหรอ? ดีใจจังเลย!',
  'My big sister Mira reads spellbooks. I read every other book!': 'พี่มิร่าอ่านแต่ตำราเวท ส่วนมิสะอ่านหนังสือเล่มอื่นทั้งหมดเลย!',
  'Mira and I got the same glasses. Hers are always a little sooty.': 'มิสะกับพี่มิร่าใส่แว่นแบบเดียวกัน แต่ของพี่มีเขม่าติดอยู่ตลอดเลย',
  'When we were small, Mira burned my picture book. I still tease her about it!': 'ตอนเด็กๆ พี่มิร่าเผาหนังสือนิทานของมิสะ จนทุกวันนี้ยังแซวพี่อยู่เลย!',
  'Sis, you have ash on your nose again.': 'พี่ มีขี้เถ้าติดจมูกอีกแล้วนะ',
  'It is called research, Misa.': 'นี่เขาเรียกว่างานวิจัยย่ะ มิสะ',
  'Mira! Do not touch the red book, it bites.': 'พี่มิร่า! อย่าจับเล่มสีแดงนะ มันกัด',
  'I was only going to read the title!': 'พี่แค่จะอ่านชื่อเรื่องเองนะ!',
  'Did you eat breakfast, big sis?': 'กินข้าวเช้าหรือยัง พี่สาว?',
  'Fire mages run on toast and ambition.': 'จอมเวทไฟอยู่ได้ด้วยขนมปังปิ้งกับความทะเยอทะยาน',
  'I kept your old spellbook safe, you know.': 'มิสะเก็บตำราเวทเล่มเก่าของพี่ไว้อย่างดีเลยนะ',
  'You are the best little sister in the whole Book.': 'เธอเป็นน้องสาวที่ดีที่สุดในคัมภีร์ทั้งเล่มเลย',
  'You picked my big sister! Please keep her away from my books.': 'เลือกพี่สาวของมิสะด้วย! ช่วยกันพี่ไว้ให้ห่างจากหนังสือหน่อยนะ',
};
export default DICT;
/** Greetings with the adventurer's name filled in ({name} lines of MISA_FRIEND_LINES). */
export const rules = [
  [/^Summon -(\d+)%  ·  Free x1 daily$/, 'อัญเชิญลดราคา $1%  ·  สุ่ม x1 ฟรีวันละครั้ง'],   // Misa's summon perks (friendship panel)
  [/^Summon -(\d+)%$/, 'อัญเชิญลดราคา $1%'],
  [/^I bookmarked a page just for you today, (.+)!$/, 'วันนี้มิสะคั่นหน้าพิเศษไว้ให้ $1 คนเดียวเลยนะ!'],
  [/^There you are, (.+)! The books were asking about you\.$/, 'มาแล้วเหรอ $1! หนังสือถามหาอยู่เลย'],
];
