// V3 pet follower (GDD_V3 §8). Purely cosmetic: the stat bonus lives in the build (stats.js computeStats). A pet
// trots/hops after its hero, bobs, sits when the hero stands still, falls asleep after a while, cheers on room clear
// and sparkles now and then. `Pet` is a world Entity (kind 'effect', not solid, never targeted); `CampPet` is the
// light-weight camp version (hub.js, no world). Art 'pets/<id>_0..3' = idle, hop, happy, sleep (placeholder blob
// when missing).
import { Entity } from './entity.js';
import { assets } from '../core/assets.js';
import { drawSprite, drawShadow, glow, text, rgba } from '../core/render.js';
import { PETS } from '../data/pets.js';
import { watchCompanions } from './companion.js';
import { updatePetSkill } from './pet_skills.js';

const TAU = Math.PI * 2;

/** Draw a pet frame (sprite or a cute placeholder blob). frame 0 idle, 1 hop, 2 happy, 3 sleep. */
export function drawPet(ctx, petId, x, y, opts = {}) {
  const def = PETS[petId];
  if (!def) return;
  const h = opts.h || def.h || 64, f = opts.frame || 0;
  let id = `${def.sprite}_${f}`;
  if (!assets.has(id) && assets.has(`${def.sprite}_0`)) id = `${def.sprite}_0`;   // frame still being painted
  if (assets.has(id)) {
    drawSprite(ctx, id, x, y, { h, flip: !!opts.flip, sx: opts.sx || 1, sy: opts.sy || 1, alpha: opts.alpha == null ? 1 : opts.alpha });
    return;
  }
  // placeholder: round body + eyes (+ ears / wings / hat by pet)
  const r = h * 0.42, cy = y - r;
  ctx.save();
  ctx.globalAlpha *= opts.alpha == null ? 1 : opts.alpha;
  ctx.translate(x, cy); if (opts.flip) ctx.scale(-1, 1);
  ctx.lineWidth = Math.max(2, h * 0.05); ctx.strokeStyle = '#1a0d06'; ctx.fillStyle = def.color;
  if (petId === 'mochi') { for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * r * 0.4, -r * 1.05, r * 0.2, r * 0.55, s * 0.2, 0, TAU); ctx.fill(); ctx.stroke(); } }
  if (petId === 'sparky') { ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.3); ctx.lineTo(-r * 1.1, -r * 0.9); ctx.lineTo(-r * 0.7, -r * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(0, 0, r * (opts.sx || 1), r * 0.92 * (opts.sy || 1), 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (petId === 'kumo') { ctx.fillStyle = '#ffffff'; for (const [dx, dy, rr] of [[-0.7, 0.2, 0.45], [0.7, 0.25, 0.42], [0, -0.55, 0.5]]) { ctx.beginPath(); ctx.arc(dx * r, dy * r, rr * r, 0, TAU); ctx.fill(); ctx.stroke(); } ctx.fillStyle = def.color; }
  if (petId === 'bubbles') { ctx.save(); ctx.strokeStyle = 'rgba(160,230,255,0.9)'; ctx.fillStyle = 'rgba(200,240,255,0.25)'; ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
  if (petId === 'taro') { ctx.fillStyle = '#1a1a1a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.62, -r * 0.78, r * 0.26, 0, TAU); ctx.fill(); } ctx.fillStyle = def.color; }
  if (petId === 'hoot') { ctx.fillStyle = '#4a2a8a'; ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.7); ctx.lineTo(r * 0.1, -r * 1.7); ctx.lineTo(r * 0.55, -r * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#1a0d06';
  if (f === 3) { ctx.lineWidth = 2; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.32 + r * 0.15, -r * 0.1, r * 0.12, 0.1, Math.PI - 0.1); ctx.stroke(); } }
  else for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.32 + r * 0.15, -r * 0.12, r * (f === 2 ? 0.1 : 0.13), 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,140,160,0.6)'; ctx.beginPath(); ctx.arc(r * 0.6, r * 0.15, r * 0.12, 0, TAU); ctx.fill();
  ctx.restore();
}

/** Shared follow brain: {x, y, z, vz, facing, state, idleT, happyT, sparkT}; owner {x, y, facing, moving}. */
function think(pet, dt, owner, opts) {
  const sideX = -(owner.facing || 1) * opts.dist, tx = owner.x + sideX, ty = owner.y + opts.dy;
  const dx = tx - pet.x, dy = ty - pet.y, d = Math.hypot(dx, dy);
  if (d > opts.teleport) { pet.x = tx; pet.y = ty; pet.z = 0; }
  pet.happyT = Math.max(0, pet.happyT - dt);
  if (d > 14) {
    const sp = Math.min(d * 4, Math.max(opts.speed, (owner.speed || 0) * 1.2));
    pet.x += (dx / d) * sp * dt; pet.y += (dy / d) * sp * dt;
    if (Math.abs(dx) > 6) pet.facing = dx > 0 ? 1 : -1;
    pet.moving = true; pet.idleT = 0;
    if (pet.state === 'sleep') pet.state = 'idle';
  } else {
    pet.moving = false;
    pet.idleT += dt;
    if (!owner.moving && Math.abs(owner.x - pet.x) > 4) pet.facing = owner.x > pet.x ? 1 : -1;
    if (pet.idleT > opts.sleepAfter && pet.happyT <= 0) pet.state = 'sleep';
  }
  // hops while moving (and little joy hops when happy); flyers bob in the air instead
  const g = 1500;
  if (pet.z > 0 || pet.vz > 0) { pet.vz -= g * dt; pet.z = Math.max(0, pet.z + pet.vz * dt); if (pet.z <= 0) pet.vz = 0; }
  else if ((pet.moving && !opts.flies) || pet.happyT > 0) pet.vz = pet.happyT > 0 ? 380 : 260 + Math.random() * 60;
  pet.t += dt;
}

/** Frame index for the shared state. */
function frameOf(pet, flies) {
  if (pet.state === 'sleep') return 3;
  if (pet.happyT > 0) return 2;
  if (pet.def && pet.def.walk2 && pet.moving) return Math.floor(pet.t * 9) % 2 ? 4 : 1;   // the boss pets have a real two-step walk
  if (pet.z > 4 || (flies && pet.moving)) return 1;
  return 0;
}

// ------------------------------------------------------------------ world entity
export class Pet extends Entity {
  constructor(owner, petId) {
    super({ kind: 'effect', x: owner.x - (owner.facing || 1) * 60, y: owner.y + 14, r: 8 });
    this.owner = owner; this.petId = petId; this.def = PETS[petId];
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isPet = true;
    this.z = 0; this.vz = 0; this.state = 'idle'; this.idleT = 0; this.happyT = 1.2; this.sparkT = 0.5; this.t = Math.random() * 3; this.moving = false;
  }
  update(dt, world) {
    const o = this.owner;
    if (!o || (o.dead && !o.downed && !o.keep)) { this.dead = true; return; }
    const h = o.height || 110;
    const follow = { x: o.x, y: o.y, facing: o.facing, moving: o.moving && !o.downed, speed: (o.speed || 260) };
    if (!this.rushing) think(this, dt, follow, { dist: h * 0.55, dy: 14, speed: 300, teleport: 900, sleepAfter: o.downed ? 0.5 : 6, flies: !!this.def.flies });
    else { this.t += dt; this.happyT = Math.max(0, this.happyT - dt); }
    if (world) updatePetSkill(this, dt, world);   // boss pets: one boss move every 30 s (data/pet_skills.js)
    this.sparkT -= dt;
    if (this.sparkT <= 0 && world && world.particles) {
      this.sparkT = 0.9 + Math.random() * 1.4;
      world.particles.emit('mote', this.x + (Math.random() - 0.5) * 30, this.y - this.drawH() * 0.7 - this.z, { n: 1, color: this.def.color });
    }
    if (world && world.over && world.result === 'win' && !this._cheered) { this._cheered = true; this.happyT = 2.5; this.state = 'idle'; }
  }
  drawH() { const o = this.owner; return Math.max(34, ((o && o.height) || 110) * 0.42) * (this.def.h / 64); }
  render(ctx) {
    const h = this.drawH(), flies = !!this.def.flies;
    const air = flies ? 18 + Math.sin(this.t * 3) * 5 : 0;
    drawShadow(ctx, this.x, this.y, h * 0.32 - Math.min(10, (this.z + air) * 0.1), h * 0.1, 0.3);
    const sq = !flies && this.z <= 0 && this.moving ? 1 : 0;
    const b = Math.sin(this.t * (this.state === 'sleep' ? 1.6 : 4));
    drawPet(ctx, this.petId, this.x, this.y - this.z - air, { h, frame: frameOf(this, flies), flip: this.facing < 0, sy: 1 + b * 0.03 - sq * 0.04, sx: 1 - b * 0.02 });
    if (this.state === 'sleep') text(ctx, 'z', this.x + h * 0.35, this.y - h - air - ((this.t * 14) % 16), { size: 18 + ((this.t * 2) % 1) * 6, color: '#e6f0ff', sw: 3, alpha: 0.8 });
  }
}

/** Spawn a pet next to `owner` (Player / ally). Returns the pet or null. */
export function spawnPet(world, owner, petId) {
  if (!world || !owner || !PETS[petId]) return null;
  return world.add(new Pet(owner, petId));
}
/** Pets for every hero in the room whose build has one (players + summons in world.allies). Returns the pets. */
export function spawnPartyPets(world) {
  const out = [];
  // V5: hero companions (Milo's bird Pip) — separate from pets, also for CPU / summon / spirit heroes
  try { watchCompanions(world); } catch (e) { /* cosmetic + bonus damage: never break a room */ }
  const has = new Set((world.effects || []).filter((e) => e.isPet).map((e) => e.owner));
  for (const p of [...(world.players || []), ...(world.allies || [])]) {
    if (has.has(p)) continue;   // yellow-flag spirits have no build -> no pet
    const b = p.build || (p.slotData && p.slotData.build);
    if (b && b.pet && PETS[b.pet]) { const pet = spawnPet(world, p, b.pet); if (pet) { out.push(pet); has.add(p); } }
  }
  return out;
}

// ------------------------------------------------------------------ camp version
export class CampPet {
  constructor(petId, owner) {
    this.petId = petId; this.def = PETS[petId];
    this.x = owner.x - (owner.facing || 1) * 70; this.y = owner.y + 16;
    this.z = 0; this.vz = 0; this.facing = owner.facing || 1; this.state = 'idle'; this.idleT = 0; this.happyT = 0; this.t = Math.random() * 3; this.moving = false;
  }
  cheer(t = 1.6) { this.happyT = t; this.state = 'idle'; this.idleT = 0; }
  update(dt, owner) {
    think(this, dt, owner, { dist: 74, dy: 18, speed: 280, teleport: 700, sleepAfter: 9, flies: !!this.def.flies });
  }
  draw(ctx) {
    const h = (this.def.h || 64) * 1.05, flies = !!this.def.flies;
    const air = flies ? 24 + Math.sin(this.t * 3) * 6 : 0;
    drawShadow(ctx, this.x, this.y, 22 - Math.min(10, (this.z + air) * 0.1), 7, 0.32);
    const b = Math.sin(this.t * (this.state === 'sleep' ? 1.6 : 4));
    if (this.happyT > 0) glow(ctx, this.x, this.y - h * 0.5, h, rgba(this.def.color, 1), 0.25);
    drawPet(ctx, this.petId, this.x, this.y - this.z - air, { h, frame: frameOf(this, flies), flip: this.facing < 0, sy: 1 + b * 0.03, sx: 1 - b * 0.02 });
    if (this.state === 'sleep') text(ctx, 'z', this.x + 22, this.y - h - air - ((this.t * 14) % 16), { size: 20, color: '#e6f0ff', sw: 3, alpha: 0.8 });
  }
}

// ------------------------------------------------------------------ camp: hero-kit companions (user 2026-10-24: "ในเมืองหลักต้องแสดงผล
// สัตว์เลี้ยงออกมาด้วย ทุกตัวเลยที่มี") - the pet that IS a hero's passive (Snowy, Kinlang, Tusker, Tiger, Ironshell, Bamboo, Kuri, Tofu, ...)
// follows that hero around the camp like a CampPet. Sprites pets/<prefix>_N: 0 idle, 1-2 walk (bear: 0-1).
const COMP_ART = { tabbycat: ['br_cat', 44], whitedog: ['snowy', 46], goldwolf: ['yujin_wolf', 58], boar: ['heyi_boar', 56], tigercub: ['jq_tiger', 50], royaltiger: ['sq_tiger', 50], bigtiger: ['sj_tiger', 66], tortoise: ['dm_tortoise', 44],
  panda: ['gy_panda', 60], redpanda: ['yx_redpanda', 44], hedgehog: ['yx_hedgehog', 38], whitebear: ['white_bear', 46], blackbear: ['smk_bear', 48], whitebird: ['xz_bird', 40], blackcrow: ['yshao_crow', 42], tribeeagle: ['dtn_eagle', 42], shiba: ['kuri', 46], polarcub: ['tofu', 54], chihuahua: ['lucky', 40], zspshiba: ['zsp_shiba', 46], bear: ['briar_bear', 96] };
export function campCompanionArt(hero) { const c = hero && hero.companion; return c && COMP_ART[c.type] ? COMP_ART[c.type] : null; }
export class CampCompanion {
  constructor(prefix, h, owner) {
    this.prefix = prefix; this.h = h;
    this.x = owner.x + (owner.facing || 1) * 64; this.y = owner.y + 22;
    this.z = 0; this.vz = 0; this.facing = owner.facing || 1; this.state = 'idle'; this.idleT = 0; this.happyT = 0; this.t = Math.random() * 3; this.moving = false;
  }
  cheer(t = 1.6) { this.happyT = t; this.state = 'idle'; this.idleT = 0; }
  update(dt, owner) { think(this, dt, owner, { dist: 60, dy: 24, speed: 300, teleport: 700, sleepAfter: 12 }); }
  draw(ctx) {
    const walk = this.moving ? 1 + (Math.floor(this.t * 8) % 2) : 0;
    const id = `pets/${this.prefix}_${assets.has(`pets/${this.prefix}_2`) ? walk : (this.moving ? Math.floor(this.t * 8) % 2 : 0)}`;
    drawShadow(ctx, this.x, this.y, this.h * 0.45, 8, 0.32);
    const b = Math.sin(this.t * 4);
    drawSprite(ctx, id, this.x, this.y - this.z, { h: this.h * 1.35, flip: this.facing < 0, sy: 1 + b * 0.02, sx: 1 - b * 0.015 });
    if (this.state === 'sleep') text(ctx, 'z', this.x + this.h * 0.4, this.y - this.h - ((this.t * 14) % 16), { size: 20, color: '#e6f0ff', sw: 3, alpha: 0.8 });
  }
}
