// Camp talk (user 2026-10-29: "every character has camp lines and chats with each other, with Thai"). One place for
// the camp hub's hero speech: SOLO lines (idle chatter + `talk` lines when the player clicks a hero), the Thai of the
// heroes' own voice.camp / voice.greet lines (VOICE_TH) and two-hero CONVOS. Used by scenes/hub_npc.js (lineFor) and
// game/banter.js (campScript); the Thai goes into the dictionary through src/i18n/th_camp_talk.js.
import * as g1 from './g1.js';
import * as g2 from './g2.js';
import * as g3 from './g3.js';
import * as g4 from './g4.js';
import { CONVOS } from './convos.js';

const GROUPS = [g1, g2, g3, g4];
/** id -> {idle: [[en, th]], talk: [[en, th]]} */
export const CAMP_SOLO = Object.assign({}, ...GROUPS.map((g) => g.SOLO || {}));
/** English of a hero's own voice line -> Thai */
export const VOICE_TH = Object.assign({}, ...GROUPS.map((g) => g.VOICE_TH || {}));
export { CONVOS };

/** English lines of hero `id` for kind 'idle' | 'talk' ([] when none). */
export function campSolo(id, kind) {
  const s = CAMP_SOLO[id];
  return s && Array.isArray(s[kind]) ? s[kind].map((p) => p[0]) : [];
}

const BY_PAIR = new Map();
for (const c of CONVOS) {
  const [a, b] = c.ids;
  for (const k of [a + '|' + b, b + '|' + a]) { if (!BY_PAIR.has(k)) BY_PAIR.set(k, []); BY_PAIR.get(k).push(c); }
}
/** Has a conversation for heroes a + b (either order). */
export const hasConvo = (a, b) => BY_PAIR.has(a + '|' + b);
/** A random conversation between a and b as [{who: 0 (a) | 1 (b), line}], or null. */
export function convoFor(a, b) {
  const list = BY_PAIR.get(a + '|' + b);
  if (!list) return null;
  const c = list[(Math.random() * list.length) | 0];
  const flip = c.ids[0] !== a;
  return c.lines.map(([w, en]) => ({ who: flip ? 1 - w : w, line: en }));
}

/** English -> Thai for every line above (lines with {name} go to NAMED). */
export function campTalkThai() {
  const plain = {}, named = {};
  const add = (en, th) => { if (en && th) (en.includes('{name}') ? named : plain)[en] = th; };
  for (const s of Object.values(CAMP_SOLO)) for (const k of ['idle', 'talk']) for (const [en, th] of s[k] || []) add(en, th);
  for (const [en, th] of Object.entries(VOICE_TH)) add(en, th);
  for (const c of CONVOS) for (const [, en, th] of c.lines) add(en, th);
  return { plain, named };
}
