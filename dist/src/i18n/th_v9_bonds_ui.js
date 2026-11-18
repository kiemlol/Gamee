// Thai for the V9 Bonds page (scenes/expedition_bonds.js, docs/STORY_V9.md §11c / §12 U3): the favour padlock line,
// fetch-favour hand-in messages (game/explore_bonds.js giveFetch), loved-gift messages (giveLoved) and the toasts the
// Bonds page builds for them. UI labels (Hand over, COMPLETE!, Loved gift, Vol II ...) stay English by design.
const DICT = {
  // bond caps (game/explore_bonds.js CAP_TEXT; also in th_v9_npcs.js, same text)
  'Help them with a favour to grow closer.': 'ช่วยทำตามคำขอของพวกเขา แล้วจะสนิทกันมากขึ้น',
  // fetch favours (giveFetch / turnInQuest)
  'Everything is here. Complete the favour!': 'ของครบแล้ว! ส่งคำขอให้เสร็จเลย!',
  'You have none of the items they still need.': 'เธอไม่มีของที่เขายังต้องการเลยสักชิ้น',
  'This favour needs no items.': 'คำขอนี้ไม่ต้องใช้ของ',
  'No more favours to ask.': 'ไม่มีคำขออะไรเหลือแล้ว',
  'Not finished yet.': 'ยังทำไม่เสร็จนะ',
  'You have not met them yet.': 'เธอยังไม่เคยพบเขาเลย',
  // gifts (giveGift / giveLoved)
  'They have no special favourite.': 'เขาไม่มีของโปรดเป็นพิเศษ',
  'You do not have their favourite thing.': 'เธอไม่มีของโปรดของเขา',
  'That is enough gifts for today.': 'วันนี้ให้ของขวัญพอแล้วล่ะ',
};
export default DICT;

/** Gift toasts "<NPC name> adores / loves the <item>!": NPC and item names go through the shared dictionaries. */
export const rules = [
  [/^([^!?.]+) adores the ([^!?.]+)!$/, (m, tr) => `${tr(m[1])} ชอบ${tr(m[2])}ที่สุดเลย!`],
  [/^([^!?.]+) loves the ([^!?.]+)!$/, (m, tr) => `${tr(m[1])} ชอบ${tr(m[2])}มากเลย!`],
  [/^A gift needs (\d+) of something they like\.$/, 'ของขวัญต้องใช้ของที่เขาชอบ $1 ชิ้น'],
];
