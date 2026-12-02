// BOSS SIGNATURE MOVES (user 2026-11-02: "ปรับให้บอสทุกตัวตีแรงขึ้นอีก อยากให้มีสกิลเฉพาะบอสเท่านั้น แต่ละตัว สกิลโหดๆ หลบยากๆ"): every event boss (all beasts: tiger, panda, boar, koi, monkey, qilin, dragon; never the story bosses) has one named move only it uses, on its own timer, in event fights only.
// Seven hard-to-dodge shapes, each boss has its own numbers, colour and name (SIG). All are telegraphed and a dash still gets through (dealDamage skips a dashing hero):
//   chase  a circle FOLLOWS each hero, locks for a moment, then bursts      chain  strikes land one after another where the hero is heading
//   rain   many circles across the field                                    ring   waves spread from the boss, each must be dashed through
//   grid   lanes of beams, then the other lanes: move twice                 pull   everyone is dragged to the boss, then a blast
//   rush   the boss itself charges several times in a row
// Phase 2 = more of everything. Must NOT import enemy.js.
import { spawnEffect } from './entity.js';
import { hitCircle, hitLine } from './combat.js';
import { sfx } from './enemy_ai.js';
import { dashAttack } from './enemy_ai_v2.js';
import { chargeAura, bloom } from './bosses_v4_fx.js';
import { glowZone, pillar, meteor, glowWave, beamCharge, beamFire, vortex, rushStreak, castAura } from './boss_sig_fx.js';
import { BOSSES } from '../data/enemies.js';
import { weakTick, weakDraw } from './boss_weak.js';

const alive = (t) => t && !t.dead && !t.downed;
const heroes = (w) => w.alivePlayers();
const more = (e, n) => (e.phase === 2 ? Math.ceil(n * 1.35) : n);
const clampIn = (w, x, y) => { const b = w.arena && w.arena.bounds; return b ? [Math.max(b.x + 20, Math.min(b.x + b.w - 20, x)), Math.max(b.y + 10, Math.min(b.y + b.h - 10, y))] : [x, y]; };
const burst = (w, e, S, x, y, r, k = 1) => {
  if (e._killed) return;
  hitCircle(w, e, x, y, r, e.dmg(e.def.dmg * S.k * k), { kind: S.kind || 'magic', color: S.color, stun: S.stun, slow: S.slow });
  pillar(w, x, y, r, S.color, k); sfx(w, S.sfx || 'portal', x, { vol: 0.35, pitch: 1.2 });
};
/** Run fn(i) n times, `gap` s apart. */
const seq = (w, e, n, gap, fn) => { spawnEffect(w, { x: e.x, y: e.y, life: n * gap + 0.2, update(ef) { const i = Math.floor(ef.t / gap); while ((ef.done || 0) <= i && (ef.done || 0) < n && !e._killed) { fn(ef.done || 0); ef.done = (ef.done || 0) + 1; } } }); };
const circle = (w, e, S, x, y, r, time, k) => { glowZone(w, x, y, r, time, S.color); if (S.fall) meteor(w, x, y, time, S.color); w.fx.telegraphCircle(x, y, r, time, { color: S.color, alpha: 0.3, light: false, onDone: (w2) => burst(w2, e, S, x, y, r, k) }); };

/**
 * The seven shapes, exported since 2026-11-17 so another PAGE can cast a signature move from its own
 * fighter (bitmon/duel/fighters.js does, through a shim). Nothing about them changes: they still read
 * `e.x/e.y`, `e.dmg()`, `e.def.dmg`, `e.target`, `e._killed` and `w.alivePlayers()`, so a caller that
 * is not an enemy must hand them a world and a caster of that shape.
 */
export const SHAPES = {
  chase(w, e, S) {
    for (const t of heroes(w).slice(0, more(e, S.n))) {
      const tel = w.fx.telegraphCircle(t.x, t.y, S.r, S.follow + S.lock, { color: S.color, alpha: 0.3, light: false });
      let x = t.x, y = t.y, end = false;
      glowZone(w, x, y, S.r, S.follow + S.lock, S.color, () => [x, y]);
      spawnEffect(w, { x, y, life: S.follow + S.lock + 0.1, update(ef, w2, dt) {
        if (ef.t < S.follow && alive(t)) { const d = Math.min(1, dt * 7); x += (t.x - x) * d; y += (t.y - y) * d; tel.x = x; tel.y = y; }
        if (ef.t >= S.follow + S.lock && !end) { end = true; burst(w2, e, S, x, y, S.r); }
      } });
    }
  },
  chain(w, e, S) {
    const t0 = e.target || heroes(w)[0];
    seq(w, e, more(e, S.n), S.gap, () => {
      const t = alive(t0) ? t0 : heroes(w)[0]; if (!t) return;
      const lead = S.lead || 0.35, [x, y] = clampIn(w, t.x + (t.vx || 0) * lead, t.y + (t.vy || 0) * lead);   // where the hero is heading
      circle(w, e, S, x, y, S.r, S.time);
    });
  },
  rain(w, e, S) {
    seq(w, e, more(e, S.n), S.gap, () => {
      const L = heroes(w), t = L[Math.floor(Math.random() * L.length)]; if (!t) return;
      const a = Math.random() * Math.PI * 2, d = Math.random() * S.spread, [x, y] = clampIn(w, t.x + Math.cos(a) * d, t.y + Math.sin(a) * d * 0.6);
      circle(w, e, S, x, y, S.r, S.time);
    });
  },
  ring(w, e, S) {
    seq(w, e, more(e, S.n), S.gap, () => {
      const X = e.x, Y = e.y, hit = new Set();
      glowWave(w, X, Y, S.speed, S.life, S.width, S.color); w.particles.burst('spark', X, Y - 20, 10, { colors: ['#ffffff', S.color], speed: 1.4 }); sfx(w, S.sfx || 'portal', X, { vol: 0.5, pitch: 0.6 });
      spawnEffect(w, { x: X, y: Y, life: S.life, update(ef, w2) {
        const R = 30 + S.speed * ef.t;
        for (const q of heroes(w2)) { if (hit.has(q)) continue; const d = Math.hypot(q.x - X, q.y - Y); if (Math.abs(d - R) < S.width && !e._killed) { hit.add(q); hitCircle(w2, e, q.x, q.y, 6, e.dmg(e.def.dmg * S.k), { kind: S.kind || 'magic', color: S.color, stun: S.stun, slow: S.slow }); } }
      } });
    });
  },
  grid(w, e, S) {
    const b = w.arena.bounds, t = e.target || heroes(w)[0]; if (!t) return;
    const lanes = S.lanes, h = b.h / lanes, x1 = Math.max(b.x, t.x - 900), x2 = Math.min(b.x + b.w, t.x + 900);
    const beam = (x0, y0, xe, ye) => {
      beamCharge(w, x0, y0, xe, ye, S.width, S.time, S.color);
      w.fx.telegraphLine(x0, y0, xe, ye, S.width, S.time, { color: S.color, alpha: 0.25, light: false, onDone: (w2) => { if (e._killed) return; hitLine(w2, e, x0, y0, xe, ye, S.width, e.dmg(e.def.dmg * S.k), { kind: S.kind || 'magic', color: S.color, stun: S.stun, slow: S.slow }); beamFire(w2, x0, y0, xe, ye, S.width, S.color); if (w2.shake) w2.shake(3, 0.1); sfx(w2, S.sfx || 'portal', t.x, { vol: 0.3, pitch: 1.5 }); } });
    };
    seq(w, e, more(e, S.waves || 2), S.time + 0.15, (i) => {
      for (let n = 0; n < lanes; n++) if (n % 2 === i % 2) beam(x1, b.y + h * (n + 0.5), x2, b.y + h * (n + 0.5));
      if (S.cross) for (let n = -2; n <= 2; n++) if ((n + 2) % 2 === i % 2) { const x = t.x + n * 260; beam(x, b.y, x, b.y + b.h); }
    });
  },
  pull(w, e, S) {
    const X = e.x, Y = e.y;
    vortex(w, X, Y, S.r, S.time, S.color);
    w.fx.telegraphCircle(X, Y, S.r, S.time, { color: S.color, alpha: 0.3, light: false, onDone: (w2) => { burst(w2, e, S, X, Y, S.r, 1); pillar(w2, X, Y, S.r * 1.3, S.color, 1.5); if (w2.fx.flashScreen) w2.fx.flashScreen(S.color, 0.3, 0.3); glowWave(w2, X, Y, 900, 0.7, 40, S.color); } });
    spawnEffect(w, { x: X, y: Y, life: S.time, update(ef, w2, dt) {
      for (const q of heroes(w2)) { if (q.dashing) continue; const dx = X - q.x, dy = Y - q.y, d = Math.hypot(dx, dy); if (d > 40) { q.x += (dx / d) * S.force * dt; q.y += (dy / d) * S.force * dt; } }
    } });
  },
  rush(w, e, S) {
    let left = more(e, S.n);
    const go = (w2) => {
      if (e._killed || left-- <= 0 || !heroes(w2).length) return;
      const t = alive(e.target) ? e.target : heroes(w2)[0];
      rushStreak(w2, e, S.time, S.color);
      dashAttack(w2, e, t, { toTarget: true, overshoot: 240, dist: S.dist, speed: S.speed, time: S.time, width: e.r * 2 + 30, dmg: e.def.dmg * S.k, kb: 180, color: S.color, recover: 0.05, pitch: 0.8, end: (w3) => { pillar(w3, e.x, e.y, e.r * 1.6, S.color, 0.7); go(w3); } });
    };
    go(w);
  },
};
const C = (o) => o, K = 1.3;
/** One line per boss: the name it shouts + its shape. Easy bosses (boar) keep softer numbers. */
export const SIG = {
  ev_panda: C({ th: 'ฝ่ามือไผ่ดูดวิญญาณ', shape: 'pull', color: '#9ae08a', k: 2, r: 300, time: 1.7, force: 340, cd: 15, slow: { amt: 0.35, dur: 2 } }),
  ev_tiger: C({ th: 'ร้อยกรงเล็บพยัคฆ์', shape: 'rush', color: '#bfe6ff', k: K, n: 4, dist: 1100, speed: 1500, time: 0.55, cd: 15 }),
  ev_koi: C({ th: 'สายน้ำตัดแผ่นดิน', shape: 'grid', color: '#6fd8ff', k: K, lanes: 6, width: 62, time: 0.8, waves: 3, cd: 17, kind: 'ice', slow: { amt: 0.3, dur: 1.5 } }),
  ev_whale: C({ th: 'พายุวาฬคำราม', shape: 'rain', fall: true, color: '#ffe07a', k: 1.4, n: 14, gap: 0.16, r: 110, time: 0.75, spread: 480, stun: 0.5, cd: 18, kind: 'lightning', sfx: 'thunder' }),
  ev_jelly: C({ th: 'ฝนดาวตกท้องทะเล', shape: 'rain', fall: true, color: '#b98aff', k: 1.4, n: 16, gap: 0.14, r: 115, time: 0.75, spread: 500, slow: { amt: 0.3, dur: 1.5 }, cd: 18, kind: 'magic' }),
  exm_b1: C({ th: 'พันกระบองทอง', shape: 'chain', fall: true, color: '#ffd23f', k: K, n: 7, gap: 0.42, r: 125, time: 0.6, cd: 15 }),
  exm_b2: C({ th: 'ฝูงลิงถล่ม', shape: 'rain', fall: true, color: '#c8a070', k: 1.1, n: 16, gap: 0.14, r: 105, time: 0.75, spread: 460, cd: 15 }),
  exm_b3: C({ th: 'พายุดาบคู่', shape: 'rush', color: '#ff6a4a', k: 1.1, n: 5, dist: 1000, speed: 1600, time: 0.5, cd: 15 }),
  exm_b4: C({ th: 'ผาหินถล่ม', shape: 'rain', fall: true, color: '#b8b0a0', k: 1.6, n: 9, gap: 0.26, r: 165, time: 0.9, spread: 380, stun: 0.6, cd: 17, sfx: 'step' }),
  exm_b5: C({ th: 'วายุหมุนดูดฟ้า', shape: 'pull', color: '#9fe0ff', k: 1.8, r: 320, time: 1.6, force: 380, cd: 15 }),
  ql_jade: C({ th: 'ตาข่ายหยก', shape: 'grid', color: '#7affb0', k: K, lanes: 5, width: 70, time: 0.75, waves: 3, cd: 16 }),
  ql_gold: C({ th: 'เพลิงทองตามล่า', shape: 'chase', color: '#ffd04a', k: 1.6, n: 3, r: 150, follow: 1.6, lock: 0.3, cd: 15, kind: 'fire' }),
  ql_azure: C({ th: 'อัสนีตามวิญญาณ', shape: 'chase', color: '#7ac8ff', k: 1.4, n: 4, r: 125, follow: 1.3, lock: 0.25, stun: 0.8, cd: 15 }),
  ql_crimson: C({ th: 'เกลียวเพลิงโลหิต', shape: 'ring', color: '#ff7a4a', k: K, n: 5, gap: 0.7, speed: 620, life: 1.8, width: 50, cd: 16, kind: 'fire' }),
  ql_silver: C({ th: 'ฝนจันทราเยือกแข็ง', shape: 'rain', fall: true, color: '#bfe8ff', k: 1.1, n: 18, gap: 0.12, r: 110, time: 0.7, spread: 500, slow: { amt: 0.35, dur: 2 }, cd: 16, kind: 'ice' }),
  ql_star: C({ th: 'ดาวตกล่าเป้า', shape: 'chain', fall: true, color: '#c88aff', k: 1.4, n: 8, gap: 0.36, r: 115, time: 0.55, lead: 0.5, cd: 15 }),
  dr_boss: C({ th: 'พายุเมฆหยกกลืนฟ้า', shape: 'pull', color: '#7affb0', k: 2.4, r: 360, time: 1.5, force: 430, cd: 14 }),
  dr_boss2: C({ th: 'ฝนอุกกาบาตมังกร', shape: 'rain', fall: true, color: '#ffb04a', k: 1.7, n: 18, gap: 0.14, r: 150, time: 0.85, spread: 560, cd: 15, kind: 'fire' }),
  dr_boss3: C({ th: 'สึนามิมังกรคราม', shape: 'ring', color: '#7ac8ff', k: 1.5, n: 6, gap: 0.62, speed: 700, life: 1.9, width: 58, cd: 15, kind: 'ice', slow: { amt: 0.35, dur: 1.5 } }),
  dr_boss4: C({ th: 'กรงสายฟ้าทมิฬ', shape: 'grid', color: '#ffcc33', k: 1.6, lanes: 6, width: 68, time: 0.7, waves: 3, cross: true, cd: 16, stun: 0.4 }),
  dr_boss5: C({ th: 'น้ำแข็งกัดวิญญาณ', shape: 'chase', color: '#bfe8ff', k: 1.8, n: 5, r: 165, follow: 1.5, lock: 0.25, stun: 1, cd: 15, kind: 'ice' }),
};
export function castSignature(w, e, t) {
  const S = SIG[e.def.id]; e.mem.sigCd = S.cd;
  e.faceTo(t);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 60, S.th + '!', S.color);
  sfx(w, 'boss_roar', e.x, { vol: 0.7, pitch: 1.1 });
  castAura(w, e, 0.7, S.color);
  e.startAction({ windup: 0.7, pose: 2, light: S.color, active: 0.2, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, S.color, 'magic'); },
    strike(w2, en) { bloom(w2, en.x, en.chestY(), 300, S.color, 18); if (w2.fx.flashScreen) w2.fx.flashScreen(S.color, 0.22, 0.25); if (w2.shake) w2.shake(5, 0.18); SHAPES[S.shape](w2, en, S); } });
}
// user 2026-11-02: "สกิลเฉพาะให้บอสอีเว้น": only in an event fight (startEvent marks the run); the same boss in a dungeon or a Hunt Book hunt fights without it
export const inEvent = (w) => { const k = w.game && w.game.run && w.game.run.eventKind; return !!k && k !== 'hunt'; };
/** bosses.js: every boss in SIG gets its own copy of its kit + the move (the first soon after the fight starts). */
export function addSignatures(KITS) {
  for (const id in SIG) {
    const base = KITS[id] || (BOSSES[id] && KITS[BOSSES[id].kitOf]); if (!base) continue;
    KITS[id] = Object.assign({}, base, { attacks: base.attacks.concat([{ id: 'signature', weight: (w, e) => (e.mem.sigCd <= 0 && inEvent(w) ? 1000 : 0), start: castSignature }]),
      update(w, e, dt) { if (base.update) base.update(w, e, dt); const m = e.mem; if (m.sigCd == null) m.sigCd = 7; m.sigCd -= dt; if (inEvent(w)) weakTick(w, e, dt); },   // + the glowing weak point (game/boss_weak.js)
      top(ctx, w, e) { if (base.top) base.top(ctx, w, e); weakDraw(ctx, w, e); } });
  }
}
