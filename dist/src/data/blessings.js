// STORYBOOK BLESSING cards (GDD §5), owned by the Run agent. desc(level) returns the text for that stack level (1 = first pick).
// `v` holds per-stack numbers for modifiers.js.
// DESC_TH mirrors every desc in Thai (same math / bold); b.desc picks it while the language is Thai (b.descEn / b.descTh keep both).
import { getLang } from '../core/i18n.js';

const pct = (x) => Math.round(x * 100) + '%';

export const BLESSINGS = {
  sharp_edges: { category: 'Player Action', name: 'Sharp Edges', v: { dmg: 0.20 }, desc: (l = 1) => `Deal **${pct(0.2 * l)}** more damage.` },
  swift_feet: { category: 'Player Action', name: 'Swift Feet', v: { speed: 0.12, dashCd: 0.20 }, desc: (l = 1) => `+**${pct(0.12 * l)}** move speed and **-${pct(Math.min(0.6, 0.2 * l))}** dash cooldown.` },
  vampiric_glow: { category: 'Reaction', name: 'Vampiric Glow', rare: true, v: { leech: 0.02 }, desc: (l = 1) => `Heal **${pct(0.02 * l)}** of all damage you deal.` },
  lucky_star: { category: 'Reaction', name: 'Lucky Star', v: { crit: 0.12 }, desc: (l = 1) => `+**${pct(0.12 * l)}** critical hit chance.` },
  chain_spark: { category: 'Reaction', name: 'Chain Spark', rare: true, v: { chance: 0.18, targets: 3, dmg: 12 }, desc: (l = 1) => `Hits have a **${pct(Math.min(0.9, 0.18 * l))}** chance to chain lightning to 3 monsters (${12 * l} dmg).` },
  ember_touch: { category: 'Reaction', name: 'Ember Touch', v: { dps: 4, dur: 3 }, desc: (l = 1) => `Your hits ignite monsters: **${4 * l}** damage per second for 3 s.` },
  frost_bite: { category: 'Reaction', name: 'Frost Bite', v: { chance: 0.25, slow: 0.4, dur: 2 }, desc: (l = 1) => `Hits have a **${pct(Math.min(1, 0.25 * l))}** chance to chill (-40% speed, 2 s).` },
  kaboom: { category: 'Reaction', name: 'Kaboom!', rare: true, v: { chance: 0.4, r: 110, dmg: 20 }, desc: (l = 1) => `When a monster dies, it has a **${pct(Math.min(1, 0.4 * l))}** chance to explode, dealing ${20 * l} damage nearby.` },
  guardian_orbs: { category: 'Faith', name: 'Guardian Orbs', rare: true, v: { orbs: 2, r: 70, dmg: 8 }, desc: (l = 1) => `**${2 * l}** orbs of light circle each hero, dealing **8** damage to monsters they touch.` },
  bright_heart: { category: 'Faith', name: 'Bright Heart', v: { altarRadius: 0.25 }, desc: (l = 1) => `Captured flags light **${pct(0.25 * l)}** more ground.` },
  calm_mind: { category: 'Faith', name: 'Calm Mind', v: { sanityDrain: 0.35 }, desc: (l = 1) => `Courage drains **${pct(1 - Math.pow(0.65, l))}** slower at night.` },
  faithful_step: { category: 'Faith', name: 'Faithful Step', v: { pray: 0.4, heal: 15 }, desc: (l = 1) => `Capture flags **${pct(0.4 * l)}** faster. Each capture heals **${15 * l} HP**.` },
  second_wind: { category: 'Faith', name: 'Second Wind', rare: true, v: { revive: 0.5, hp: 0.6 }, desc: (l = 1) => `Revive allies **${pct(0.5 * l)}** faster. Revived heroes return with **60%** HP.` },
  sturdy_soul: { category: 'Player Action', name: 'Sturdy Soul', v: { maxHp: 0.25 }, desc: (l = 1) => `+**${pct(0.25 * l)}** max HP.` },
  quick_hands: { category: 'Player Action', name: 'Quick Hands', v: { aspd: 0.18 }, desc: (l = 1) => `+**${pct(0.18 * l)}** attack speed.` },
  split_shot: { category: 'Player Action', name: 'Split Shot', rare: true, v: { projectiles: 1, arc: 0.25 }, desc: (l = 1) => `+**${l}** basic projectile${l > 1 ? 's' : ''}. Melee and cone attacks get +${25 * l}% size.` },
  soul_harvest: { category: 'Reaction', name: 'Soul Harvest', v: { chance: 0.15, heal: 10, sanity: 10 }, desc: (l = 1) => `Kills have a **${pct(Math.min(1, 0.15 * l))}** chance to drop a mote that restores 10 HP and 10 courage.` },
  focus_flow: { category: 'Player Action', name: 'Focus Flow', v: { skillCd: 0.20, ultGain: 0.20 }, desc: (l = 1) => `**-${pct(1 - Math.pow(0.8, l))}** skill cooldown and +**${pct(0.2 * l)}** ultimate charge.` },
};
const DESC_TH = {
  sharp_edges: (l = 1) => `ดาเมจแรงขึ้น **${pct(0.2 * l)}**`,
  swift_feet: (l = 1) => `ความเร็วเดิน +**${pct(0.12 * l)}** และคูลดาวน์แดช **-${pct(Math.min(0.6, 0.2 * l))}**`,
  vampiric_glow: (l = 1) => `ฮีลคืน **${pct(0.02 * l)}** จากดาเมจทั้งหมดที่ทำได้`,
  lucky_star: (l = 1) => `โอกาสคริติคอล +**${pct(0.12 * l)}**`,
  chain_spark: (l = 1) => `ตีโดนมีโอกาส **${pct(Math.min(0.9, 0.18 * l))}** ที่สายฟ้าจะเด้งใส่มอนสเตอร์ 3 ตัว (ดาเมจ ${12 * l})`,
  ember_touch: (l = 1) => `ตีโดนแล้วมอนสเตอร์ติดไฟ: ดาเมจ **${4 * l}**/วิ. นาน 3 วิ.`,
  frost_bite: (l = 1) => `ตีโดนมีโอกาส **${pct(Math.min(1, 0.25 * l))}** แช่เย็นศัตรู (ความเร็ว -40%, 2 วิ.)`,
  kaboom: (l = 1) => `มอนสเตอร์ตายแล้วมีโอกาส **${pct(Math.min(1, 0.4 * l))}** ระเบิดตูม! ดาเมจ ${20 * l} ใส่รอบๆ`,
  guardian_orbs: (l = 1) => `ลูกแสง **${2 * l}** ลูกโคจรรอบฮีโร่ทุกคน มอนสเตอร์ที่ชนรับดาเมจ **8**`,
  bright_heart: (l = 1) => `ธงที่ยึดได้ส่องแสงกว้างขึ้น **${pct(0.25 * l)}**`,
  calm_mind: (l = 1) => `ตอนกลางคืนความกล้าลดช้าลง **${pct(1 - Math.pow(0.65, l))}**`,
  faithful_step: (l = 1) => `ยึดธงเร็วขึ้น **${pct(0.4 * l)}** ยึดได้แต่ละครั้งฮีล **${15 * l} HP**`,
  second_wind: (l = 1) => `ชุบชีวิตเพื่อนเร็วขึ้น **${pct(0.5 * l)}** ฮีโร่ที่ฟื้นกลับมาพร้อม HP **60%**`,
  sturdy_soul: (l = 1) => `HP สูงสุด +**${pct(0.25 * l)}**`,
  quick_hands: (l = 1) => `ความเร็วโจมตี +**${pct(0.18 * l)}**`,
  split_shot: (l = 1) => `โจมตีปกติยิงเพิ่ม +**${l}** นัด ท่าประชิดและท่ารูปกรวยใหญ่ขึ้น +${25 * l}%`,
  soul_harvest: (l = 1) => `สังหารแล้วมีโอกาส **${pct(Math.min(1, 0.15 * l))}** ดรอปดวงวิญญาณ ฟื้น 10 HP และความกล้า 10`,
  focus_flow: (l = 1) => `คูลดาวน์สกิล **-${pct(1 - Math.pow(0.8, l))}** และชาร์จท่าไม้ตาย +**${pct(0.2 * l)}**`,
};
// glyph = vector emblem drawn when the card art (cards/<id>) is missing.
const GLYPHS = { sharp_edges: 'sword', swift_feet: 'wing', vampiric_glow: 'heart', lucky_star: 'star', chain_spark: 'bolt',
  ember_touch: 'flame', frost_bite: 'snow', kaboom: 'skull', guardian_orbs: 'orbs', bright_heart: 'sun', calm_mind: 'eye',
  faithful_step: 'feather', second_wind: 'cross', sturdy_soul: 'shield', quick_hands: 'clock', split_shot: 'arrows',
  soul_harvest: 'ghost', focus_flow: 'swirl' };
for (const id in BLESSINGS) { const b = BLESSINGS[id]; b.id = id; b.art = 'cards/' + id; b.rare = !!b.rare; b.glyph = GLYPHS[id] || 'star';
  const en = b.desc; b.descEn = en; b.descTh = DESC_TH[id]; b.desc = (l = 1) => (getLang() === 'th' && b.descTh ? b.descTh(l) : en(l)); }
export const BLESSING_IDS = Object.keys(BLESSINGS);
export const BLESSING_CATEGORIES = ['Player Action', 'Reaction', 'Faith'];
/** Card accent colors per category (fallback art, HUD icons). */
export const CATEGORY_COLORS = { 'Player Action': '#3f8fe8', Reaction: '#ff6a3a', Faith: '#f2c94c', Nightmare: '#e0303a' };
