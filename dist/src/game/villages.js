// VILLAGES (user 2026-10-31, the red circles of the war map: "ส่วนที่วงที่เป็นหมู่บ้าน ลองไปคิดระบบหน่อยให้มีอะไร"). Friendly places the army
// helps. Every village asks for 2 things a day (local day, the same for every adventurer):
//   'deliver'  hand over vDeliverN of one material it needs (taken from the bag)
//   'bandits'  clear a small Yellow Turban band near the village (a short march fight, vb_<village>; normal Stamina cost)
// A finished request pays vSilver Silver Tokens + vGoodwill goodwill + 1 of the village's own goods. Goodwill levels (V_LEVELS) unlock a
// DAILY GIFT of the village's goods (Lv 2: vGiftMats, Lv 3: +1, Lv 4-5: +2; Lv 5 adds a Tiger Fur) and Lv 3+ pays 20 % more silver.
// Each level up: a thank-you letter from the chief (game/mail.js) with a few goods. No Stamina, no Star Tokens anywhere here, and the
// fights drop nothing extra (the rewards are fixed, not drops). Save: profile.villages = {id: {gw, day, done: [bool, bool], giftDay}}.
import { GAME_RULES } from '../data/config.js';
import { countOf, removeId, addItem } from './inventory.js';
import { addMail } from './mail.js';
import { dayKey } from '../data/shop.js';

/** Village pins. map 'world' = bg/warmap (needs the new region open), 'zs' = the Zhongshan region map. want = goods it asks for,
 *  goods = what it gives (Yellow Turban materials the bag already knows: data/yt_items.js). */
export const VILLAGES = {
  // (the 2 world-map villages v_mill / v_paddy became capture points on 2026-11-01: game/war_points.js; old goodwill records of them are ignored)
  // Zhongshan (region zs, bg/region_2): 4 villages + 3 production places (kind 'mine' / 'kiln' / 'dye': they ask for supplies and send ore / pottery / dyed cloth)
  v_fishing: { id: 'v_fishing', map: 'zs', name: 'Fishing Village', th: 'หมู่บ้านชาวประมง', x: 0.19, y: 0.43, chief: 'ลุงชาวประมงเฉิน',
    landTh: 'หมู่บ้านริมแม่น้ำ ท่าเรือ เรือประมง และตาข่ายตากริมฝั่ง', want: ['straw_rope', 'wood_shaft', 'rough_leather'], goods: ['straw_rope', 'herb_pouch'] },
  v_market: { id: 'v_market', map: 'zs', type: 'market', name: 'Market Village', th: 'หมู่บ้านตลาดนัด', x: 0.475, y: 0.745, chief: 'นายตลาดซุน',
    landTh: 'ตลาดนัดของแคว้น พ่อค้าม้าเตียวสิเป๋ง (Zhang Shiping) แวะมาค้าม้าศึกที่นี่', want: ['yellow_cloth', 'talisman', 'clay_shard'], goods: ['yellow_cloth', 'talisman'] },
  v_ricefield: { id: 'v_ricefield', map: 'zs', name: 'Water Wheel Paddies', th: 'หมู่บ้านนาข้าวกังหันน้ำ', x: 0.265, y: 0.70, chief: 'ผู้ใหญ่บ้านหลี่',
    landTh: 'นาข้าวกับกังหันน้ำ ยุ้งฉางของเมืองอันฮี', want: ['rusty_iron', 'straw_rope', 'clay_shard'], goods: ['straw_rope', 'clay_shard'] },
  v_tea: { id: 'v_tea', map: 'zs', name: 'Tea Terrace Village', th: 'หมู่บ้านไร่ชา', x: 0.875, y: 0.72, chief: 'ยายจาง',
    landTh: 'ไร่ชาขั้นบันไดบนเนินตะวันออก ชาหอมที่สุดในแคว้น', want: ['herb_pouch', 'talisman', 'wood_shaft'], goods: ['herb_pouch', 'talisman'] },
  p_mine: { id: 'p_mine', map: 'zs', type: 'mine', kind: 'mine', name: 'Anxi Iron Mine', th: 'เหมืองเหล็กอันฮี', x: 0.22, y: 0.155, chief: 'นายช่างเหมืองหวัง', chiefTitle: 'หัวหน้าเหมือง',
    landTh: 'เหมืองเหล็กในหน้าผา ส่งเสบียงให้แล้วเหมืองจะส่งเหล็กมาให้ทุกวัน', want: ['wood_shaft', 'gunpowder', 'straw_rope'], goods: ['rusty_iron', 'rusty_iron', 'halberd_shard'] },
  p_kiln: { id: 'p_kiln', map: 'zs', type: 'forge', kind: 'kiln', name: 'Pottery Kiln Yard', th: 'ลานเตาเผาเครื่องปั้น', x: 0.835, y: 0.18, chief: 'ช่างปั้นเฒ่าโจว', chiefTitle: 'หัวหน้าช่างปั้น',
    landTh: 'ลานเตาเผาไหโอ่งของแคว้น ส่งฟืนและเสบียงให้แล้วจะส่งเครื่องปั้นดินเผามาให้ทุกวัน', want: ['wood_shaft', 'straw_rope', 'rusty_iron'], goods: ['clay_shard', 'clay_shard', 'straw_rope'] },
  p_dye: { id: 'p_dye', map: 'zs', type: 'mill', kind: 'dye', name: 'Salt & Dye Works', th: 'โรงเกลือและย้อมผ้า', x: 0.51, y: 0.19, chief: 'นายช่างย้อมหลิน', chiefTitle: 'หัวหน้าโรงย้อม',
    landTh: 'บ่อเกลือและลานตากผ้าย้อมสี ส่งเสบียงให้แล้วจะส่งผ้าย้อมมาให้ทุกวัน', want: ['herb_pouch', 'clay_shard', 'rough_leather'], goods: ['yellow_cloth', 'yellow_cloth', 'talisman'] },
};
export const V_ORDER = Object.keys(VILLAGES);
/** Pin ribbon / panel word of a place: village, mine or lumber camp. */
const PLACE_WORD = { mine: 'เหมือง', kiln: 'เตาเผา', dye: 'โรงย้อม' };
export const placeWord = (V) => (V && PLACE_WORD[V.kind]) || 'หมู่บ้าน';
/** Goodwill needed for Lv 1..5. */
export const V_LEVELS = [0, 30, 80, 150, 250];
export const V_MAX = V_LEVELS.length;
export const V_PERKS = ['ชาวบ้านเริ่มรู้จักกองทัพเรา', 'ของขวัญรายวันทุกวัน', 'ของขวัญเพิ่ม · Silver จากคำขอ +20%', 'ของขวัญรายวันเพิ่มอีก', 'ของขวัญ + ขนเสือ 1 ทุกวัน'];
const RARE_GIFT = 'tiger_fur';

const num = (v, lo, hi, d) => { v = Math.floor(+v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
export function vRules(R = GAME_RULES) { return { silver: num(R.vSilver, 0, 9999, 30), goodwill: num(R.vGoodwill, 0, 100, 10), giftMats: num(R.vGiftMats, 0, 20, 2), deliverN: num(R.vDeliverN, 1, 20, 3) }; }
export function vLevel(gw) { let lv = 1; for (let i = 0; i < V_LEVELS.length; i++) if (gw >= V_LEVELS[i]) lv = i + 1; return lv; }
/** Progress inside the level: {lv, cur, need (0 at max)}. */
export function vProgress(gw) { const lv = vLevel(gw); return { lv, cur: gw - V_LEVELS[lv - 1], need: lv >= V_MAX ? 0 : V_LEVELS[lv] - V_LEVELS[lv - 1] }; }

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** One village's record (repaired; the done flags reset on a new local day). */
export function villageOf(p, id, now = Date.now()) {
  if (!p || !VILLAGES[id]) return null;
  if (!p.villages || typeof p.villages !== 'object' || Array.isArray(p.villages)) p.villages = {};
  let v = p.villages[id];
  if (!v || typeof v !== 'object' || Array.isArray(v)) v = p.villages[id] = {};
  v.gw = Math.max(0, Math.floor(+v.gw || 0));
  if (typeof v.giftDay !== 'string') v.giftDay = '';
  const d = dayKey(now);
  if (v.day !== d || !Array.isArray(v.done)) { v.day = d; v.done = [false, false]; }
  return v;
}
/** Today's 2 requests: [{kind: 'deliver', item, n}, {kind: 'bandits'}] (seeded by village + day). */
export function requestsOf(id, now = Date.now(), R = vRules()) {
  const V = VILLAGES[id]; if (!V) return [];
  const item = V.want[hash(id + dayKey(now)) % V.want.length];
  return [{ kind: 'deliver', item, n: R.deliverN }, { kind: 'bandits' }];
}
/** Silver of one request at this goodwill (Lv 3+: +20 %). */
export const requestSilver = (gw, R = vRules()) => Math.round(R.silver * (vLevel(gw) >= 3 ? 1.2 : 1));

/** Pay one finished request: silver, goodwill (a level up sends the chief's letter), 1 of the village's goods. -> {silver, gw, item, lvUp} */
function payRequest(game, p, id, k, now) {
  const V = VILLAGES[id], v = villageOf(p, id, now), R = vRules(), lv0 = vLevel(v.gw);
  const silver = requestSilver(v.gw, R);
  v.done[k] = true; v.gw += R.goodwill;
  if (game && game.save) game.save.feathers = (+game.save.feathers || 0) + silver;
  const item = V.goods[(hash(id + v.day) + k) % V.goods.length];
  addItem(game, p, { id: item, n: 1 });
  const lv = vLevel(v.gw);
  if (lv > lv0) addMail(p, { from: `${V.chief} (${V.th})`, title: `${V.th}: ความสัมพันธ์ Lv ${lv}`,
    body: `ขอบใจท่านแม่ทัพมากที่ช่วยหมู่บ้านเรา ชาวบ้านทุกคนจำน้ำใจนี้ได้\nตอนนี้เราสนิทกันขึ้นแล้ว (Lv ${lv}: ${V_PERKS[lv - 1]}) ของเล็กน้อยนี้รับไว้ด้วยนะ`,
    items: [{ id: V.goods[0], n: 2 + lv }], at: now });
  if (game && game.persist) game.persist();
  return { silver, gw: R.goodwill, item, lvUp: lv > lv0 ? lv : 0 };
}
/** Hand over the goods of today's delivery request. -> {ok, err?, ...payRequest} */
export function deliverRequest(game, p, id, now = Date.now()) {
  const v = villageOf(p, id, now); if (!v) return { ok: false, err: 'unknown' };
  if (v.done[0]) return { ok: false, err: 'done' };
  const q = requestsOf(id, now)[0];
  if (countOf(p, q.item) < q.n) return { ok: false, err: 'missing', have: countOf(p, q.item), need: q.n, item: q.item };
  removeId(game, p, q.item, q.n);
  return Object.assign({ ok: true }, payRequest(game, p, id, 0, now));
}
/** The bandit fight of today was won (game/wp_play.js level onWin). */
export function banditsCleared(game, p, id, now = Date.now()) {
  const v = villageOf(p, id, now); if (!v || v.done[1]) return { ok: false, err: 'done' };
  return Object.assign({ ok: true }, payRequest(game, p, id, 1, now));
}
/** Today's gift (goodwill Lv 2+): [{id, n}] or [] (Lv 1 / already taken). */
export function giftOf(p, id, now = Date.now(), R = vRules()) {
  const V = VILLAGES[id], v = villageOf(p, id, now); if (!v) return [];
  const lv = vLevel(v.gw); if (lv < 2 || v.giftDay === dayKey(now)) return [];
  const n = R.giftMats + (lv >= 4 ? 2 : lv >= 3 ? 1 : 0), out = [];
  if (n > 0) out.push({ id: V.kind ? V.goods[0] : V.goods[hash(id + dayKey(now) + 'g') % V.goods.length], n });   // production places always send their own goods (ore / pottery / dyed cloth)
  if (lv >= 5) out.push({ id: RARE_GIFT, n: 1 });
  return out;
}
export function claimGift(game, p, id, now = Date.now()) {
  const list = giftOf(p, id, now); if (!list.length) return [];
  villageOf(p, id, now).giftDay = dayKey(now);
  for (const e of list) addItem(game, p, e);
  if (game && game.persist) game.persist();
  return list;
}
