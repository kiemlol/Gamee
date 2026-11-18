// Gacha in the real game: the server pays and rolls (server/online.mjs POST /api/gacha/*), this only shows the result and gives the generals. Same answer shape as gachaPull / gachaExchange in game/gacha.js.
import { api, online } from './online.js';
import { syncNow } from './cloud_save.js';
import { grantCopy } from './profile.js';
import { gachaState } from './gacha.js';
import { markGacha, syncGachaMarks } from './market_heroes.js';   // gacha generals may be sold in the market (bug 2026-11-06: the online pull never marked them)

const bad = (r) => ({ ok: false, reason: r.data && r.data.reason, msg: r.offline ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง' : r.error || 'ทำไม่สำเร็จ' });
function take(p, data) { p.stars = data.stars; Object.assign(gachaState(p), data.gacha); if (data.gachaGot) syncGachaMarks(p, data.gachaGot); }
/** -> {ok, msg?, res, silver, cost, price, test} */
export async function pullOnServer(game, p, n) {
  await syncNow(game);
  const nonce = `${online.user ? online.user.id : ''}.${Date.now().toString(36)}.${Math.floor(Math.random() * 1e9).toString(36)}`;
  let r = await api('/api/gacha/pull', { body: { pid: p.id, n, nonce } });
  for (let i = 0; i < 2 && r.offline; i++) { await new Promise((ok) => setTimeout(ok, 1200)); r = await api('/api/gacha/pull', { body: { pid: p.id, n, nonce } }); }   // the same nonce: never charged twice
  if (!r.ok) return bad(r);
  // This independent server returns the already-updated profile. Applying the
  // grants again here would duplicate generals and reroll their owned traits.
  if (r.data.profile) Object.assign(p, r.data.profile);
  take(p, r.data);
  if (!r.data.profile) for (const x of r.data.res) if (x.kind === 'hero') { const g = grantCopy(p, x.id); x.isNew = !!(g && g.ok && !g.copy); x.copy = !!(g && g.copy); x.count = g && g.count; if (g && g.ok) markGacha(p, g.copy ? g.id : x.id); }
  gachaState(p).testCleanDone = true;
  if (game.persist) game.persist();
  return { ok: true, res: r.data.res, silver: 0, cost: r.data.cost, price: r.data.price, test: false };
}
/** A trait reroll on the server. -> {ok, msg?, id} */
export async function rerollOnServer(game, p, hero, slot, traitsOf) {
  await syncNow(game);
  const r = await api('/api/trait/reroll', { body: { pid: p.id, hero, slot } });
  if (!r.ok) return bad(r);
  p.stars = r.data.stars;
  const t = traitsOf(p, hero); if (t) { t.background = r.data.traits.background; t.personality = r.data.traits.personality.slice(); }
  return { ok: true, id: r.data.id };
}
/** -> {ok, msg?, copy, count} */
export async function exchangeOnServer(game, p, tier, id) {
  await syncNow(game);
  const r = await api('/api/gacha/exchange', { body: { pid: p.id, tier, id } });
  if (!r.ok) return bad(r);
  const g = r.data.profile ? { ok: true, copy: r.data.copy, count: r.data.count } : grantCopy(p, id);
  if (!g || !g.ok) return { ok: false, msg: 'แลกไม่สำเร็จ' };
  if (r.data.profile) Object.assign(p, r.data.profile);
  else markGacha(p, g.copy ? g.id : id);   // a ticket exchange is the gacha too
  take(p, r.data);
  if (game.persist) game.persist();
  return { ok: true, copy: !!g.copy, count: g.count };
}
