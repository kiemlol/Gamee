// GUIDED FIRST STEPS after the tutorial (user 2026-10-20). Only for NEW adventurers (game/tutorial.js finishTutorial sets
// profile.tutorial.guide = 'book'); older saves never see it. Steps (saved in profile.tutorial, resumed when the camp
// opens again):
//   'book'       the camp points at the BOOK PILE (arrow + card + Milo): only MyBook can be opened (walking is free). MyBook
//                runs in guided mode (scenes/mybook.js params.guided): only "Book of Heroes" (book1) opens and ONE hero is
//                FREE - Milo pays (grantGuideHero: no Moon / Star Tokens spent, profile.tutorial.freeHero, once).
//   'adventure'  the camp points at ADVENTURE!; the lobby seats your job hero + Milo + the new hero (kept that way), the
//                difficulty screen stays on Normal (the easiest), the map card says "pick the first stage"; the room HUD
//                counts stages. After 3 won rooms in that run: a short congratulation (Milo + Bruno, overlay
//                'guidecongrats') and the guide is done - the RUN CONTINUES as normal free play (retreat any time).
//                A lost / abandoned run keeps the step: the camp asks again.
//   'done'
// Skip: HOLD Esc (or pad Start/B) on the camp guide card, ~0.8 s: the free hero is still granted (first hero of the book
// you do not own), the guide ends. Prompts / labels are English UI; Milo's / Misa's lines are speech (Thai: th_tutorial.js).
import { HEROES, HERO_ORDER } from '../data/heroes.js';
import { bookById } from '../data/mybook.js';
import { activeProfile, heroUnlocked, grantHero, heroLoaned } from './profile.js';
import { bookState } from './mybook.js';
import { input } from '../core/input.js';
import { W, H } from '../core/engine.js';
import { text, glow, roundRect, panel, measure, wrapText } from '../core/render.js';
import { chunky, drawKeys, keysWidth, anyTok } from '../scenes/screens_ui.js';
import { say } from '../core/i18n.js';

export const GUIDE_BOOK = 'book1';
export const GUIDE_ROOMS = 3;
const HOLD = 0.8;
/** Speech (Milo / Misa / Bruno). {hero} = the free hero, {name} = the adventurer. Thai: i18n/th_tutorial.js. */
export const GUIDE_LINES = {
  book: 'Psst! Misa keeps books full of heroes. Pick a new friend from the Chronicle of Heroes. I will pay!',
  bookNag: 'The book pile first! Misa is waiting.',
  misa: 'Milo is paying? How sweet! Open the Chronicle of Heroes and pick one friend.',
  free: 'Put it on my tab!',
  notThat: 'First one first! Open the Chronicle of Heroes.',
  pickFirst: 'Pick your free hero first!',
  adventure: 'Time to try our new team! Press GO! GO!',
  advNag: 'Adventure first, shopping later!',
  lobby: 'Our team: you, me and {hero}. Ready up!',
  difficulty: 'Normal is the gentlest road. Take it!',
  map: 'Pick the first stage on the map.',
  room: 'Clear three stages together!',
  done1: 'Three stages cleared! You are a real adventurer now, {name}!',
  done2: 'Ha! Fine work out there. Bring me your loot, I will make it shine.',
  done3: 'Keep going as far as you like, or head back to camp any time.',
  joined: '{hero} joined your team!',
  bookCard: "Go see Misa's books (walk there, press E or L). One hero is on me!",
  advCard: 'Press GO! GO! We clear three stages with {hero}.',
};

// ------------------------------------------------------------------ state
// the 'book' step is gone with the MyBook book screen (2026-10-31): an old save still at it simply has no guide any more
export function guideOf(p) { const t = p && p.tutorial; return t && t.guide === 'adventure' && t.step === 'done' ? t.guide : null; }
export function startGuide(p) { if (p && p.tutorial && !p.tutorial.guide) p.tutorial.guide = 'book'; }
export function setGuide(game, p, step) { if (!p || !p.tutorial) return; p.tutorial.guide = step; if (game && game.persist) game.persist(); }
/** The free hero (Milo pays): exactly once per adventurer, a hero of the Book of Heroes not owned yet. */
export function grantGuideHero(game, p, heroId, bookId = GUIDE_BOOK) {
  const t = p && p.tutorial;
  if (!p || !t) return { ok: false, reason: 'none' };
  if (t.freeHero) return { ok: false, reason: 'claimed', hero: t.freeHero };
  const b = bookById(bookId);
  if (!b || !b.heroes.some((r) => r.id === heroId) || !HEROES[heroId]) return { ok: false, reason: 'book' };
  if (heroUnlocked(p, heroId) && !heroLoaned(p, heroId)) return { ok: false, reason: 'owned' };
  const g = grantHero(p, heroId);
  if (!g.ok) return { ok: false, reason: 'owned' };
  t.freeHero = heroId;
  bookState(p).bought.push({ hero: heroId, book: b.id, cost: 0, cur: 'milo', at: Date.now() });
  if (t.guide === 'book') t.guide = 'adventure';
  if (game && game.persist) game.persist();
  return { ok: true, hero: heroId, weaponUid: g.weaponUid };
}
/** First hero of the Book of Heroes this adventurer does not own (skip path). */
export function defaultFreeHero(p) { const b = bookById(GUIDE_BOOK); const r = b && b.heroes.find((h) => HEROES[h.id] && !heroUnlocked(p, h.id)); return r ? r.id : null; }
/** Skip the guide: the free hero is still granted (once), the guide ends. */
export function skipGuide(game, p) {
  if (!p || !p.tutorial) return null;
  let hero = p.tutorial.freeHero || null;
  if (!hero) { const id = defaultFreeHero(p); if (id && grantGuideHero(game, p, id).ok) hero = id; }
  p.tutorial.guide = 'done'; p.tutorial.guideSkipped = true;
  if (game && game.persist) game.persist();
  return hero;
}
export const freeHeroOf = (p) => (p && p.tutorial && HEROES[p.tutorial.freeHero] ? p.tutorial.freeHero : null);
const fill = (s, p) => String(s).replace(/\{hero\}/g, freeHeroOf(p) ? HEROES[freeHeroOf(p)].name : 'our friend').replace(/\{name\}/g, (p && p.name) || '');
const wins = (run) => (run && Array.isArray(run.roomLog) ? run.roomLog.filter((r) => r && r.result === 'win').length : 0);
export function guideRunRooms(run) { return run && run.guide ? Math.max(0, wins(run) - (run.guide.wins0 || 0)) : 0; }

// ------------------------------------------------------------------ drawing
/** Guide card: title, sub line (speech-translated when `speech`), optional keys, progress, hold-to-skip ring. */
export function drawGuideCard(ctx, o) {
  const w = o.w || 820, h = o.h || 132, cx = o.cx != null ? o.cx : W / 2, x = cx - w / 2, y = o.y != null ? o.y : 120, t = o.t || 0;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 6, y + 8, w, h, 22); ctx.fill();
  panel(ctx, x, y, w, h, 'dark', { seed: 93, alpha: 0.94 });
  ctx.lineWidth = 4; ctx.strokeStyle = '#7fe0ff'; roundRect(ctx, x, y, w, h, 20); ctx.stroke();
  glow(ctx, x + 40, y + 34, 60, '#7fe0ff', 0.25 + 0.1 * Math.sin(t * 4));
  text(ctx, o.tag || 'GUIDE', x + 22, y + 26, { size: 18, font: 'body', weight: 800, color: '#7fe0ff', sw: 0, align: 'left' });
  chunky(ctx, o.title, cx, y + (o.wrap ? 62 : 46), o.wrap ? 34 : 42, { gradient: ['#f0fbff', '#7fe0ff'], maxWidth: w - (o.wrap ? 40 : 220) });
  if (o.sub && o.wrap) wrapText(ctx, o.speech ? say(o.sub) : o.sub, cx, y + 104, w - 44, 30, { size: 22, weight: 800, italic: !!o.speech, color: '#fff4dc', stroke: '#140a10', sw: 4, align: 'center', maxLines: 3 });
  else if (o.sub) text(ctx, o.speech ? say(o.sub) : o.sub, cx, y + 96, { size: 25, font: 'body', weight: 800, italic: !!o.speech, color: '#fff4dc', stroke: '#140a10', sw: 5, maxWidth: w - 60 });
  if (o.progress) {
    const [n, of] = o.progress;
    for (let i = 0; i < of; i++) { ctx.beginPath(); ctx.arc(x + w - 30 - (of - 1 - i) * 28, y + h - 20, 9, 0, Math.PI * 2); ctx.fillStyle = i < n ? '#7fffa0' : 'rgba(255,255,255,0.2)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0a0612'; ctx.stroke(); }
  }
  if (o.skip != null) {
    const tok = anyTok('back'), lbl = 'Hold to Skip', lw = measure(ctx, lbl, 18, 'body', 800), kw = keysWidth(ctx, [tok], 18);
    const sx = x + w - 30 - (lw + kw + 44), sy = y + 26;
    drawKeys(ctx, [tok], sx, sy, 18);
    text(ctx, lbl, sx + kw + 8, sy + 1, { size: 18, font: 'body', weight: 800, color: '#cdbb98', sw: 0, align: 'left' });
    const k = Math.max(0, Math.min(1, o.skip / HOLD));
    ctx.beginPath(); ctx.arc(x + w - 30, sy, 9, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.stroke();
    if (k > 0) { ctx.beginPath(); ctx.arc(x + w - 30, sy, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.strokeStyle = '#ffd27a'; ctx.stroke(); }
  }
  ctx.restore();
}
/** Bouncing arrow pointing DOWN at (x, y). */
export function drawGuideArrow(ctx, x, y, t) {
  const b = Math.abs(Math.sin(t * 4)) * 18;
  ctx.save(); ctx.translate(x, y - b);
  glow(ctx, 0, -30, 70, '#7fe0ff', 0.35);
  ctx.beginPath(); ctx.moveTo(-26, -70); ctx.lineTo(26, -70); ctx.lineTo(26, -36); ctx.lineTo(46, -36); ctx.lineTo(0, 0); ctx.lineTo(-46, -36); ctx.lineTo(-26, -36); ctx.closePath();
  ctx.fillStyle = '#7fe0ff'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#0a2a3a'; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ scene hooks (installGuide from game/tutorial.js installTutorial)
const LOBBY_ORDER = () => HERO_ORDER.filter((id) => HEROES[id]);
function wrap(S, name, fn) { if (!S || !S.prototype || !S.prototype[name]) return; const orig = S.prototype[name]; S.prototype[name] = function (...a) { return fn.call(this, orig, ...a); }; }
export function installGuide(game) {
  const sc = game && game.scenes;
  if (!sc || (sc.hub && sc.hub.prototype.__guide)) return;
  if (sc.hub) sc.hub.prototype.__guide = true;
  const prof = () => activeProfile(game);
  // ---- camp: the card + arrow, only the guided station opens, hold-to-skip
  wrap(sc.hub, 'update', function (orig, dt) {
    const p = this.profile, step = guideOf(p);
    if (!step || this.leaving || game.overlays.length) { this._gHold = 0; return orig.call(this, dt); }
    this._gT = (this._gT || 0) + dt;
    let held = input.isDown('Escape');
    for (const id in input.devs || {}) { const d = input.devs[id]; if (id.startsWith('pad') && d && d.prevHeld && (d.prevHeld.back)) held = true; }
    input.frameHits.delete('Escape');   // Esc belongs to the skip ring while the guide runs (no Options popup)
    this._gHold = held ? (this._gHold || 0) + dt : Math.max(0, (this._gHold || 0) - dt * 3);
    if (this._gHold >= HOLD) {
      this._gHold = 0;
      const hero = skipGuide(game, p);
      game.audio.sfx('ui_back', { vol: 0.6 });
      if (hero && this.toast) this.toast(`${HEROES[hero].name} joined your team!`, 'Milo paid for your first hero · guide skipped', '#7fe0ff', 'friend');
      return orig.call(this, dt);
    }
    if (!this._gSaid || this._gT - this._gSaid > 14) {
      this._gSaid = this._gT;
      const m = (this.npcs || []).find((n) => n.heroId === 'milo');
      if (m && m.say) m.say(fill(step === 'book' ? GUIDE_LINES.book : GUIDE_LINES.adventure, p), 4.5, true);
    }
    return orig.call(this, dt);
  });
  wrap(sc.hub, 'activate', function (orig, id) {
    const p = this.profile, step = guideOf(p);
    const ok = !step || (step === 'book' ? id === 'mybook' : id === 'adventure');
    if (!ok) {
      if (id === 'options') return orig.call(this, id);   // Options stay reachable (the gear icon)
      game.audio.sfx('ui_back');
      this._gNag = 1.2;
      const m = (this.npcs || []).find((n) => n.heroId === 'milo');
      if (m && m.say) m.say(step === 'book' ? GUIDE_LINES.bookNag : GUIDE_LINES.advNag, 2.6, true);
      return undefined;
    }
    return orig.call(this, id);
  });
  // (the guided MyBook visit - wrap(sc.hub, 'openMyBook') - was removed with the book screen, 2026-10-31)
  wrap(sc.hub, 'render', function (orig, ctx) {
    const r = orig.call(this, ctx);
    const p = this.profile, step = guideOf(p);
    if (!step || this.leaving) return r;
    const t = this._gT || 0;
    try {
      if (step === 'book') {
        const BP = { x: 1716, y: 560, h: 172 };
        drawGuideArrow(ctx, BP.x, BP.y - BP.h - 20, t);
        drawGuideCard(ctx, { title: 'VISIT THE BOOK PILE', sub: GUIDE_LINES.bookCard, speech: true, y: 780, t, skip: this._gHold || 0 });
      } else {
        const bar = (this._bar || []).reduce((a, b) => (!a || b.w > a.w ? b : a), null);
        if (bar) drawGuideArrow(ctx, bar.x + bar.w / 2, bar.y - 8, t);
        drawGuideCard(ctx, { title: 'PRESS GO! GO!', sub: fill(GUIDE_LINES.advCard, p), speech: true, y: 780, t, skip: this._gHold || 0, progress: [0, GUIDE_ROOMS] });
      }
    } catch (e) { /* cosmetic */ }
    return r;
  });
  // ---- lobby: your job hero + Milo + the new hero, kept that way
  const seat = (lb) => {
    const p = lb.profile, hero = freeHeroOf(p);
    if (!p || guideOf(p) !== 'adventure' || !hero || !lb.slots) return;
    const order = LOBBY_ORDER(), idx = (id) => Math.max(0, order.indexOf(id));
    const p1 = lb.slots.find((s) => s.profile);
    const mine = p.job && HEROES[p.job.heroId] ? p.job.heroId : p.heroId;
    if (p1 && p1.heroId !== mine && HEROES[mine]) { p1.heroId = mine; p1.heroIdx = idx(mine); }
    const want = ['milo', hero].filter((id) => HEROES[id] && id !== (p1 && p1.heroId));
    const bots = lb.slots.filter((s) => s.isBot);
    if (bots.length === want.length && bots.every((s, i) => s.heroId === want[i])) return;
    lb.slots = lb.slots.filter((s) => !s.isBot);
    for (const id of want) { const s = lb.mkSlot(lb.nextBotDev(), true, idx(id), true); s.readyT = lb.t; lb.slots.push(s); }
  };
  wrap(sc.lobby, 'enter', function (orig, params) { const r = orig.call(this, params); try { seat(this); } catch (e) { console.warn('[guide] lobby', e); } return r; });
  wrap(sc.lobby, 'update', function (orig, dt) { try { seat(this); } catch (e) { /* */ } return orig.call(this, dt); });
  wrap(sc.lobby, 'render', function (orig, ctx) {
    const r = orig.call(this, ctx);
    const p = this.profile;
    if (guideOf(p) === 'adventure' && freeHeroOf(p)) drawGuideCard(ctx, { tag: 'GUIDE', title: 'YOUR FIRST TEAM', sub: fill(GUIDE_LINES.lobby, p), speech: true, cx: 1680, y: 200, w: 380, h: 200, wrap: true, t: this.t || 0 });   // in the empty 4th column
    return r;
  });
  // ---- difficulty: Normal (the easiest) only
  wrap(sc.difficulty, 'update', function (orig, dt) {
    const p = prof();
    if (guideOf(p) === 'adventure' && this.sel !== 0) { this.sel = 0; }
    const r = orig.call(this, dt);
    if (guideOf(p) === 'adventure' && this.sel !== 0) this.sel = 0;
    return r;
  });
  wrap(sc.difficulty, 'render', function (orig, ctx) {
    const r = orig.call(this, ctx);
    if (guideOf(prof()) === 'adventure') drawGuideCard(ctx, { title: 'CHOOSE NORMAL', sub: GUIDE_LINES.difficulty, speech: true, y: 128, w: 700, h: 116, t: this.t || 0 });
    return r;
  });
  wrap(sc.map, 'render', function (orig, ctx) {
    const r = orig.call(this, ctx);
    const run = game.run;
    if (run && run.guide && !run.guide.done) drawGuideCard(ctx, { title: 'PICK THE NEXT STAGE', sub: GUIDE_LINES.map, speech: true, y: 120, w: 700, h: 116, t: this.t || 0, progress: [guideRunRooms(run), GUIDE_ROOMS] });
    return r;
  });
  wrap(sc.room, 'render', function (orig, ctx) {
    const r = orig.call(this, ctx);
    const run = game.run;
    if (run && run.guide && !run.guide.done && this.world && !this.world.over) {
      const n = guideRunRooms(run);
      ctx.save(); ctx.fillStyle = 'rgba(10,8,22,0.72)'; roundRect(ctx, W / 2 - 170, 8, 340, 40, 20); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#7fe0ff'; ctx.stroke();
      text(ctx, `Guided adventure · Stage ${Math.min(GUIDE_ROOMS, n + 1)}/${GUIDE_ROOMS}`, W / 2, 28, { size: 20, font: 'body', weight: 800, color: '#e8fbff', stroke: '#0a0612', sw: 4 });
      ctx.restore();
    }
    return r;
  });
  // ---- the guided run: tagged when it starts, done after 3 won rooms (the run then goes on as free play)
  game.onScene((name) => {
    const p = prof(), run = game.run;
    if (!p || !run || guideOf(p) !== 'adventure') return;
    if (!run.guide && run.profileId === p.id && !run.training && !run.tutorial && !run.explore && name !== 'difficulty') run.guide = { wins0: wins(run), at: Date.now() };
    if (run.guide && !run.guide.done && guideRunRooms(run) >= GUIDE_ROOMS && name !== 'room') {
      run.guide.done = true;
      setGuide(game, p, 'done');
      p.tutorial.guideDoneAt = Date.now();
      if (game.scenes.guidecongrats) game.pushOverlay('guidecongrats', {});
    }
  });
}
