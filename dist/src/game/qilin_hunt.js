// QILIN HUNT runtime (BATTLE TEST only, user 2026-10-29: "ทดสอบในนี้ก่อน"): every qilin minion / boss killed in a ?scene=battletest&foes=qilin
// fight drops its materials (data/qilin_items.js) into a TEST BAG kept in localStorage ('mtw_qilin_bag') - never the save - shown as icons
// popping out of the beast; the bag is crafted on ?scene=qilincraft (scenes/qilincraft.js).
import { spawnEffect } from './entity.js';
import { drawSprite, text, glow } from '../core/render.js';
import { rng } from '../core/math.js';
import { storySilverRate, GAME_RULES } from '../data/config.js';
const evCut = (n) => Math.floor(n * (GAME_RULES.eventDropRate == null ? 0.5 : GAME_RULES.eventDropRate) + Math.random());
import { armyTrip } from './trait_fx_profile.js';   // army traits: TREASURE HUNTER +1 piece, SERVANT Silver +10 %, TAILOR Gold +10 %   // story Silver Token rate (user 2026-11-01)
import { QILIN_MATS, QILIN_GEAR, QILIN_DROPS, ELITE_RARE, BOSS_DROP, BOSS_EXTRA, COINS, COIN_KINDS, COIN_DROP, DROP_RATE, MARK_CHANCE, QILIN_OPTS, QILIN_OPT_COST, QILIN_OPT_REROLL, QILIN_OPT_GRADE, qilinIcon } from '../data/qilin_items.js';
import { minimapRect } from './hud_minimap.js';
import { roundRect } from '../core/render.js';
import { W, H } from '../core/engine.js';
import { YT_MATS, YT_GEAR, YT_BASIC, YT_DROPS, YT_ELITE_RARE, YT_BOSS_DROP, YT_BOSS_EXTRA, YT_DROP_RATE, YT_BADGE_CHANCE, YT_BASIC_DROP, YT_SET_DROP, YT_LOOT_MUL, YT_MAIN_MUL, YT_PER_STAGE, YT_WEAR_STAGE, ytIcon } from '../data/yt_items.js';
import { inventoryOf } from './inventory.js';
import { storeEntry, addGold } from './profile.js';

/** The hunts sharing this runtime: the QILIN hunt and the YELLOW TURBAN hunt (user 2026-10-29: "ดรอปไอเทม พื้นฐานทั่วไป ... เหมือนดันกิเลน",
 *  data/yt_items.js). Each has its own test bag, materials, drop tables, token (mark) and icons; the YT hunt also drops ready-made Lv 1
 *  BASIC gear (straight into bag.gear) and has no option crafting. */
export const HUNTS = {
  qilin: { key: 'mtw_qilin_bag', MATS: QILIN_MATS, GEAR: QILIN_GEAR, DROPS: QILIN_DROPS, eliteRare: () => ELITE_RARE, BOSS_DROP, BOSS_EXTRA, rate: DROP_RATE,
    mark: 'qilin_mark', markChance: MARK_CHANCE, icon: qilinIcon, opts: true, mainBag: true },   // mainBag: the Qilin Raid event loot goes into the real inventory
  yt: { key: 'mtw_yt_bag', MATS: YT_MATS, GEAR: YT_GEAR, BASIC: YT_BASIC, basicDrop: YT_BASIC_DROP, DROPS: YT_DROPS, eliteRare: (id) => YT_ELITE_RARE[id] || [],
    setDrop: YT_SET_DROP, lootMul: YT_LOOT_MUL, perStage: YT_PER_STAGE, wearStage: YT_WEAR_STAGE, mainBag: true, BOSS_DROP: YT_BOSS_DROP, BOSS_EXTRA: YT_BOSS_EXTRA, rate: YT_DROP_RATE, mark: 'yt_badge', markChance: YT_BADGE_CHANCE, icon: ytIcon, opts: false },
};
const HU = (h) => HUNTS[h] || HUNTS.qilin;
/** A material or a piece of gear of a hunt: { th, tier, ... }. */
export const huntItem = (h, id) => { const U = HU(h); return U.MATS[id] || U.GEAR[id] || (U.BASIC && U.BASIC[id]) || null; };

/** The bag of a hunt: the TEST bag in localStorage, or (p = a profile: Chapter 1 in the real game) profile.huntBags[h] in the save. */
export function loadBag(h = 'qilin', p = null) {
  let b = null;
  if (p) { p.huntBags = p.huntBags && typeof p.huntBags === 'object' ? p.huntBags : {}; b = p.huntBags[h]; }
  else try { b = JSON.parse(localStorage.getItem(HU(h).key) || 'null'); } catch (e) { b = null; }
  b = b && typeof b === 'object' ? b : {};
  if (p) p.huntBags[h] = b;
  if (p && HU(h).mainBag) {   // the materials ARE the main bag's stacks (plus a one-time move of the old bag-only ones)
    const inv = inventoryOf(p);
    if (!b.matsMoved) { if (b.mats) for (const id in b.mats) if (b.mats[id] > 0) storeEntry(p, { id, n: b.mats[id] }); b.matsMoved = true; }   // once (a NEW bag has nothing to move: bug 2026-10-30, its mats were stored twice)
    b.mats = {}; for (const id in HU(h).MATS) b.mats[id] = inv.material.reduce((a, s) => a + (s.id === id ? s.n : 0), 0);
  }
  b.mats = b.mats || {}; b.gear = b.gear || {}; b.worn = b.worn || {}; b.opts = b.opts || {}; b.coins = b.coins || {}; for (const k of COIN_KINDS) b.coins[k] = b.coins[k] || 0;
  return b;
}
/** The dropped tokens are the GAME'S tokens (bug 2026-10-29: "ในหน้าหลักบัค แสดงเงินแค่ 2 หน่วย" - they sat in huntBags.<h>.coins, which
 *  nothing reads): silver -> Silver Tokens (game.save.feathers), gold -> the adventurer's Gold Token. Also moves coins already
 *  stuck in a hunt bag of the profile. -> {silver, gold} added */
export function bankHuntCoins(game, p, coins = null) {
  const out = { silver: 0, gold: 0 };
  if (!game || !game.save || !p) return out;
  const add = (k, n) => { n = Math.max(0, Math.floor(+n || 0)); if (!n) return; if (k === 'silver') { game.save.feathers = (+game.save.feathers || 0) + n; out.silver += n; } else if (k === 'gold') { addGold(p, n); out.gold += n; } };
  if (coins) for (const [k, n] of coins) add(k, n);
  for (const b of Object.values(p.huntBags || {})) if (b && b.coins) for (const k of ['silver', 'gold']) if (b.coins[k] > 0) { add(k, b.coins[k]); b.coins[k] = 0; }
  if ((out.silver || out.gold) && game.persist) game.persist();
  return out;
}
export function saveBag(b, h = 'qilin', p = null, game = null) {
  if (p) {
    if (HU(h).mainBag) {   // write the material counts back into the main bag
      const inv = inventoryOf(p);
      for (const id in HU(h).MATS) {
        const want = Math.max(0, b.mats[id] || 0), had = inv.material.reduce((a, s) => a + (s.id === id ? s.n : 0), 0), nw = p.newIds && p.newIds[id];
        inv.material = inv.material.filter((s) => s.id !== id); if (want) storeEntry(p, { id, n: want });
        if (p.newIds) { const n = (nw || 0) + Math.max(0, want - had); if (n > 0) p.newIds[id] = n; else delete p.newIds[id]; }   // only real gains count as NEW (bug 2026-10-30: every craft re-marked the leftovers NEW)
      }
    }
    p.huntBags = p.huntBags || {}; p.huntBags[h] = Object.assign({}, b, { mats: {} }); if (game && game.persist) game.persist(); return;
  }
  try { localStorage.setItem(HU(h).key, JSON.stringify(b)); } catch (e) { /* no storage */ } }

/** Roll the drops of one kill: [[id, n], ...] (YT hunt: + one random Lv 1 basic piece now and then). */
export function rollDrops(def, h = 'qilin', stage = 0, mul = null) {
  const U = HU(h), out = [], add = (id, n) => { if (n > 0) out.push([id, n]); }, L = mul != null ? mul : U.lootMul || 1, ok = (ch) => rng.next() < ch * L;
  if (!def) return out;
  const S = U.setDrop && (!stage || stage <= U.setDrop.upTo) ? U.setDrop : null;   // a ready-made set piece (YT: early stages only)
  const basic = (ch) => {   // wearables keep their own rate - no loot cut (user 2026-10-29: "ไม่เคยได้ไอเทมสวมใส่เลย")
    if (U.BASIC && rng.next() < ch) { const ids = Object.keys(U.BASIC); add(ids[rng.int(0, ids.length - 1)], 1); }
    const sc = S && (ch === U.basicDrop.boss ? S.boss : ch === U.basicDrop.elite ? S.elite : S.minion);
    if (sc && rng.next() < sc) { const ids = Object.keys(U.GEAR); add(ids[rng.int(0, ids.length - 1)], 1); }
  };
  if (U.BOSS_DROP[def.id]) {
    add(U.BOSS_DROP[def.id], 1);
    for (const [id, ch, a, b] of U.BOSS_EXTRA) if (ok(ch)) add(id, rng.int(a, b));
    basic(U.basicDrop && U.basicDrop.boss);
    return out;
  }
  if (def.boss) {   // a non-hunt boss that joined the fight (a dragon helper): the shared boss extras, no boss part
    for (const [id, ch, a, b] of U.BOSS_EXTRA) if (rng.next() < ch) add(id, rng.int(a, b));
    return out;
  }
  const tbl = U.DROPS[def.id]; if (!tbl) return out;
  for (const [id, ch, a, b] of tbl) if (ok(ch * U.rate)) add(id, def.elite && b > 1 ? rng.int(a, b) : 1);
  if (def.elite) for (const [id, ch] of U.eliteRare(def.id)) if (ok(ch)) add(id, 1);
  if (ok(def.elite ? 1 : U.markChance)) add(U.mark, 1);
  basic(U.basicDrop && (def.elite ? U.basicDrop.elite : U.basicDrop.minion));
  return out;
}

/** Coins of one kill: [[kind, n], ...]. */
export function rollCoins(def, h = 'qilin', mul = null) {
  const tbl = HU(h).BOSS_DROP[def.id] || def.boss ? COIN_DROP.boss : def.elite ? COIN_DROP.elite : COIN_DROP.minion, out = [];
  for (const [k, ch, a, b] of tbl) if (rng.next() < ch * (mul != null ? mul : HU(h).lootMul || 1)) out.push([k, rng.int(a, b)]);
  return out;
}

function coin(ctx, x, y, r, kind, spin) {   // the token's own game icon, spinning (scaleX)
  ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(0.2, Math.abs(Math.cos(spin))), 1);
  drawSprite(ctx, COINS[kind].icon, 0, 0, { h: r * 2.2, ax: 0.5, ay: 0.5 });
  ctx.restore();
}

/** RARITY LIGHT (user 2026-10-29: "ไอเทมที่หล่น น่าจะมี vfx แสงของไอเทม เช่นคอมม่อน แรร์ ตามสีๆ เรืองแสงสวยๆ"): a soft halo in the
 *  tier colour all the way, and while it lies on the ground a light pillar (taller for rarer tiers) + rising motes. */
const TIER_FX = { common: { col: '#e8f4ff', halo: 26, beam: 0, motes: 0 }, rare: { col: '#5ac8ff', halo: 38, beam: 110, motes: 3 },
  token: { col: '#ffd84a', halo: 34, beam: 80, motes: 2 }, legend: { col: '#ffa83a', halo: 60, beam: 220, motes: 6 } };
const COIN_FX = { silver: 'common', gold: 'token', star: 'legend' };
function lootGlow(ctx, it, x, y, t, lying) {
  const F = TIER_FX[it.coin ? COIN_FX[it.coin] : it.tier] || TIER_FX.common, col = it.coin ? COINS[it.coin].col : F.col, p = 0.5 + 0.5 * Math.sin(t * 6);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y - 14, F.halo * (lying ? 1.15 : 0.8), col, (lying ? 0.45 : 0.3) + 0.15 * p);
  if (lying && F.beam) {   // light pillar
    const h = F.beam * (0.9 + 0.1 * p), w = F.halo * 0.55, g = ctx.createLinearGradient(0, y - h, 0, y);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col);
    ctx.globalAlpha = 0.35 + 0.15 * p; ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * 0.35, y - h); ctx.lineTo(x + w * 0.35, y - h); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    for (let i = 0; i < F.motes; i++) {   // motes drifting up the pillar
      const u = (t * 0.7 + i / F.motes) % 1, mx = x + Math.sin(i * 2.3 + t * 3) * w * 0.6, my = y - u * h;
      glow(ctx, mx, my, 7, '#ffffff', 0.7 * (1 - u));
    }
  }
  ctx.restore();
}

/** LOOT that really drops (user 2026-10-29: "เมื่อตายให้ของกระเด็นหล่นจากตัว ดรอปให้เห็นเลย"): every item / coin bursts out of the body,
 *  arcs and bounces onto the ground around it, lies sparkling for a moment, then zips up to the loot panel (top right). */
function dropFx(w, x, y, drops, coins, h = 'qilin') {
  const U = HU(h), items = drops.map(([id, n]) => { const M = huntItem(h, id) || {}, tier = M.basic ? 'rare' : M.recipe ? 'legend' : M.tier || 'common'; return { id, n, tier, legend: tier === 'legend' }; })
    .concat(coins.map(([k]) => ({ coin: k })));   // one coin per kind - the panel shows the amount
  items.forEach((it, i) => {
    const ang = -Math.PI / 2 + (rng.next() - 0.5) * 2.4, sp = 260 + rng.next() * 260, gx = x + Math.cos(ang) * sp * 0.55, gy = y + 20 + rng.range(-40, 50);
    const vy0 = -520 - rng.next() * 260, T1 = 0.55 + rng.next() * 0.2, lie = it.legend ? 1.7 : it.tier === 'rare' || it.coin === 'star' ? 1.2 : 0.9, T2 = T1 + lie, T3 = T2 + 0.55, spin0 = rng.next() * 6;
    spawnEffect(w, { x: gx, y: gy, life: T3, topLayer: true, top(e, ctx) {
      const t = e.t; let px, py, s = it.legend ? 1.25 : 1, a = 1;
      if (t < T1) { const u = t / T1; px = x + (gx - x) * u; py = y + (gy - y) * u + vy0 * u * (1 - u) * T1 * 1.2; }   // flying arc
      else if (t < T2) { const b = Math.abs(Math.sin((t - T1) * 14)) * 18 * Math.max(0, 1 - (t - T1) * 3); px = gx; py = gy - b; }   // bounce, then lie
      else { const u = Math.min(1, (t - T2) / (T3 - T2)), c = w.camera, P = lootAnchor(w), tx = c ? c.x + (P.x - W / 2) / (c.zoom || 1) : gx, ty = c ? c.y + (P.y - H / 2) / (c.zoom || 1) : gy - 400;
        px = gx + (tx - gx) * u * u; py = gy + (ty - gy) * u * u; s *= 1 - u * 0.5; a = 1 - u * 0.6; }   // zip to the loot panel
      ctx.save(); ctx.globalAlpha = a;
      lootGlow(ctx, it, px, py, t, t >= T1 && t < T2);
      if (it.coin) coin(ctx, px, py - 6, 13 * s, it.coin, spin0 + t * 9);
      else drawSprite(ctx, U.icon(it.id), px, py - 20 * s, { h: 52 * s, ax: 0.5, ay: 0.5 });
      ctx.restore();
    } });
  });
}

/** Hook a qilin-hunt room: listen to kills, roll, bank into the test bag, show the drops + the loot panel. */
export function installQilinDrops(w, h = 'qilin', prof = null) {
  if (w._qilinDrops) return; w._qilinDrops = true;
  const U = HU(h);
  w.qilinRun = { hunt: h, mats: {}, coins: { silver: 0, gold: 0, star: 0 }, log: [] };   // this fight's loot, for the panel
  // 1-5 PIECES PER STAGE (user 2026-10-29: "1-5 ชิ้นต่อด่าน ไม่เกิน"; Chapter 1, the real game): every stage rolls how many pieces it gives
  // (1..5) - materials, badges, wearables and the boss part all count; a boss stage keeps one of them for the boss part; a won stage
  // that dropped nothing gives one material at the end. (The battle-test hunt keeps the old free rolls.)
  const L = w.objective && w.objective.L, R = w.qilinRun;
  const bossStage = !!(L && L.stages && L.stages.some((s) => s.boss));
  if (prof && U.perStage) {
    R.target = rng.int(U.perStage[0], U.perStage[1]); R.given = 0;
    // WEARABLES get places of their own (user 2026-10-29: "ทำไมอุปกรณ์สวมใส่ไม่ดรอปเลย" - the materials filled the 1-5 first): a stage keeps
    // one place for a Lv 1 basic piece (U.wearStage.basic of the stages) and, in the early stages, one for a set piece (U.wearStage.set);
    // a kill may drop them, else they come at the win
    const st = (L && (L.ch1 || (L.ch2 ? 20 : 0))) || 0, WS = U.wearStage || {};
    R.wantBasic = rng.next() < (WS.basic || 0); R.wantSet = !!(U.setDrop && st && st <= U.setDrop.upTo && rng.next() < (WS.set || 0));
    R.target = Math.max(R.target, (bossStage ? 1 : 0) + (R.wantBasic ? 1 : 0) + (R.wantSet ? 1 : 0)) + armyTrip(prof, 'dropPlus');   // TREASURE HUNTER: +1 piece per stage
  }
  const isBasic = (id) => !!(U.BASIC && U.BASIC[id]), isSet = (id) => !!U.GEAR[id];
  const give = (drops, coins, x, y) => {   // bank + show + list on the results page
    if (!drops.length && !coins.length) return;
    const bag = loadBag(h, prof);
    for (const [id, n] of drops) {
      if ((U.BASIC && U.BASIC[id]) || U.GEAR[id]) bag.gear[id] = (bag.gear[id] || 0) + n;   // a ready-made piece (Lv 1 basic / set)
      else { bag.mats[id] = (bag.mats[id] || 0) + n; R.mats[id] = (R.mats[id] || 0) + n; }
      feed(R, id, n, w.time);
    }
    for (const [k, n] of coins) { if (!(prof && w.game) || k === 'star') bag.coins[k] = (bag.coins[k] || 0) + n; R.coins[k] += n; }   // the game's tokens go to the wallet below
    saveBag(bag, h, prof, w.game);
    const run = prof && w.game && w.game.run;
    if (prof && w.game && coins.length) { const got = bankHuntCoins(w.game, prof, coins.filter(([k]) => k !== 'star')); if (run) { run.coinSilver = (run.coinSilver || 0) + got.silver; run.coinGold = (run.coinGold || 0) + got.gold; } }   // results page: + these Silver Tokens (bug 2026-10-30: "silver token ยังไม่เพิ่มตอนจบเกมหน้าสรุป")   // the results page lists them (scenes/results.js run.huntLoot) - already in the bag, never granted twice
    if (run) { run.huntLoot = run.huntLoot || []; for (const [id, n] of drops) run.huntLoot.push({ id, n, icon: U.icon(id), name: (huntItem(h, id) || {}).th }); }
    dropFx(w, x, y, drops, coins, h);
  };
  w.events.on('kill', ({ enemy }) => {
    const def = enemy && enemy.def; if (!def) return;
    const mul = prof ? YT_MAIN_MUL : null;   // the x0.2 loot rolls (YT_LOOT_MUL)
    let drops = rollDrops(def, h, (L && (L.ch1 || (L.ch2 ? 20 : 0))) || 0, mul);
    const part = U.BOSS_DROP[def.id];
    if (L && L.eventDrop) drops = drops.map(([id, n]) => [id, id === part ? n : evCut(n)]).filter(([, n]) => n > 0);   // the Qilin Raid event: loot x GAME_RULES.eventDropRate, the boss part always
    if (R.target != null) {   // the stage's 1-5 pieces: one piece per entry (n = 1), the boss part always fits
      const kept = () => (bossStage && !R.partGiven ? 1 : 0) + (R.wantBasic ? 1 : 0) + (R.wantSet ? 1 : 0), room = () => R.target - R.given - kept();
      drops = drops.filter(([id]) => {
        if (id === part) { R.partGiven = true; R.given++; return true; }
        if (isBasic(id) && R.wantBasic) { R.wantBasic = false; R.given++; return true; }   // its own place
        if (isSet(id) && R.wantSet) { R.wantSet = false; R.given++; return true; }
        if (room() <= 0) return false; R.given++; return true;
      }).map(([id]) => [id, 1]);
    }
    // SILVER / GOLD COINS are not pieces (user 2026-10-29: "เหรียญ เงินและทอง ไม่ถือว่าเป็นไอเทมที่ดรอปได้ 1-5 ชิ้น ให้ดรอปได้เลย"): never in the
    // stage's 1-5, never cut by the x0.2 loot rule, and in Chapter 1 every foe killed rolls them (not only the hunt's own soldiers)
    let coins = prof || def.id in U.DROPS || part || def.boss ? rollCoins(def, h, prof ? 1 : mul) : [];
    if (prof) coins = coins.map(([k, n]) => (k === 'silver' ? [k, Math.floor(n * storySilverRate() * (1 + armyTrip(prof, 'silver')) + rng.next())] : k === 'gold' ? [k, Math.floor(n * (1 + armyTrip(prof, 'gold')) + rng.next())] : [k, n])).filter(([, n]) => n > 0);   // + SERVANT Silver / TAILOR Gold +10 %   // story Silver x storySilverRate (user 2026-11-01: -50%), rounded fairly
    if (L && L.eventDrop) coins = coins.map(([k, n]) => [k, evCut(n)]).filter(([, n]) => n > 0);
    give(drops, coins, enemy.x, enemy.y - (enemy.drawH || 100) * 0.35);
    if (part && w.fx && w.fx.sticker) w.fx.sticker(enemy.x, enemy.y - 260, `${(U.MATS[part] || {}).th || ''}!`, '#ffd84a');
  });
  if (R.target != null) w.events.on('roomWin', () => {   // the kept wearable places, and one material when nothing dropped all stage
    const pick = (o) => { const ids = Object.keys(o); return ids[rng.int(0, ids.length - 1)]; }, end = [];
    if (R.wantBasic) { end.push([pick(U.BASIC), 1]); R.wantBasic = false; }
    if (R.wantSet) { end.push([pick(U.GEAR), 1]); R.wantSet = false; }
    if (!R.given && !end.length) { const pool = Object.keys(U.MATS).filter((id) => U.MATS[id].tier === 'common'); end.push([pool[rng.int(0, pool.length - 1)], 1]); }
    if (!end.length) return;
    const c = (w.players || []).find((q) => q && !q.dead) || { x: w.arena.bounds.x + w.arena.bounds.w / 2, y: w.arena.bounds.y + w.arena.bounds.h / 2 };
    R.given += end.length; give(end, [], c.x + 80, c.y - 60);
  });
}

/** Where the loot bar sits: right under the minimap, right-aligned with it (top right when there is no minimap). */
function lootAnchor(w) { const r = minimapRect(w); return r ? { x: r.x + r.w - 150, y: r.y + r.h + 30 } : { x: W - 170, y: 40 }; }

/** One pickup line in the feed; the same item picked up again while its line is still showing just adds to it. */
function feed(R, id, n, t) {
  const old = R.log.find((l) => l.id === id && t - l.t < 2.5);
  if (old) { old.n += n; old.t = t; old.bump = t; } else R.log.push({ id, n, t, t0: t, bump: t });
  if (R.log.length > 12) R.log.splice(0, R.log.length - 12);
}

/** HUD (user 2026-10-29: "ลองทำ ui หาตำแหน่งดีๆ แสดงการดรอป"): a slim LOOT BAR under the minimap - coins + how many materials this
 *  fight - and under it a short PICKUP FEED: the last 4 pickups slide in from the right, stay 3.5 s and fade (boss parts gold-edged). */
const FEED_LIFE = 3.5;
export function drawQilinLoot(ctx, w) {
  const R = w && w.qilinRun; if (!R) return;
  const h = R.hunt || 'qilin', U = HU(h), A = lootAnchor(w), bw = 300, bh = 46, bx = A.x + 150 - bw, by = A.y - bh / 2, now = w.time;
  ctx.save();
  roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.fillStyle = 'rgba(14,11,22,0.78)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c9a050'; ctx.stroke();
  const nMat = Object.values(R.mats).reduce((a, b) => a + b, 0), lastT = R.log.length ? R.log[R.log.length - 1].bump : -9, pulse = Math.max(0, 1 - (now - lastT) / 0.5);
  drawSprite(ctx, U.icon(U.mark), bx + 30, by + bh / 2, { h: 34 + pulse * 8, ax: 0.5, ay: 0.5 });
  text(ctx, String(nMat), bx + 52, by + bh / 2 + 1, { size: 20, font: 'body', weight: 900, color: '#ffffff', sw: 3, align: 'left' });
  let cx = bx + 112;
  for (const k of COIN_KINDS) { coin(ctx, cx, by + bh / 2, 13, k, 0); text(ctx, String(R.coins[k] || 0), cx + 16, by + bh / 2 + 1, { size: 18, font: 'body', weight: 900, color: COINS[k].col, sw: 3, align: 'left' }); cx += 64; }
  const live = R.log.filter((l) => now - l.t < FEED_LIFE).slice(-4).reverse();   // newest on top
  live.forEach((l, i) => {
    const age = now - l.t0, fade = Math.min(1, (FEED_LIFE - (now - l.t)) / 0.6), slide = Math.max(0, 1 - age / 0.25), M = huntItem(h, l.id) || {}, legend = M.tier === 'legend' || !!M.recipe;
    const fw = 250, fh = 40, fx = bx + bw - fw + slide * 80, fy = by + bh + 10 + i * (fh + 6), pop = 1 + Math.max(0, 1 - (now - l.bump) / 0.3) * 0.25;
    ctx.globalAlpha = Math.max(0, fade) * (1 - slide);
    roundRect(ctx, fx, fy, fw, fh, 10); ctx.fillStyle = legend ? 'rgba(60,40,6,0.85)' : 'rgba(14,11,22,0.7)'; ctx.fill();
    ctx.lineWidth = legend ? 2.5 : 1.5; ctx.strokeStyle = legend ? '#ffd84a' : M.tier === 'rare' || M.basic ? '#7fd0ff' : 'rgba(201,160,80,0.6)'; ctx.stroke();
    if (legend) glow(ctx, fx + 24, fy + fh / 2, 30, '#ffd84a', 0.4);
    drawSprite(ctx, U.icon(l.id), fx + 24, fy + fh / 2, { h: 34, ax: 0.5, ay: 0.5 });
    text(ctx, M.th || l.id, fx + 48, fy + fh / 2 + 1, { size: 17, font: 'body', weight: 800, color: legend ? '#ffe08a' : '#ffffff', sw: 3, align: 'left' });
    text(ctx, '+' + l.n, fx + fw - 12, fy + fh / 2 + 1, { size: 18 * pop, font: 'body', weight: 900, color: '#9dff8a', sw: 3, align: 'right' });
  });
  ctx.restore();
}

/** Can the bag craft this piece? -> { ok, miss: [[id, have, need]] } */
export function canCraft(bag, gearId, h = 'qilin') {
  const g = HU(h).GEAR[gearId], miss = [];
  for (const id in g.recipe) { const have = bag.mats[id] || 0; if (have < g.recipe[id]) miss.push([id, have, g.recipe[id]]); }
  return { ok: !miss.length, miss };
}
export function craft(bag, gearId, h = 'qilin', p = null, game = null) {
  const c = canCraft(bag, gearId, h); if (!c.ok) return false;
  const g = HU(h).GEAR[gearId];
  for (const id in g.recipe) bag.mats[id] -= g.recipe[id];
  bag.gear[gearId] = (bag.gear[gearId] || 0) + 1;
  saveBag(bag, h, p, game); return true;
}

/** One random option line: { k, v, g } (stat key, value, grade). */
export function rollOpt() {
  const o = QILIN_OPTS[rng.int(0, QILIN_OPTS.length - 1)], r = rng.next(), g = r < QILIN_OPT_GRADE.legend.ch ? 'legend' : r < QILIN_OPT_GRADE.legend.ch + QILIN_OPT_GRADE.rare.ch ? 'rare' : 'normal';
  return { k: o.k, v: Math.round(rng.int(o.a, o.b) * QILIN_OPT_GRADE[g].mul), g };
}
export function optText(o) { const d = QILIN_OPTS.find((q) => q.k === o.k) || {}; return `${d.th || o.k} +${o.v}${d.pct ? '%' : ''}`; }
/** Marks the next option roll on this piece costs (0 = no piece crafted). */
export function optCost(bag, gearId) { if (!(bag.gear[gearId] > 0)) return 0; const n = (bag.opts[gearId] || []).length; return n < QILIN_OPT_COST.length ? QILIN_OPT_COST[n] : QILIN_OPT_REROLL; }
/** Roll an option on a crafted piece with Qilin Marks: fills the next slot, or re-rolls the weakest line when all 3 are full. -> the new line or null. */
export function craftOpt(bag, gearId) {
  const cost = optCost(bag, gearId); if (!cost || (bag.mats.qilin_mark || 0) < cost) return null;
  bag.mats.qilin_mark -= cost;
  const L = bag.opts[gearId] || (bag.opts[gearId] = []), o = rollOpt();
  if (L.length < QILIN_OPT_COST.length) L.push(o);
  else { let wi = 0; L.forEach((q, i) => { if (q.v * QILIN_OPT_GRADE[q.g].mul < L[wi].v * QILIN_OPT_GRADE[L[wi].g].mul) wi = i; }); L[wi] = o; }
  saveBag(bag); return o;
}

/** WHAT A STAGE REALLY DROPS (user 2026-10-30: "ในหน้า story ตรงด่านต่างๆ ให้มันแสดงผล ดรอปของในด่านจริงๆ"): the war map's drop row for a
 *  level, built from the same tables rollDrops / installQilinDrops use for its foes. foes = [{id, boss}] (game/march.js levelFoes),
 *  stage = the Chapter 1 stage number. -> [{id, icon, name, tag}] tag: 'boss' (the boss part) | 'rare' (elite / boss extras) |
 *  'gear' (Lv 1 basic wearable) | 'set' (a set piece, early stages) | '' (materials, most likely first). Coins are not listed here. */
export function stageDropPreview(foes, h = 'yt', stage = 0, defs = {}) {
  const U = HU(h), out = [], seen = new Set(), push = (id, tag, w) => { if (!id || seen.has(id)) return; seen.add(id); out.push({ id, icon: U.icon(id), name: (huntItem(h, id) || {}).th || id, tag, w }); };
  const mats = new Map();
  for (const f of foes) {
    if (f.boss) continue;
    for (const [id, ch] of U.DROPS[f.id] || []) mats.set(id, (mats.get(id) || 0) + ch);
  }
  [...mats.entries()].sort((a, b) => b[1] - a[1]).forEach(([id, w]) => push(id, '', w));
  for (const f of foes) if (!f.boss && defs[f.id] && defs[f.id].elite) for (const [id] of U.eliteRare(f.id)) push(id, 'rare');
  const boss = foes.find((f) => f.boss);
  if (boss && U.BOSS_DROP[boss.id]) { push(U.BOSS_DROP[boss.id], 'boss'); for (const [id] of U.BOSS_EXTRA) push(id, id === U.mark ? '' : 'rare'); }
  else if (U.mark) push(U.mark, '');
  if (U.BASIC) { const ids = Object.keys(U.BASIC); if (ids.length) push(ids[0], 'gear'); }
  if (U.setDrop && (!stage || stage <= U.setDrop.upTo)) { const ids = Object.keys(U.GEAR); if (ids.length) push(ids[0], 'set'); }
  return out;
}
