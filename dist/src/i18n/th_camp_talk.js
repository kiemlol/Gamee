// Thai for the camp talk (src/data/camp_talk/): hero camp chatter, talk lines, the heroes' own voice.camp / greet
// lines and the two-hero camp conversations. The EN + TH pairs live in the data files; this only builds the map.
import { campTalkThai } from '../data/camp_talk/index.js';

const { plain, named } = campTalkThai();
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const who = (n) => (n === 'friend' ? 'เพื่อน' : n);
export const rules = Object.keys(named).map((en) => [
  new RegExp('^' + esc(en).split('\\{name\\}').join('(.{1,40}?)') + '$'),
  (m) => { let i = 1; return named[en].replace(/\{name\}/g, () => who(m[i++] || m[1])); },
]);
export default plain;
