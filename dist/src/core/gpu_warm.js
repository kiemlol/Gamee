// GPU WARM-UP (user 2026-11-07 "เอาทำเลย งานที่ทำให้เกมไม่กระตุก"): every hero pose / walk frame / foe frame is its own small
// image, and the FIRST time one is drawn WebGL has to upload it (texImage2D + mipmaps) - mid-fight, on a phone, that was a
// stutter each time a hero started a new move. When a fight (or the camp) opens, the sprites of everyone in it are queued and
// uploaded a few at a time per frame (a time budget, more while the scene is still on its black hold), so they are on the
// GPU before they are needed. Canvas2D (no ctx.gl): nothing to do.
import { assets } from './assets.js';
import { particleWarmList } from './particles.js';
let partsQueued = false;

const Q = [], queued = new WeakSet();
let budget = 2.5;   // ms per frame for uploads

/** The sprite ids worth warming for this scene: heroes (still frames + anim/), allies, foes, pets, the fx / skill sheets. */
function idsFor(world) {
  const pre = new Set(['fx/', 'skills/']);
  const add = (sprite) => {
    if (!sprite || typeof sprite !== 'string') return;
    pre.add(sprite + '_');
    const base = sprite.replace(/^(heroes|enemies|bosses|pets)\//, '');
    pre.add('anim/' + base + '/'); pre.add('anim/' + base + '_');
  };
  for (const list of [world.players, world.allies, world.enemies, world.pending]) for (const u of list || []) {
    if (!u) continue;
    add(u.hero && u.hero.sprite); add(u.sprite); add(u.def && u.def.sprite);
    if (u.pet && u.pet.sprite) add(u.pet.sprite);
  }
  return [...pre];
}
/** Queue the images of a world (a fight / the camp). */
export function warmWorld(game) {
  const ctx = game && game.ctx, w = game && game.scene && (game.scene.world || null);
  if (!ctx || !ctx.gl || !ctx.warm) return 0;
  const pre = w ? idsFor(w) : [];
  if (!pre.length) return 0;
  let n = 0;
  if (!partsQueued) { partsQueued = true; for (const f of particleWarmList()) { Q.push(f); n++; } }   // preset spark / hit / magic sprites
  for (const [id, img] of assets.images) {
    if (!img || queued.has(img)) continue;
    for (const p of pre) if (id.startsWith(p)) { Q.push(img); queued.add(img); n++; break; }
  }
  return n;
}
/** Call once per rendered frame (engine): upload queued images until the budget is used. -> how many are left */
// IMAGES go through an ImageBitmap first (gl2d prepAsync: decoded off the main thread, a few at a time), then are uploaded from READY -
// an <img> uploaded directly is decoded again on the main thread (~70 ms a hero frame on a slow tablet = the warm-up itself was the lag)
const READY = [];
let inFlight = 0;
const MAX_FLIGHT = 4;
export function warmPump(game, ms = budget) {
  const ctx = game && game.ctx;
  if ((!Q.length && !READY.length) || !ctx || !ctx.warm) return Q.length + READY.length + inFlight;
  const t0 = performance.now();
  while (READY.length && performance.now() - t0 < ms) { try { ctx.warm(READY.shift()); } catch (e) { /* skip */ } }
  while (Q.length && performance.now() - t0 < ms) {
    try {
      let it = Q[0];
      if (typeof it === 'function') { Q.shift(); ctx.warm(it()); continue; }   // particle sprites: canvases (cheap to upload)
      if (!it || (ctx.hasTex && ctx.hasTex(it))) { Q.shift(); continue; }
      if (ctx.prepAsync && !it.getContext && !it.__bmNo) {
        if (inFlight >= MAX_FLIGHT) break;
        Q.shift();
        const p = ctx.prepAsync(it);
        if (!p) { READY.push(it); continue; }
        inFlight++;
        p.then((img) => { inFlight--; READY.push(img || it); }, () => { inFlight--; });
        continue;
      }
      Q.shift(); ctx.warm(it);
    } catch (e) { Q.shift(); /* a broken image: skip it */ }
  }
  return Q.length + READY.length + inFlight;
}
export const warmLeft = () => Q.length + READY.length + inFlight;

/** main.js: re-scan on every scene switch (a fight's foes arrive later too: rescanned a few times in the first seconds). */
export function installWarm(game) {
  if (!game || typeof game.onScene !== 'function') return;
  let rescans = [];
  game.onScene((name) => {
    for (const t of rescans) clearTimeout(t);
    if (name !== 'room' && name !== 'hub') { rescans = []; return; }
    rescans = [0, 400, 1500, 4000, 9000].map((ms) => setTimeout(() => warmWorld(game), ms));
  });
  assets.onLazyLoaded.push(() => setTimeout(() => warmWorld(game), 0));   // a foe family just arrived
}
export function setWarmBudget(ms) { budget = Math.max(0.5, +ms || 2.5); }
