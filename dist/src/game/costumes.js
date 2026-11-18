// COSTUME logic (data/costumes.js; Fashion Shop overlay scenes/fashion.js; Pip's camp station scenes/hub_fashion.js).
// Pure + Node-safe (assets is a plain object in Node). Save: profile.costumes (data/costumes.js costumeState).
//   shopList(p, opts)            costume cards for the shop: data-driven from SKINS, rules from COSTUME_CONFIG (overrides)
//   priceOf(p, c)                {cost, base, currency, disc} after Pip's friendship discount
//   costumeStatus(game, p, c)    'owned' | 'exclusive' | 'offsale' | 'short' | 'buy'   (any hero: no 'needhero' since 2026-10-21)
//   canWearNow(p, c)             owns the hero / job + has the costume's look (else it waits in the wardrobe)
//   buyCostume(game, p, key)     -> {ok, reason, msg, cost, currency, back}   (pays once; owned costumes are never re-bought)
//   equipCostume(game, p, hero, skin|'default', look?)  -> {ok, msg, look, other}   (saved per adventurer + per look; applied at once)
//   wardrobeOf(p, hero, look?)   ['default', ...owned costume skins that fit the look] in shop order
//   PER-LOOK (data/costumes.js costumeLook): a costume of a main-job look (ARCHER huntress 'f' ...) is worn only with that
//   look; equipping it stores it in that look's slot (other = true when the adventurer currently has the other look).
//   applyCostumes(game, locked)  push the active adventurer's equipped costumes into assets.skinMap (every screen)
//   claimTip(game, p, now)       Pip's Daily Style Tip perk (Gold Tokens once per local day)
import { assets } from '../core/assets.js';
import { HEROES } from '../data/heroes.js';
import { SKINS, skinMap } from '../data/skins.js';
import {
  costumeList, costumeRule, costumeKey, splitKey, costumeState, equippedSkin, isCostumeSkin, pipPerkOf, COSTUME_CURRENCIES,
  costumeLook, profileLook, equipSlot, lookFits, REMOVED_COSTUMES,
} from '../data/costumes.js';
import { addMail, MAIL_FROM_CAMP } from './mail.js';
import { activeProfile, heroUnlocked, addStars, addGold } from './profile.js';
import { applyLooks, lookHeroes, LOOK_HOOKS } from './looks.js';

const int = (v) => Math.max(0, Math.floor(+v || 0));
const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const persist = (game) => { if (game && game.persist) game.persist(); };

// ------------------------------------------------------------------ wallet (sun = profile.gold, star = profile.stars, moon = save.feathers)
export function walletOf(game, p, cur) {
  if (cur === 'sun') return int(p && p.gold);
  if (cur === 'star') return int(p && p.stars);
  return int(game && game.save && game.save.feathers);
}
function spend(game, p, cur, n) {
  n = int(n);
  if (walletOf(game, p, cur) < n) return false;
  if (cur === 'sun') p.gold = int(p.gold) - n;
  else if (cur === 'star') p.stars = int(p.stars) - n;
  else game.save.feathers = int(game.save.feathers) - n;
  return true;
}

// ------------------------------------------------------------------ catalog
/** Every costume with its live rules (incl. off-sale ones), sorted by order. */
export function allCostumes() {
  return costumeList().map((c) => Object.assign({}, c, { rule: costumeRule(c) })).sort((a, b) => a.rule.order - b.rule.order || a.key.localeCompare(b.key));
}
/**
 * Cards for the SHOP tab. opts.all = also costumes of heroes this adventurer does not own (shown "Need hero").
 * Off-sale costumes are hidden unless already owned.
 */
// user 2026-10-21 ("ในร้านชุดให้วางขายทุกชุด ไม่จำเป็นต้องมีฮีโร่นั้นๆ"): EVERY costume is listed and sold, owned hero or not (handy
// before / after a CHANGE JOB, game/job_change.js). A costume of a hero / look the adventurer does not have now is kept
// in the wardrobe until they do (canWearNow); equipCostume refuses it meanwhile. opts is kept for old callers.
export function shopList(p, opts = {}) {
  void opts;
  const st = costumeState(p);
  return allCostumes().filter((c) => c.rule.onSale || st.owned.includes(c.key));
}
/** Can the adventurer wear this costume right now (owns the hero / job AND has the costume's look)? */
export function canWearNow(p, c) { return !!c && heroUnlocked(p, c.hero) && fitsLook(p, c); }
export function isOwned(p, key) { return costumeState(p).owned.includes(key); }
/** Price after Pip's discount. */
export function priceOf(p, c) {
  const r = c.rule || costumeRule(c), disc = pipPerkOf(p).disc || 0;
  const base = int(r.price), cost = disc > 0 && base > 0 ? Math.max(1, Math.round(base * (1 - disc))) : base;
  return { cost, base, currency: COSTUME_CURRENCIES[r.currency] ? r.currency : 'star', disc };
}
export function costumeStatus(game, p, c) {
  if (isOwned(p, c.key)) return 'owned';
  const r = c.rule || costumeRule(c);
  if (!r.onSale) return 'offsale';
  if (r.bondOnly && !pipPerkOf(p).exclusive) return 'exclusive';
  const pr = priceOf(p, c);
  return walletOf(game, p, pr.currency) < pr.cost ? 'short' : 'buy';
}
export function buyCostume(game, p, key) {
  const c = allCostumes().find((x) => x.key === key);
  if (!p || !c) return { ok: false, reason: 'none', msg: 'No such costume.' };
  const s = costumeStatus(game, p, c), pr = priceOf(p, c);
  if (s === 'owned') return { ok: false, reason: 'owned', msg: 'You already own this costume.' };
  if (s === 'offsale') return { ok: false, reason: 'offsale', msg: 'This costume is not for sale right now.' };
  if (s === 'exclusive') return { ok: false, reason: 'exclusive', msg: 'Exclusive: reach Pip Friendship Lv 4 first.' };
  if (!spend(game, p, pr.currency, pr.cost)) return { ok: false, reason: 'tokens', msg: `Not enough ${COSTUME_CURRENCIES[pr.currency].name} (${pr.cost} needed).`, cost: pr.cost, currency: pr.currency };
  const st = costumeState(p);
  st.owned.push(c.key);
  st.bought.push({ key: c.key, cost: pr.cost, cur: pr.currency, at: Date.now() });
  const back = pipPerkOf(p).back || 0;
  if (back > 0) addStars(p, back);
  persist(game);
  return { ok: true, reason: 'bought', msg: `${c.name} is yours!`, cost: pr.cost, currency: pr.currency, back, costume: c };
}

// ------------------------------------------------------------------ wardrobe
/** Skins this adventurer can wear on a hero with a look (default: the chosen look): 'default' (the look's own base art)
 *  first, then owned costumes OF THAT LOOK in shop order. */
export function wardrobeOf(p, hero, look) {
  const st = costumeState(p), lk = look || profileLook(p, hero);
  return ['default'].concat(allCostumes().filter((c) => c.hero === hero && st.owned.includes(c.key) && lookFits(hero, c.skin, lk)).map((c) => c.skin));
}
/** Does a costume fit the look this adventurer has chosen for its hero (always true for heroes without looks)? */
export function fitsLook(p, c) { return !!c && lookFits(c.hero, c.skin, profileLook(p, c.hero)); }
/** Owned heroes that have at least one costume in the game (owned or not), costume owners first. */
export function wardrobeHeroes(p) {
  const st = costumeState(p), heroes = [...new Set(allCostumes().map((c) => c.hero))].filter((h) => heroUnlocked(p, h));
  const has = (h) => st.owned.some((k) => splitKey(k)[0] === h);
  return heroes.sort((a, b) => (has(b) ? 1 : 0) - (has(a) ? 1 : 0));
}
export function equipCostume(game, p, hero, skin, look) {
  if (!p || !HEROES[hero]) return { ok: false, msg: 'No such hero.' };
  const st = costumeState(p), cur = profileLook(p, hero);
  if (!skin || skin === 'default') {
    const lk = look || cur;
    delete st.equipped[equipSlot(hero, lk)]; persist(game); applyCostumes(game);
    return { ok: true, skin: 'default', look: lk, msg: 'Back to the original look.' };
  }
  if (!isCostumeSkin(hero, skin)) return { ok: false, msg: 'No such costume.' };
  if (!st.owned.includes(costumeKey(hero, skin))) return { ok: false, msg: 'Buy this costume first.' };
  if (!heroUnlocked(p, hero)) return { ok: false, reason: 'needhero', msg: 'Kept in your wardrobe: wear it once you have that job.' };
  const lk = costumeLook(hero, skin);   // per-look costume: stored in ITS look's slot
  st.equipped[equipSlot(hero, lk)] = skin;
  persist(game);
  applyCostumes(game);
  const other = lk != null && lk !== cur;
  return { ok: true, skin, look: lk, other, msg: other ? (lk === 'f' ? 'Saved for the girl look: switch looks in the Heroes tent.' : 'Saved for the boy look: switch looks in the Heroes tent.') : 'Costume on!' };
}
export { equippedSkin };

/**
 * Push the active adventurer's equipped costumes into assets.skinMap (camp, lobby, Heroes tent, portraits...). Main-job
 * looks are applied first (game/looks.js applyLooks); a hero with no costume on goes back to its base map entry (data/
 * skins.js ACTIVE_SKINS) or its look. `locked` = heroes previewed with ?skin=hero:id (main.js; never overwritten).
 */
export const SKIN_LOCKED = new Set();
const BASE = skinMap();
export function applyCostumes(game, locked = SKIN_LOCKED) {
  try { applyLooks(game); } catch (e) { /* cosmetic */ }
  const p = activeProfile(game), lh = lookHeroes();
  try { refundRemovedCostumes(game, p); } catch (e) { /* never block the looks */ }
  for (const h of Object.keys(SKINS)) {
    if (locked && locked.has(h)) continue;
    // a hero with looks: the look applyLooks just drew (profile or ?look= preview) picks that look's own costume
    const sk = equippedSkin(p, h, lh.includes(h) ? (assets.skinMap[h] || 'default') : undefined);
    if (sk) assets.skinMap[h] = sk;
    else if (!lookHeroes().includes(h)) assets.skinMap[h] = BASE[h];
  }
}

// ------------------------------------------------------------------ removed costumes (data/costumes.js REMOVED_COSTUMES)
/** Letter text (Thai: i18n/th_camp_ui.js). */
export const REFUND_TEXT = {
  title: 'Costume refund',
  body: 'The Classic costumes have left the Fashion Shop. Here are the tokens you paid for them. Thank you!',
};
/**
 * Pays back what this adventurer paid for costumes that left the game (profile.costumes.bought records of
 * REMOVED_COSTUMES), once per purchase (r.refunded). Gold / Star Tokens come as a Camp Post letter (claim in the
 * Mailbox); Silver Tokens (save.feathers) are added at once. Called by applyCostumes (boot + every scene).
 * Returns {n, sun, star, moon} or null when nothing was due.
 */
export function refundRemovedCostumes(game, p) {
  if (!p) return null;
  const st = costumeState(p), due = { sun: 0, star: 0, moon: 0 }, canMoon = !!(game && game.save);
  let n = 0;
  for (const r of st.bought) {
    if (r.refunded || !REMOVED_COSTUMES.has(r.key)) continue;
    const cur = COSTUME_CURRENCIES[r.cur] ? r.cur : 'star';
    if (cur === 'moon' && !canMoon) continue;   // paid when the save is at hand
    due[cur] += int(r.cost);
    r.refunded = 1;
    n++;
  }
  if (!n) return null;
  if (due.moon) game.save.feathers = int(game.save.feathers) + due.moon;
  addMail(p, { id: 'costume-refund-' + Date.now().toString(36), from: MAIL_FROM_CAMP, title: REFUND_TEXT.title, body: REFUND_TEXT.body, gold: due.sun, stars: due.star });
  persist(game);
  return Object.assign({ n }, due);
}

// ------------------------------------------------------------------ Pip's Daily Style Tip
export function canClaimTip(p, now = Date.now()) { return (pipPerkOf(p).tip || 0) > 0 && costumeState(p).tip !== dayKey(now); }
export function claimTip(game, p, now = Date.now()) {
  if (!canClaimTip(p, now)) return { ok: false, n: 0 };
  const n = pipPerkOf(p).tip;
  costumeState(p).tip = dayKey(now);
  addGold(p, n);
  persist(game);
  return { ok: true, n };
}

/** Debug / shots (?fashiondemo=1): Star + Gold Tokens and one costume of each owned costume hero. Once per adventurer. */
export function seedFashionDemo(game, p) {
  const st = costumeState(p);
  if (st.demo) return false;
  st.demo = 1;
  p.stars = Math.max(int(p.stars), 2400); p.gold = Math.max(int(p.gold), 5000);
  const has = (c) => st.owned.some((k) => { const [h, s] = splitKey(k); return h === c.hero && costumeLook(h, s) === c.look; });
  for (const c of allCostumes()) if (heroUnlocked(p, c.hero) && !has(c)) st.owned.push(c.key);   // one per hero (+ per look)
  persist(game);
  return true;
}

// switching a main-job look (Heroes tent / tutorial) puts that look's own equipped costume on at once
LOOK_HOOKS.push((game) => applyCostumes(game));
