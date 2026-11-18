// What may travel as a PLAYER MAIL attachment (shared by the client picker / escrow in game/online.js and the server
// check in server/online.mjs). Pure + Node-safe.
//   allowed:  unequipped equipment (the whole piece: base, +upgrade level, forge options; NEW flags / uid are not sent),
//             consumable and material stacks (one stack = one slot, 1-999).
//   never:    equipped gear (the client only offers bag pieces), Mythic content, currencies (Star Tokens, Gold Tokens /
//             gold - Silver Tokens are not items at all), Star Shards (they turn into Star Tokens), Battle Pass XP tickets
//             (Battle Pass bound), account-bound consumables (ATpower potions & co, as on the Central Market).
//             Gold Tokens are not attachable in v1 (items only).
import { EQUIPMENT, CONSUMABLES, MATERIALS, STAR_ID, GOLD_ID, isMythicContent } from './items.js';

export const MAIL_ATTACH_MAX = 5;          // slots per letter (a stack counts as 1)
export const MAIL_ATTACH_PER_DAY = 50;     // attached slots per sender per 24 h
export const STACK_SEND_MAX = 999;
export const NO_TRADE = new Set(['star_shard', 'bp_xp_ticket', 'bp_xp_ticket_gold']);
/** Account-bound consumable uses (same list as the Central Market, data/market.js BOUND_USES): ATpower / Stamina items,
 *  currencies in disguise, Battle Pass, rename. */
export const BOUND_USES = new Set(['stamina', 'atpower', 'stars', 'shard', 'feathers', 'bpxp', 'rename', 'gold']);

/** A stack id that may be attached (consumables / materials only). */
export function tradeableId(id) {
  if (typeof id !== 'string' || !id || id === STAR_ID || id === GOLD_ID || NO_TRADE.has(id) || isMythicContent(id)) return false;
  const has = (o) => Object.prototype.hasOwnProperty.call(o, id);
  if (has(CONSUMABLES)) return !BOUND_USES.has(CONSUMABLES[id].use);
  return has(MATERIALS);   // known stacks only
}
/** An equipment instance that may be attached (equipped state is checked by the caller). */
export function tradeableGear(e) {
  const d = e && typeof e.base === 'string' && Object.prototype.hasOwnProperty.call(EQUIPMENT, e.base) ? EQUIPMENT[e.base] : null;
  return !!d && !d.mythic && !isMythicContent(e.base);
}
export function tradeableEntry(e) { return !!e && (e.base ? tradeableGear(e) : tradeableId(e.id)); }
