// Day / Night cycle (Rules agent, V2) — GDD_V2 §3. Replaces the black Nightmare fog with a time-of-day colour grade.
// world.daynight = DayNight: {phase, def, name, icon, t, dur, next, left, frac, grade:{color, strength, lift, liftA,
//   vig, sky, skyA}, strongest, seen, isNight(), isDay(), stat(key), featherMul(), expMul(), force(phase), update(dt)}
// Each room rolls its starting phase (Day 35 / Dusk 25 / Night 30 / Blood Moon 10 %; Act 1 rolls Night instead of
// Blood Moon; rift rooms are always Eclipse), then phases advance Day 50 s -> Dusk 40 s -> Night 60 s -> Dawn 6 s ->
// Day ... (Blood Moon / Eclipse never change). Changes cross-fade the grade over 3 s, emit world event
// 'phaseChange' {from, to, world, start:false}, and announce a banner through objective.say(). Dawn heals 10 % + Courage.
// Debug: ?phase=night (URL) or `--phase night` on the node tools' command line forces the starting phase.
import { rng, clamp } from '../core/math.js';
import { parseColor } from '../core/render.js';
import { DAYNIGHT } from '../data/config.js';

const P = DAYNIGHT.phases;
export const PHASES = P;
export const PHASE_IDS = Object.keys(P);
const RANK = DAYNIGHT.rank;

/** '--phase night' from the node tools' command line (debug), else null. */
function argvPhase() {
  try {
    const argv = typeof process !== 'undefined' && process && process.argv;
    if (!argv) return null;
    const i = argv.indexOf('--phase');
    if (i >= 0 && argv[i + 1]) return argv[i + 1];
    const kv = argv.find((a) => a.startsWith('--phase='));
    return kv ? kv.slice(8) : null;
  } catch (e) { return null; }
}

/** Starting phase for a world (debug param > opts.phase > rift eclipse > weighted roll). */
export function rollPhase(world, opts = {}) {
  const dbg = (world && world.game && world.game.params && world.game.params.phase) || argvPhase();
  if (dbg && P[dbg]) return dbg;
  if (opts.phase && P[opts.phase]) return opts.phase;
  const biome = world && world.biomeId;
  if (biome === 'rift') return 'eclipse';
  if (biome === 'camp') return 'dusk';
  const act = world && world.run ? world.run.act || 0 : 0;
  const w = Object.assign({}, DAYNIGHT.start);
  if (act === 0) { w.night = (w.night || 0) + (w.bloodmoon || 0); w.bloodmoon = 0; }
  return rng.weighted(w) || 'day';
}

/**
 * Mix two grade colours (weighted by strength so a strength-0 grade does not drag the colour). Channels are quantized
 * to steps of 8 so the colour caches (parseColor / rgba / glow sprites) only ever see a small set of strings.
 */
function mixColor(a, sa, b, sb, k) {
  const ca = parseColor(a), cb = parseColor(b);
  let wa = sa * (1 - k), wb = sb * k;
  if (wa + wb <= 1e-4) { wa = 1 - k; wb = k; }
  const ws = wa + wb, q = (v) => Math.min(255, Math.round(v / 8) * 8);
  return `rgb(${q((ca[0] * wa + cb[0] * wb) / ws)},${q((ca[1] * wa + cb[1] * wb) / ws)},${q((ca[2] * wa + cb[2] * wb) / ws)})`;
}

export class DayNight {
  /** opts {phase, cycle=true, enabled=true} */
  constructor(world, opts = {}) {
    this.world = world;
    this.enabled = opts.enabled !== false;
    const start = rollPhase(world, opts);
    this.cycle = opts.cycle !== false;
    this.elapsed = 0;
    this.seen = new Set();
    this.strongest = 'day';
    this.grade = { color: '#ffffff', strength: 0, lift: '#000000', liftA: 0, vig: 0, sky: '#ffffff', skyA: 0 };
    this._from = null; this._fade = 1;
    this._banner = null; this._bannerDelay = 0;
    this._enter(start, true);
    // start a little into the phase so rooms don't all turn at the same second
    if (this.dur > 0 && this.cycle) this.t = rng.range(0, DAYNIGHT.startOffset) * this.dur;
    this._applyGrade(1);
  }

  get name() { return this.def.name; }
  get icon() { return this.def.icon; }
  /** Seconds until the next phase (Infinity for permanent phases / frozen cycle). */
  get left() { return this.dur > 0 && this.cycle ? Math.max(0, this.dur - this.t) : Infinity; }
  /** 0..1 progress through the current phase (0 for permanent phases). */
  get frac() { return this.dur > 0 ? clamp(this.t / this.dur, 0, 1) : 0; }
  /** The phase that comes next (null when permanent). */
  get nextDef() { return this.next ? P[this.next] : null; }
  isNight() { return !!this.def.night; }
  isDay() { return this.phase === 'day' || this.phase === 'dawn'; }
  /** Courage drains outside flag zones in this phase. */
  drains() { return !!this.def.drain && !(this.world && this.world.noDarkDrain); }   // MARCH battles: no Courage drain
  /** Gameplay multiplier of the current phase (heroSpeed, enemySpeed, enemyDmg, enemyHp, featherMul, expMul, wisps). */
  stat(key) { const v = this.def[key]; return v == null ? (key === 'wisps' ? 0 : 1) : v; }
  /** Best feather multiplier among the phases seen this room. */
  featherMul() { let m = 1; for (const id of this.seen) m = Math.max(m, P[id].featherMul || 1); return m; }
  /** EXP multiplier of the strongest phase seen (Blood Moon 2, Night / Eclipse 1.25). */
  expMul() { return P[this.strongest] ? P[this.strongest].expMul || 1 : 1; }
  /** Phase id written to run.roomLog: dawn counts as day. */
  logPhase(id = this.strongest) { return id === 'dawn' ? 'day' : id; }

  /** Jump to a phase now (bosses, debug). opts {announce=true, fade=DAYNIGHT.fade, cycle} */
  force(phase, opts = {}) {
    if (!P[phase]) return false;
    if (opts.cycle != null) this.cycle = opts.cycle;
    if (phase === this.phase) return true;
    this._change(phase, opts.announce !== false, opts.fade);
    return true;
  }

  update(dt) {
    if (!this.enabled) return;
    const w = this.world;
    this.elapsed += dt;
    if (this._fade < 1) { this._fade = Math.min(1, this._fade + dt / this._fadeDur); this._applyGrade(this._fade); }
    if (!w.over && this.cycle && this.dur > 0) {
      this.t += dt;
      if (this.t >= this.dur && this.next) this._change(this.next, true);
    } else if (this.dur <= 0) this.t += dt;
    // banners wait for the objective's own announcements (WAVE 2...) to clear
    if (this._banner) {
      this._bannerDelay -= dt;
      const obj = w.objective;
      if (this._bannerDelay <= 0 && obj && !obj.announce && !w.over && !(w.cinematicT > 0)) {
        if (obj.say) obj.say(this._banner); else obj.announce = { text: this._banner, t: 0 };
        if (obj.announce) { obj.announce.color = this.def.bannerColor; obj.announce.phase = this._bannerPhase || this.phase; }
        this._banner = null;
      } else if (this._bannerDelay < -8) this._banner = null;   // stale
    }
  }

  // ------------------------------------------------------------------ internals
  _enter(id, start) {
    this.phase = id; this.def = P[id];
    this.t = 0; this.dur = this.def.dur || 0; this.next = this.def.next;
    this.seen.add(id);
    if ((RANK[id] || 0) > (RANK[this.strongest] || 0)) this.strongest = id;
    if (start) {
      // a room that opens at night / blood moon / eclipse says so once the quest intro is over
      if (this.def.night && this.def.banner) { this._banner = id === 'night' ? 'NIGHT TIME' : this.def.banner; this._bannerDelay = 3.2; this._bannerPhase = id; }
    }
  }
  _change(to, announce, fade) {
    const w = this.world, from = this.phase;
    this._from = Object.assign({}, this.grade);
    this._fadeDur = Math.max(0.05, fade != null ? fade : DAYNIGHT.fade);
    this._fade = 0;
    this._enter(to, false);
    if (announce && this.def.banner) { this._banner = this.def.banner; this._bannerDelay = 0; this._bannerPhase = to; }
    if (w) {
      const g = w.game;
      if (announce && g && g.audio && this.def.sfx) g.audio.sfx(this.def.sfx[0], { vol: 0.55, pitch: this.def.sfx[1] });
      if (to === 'dawn') this._dawn(w);
      if (to === 'bloodmoon' && w.fx && w.fx.flashScreen) w.fx.flashScreen('#a01c2c', 0.7, 0.3);
      if (to === 'night' && w.fx && w.fx.flashScreen) w.fx.flashScreen('#1a2a66', 0.6, 0.2);
      if (w.events) w.events.emit('phaseChange', { from, to, world: w, start: false });
    }
  }
  /** Dawn breaks: every standing hero heals 10 % and Courage refills. */
  _dawn(w) {
    for (const p of w.players) {
      if (p.dead || p.downed) continue;
      const amt = Math.round(p.maxHp * DAYNIGHT.dawnHeal);
      if (amt > 0 && p.hp < p.maxHp) { if (w.heal) w.heal(p, amt, null); else p.hp = Math.min(p.maxHp, p.hp + amt); }
      if (p.sanity != null) p.sanity = 100;
      p.dread = false; p.fear = false;
      if (w.particles) { w.particles.burst('holy', p.x, p.y - 60, 10, { r: 26 }); w.particles.burst('heal', p.x, p.y - 40, 6, { r: 20 }); }
    }
    if (w.game && w.game.audio && w.game.audio.duck) w.game.audio.duck(0.6, 0.8);
  }
  _applyGrade(k) {
    const to = this.def, from = this._from, g = this.grade;
    if (!from || k >= 1) {
      g.color = to.color; g.strength = to.strength; g.lift = to.lift; g.liftA = to.liftA;
      g.vig = to.vig; g.sky = to.sky; g.skyA = to.skyA;
      return;
    }
    const e = k * k * (3 - 2 * k);
    g.color = mixColor(from.color, from.strength, to.color, to.strength, e);
    g.strength = from.strength + (to.strength - from.strength) * e;
    g.lift = mixColor(from.lift, from.liftA, to.lift, to.liftA, e);
    g.liftA = from.liftA + (to.liftA - from.liftA) * e;
    g.vig = from.vig + (to.vig - from.vig) * e;
    g.sky = mixColor(from.sky, from.skyA, to.sky, to.skyA, e);
    g.skyA = from.skyA + (to.skyA - from.skyA) * e;
  }
}

/**
 * Music for a room given its base track and the world's phase: the Blood Moon turns ordinary battle music into the
 * boss track (red sky = big danger); everything else keeps the arena's music.
 */
export function phaseMusic(base, world) {
  const dn = world && world.daynight;
  if (dn && dn.phase === 'bloodmoon' && (base === 'battle' || !base)) return 'boss';
  if (base === 'sakura' && dn && (dn.phase === 'night' || dn.phase === 'bloodmoon')) return 'lantern';   // farm: Sakura Afternoon by day, Lantern Night at night
  return base || 'battle';
}

/** world.daynight factory. opts {phase, cycle, enabled} (World passes its constructor opts through). */
export function createDayNight(world, opts = {}) { return new DayNight(world, opts); }
