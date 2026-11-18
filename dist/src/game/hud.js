// In-room HUD (HUD agent). Screen space, drawn after the world (room.js calls renderHUD(ctx, world)).
// V4.2 layout: hero panels stacked top-left (H1 big), phase pill + flag pips bottom-right over the feathers; the
// sun/moon dial and the left phase bar are hidden (config HUD_SHOW_DIAL / HUD_SHOW_PHASEBAR) but still simulated.
// Original HUD layout: top-left sun/moon dial (V2 day/night: phase, countdown, flag pips) + journal/blessing/curse column,
// bottom-left "time until next phase" bar + room depth, bottom player panels, bottom-right feathers, top-right quest tracker, top-center SURVIVE plate /
// boss bar / boss name card, center announcements (QUEST START, WAVE n), CLEAR! stamp, off-screen arrows,
// low-HP / Fear vignettes. Per-world animation state (damage ghosts, pops, banners) lives in a WeakMap and is
// fed by world.events ('waveStart', 'bossIntro', 'bossPhase', 'roomStart', 'roomClear', 'playerDowned', 'phaseChange')
// plus objective.announce; world.daynight / world.altars are polled (phase banners, FLAG CAPTURED / LOST). Every field is read defensively; a failing section is skipped (warned once), never fatal.
import { input } from '../core/input.js';
import { drawReticle, reticleStyle } from './reticle.js';   // the aim reticle (Options > Aim Reticle)
import { duelOwnsTop } from './march_duel.js';   // DUEL UI TEST (bronze plates)
import { arrowMarker, roundRect, text, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { W } from '../core/engine.js';
import { MARCH_TIME } from './march.js';   // the battle's time of day effect text
import { clamp01 } from './hud_util.js';
import { drawPlayerPanels, drawSpiritPanels } from './hud_panels.js';
import { usesSkillBar, drawSkillBar, trainingUi } from './hud_skillbar.js';
import { drawCommandBar } from './command.js';
import { drawEmblem, drawLeftColumn, drawLightBar, drawDepth, drawFeathers, drawQuestTracker, drawPhaseCorner, drawJournalButton, lightFrac, flagWords } from './hud_widgets.js';
import { stepDayNight, phaseBannerFor } from './hud_daynight.js';
import { drawMinimap, minimapBottom } from './hud_minimap.js';
import { drawTopCenter, drawBossCard, drawAnnouncement, drawEndBanner, drawOffscreen, drawVignettes } from './hud_banners.js';

const STATES = new WeakMap();
const ANN_DUR = { quest: 1.7, wave: 1.6, phase: 2.8 };

function playerState() {
  return { ghost: 1, hold: 0, flash: 0, shake: 0, heal: 0, prevHp: -1, prevCd: 0, ready: 0, ultWas: false, ultFlash: 0,
    prevDash: 0, dashFlash: 0, pop: 0, wasDown: false };
}

function createState(world) {
  const st = {
    clock: world.time || 0, last: null, players: new Map(),
    counts: {}, pops: {},
    lightShown: lightFrac(world), lightPrev: lightFrac(world), lightFlash: 0,
    feathersShown: null,
    questT: world.time || 0, questDone: 0, questWasDone: !!(world.objective && world.objective.complete),
    bannerT: 0, bannerOn: false,
    bossRef: null, bossAlpha: 0, boss: { ghost: 1, hold: 0, flash: 0, prevHp: -1, phaseT: 0 },
    introT: -1, introBoss: null, introDone: false,
    queue: [], ann: null, lastObjAnn: null, pendingWave: null,
    questStartDone: (world.time || 0) > 1.5,
    player(p) { let s = this.players.get(p); if (!s) { s = playerState(); this.players.set(p, s); } return s; },
    count(key, n) {
      if (this.counts[key] != null && this.counts[key] !== n) this.pops[key] = 1;
      this.counts[key] = n;
    },
    pop(key) { return this.pops[key] || 0; },
  };
  // first seen mid-way through the room-start window (e.g. a late first render): show the sticker in progress
  const wt = world.time || 0;
  const noStart = trainingUi(world);   // Training grounds UI: no MISSION START
  if (!noStart && wt > 0.2 && wt < 0.2 + ANN_DUR.quest && !(world.cinematicT > 0)) {
    st.questStartDone = true;
    st.ann = { kind: 'quest', text: 'MISSION START', t: wt - 0.2, dur: ANN_DUR.quest };
  } else if (wt >= 0.2 + ANN_DUR.quest && !(world.node && world.node.type === 'boss')) st.questStartDone = true;
  if (noStart) st.questStartDone = true;   // Training grounds UI: no MISSION START (user 2026-10-22)
  const ev = world.events;
  if (ev && typeof ev.on === 'function') {
    ev.on('waveStart', (d) => { st.pendingWave = { n: d && d.n, at: st.clock }; });
    ev.on('bossIntro', (d) => { st.introBoss = (d && d.boss) || world.boss; st.introT = 0; });
    ev.on('bossPhase', () => { st.boss.phaseT = 1; });
    ev.on('roomStart', () => { if (!st.questStartDone) { st.questStartDone = true; enqueue(st, 'quest', 'MISSION START'); } });
    ev.on('roomClear', () => { st.questDone = 1; });
    ev.on('playerDowned', (d) => { const p = d && d.player; if (p) { const s = st.player(p); s.shake = 1; s.flash = 1; } });
    // day/night: world.daynight is polled each frame; the event only matters if the object is missing
    ev.on('phaseChange', (d) => { if (d && d.to) st.dnEvent = { to: d.to, from: d.from }; });
  }
  return st;
}

function enqueue(st, kind, textStr, data) {
  const t = String(textStr || '');
  if (!t) return;
  if (st.ann && st.ann.text === t && st.ann.t < 0.6) return;
  for (const q of st.queue) if (q.text === t) return;
  if (st.queue.length > 3) st.queue.shift();
  st.queue.push({ kind, text: t, t: 0, dur: ANN_DUR[kind] || 1.6, data: data || null });
}

function step(world, st, dt) {
  st.clock += dt;
  const o = world.objective;
  // --- announcements: objective.announce wins over the raw waveStart event
  const oa = o && o.announce;
  if (oa && oa !== st.lastObjAnn) {
    st.lastObjAnn = oa;
    st.pendingWave = null;
    // (an announcement already ~1.5 s old when first seen, e.g. after a skipped render, is stale)
    if (oa.text && !(oa.t > 1.5)) {
      const pb = phaseBannerFor(world, oa.text);
      if (pb) enqueue(st, 'phase', String(oa.text).toUpperCase(), pb);
      else enqueue(st, 'wave', flagWords(oa.text));
    }
  }
  if (st.pendingWave && st.clock - st.pendingWave.at > 0.05) {
    enqueue(st, 'wave', st.pendingWave.n ? 'WAVE ' + st.pendingWave.n : 'WAVE');
    st.pendingWave = null;
  }
  const cine = (world.cinematicT || 0) > 0 || (world.letterbox || 0) > 0.3;
  const bossRoom = (world.node && world.node.type === 'boss') || (o && o.type === 'boss');
  if (!st.questStartDone && !cine && st.clock > (bossRoom ? 4.5 : 0.3) && st.introT < 0) {
    st.questStartDone = true;
    st.queue.unshift({ kind: 'quest', text: 'MISSION START', t: 0, dur: ANN_DUR.quest });
  } else if (!st.questStartDone && st.introT >= 0 && st.introT > 3.3 && !cine) {
    st.questStartDone = true;
    st.queue.unshift({ kind: 'quest', text: 'MISSION START', t: 0, dur: ANN_DUR.quest });
  }
  if (world.over) { st.queue.length = 0; st.ann = null; }
  if (st.ann) {
    st.ann.t += dt;
    if (st.queue.length && st.ann.t > 1.0 && st.ann.t < st.ann.dur - 0.35) st.ann.t = st.ann.dur - 0.35;
    if (st.ann.t >= st.ann.dur) st.ann = null;
  }
  if (!st.ann && st.queue.length && !cine) st.ann = st.queue.shift();
  // --- day / night (phase banners, dial/bar animation, flag capture/loss)
  stepDayNight(world, st, dt, (kind, txt, data) => enqueue(st, kind, txt, data));
  // --- quest tracker
  if (!cine) st.questT += dt;
  const done = !!(o && o.complete);
  if (done && !st.questWasDone) st.questDone = 1;
  st.questWasDone = done;
  st.questDone = Math.max(0, st.questDone - dt * 1.2);
  // --- survive banner
  let bn = null;
  try { bn = o && o.banner ? o.banner() : null; } catch (e) { bn = null; }
  if (bn) { if (!st.bannerOn) st.bannerT = 0; st.bannerT += dt; st.bannerOn = true; } else st.bannerOn = false;
  // --- light bar
  const lf = lightFrac(world);
  if (lf > st.lightPrev + 0.05) st.lightFlash = 1;
  st.lightPrev = lf;
  st.lightShown += (lf - st.lightShown) * Math.min(1, dt * 10);
  if (Math.abs(lf - st.lightShown) < 0.002) st.lightShown = lf;
  st.lightFlash = Math.max(0, st.lightFlash - dt * 2);
  // --- feathers count-up
  const fe = ((world.game && world.game.save && world.game.save.feathers) || 0) + ((world.run && world.run.feathers) || 0);
  if (st.feathersShown == null) st.feathersShown = fe;
  if (Math.round(st.feathersShown) !== fe) {
    st.feathersShown += Math.sign(fe - st.feathersShown) * Math.max(dt * 20, Math.abs(fe - st.feathersShown) * dt * 4);
    if (Math.abs(fe - st.feathersShown) < 0.5) { st.feathersShown = fe; }
    st.pops.feather = 1;
  }
  for (const k in st.pops) st.pops[k] = Math.max(0, st.pops[k] - dt * 3.5);
  // --- players
  for (const p of world.players || []) {
    if (!p) continue;
    const s = st.player(p);
    const f = p.downed ? 0 : clamp01((p.hp || 0) / (p.maxHp || 1));
    if (s.prevHp < 0) { s.prevHp = f; s.ghost = f; }
    if (f < s.prevHp - 0.001) { s.flash = 1; s.shake = Math.min(1, s.shake + 0.35 + (s.prevHp - f) * 3); s.hold = 0.45; }
    else if (f > s.prevHp + 0.004) s.heal = 1;
    s.prevHp = f;
    if (s.ghost < f) s.ghost = f;
    else if (s.hold > 0) s.hold -= dt;
    else s.ghost = Math.max(f, s.ghost - dt * 0.9);
    s.flash = Math.max(0, s.flash - dt * 5);
    s.shake = Math.max(0, s.shake - dt * 3.5);
    s.heal = Math.max(0, s.heal - dt * 2.5);
    const cd = p.skillCd || 0;
    if (s.prevCd > 0.02 && cd <= 0.02) s.ready = 1;
    s.prevCd = cd;
    s.ready = Math.max(0, s.ready - dt * 2.8);
    const full = (p.energy || 0) >= 100;
    if (full && !s.ultWas) s.ultFlash = 1;
    s.ultWas = full;
    s.ultFlash = Math.max(0, s.ultFlash - dt * 1.8);
    const dc = p.dashCd || 0;
    if (s.prevDash > 0.02 && dc <= 0.02) s.dashFlash = 1;
    s.prevDash = dc;
    s.dashFlash = Math.max(0, s.dashFlash - dt * 4);
    if (s.wasDown && !p.downed) s.pop = 1;
    s.wasDown = !!p.downed;
    s.pop = Math.max(0, s.pop - dt * 3);
  }
  // --- boss
  // the big bar's boss died first (user 2026-11-01: "เวลาตัวสุดท้ายตายก่อน หลอดเลือดตรงกลางที่ยาวสุด มันจะบัค หลอดเลือดตัวอื่นๆหายไปหมด"):
  // promote a living helper boss to the big bar at once, so the other bars never fade out with the dead one
  const alive = (e) => e && !e.dead && !e._killed && (e.hp || 0) > 0;
  let b = world.boss || (st.introBoss && !st.introBoss.dead ? st.introBoss : null);
  if (!alive(b)) { const nx = (world.enemies || []).find((e) => e.boss && alive(e)); if (nx) { b = nx; if (world.boss && !alive(world.boss)) world.boss = nx; } }
  if (b && !b.dead && !(b._killed && (b.hp || 0) <= 0 && st.bossAlpha <= 0)) {
    if (st.bossRef !== b) { const was = st.bossRef; st.bossRef = b; st.boss = { ghost: 1, hold: 0, flash: 0, prevHp: -1, phaseT: 0 }; if (was && !alive(was)) st.bossAlpha = Math.max(st.bossAlpha, 0.6); }
  }
  if (st.bossRef) {
    const bb = st.bossRef, bs = st.boss;
    const f = clamp01((bb.hp > 0 ? bb.hp : 0) / (bb.maxHp || 1));
    if (bs.prevHp < 0) { bs.prevHp = f; bs.ghost = f; }
    if (f < bs.prevHp - 0.0005) { bs.flash = Math.min(1, bs.flash + 0.5); bs.hold = 0.5; }
    bs.prevHp = f;
    if (bs.ghost < f) bs.ghost = f; else if (bs.hold > 0) bs.hold -= dt; else bs.ghost = Math.max(f, bs.ghost - dt * 0.6);
    bs.flash = Math.max(0, bs.flash - dt * 6);
    bs.phaseT = Math.max(0, bs.phaseT - dt * 1.5);
    const gone = bb.dead || bb._killed || f <= 0;
    st.bossAlpha = gone ? Math.max(0, st.bossAlpha - dt * 1.2) : Math.min(1, st.bossAlpha + dt * 2.5);
    if (gone && st.bossAlpha <= 0) st.bossRef = null;
  }
  // --- boss intro card (event, or detected from the cinematic when the event was missed)
  if (st.introT < 0 && world.boss && (world.cinematicT || 0) > 0 && !st.introDone) { st.introBoss = world.boss; st.introT = Math.max(0, 2.6 - world.cinematicT); }
  if (st.introT >= 0) { st.introT += dt; if (st.introT > 3.3) st.introDone = true; }
}

const warned = new Set();
function safe(name, fn) {
  const prof = HUD_PROF.on ? performance.now() : 0;
  try { fn(); } catch (e) {
    if (!warned.has(name)) { warned.add(name); console.warn('[hud] ' + name + ' failed:', e && e.message ? e.message : e); }
  }
  if (prof) { if (HUD_PROF.flush) HUD_PROF.flush(); HUD_PROF.ms[name] = (HUD_PROF.ms[name] || 0) + performance.now() - prof; }
}
/** HUD state of a world (layout tests: st.questBottom / st.pillTop), or null before its first render. */
export function hudState(world) { return STATES.get(world) || null; }
/** Perf tools: set HUD_PROF.on = true to accumulate ms per HUD part in HUD_PROF.ms (flush: optional GPU sync fn). */
export const HUD_PROF = { on: false, ms: {}, flush: null };

/** Draw the HUD for a World (screen space). */
export function renderHUD(ctx, world) {
  if (!ctx || !world || world.hudHidden) return;
  let st = STATES.get(world);
  if (!st) { st = createState(world); STATES.set(world, st); }
  // timers follow world time (pauses with the world, stays in sync when frames are skipped);
  // T (unscaled game time) only drives looping pulses
  const wt = world.time || 0;
  const dt = st.last == null ? 0 : Math.max(0, Math.min(10, wt - st.last));
  st.last = wt;
  safe('step', () => step(world, st, dt));
  const T = world.game && typeof world.game.time === 'number' ? world.game.time : wt;
  const lb = clamp01(world.letterbox || 0);
  const hudA = clamp01(1 - lb * 1.6);
  ctx.save();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingQuality = 'low';   // PERF: portraits / icons are pre-sized caches; 'high' resampling cost ~2x GPU time
  safe('vignettes', () => drawVignettes(ctx, world, T));
  if (hudA > 0) {
    ctx.globalAlpha = hudA;
    safe('emblem', () => drawEmblem(ctx, world, st, T));
    safe('leftColumn', () => drawLeftColumn(ctx, world, st, T));
    safe('lightBar', () => drawLightBar(ctx, world, st, T));
    safe('depth', () => drawDepth(ctx, world));
    // V5.2: right-hand blocks first - the right hero column (H5+) and the ally panels fit between their measured edges
    // (st.questBottom / st.pillTop) in this same frame
    const fm = usesSkillBar(world);   // FORMATION prototype: no Silver Tokens / TAB journal button (user 2026-10-22), DAY pill under the minimap
    if (!fm) safe('feathers', () => drawFeathers(ctx, world, st, T));
    if (!fm) safe('journal', () => drawJournalButton(ctx, world, st, T));
    if (!fm) safe('phasePill', () => drawPhaseCorner(ctx, world, st, T));   // FORMATION: no DAY / NIGHT pill (user 2026-10-22)
    if (!duelOwnsTop(world)) safe('minimap', () => drawMinimap(ctx, world, st, T));   // DUEL UI TEST: the plates take the corners
    // (MARCH time-of-day medallion removed 2026-10-29 with the battle day / night system: drawMarchTime below is unused)   // MARCH: the battle's time of day (new Three Kingdoms medallions, icons/time_*)
    if (!(world.objective && world.objective.hideQuest) && !(world.arena && world.arena.sideView)) safe('quest', () => drawQuestTracker(ctx, world, st, T));   // Bot Battle: no quest panel
    else st.questBottom = minimapBottom(world);
    if (usesSkillBar(world)) { safe('skillbar', () => drawSkillBar(ctx, world, T)); if (world.objective && (world.objective.type === 'botbattle' || world.objective.type === 'march' || (world.arena && world.arena.sideView)) && !duelOwnsTop(world)) safe('commands', () => drawCommandBar(ctx, world, T)); }   // orders need generals   // FORMATION prototype: bottom skill row, no left hero stack
    else safe('panels', () => drawPlayerPanels(ctx, world, st, T));
    if (!fm) safe('spirits', () => drawSpiritPanels(ctx, world, T, st));   // FORMATION: summons have bottom cards
    safe('offscreen', () => drawOffscreen(ctx, world, T, st));
    ctx.globalAlpha = 1;
  }
  safe('topCenter', () => drawTopCenter(ctx, world, st, T, hudA));
  safe('bossCard', () => drawBossCard(ctx, world, st));
  safe('announce', () => drawAnnouncement(ctx, world, st));
  safe('end', () => drawEndBanner(ctx, world, st));
  safe('reticle', () => drawAimReticle(ctx, world, T));
  ctx.restore();
}
/** AIM RETICLE in every side-view fight (user 2026-10-30: "จะเอาไปใส่ในทุกๆระบบเลยของฉากสู้"): where the mouse aims, the player's
 *  chosen look (Options > Aim Reticle, game/reticle.js; default 3). PvP draws its own (game/pvp.js renderPlayHud). */
function drawAimReticle(ctx, world, T) {
  if (!(world.arena && world.arena.sideView) || world.over || (world.run && world.run.training && world.run.training.pvp)) return;
  const g = world.game; if (g && g.overlays && g.overlays.length) return;
  const kb = input.state('kb1'); if (!kb || !kb.aimMouse) return;
  const me = (world.players || []).find((p) => !p.isBot && p.dev === 'kb1' && !p.dead && !p.downed && !p.out);
  if (!me) return;
  drawReticle(ctx, kb.mouseX, kb.mouseY, T, reticleStyle(g), '#7fc0ff');
}

/** Red â–¼ markers over elites (world space) â€” optional helper for the enemy owner. */
export function renderOverheadMarkers(ctx, world) {
  for (const e of world.enemies || []) {
    if (e && e.elite && !e._killed && !e.dead) arrowMarker(ctx, e.x, e.y - (e.drawH || 100) - 40, 16);
  }
}


/** MARCH battles keep the war map's time of day (game/march.js MARCH_TIME): a Three Kingdoms medallion (icons/time_<phase>,
 *  user 2026-10-25: "เวลากลางวันกลางคืน ให้เปลี่ยนใหม่หมด ใช้ภาพใหม่หมด ... ให้แก้ไขในฉากสู้ด้วย") + its Thai name and effect,
 *  under the minimap. */
const TIME_NAME = { day: 'กลางวัน', dusk: 'โพล้เพล้', night: 'กลางคืน', dawn: 'รุ่งเช้า' };
function drawMarchTime(ctx, world, st) {
  const ph = (world.march && world.march.phase) || 'day', id = 'icons/time_' + ph;
  const y0 = (st && st.minimapBottom) || 190, x = W - 70, y = y0 + 56, r = 44;
  ctx.save();
  roundRect(ctx, x - 230, y - 30, 200, 60, 22); ctx.fillStyle = 'rgba(20,12,8,0.82)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c9a050'; ctx.stroke();
  text(ctx, TIME_NAME[ph] || ph, x - 130, y - 8, { size: 24, font: 'body', weight: 900, color: ph === 'night' ? '#cfe0ff' : '#ffe6a0', sw: 3 });
  const fx = (MARCH_TIME[ph] && MARCH_TIME[ph].fx) || '';
  text(ctx, fx.split(' · ')[0], x - 130, y + 15, { size: 15, font: 'body', weight: 700, color: '#d8c8a8', sw: 2, maxWidth: 190 });
  if (assets.has(id)) drawSprite(ctx, id, x, y, { ax: 0.5, ay: 0.5, h: r * 2, raw: true });
  ctx.restore();
}
