// ZHOU YU (C029, class mage/strategist, code AD; MyTeam Warlords 2026-10-26). Art = c029_zhouyu #5 (assets/src/c029_zhouyu/install_zy_hero.py),
// burning warships = skills/zhouyu_ship_1..5 (assets/src/c029_zhouyu/ship/cut_ships.py).
// User kit: "สกิล พุ่งเรือรบ เรืองแสง วาดเรือใบจีน เป็นเรือที่ติดไฟ มีโอกาสไฟไหม้ 50% อัลติ เปลี่ยสภาพอากาศ เป็นไฟไหม้ ที่ด้านล่างจอ สั่นไหวมีสะเก็ตไฟ
//            รุนแรง เหมือนสกิล บังทอง ขงเบ้ง สร้างความเสียหายด้วยค่า INT/2 มีโอกาสติดไฟไหม้".
//   basic        magefire_basic-style orb
//   zhouyu_skill Fire Ship Charge  a painted BURNING WAR JUNK rams forward `range` px along the aim, width `width`, piercing every foe on the
//                                  line: dmg + knockback, `chance` (50%) to BURN each
//   zhouyu_ult   Red Cliffs Inferno the sky turns to fire for `dur` s (weather.js emberStorm + the shared one-team-storm registry
//                                  world._emberStorm, so it ends any east wind / Yellow Sky / winter): a shaking WALL OF FLAMES along the bottom of
//                                  the screen with sparks; every `tick` s EVERY foe takes `matkDmg` x M.ATK x (1 + INT/2 %) (ignores DEF, like
//                                  Pang Tong / Zhuge Liang) and has `chance` (30%) to BURN
// Looks (stats.skill.style / stats.ult.style, 5 each = ship sprite N / the fire colour)
//   a  Red Cliffs (orange-red)  b  Phoenix Gold  c  Spirit Blue  d  Crimson Dark  e  Violet Mystic
import { spawnEffect } from './entity.js';
import { dealDamage, hitLine, applyStatus, weatherDmg, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';
import { assets } from '../core/assets.js';
import { W, H } from '../core/engine.js';
import { emberStorm } from './weather.js';
import { cutStorms, cutRivalStorms } from './abilities_v10.js';
import { intBoost } from './abilities_guojia.js';
import { rng } from '../core/math.js';

const RAINBOW = ['#ff4a4a', '#ff9a2a', '#ffe03a', '#3ae07a', '#3ab8ff', '#6a6aff', '#c06aff'];
const TAU = Math.PI * 2, WHITE = '#ffffff';
const LOOK = {
  a: { n: 1, c: '#ff6a1a', c2: '#ffc04a', c3: '#ffe8a0' },
  b: { n: 2, c: '#ffb000', c2: '#ffe45a', c3: '#fff6d0' },
  c: { n: 3, c: '#3a9aff', c2: '#a8e0ff', c3: '#ffffff' },
  d: { n: 4, c: '#d01a2a', c2: '#ff6a3a', c3: '#ffb08a' },
  e: { n: 5, c: '#a05aff', c2: '#e0b0ff', c3: '#ffffff' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const sideKey = (p) => (p.team && p.team !== 'player' ? p.team : 'player');
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function burn(t, src) { applyStatus(t, { burn: { dps: 0, dur: 0 }, source: src }); }

export const ABILITIES_ZHOUYU = {
  zhouyu_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), d = ca >= 0 ? 1 : -1;
    p.facing = d; p.poseF = 3; p.poseT = 0.35;
    floatLabel(world, p, 'FIRE SHIP CHARGE', L.c); shout(p, 'ship', 0.7, 1.4);
    const x0 = p.x + ca * 40, y0 = p.y + sa * 30, life = b.range / b.speed + 0.3, Z = 50, hits = new Set(), run = { hits: 0, burned: new Set(), hit: hits };
    const id = `skills/zhouyu_ship_${L.n}`, tr = [];
    sfx(world, 'fire', p.x, { pitch: 0.7, vol: 0.7 }); sfx(world, 'dash', p.x, { pitch: 0.6, vol: 0.6 });
    spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { px: x0, py: y0 }, update(e, w) {
      const D = e.data, k = Math.min(b.range, b.speed * e.t), nx = x0 + ca * k, ny = y0 + sa * k * 0.92;
      if (e.t * b.speed <= b.range + 1) {
        const hs = hitLine(w, p, D.px, D.py, nx, ny, b.width, b.dmg, { exclude: hits, kind: 'fire', dmgType: 'magic', knockback: b.knockback, isSkill: true, color: L.c });
        for (const t of hs) { run.hits++; if (rng.next() < b.chance) { burn(t, p); run.burned.add(t); } impactFx(w, t.x, t.y - (t.height || 80) * 0.5, L.c, 1.2); w.particles.burst('ember', t.x, t.y - 40, 10, { r: 20, speed: 1.6 }); }
        if (hs.length) { w.hitstop(0.025); w.camera.kick(ca, sa, 4); }
      }
      D.px = nx; D.py = ny; e.x = nx; e.y = ny; tr.push([nx, ny]); if (tr.length > 12) tr.shift();
      if (Math.random() < 0.9) w.particles.emit('ember', nx - ca * 70 + (Math.random() - 0.5) * 60, ny - Z - 20 - Math.random() * 40, { n: 1, size: 1.2 });
    }, ground(e, ctx, w) {   // a RAINBOW aura along the wake on the ground (user 2026-10-26: "ตอนพุ่งใส่ที่พื้นให้มีออร่าสวยๆ สีรุ้ง")
      const fade = e.t < life - 0.3 ? 1 : Math.max(0, (life - e.t) / 0.3), T = (w && w.time) || e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < tr.length; j++) {
        const q = (j + 1) / tr.length, [x, y] = tr[j], c = RAINBOW[(j + Math.floor(T * 10)) % RAINBOW.length];
        ctx.fillStyle = rgba(c, 0.32 * q * fade); ctx.beginPath(); ctx.ellipse(x, y, b.width * 0.55 * (0.6 + 0.4 * q), b.width * 0.2 * (0.6 + 0.4 * q), 0, 0, TAU); ctx.fill();
      }
      for (let r = 0; r < RAINBOW.length; r++) {   // concentric rainbow rings under the ship
        ctx.strokeStyle = rgba(RAINBOW[(r + Math.floor(T * 8)) % RAINBOW.length], 0.75 * fade); ctx.lineWidth = 4;
        const R = b.width * (0.25 + r * 0.07); ctx.beginPath(); ctx.ellipse(e.x, e.y, R, R * 0.32, 0, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }, render(e, ctx, w) {   // the ship: faded (see-through) and glowing in shifting rainbow colours (user 2026-10-26: "ทำให้เรือจางแล้วเรืองแสงสีรุ้ง")
      const fade = e.t < life - 0.3 ? 1 : Math.max(0, (life - e.t) / 0.3), k = Math.min(1, e.t * 6), bob = Math.sin(e.t * 9) * 4, img = assets.img(id), h = 150 * k, T = (w && w.time) || e.t;
      const c1 = RAINBOW[Math.floor(T * 6) % RAINBOW.length], c2 = RAINBOW[(Math.floor(T * 6) + 3) % RAINBOW.length];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < tr.length - 1; j += 2) { const q = (j + 1) / tr.length; glow(ctx, tr[j][0], tr[j][1] - Z, 60 * q, RAINBOW[j % RAINBOW.length], 0.35 * q * fade); }
      glow(ctx, e.x, e.y - Z, 150, c1, 0.22 * fade);
      ctx.restore();
      if (img && img.width) {
        const o = { raw: true, scale: h / img.height, ax: 0.5, ay: 0.62, flip: d < 0, rot: sa * 0.2 * d, alpha: 0.6 * fade };
        drawSprite(ctx, id, e.x, e.y - Z + bob, o);   // faded ship
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        drawSprite(ctx, id, e.x, e.y - Z + bob, Object.assign({}, o, { alpha: 0.32 * fade, tint: c1, tintAlpha: 1 }));   // rainbow glow copy
        drawSprite(ctx, id, e.x + 3, e.y - Z + bob - 2, Object.assign({}, o, { alpha: 0.16 * fade, tint: c2, tintAlpha: 1 }));
        ctx.restore();
      } else { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, e.y - Z, 70, c1, fade); ctx.restore(); }
    }, lights(e, Lt) { Lt.add(e.data.px, e.data.py - 50, 320, { color: L.c, intensity: 0.85, glow: 0.45 }); } });
    return run;
  } },

  zhouyu_ult: { cast(world, p) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a, key = sideKey(p);
    const reg = world._redCliffs || (world._redCliffs = {});   // own registry (2026-11-06): was _emberStorm, so an ally Pang Tong's storm and his overwrote each other
    p.casting = Math.max(p.casting || 0, 0.5); p.poseF = 2; p.poseT = 0.5;
    shout(p, 'inferno', 1, 2.2, true); floatLabel(world, p, 'RED CLIFFS INFERNO', L.c);
    cutRivalStorms(world, p);   cutStorms(world, reg);   // one team storm at a time
    emberStorm(world, b.dur);
    if (world.fx.flashScreen) world.fx.flashScreen(L.c, 0.3, 0.4);
    world.fx.ring(p.x, p.y, 20, 360, L.c, 0.6, 9); world.shake(9, 0.4);
    sfx(world, 'fire', p.x, { pitch: 0.5, vol: 0.9 }); sfx(world, 'explosion', p.x, { vol: 0.5, pitch: 0.6 });
    const run = { ticks: 0, hits: 0, burned: new Set() };
    const e0 = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, left: b.dur, tick: b.tick, ticks: 0, hits: 0, fade: 0, foes: [], kind: 'inferno', run }, update(e, w, dt) {
      const D = e.data, B = D.b, src = D.src;
      D.left -= dt; D.tick -= dt;
      const on = D.left > -dt * 0.5;
      D.fade = Math.max(0, Math.min(1, D.fade + (on ? dt / 0.5 : -dt / (D.cut ? 0.3 : 1.2))));
      if (!on) { D.foes.length = 0; if (D.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
      if (Math.random() < dt * 3) w.shake(2.5, 0.15);   // the ground keeps trembling
      if (D.tick <= dt * 0.5) {
        D.tick += B.tick; run.ticks++;
        const dmg = weatherDmg(src);   // weather: INT/2, pierces armour
        for (const t of w.enemies) {
          if (!liveA(t)) continue;
          if (dealDamage(w, t, dmg, { source: src, kind: 'fire', dmgType: 'magic', isUlt: true, ignoreDef: true, flatPower: true, crit: false, weather: true, color: L.c2, flash: 0.12, aoe: true }) > 0) run.hits++;
          if (liveA(t) && rng.next() < B.chance) { burn(t, src); run.burned.add(t); }
          w.particles.burst('ember', t.x, t.y - 30, 6, { r: 18, speed: 1.4 });
        }
        sfx(w, 'fire', src.x, { vol: 0.5, pitch: 0.7 + Math.random() * 0.3 }); w.shake(4, 0.18);
      }
    }, top(e, ctx, w) {
      // the WALL OF FLAMES along the bottom of the screen + sparks flying up (screen-anchored)
      const a = e.data.fade; if (!(a > 0.02)) return;
      const cam = w.camera, z = cam.zoom || 1, vw = W / z, vh = H / z, left = cam.x - vw / 2, bot = cam.y + vh / 2, T = w.time;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, bot - vh * 0.42, 0, bot); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.6, rgba(L.c, 0.18 * a)); g.addColorStop(1, rgba(L.c, 0.35 * a));
      ctx.fillStyle = g; ctx.fillRect(left, bot - vh * 0.42, vw, vh * 0.42);
      const n = 22, step = vw / n;
      for (let layer = 0; layer < 3; layer++) {   // 3 layers of rolling fire tongues: dark red back, bright middle, hot core front
        const col = [L.c, L.c2, L.c3][layer], hk = [1, 0.75, 0.45][layer], ak = [0.55, 0.6, 0.55][layer];
        for (let i = -1; i <= n + 1; i++) {
          const ph = T * (3 + layer) + i * 1.7 + layer * 2, x = left + (i + layer * 0.33) * step + Math.sin(ph) * 10;
          const fh = vh * hk * (0.16 + 0.09 * (0.5 + 0.5 * Math.sin(T * 6 + i * 2.3 + layer))) * (0.85 + 0.15 * Math.sin(T * 15 + i * 3.7));
          for (let j = 0; j < 7; j++) {   // a tongue = a stack of soft blobs, shrinking and swaying as it rises
            const u = j / 6, r = step * 0.75 * (1 - u * 0.75), sx = x + Math.sin(ph * 1.6 + j * 0.9) * step * 0.25 * u, sy = bot - fh * u;
            glow(ctx, sx, sy, r, col, ak * a * (1 - u * 0.6));
          }
        }
      }
      for (let i = 0; i < 40; i++) {   // sparks rising
        const u = (T * (0.35 + (i % 7) * 0.05) + i * 0.137) % 1, x = left + ((i * 97.3) % vw) + Math.sin(T * 2 + i) * 20, y = bot - u * vh * 0.7;
        glow(ctx, x, y, 3 + (i % 3), i % 3 ? L.c2 : L.c3, 0.9 * a * (1 - u));
      }
      ctx.restore();
    }, lights(e, Lt, w) { const a = e.data.fade; if (a > 0.02 && w) Lt.add(w.camera.x, w.camera.y + H / 2 / (w.camera.zoom || 1), W, { color: L.c, intensity: 0.5 * a, glow: 0.3 }); } });
    reg[key] = e0;
    return e0;
  } },
};
