// DAILY REWARD (camp UI v2). Pure + Node-safe. Once per real local day (resets at local midnight) the adventurer claims
// the next reward of a 7-day cycle; missing a day resets the streak to Day 1. After Day 7 the cycle starts over.
// State: profile.daily = {last: 'YYYY-MM-DD' of the last claim ('' = never), streak: days claimed in the current cycle
// (0..7), total: all claims}.
// API: dailyState(p, now) -> {day (1..7 = the reward to claim next / claimed today), claimed (today done), streak,
//        missed (the streak was broken), next (ms to local midnight)}
//      canClaimDaily(p, now), claimDaily(game, p, now) -> {ok, reason, day, reward, got, lost, mailed}
//      (items that do not fit in the bag are sent to the Mailbox, game/mail.js - nothing is lost)
import { dayKey, msToRestock } from '../data/shop.js';
import { grantLoot } from './inventory.js';
import { addGold, addStars } from './profile.js';
import { addMail, MAIL_FROM_CAMP, MAIL_TEXT } from './mail.js';
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress

/** The 7-day cycle: gold = Gold Tokens, stars = Star Tokens, items = [{id, n}]. */
export const DAILY_CYCLE = [
  { gold: 300 },
  { items: [{ id: 'wood', n: 10 }, { id: 'iron_ore', n: 10 }, { id: 'herb', n: 10 }] },
  { items: [{ id: 'stamina_potion', n: 2 }] },
  { gold: 600 },
  { items: [{ id: 'wooden_box', n: 2 }] },
  { items: [{ id: 'exp_scroll', n: 2 }] },
  { stars: 1, items: [{ id: 'golden_box', n: 1 }] },
];
export const DAILY_DAYS = DAILY_CYCLE.length;

function yesterdayKey(now) { const d = new Date(now); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12).getTime()); }
export function dailyOf(p) {
  const d = p.daily && typeof p.daily === 'object' ? p.daily : (p.daily = {});
  d.last = typeof d.last === 'string' ? d.last : '';
  d.streak = Math.max(0, Math.min(DAILY_DAYS, Math.floor(+d.streak || 0)));
  d.total = Math.max(0, Math.floor(+d.total || 0));
  return d;
}
export function dailyState(p, now = Date.now()) {
  const d = dailyOf(p), today = dayKey(now);
  const claimed = d.last === today;
  const alive = claimed || d.last === yesterdayKey(now);
  const streak = alive ? d.streak : 0;
  // claimed today: show today's day; else the next one (Day 1 again after a full cycle or a broken streak)
  const day = claimed ? Math.max(1, streak) : (streak % DAILY_DAYS) + 1;
  return { day, claimed, streak, missed: !alive && d.last !== '' && d.streak > 0, next: msToRestock(now), total: d.total };
}
export function canClaimDaily(p, now = Date.now()) { return !!p && !dailyState(p, now).claimed; }
export function rewardOfDay(day) { return DAILY_CYCLE[(Math.max(1, day) - 1) % DAILY_DAYS]; }

export function claimDaily(game, p, now = Date.now()) {
  if (!p) return { ok: false, reason: 'noprofile' };
  const st = dailyState(p, now);
  if (st.claimed) return { ok: false, reason: 'claimed', day: st.day };
  const reward = rewardOfDay(st.day), d = dailyOf(p);
  if (reward.gold) addGold(p, reward.gold);
  if (reward.stars) addStars(p, reward.stars);
  const r = reward.items ? grantLoot(game, p, reward.items) : { got: [], lost: [] };
  let mailed = null;
  if (r.lost.length) mailed = addMail(p, { id: 'daily-' + dayKey(now), from: MAIL_FROM_CAMP, title: MAIL_TEXT.bagTitle, body: MAIL_TEXT.bagBody, items: r.lost.map((e) => ({ id: e.id || e.base, n: e.n || 1 })), at: now });
  d.last = dayKey(now);
  d.streak = (st.streak % DAILY_DAYS) + 1;
  d.total++;
  questEvent(p, 'daily', 1, now);
  if (game && game.persist) game.persist();
  return { ok: true, reason: 'ok', day: st.day, reward, got: r.got, lost: r.lost, mailed };
}
