// Hero LOOKS (main jobs): one playable hero id with several looks the player picks per profile (HEROES.<id>.looks,
// e.g. the Swordman boy 'default' / girl 'f'). A look is a costume set of the skin system (data/skins.js SKINS:
// heroes/skins/<id>_<look>_0..3 + anim/<id>_<look>/walk_N), applied through assets.skinMap, so every screen uses it.
// The choice lives in profile.looks {heroId: lookId}; ?look=swordman:f (or params.look) previews one.
//   lookOf(profile, heroId) -> look id      setLook(game, heroId, lookId)      applyLooks(game)   (main.js: on every scene)
//   lookOfSkin(heroId, skin) / currentLook(heroId): the look a drawn skin belongs to (a per-look COSTUME, e.g. ARCHER
//   'f_blossom', is the huntress look 'f': data/costumes.js costumeLook). LOOK_HOOKS run after setLook (game/costumes.js
//   re-applies that look's own equipped costume).
import { assets } from '../core/assets.js';
import { HEROES } from '../data/heroes.js';
import { activeProfile } from './profile.js';
import { SKINS } from '../data/skins.js';

/** Hero ids that have a look choice. */
export function lookHeroes() { return Object.keys(HEROES).filter((id) => Array.isArray(HEROES[id].looks) && HEROES[id].looks.length > 1); }
/** The look list of a hero ([] when it has no choice). */
export function looksOf(heroId) { const h = HEROES[heroId]; return (h && Array.isArray(h.looks)) ? h.looks : []; }
const valid = (heroId, id) => looksOf(heroId).some((l) => l.id === id);
function paramLooks(game) {
  const out = {}, raw = game && game.params && game.params.look;
  if (raw) for (const pair of String(raw).split(',')) { const [h, k] = pair.split(':'); if (h && k) out[h] = k; }
  return out;
}
/** Look id of a hero for a profile ('default' when unset / unknown). */
export function lookOf(profile, heroId) {
  const id = profile && profile.looks && profile.looks[heroId];
  return id && valid(heroId, id) ? id : 'default';
}
/** Push the active profile's looks into assets.skinMap (URL / params override). */
export function applyLooks(game) {
  const p = activeProfile(game), over = paramLooks(game);
  for (const hid of lookHeroes()) {
    const id = over[hid] && valid(hid, over[hid]) ? over[hid] : lookOf(p, hid);
    assets.skinMap[hid] = id === 'default' ? undefined : id;
  }
}
/** The look a skin id belongs to: a look id itself, a per-look costume's `look` (SKINS), else 'default'. */
export function lookOfSkin(heroId, skin) {
  if (!skin || skin === 'default') return 'default';
  if (valid(heroId, skin)) return skin;
  const s = Array.isArray(SKINS[heroId]) ? SKINS[heroId].find((x) => x.id === skin) : null;
  const lk = s && typeof s.look === 'string' ? (s.look === 'm' ? 'default' : s.look) : 'default';
  return valid(heroId, lk) ? lk : 'default';
}
/** The look drawn right now for a hero (assets.skinMap: a look, a per-look costume or the base). */
export function currentLook(heroId) { return lookOfSkin(heroId, assets.skinMap[heroId]); }
/** Callbacks (game) run after setLook (game/costumes.js: the new look's own equipped costume goes on). */
export const LOOK_HOOKS = [];
/** Choose a look for the active profile (saved) and apply it at once. Returns the look id. */
export function setLook(game, heroId, lookId) {
  const p = activeProfile(game);
  if (!valid(heroId, lookId)) return null;
  if (p) { p.looks = Object.assign({}, p.looks || {}, { [heroId]: lookId }); if (game.persist) game.persist(); }
  if (game.params && game.params.look) game.params.look = String(game.params.look).split(',').filter((x) => x.split(':')[0] !== heroId).join(',');
  applyLooks(game);
  for (const f of LOOK_HOOKS) { try { f(game); } catch (e) { /* cosmetic */ } }
  return lookId;
}
/** Next look in the list (wraps). */
export function nextLook(heroId, cur) {
  const L = looksOf(heroId);
  if (!L.length) return 'default';
  const i = L.findIndex((l) => l.id === cur);
  return L[(i + 1) % L.length].id;
}
