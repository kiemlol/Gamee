// STORY MODE boss-arena gimmicks for Chapters 2-3 (docs/design/story_ch2_ch3.md §2.5, §5.4).
//   setupBossArena(obj, kind)  kind 'moonpool' (Frostmane: two snow-capped rocks the Ice Slide can crash into) |
//                              'camp' (Red Colossus: 3 standing stones + the camp ballista). Called by
//                              StoryObjective.spawnBoss after the boss spawns -> arena {tick(dt), renderWorld(ctx), metrics()}.
//   ch23OnKill(obj, e)         rider dismounts (re-exported from story_monsters_ch23.js).
// Standing stones: block monster projectiles + rolling boulders (chipped by them), are obstacles, and a Colossus Charge
// into one smashes it -> the boss is DIZZY 3 s taking x1.5 damage (3 stones = at most 3 times).
// Camp ballista: hold Interact 1.5 s within 130 px (bots / allies count automatically, like the ch1 fence posts) -> a
// harpoon: 6 % of the boss max HP + 2 s stun; reload 25 s. During "Charge the Camp" the harpoon knocks him down 3 s.
// Companion perks: Odo loads 40 % faster, Nell's harpoon +20 % damage. Props use art when present
// (props/story_stone, props/story_ballista, props/story_rubble), else a clean procedural drawing.
import { clamp, rng } from '../core/math.js';
import { assets } from '../core/assets.js';
import { input } from '../core/input.js';
import { tr } from '../core/i18n.js';
import { drawSprite, drawShadow, text, ring, keyPrompt } from '../core/render.js';
import { Entity, spawnEffect } from './entity.js';
import { dealDamage } from './combat.js';
import { ENEMY_SCALE } from '../data/config.js';
import { sfx } from './enemy_ai.js';
import { ch23Field, drawRubble, colossusHarpooned, ch23OnKill } from './story_monsters_ch23.js';

export { ch23OnKill };
const TAU = Math.PI * 2;
const standing = (p) => p && !p.dead && !p.downed && !p.out;
const RULES = { hold: 1.5, reload: 25, dmgFrac: 0.06, stun: 2, reach: 130, odoFaster: 0.4, nellDmg: 0.2, stoneHp: 100 };
export const ARENA_RULES = RULES;

class ArenaProp extends Entity {
  constructor(o) { super({ kind: 'effect', x: o.x, y: o.y, r: o.r || 40, height: o.h || 120 }); this.solid = false; Object.assign(this, o); this.t = 0; }
  update(dt) { this.age += dt; this.t += dt; if (this.hitT > 0) this.hitT -= dt; }
}
/** Standing stone (or a moon-pool rock): an obstacle that blocks monster shots; `smash` = broken by a boss charge. */
class Stone extends ArenaProp {
  constructor(w, x, y, o = {}) {
    super({ x, y, r: o.r || 46, h: o.h || 170, hp: RULES.stoneHp, broken: false, snow: !!o.snow, tough: !!o.tough, seed: Math.random() * 10 });
    this.w = w;
    this.ob = { x, y, r: this.r, stone: this };
    w.arena.obstacles.push(this.ob);
    ch23Field(w).walls.push(this);
  }
  alive() { return !this.broken; }
  intact() { return !this.broken; }
  chip(w, n) { if (this.broken || this.tough) return; this.hp -= n; this.hitT = 0.25; if (this.hp <= 0) this.smash(w, null); }
  smash(w, by) {
    if (this.broken) return false;
    this.broken = true; this.t = 0;
    const L = w.arena.obstacles, i = L.indexOf(this.ob); if (i >= 0) L.splice(i, 1);
    w.particles.burst('debris', this.x, this.y - this.h * 0.4, 22, { colors: ['#8a8078', '#a89e94', '#6a625a'], r: 50 });
    w.particles.burst('dust', this.x, this.y, 14, { r: 60 });
    w.shake(by ? 14 : 8, 0.4); sfx(w, 'hit_heavy', this.x, { vol: 0.9, pitch: 0.45 });
    w.fx.sticker(this.x, this.y - this.h - 30, by ? 'STONE SMASHED!' : 'STONE BROKEN!', '#ffe08a');
    if (this.onSmash) this.onSmash(by);
    return true;
  }
  render(ctx, world) {
    const z = world && world.camera ? world.camera.zoom : 1;
    if (this.broken) { drawRubble(ctx, world, this.x, this.y, this.r * 1.2, this.seed, 1); return; }
    drawShadow(ctx, this.x, this.y, this.r * 1.25, this.r * 0.42, 0.45);
    const k = this.hitT > 0 ? Math.sin(this.hitT * 60) * 2 : 0;
    if (assets.has('props/story_stone')) { drawSprite(ctx, 'props/story_stone', this.x + k, this.y, { h: this.h, zoom: z }); }
    else {
      const x = this.x + k, y = this.y, wd = this.r * 0.95, h = this.h;
      ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = '#2a2420'; ctx.fillStyle = '#9a9088';
      ctx.beginPath(); ctx.moveTo(x - wd, y); ctx.lineTo(x - wd * 0.85, y - h * 0.8); ctx.quadraticCurveTo(x - wd * 0.3, y - h * 1.02, x + wd * 0.55, y - h * 0.9);
      ctx.lineTo(x + wd, y - h * 0.15); ctx.lineTo(x + wd * 0.9, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a7068'; ctx.beginPath(); ctx.moveTo(x + wd * 0.2, y - h * 0.85); ctx.lineTo(x + wd * 0.55, y - h * 0.9); ctx.lineTo(x + wd, y - h * 0.15); ctx.lineTo(x + wd * 0.9, y); ctx.lineTo(x + wd * 0.3, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - wd * 0.4, y - h * 0.6); ctx.lineTo(x - wd * 0.1, y - h * 0.45); ctx.lineTo(x - wd * 0.3, y - h * 0.3); ctx.stroke();
      if (this.snow) { ctx.fillStyle = '#f6f9fc'; ctx.strokeStyle = '#5a6a7a'; ctx.beginPath(); ctx.ellipse(x - wd * 0.15, y - h * 0.9, wd * 0.75, h * 0.1, -0.15, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
  }
}
/** The camp ballista. */
class Ballista extends ArenaProp {
  constructor(x, y) { super({ x, y, r: 50, h: 130, prog: 0, reload: 0, aim: -Math.PI / 2 }); }
  render(ctx, world) {
    drawShadow(ctx, this.x, this.y, 70, 22, 0.45);
    const flip = Math.cos(this.aim) < 0;
    const kick = this.hitT > 0 ? this.hitT * 30 : 0;
    if (assets.has('props/story_ballista')) { drawSprite(ctx, 'props/story_ballista', this.x - (flip ? -kick : kick), this.y, { h: this.h, flip, zoom: world && world.camera ? world.camera.zoom : 1 }); return; }
    const x = this.x, y = this.y;
    ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = '#2a160a'; ctx.lineCap = 'round';
    ctx.fillStyle = '#8a5a2a';
    for (const dx of [-40, 40]) { ctx.beginPath(); ctx.arc(x + dx, y - 16, 16, 0, TAU); ctx.fillStyle = '#5a3a1a'; ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#9a6a32'; ctx.fillRect(x - 56, y - 40, 112, 18); ctx.strokeRect(x - 56, y - 40, 112, 18);
    ctx.translate(x, y - 58); ctx.rotate(this.aim);
    ctx.fillStyle = '#b07a3a'; ctx.fillRect(-10, -9, 90 - kick, 18); ctx.strokeRect(-10, -9, 90 - kick, 18);
    ctx.lineWidth = 7; ctx.strokeStyle = '#6a4220'; ctx.beginPath(); ctx.arc(30, 0, 52, -1.25, 1.25, false); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(30 + Math.cos(-1.25) * 52, Math.sin(-1.25) * 52); ctx.lineTo(this.reload > 0 ? 30 : -6, 0); ctx.lineTo(30 + Math.cos(1.25) * 52, Math.sin(1.25) * 52); ctx.stroke();
    if (this.reload <= 0) { ctx.lineWidth = 5; ctx.strokeStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(96, 0); ctx.stroke(); ctx.fillStyle = '#c8c0b0'; ctx.beginPath(); ctx.moveTo(96, -8); ctx.lineTo(114, 0); ctx.lineTo(96, 8); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
}

/**
 * Build the boss arena. obj = the StoryObjective (obj.world, obj.boss, obj.s, obj.world.story.companion).
 * -> {tick(dt), renderWorld(ctx), metrics(), stones, ballista, camp} or null.
 */
export function setupBossArena(obj, kind) {
  const w = obj && obj.world;
  if (!w || !w.arena) return null;
  const b = w.arena.bounds, X = (f) => b.x + b.w * f, Y = (f) => b.y + b.h * f;
  const comp = () => (w.story && w.story.companion) || null;
  const M = { kind, ballistaShots: 0, ballistaHits: 0, campStops: 0, stonesBroken: 0, stoneDizzy: 0 };
  const arena = { world: w, kind, stones: [], ballista: null, camp: null, M };
  const free = (x, y, r) => !w.arena.obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 30);
  const place = (fx, fy, r) => { for (let i = 0; i < 6; i++) { const x = X(fx) + rng.range(-40, 40) * (i ? 1 : 0), y = Y(fy) + rng.range(-30, 30) * (i ? 1 : 0); if (free(x, y, r)) return { x, y }; } return { x: X(fx), y: Y(fy) }; };
  if (kind === 'camp') {
    for (const [fx, fy] of [[0.28, 0.56], [0.5, 0.5], [0.72, 0.56]]) {
      const q = place(fx, fy, 50);
      const s = w.add(new Stone(w, q.x, q.y, { r: 50, h: 175 }));
      s.onSmash = (by) => { M.stonesBroken++; if (by) M.stoneDizzy++; };
      arena.stones.push(s);
    }
    arena.camp = { x: X(0.5), y: b.y + b.h - 30 };
    const bq = place(0.16, 0.86, 50);
    arena.ballista = w.add(new Ballista(bq.x, bq.y));
  } else if (kind === 'moonpool') {
    // two snow-capped rocks for the Ice Slide to crash into (only if the stage has few obstacles of its own)
    const own = w.arena.obstacles.filter((o) => !o.ch23 && !o.stone).length;
    if (own < 2) for (const [fx, fy] of [[0.22, 0.6], [0.78, 0.6]]) { const q = place(fx, fy, 40); arena.stones.push(w.add(new Stone(w, q.x, q.y, { r: 40, h: 120, snow: true, tough: true }))); }
  } else return null;
  w._ch23Arena = arena;
  const boss = () => { const e = obj.boss || w.boss; return e && !e.dead && !e._killed ? e : null; };

  function fire(B, e) {
    M.ballistaShots++;
    B.reload = RULES.reload; B.prog = 0; B.hitT = 0.35;
    const x0 = B.x + Math.cos(B.aim) * 60, y0 = B.y - 58 + Math.sin(B.aim) * 60;
    w.fx.sticker(B.x, B.y - B.h - 40, 'FIRE!', '#ffd23f');
    sfx(w, 'arrow', B.x, { vol: 0.9, pitch: 0.45 });
    const st = { x: x0, y: y0 };
    spawnEffect(w, { x: x0, y: y0, life: 0.3, topLayer: false,
      update(ef) {
        const k = clamp(ef.t / 0.28, 0, 1), tx = e.x, ty = e.y - e.drawH * 0.45;
        st.x = x0 + (tx - x0) * k; st.y = y0 + (ty - y0) * k; st.a = Math.atan2(ty - y0, tx - x0);
      },
      top(ef, ctx) {
        ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.a || 0); ctx.lineCap = 'round';
        ctx.lineWidth = 7; ctx.strokeStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(10, 0); ctx.stroke();
        ctx.fillStyle = '#c8c0b0'; ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(30, 0); ctx.lineTo(8, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      },
      end() {
        const tg = boss();
        if (!tg || tg.untargetable || tg.invulnerable) return;
        const dmg = tg.maxHp * RULES.dmgFrac * (comp() === 'nell' ? 1 + RULES.nellDmg : 1);
        dealDamage(w, tg, dmg / ENEMY_SCALE, { source: null, kind: 'phys', crit: false, knockback: 0, heavy: true, color: '#ffd23f' });   // / ENEMY_SCALE: dealDamage scales source-less hits on enemies (x ENEMY_SCALE) and dmg is already a share of the real max HP (was 90% a harpoon)
        M.ballistaHits++;
        const r = tg.type === 'red_colossus' ? colossusHarpooned(w, tg, RULES.stun) : stunBoss(w, tg, RULES.stun);
        if (r === 'down') M.campStops++;
        w.particles.burst('debris', tg.x, tg.y - tg.drawH * 0.45, 12, { colors: ['#c8c0b0', '#8a6a48'], r: 30 });
        w.shake(10, 0.35); w.hitstop(0.08); sfx(w, 'hit_heavy', tg.x, { vol: 1, pitch: 0.55 });
      } });
  }
  arena.fire = (force) => { const B = arena.ballista, e = boss(); if (B && e && (force || B.reload <= 0)) { fire(B, e); return true; } return false; };

  arena.tick = (dt) => {
    const B = arena.ballista;
    if (!B || w.over) return;
    const e = boss();
    if (e) B.aim = Math.atan2(e.y - e.drawH * 0.4 - (B.y - 58), e.x - B.x);
    if (B.reload > 0) { B.reload = Math.max(0, B.reload - dt); return; }
    const ready = e && !e.untargetable && !e.invulnerable && !(obj.retreating);
    let n = 0;
    for (const h of [...w.players, ...(w.allies || [])]) {
      if (!standing(h) || Math.hypot(h.x - B.x, h.y - B.y) > RULES.reach) continue;
      if (h.isBot || h.isCompanion || h.isSpirit || (h.input && h.input.interact)) n++;
    }
    const holdT = RULES.hold / (comp() === 'odo' ? 1 + RULES.odoFaster : 1);
    if (n && ready) {
      B.prog = Math.min(1, B.prog + dt / holdT * (1 + (n - 1) * 0.35));
      if (Math.random() < dt * 8) w.particles.emit('debris', B.x + rng.range(-30, 30), B.y - 40, { n: 1 });
    } else B.prog = Math.max(0, B.prog - dt * 0.4);
    if (B.prog >= 1 && ready) fire(B, e);
  };
  /** Bots: walk to the loaded ballista (objective.target) -> {x, y, interact, r} or null. */
  arena.target = () => { const B = arena.ballista; return B && B.reload <= 0 && boss() ? { x: B.x + 60, y: B.y + 30, interact: true, r: 90 } : null; };
  arena.renderWorld = (ctx) => {
    const B = arena.ballista;
    if (!B) return;
    const y = B.y - B.h - 34;
    if (B.reload > 0) { ring(ctx, B.x, y, 22, 1 - B.reload / RULES.reload, '#c8b8a0', 7); text(ctx, String(Math.ceil(B.reload)), B.x, y + 1, { size: 20, color: '#fff3c4', sw: 4 }); return; }
    if (B.prog > 0) { ring(ctx, B.x, y, 24, B.prog, '#ffd23f', 8); return; }
    let best = null, bd = 190 * 190;
    for (const p of w.players) { if (!standing(p) || p.isBot) continue; const d = (p.x - B.x) ** 2 + (p.y - B.y) ** 2; if (d < bd) { bd = d; best = p; } }
    if (!best) { text(ctx, tr('BALLISTA'), B.x, y + Math.sin(B.t * 5) * 4, { size: 24, color: '#ffd23f', sw: 5 }); return; }
    const kw = keyPrompt(ctx, input.promptFor(best.dev, 'interact'), B.x - 56, y, { size: 28 }) || 40;
    text(ctx, tr('FIRE'), B.x - 56 + kw / 2 + 10, y + 1, { size: 30, color: '#fff3c4', sw: 6, align: 'left' });
  };
  arena.metrics = () => Object.assign({}, M);
  /** The boss backs down: the ballista stops loading. */
  arena.onRetreat = () => { if (arena.ballista) { arena.ballista.prog = 0; arena.ballista.reload = 999; } };
  return arena;
}
/** Generic boss stun from the ballista (Frostmane / others): interrupt + stun set directly (boss CC resist ignored). */
function stunBoss(w, e, sec) {
  e.interrupt(w);
  e.status.stun = Math.max(e.status.stun, sec);
  e.mem.dizzyT = Math.max(e.mem.dizzyT || 0, sec);
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'HARPOONED!', '#ffe08a');
  return 'stun';
}
