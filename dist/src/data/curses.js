// ECLIPSE BARGAIN curses (GDD §6), owned by the Run agent. Shared by the whole party; stack like blessings.
// DESC_TH mirrors every desc in Thai (same math / bold); c.desc picks it while the language is Thai (c.descEn / c.descTh keep both).
import { getLang } from '../core/i18n.js';

const pct = (x) => Math.round(x * 100) + '%';

export const CURSES = {
  heavy_dark: { name: 'Heavy Dark', v: { altarRadius: 0.20 }, desc: (l = 1) => `Captured flags light **${pct(1 - Math.pow(0.8, l))}** less ground.` },
  restless_dead: { name: 'Restless Dead', v: { hp: 0.25 }, desc: (l = 1) => `Monsters have **+${pct(0.25 * l)}** HP.` },
  frenzy: { name: 'Frenzy', v: { speed: 0.20, aspd: 0.20 }, desc: (l = 1) => `Monsters move and attack **${pct(0.2 * l)}** faster.` },
  fragile: { name: 'Fragile Bones', v: { taken: 0.20 }, desc: (l = 1) => `Heroes take **+${pct(0.2 * l)}** damage.` },
  praying_pressure: { name: 'Capture Pressure', v: { pray: 0.30 }, desc: (l = 1) => `Decrease the speed of CAPTURE by **${pct(1 - Math.pow(0.7, l))}**.` },
  whispers: { name: 'Whispers', v: { sanityDrain: 0.30 }, desc: (l = 1) => `Courage drains **${pct(0.3 * l)}** faster at night.` },
  glass_blades: { name: 'Glass Blades', v: { dmg: 0.20, maxHp: 0.25 }, desc: (l = 1) => `Deal **+${pct(0.2 * l)}** damage but have **-${pct(1 - Math.pow(0.75, l))}** max HP.` },
  elite_tide: { name: 'Elite Tide', v: { elites: 1 }, desc: (l = 1) => `${l > 1 ? '**' + l + '** elites join' : 'An **elite** joins'} every battle.` },
  slow_dawn: { name: 'Slow Dawn', v: { dashCd: 0.40, skillCd: 0.15 }, desc: (l = 1) => `Dash cooldown **+${pct(0.4 * l)}**, skill cooldown **+${pct(0.15 * l)}**.` },
};
const DESC_TH = {
  heavy_dark: (l = 1) => `ธงที่ยึดได้ส่องแสงแคบลง **${pct(1 - Math.pow(0.8, l))}**`,
  restless_dead: (l = 1) => `มอนสเตอร์มี HP **+${pct(0.25 * l)}**`,
  frenzy: (l = 1) => `มอนสเตอร์เดินและโจมตีเร็วขึ้น **${pct(0.2 * l)}**`,
  fragile: (l = 1) => `ฮีโร่รับดาเมจ **+${pct(0.2 * l)}**`,
  praying_pressure: (l = 1) => `ความเร็วในการยึดธงลดลง **${pct(1 - Math.pow(0.7, l))}**`,
  whispers: (l = 1) => `ตอนกลางคืนความกล้าลดเร็วขึ้น **${pct(0.3 * l)}**`,
  glass_blades: (l = 1) => `ดาเมจ **+${pct(0.2 * l)}** แต่ HP สูงสุด **-${pct(1 - Math.pow(0.75, l))}**`,
  elite_tide: (l = 1) => `ทุกการต่อสู้มี${l > 1 ? 'อีลิท **' + l + '** ตัว' : '**อีลิท**'}โผล่มาร่วมวง`,
  slow_dawn: (l = 1) => `คูลดาวน์แดช **+${pct(0.4 * l)}** คูลดาวน์สกิล **+${pct(0.15 * l)}**`,
};
// glyph = vector emblem drawn when the card art (cards/<id>) is missing.
const GLYPHS = { heavy_dark: 'moon', restless_dead: 'skull', frenzy: 'bolt', fragile: 'crack', praying_pressure: 'hands',
  whispers: 'eye', glass_blades: 'sword', elite_tide: 'crown', slow_dawn: 'clock' };
for (const id in CURSES) { const c = CURSES[id]; c.id = id; c.art = 'cards/' + id; c.category = 'Nightmare'; c.glyph = GLYPHS[id] || 'skull';
  const en = c.desc; c.descEn = en; c.descTh = DESC_TH[id]; c.desc = (l = 1) => (getLang() === 'th' && c.descTh ? c.descTh(l) : en(l)); }
export const CURSE_IDS = Object.keys(CURSES);
