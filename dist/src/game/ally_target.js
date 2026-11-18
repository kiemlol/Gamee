// ALLY TARGETING for single-target ally skills (heroes with `allyTarget: {slot: 'skill', range}` in data/heroes.js:
// ACOLYTE Mend (acograce / acoward), Celine's Lightthread). Human players only; bots / CPU keep direct targeting.
// Controls (hold-and-release, the same on every device):
//   * HOLD the skill button (mouse: right button, gamepad: B, keyboard 2: Period ...) -> a glowing gold-green circle appears
//     and SNAPS to an ally hero: mouse = the ally nearest the cursor; aim stick = the ally in the stick's direction;
//     neither = the most hurt ally in range (self when nobody else). The caster's range ring is shown; the target's
//     name + HP bar are highlighted; an ally out of range is shown greyed.
//   * interact (gamepad LB / RB, keyboard E) while holding = CYCLE to the next ally (closest first).
//   * RELEASE the skill button = cast on that ally (out of range = no cast, "OUT OF RANGE", no cooldown).
//   * attack (left click / X / J) while holding = CANCEL.
// The chosen ally is passed to the ability as aim.ally (an entity reference; PvP v2 is all-CPU, so its casts resolve
// through the bots' direct targeting and stay deterministic).
//   allyCandidates(world, p)  heroes p may target (players + hero allies, not downed / out, p included)
//   updateAllyAim(world, p, s) -> 'cast' | 'cancel' | null   (call while p._allyAim is set)
//   drawAllyAimGround(ctx, p) / drawAllyAimTop(ctx, world, p)
import { glow, rgba, text, starPath } from '../core/render.js';

const TAU = Math.PI * 2, SQ = 0.5;
const ok = (a) => a && !a.dead && !a.downed && !a.out && a.kind === 'player' && a.hp > 0;

export function allyCandidates(world, p) {
  const out = [], seen = new Set();
  for (const a of [...(world.players || []), ...(world.allies || [])]) if (ok(a) && !seen.has(a)) { seen.add(a); out.push(a); }
  return out;
}
export function inRange(p, a) { const R = (p.hero.allyTarget && p.hero.allyTarget.range) || 500; return a === p || Math.hypot(a.x - p.x, a.y - p.y) <= R; }
/** Default pick: the most hurt ally in range (self when nobody else is hurt). */
export function defaultAlly(world, p) {
  let best = null, bf = 0.999;
  for (const a of allyCandidates(world, p)) { if (!inRange(p, a)) continue; const f = a.hp / Math.max(1, a.maxHp); if (f < bf) { bf = f; best = a; } }
  return best || p;
}
/** Begin aiming (skill pressed). */
export function startAllyAim(world, p) { p._allyAim = { t: 0, target: defaultAlly(world, p), manual: null, cycle: 0 }; }

function snap(world, p, s) {
  const A = p._allyAim, L = allyCandidates(world, p);
  if (A.manual && ok(A.manual) && L.includes(A.manual)) return A.manual;   // picked by cycling: sticks until the pointer moves a lot
  if (s.aimMouse && world.camera) {
    const q = world.camera.toWorld(s.mouseX, s.mouseY);
    let best = null, bd = Infinity;
    for (const a of L) { const d = Math.hypot(a.x - q.x, (a.y - (a.height || 100) * 0.4) - q.y); if (d < bd) { bd = d; best = a; } }
    return best || p;
  }
  if (s.aimActive && Math.hypot(s.ax, s.ay) > 0.35) {
    const ang = Math.atan2(s.ay, s.ax);
    let best = null, bs = Infinity;
    for (const a of L) {
      if (a === p) continue;
      const da = Math.abs(Math.atan2(Math.sin(Math.atan2(a.y - p.y, a.x - p.x) - ang), Math.cos(Math.atan2(a.y - p.y, a.x - p.x) - ang)));
      if (da > 0.9) continue;
      const sc = Math.hypot(a.x - p.x, a.y - p.y) * (1 + da * 2);
      if (sc < bs) { bs = sc; best = a; }
    }
    return best || A.target || p;
  }
  return A.target && ok(A.target) ? A.target : defaultAlly(world, p);
}

/** One frame of aiming. s = the player's input state. Returns 'cast' (released on a target), 'cancel' or null. */
export function updateAllyAim(world, p, s, dt = 1 / 60) {
  const A = p._allyAim;
  if (!A) return null;
  A.t += dt;
  if (s.attackP || p.downed || p.dead) { p._allyAim = null; return 'cancel'; }
  if (s.interactP) {   // cycle: closest first, wrapping
    const L = allyCandidates(world, p).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    const i = L.indexOf(A.target);
    A.manual = L[(i + 1) % L.length] || p; A.target = A.manual;
    if (s.aimMouse) A.mouseAt = [s.mouseX, s.mouseY];
  }
  if (A.manual && s.aimMouse && A.mouseAt && Math.hypot(s.mouseX - A.mouseAt[0], s.mouseY - A.mouseAt[1]) > 60) A.manual = null;
  A.target = snap(world, p, s);
  if (!s.skill) {   // released
    p._allyAim = null;
    if (!A.target || !inRange(p, A.target)) { p._allyAimFail = { t: world.time, target: A.target }; return 'cancel'; }
    p._allyTarget = A.target;
    return 'cast';
  }
  return null;
}

const COL = '#c8f08a';
export function drawAllyAimGround(ctx, p) {
  const A = p._allyAim;
  if (!A) return;
  const R = (p.hero.allyTarget && p.hero.allyTarget.range) || 500, k = Math.min(1, A.t * 6), col = p.color || COL;
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ);
  ctx.strokeStyle = rgba(col, 0.45 * k); ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -A.t * 30;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = rgba(COL, 0.05 * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.restore();
}
/** The reticle on the target (gold-green, the caster's colour on the outer ring; greyed when out of range). */
export function drawAllyAimTop(ctx, world, p) {
  const A = p._allyAim, F = p._allyAimFail;
  if (F && F.target && world.time - F.t < 0.9) text(ctx, 'OUT OF RANGE', F.target.x, F.target.y - (F.target.height || 100) - 70, { size: 20, color: '#c8c8c8', stroke: '#140a08', sw: 4, alpha: 1 - (world.time - F.t) / 0.9 });
  if (!A || !A.target) return;
  const t = A.target, inR = inRange(p, t), k = Math.min(1, A.t * 6), sp = A.t * 2.4, h = t.height || 100;
  const main = inR ? COL : '#9a9a9a', ring = inR ? (p.color || '#ffe08a') : '#7a7a7a';
  ctx.save();
  // ground circle under the ally
  ctx.save(); ctx.translate(t.x, t.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
  if (inR) glow(ctx, 0, 0, 70, main, 0.35 * k);
  ctx.strokeStyle = rgba(main, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 44 + Math.sin(A.t * 6) * 3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(ring, 0.9 * k); ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, 56, sp + i * Math.PI / 2, sp + i * Math.PI / 2 + 0.9); ctx.stroke(); }
  ctx.restore();
  // a few sparkles rising on the target
  if (inR) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const q = (A.t * 0.8 + i / 3) % 1;
      ctx.fillStyle = rgba(i % 2 ? '#ffffff' : '#e8ffb0', 0.8 * Math.sin(q * Math.PI) * k);
      starPath(ctx, t.x + Math.sin(i * 2.1 + A.t * 2) * 30, t.y - h * q, 4, 0.35, 4, A.t * 3 + i); ctx.fill();
    }
    ctx.restore();
  }
  // name + HP bar highlight above the target
  const y0 = t.y - h - 64, w = 110, f = Math.max(0, Math.min(1, t.hp / Math.max(1, t.maxHp)));
  text(ctx, t === p ? 'SELF' : (t.hero ? t.hero.name : ''), t.x, y0 - 12, { size: 20, color: inR ? '#f4ffd8' : '#bdbdbd', stroke: '#101808', sw: 5 });
  ctx.fillStyle = 'rgba(10,16,8,0.85)'; ctx.fillRect(t.x - w / 2 - 2, y0 - 2, w + 4, 11);
  ctx.fillStyle = inR ? '#8ae05a' : '#8a8a8a'; ctx.fillRect(t.x - w / 2, y0, w * f, 7);
  ctx.restore();
}
