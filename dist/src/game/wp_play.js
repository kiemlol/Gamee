// WAR MAP capture points + villages: the CLIENT side (scenes/warmap.js). Rules / state machine: game/war_points.js (shared with the
// server), villages: game/villages.js.
//   Online (logged in + server/war_points.mjs answers): the server owns the towers (GET /api/wpoints, POST attack / result / station /
//   claim / recall); a fallen tower's letter comes through the server mail. Offline (no server / not logged in): the same rules on the
//   save (profile.warPts), rival lords raid now and then (war_points.js localRaids) and the "เมืองแตก" letter goes to the local mailbox.
//   Battles: one side-view march fight (game/march.js) against the guard - 9 Yellow Turban bots, the owner's stationed generals (CPU
//   heroes, enemy defs wpg_<heroId> built here) or the militia. The win is kept in profile.wpPending until the war map settles it
//   (scenes/results.js sends a won tower / village fight back to the war map), then the station picker opens.
//   Stationed generals are busy (wpBusy): not in armyParty, not on the army page, until recalled or the tower falls.
import { WAR_POINTS, WP_ORDER, WP_MAX_GUARD, wpRules, rulesOf, foodOf, FOOD_TH, captureText, pointWord, wpUnlocked, guardStrength, guardKind, wpLocal, localRaids, capturePoint, stationGuard, guardLayout, cleanGuard, cleanUnlocked,
  claimInfo, claimPoint, isShielded, ownedBy, fallLetter, fixPoint, wpBusy } from './war_points.js';
import { VILLAGES, banditsCleared } from './villages.js';
import { MARCH_LEVELS, startMarch, armyParty } from './march.js';
import { CH1_FOE, ch1Of, TALK_NAME } from './chapter1.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { HEROES } from '../data/heroes.js';
import { activeProfile, heroUnlocked, controlHeroOf, jobHeroOf } from './profile.js';
import { grantLoot } from './inventory.js';
import { idsTrip } from './trait_fx_profile.js';   // FISHERMAN trait: +20 % supplies from the point he guards   // the food items -> the bag (full bag -> a letter)
import { heroState } from './expedition.js';
import { addMail } from './mail.js';
import { api } from './online.js';
import { assets } from '../core/assets.js';

/** What the war map shows: mode 'local' | 'online', points {id: state} (online: owner.mine marks ours). */
export const WP = { mode: 'local', points: {}, at: 0, loading: false };
export const heroName = (id) => TALK_NAME[id] || (HEROES[id] && (HEROES[id].th || HEROES[id].name)) || id;   // Thai names first (chapter1.js TALK_NAME: เล่าปี่ / กวนอู ...)
const persist = (g) => { if (g && g.persist) g.persist(); };
export const isMine = (st) => !!st && !!st.owner && (WP.mode === 'online' ? !!st.owner.mine : ownedBy(st, 'me'));
export const pointOf = (id) => WP.points[id] || null;

/** A tower as the server sends it (owner.mine = ours). */
// BUG FIX 2026-11-01 (user screenshot: a tower they took still showed the bots): the server sends owner {name, heroId, mine} WITHOUT the
// account key, and fixPoint drops an owner without a key - so every online owner vanished. The key is rebuilt here ('@me' = ours).
function serverPoint(id, raw) {
  const o = raw && raw.owner;
  const st = fixPoint(id, Object.assign({}, raw || {}, { owner: o ? Object.assign({}, o, { key: o.mine ? '@me' : '@' + String(o.name || '?') }) : null }));
  if (st.owner && o.mine) st.owner.mine = true;
  return st;
}
/** The scrolling capture banner on this screen (offline captures / raids; online ones come from the server's announcer). */
export function localBanner(game, id, attacker, old, now = Date.now()) {
  const T = captureText(id, attacker, old), a = { id: 'wp_local_' + id + '_' + now, type: 'wpoint', at: now, until: now + 10 * 60000, en: T.en, th: T.th, vars: {}, speed: 170, passes: 2 };
  import('./announce.js').then((A) => A.ingest(game, [a], now)).catch(() => {});
  return a;
}
/** Local view now (sync): offline raids are rolled, their letters sent. */
function localView(game, now = Date.now()) {
  const p = activeProfile(game), w = wpLocal(p);
  if (!w) return;
  for (const f of localRaids(p, now)) { addMail(p, Object.assign(fallLetter(f.id, f.by, f.heroes, heroName), { at: f.at })); localBanner(game, f.id, f.by, p.name || 'เรา', now); }
  WP.mode = 'local'; WP.points = w.points; WP.at = now;
  persist(game);
}
/** Refresh the towers: the server when it answers (logged in), else the save. Never throws. */
export async function wpRefresh(game, now = Date.now()) {
  const p = activeProfile(game);
  if (!p) return WP;
  localView(game, now);   // at once (the server answer replaces it)
  WP.loading = true;
  let r = null;
  try { r = await api('/api/wpoints'); } catch (e) { r = null; }
  WP.loading = false;
  if (r && r.ok && r.data && r.data.points) {
    const pts = {};
    for (const id of WP_ORDER) pts[id] = serverPoint(id, r.data.points[id]);
    WP.mode = 'online'; WP.points = pts; WP.at = now;
    const w = wpLocal(p);   // generals of a tower we no longer hold (online) come home
    for (const id of WP_ORDER) if (!isMine(pts[id]) && w.guards[id].length) w.guards[id] = [];
    persist(game);
  }
  return WP;
}

// ------------------------------------------------------------------ the guards as march foes
/** A stationed general as a march foe (CPU hero): the hero's own art and walk, a melee / ranged brain, stats from his level. */
export function heroFoe(heroId, level = 1) {
  const H = HEROES[heroId] || {}, id = 'wpg_' + heroId, lv = Math.max(1, +level || 1);
  const ranged = /ranged|magic/i.test(String(H.attackType || '')), walk = assets.has && assets.has(`anim/${heroId}/walk_0`);
  ALL_ENEMIES[id] = Object.assign({ id, name: H.name || heroId, th: H.th || H.name || heroId, sprite: 'heroes/' + heroId, biome: 'march', elite: true, champion: false,
    mass: 6, knockResist: 0.7, ccResist: 0.4, blood: '#c0392b', death: 'smoke', glow: H.color || '#ffd060', glowR: 120, r: 26, height: Math.round((H.height || 110) * 1.15),
    hp: Math.round(260 * (1 + 0.06 * (lv - 1))), speed: 130, dmg: Math.round(12 * (1 + 0.04 * (lv - 1))), wpGuard: true },
  walk ? { walkPrefix: `anim/${heroId}/walk_`, walk: 7, walkK: 1 } : {},
  ranged ? { ai: 'archer', keepDist: 380, aimTime: 0.5, cooldown: 1.3, projSpeed: 760, arrowColor: '#ffe08a' }
    : { ai: 'knight', comboHits: 3, arc: 120, range: 140, windup: 0.5, comboTime: 0.36, dashTime: 0.65, dashDist: 420, dashSpeed: 1000, cooldown: 1.6, dashEvery: 6, dashDmg: 16 });
  return id;
}
/** The guard of a tower as one wave {enemyId: n} (exactly 9 bots / the stationed generals). */
export function guardWave(id, st) {
  const P = WAR_POINTS[id], wave = {};
  if (guardKind(st) === 'army') for (const h of st.guard) { const e = heroFoe(h.heroId, h.level); wave[e] = 1; }   // (their lines: pointLevel lineOf)
  else for (const e of P.guard) wave[e] = (wave[e] || 0) + 1;
  return wave;
}
const sideView = (n) => { const B = MARCH_LEVELS['bt' + n] || MARCH_LEVELS.bt1; return { sideView: true, strip: B.strip, fitH: B.fitH, layers: B.layers, ground: B.ground }; };
/** Build (or rebuild) the march level of a tower fight: wp_<id>. One fenced fight, the guard does NOT grow with the army (fixedCount). */
export function pointLevel(id, st) {
  const P = WAR_POINTS[id], S = guardStrength(rulesOf(id), guardKind(st) === 'militia'), lid = 'wp_' + id;
  MARCH_LEVELS[lid] = Object.assign({ title: P.name, th: `บุกยึด${P.th}`, heading: P.kind === 'village' ? 'Capture the village' : 'Capture the beacon tower' }, sideView(P.bt), {
    power: S.power, hpBoost: S.hpBoost, foeDmg: S.foeDmg, fixedCount: true, wpoint: id,
    lineOf: guardKind(st) === 'army' ? Object.fromEntries(st.guard.map((h) => ['wpg_' + h.heroId, { row: h.row, seat: h.seat }])) : null,   // a stationed army stands in its lines (game/march.js spawnWave)
    stages: [{ x: [0.40, 0.60], waves: [guardWave(id, st)] }],
    onWin: (o) => {   // ch1Win (chapter1_events.js) of the last fight: keep the win until the war map settles it
      const g = o.world && o.world.game, p = g && activeProfile(g);
      if (p && p.wpAttack && p.wpAttack.id === id) { p.wpPending = Object.assign({}, p.wpAttack, { fightT: Math.round((o.world && o.world.time) || 0) }); persist(g); }
      o.nextMsg = `ตีแตกแล้ว! ยึด${P.th}`;
    },
  });
  return lid;
}
/** Village bandit fight vb_<village>: a small Yellow Turban band (grows with the army like every march), fixed rewards on the win. */
export function villageLevel(vid) {
  const V = VILLAGES[vid], zs = V.map === 'zs', lid = 'vb_' + vid;
  MARCH_LEVELS[lid] = Object.assign({ title: `${V.name} · Bandits`, th: `ปราบโจรใกล้${V.th}`, heading: 'Drive off the bandits' }, sideView(zs ? 2 : 1), {
    power: zs ? 1.6 : 1.2, hpBoost: CH1_FOE.hp, foeDmg: CH1_FOE.dmg, village: vid,
    stages: [{ x: [0.40, 0.60], waves: [{ yt_spear: 2, yt_archer: 1, yt_raider: 1 }, { yt_spear: 2, yt_shield: 1, yt_bomber: 1, yt_captain: 1 }] }],
    onWin: (o) => {
      const g = o.world && o.world.game, p = g && activeProfile(g);
      if (!p) return;
      const r = banditsCleared(g, p, vid);
      if (r.ok) { p.vPending = { id: vid, silver: r.silver, gw: r.gw, item: r.item, lvUp: r.lvUp }; o.nextMsg = `${V.th} ปลอดภัยแล้ว! Silver +${r.silver} · ความสัมพันธ์ +${r.gw}`; persist(g); }
    },
  });
  return lid;
}

/** Start a fight with the army saved in camp (the same as a stage GO). */
function march(game, levelId) {
  const players = armyParty(game);
  if (!players.length) return false;
  game.lobby = players; game.lobbySummons = []; game.lobbyFrom = 'warmap';
  if (game.audio) game.audio.sfx('blessing');
  startMarch(game, players, levelId, 'day');
  return true;
}

// ------------------------------------------------------------------ actions (-> {ok, err?})
/** Attack a tower: online the server opens the attack (and hands back the current guard), then the march starts. */
export async function wpAttack(game, id, now = Date.now()) {
  const p = activeProfile(game);
  if (!p || !WAR_POINTS[id]) return { ok: false, err: 'ไม่พบหอนี้' };
  if (!wpUnlocked(p)) return { ok: false, err: 'ปราบเตียวก๊ก (บทที่ 1 ด่าน 20) ก่อน' };
  let st = pointOf(id), aid = null;
  if (isMine(st)) return { ok: false, err: `${pointWord(id)}นี้เป็นของเราแล้ว` };
  if (isShielded(st, now)) return { ok: false, err: `${pointWord(id)}นี้ยังอยู่ในช่วงตั้งตัว · บุกไม่ได้` };
  if (WP.mode === 'online') {
    const r = await api('/api/wpoints/attack', { body: { id, ch1: ch1Of(p).cleared } });
    if (!r.ok) return { ok: false, err: (r.data && r.data.error) || r.error || 'เซิร์ฟเวอร์ไม่ตอบ' };
    aid = r.data.aid; st = WP.points[id] = serverPoint(id, r.data.point);
  }
  p.wpAttack = { id, aid, mode: WP.mode, at: now };
  delete p.wpPending;
  const lid = pointLevel(id, st);
  persist(game);
  return { ok: march(game, lid) };
}
/** Settle a won tower fight (scenes/warmap.js on enter). -> {ok, id, err?} (ok: the station picker opens). */
export async function wpResolve(game, now = Date.now()) {
  const p = activeProfile(game), P = p && p.wpPending;
  if (!P || !WAR_POINTS[P.id]) return null;
  delete p.wpPending; delete p.wpAttack; persist(game);
  if (P.mode === 'online') {
    const r = await api('/api/wpoints/result', { body: { aid: P.aid, won: true, fightT: P.fightT || 0, heroId: controlHeroOf(p) || p.heroId || null } });
    if (!r.ok) return { ok: false, id: P.id, err: (r.data && r.data.error) || r.error || 'ยึดไม่สำเร็จ' };
    await wpRefresh(game, now);
    return { ok: true, id: P.id };
  }
  const w = wpLocal(p), st = w.points[P.id];
  if (ownedBy(st, 'me')) return { ok: false, id: P.id, err: 'หอนี้เป็นของเราอยู่แล้ว' };
  const old = st.owner ? st.owner.name : null;
  capturePoint(st, { key: 'me', name: p.name || 'เรา', heroId: controlHeroOf(p) || p.heroId || null }, now);
  localBanner(game, P.id, p.name || 'เรา', old, now);   // offline: the capture banner on this screen
  w.raidAt[P.id] = 0;
  localView(game, now);
  return { ok: true, id: P.id };
}
/** Generals who may be stationed at tower `id`: owned, not the hero the player steers / the job hero, not exploring / hurt, not on
 *  prison guard, not dismissed, not stationed at ANOTHER tower. Highest level first. */
export function stationCandidates(p, id) {
  if (!p) return [];
  const lead = controlHeroOf(p), job = jobHeroOf(p), other = new Set(), w = wpLocal(p);
  for (const k of WP_ORDER) if (k !== id) for (const h of w.guards[k] || []) other.add(h);
  const prison = new Set(Array.isArray(p.prisonGuards) ? p.prisonGuards : []), gone = new Set(Array.isArray(p.dismissedHeroes) ? p.dismissedHeroes : []);
  const lv = (h) => (p.heroes && p.heroes[h] && p.heroes[h].level) || 1;
  return Object.keys(HEROES).filter((h) => heroUnlocked(p, h) && h !== lead && h !== job && h !== p.heroId && !other.has(h) && !prison.has(h) && !gone.has(h)
    && !['away', 'injured'].includes(heroState(p, h).kind)).sort((a, b) => lv(b) - lv(a) || a.localeCompare(b));
}
/** The guard army from the army page: {army: {k: [ids]}, seats: {k: [id|null] x5}, unlocked} (scenes/army.js station mode), or a plain
 *  id list (laid out front -> back). -> [{heroId, level, row, seat}] of allowed generals only. */
export function guardFromPage(p, id, page) {
  const ok = new Set(stationCandidates(p, id)), lv = (h) => (p.heroes && p.heroes[h] && p.heroes[h].level) || 1, out = [];
  if (Array.isArray(page)) { for (const h of page) if (ok.has(h)) out.push({ heroId: h, level: lv(h) }); return cleanGuard(out, null, []); }
  const S = (page && page.seats) || {}, A = (page && page.army) || {};
  for (const k of ['front', 'mid', 'back']) {
    const seats = Array.isArray(S[k]) ? S[k] : [];
    seats.slice(0, 5).forEach((h, i) => { if (h && ok.has(h)) out.push({ heroId: h, level: lv(h), row: k, seat: i }); });
    for (const h of Array.isArray(A[k]) ? A[k] : []) if (ok.has(h) && !seats.includes(h)) out.push({ heroId: h, level: lv(h) });
  }
  return cleanGuard(out, null, page && page.unlocked);
}
/** Station a guard army at a point we hold (replaces the old guard; the old ones come home). page = the army page's layout or an id
 *  list. The stationed generals also LEAVE the main army (profile.army / armySeats): a general is never in both. */
export async function wpStation(game, id, page) {
  const p = activeProfile(game), st = pointOf(id);
  if (!p || !isMine(st)) return { ok: false, err: `${pointWord(id)}นี้ไม่ใช่ของเรา` };
  const unlocked = Array.isArray(page) ? (st.unlocked || []) : cleanUnlocked(page && page.unlocked);
  const heroes = guardFromPage(p, id, Array.isArray(page) ? page : Object.assign({}, page, { unlocked }));
  if (WP.mode === 'online') {
    const r = await api('/api/wpoints/station', { body: { id, heroes, unlocked } });
    if (!r.ok) return { ok: false, err: (r.data && r.data.error) || r.error || 'ส่งทัพไม่สำเร็จ' };
    st.unlocked = unlocked; st.guard = heroes;
  } else stationGuard(st, heroes, null, unlocked);
  const list = st.guard.map((h) => h.heroId);
  wpLocal(p).guards[id] = list;
  const gone = new Set(list);   // out of the main army (its page never shows them while they stand guard)
  if (p.army) for (const k of ['back', 'mid', 'front']) if (Array.isArray(p.army[k])) p.army[k] = p.army[k].filter((h) => !gone.has(h));
  if (p.armySeats) for (const k of ['back', 'mid', 'front']) if (Array.isArray(p.armySeats[k])) p.armySeats[k] = p.armySeats[k].map((h) => (gone.has(h) ? null : h));
  persist(game);
  return { ok: true, n: list.length };
}
export { guardLayout };
/** Bring the stationed generals home (the tower stays ours, held by the militia). */
export async function wpRecall(game, id) { return wpStation(game, id, []); }
/** รับเสบียง: the food portions -> FOOD ITEMS in the bag (fruit baskets / grilled fish, used from the bag for Stamina; user 2026-11-01).
 *  What does not fit goes to the Mailbox. -> {ok, item, n, mailed} */
export async function wpClaim(game, id, now = Date.now()) {
  const p = activeProfile(game), st = pointOf(id);
  if (!p || !isMine(st)) return { ok: false, err: `${pointWord(id)}นี้ไม่ใช่ของเรา` };
  let n = 0;
  const item = foodOf(id);
  if (WP.mode === 'online') {
    const r = await api('/api/wpoints/claim', { body: { id } });
    if (!r.ok) return { ok: false, err: (r.data && r.data.error) || r.error || 'รับไม่สำเร็จ' };
    n = Math.max(0, Math.floor(+r.data.portions || (+r.data.stamina > 0 ? Math.round(+r.data.stamina / Math.max(1, rulesOf(id).stamina)) : 0)));   // (a server not restarted yet answers {stamina})
    if (r.data.point) st.lastClaim = +r.data.point.lastClaim || now;
  } else n = claimPoint(st, now);
  if (!n) return { ok: false, err: 'ยังไม่มีเสบียงให้รับ' };
  { const g = [...((wpLocal(p).guards || {})[id] || []), ...((st && st.guard) || []).map((x) => x && x.heroId)].filter(Boolean), k = idsTrip(p, [...new Set(g)], 'supply'); if (k > 0) n = Math.round(n * (1 + k) + 0.49); }   // FISHERMAN +20 %
  const got = grantLoot(game, p, [{ id: item, n }]), lost = (got && got.lost) || [];
  const mailed = lost.reduce((a, e) => a + (e.n || 1), 0);
  if (mailed) addMail(p, { from: WAR_POINTS[id].th, title: `${FOOD_TH[item]} x${mailed} (กระเป๋าเต็ม)`, body: `กระเป๋าเต็ม เสบียงจาก${WAR_POINTS[id].th}จึงส่งมาทางจดหมาย กดรับเมื่อมีที่ว่าง`, items: [{ id: item, n: mailed }], at: now });
  persist(game);
  return { ok: true, item, n, mailed };
}
export { claimInfo, isShielded, guardKind, wpBusy, wpUnlocked };
