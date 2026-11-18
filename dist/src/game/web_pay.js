// WEB TOP-UPS WITH STRIPE (user 2026-11-14: "สำหรับหน้าเว็บเท่านั้น ไม่เกี่ยวกับมือถือ").
// Browser only. Inside the Android app the store keeps using game/play_billing.js (Google Play), which Google requires there.
// Flow: the server opens a Stripe Checkout Session (server/stripe_pay.mjs; the price lives on the SERVER, never here), the
// browser goes to Stripe, pays, and comes back to /?pay=ok&sid=<session>. claimOnReturn() then asks the server to check that
// session with Stripe and pay the pack once. Nothing here gives anything by itself: it only shows what the server answered.
// A payment whose claim never went through (tab closed, no signal) is picked up again by the sid kept in localStorage.
import { api, online } from './online.js';
import { activeProfile } from './profile.js';
import { bpOf } from '../data/battlepass.js';
import { fetchServerMail } from './mail.js';
import { STORE_PACKS } from '../data/store.js';

const KEEP = 'samkok.pay.sid';   // the session we are waiting to claim (survives the trip to Stripe and back)

/** In a browser (not the Capacitor Android app). */
export function webPayReady() {
  try { const C = globalThis.Capacitor; if (C && C.isNativePlatform && C.isNativePlatform()) return false; } catch (e) { /* plain browser */ }
  return typeof globalThis.fetch === 'function' && typeof location !== 'undefined';
}

function keep(sid) { try { if (sid) localStorage.setItem(KEEP, sid); else localStorage.removeItem(KEEP); } catch (e) { /* private mode */ } }
function kept() { try { return localStorage.getItem(KEEP) || ''; } catch (e) { return ''; } }

/** Apply what the server paid to the open save (the server already holds it; this only shows it now, without a reload). */
function applyPaid(game, r) {
  const p = activeProfile(game); if (!p || !r) return;
  if (r.wallet && Number.isFinite(+r.wallet.stars)) p.stars = +r.wallet.stars;
  if (r.premium) p.premium = Object.assign({}, p.premium || {}, r.premium);
  if (r.bp) bpOf(p).premium = true;
  if (game.persist) game.persist();
  if (r.letter) fetchServerMail(game).catch(() => null);
}

/** Is web paying switched on for this server? -> Promise<bool> */
export async function webPayOn() {
  if (!webPayReady() || !online.token) return false;
  const r = await api('/api/pay/stripe/info');
  return !!(r.ok && r.data && r.data.on);
}

/** Buy a store pack in the browser: leaves the page for Stripe Checkout. -> Promise<{ok, msg}> (ok = we are leaving) */
export async function buyPack(game, packId) {
  if (!webPayReady()) return { ok: false, msg: 'ใช้ได้เฉพาะบนเว็บ' };
  if (!online.token) return { ok: false, msg: 'เข้าสู่ระบบก่อนเติมเงิน' };
  if (!STORE_PACKS[packId]) return { ok: false, msg: 'ไม่พบแพ็กนี้' };
  const p = activeProfile(game);
  const r = await api('/api/pay/stripe/session', { body: { pid: p && p.id, pack: packId } });
  if (!r.ok || !r.data || !r.data.url) return { ok: false, msg: (r.data && r.data.error) || r.error || 'เปิดหน้าชำระเงินไม่สำเร็จ' };
  keep(r.data.sid);
  try { location.href = r.data.url; } catch (e) { return { ok: false, msg: 'เปิดหน้าชำระเงินไม่สำเร็จ' }; }
  return { ok: true, leaving: true, msg: 'กำลังไปหน้าชำระเงิน...' };
}

/** Ask the server to check one session with Stripe and pay the pack. -> {ok, msg} */
async function claim(game, sid) {
  const r = await api('/api/pay/stripe/claim', { body: { sid } });
  if (r.ok && r.data) {
    keep('');
    // ALWAYS apply, repeat or not: when the webhook paid first the claim answers repeat, and skipping this left the open page
    // showing the old balance - it then pushed that stale save and the server lowered the wallet back (user 2026-11-14).
    applyPaid(game, r.data);
    const stars = +r.data.stars || 0;
    return { ok: true, repeat: !!r.data.repeat, stars,
      msg: r.data.repeat ? 'รายการนี้รับของไปแล้ว' : `ได้รับ ${stars.toLocaleString('en-US')} Star Token แล้ว${r.data.letter ? ' · ของแถมอยู่ในจดหมาย' : ''}` };
  }
  const reason = r.data && r.data.reason;
  if (reason === 'unpaid' || r.status === 402) return { ok: false, pending: true, msg: 'ยังไม่ได้ชำระเงิน' };
  if (r.status === 409 || r.status === 422) { keep(''); return { ok: false, msg: (r.data && r.data.error) || 'รายการนี้ใช้ไม่ได้' }; }
  return { ok: false, retry: true, msg: (r.data && r.data.error) || r.error || 'ยังรับของไม่ได้ ลองใหม่อีกครั้ง' };
}

/** Game start: Stripe sent the player back (?pay=ok&sid=...), or a claim from last time never went through. -> {ok,msg}|null */
export async function claimOnReturn(game) {
  if (!webPayReady() || !online.token) return null;
  let q = null, sid = '';
  try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
  const back = q && q.get('pay');
  if (q && q.get('sid')) sid = String(q.get('sid'));
  if (!sid) sid = kept();
  if (back) {   // clean the address bar either way, so a refresh does not look like a new payment
    try { q.delete('pay'); q.delete('sid'); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) { /* no history api */ }
  }
  if (back === 'cancel' && !kept()) return { ok: false, cancelled: true, msg: 'ยกเลิกการเติมเงิน' };
  if (!sid) return null;
  for (let i = 0; i < 4; i++) {   // Stripe can take a moment to mark the session paid
    const r = await claim(game, sid);
    if (r.ok || (!r.retry && !r.pending)) return r;
    await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
  }
  return { ok: false, msg: 'ยังรับของไม่ได้ ของจะเข้าเองเมื่อเปิดเกมครั้งต่อไป' };
}
