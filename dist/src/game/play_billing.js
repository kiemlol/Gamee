// GOOGLE PLAY TOP-UPS on the phone (user 2026-11-07: "เอาเกมขึ้น android ... มีระบบเติมเงิน" -> "ทำต่อเลย").
// Only inside the Android app (C:/Users/user/SamkokAndroid, Capacitor + @capgo/native-purchases); in a browser the store says
// to use the app. Flow: Google Play's own pay sheet -> the purchase token goes to the server (POST /api/iap/google), which
// checks it with Google and pays the pack (Star Tokens, Premium, Battle Pass into the wallet; items + pets as a store letter)
// and consumes it. This file never gives anything by itself: it only shows what the server answered.
// A purchase whose answer never arrived (app closed, no signal) is sent again the next time the game starts (resumePurchases).
import { api, online } from './online.js';
import { activeProfile } from './profile.js';
import { bpOf } from '../data/battlepass.js';
import { fetchServerMail } from './mail.js';
import { STORE_PACKS } from '../data/store.js';

const NP = () => { try { const C = globalThis.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.NativePurchases ? C.Plugins.NativePurchases : null; } catch (e) { return null; } };
/** Inside the Android app with Google Play billing. */
export function billingReady() { return !!NP(); }

let tag = null;
async function accountTag() {
  if (tag) return tag;
  const r = await api('/api/iap/info');
  if (!r.ok) return null;
  if (!r.data.on) return 'off';
  tag = r.data.account; return tag;
}

/** Apply what the server paid to the open save (the server already holds it; this only shows it now, without a reload). */
function applyPaid(game, r) {
  const p = activeProfile(game); if (!p || !r) return;
  if (r.wallet && Number.isFinite(+r.wallet.stars)) p.stars = +r.wallet.stars;
  if (r.premium) p.premium = Object.assign({}, p.premium || {}, r.premium);
  if (r.bp) bpOf(p).premium = true;
  if (game.persist) game.persist();
  if (r.letter) fetchServerMail(game).catch(() => null);
}

/** Send one Google Play purchase to the server. -> {ok, msg, stars?} */
async function claim(game, productId, token) {
  const p = activeProfile(game);
  const r = await api('/api/iap/google', { body: { pid: p && p.id, productId, token } });
  if (r.ok) { applyPaid(game, r.data); return { ok: true, repeat: !!r.data.repeat, stars: r.data.stars || 0, msg: r.data.repeat ? 'รายการนี้รับของไปแล้ว' : `ได้รับ ${(r.data.stars || 0).toLocaleString('en-US')} Star Token แล้ว${r.data.letter ? ' · ของแถมอยู่ในจดหมาย' : ''}` }; }
  return { ok: false, pending: r.data && r.data.reason === 'pending', msg: (r.data && r.data.error) || r.error || 'เติมเงินไม่สำเร็จ' };
}

/** Buy a store pack (data/store.js id = the Google Play product id). -> Promise<{ok, msg}> */
export async function buyPack(game, packId) {
  const N = NP();
  if (!N) return { ok: false, msg: 'ยังไม่เปิดให้เติม' }; // user 2026-11-09: the web only says it is not open yet
  if (!online.token) return { ok: false, msg: 'เข้าสู่ระบบก่อนเติมเงิน' };
  if (!STORE_PACKS[packId]) return { ok: false, msg: 'ไม่พบแพ็กนี้' };
  const t = await accountTag();
  if (t === 'off') return { ok: false, msg: 'ระบบเติมเงินยังไม่เปิด' };
  if (!t) return { ok: false, msg: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' };
  let tx;
  try {
    tx = await N.purchaseProduct({ productIdentifier: packId, productType: 'inapp', quantity: 1, appAccountToken: t, isConsumable: false, autoAcknowledgePurchases: false });
  } catch (e) {
    const m = String((e && (e.message || e.code)) || '');
    if (/cancel/i.test(m)) return { ok: false, cancelled: true, msg: 'ยกเลิกการซื้อ' };
    return { ok: false, msg: 'Google Play: ' + (m || 'ซื้อไม่สำเร็จ') };
  }
  const token = tx && (tx.purchaseToken || tx.transactionId);
  if (!token) return { ok: false, msg: 'ไม่ได้รับใบเสร็จจาก Google Play' };
  for (let i = 0; i < 3; i++) {   // a weak signal: try again; the purchase also waits for resumePurchases
    const r = await claim(game, packId, token);
    if (r.ok || r.pending || !/ลองใหม่|offline/i.test(r.msg)) return r;
    await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
  }
  return { ok: false, msg: 'ยังรับของไม่ได้ ของจะเข้าเองเมื่อเปิดเกมครั้งต่อไป' };
}

/** Game start (logged in, inside the app): purchases Google holds that the server has not consumed yet are sent again. */
export async function resumePurchases(game) {
  const N = NP(); if (!N || !online.token) return 0;
  let list = [];
  try { const r = await N.getPurchases({ productType: 'inapp' }); list = (r && r.purchases) || []; } catch (e) { return 0; }
  let n = 0;
  for (const x of list) {
    const id = x.productIdentifier, token = x.purchaseToken;
    if (!STORE_PACKS[id] || !token) continue;
    const r = await claim(game, id, token).catch(() => null);
    if (r && r.ok && !r.repeat) n++;
  }
  return n;
}
