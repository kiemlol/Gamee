// DAILY + WEEKLY QUESTS (camp UI v2.1, user 2026-10-19). Data: data/quests.js. Progress: game/quest_events.js
// (questEvent, fired by the real game systems). This module: the view model, claims and rewards. Pure (no DOM).
//   questView(p, now) -> {daily: {rows, bonus, resetMs, done, total}, weekly: {...}, claimable}
//        row = {id, scope, title, desc, n, have, done, claimed, reward}; bonus = {title, desc, reward, ready, claimed}
//   claimQuest(game, p, scope, id, now)   -> {ok, reason, reward}   (pays gold / stars / BP XP / items; a full bag sends
//                                            the items to the Mailbox, nothing is lost; a claimed daily = +1 'dquest')
//   claimBonus(game, p, scope, now)       -> {ok, reason, reward}   (the chest for finishing every quest of the scope)
//   claimAllQuests(game, p, now)          -> {n, reward (sum)}
//   questsReady(p, now)                   -> number of claimable quests + chests (the Quests bar red dot)
//   campChores(p, now)                    -> shortcuts shown under the quests: daily reward / battle pass / mail / gifts
import { DAILY_BONUS, WEEKLY_BONUS, QUEST_BY_ID } from '../data/quests.js';
import { questsOf, questEvent, msToDayReset, msToWeekReset } from './quest_events.js';
import { grantLoot } from './inventory.js';
import { addGold, addStars } from './profile.js';
import { addBpXp, countClaimable } from '../data/battlepass.js';
import { addMail, MAIL_FROM_CAMP, unclaimedCount } from './mail.js';
import { dailyState } from './daily.js';
import { giftsWaiting } from './npc_fetch.js';

export { questEvent, questsOf };
const BONUS = { daily: DAILY_BONUS, weekly: WEEKLY_BONUS };

function scopeView(q, scope, now) {
  const s = q[scope];
  const rows = s.ids.map((id) => {
    const d = QUEST_BY_ID[id], have = Math.min(d.n, s.prog[id] || 0);
    return { id, scope, title: d.title, desc: d.desc, kind: d.kind, n: d.n, have, done: have >= d.n, claimed: !!s.claimed[id], reward: d.reward };
  });
  const done = rows.filter((r) => r.done).length;
  const B = BONUS[scope];
  return { rows, done, total: rows.length, resetMs: scope === 'daily' ? msToDayReset(now) : msToWeekReset(now),
    bonus: { title: B.title, desc: B.desc, reward: B.reward, ready: rows.length > 0 && rows.every((r) => r.claimed) && !s.bonus, claimed: s.bonus, have: rows.filter((r) => r.claimed).length, n: rows.length } };
}
export function questView(p, now = Date.now()) {
  const q = questsOf(p, now);
  const daily = scopeView(q, 'daily', now), weekly = scopeView(q, 'weekly', now);
  const claimable = [daily, weekly].reduce((a, v) => a + v.rows.filter((r) => r.done && !r.claimed).length + (v.bonus.ready ? 1 : 0), 0);
  return { daily, weekly, claimable };
}
export function questsReady(p, now = Date.now()) { try { return questView(p, now).claimable; } catch (e) { return 0; } }

/** Pay a reward {gold, stars, bpxp, items}. Items that do not fit go to the Mailbox. -> {got, mailed} */
export function payReward(game, p, r, title = 'Quest reward', now = Date.now()) {
  if (!r) return { got: [], mailed: null };
  if (r.gold) addGold(p, r.gold);
  if (r.stars) addStars(p, r.stars);
  if (r.bpxp) { try { addBpXp(p, r.bpxp); } catch (e) { /* */ } }
  const g = r.items && r.items.length ? grantLoot(game, p, r.items) : { got: [], lost: [] };
  let mailed = null;
  if (g.lost.length) mailed = addMail(p, { id: 'quest-' + now.toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36), from: MAIL_FROM_CAMP, title, body: 'Your bag was full, so we kept these items safe for you. Claim them when you have room.', items: g.lost.map((e) => ({ id: e.id || e.base, n: e.n || 1 })), at: now });
  return { got: g.got, mailed };
}
export function claimQuest(game, p, scope, id, now = Date.now()) {
  const q = questsOf(p, now), s = q[scope], d = QUEST_BY_ID[id];
  if (!s || !d || !s.ids.includes(id)) return { ok: false, reason: 'missing' };
  if (s.claimed[id]) return { ok: false, reason: 'claimed' };
  if ((s.prog[id] || 0) < d.n) return { ok: false, reason: 'notdone' };
  s.claimed[id] = true;
  const pay = payReward(game, p, d.reward, d.title, now);
  if (scope === 'daily') questEvent(p, 'dquest', 1, now);
  if (game && game.persist) game.persist();
  return { ok: true, reason: 'ok', reward: d.reward, mailed: pay.mailed };
}
export function claimBonus(game, p, scope, now = Date.now()) {
  const v = questView(p, now)[scope];
  if (!v) return { ok: false, reason: 'missing' };
  if (v.bonus.claimed) return { ok: false, reason: 'claimed' };
  if (!v.bonus.ready) return { ok: false, reason: 'notdone' };
  questsOf(p, now)[scope].bonus = true;
  const pay = payReward(game, p, BONUS[scope].reward, BONUS[scope].title, now);
  if (game && game.persist) game.persist();
  return { ok: true, reason: 'ok', reward: BONUS[scope].reward, mailed: pay.mailed };
}
const addR = (a, r) => { if (!r) return a; a.gold += r.gold || 0; a.stars += r.stars || 0; a.bpxp += r.bpxp || 0; for (const e of r.items || []) a.items.push(e); return a; };
export function claimAllQuests(game, p, now = Date.now()) {
  const out = { n: 0, reward: { gold: 0, stars: 0, bpxp: 0, items: [] } };
  for (const scope of ['daily', 'weekly']) {
    for (const r of questView(p, now)[scope].rows) if (r.done && !r.claimed) { const c = claimQuest(game, p, scope, r.id, now); if (c.ok) { out.n++; addR(out.reward, c.reward); } }
    const b = claimBonus(game, p, scope, now);
    if (b.ok) { out.n++; addR(out.reward, b.reward); }
  }
  return out;
}

/** Camp shortcuts listed under the quests (things waiting elsewhere). go = hub questGo target. */
export function campChores(p, now = Date.now()) {
  const out = [];
  try { if (!dailyState(p, now).claimed) out.push({ id: 'daily', label: 'Daily Reward ready', go: 'daily', icon: 'icons/hub/daily_v1' }); } catch (e) { /* */ }
  try { const n = countClaimable(p); if (n) out.push({ id: 'bp', label: `${n} Battle Pass reward${n > 1 ? 's' : ''}`, go: 'battlepass', icon: 'icons/hub/battlepass_v1' }); } catch (e) { /* */ }
  try { const n = unclaimedCount(p); if (n) out.push({ id: 'mail', label: `${n} letter${n > 1 ? 's' : ''} with gifts`, go: 'mail', icon: 'icons/hub/mail_v1' }); } catch (e) { /* */ }
  try { const n = giftsWaiting(p).length; if (n) out.push({ id: 'gifts', label: `${n} townsfolk back with gifts`, go: 'townbonds', icon: 'icons/hub/bonds_v1' }); } catch (e) { /* */ }
  return out;
}

/** Debug / shots: some quests in progress, some done, some claimed (no rewards paid). */
export function questDemo(p, now = Date.now()) {
  const q = questsOf(p, now);
  q.daily.ids.forEach((id, i) => { const d = QUEST_BY_ID[id]; q.daily.prog[id] = i < 2 ? d.n : i === 2 ? Math.max(1, Math.floor(d.n / 2)) : 0; if (i === 0) q.daily.claimed[id] = true; });
  q.weekly.ids.forEach((id, i) => { const d = QUEST_BY_ID[id]; q.weekly.prog[id] = i === 0 ? d.n : Math.floor(d.n * (0.15 + 0.2 * i)); });
  return q;
}
