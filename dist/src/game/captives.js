// PRISONERS -> GENERALS (user 2026-10-24: "เชลยให้ชักชวนมาเป็นขุนพลในทัพเราได้"). profile.captives = [{id (assets/BOT folder),
// enemy, name, th, from 'duel'|'boss', at, tries}] (game/march_duel.js capture). On the Prisoners page (scenes/prison.js) a
// prisoner can be:
//   persuaded  - costs PERSUADE.cost Gold Tokens; chance = base + perTry x failed tries (max PERSUADE.max). Success: the captive
//                general (data/heroes.js CAPTIVE_HEROES) joins - grantHero (own traits + starter weapon), usable in MYTEAM.
//   released   - gives PERSUADE.ransom Gold Tokens (ransom), the prisoner is gone.
// A prisoner whose general already serves us is ransomed at once when caught (capture never makes a useless duplicate).
import { HEROES, CAPTIVE_HEROES, captiveHeroOf } from '../data/heroes.js';
import { heroTraitIds } from './trait_fx_profile.js';   // SOLDIER trait (Sk238)
import { grantCopy } from './profile.js';   // a prisoner we already have joins as a COPY (user 2026-11-01: "ตัวซ้ำไม่เป็นไร")
import { grantHero, addGold, spendGold, heroUnlocked, heroData, setArmy, armyOf, jobHeroOf } from './profile.js';
import { markGacha } from './market_heroes.js';   // a captured general may be sold in the market (user 2026-11-06)

export const PERSUADE = { cost: 100, base: 0.3, perTry: 0.15, max: 0.9, ransom: 60, execute: 150 };

/** Battlefield choice right after a capture (game/march_duel.js popup, user 2026-10-24: "จับเชลยได้จะมี popup ... ประหาร
 *  หรือ รับเข้าทีม"). 'recruit': one free persuade try now - joins at once, else he goes to the cells (profile.captives,
 *  1 try counted) to be persuaded later. 'execute': PERSUADE.execute Gold Tokens. -> c.fate 'joined' | 'prison' | 'executed' */
export function decideCaptive(game, p, c, choice, rand = Math.random) {
  if (choice === 'execute') { if (p) addGold(p, PERSUADE.execute); c.fate = 'executed'; }
  else {
    const hid = captiveHero(c);
    if (p && hid && rand() < persuadeChance(c)) { const r = grantCopy(p, hid); c.fate = 'joined'; if (r && r.copy) c.copy = true; if (r && r.ok) markGacha(p, r.copy ? r.id : hid); }   // owned already -> a copy
    else { c.tries = (c.tries || 0) + 1; if (p) (p.captives || (p.captives = [])).push(c); c.fate = 'prison'; }
  }
  if (game && game.persist) game.persist();
  return c.fate;
}

export function captivesOf(p) { return (p && Array.isArray(p.captives) ? p.captives : []); }
export function captiveHero(c) { return (c && captiveHeroOf(c.id)) || null; }
export function persuadeChance(c) { return Math.min(PERSUADE.max, PERSUADE.base + PERSUADE.perTry * ((c && c.tries) || 0)); }
/** Already one of our generals, or already in the cells? */
export function alreadyHave(p, botId) {
  const hid = captiveHeroOf(botId);
  return (!!hid && heroUnlocked(p, hid)) || captivesOf(p).some((c) => c.id === botId);
}

/** -> {ok, joined, chance, heroId, reason: 'gold'|'none'} */
export function persuade(game, p, i, rand = Math.random) {
  const c = captivesOf(p)[i], hid = captiveHero(c);
  if (!c || !hid || !(CAPTIVE_HEROES[hid] || HEROES[hid])) return { ok: false, reason: 'none' };   // HEROES: Chapter 1 hero-art prisoners
  if (!spendGold(p, PERSUADE.cost)) return { ok: false, reason: 'gold' };
  const chance = persuadeChance(c);
  const joined = rand() < chance;
  if (joined) { const r = grantCopy(p, hid); if (r && r.ok) markGacha(p, r.copy ? r.id : hid); p.captives.splice(i, 1); }   // owned already -> a copy (user 2026-11-01) else c.tries = (c.tries || 0) + 1;
  if (game && game.persist) game.persist();
  return { ok: true, joined, chance, heroId: hid };
}

/** Let a prisoner go for a ransom. */
export function release(game, p, i) {
  const c = captivesOf(p)[i];
  if (!c) return { ok: false };
  p.captives.splice(i, 1);
  addGold(p, PERSUADE.ransom);
  if (game && game.persist) game.persist();
  return { ok: true, gold: PERSUADE.ransom };
}

// ------------------------------------------------------------------ PRISON GUARDS (user 2026-10-24: "ต้องทำระบบคุกเชลยที่เมืองด้วย
// ต้องหาขุนพลไปใส่เพื่อเฝ้ายามกันพวกนี้หนี"). profile.prisonGuards = [heroId] (PRISON.slots). Every real hour each prisoner tries
// to break out (PRISON.tryPerHour, a boss more often); the guards stop the try with chance catchOf() (each guard 35 % + 1 % per
// hero level, max 90 %). A prisoner who gets away is gone. Guards on duty do not march (game/march.js armyParty skips them and
// assigning one takes him out of the MYTEAM army). profile.prisonT = last check (ms); profile.prisonNews = [{t, kind
// 'escape'|'caught', th}] (last 12, shown on the Prisoners page). Offline time counts, up to PRISON.maxHours per check.

export const PRISON = { slots: 2, tryPerHour: { duel: 0.06, boss: 0.1 }, perGuard: 0.35, perLevel: 0.01, maxCatch: 0.9, maxHours: 24 };

export function guardsOf(p) { return (p && Array.isArray(p.prisonGuards) ? p.prisonGuards : []).filter((id) => HEROES[id]); }
export function isGuard(p, id) { return guardsOf(p).includes(id); }
/** Chance the guards stop one escape try. */
export function catchOf(p) {
  let k = 0;
  for (const id of guardsOf(p)) k += PRISON.perGuard + PRISON.perLevel * ((heroData(p, id).level) || 1) + (heroTraitIds(p, id).includes('Sk238') ? 0.15 : 0);   // SOLDIER trait: +15 % guard
  return Math.min(PRISON.maxCatch, k);
}
/** Chance a prisoner gets away within one hour with the current guards. */
export function escapePerHour(p, c) { return (PRISON.tryPerHour[c && c.from] || PRISON.tryPerHour.duel) * (1 - catchOf(p)); }

/** Put hero `id` on guard duty in slot i (null = clear the slot). Takes him out of the army. */
export function setGuard(game, p, i, id) {
  if (!p || i < 0 || i >= PRISON.slots) return false;
  const g = guardsOf(p).slice();
  while (g.length < PRISON.slots) g.push(null);
  if (id) {
    if (!HEROES[id] || id === p.heroId || id === jobHeroOf(p)) return false;   // the commander leads the army, never guards (fix 2026-10-25: nor the job hero, the army page's leader)
    const j = g.indexOf(id); if (j >= 0) g[j] = null;
    const a = armyOf(p);
    if (['back', 'mid', 'front'].some((k) => a[k].includes(id))) setArmy(null, p, Object.fromEntries(['back', 'mid', 'front'].map((k) => [k, a[k].filter((x) => x !== id)])));
  }
  g[i] = id || null;
  p.prisonGuards = g.filter(Boolean).length ? g : [];
  if (game && game.persist) game.persist();
  return true;
}

/** Run the escape tries for the hours passed since the last check. -> news added this time */
export function tickPrison(game, p, now = Date.now(), rand = Math.random) {
  // only generals stay in the prison (user 2026-11-01: no qilin / beast / dungeon prisoners): drop any old non-hero captive from the save
  if (p && Array.isArray(p.captives) && p.captives.some((c) => !captiveHero(c))) p.captives = p.captives.filter((c) => captiveHero(c));
  if (!p) return [];
  const HOUR = 3600000;
  if (!p.prisonT) { p.prisonT = now; return []; }
  const hours = Math.floor((now - p.prisonT) / HOUR);
  if (hours <= 0) return [];
  p.prisonT += hours * HOUR;
  const news = [], k = catchOf(p);
  for (let h = 0; h < Math.min(hours, PRISON.maxHours); h++) {
    for (let i = captivesOf(p).length - 1; i >= 0; i--) {
      const c = p.captives[i];
      if (rand() >= (PRISON.tryPerHour[c.from] || PRISON.tryPerHour.duel)) continue;   // no try this hour
      if (rand() < k) news.push({ t: now, kind: 'caught', th: c.th });
      else { p.captives.splice(i, 1); news.push({ t: now, kind: 'escape', th: c.th }); }
    }
  }
  if (news.length) { p.prisonNews = (p.prisonNews || []).concat(news).slice(-12); if (game && game.persist) game.persist(); }
  return news;
}
