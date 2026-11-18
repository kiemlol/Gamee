// Arena builder (Room agent). buildArena(biomeId, nodeType, rng) -> arena (see docs/ARCH.md World.arena):
// {bgId, biome, nodeType, view, bounds, obstacles, spawnPoints, altars, props, decor, lights, lightSources,
//  playerSpawn, bossSpawn, chest, ambient, ambientColor, music, scale, minZoom}
// V2 capture flags (arena.altars, GDD_V2 §2) — all start NEUTRAL: battle / elite 1-2 (the first near the party's
// start, LAYOUTS 'altar'), survive 2, Flag Capture 3 far apart ('altars3', the party starts near the first), boss 2
// ('bossAltars': the one by the party + a random side one), treasure / rest none.
// World units: background px x ARENA_SCALE (the painted arena is ~1.3 screens wide; the camera roams over it).
import { rollFlagTypes } from './flag_zone.js';
import { W, H } from '../core/engine.js';
import { assets } from '../core/assets.js';
import { rng as RNG } from '../core/math.js';
import { BIOMES, ARENA_SCALE, TORCH_STYLE, DEFAULT_LAYOUT, layoutFor } from '../data/biomes.js';
import { ArenaProp } from './arena_props.js';

const ALTAR_R = 30;          // flag stone base collision radius
const SPAWN_INSET = 70;      // spawn points sit this far inside the walkable edge
const SPAWN_STEP = 150;

/** True if a circle (x, y, r) is inside the bounds and clear of every obstacle. */
export function isFree(arena, x, y, r = 0) {
  const b = arena.bounds;
  if (x < b.x + r || x > b.x + b.w - r || y < b.y + r * 0.5 || y > b.y + b.h - r * 0.5) return false;
  for (const o of arena.obstacles) {
    const dx = x - o.x, dy = y - o.y, rr = o.r + r;
    if (dx * dx + dy * dy < rr * rr) return false;
  }
  return true;
}

/** Move a point inside the bounds and out of obstacles (a few relaxation passes). Returns {x, y}. */
export function clampPoint(arena, x, y, r = 30) {
  const b = arena.bounds;
  for (let k = 0; k < 4; k++) {
    for (const o of arena.obstacles) {
      const dx = x - o.x, dy = y - o.y, rr = o.r + r, d2 = dx * dx + dy * dy;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 1;
        x = o.x + (dx / d) * rr; y = o.y + (dy / d) * rr;
      }
    }
    x = Math.max(b.x + r, Math.min(b.x + b.w - r, x));
    y = Math.max(b.y + r * 0.5, Math.min(b.y + b.h - r * 0.5, y));
  }
  return { x, y };
}

function pickBg(biome, boss, rng) {
  if (boss) return biome.bossBg;
  const have = biome.arenas.filter((id) => assets.has(id));
  return rng.pick(have.length ? have : biome.arenas);
}

export function buildArena(biomeId, nodeType = 'battle', rng = RNG) {
  const biome = BIOMES[biomeId] || BIOMES.forest;
  const boss = nodeType === 'boss';
  const camp = biome.id === 'camp';
  const bgId = pickBg(biome, boss, rng);
  const size = assets.has(bgId) ? assets.size(bgId) : { w: 1536, h: 1024 };
  const VW = Math.round((size.w || 1536) * ARENA_SCALE), VH = Math.round((size.h || 1024) * ARENA_SCALE);
  const L = Object.assign({}, DEFAULT_LAYOUT, layoutFor(bgId));
  const P = (o) => (Array.isArray(o) ? { x: o[0] * VW, y: o[1] * VH } : { x: o.x * VW, y: o.y * VH });
  const bounds = { x: L.bounds.x * VW, y: L.bounds.y * VH, w: L.bounds.w * VW, h: L.bounds.h * VH };
  const cx = bounds.x + bounds.w / 2;

  const arena = {
    bgId, biome: biome.id, nodeType, scale: ARENA_SCALE,
    view: { x: 0, y: 0, w: VW, h: VH }, bounds,
    obstacles: (L.obstacles || []).map((o) => ({ x: o.x * VW, y: o.y * VH, r: o.r * VW, wall: true })),
    spawnPoints: [], altars: [], props: [], decor: [], lights: [], lightSources: [],
    ambient: camp ? biome.ambient : boss ? Math.min(0.92, biome.ambient + 0.03) : biome.ambient,
    ambientColor: biome.ambientColor || '#0b0717',
    music: boss ? biome.bossMusic || 'boss' : biome.music || 'battle',
    playerSpawn: P(L.player || { x: 0.5, y: 0.64 }),
    bossSpawn: P(L.bossSpawn || { x: 0.5, y: 0.32 }),
    chest: P(L.chest || { x: 0.5, y: 0.3 }),
    portalColor: biome.portalColor || '#7a4cff',
    minZoom: Math.min(1, Math.max(0.72, W / VW, H / VH)),
    gate: L.gate || null,
    campfire: L.campfire ? P(L.campfire) : null,   // farm eating spot (game/farm.js)
    towers: (L.towers || []).map(P),   // archer platform spots (bot_battle.js)   // camp gate (game/gate.js): {box, line} normalized
    // FORMATION prototype: per-background start lines {blue|red: {front, mid, back: x, y: [top, bottom]}} (world px)
    formation: L.formation ? Object.fromEntries(Object.entries(L.formation).map(([k, v]) => [k, {
      front: v.front * VW, mid: v.mid * VW, back: v.back * VW, y: v.y.map((q) => q * VH) }])) : null,
  };

  // painted light sources (fires, crystals, mushrooms, stained glass)
  for (const l of L.lights || []) {
    arena.lights.push({ x: l.x * VW, y: l.y * VH, r: l.r || 220, color: l.color || biome.torchLight,
      intensity: l.i != null ? l.i : 0.8, flicker: l.flicker || 0, fire: !!l.fire });
  }

  // biome torches: torch posts (forest), braziers (castle), rune obelisks (rift)
  const ts = TORCH_STYLE[biome.torch];
  for (const t of L.torches || []) {
    if (!ts) break;
    const p = P(t);
    const light = { radius: ts.light.radius, color: ts.light.color || biome.torchLight, intensity: ts.light.intensity, flicker: ts.light.flicker, oy: -ts.h * ts.light.oyK };
    if (assets.has(biome.torch)) {
      arena.props.push(new ArenaProp({ sprite: biome.torch, x: p.x, y: p.y, h: ts.h, fire: ts.fire, light, fadeable: false }));
      arena.obstacles.push({ x: p.x, y: p.y, r: ts.r });
    } else {
      arena.lights.push({ x: p.x, y: p.y + light.oy, r: light.radius, color: light.color, intensity: light.intensity, flicker: light.flicker, fire: ts.fire });
    }
  }

  // hand-placed decorative props
  for (const d of L.props || []) {
    const id = d.id.includes('/') ? d.id : 'props/' + d.id;
    if (!assets.has(id)) continue;
    const p = P(d);
    const light = d.light ? { radius: d.light.radius, color: d.light.color, intensity: d.light.intensity, flicker: d.light.flicker, oy: -d.h * (d.light.oyK != null ? d.light.oyK : 0.6) } : null;
    arena.decor.push(new ArenaProp({ sprite: id, x: p.x, y: p.y, h: d.h, flip: !!d.flip, light, sway: d.sway || 0, float: !!d.float, fire: !!d.fire }));
    if (d.r) arena.obstacles.push({ x: p.x, y: p.y, r: d.r });
  }

  // capture flags per quest type (neutral; see header)
  const flagAt = (o, extra) => { const p = P(o), q = clampPoint(arena, p.x, p.y, ALTAR_R + 24); return Object.assign({ x: q.x, y: q.y, lit: false, light: 0 }, extra); };
  if (camp) {
    const cf = L.campfire || { x: 0.5, y: 0.45, r: 330 };
    arena.lightSources.push({ x: cf.x * VW, y: cf.y * VH, r: cf.r, visual: false });
  } else if (nodeType === 'altar') {
    const pts = (L.altars3 && L.altars3.length ? L.altars3 : DEFAULT_LAYOUT.altars3).slice(0, 3);
    pts.forEach((a, i) => arena.altars.push(flagAt(a, { main: i === 0, quest: true })));
    // start the party near the first altar to capture
    const a0 = arena.altars[0], c = { x: cx, y: bounds.y + bounds.h * 0.55 };
    arena.playerSpawn = { x: (a0.x + c.x) / 2, y: (a0.y + c.y) / 2 + 60 };
  } else if (boss) {
    const pts = L.bossAltars && L.bossAltars.length ? L.bossAltars : DEFAULT_LAYOUT.bossAltars;
    // the flag by the party's start + one of the side flags (the fight moves between two light zones)
    arena.altars.push(flagAt(pts[0], { main: true }));
    if (pts.length > 1) arena.altars.push(flagAt(rng.pick(pts.slice(1))));
    if (L.bossPlayer) arena.playerSpawn = P(L.bossPlayer);
  } else if (nodeType !== 'treasure' && (L.altar || DEFAULT_LAYOUT.altar)) {
    // battle / elite: 1-2 flags, survive: 2 — the first sits near the party's start
    const f0 = flagAt(L.altar || DEFAULT_LAYOUT.altar, { main: true });
    arena.altars.push(f0);
    const want = nodeType === 'survive' ? 2 : rng.chance(0.5) ? 2 : 1;
    if (want > 1) {
      const cand = (L.altars3 && L.altars3.length ? L.altars3 : DEFAULT_LAYOUT.altars3 || []).map((o) => flagAt(o))
        .filter((q) => Math.hypot(q.x - f0.x, q.y - f0.y) > 640 && Math.hypot(q.x - arena.playerSpawn.x, q.y - arena.playerSpawn.y) > 420);
      if (cand.length) arena.altars.push(rng.pick(cand));
    }
  }
  // V2.1 flag types: fixed per flag, all different within a room (flag_zone.js)
  const types = rollFlagTypes(arena.altars.length, rng.shuffle ? rng : RNG);
  arena.altars.forEach((a, i) => { a.type = types[i]; });
  for (const a of arena.altars) arena.obstacles.push({ x: a.x, y: a.y, r: ALTAR_R, altar: true });
  if (nodeType === 'treasure') arena.obstacles.push({ x: arena.chest.x, y: arena.chest.y, r: 36 });

  // spawn points along the walkable edges (portals open here), clear of walls/props/altars
  const b = bounds, inset = SPAWN_INSET;
  const per = [];
  const edge = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / SPAWN_STEP));
    for (let i = 0; i <= n; i++) per.push({ x: x0 + (x1 - x0) * (i / n), y: y0 + (y1 - y0) * (i / n) });
  };
  const xa = b.x + inset, xb = b.x + b.w - inset, ya = b.y + inset * 0.7, yb = b.y + b.h - inset * 0.7;
  edge(xa, ya, xb, ya); edge(xb, ya, xb, yb); edge(xb, yb, xa, yb); edge(xa, yb, xa, ya);
  for (const s of L.spawns || []) per.push(P(s));
  const seen = [];
  for (const s of per) {
    let pt = s;
    if (!isFree(arena, pt.x, pt.y, 46)) pt = clampPoint(arena, pt.x, pt.y, 46);
    if (!isFree(arena, pt.x, pt.y, 40)) continue;
    if (arena.altars.some((a) => Math.hypot(a.x - pt.x, a.y - pt.y) < 220)) continue;
    if (seen.some((q) => Math.hypot(q.x - pt.x, q.y - pt.y) < 90)) continue;
    seen.push(pt);
  }
  arena.spawnPoints = seen.length >= 6 ? seen : per.map((s) => clampPoint(arena, s.x, s.y, 40));

  // random clutter near the edges for variety (seeded), never in the central fighting area
  const clutter = (biome.clutter || []).filter((id) => assets.has(id));
  if (clutter.length && !boss && !camp) {
    const n = rng.int(3, 6), placed = [];
    for (let tries = 0; tries < 60 && placed.length < n; tries++) {
      const side = rng.int(0, 3), band = 150;
      let x, y;
      if (side === 0) { x = b.x + rng.range(0.06, 0.94) * b.w; y = b.y + rng.range(10, band); }
      else if (side === 1) { x = b.x + rng.range(0.06, 0.94) * b.w; y = b.y + b.h - rng.range(10, band * 0.6); }
      else if (side === 2) { x = b.x + rng.range(10, band); y = b.y + rng.range(0.12, 0.88) * b.h; }
      else { x = b.x + b.w - rng.range(10, band); y = b.y + rng.range(0.12, 0.88) * b.h; }
      if (!isFree(arena, x, y, 50)) continue;
      if (arena.altars.some((a) => Math.hypot(a.x - x, a.y - y) < 260)) continue;
      if (Math.hypot(arena.playerSpawn.x - x, arena.playerSpawn.y - y) < 300) continue;
      if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < 160)) continue;
      if (arena.decor.some((q) => Math.hypot(q.x - x, q.y - y) < 140)) continue;
      const id = rng.pick(clutter);
      const big = /barrel|crate|rock|stump|gravestone|crystal/.test(id);
      const glowy = /mushrooms_glow|candles|crystal/.test(id);
      const h = big ? rng.range(85, 110) : rng.range(60, 85);
      const light = glowy ? { radius: id.includes('candles') ? 170 : 160, color: id.includes('candles') ? '#ffb050' : biome.glowColor, intensity: 0.6, flicker: id.includes('candles') ? 0.2 : 0.05, oy: -h * 0.55 } : null;
      arena.decor.push(new ArenaProp({ sprite: id, x, y, h, flip: rng.chance(0.5), light, fadeable: false }));
      if (big) arena.obstacles.push({ x, y, r: 24 });
      placed.push({ x, y });
    }
  }
  return arena;
}
