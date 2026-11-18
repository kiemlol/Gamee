// Thai for the V9 Explore UI (docs/STORY_V9.md §11a / §7.3, work packages U1 / U2 / U4): the few player-facing toast
// sentences of the map pages and the volume finale rewards (scenes/expedition.js, scenes/expedition_story.js). UI labels
// (ribbons, banners, badges in the log) stay English (V4.1 scope). "Finish Volume N to break the seal." lives in
// th_v9_story.js; volume titles / badges / places are translated there too.
const DICT = {
  'Volume I is sealed': 'เล่ม I ยังถูกผนึกอยู่',
  'Volume II is sealed': 'เล่ม II ยังถูกผนึกอยู่',
  'Volume III is sealed': 'เล่ม III ยังถูกผนึกอยู่',
  'Volume IV is sealed': 'เล่ม IV ยังถูกผนึกอยู่',
  'Volume II complete!': 'อ่านเล่ม II จบแล้ว!',
  'Volume III complete!': 'อ่านเล่ม III จบแล้ว!',
  'Volume IV complete!': 'อ่านเล่ม IV จบแล้ว!',
  // the volume finale toast "+3 Star Tokens  ·  Treasure Box  ·  Badge: Oathkeeper" (split on "  ·  " by the generic
  // segment rule; "Treasure Box" is in th_data.js)
  '+3 Star Tokens': '+3 Star Token',
  'Badge: Oathkeeper': 'เหรียญตรา: ผู้รักษาคำสาบาน',
  'Badge: Dawnbringer': 'เหรียญตรา: ผู้นำรุ่งอรุณ',
  'Badge: Reader of the Last Page': 'เหรียญตรา: ผู้อ่านหน้าสุดท้าย',
};
export default DICT;
