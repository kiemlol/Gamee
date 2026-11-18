import { MAIL_ATTACH_MAX, STACK_SEND_MAX, tradeableId, tradeableGear } from '../dist/src/data/trade.js';
import { inventoryOf, removeAt, removeId, countOf, equippedMap } from '../dist/src/game/inventory.js';

const wire = (item) => item.base ? { base: item.base, slot: item.slot, rarity: item.rarity, stats: { ...item.stats }, ...(item.plus > 0 ? { plus: item.plus } : {}), ...(item.opts?.length ? { opts: item.opts } : {}) } : { id: item.id, n: item.n };
const stable = (value) => JSON.stringify(value, function (_, item) { return item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item; });

/** Validate the saved escrow or debit canonical owned inventory for one player letter. */
export function prepareMailAttachments({ save, pid, nonce, items }) {
  const next = structuredClone(save), p = next.profiles?.find((profile) => profile.id === pid);
  if (!p) throw new Error('Saved adventurer not found');
  if (!Array.isArray(items) || items.length > MAIL_ATTACH_MAX) throw new Error(`Up to ${MAIL_ATTACH_MAX} attachments per letter`);
  const wanted = items.map((item) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid attachment');
    if (item.base) { if (!tradeableGear(item)) throw new Error('That equipment cannot be sent'); return wire(item); }
    if (!tradeableId(item.id) || !Number.isInteger(item.n) || item.n < 1 || item.n > STACK_SEND_MAX) throw new Error('That stack cannot be sent');
    return { id: item.id, n: item.n };
  });
  const escrow = p.mailOutbox?.find((item) => item.nonce === nonce);
  if (escrow) {
    const actual = (escrow.items || []).map(wire);
    if (stable(actual) !== stable(wanted)) throw new Error('Attachments do not match this saved letter escrow');
    p.mailOutbox = p.mailOutbox.filter((item) => item.nonce !== nonce);
    return { save: next, items: actual };
  }
  const attached = [];
  for (const item of wanted) {
    if (item.base) {
      const inventory = inventoryOf(p), equipped = equippedMap(p);
      const index = inventory.equipment.findIndex((entry) => !equipped.has(entry.uid) && tradeableGear(entry) && stable(wire(entry)) === stable(item));
      if (index < 0) throw new Error('Equipment is missing, equipped, or differs from your saved bag');
      const canonical = wire(inventory.equipment[index]); removeAt(null, p, 'equipment', index, 1); attached.push(canonical);
    } else {
      if (countOf(p, item.id) < item.n) throw new Error('Your saved bag does not contain that many items');
      removeId(null, p, item.id, item.n); attached.push(item);
    }
  }
  return { save: next, items: attached };
}
