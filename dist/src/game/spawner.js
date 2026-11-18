// Wave spawner (Room agent) — GDD §4.7: monsters emerge from dark portals (0.6 s telegraph) at the arena edges,
// never within 300 px of a hero. Wave size scales with act, map column, difficulty and player count
// (1p x0.6, 2p x0.8, 3p x1.0, 4p x1.2). Pools per biome come from data/biomes.js (+ column unlocks).
// V2 day / night: at Night / Blood Moon / Eclipse shadow wisps join the spawns (any biome); by day they are rare.
import { rng } from '../core/math.js';
import { BIOMES } from '../data/biomes.js';
import { ENEMIES, ALL_ENEMIES } from '../data/enemies.js';
import { ROOM, MAX_PARTY, PARTY_SCALE, partyCountMul } from '../data/config.js';
import { clampPoint, isFree } from './arena.js';

const DIFF_COUNT = { normal: 1, hard: 1.1, extreme: 1.2 };
const WISP = 'shadow_wisp';
const WISP_SHARE = 0.13;            // share of the pool shadow wisps get at night (x phase 'wisps')
const ACT_BUDGET = [6, 7, 8];       // monsters in the first wave at 3 heroes, per act
export const MAX_ALIVE = 56;        // hard cap on monsters alive + emerging (keeps 60 fps)

export class Spawner {
  /**
   * opts {budget (first-wave monsters at 3 heroes), pool {id: weight}, elites [ids], interval (continuous mode, s),
   *       max (continuous mode alive cap at 3 heroes), groupSize}
   */
  constructor(world, opts = {}) {
    this.world = world;
    const biome = BIOMES[world.biomeId] || BIOMES.forest;
    this.biome = biome;
    const run = world.run;
    const col = (world.node && world.node.col) || 0;
    this.col = col;
    // pool with column unlocks (early rooms are gentler)
    const pool = {};
    const src = opts.pool || biome.pool || {};
    for (const id in src) {
      if (!ENEMIES[id]) continue;
      const need = (biome.unlock && biome.unlock[id]) || 0;
      if (col >= need || opts.pool) pool[id] = src[id];
    }
    this.pool = Object.keys(pool).length ? pool : (biome.pool || { goblin_grunt: 1 });
    this.cost = biome.cost || {};
    this.elites = (opts.elites || biome.elites || []).filter((id) => ENEMIES[id]);
    const act = run ? Math.max(0, Math.min(2, run.act || 0)) : Math.max(0, biome.act || 0);
    this.act = act;
    // V4.3: heroes in the room (CPU allies count, summons / spirits do not), 1..MAX_PARTY
    const n = Math.max(1, Math.min(MAX_PARTY, world.players.length || 1));
    this.partyN = n;
    this.countMul = partyCountMul(n) * (DIFF_COUNT[run && run.difficulty] || 1);
    this.budget = opts.budget != null ? opts.budget : ACT_BUDGET[act] + Math.min(4, col) * 0.6;
    this.interval = opts.interval || 0;
    // alive cap shrinks for small parties (one hero can't hold off a 4-player crowd)
    // (big parties: the continuous cap below is max x countMul, so it already grows with every hero past 4)
    this.max = Math.max(4, Math.round((opts.max || 26) * Math.min(1, this.countMul + 0.15)));
    // V4.3: the hard alive cap grows a little past 4 heroes (56 -> 64 with 8)
    this.hardCap = MAX_ALIVE + Math.max(0, n - 4) * PARTY_SCALE.alivePer;
    this.groupSize = opts.groupSize || 3;
    this.t = this.interval ? 1.5 : 0;
    this.waves = 0;
    this.spawned = [];          // every enemy this spawner made (for wave bookkeeping)
    this.ramp = 1;              // continuous mode intensity multiplier (objectives raise it over time)
    this._poolKey = null; this._pool = null;
  }

  /** The monster pool for the current day / night phase (shadow wisps join at night, fade out by day). */
  poolNow() {
    const dn = this.world.daynight;
    const key = dn ? dn.phase : '-';
    if (key === this._poolKey && this._pool) return this._pool;
    this._poolKey = key;
    const base = this.pool;
    if (!dn || !ENEMIES[WISP]) { this._pool = base; return base; }
    const out = Object.assign({}, base);
    const wisps = dn.stat('wisps') || 0;
    let total = 0;
    for (const id in base) if (id !== WISP) total += base[id];
    if (wisps > 0) out[WISP] = Math.max(base[WISP] || 0, total * WISP_SHARE * wisps);
    else if (dn.isDay() && out[WISP]) out[WISP] *= 0.35;
    this._pool = out;
    return out;
  }

  /** Monsters in wave k (0-based) for the current party. */
  waveSize(k = this.waves) { return Math.max(2, Math.round((this.budget + k * 1.6) * this.countMul)); }

  /** Monsters still alive from what this spawner made (+ still emerging). */
  aliveSpawned() {
    let n = 0, j = 0;
    const S = this.spawned;
    for (let i = 0; i < S.length; i++) {
      const e = S[i];
      if (e.dead || e._killed) continue;
      S[j++] = e; n++;
    }
    S.length = j;
    return n;
  }
  aliveCount() { return this.world.enemyCount(); }
  room() { return Math.max(0, (this.hardCap || MAX_ALIVE) - this.world.enemyCount()); }

  /** Pick a portal site: an edge spawn point >= minDist from every standing hero (farthest-ish fallback). */
  site(minDist = ROOM.spawnMinDist, avoid = null) {
    const w = this.world, pts = w.arena.spawnPoints;
    const heroes = w.players.filter((p) => !p.downed && !p.dead);
    if (!pts.length) return w.spawnPoint(minDist);
    const score = (s) => {
      let d = Infinity;
      for (const p of heroes) d = Math.min(d, Math.hypot(p.x - s.x, p.y - s.y));
      if (avoid) for (const a of avoid) d = Math.min(d, Math.hypot(a.x - s.x, a.y - s.y) * 1.6);
      return d;
    };
    const ok = [];
    for (const s of pts) if (score(s) >= minDist && (!avoid || avoid.every((a) => Math.hypot(a.x - s.x, a.y - s.y) > 260))) ok.push(s);
    if (ok.length) return rng.pick(ok);
    let best = pts[0], bd = -1;
    for (const s of pts) { const d = score(s); if (d > bd) { bd = d; best = s; } }
    return best;
  }

  /** Spawn n monsters of `id` (or weighted from the pool) around one portal site. Returns the enemies. */
  spawnGroup(n, opts = {}) {
    const w = this.world, out = [];
    const s = opts.site || this.site(ROOM.spawnMinDist, opts.avoid);
    const pool = this.poolNow();
    const primary = opts.id || rng.weighted(pool);
    const delay0 = opts.delay != null ? opts.delay : ROOM.portalTime;
    let made = 0;
    for (let i = 0; i < n && this.room() > 0; i++) {
      const id = opts.id || (i === 0 || rng.chance(0.6) ? primary : rng.weighted(pool));
      const def = ENEMIES[id] || ALL_ENEMIES[id];   // ALL_ENEMIES: run-time monsters in an overridden pool (Explore battles)
      if (!def) continue;
      const ang = (i / Math.max(1, n)) * Math.PI * 2 + rng.range(-0.4, 0.4);
      const rad = n > 1 ? rng.range(40, 70 + n * 12) : 0;
      let x = s.x + Math.cos(ang) * rad, y = s.y + Math.sin(ang) * rad * 0.7;
      if (!isFree(w.arena, x, y, def.r || 22)) ({ x, y } = clampPoint(w.arena, x, y, (def.r || 22) + 4));
      const delay = delay0 + made * 0.11;
      if (def.swarm) {
        const k = rng.int(def.swarm[0], def.swarm[1]);
        for (let j = 0; j < k && this.room() > 0; j++) {
          const e = w.spawnEnemy(id, x + rng.range(-60, 60), y + rng.range(-40, 40), { wave: this.waves, delay: delay + j * 0.05 });
          if (e) { out.push(e); this.spawned.push(e); }
        }
        i += Math.max(1, Math.round((this.cost[id] || 1.6) - 1)); // a swarm counts as ~2 monsters
      } else {
        const e = w.spawnEnemy(id, x, y, { wave: this.waves, delay, elite: !!opts.elite });
        if (e) { out.push(e); this.spawned.push(e); }
      }
      made++;
    }
    return out;
  }

  /** Spawn a wave of n monsters (default waveSize) split over 1-3 portal sites. Returns the enemies. */
  spawnWave(n = this.waveSize(), opts = {}) {
    const groups = Math.max(1, Math.min(3, Math.round(n / 4)));
    const out = [], sites = [];
    let left = n;
    for (let g = 0; g < groups; g++) {
      const k = g === groups - 1 ? left : Math.max(1, Math.round(n / groups));
      left -= k;
      const site = this.site(ROOM.spawnMinDist, sites);
      sites.push(site);
      out.push(...this.spawnGroup(k, { site, id: opts.id, delay: ROOM.portalTime + g * 0.35 }));
    }
    this.waves++;
    return out;
  }

  /** Spawn an elite (big portal, far from the heroes). */
  spawnElite(id = rng.pick(this.elites)) {
    if (!id || !ENEMIES[id]) return null;
    const w = this.world;
    const s = this.site(ROOM.spawnMinDist + 150);
    const e = w.spawnEnemy(id, s.x, s.y, { elite: true, delay: 1.0, wave: this.waves });
    if (e) {
      this.spawned.push(e);
      w.fx.ring(s.x, s.y, 30, 220, '#ff3b5c', 0.8, 10);
      if (w.game) w.game.audio.sfx('boss_roar', { vol: 0.45, pitch: 1.3 });
    }
    return e;
  }

  /** Continuous mode (survive / altar capture / escorts): small groups every `interval` while under the cap. */
  update(dt) {
    if (!this.interval || this.world.over) return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = this.interval / Math.max(0.5, this.ramp);
    const cap = this.max * this.countMul;
    if (this.aliveCount() >= cap) { this.t = 0.8; return; }
    const k = Math.max(2, Math.round((this.groupSize + this.act * 0.7) * this.countMul * Math.min(1.8, this.ramp)));
    this.spawnGroup(Math.min(k, Math.ceil(cap - this.aliveCount())));
  }
}
