// COSTUMES (user 2026-10-20): the camp FASHION SHOP. Pip the Stylist stands at the top of the camp next to Misa's book
// pile; talking to him (E / click / key R) opens the Fashion Shop overlay (scenes/fashion.js): SHOP (buy costumes) and
// WARDROBE (wear them). Logic: game/costumes.js (pure). Pip's camp station: scenes/hub_fashion.js. Thai: i18n/th_costumes.js.
// DATA-DRIVEN: every costume in data/skins.js SKINS[hero] is a shop costume automatically EXCEPT 'default' (the base look)
// and a main job's alternate looks (HEROES[hero].looks, e.g. the Swordman girl 'f': chosen in the Heroes tent, not sold).
// A new SKINS entry appears in the shop with the default price; a SKINS entry may carry `price`, `currency`, `bondOnly`,
// `isNew`, `order`, `onSale: false` to set its own defaults. The Balance Editor "Costumes" tab (tools/editor/
// editor_costumes.js) stores edits as overrides `costumes.<hero:skin>` = {price, currency, onSale, bondOnly, order, isNew}
// (data/overrides_schema.js cleanCostume, applied by data/overrides.js into COSTUME_CONFIG).
// PER-LOOK costumes (ARCHER costumes 2026-10-21): a main-job hero with looks (HEROES[hero].looks, e.g. ARCHER boy 'default'
// / huntress girl 'f') has ONE hero id for both, so its SKINS costumes declare `look: 'default' | 'f'` (the looks.js id;
// a costume of a look hero without `look` belongs to 'default'). A costume is wearable only while that look is chosen;
// the equipped costume is stored PER HERO + LOOK (equipped slot 'archer' = the default look, 'archer@f' = look 'f'), so
// switching look shows that look's own costume (or the look's base art). The art of a look costume replaces that look's
// art (heroes/skins/<hero>_<skin>_N is drawn instead of the look's heroes/skins/<hero>_f_N). Heroes without looks
// (magefire / mageice ...) are unchanged: slot = hero id, costumeLook() = null.
// Save (per adventurer): profile.costumes = { owned: ['hero:skin'], equipped: { heroId | 'heroId@look': skinId }, tip: 'YYYY-MM-DD',
// bought: [{key, cost, cur, at}] }. Equipping changes the hero's look EVERYWHERE for that adventurer (game/costumes.js
// applyCostumes -> assets.skinMap for camp / lobby / Heroes tent / portraits; heroBuild carries `skin` so rooms, PvP
// opponents and summons draw each player's own costume: game/player.js withSkin).
import { SKINS } from './skins.js';
import { HEROES } from './heroes.js';
import { isJobHero } from './jobs.js';

/** Currencies a costume may cost: Gold Tokens (profile.gold), Star Tokens (profile.stars), Silver Tokens (save.feathers). */
export const COSTUME_CURRENCIES = {
  sun: { id: 'sun', name: 'Gold Tokens', one: 'Gold Token', icon: 'items/gold_coin', color: '#ffd23f' },
  star: { id: 'star', name: 'Star Tokens', one: 'Star Token', icon: 'items/star_token', color: '#d8b0ff' },
  moon: { id: 'moon', name: 'Silver Tokens', one: 'Silver Token', icon: 'icons/feather', color: '#ffe08a' },
};
export const COSTUME_CURRENCY_IDS = Object.keys(COSTUME_CURRENCIES);
/** Default price (tunable here or in the Balance Editor). (The 200 "classic" price went with the classic costumes 2026-10-21.) */
export const COSTUME_PRICE = { regular: 300, currency: 'star' };
export const MAX_COSTUME_PRICE = 99999;
/** Exclusive costumes (bond-only): sold only once Pip's friendship is at max (Lv 4). No new art: existing costumes. */
export const BOND_ONLY_DEFAULT = ['magefire:mage_m_royal', 'mageice:mage_f_idol'];

export const costumeKey = (hero, skin) => `${hero}:${skin}`;
export const splitKey = (key) => { const i = String(key || '').indexOf(':'); return i > 0 ? [key.slice(0, i), key.slice(i + 1)] : [null, null]; };
/** Is a SKINS entry of this hero a shop costume (not the base look, not a main-job look)? */
export function isCostumeSkin(hero, skin) {
  if (!skin || skin === 'default' || !Array.isArray(SKINS[hero])) return false;
  const h = HEROES[hero];
  if (h && Array.isArray(h.looks) && h.looks.some((l) => l.id === skin)) return false;
  return SKINS[hero].some((s) => s.id === skin);
}
/** Look ids of a hero ([] when it has no look choice). */
const lookIds = (hero) => { const h = HEROES[hero]; return h && Array.isArray(h.looks) && h.looks.length > 1 ? h.looks.map((l) => l.id) : []; };
/** The look a costume belongs to: its SKINS `look` (a looks.js id, default 'default') for a hero with looks; null for a
 *  hero without looks (wearable always). */
export function costumeLook(hero, skin) {
  const ids = lookIds(hero);
  if (!ids.length) return null;
  const s = Array.isArray(SKINS[hero]) ? SKINS[hero].find((x) => x.id === skin) : null;
  const lk = s && typeof s.look === 'string' ? (s.look === 'm' ? 'default' : s.look) : 'default';
  return ids.includes(lk) ? lk : 'default';
}
/** The look this adventurer has chosen for a hero ('default' when unset); null for a hero without looks. */
export function profileLook(p, hero) {
  const ids = lookIds(hero);
  if (!ids.length) return null;
  const id = p && p.looks && p.looks[hero];
  return id && ids.includes(id) ? id : 'default';
}
/** Equipped-costume slot of a hero + look: the hero id for the default look / no looks, 'hero@look' otherwise. */
export const equipSlot = (hero, look) => (look && look !== 'default' ? `${hero}@${look}` : hero);
/** Can a costume be worn with this look (null look = no look choice)? */
export function lookFits(hero, skin, look) {
  const cl = costumeLook(hero, skin);
  return cl == null || cl === (look || 'default');
}
/** Every costume in SKINS order: [{key, hero, skin, look, name, th, desc, def: {price, currency, onSale, bondOnly, order, isNew}}]. */
export function costumeList() {
  const out = [];
  let n = 0;
  for (const hero of Object.keys(SKINS)) {
    for (const s of SKINS[hero]) {
      if (!isCostumeSkin(hero, s.id)) continue;
      const key = costumeKey(hero, s.id);
      const def = {
        price: Number.isInteger(s.price) ? s.price : COSTUME_PRICE.regular,
        currency: COSTUME_CURRENCIES[s.currency] ? s.currency : COSTUME_PRICE.currency,
        // GENERALS' costumes are NOT sold by Pip unless the user says so (user 2026-11-01: "ทำไมแอบเอาตัวขุนพลมาใส่ในหน้าสกินของ pip อีกแล้ว
        // ต่อไปห้ามเอามาใส่จนกว่าจะถาม"): only the main-job costumes default to on sale; a general's needs an explicit `onSale: true`
        onSale: isJobHero(hero) ? s.onSale !== false : s.onSale === true, bondOnly: s.bondOnly != null ? !!s.bondOnly : BOND_ONLY_DEFAULT.includes(key),
        order: Number.isInteger(s.order) ? s.order : (n + 1) * 10, isNew: !!s.isNew,
      };
      n++;
      out.push({ key, hero, skin: s.id, look: costumeLook(hero, s.id), name: s.name || s.id, th: s.th || null, desc: s.desc || '', def });
    }
  }
  return out;
}
/** Shop rules per costume key, edited live by data/overrides.js (costumes section). Missing key = the default. */
export const COSTUME_CONFIG = {};
/** The rules in force for a costume: default + override. */
export function costumeRule(c) {
  const o = COSTUME_CONFIG[c.key];
  return o ? Object.assign({}, c.def, o) : Object.assign({}, c.def);
}
/** Costume record by key (null when unknown). */
export const costumeByKey = (key) => costumeList().find((c) => c.key === key) || null;

// ------------------------------------------------------------------ profile state (pure: no game imports)
/** profile.costumes (created / repaired on use): unknown keys / equips of costumes not owned are dropped. */
/** Costumes that left the game (user 2026-10-21: "use the current base looks only"): the CLASSIC costumes (old base looks
 *  after the main-job base swaps; art in assets_archive/) and the costumes that were promoted to a base look (aco_m_dawn,
 *  sword_m_royal, sword_f_rose, mage_m_ember, mage_f_frost: everyone wears them now as the base art). On load they are
 *  dropped from owned + equipped (back to the base look); game/costumes.js refundRemovedCostumes pays back what the
 *  adventurer paid for them (profile.costumes.bought, once per purchase: r.refunded). */
export const REMOVED_COSTUMES = new Set([
  'magefire:mage_m_classic', 'mageice:mage_f_classic', 'acograce:aco_m_classic', 'swordman:sword_m_classic', 'swordman:sword_f_classic',
  'acograce:aco_m_dawn', 'swordman:sword_m_royal', 'swordman:sword_f_rose', 'magefire:mage_m_ember', 'mageice:mage_f_frost',
]);
// 2026-10-30 (user: "ในส่วนของ pip เอาคอสตูมของอาชีพหลักออกทั้งหมด ของตัวเกมเก่า และลบทิ้งจะได้เบาลง"): EVERY main-job costume of the old game left
// the Fashion Shop (art moved to assets_archive/costumes_job_2026-10-30, the old list in backup/costumes_job_remove); owners are refunded
export const JOB_COSTUMES_REMOVED = ["magefire:mage_m_frost", "magefire:mage_m_desert", "magefire:mage_m_royal", "magefire:mage_m_druid", "mageice:mage_f_sakura", "mageice:mage_f_sweets", "mageice:mage_f_idol", "mageice:mage_f_fox", "acograce:aco_m_lantern", "acograce:aco_m_snow", "acograce:aco_m_forest", "acograce:aco_m_desert", "acoward:aco_f_blossom", "acoward:aco_f_snow", "acoward:aco_f_flower", "acoward:aco_f_feather", "acoward:aco_f_star", "acoward:aco_f_desert", "acoward:aco_f_festival", "merchant:merch_m_caravan", "merchant:merch_m_bakery", "merchant:merch_m_tea", "merchant:merch_m_gem", "merchant:merch_m_lantern", "merchant:merch_m_toy", "merchant:merch_m_treasurer", "merchant:merch_f_candy", "merchant:merch_f_silk", "merchant:merch_f_snow", "merchant:merch_f_lantern", "merchant:merch_f_toy", "archer:m_ranger", "archer:m_wolf", "archer:m_festival", "archer:m_owl", "archer:m_bamboo", "archer:m_mushroom", "archer:f_blossom", "archer:f_snow", "archer:f_sunflower", "archer:f_royal", "archer:f_desert", "archer:f_berry", "archer:f_jungle", "archer:f_phoenix", "thief:thief_m_prowler", "thief:thief_m_skypirate", "thief:thief_m_snowfox", "thief:thief_m_phantom", "thief:thief_m_circus", "thief:thief_f_moon", "thief:thief_f_captain", "thief:thief_f_masque", "thief:thief_f_bunny", "thief:thief_f_circus", "thief:thief_f_shadow", "thief:thief_f_candy", "swordman:sword_m_eastern", "swordman:sword_m_corsair", "swordman:sword_m_desert", "swordman:sword_m_winter", "swordman:sword_m_duelist", "swordman:sword_m_gladiator", "swordman:sword_f_sky", "swordman:sword_f_eastern", "swordman:sword_f_desert", "swordman:sword_f_snow", "swordman:sword_f_parade"];
for (const k of JOB_COSTUMES_REMOVED) REMOVED_COSTUMES.add(k);
export function costumeState(p) {
  if (!p) return { owned: [], equipped: {}, tip: '', bought: [] };
  const c = p.costumes && typeof p.costumes === 'object' && !Array.isArray(p.costumes) ? p.costumes : (p.costumes = {});
  c.owned = [...new Set((Array.isArray(c.owned) ? c.owned : []).filter((k) => typeof k === 'string' && /^[a-z0-9]+:[a-z0-9_]+$/i.test(k) && !REMOVED_COSTUMES.has(k)))];
  const eq = c.equipped && typeof c.equipped === 'object' && !Array.isArray(c.equipped) ? c.equipped : {};
  c.equipped = {};
  for (const slot of Object.keys(eq)) {   // slot = hero id or 'hero@look' (per-look costumes); the costume must fit the slot's look
    const at = slot.indexOf('@'), h = at > 0 ? slot.slice(0, at) : slot, lk = at > 0 ? slot.slice(at + 1) : (lookIds(h).length ? 'default' : null);
    const sk = eq[slot];
    if (typeof sk !== 'string' || !c.owned.includes(costumeKey(h, sk)) || !isCostumeSkin(h, sk)) continue;
    if (lk != null && !lookIds(h).includes(lk)) continue;
    if (lookFits(h, sk, lk) && equipSlot(h, costumeLook(h, sk)) === slot) c.equipped[slot] = sk;
  }
  c.tip = typeof c.tip === 'string' ? c.tip : '';
  c.bought = (Array.isArray(c.bought) ? c.bought : []).filter((r) => r && typeof r.key === 'string').slice(-200);
  return c;
}
/** Costume skin id this adventurer wears on a hero, or null (base look). `look` = the hero's look to ask for (default:
 *  the adventurer's chosen look, profile.looks); a hero with looks keeps one costume per look. Read-only (no repair). */
export function equippedSkin(p, hero, look) {
  const c = p && p.costumes;
  const lk = lookIds(hero).length ? (look || profileLook(p, hero)) : null;
  const s = c && c.equipped && typeof c.equipped === 'object' ? c.equipped[equipSlot(hero, lk)] : null;
  if (!s || typeof s !== 'string' || !isCostumeSkin(hero, s) || !lookFits(hero, s, lk)) return null;
  return Array.isArray(c.owned) && c.owned.includes(costumeKey(hero, s)) ? s : null;
}

// ------------------------------------------------------------------ Pip the Stylist (NPC3: camp service NPC)
export const PIP = { id: 'pip', name: 'Pip', nameTh: 'พิป', title: 'Stylist', color: '#e0503a' };
/** Art (props/npc_pip_0..2 = idle, presenting the red cape with a wink, waving). `has` set by the scenes (assets.has). */
export const PIP_ART = {
  base: 'props/npc_pip', placeholder: 'heroes/milo', has: null,
  sprite() { return !this.has || this.has(this.base + '_0') ? this.base : this.placeholder; },
};
/**
 * Pip's friendship perks (index = level 0..4; levels + gifts in data/town_npcs.js 'pip').
 *   disc      costume price discount (every currency, at least 1)
 *   back      Star Tokens back on every costume bought
 *   tip       Daily Style Tip: Gold Tokens once per local day (Fashion Shop)
 *   exclusive bond-only costumes can be bought
 */
export const PIP_PERKS = [
  { disc: 0, back: 0, tip: 0, exclusive: false },
  { disc: 0.05, back: 0, tip: 0, exclusive: false },
  { disc: 0.10, back: 5, tip: 0, exclusive: false },
  { disc: 0.15, back: 5, tip: 20, exclusive: false },
  { disc: 0.20, back: 10, tip: 30, exclusive: true },
];
export const PIP_PERK_TEXT = [
  'No fashion perk yet',
  'Fashion: costumes -5%',
  'Costumes -10%  ·  +5 Star back per costume',
  'Costumes -15%  ·  +5 Star back  ·  Daily Style Tip +20 Gold',
  'Costumes -20%  ·  +10 Star back  ·  Tip +30 Gold  ·  Exclusive costumes',
];
export function pipPerkOf(p) {
  const lv = Math.max(0, Math.min(PIP_PERKS.length - 1, Math.floor(+(p && p.town && p.town.pip && p.town.pip.lv) || 0)));
  return Object.assign({ lv }, PIP_PERKS[lv]);
}

// ------------------------------------------------------------------ speech (Thai: src/i18n/th_costumes.js)
export const PIP_GREET_LINES = [
  'Welcome to the boutique! Let us find your look.',
  'Oh, hello! That outfit is cute, but I have something cuter.',
  'Step right up! Mirror is polished, capes are pressed.',
  'Hi hi! Want to try something on? Trying is free!',
];
export const PIP_FRIEND_LINES = [
  '{name}! My favourite model is back!',
  'I saved the best hanger for you, {name}.',
  'There you are, {name}! The mirror missed you.',
];
export const PIP_IDLE_LINES = [
  'This one is SO you. Trust me.',
  'A good cape fixes a bad day.',
  'Fashion tip: match your boots to your courage.',
  'Every hero deserves a second outfit.',
  'Mirror, mirror... yes, still fabulous.',
  'I steam every cape twice. Wrinkles are the real monsters.',
];
export const PIP_TALK_LINES = [
  'I once styled a goblin. He looked great, but he ate the hat.',
  'Misa says books are the best outfit for the mind. I say why not both?',
  'The red cape on my hanger? Nobody can pull it off. Yet.',
  'Pockets are the most important part of any adventure coat.',
  'I measure with my eyes. Never wrong! Well, almost never.',
  'Friends of the boutique get the best prices. Pinky promise!',
  'Sparkles are free with every purchase. Well, the feeling of sparkles.',
];
export const PIP_BUY_LINES = [
  'This one is SO you! Wear it with pride!',
  'Stunning! The camp will not stop staring.',
  'Ooh, look at you! A brand new hero!',
];
export const PIP_EQUIP_LINES = [
  'Perfect fit! Go show the camp!',
  'Now THAT is a look.',
  'Twirl for me! ...Beautiful.',
];
export const PIP_DEFAULT_LINES = [
  'Back to the classic. Still looking good!',
  'The original look. A true legend never goes out of style.',
];
export const PIP_SHORT_LINES = [
  'Hmm, a few more tokens and it is yours!',
  'Not quite enough yet. Come back after an adventure!',
];
export const PIP_OWNED_LINES = ['You already own this one! Check your wardrobe.'];
export const PIP_NEED_HERO_LINES = ['You need that hero first. Misa has the books!'];
export const PIP_EXCLUSIVE_LINES = ['That one is for my best friends only. Bring me nice fabrics!'];
export const PIP_TRY_LINES = ['Ooh! Take a look in the mirror.', 'Try it, spin it, love it!'];
export const PIP_TIP_LINES = ['A little style tip, with a little something inside. Gold Tokens!', 'Daily tip: look good, feel good. Here, for you!'];
