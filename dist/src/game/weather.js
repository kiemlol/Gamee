// Dynamic weather for battle rooms (cosmetic only: no gameplay / balance effects, Math.random only -> the seeded
// simulation RNG is never touched). world.wx = createWeather(world) (world.js constructor).
//
// States: clear | rain | storm | snow | sandstorm | fog. Each room rolls one from its biome's weights (WEIGHTS) and long
// rooms change weather every 40-80 s; states cross-fade through per-state levels (lv), so rain can thin out while fog
// rolls in. Storms are heavy rain + lightning (screen flash, a forked bolt, delayed 'thunder' sfx).
// Layers on top of the existing biome weather (world._weather V2 particles + enemy_v2_fx.js installWeather V3 mist /
// clouds / sparkles), and follows day / night: night rain is darker, flashes read stronger, fog turns blue-grey.
//
// Drawing (render(ctx), screen space, called by world.js right after the lighting pass so projectiles, effects, damage
// numbers and the HUD stay above it): procedural rain streaks + ground splashes, snowflakes, sand bands + streaks,
// drifting fog banks, a weather colour wash, lightning. Positions come from hashes of (index, time): no per-drop state,
// no allocation per frame. Counts scale with Options > Graphics > Particles; Options > Graphics > Weather (Q.weather)
// hides everything (update() also stops lightning / thunder).
// For the WebGL post-process (core/gl_post.js) gradeFor(world) returns the biome + weather colour grade and mapFxFor()
// the background "map shader" shimmer (heat haze / water ripples).
// Debug: ?weather=rain|storm|snow|sandstorm|fog|clear (URL or tools/shot.mjs --weather) locks the state for the room.
import { W, H } from '../core/engine.js';
import { Q } from '../core/quality.js';
import { createCanvas } from '../core/env.js';

export const WX_STATES = ['clear', 'rain', 'storm', 'snow', 'sandstorm', 'fog'];
/** Relative odds of each state per biome (missing = 0). */
export const WEIGHTS = {
  forest: { clear: 4, rain: 3, storm: 1.2, fog: 2 },
  castle: { clear: 3, rain: 3, storm: 2, fog: 2 },
  rift: { clear: 3, storm: 3, rain: 1, fog: 2 },
  snow: { clear: 2, snow: 6, fog: 1.5, storm: 0.4 },
  desert: { clear: 4, sandstorm: 4, storm: 0.4 },
  volcano: { clear: 5, storm: 1.5, sandstorm: 1, fog: 1 },
  mire: { fog: 5, rain: 3, storm: 1.5, clear: 1.5 },
  sky: { clear: 4, rain: 2, storm: 2.5, fog: 1 },
  crystal: { clear: 6, fog: 2 },   // underground: no rain
};
const NO_WEATHER_NODES = { training: 1, camp: 1, rest: 1, shop: 1, event: 1, hub: 1 };
const FADE = 5;   // seconds for a weather change to cross-fade

const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 12.9898 + 78.233) * 43758.5453);

function pickWeighted(tbl, not) {
  let sum = 0;
  for (const k in tbl) if (k !== not) sum += tbl[k];
  let r = Math.random() * sum;
  for (const k in tbl) { if (k === not) continue; r -= tbl[k]; if (r <= 0) return k; }
  return 'clear';
}

// soft white blob sprite (fog banks / sand bands), tinted copies cached by colour
const blobs = new Map();
function blob(color) {
  let c = blobs.get(color);
  if (c) return c;
  c = createCanvas(128, 128);
  const g = c.getContext('2d');
  try {
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 63);
    grd.addColorStop(0, color); grd.addColorStop(0.45, color.replace(/[\d.]+\)$/, '0.55)')); grd.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  } catch (e) { /* stub canvas */ }
  blobs.set(color, c);
  return c;
}

export class Weather {
  constructor(world, opts = {}) {
    this.world = world;
    this.biome = world.biomeId;
    this.weights = WEIGHTS[this.biome] || WEIGHTS.forest;
    this.locked = !!opts.state;
    this.state = opts.state || pickWeighted(this.weights);
    this.lv = { rain: 0, storm: 0, snow: 0, sandstorm: 0, fog: 0 };
    if (this.lv[this.state] != null) this.lv[this.state] = 1;
    this.changeT = 40 + Math.random() * 40;
    this.wind = (Math.random() - 0.35) * 0.4;     // rain slant / snow drift (+ = to the right)
    // first strike 2-6 s in (a locked ?weather=storm strikes at ~3.8 s so `shot.mjs --weather storm --at 4` catches it)
    this.flash = 0; this.bolt = null; this.boltT = this.locked ? 3.8 : 2 + Math.random() * 4; this.thunder = [];
    this.t = 0;
    this.ultLv = 0;    // V10 Zhuge Liang's East Wind storm (ultStorm): 0..1, drawn even with Options > Weather off
    this.ult = null;   // {until, prev, prevLocked, prevWind} while the ult storm holds the weather
    this.emberLv = 0;  // V10 Pang Tong's Ember Storm (emberStorm): 0..1, drawn even with Options > Weather off
    this.ember = null; // {until, prev, prevLocked, prevWind} while the Ember Storm holds the weather
    this.yellowLv = 0; // C040 Zhang Jiao's Yellow Sky (yellowSky): 0..1, drawn even with Options > Weather off
    this.yellow = null; // {until, prev, prevLocked, prevWind} while the Yellow Sky holds the weather
    this.rainUlt = null; // C039 Chen Gong's Heaven's Rain (heavenRain): {until, prev, prevLocked, prevWind} while the rain holds the weather
    this.winter = null; // C019 Guo Jia's Eternal Winter (eternalWinter): {until, prev, prevLocked, prevWind} while the snow holds the weather
    this.goldBolt = false; this.goldT = 0;   // the Yellow Sky's own golden sky bolts
    this.cutT = 0;     // > 0: a team storm was just cut off by the other one (fast fade of the old one's visuals)
  }
  /** Current dominant state id. */
  get id() { return this.state; }
  /** Force a state now (debug / bosses). fade=false jumps without cross-fade. */
  set(state, fade = true) {
    if (!WX_STATES.includes(state)) return;
    this.state = state;
    if (!fade) for (const k in this.lv) this.lv[k] = k === state ? 1 : 0;
  }
  night() { const dn = this.world.daynight; return !!(dn && dn.enabled !== false && dn.isNight && dn.isNight()); }
  rainAmt() { return Math.min(1, this.lv.rain + this.lv.storm * 1.2); }

  update(dt) {
    this.t += dt;
    const w = this.world;
    // long rooms: the weather turns
    if (!this.locked && !w.over) {
      this.changeT -= dt;
      if (this.changeT <= 0) {
        this.changeT = 40 + Math.random() * 40;
        const next = Math.random() < 0.3 ? 'clear' : pickWeighted(this.weights, this.state);
        if (next !== this.state) this.state = next;
      }
    }
    // V10 ult storm: holds 'storm' until `until`, then hands the weather back (quick fade in, slower fade out)
    if (this.ult && w.time >= this.ult.until) {
      this.state = this.ult.prev; this.locked = this.ult.prevLocked; this.wind = this.ult.prevWind; this.ult = null;
    }
    // V10 Ember Storm: holds a clear sky full of embers until `until`, then hands the weather back
    if (this.ember && w.time >= this.ember.until) {
      this.state = this.ember.prev; this.locked = this.ember.prevLocked; this.wind = this.ember.prevWind; this.ember = null;
    }
    // C040 Yellow Sky: holds a clear, golden thunder sky until `until`, then hands the weather back
    if (this.yellow && w.time >= this.yellow.until) {
      this.state = this.yellow.prev; this.locked = this.yellow.prevLocked; this.wind = this.yellow.prevWind; this.yellow = null;
    }
    // C019 Eternal Winter: holds heavy snow until `until`, then hands the weather back
    if (this.winter && w.time >= this.winter.until) {
      this.state = this.winter.prev; this.locked = this.winter.prevLocked; this.wind = this.winter.prevWind; this.winter = null;
    }
    // C039 Heaven's Rain: holds heavy rain until `until`, then hands the weather back
    if (this.rainUlt && w.time >= this.rainUlt.until) {
      this.state = this.rainUlt.prev; this.locked = this.rainUlt.prevLocked; this.wind = this.rainUlt.prevWind; this.rainUlt = null;
    }
    if (this.cutT > 0) this.cutT -= dt;
    const out = this.cutT > 0 ? 0.35 : 2.5;   // a storm cut off by the other team storm vanishes fast
    const uTo = this.ult ? 1 : 0, eTo = this.ember ? 1 : 0;
    this.ultLv += Math.max(-dt / out, Math.min(dt / 0.7, uTo - this.ultLv));
    this.emberLv += Math.max(-dt / out, Math.min(dt / 0.7, eTo - this.emberLv));
    this.yellowLv += Math.max(-dt / out, Math.min(dt / 0.7, (this.yellow ? 1 : 0) - this.yellowLv));
    const k = Math.min(1, dt / (this.cutT > 0 ? 0.35 : this.ult || this.ember || this.yellow ? 0.7 : this.ultLv > 0.01 || this.emberLv > 0.01 || this.yellowLv > 0.01 ? 2.5 : FADE));
    for (const s in this.lv) { const to = s === this.state ? 1 : 0; this.lv[s] += Math.max(-k, Math.min(k, to - this.lv[s])); }
    // lightning (storm)
    this.flash = Math.max(0, this.flash - dt * 3.2);
    if (this.bolt) { this.bolt.t -= dt; if (this.bolt.t <= 0) this.bolt = null; }
    for (let i = this.thunder.length - 1; i >= 0; i--) {
      const th = this.thunder[i];
      th.t -= dt;
      if (th.t <= 0) {
        this.thunder.splice(i, 1);
        if ((Q.weather || this.ultLv > 0.3) && w.game && w.game.audio) w.game.audio.sfx('thunder', { vol: th.vol, pitch: 0.8 + Math.random() * 0.3 });
      }
    }
    if ((Q.weather || this.ultLv > 0.3) && this.lv.storm > 0.55) {
      this.boltT -= dt;
      if (this.boltT <= 0) { this.boltT = this.ult ? 1.6 + Math.random() * 2.2 : 4 + Math.random() * 8; this.strike(); }
    }
    if (this.yellow) {   // golden sky bolts flicker across the Yellow Sky (the hits on the foes are the ult's own)
      this.goldT -= dt;
      if (this.goldT <= 0) { this.goldT = 0.9 + Math.random() * 1.3; this.goldBolt = true; this.strike(); }
    }
    if (this._temp && !this.ult && !this.ember && !this.yellow && !this.winter && !this.rainUlt && this.lv.rain < 0.01 && this.lv.snow < 0.01 && this.ultLv < 0.005 && this.emberLv < 0.005 && this.yellowLv < 0.005 && this.lv.storm < 0.01 && w.wx === this) { w.wx = null; return; }
    // ground mist from rain / extra flakes are particles of the existing systems
    if (!Q.weather || !w.camera) return;
    const P = w.particles, v = w.camera.viewRect(0);
    if (this.lv.snow > 0.05 && Math.random() < dt * 10 * this.lv.snow * Q.particles) P.emit('snowflake', v.x + Math.random() * v.w * 1.1, v.y + Math.random() * v.h * 0.8, { vx: this.wind * 200 - 20, vy: 70 + Math.random() * 30 });
    if (this.lv.sandstorm > 0.05 && Math.random() < dt * 14 * this.lv.sandstorm * Q.particles) P.emit('sandgrain', v.x + Math.random() * v.w * 0.7, v.y + Math.random() * v.h, { vx: 420 + Math.random() * 240, vy: 30 });
  }

  /** Lightning strike: screen flash + forked bolt + thunder a moment later. */
  strike() {
    this.flash = 1;
    const x0 = 200 + Math.random() * (W - 400), y1 = 260 + Math.random() * 420;
    const main = [x0, -20];
    let x = x0, y = -20;
    const branch = [];
    while (y < y1) {
      y += 40 + Math.random() * 50; x += (Math.random() - 0.5) * 90;
      main.push(x, y);
      if (!branch.length && y > y1 * 0.35 && Math.random() < 0.5) {
        let bx = x, by = y;
        branch.push(bx, by);
        for (let i = 0; i < 4; i++) { by += 30 + Math.random() * 30; bx += (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 40); branch.push(bx, by); }
      }
    }
    this.bolt = { main, branch, t: 0.22 };
    this.thunder.push({ t: 0.25 + Math.random() * 0.9, vol: 0.45 + Math.random() * 0.3 });
  }

  // ------------------------------------------------------------------ drawing (screen space)
  render(ctx) {
    if (!Q.weather && !(this.ultLv > 0.01) && !(this.emberLv > 0.01) && !(this.yellowLv > 0.01)) return;
    const T = this.world.time, lv = this.lv, night = this.night();
    const rain = this.rainAmt(), pk = 0.35 + 0.65 * Q.particles;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    // colour wash
    if (rain > 0.01) { ctx.fillStyle = night ? 'rgba(6,10,24,1)' : 'rgba(18,26,46,1)'; ctx.globalAlpha = 0.14 * lv.rain + 0.3 * lv.storm; ctx.fillRect(0, 0, W, H); }
    if (lv.snow > 0.01) { ctx.fillStyle = night ? 'rgba(120,150,210,1)' : 'rgba(225,238,255,1)'; ctx.globalAlpha = 0.08 * lv.snow; ctx.fillRect(0, 0, W, H); }
    if (lv.sandstorm > 0.01) { ctx.fillStyle = night ? 'rgba(120,84,50,1)' : 'rgba(205,156,90,1)'; ctx.globalAlpha = 0.26 * lv.sandstorm; ctx.fillRect(0, 0, W, H); }
    if (lv.fog > 0.01) { ctx.fillStyle = night ? 'rgba(110,128,160,1)' : 'rgba(205,214,220,1)'; ctx.globalAlpha = 0.12 * lv.fog; ctx.fillRect(0, 0, W, H); }
    ctx.globalAlpha = 1;
    if (lv.fog > 0.01) this._fog(ctx, T, lv.fog, night);
    if (lv.sandstorm > 0.01) this._sand(ctx, T, lv.sandstorm, pk, night);
    if (rain > 0.01) this._rain(ctx, T, rain, pk, night);
    if (lv.snow > 0.01) this._snow(ctx, T, lv.snow, pk, night);
    if (this.ultLv > 0.01) this._eastWind(ctx, T, this.ultLv, pk, night);
    if (this.emberLv > 0.01) this._emberStorm(ctx, T, this.emberLv, pk, night);
    if (this.yellowLv > 0.01) this._yellowSky(ctx, T, this.yellowLv, pk, night);
    if (this.bolt || this.flash > 0) this._lightning(ctx, night);
    ctx.restore();
  }
  /** V10 East Wind: blue-grey storm grade on top of the storm wash + fast wind streaks and blown leaves / sparks. */
  _eastWind(ctx, T, amt, pk, night) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = night ? 'rgba(10,16,34,1)' : 'rgba(34,46,70,1)'; ctx.globalAlpha = 0.24 * amt; ctx.fillRect(0, 0, W, H);
    // edge darkening (storm vignette)
    try {
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
      g.addColorStop(0, 'rgba(8,12,24,0)'); g.addColorStop(1, 'rgba(8,12,24,0.55)');
      ctx.globalAlpha = amt; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } catch (e) { /* stub canvas */ }
    ctx.globalAlpha = 1;
    const n = Math.round(70 * amt * pk), dir = this.wind >= 0 ? 1 : -1;
    ctx.lineCap = 'round';
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      for (let i = layer; i < n; i += 2) {
        const V = (1500 + 1300 * hash(i * 5.3)) * (layer ? 1.25 : 1), L = 90 + 170 * hash(i * 2.9);
        const x = (fract(hash(i * 3.1 + 17) + T * V / (W + 600)) * (W + 600) - 300) * dir + (dir < 0 ? W : 0);
        const y = hash(i * 9.7 + 23) * H + Math.sin(T * 2.2 + i) * 14;
        ctx.moveTo(x, y); ctx.quadraticCurveTo(x - dir * L * 0.5, y - 6, x - dir * L, y + 4);
      }
      ctx.lineWidth = layer ? 2.6 : 1.6;
      ctx.strokeStyle = night ? (layer ? 'rgba(200,215,245,0.42)' : 'rgba(170,190,230,0.3)') : (layer ? 'rgba(230,238,252,0.5)' : 'rgba(205,218,240,0.34)');
      ctx.stroke();
    }
    // blown leaves (jade) tumbling with the wind
    const m = Math.round(18 * amt * pk);
    for (let j = 0; j < m; j++) {
      const V = 900 + 500 * hash(j * 7.7), x = (fract(hash(j * 1.9 + 31) + T * V / (W + 200)) * (W + 200) - 100) * dir + (dir < 0 ? W : 0);
      const y = hash(j * 4.3 + 37) * H + Math.sin(T * 4 + j * 2) * 30, r = T * 9 + j;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(1, 0.45 + 0.4 * Math.sin(r * 1.3));
      ctx.fillStyle = j % 3 ? 'rgba(120,200,150,0.75)' : 'rgba(220,240,230,0.7)';
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
  /** C040 Yellow Sky: a golden thunder sky - amber wash, dark storm-violet vignette, slow cloud bands rolling across the
   *  top lit gold from below, drifting paper talismans and gold sparks falling over the whole screen. */
  _yellowSky(ctx, T, amt, pk, night) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = night ? 'rgba(60,44,8,1)' : 'rgba(150,110,20,1)'; ctx.globalAlpha = 0.2 * amt; ctx.fillRect(0, 0, W, H);
    try {
      const g = ctx.createRadialGradient(W / 2, H * 0.6, H * 0.3, W / 2, H * 0.6, H * 1.0);
      g.addColorStop(0, 'rgba(30,20,40,0)'); g.addColorStop(1, 'rgba(30,20,40,0.6)');
      ctx.globalAlpha = amt; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) {   // rolling storm-cloud bands along the top, lit gold from below
        const x = fract(hash(i * 3.7) + T * (0.012 + 0.01 * hash(i * 1.3))) * (W + 600) - 300, y = 30 + hash(i * 5.1) * 140, r = 170 + 120 * hash(i * 7.9);
        const c = ctx.createRadialGradient(x, y, 0, x, y, r);
        c.addColorStop(0, 'rgba(70,58,80,0.75)'); c.addColorStop(0.65, 'rgba(48,38,58,0.5)'); c.addColorStop(1, 'rgba(48,38,58,0)');
        ctx.globalAlpha = amt; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        const l = ctx.createRadialGradient(x, y + r * 0.45, 0, x, y + r * 0.45, r * 0.7);
        l.addColorStop(0, 'rgba(255,205,70,0.35)'); l.addColorStop(1, 'rgba(255,205,70,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = l; ctx.globalAlpha = amt * (0.6 + 0.4 * Math.sin(T * 3 + i * 1.7));
        ctx.beginPath(); ctx.arc(x, y + r * 0.45, r * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      }
    } catch (e) { /* stub canvas */ }
    ctx.globalAlpha = 1;
    const n = Math.round(16 * amt * pk);   // paper talismans (yellow slips with a red stroke) drifting down, fluttering
    for (let j = 0; j < n; j++) {
      const V = 70 + 60 * hash(j * 4.1), y = fract(hash(j * 2.3 + 11) + T * V / (H + 100)) * (H + 100) - 50;
      const x = hash(j * 6.7 + 3) * W + Math.sin(T * 1.5 + j) * 40, r = Math.sin(T * 2.5 + j * 1.9) * 0.8;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(0.4 + 0.6 * Math.abs(Math.cos(T * 3 + j)), 1);
      ctx.fillStyle = 'rgba(255,228,140,0.85)'; ctx.fillRect(-7, -14, 14, 28);
      ctx.fillStyle = 'rgba(190,40,20,0.85)'; ctx.fillRect(-2, -10, 4, 20); ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    const m = Math.round(60 * amt * pk);   // gold sparks falling
    for (let i = 0; i < m; i++) {
      const V = 260 + 240 * hash(i * 9.1), y = fract(hash(i * 1.7 + 5) + T * V / (H + 60)) * (H + 60) - 30, x = hash(i * 3.3 + 29) * W;
      const tw = 0.5 + 0.5 * Math.sin(T * 12 + i);
      ctx.fillStyle = 'rgba(255,' + (200 + Math.round(40 * tw)) + ',90,' + ((0.45 + 0.45 * tw) * amt).toFixed(3) + ')';
      ctx.fillRect(x, y, 2.5, 7);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  /** V10 Ember Storm: warm orange-red grade + dark-red vignette, rising heat shimmer, glowing embers and grey ash
   *  drifting down over the whole screen. */
  _emberStorm(ctx, T, amt, pk, night) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = night ? 'rgba(60,12,4,1)' : 'rgba(120,34,8,1)'; ctx.globalAlpha = 0.2 * amt; ctx.fillRect(0, 0, W, H);
    try {
      const g = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.55, H * 0.95);
      g.addColorStop(0, 'rgba(40,6,0,0)'); g.addColorStop(1, 'rgba(40,6,0,0.55)');
      ctx.globalAlpha = amt; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // warm glow rising from the ground (the world is smouldering below the frame)
      ctx.globalCompositeOperation = 'lighter';
      const b = ctx.createLinearGradient(0, H, 0, H * 0.35);
      b.addColorStop(0, 'rgba(255,110,30,0.32)'); b.addColorStop(1, 'rgba(255,110,30,0)');
      ctx.globalAlpha = amt * (0.85 + 0.15 * Math.sin(T * 3.1)); ctx.fillStyle = b; ctx.fillRect(0, H * 0.35, W, H * 0.65);
    } catch (e) { /* stub canvas */ }
    // heat shimmer: faint wavy bands of hot air drifting upward
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.globalAlpha = 0.05 * amt; ctx.strokeStyle = 'rgba(255,200,140,1)'; ctx.lineWidth = 10;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const y0 = H - fract(hash(i * 3.7) + T * (0.05 + 0.03 * hash(i * 1.3))) * (H + 120) + 60;
      for (let x = -40; x <= W + 40; x += 40) {
        const y = y0 + Math.sin(x * 0.012 + T * 2.4 + i * 1.7) * 9;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    // grey ash flakes (slow, tumbling)
    ctx.globalCompositeOperation = 'source-over';
    const na = Math.round(70 * amt * pk), span = H + 60;
    ctx.globalAlpha = 0.55 * amt; ctx.fillStyle = night ? 'rgba(90,84,80,1)' : 'rgba(120,112,106,1)';
    ctx.beginPath();
    for (let i = 0; i < na; i++) {
      const V = 40 + 40 * hash(i * 5.1), y = fract(hash(i * 2.3 + 41) + T * V / span) * span - 30;
      const x = fract(hash(i * 7.9 + 43) + (T * 18 + Math.sin(T * 0.8 + i) * 30) / W) * W, r = 1.4 + 2 * hash(i * 9.1);
      ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.6, T + i, 0, Math.PI * 2);
    }
    ctx.fill();
    // glowing embers: drift down and sideways, flicker
    ctx.globalCompositeOperation = 'lighter';
    const n = Math.round(150 * amt * pk);
    for (let layer = 0; layer < 2; layer++) {
      for (let i = layer; i < n; i += 2) {
        const V = (70 + 90 * hash(i * 4.7)) * (layer ? 1.5 : 1), y = fract(hash(i * 6.1 + 51) + T * V / span) * span - 30;
        const x = fract(hash(i * 1.9 + 53) + (T * (30 + 25 * hash(i)) + Math.sin(T * 1.3 + i * 0.7) * 26) / W) * W;
        const fl = 0.55 + 0.45 * Math.sin(T * (7 + 5 * hash(i * 3.3)) + i), r = (layer ? 2.4 : 1.5) + 1.6 * hash(i * 8.3);
        ctx.globalAlpha = Math.min(1, amt * fl * (layer ? 0.95 : 0.7));
        ctx.fillStyle = i % 5 === 0 ? 'rgba(255,240,190,1)' : i % 3 ? 'rgba(255,150,50,1)' : 'rgba(255,90,30,1)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha *= 0.25; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  _rain(ctx, T, amt, pk, night) {
    const n = Math.round(240 * Math.min(1.6, this.lv.rain + this.lv.storm * 1.6) * pk), wx = this.wind, span = H + 160;
    ctx.lineCap = 'butt';
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      for (let i = layer; i < n; i += 2) {
        const sp = 0.75 + 0.5 * hash(i * 3.7 + 1), V = 1500 * sp, L = 24 + 34 * sp;
        const y = fract(hash(i * 7.1 + 2) + T * V / span) * span - 80;
        const x = fract(hash(i * 1.3 + 3) + (y * wx) / (W + 400)) * (W + 400) - 200;
        ctx.moveTo(x, y); ctx.lineTo(x - L * wx, y - L);
      }
      ctx.lineWidth = layer ? 2.4 : 1.5;
      ctx.strokeStyle = night ? (layer ? 'rgba(190,210,245,0.5)' : 'rgba(160,180,225,0.34)') : (layer ? 'rgba(220,232,252,0.55)' : 'rgba(195,210,238,0.36)');
      ctx.stroke();
    }
    // splashes on the ground (lower part of the screen)
    const m = Math.round(46 * amt * pk);
    ctx.beginPath();
    for (let j = 0; j < m; j++) {
      const p = 0.45 + 0.3 * hash(j * 2.9 + 5), u = T / p + hash(j * 5.3), c = Math.floor(u), ph = u - c;
      if (ph > 0.6) continue;
      const k = ph / 0.6, x = hash(j * 13.1 + c * 7.7) * W, y = H * (0.34 + 0.64 * hash(j * 17.3 + c * 3.3)), r = 3 + 13 * k;
      ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.34, 0, 0, Math.PI * 2);
    }
    ctx.lineWidth = 1.6; ctx.strokeStyle = night ? 'rgba(170,190,230,0.35)' : 'rgba(220,232,255,0.45)';
    ctx.stroke();
  }
  _snow(ctx, T, amt, pk, night) {
    const n = Math.round(200 * amt * pk), span = H + 40;
    for (let layer = 0; layer < 2; layer++) {
      // pass 0: a cool shadow offset under each flake (keeps them readable on white snow fields); pass 1: the flake
      for (let pass = 0; pass < 2; pass++) {
        const ox = pass ? 0 : 1.2, oy = pass ? 0 : 1.8;
        ctx.beginPath();
        for (let i = layer; i < n; i += 2) {
          const s = layer ? 2.6 + 2.4 * hash(i * 4.1) : 1.3 + 1.4 * hash(i * 4.1), V = layer ? 95 + 60 * hash(i * 9.7) : 50 + 35 * hash(i * 9.7);
          const y = fract(hash(i * 7.3 + 11) + T * V / span) * span - 20 + oy;
          const x = fract(hash(i * 2.3 + 13) + (T * this.wind * 120 + Math.sin(T * 0.9 + i) * (14 + 18 * layer)) / W) * W + ox;
          ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, Math.PI * 2);
        }
        ctx.fillStyle = !pass ? (night ? 'rgba(20,30,60,0.35)' : 'rgba(70,100,150,0.34)')
          : night ? (layer ? 'rgba(210,225,255,0.8)' : 'rgba(180,200,240,0.5)') : (layer ? 'rgba(255,255,255,0.92)' : 'rgba(235,244,255,0.65)');
        ctx.fill();
      }
    }
  }
  _sand(ctx, T, amt, pk, night) {
    const img = blob(night ? 'rgba(150,116,80,0.85)' : 'rgba(244,218,170,0.85)');
    for (let i = 0; i < 8; i++) {
      const sp = 0.6 + 0.8 * hash(i * 3.3), x = (fract(hash(i * 1.7) + T * 0.09 * sp) * 1.6 - 0.3) * W, y = (0.1 + 0.85 * hash(i * 5.9)) * H, R = 260 + 220 * hash(i * 8.1);
      ctx.globalAlpha = 0.5 * amt;
      ctx.drawImage(img, x - R * 1.8, y - R * 0.45, R * 3.6, R * 0.9);
    }
    ctx.globalAlpha = 1;
    const n = Math.round(110 * amt * pk);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const V = 900 + 700 * hash(i * 6.1), L = 30 + 50 * hash(i * 2.2);
      const x = fract(hash(i * 3.9 + 7) + T * V / (W + 200)) * (W + 200) - 100, y = hash(i * 8.7 + 9) * H + Math.sin(T * 3 + i) * 6;
      ctx.moveTo(x, y); ctx.lineTo(x - L, y + L * 0.06);
    }
    ctx.lineWidth = 2.2; ctx.strokeStyle = night ? 'rgba(200,170,130,0.45)' : 'rgba(255,242,210,0.62)';
    ctx.stroke();
  }
  _fog(ctx, T, amt, night) {
    const img = blob(night ? 'rgba(120,138,170,0.8)' : 'rgba(225,230,235,0.8)');
    for (let i = 0; i < 9; i++) {
      const sp = 0.5 + 0.8 * hash(i * 2.7), x = (fract(hash(i * 4.4) + T * 0.012 * sp) * 1.6 - 0.3) * W, y = (0.15 + 0.85 * hash(i * 6.6)) * H, R = 300 + 260 * hash(i * 1.9);
      ctx.globalAlpha = (0.2 + 0.1 * Math.sin(T * 0.3 + i)) * amt;
      ctx.drawImage(img, x - R * 1.6, y - R * 0.5, R * 3.2, R);
    }
    ctx.globalAlpha = 1;
  }
  _lightning(ctx, night) {
    const fa = Q.fxA != null ? Q.fxA : 1;
    if (this.flash > 0) {
      // double flicker: bright, dip, bright
      const f = this.flash, k = f > 0.75 ? 1 : f > 0.6 ? 0.35 : f;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, k * (night ? 0.42 : 0.3) * fa);
      ctx.fillStyle = this.goldBolt ? '#ffe9a0' : '#c8d4ff'; ctx.fillRect(0, 0, W, H);
    }
    const b = this.bolt;
    if (b) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const a = Math.min(1, b.t / 0.12) * fa;
      const cols = this.goldBolt ? [[18, 'rgba(255,200,60,0.4)'], [5, 'rgba(255,250,215,0.97)']] : [[14, 'rgba(140,160,255,0.35)'], [4, 'rgba(235,240,255,0.95)']];
      for (const [lw, col] of cols) {
        ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.strokeStyle = col;
        ctx.beginPath();
        for (const pts of [b.main, b.branch]) {
          if (pts.length < 4) continue;
          ctx.moveTo(pts[0], pts[1]);
          for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
        }
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
}

/** V10 Zhuge Liang's ult (Call the East Wind): force a violent storm for `dur` s (refreshes, never stacks). Rooms
 *  without weather (training / Bot Battle) get a temporary Weather that removes itself after the fade out. */
export function ultStorm(world, dur) {
  let wx = world.wx;
  if (!wx) { wx = world.wx = new Weather(world, { state: 'clear' }); wx._temp = true; wx.boltT = 0.5; }
  const prev = cutOther(wx, 'ult');   // V10: a running Ember Storm (Pang Tong) ends at once - one team storm at a time
  if (!wx.ult) wx.ult = prev ? { prev: prev.prev, prevLocked: prev.prevLocked, prevWind: prev.prevWind } : { prev: wx.state, prevLocked: wx.locked, prevWind: wx.wind };
  wx.ult.until = (world.time || 0) + dur;
  wx.state = 'storm'; wx.locked = true; wx.goldBolt = false;
  wx.wind = (wx.ult.prevWind >= 0 ? 1 : -1) * 0.75;   // the east wind blows hard
  wx.boltT = Math.min(wx.boltT, 0.45);
  return wx;
}

/** End the other team storm's weather at once (one team weather at a time: the newest wins). kind = the storm that
 *  stays ('ult' = east wind, 'ember' = Ember Storm, 'yellow' = Zhang Jiao's Yellow Sky). Returns the cut storm's record (its weather to restore later). */
function cutOther(wx, kind) {
  let other = null;
  if (kind !== 'ember' && wx.ember) { other = wx.ember; wx.ember = null; }
  if (kind !== 'ult' && wx.ult) { other = wx.ult; wx.ult = null; wx.bolt = null; wx.flash = 0; wx.thunder.length = 0; }
  if (kind !== 'yellow' && wx.yellow) { other = wx.yellow; wx.yellow = null; wx.bolt = null; wx.flash = 0; }
  if (kind !== 'winter' && wx.winter) { other = wx.winter; wx.winter = null; }
  if (kind !== 'rain' && wx.rainUlt) { other = wx.rainUlt; wx.rainUlt = null; }
  if (kind !== 'yellow') wx.goldBolt = false;
  if (!other) return null;
  wx.cutT = 0.6;
  return other;
}

/** V10 Pang Tong's ult (Ember Storm): embers and ash over the room for dur s (refreshes, never stacks). Replaces a
 *  running east wind (Zhuge Liang) at once - only one team storm at a time. Training / Bot Battle rooms get a
 *  temporary Weather like ultStorm. */
export function emberStorm(world, dur) {
  let wx = world.wx;
  if (!wx) { wx = world.wx = new Weather(world, { state: 'clear' }); wx._temp = true; }
  const prev = cutOther(wx, 'ember');
  if (!wx.ember) wx.ember = prev ? { prev: prev.prev, prevLocked: prev.prevLocked, prevWind: prev.prevWind } : { prev: wx.state, prevLocked: wx.locked, prevWind: wx.wind };
  wx.ember.until = (world.time || 0) + dur;
  wx.state = 'clear'; wx.locked = true;   // the embers replace rain / snow / sand while they last
  return wx;
}

/** C040 Zhang Jiao's ult (Tempest of the Yellow Sky): a golden thunder sky over the room for dur s (refreshes, never
 *  stacks). Replaces a running east wind (Zhuge Liang) or Ember Storm (Pang Tong) at once - one team storm at a time. */
export function yellowSky(world, dur) {
  let wx = world.wx;
  if (!wx) { wx = world.wx = new Weather(world, { state: 'clear' }); wx._temp = true; }
  const prev = cutOther(wx, 'yellow');
  if (!wx.yellow) wx.yellow = prev ? { prev: prev.prev, prevLocked: prev.prevLocked, prevWind: prev.prevWind } : { prev: wx.state, prevLocked: wx.locked, prevWind: wx.wind };
  wx.yellow.until = (world.time || 0) + dur;
  wx.state = 'clear'; wx.locked = true; wx.goldT = 0.3;
  return wx;
}

/** C019 Guo Jia's ult (Eternal Winter): heavy snow over the room for dur s (refreshes, never stacks); one team storm at a time. */
export function eternalWinter(world, dur) {
  let wx = world.wx;
  if (!wx) { wx = world.wx = new Weather(world, { state: 'clear' }); wx._temp = true; }
  const prev = cutOther(wx, 'winter');
  if (!wx.winter) wx.winter = prev ? { prev: prev.prev, prevLocked: prev.prevLocked, prevWind: prev.prevWind } : { prev: wx.state, prevLocked: wx.locked, prevWind: wx.wind };
  wx.winter.until = (world.time || 0) + dur;
  wx.state = 'snow'; wx.locked = true; wx.wind = 0.45;
  return wx;
}

/** World weather (null for camp / training / shop rooms). ?weather=<state> locks it (debug / screenshots). */
export function createWeather(world) {
  const node = world.node || {};
  if (NO_WEATHER_NODES[node.type] || world.biomeId === 'camp') return null;
  const p = world.game && world.game.params && world.game.params.weather;
  const forced = p && WX_STATES.includes(String(p)) ? String(p) : null;
  return new Weather(world, { state: forced });
}

// ------------------------------------------------------------------ WebGL post-process data (core/gl_post.js)
/** Biome colour grades: tint (multiply), lift (shadow colour), saturation, contrast, bloom, bloom threshold. */
const GRADE = {
  forest: { tint: [1.02, 1.03, 0.98], lift: [0.02, 0.03, 0.05], sat: 1.1, contrast: 1.05, bloom: 0.35, thresh: 0.7 },
  castle: { tint: [0.98, 0.99, 1.04], lift: [0.03, 0.02, 0.06], sat: 0.98, contrast: 1.08, bloom: 0.4, thresh: 0.68 },
  rift: { tint: [1.02, 0.96, 1.06], lift: [0.05, 0.0, 0.08], sat: 1.12, contrast: 1.08, bloom: 0.5, thresh: 0.64 },
  snow: { tint: [0.97, 1.0, 1.06], lift: [0.03, 0.05, 0.09], sat: 0.95, contrast: 1.04, bloom: 0.35, thresh: 0.82 },
  desert: { tint: [1.04, 1.0, 0.94], lift: [0.04, 0.025, 0.0], sat: 1.04, contrast: 1.04, bloom: 0.3, thresh: 0.78 },
  volcano: { tint: [1.07, 0.97, 0.9], lift: [0.06, 0.01, 0.0], sat: 1.12, contrast: 1.1, bloom: 0.6, thresh: 0.62 },
  mire: { tint: [0.97, 1.03, 0.96], lift: [0.02, 0.05, 0.03], sat: 0.94, contrast: 1.05, bloom: 0.35, thresh: 0.68 },
  sky: { tint: [1.0, 1.01, 1.05], lift: [0.03, 0.04, 0.08], sat: 1.06, contrast: 1.03, bloom: 0.45, thresh: 0.72 },
  crystal: { tint: [1.0, 0.97, 1.07], lift: [0.04, 0.02, 0.09], sat: 1.15, contrast: 1.06, bloom: 0.6, thresh: 0.62 },
};
const WX_GRADE = {   // per weather state at level 1: tint multiply, lift add, sat / contrast add
  rain: { tint: [0.94, 0.97, 1.03], lift: [0, 0, 0.01], sat: -0.12, contrast: 0.04 },
  storm: { tint: [0.88, 0.92, 1.0], lift: [0, 0, 0.015], sat: -0.2, contrast: 0.06 },
  snow: { tint: [0.97, 1.0, 1.05], lift: [0.02, 0.03, 0.05], sat: -0.06, contrast: 0 },
  sandstorm: { tint: [1.05, 0.98, 0.88], lift: [0.04, 0.025, 0], sat: -0.05, contrast: -0.04 },
  fog: { tint: [1, 1, 1], lift: [0.04, 0.045, 0.05], sat: -0.15, contrast: -0.1 },
};
const _g = { amt: 1, tint: [1, 1, 1], lift: [0, 0, 0], sat: 1, contrast: 1, bloom: 0.4, thresh: 0.62, vig: 0.12, flash: 0, time: 0 };
/** Post-process grade of a world (reused object). Q.post scales the whole pass. */
export function gradeFor(world) {
  const B = GRADE[world.biomeId] || GRADE.forest, g = _g;
  g.amt = Q.post; g.sat = B.sat; g.contrast = B.contrast; g.bloom = B.bloom; g.thresh = B.thresh; g.vig = 0.12; g.flash = 0; g.time = world.time;
  for (let i = 0; i < 3; i++) { g.tint[i] = B.tint[i]; g.lift[i] = B.lift[i]; }
  const wx = Q.weather ? world.wx : null;
  if (wx) {
    for (const s in WX_GRADE) {
      const a = wx.lv[s];
      if (!(a > 0.001)) continue;
      const M = WX_GRADE[s];
      for (let i = 0; i < 3; i++) { g.tint[i] *= 1 + (M.tint[i] - 1) * a; g.lift[i] += M.lift[i] * a; }
      g.sat += M.sat * a; g.contrast += M.contrast * a;
    }
    g.flash = wx.flash > 0.75 ? 0.12 * Q.fxA : 0;
  }
  if (wx ? wx.night() : (world.daynight && world.daynight.isNight && world.daynight.isNight())) { g.bloom += 0.15; g.sat -= 0.04; }
  // V10 Ember Storm: warm orange-red grade (shown even with Options > Weather off, like the east wind's storm)
  const ea = world.wx ? world.wx.emberLv : 0;
  if (ea > 0.001) {
    const T = [1.1, 0.94, 0.82], Lf = [0.05, 0.012, 0];
    for (let i = 0; i < 3; i++) { g.tint[i] *= 1 + (T[i] - 1) * ea; g.lift[i] += Lf[i] * ea; }
    g.sat += 0.06 * ea; g.contrast += 0.05 * ea; g.bloom += 0.25 * ea; g.thresh -= 0.06 * ea; g.vig += 0.1 * ea;
  }
  // C040 Yellow Sky: golden-amber grade, more bloom (shown even with Options > Weather off)
  const ya = world.wx ? world.wx.yellowLv : 0;
  if (ya > 0.001) {
    const T = [1.08, 1.02, 0.8], Lf = [0.045, 0.03, 0];
    for (let i = 0; i < 3; i++) { g.tint[i] *= 1 + (T[i] - 1) * ya; g.lift[i] += Lf[i] * ya; }
    g.sat += 0.05 * ya; g.contrast += 0.06 * ya; g.bloom += 0.3 * ya; g.thresh -= 0.07 * ya; g.vig += 0.12 * ya;
  }
  return g;
}
/** Background "map shader" shimmer: heat haze (desert / volcano), water ripples + glints (blue-ish pixels). */
const MAPFX = {
  desert: { heat: 1.4, water: 0.6, glint: 0.3 }, volcano: { heat: 2.0, water: 0, glint: 0 }, rift: { heat: 0.5, water: 0.8, glint: 0.4 },
  mire: { heat: 0, water: 2.4, glint: 0.6 }, forest: { heat: 0, water: 1.6, glint: 0.5 }, sky: { heat: 0, water: 1.2, glint: 0.5 },
  castle: { heat: 0, water: 1.2, glint: 0.4 }, crystal: { heat: 0, water: 1.0, glint: 1 }, snow: { heat: 0, water: 0.6, glint: 0.5 },
};
const _fx = { t: 0, heat: 0, water: 0, glint: 0 };
const NOFX = { heat: 0, water: 0, glint: 0 };
export function mapFxFor(world) {
  const ea = world.wx ? world.wx.emberLv : 0;   // V10 Ember Storm: heat haze everywhere
  const M = MAPFX[world.biomeId] || (ea > 0.01 ? NOFX : null);
  if (!M || !(Q.post > 0)) return null;
  const wx = Q.weather ? world.wx : null, rain = wx ? wx.rainAmt() : 0, sand = wx ? wx.lv.sandstorm : 0;
  _fx.t = world.time;
  _fx.heat = (M.heat * (1 - 0.5 * sand) + 1.8 * ea) * Q.post;
  _fx.water = (M.water + 1.2 * rain) * Q.post;
  _fx.glint = Math.min(1, M.glint + 0.4 * rain) * Q.post;
  return _fx.heat + _fx.water > 0.05 ? _fx : null;
}

/** C039 Chen Gong's ult (Heaven's Rain): heavy rain over the room for dur s (refreshes, never stacks); one team storm at a time. */
export function heavenRain(world, dur) {
  let wx = world.wx;
  if (!wx) { wx = world.wx = new Weather(world, { state: 'clear' }); wx._temp = true; }
  const prev = cutOther(wx, 'rain');
  if (!wx.rainUlt) wx.rainUlt = prev ? { prev: prev.prev, prevLocked: prev.prevLocked, prevWind: prev.prevWind } : { prev: wx.state, prevLocked: wx.locked, prevWind: wx.wind };
  wx.rainUlt.until = (world.time || 0) + dur;
  wx.state = 'rain'; wx.locked = true; wx.wind = 0.25;
  return wx;
}
