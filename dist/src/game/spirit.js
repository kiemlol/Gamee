// V2.1 SPIRIT ally (yellow flag, GDD_V2 §2). The first yellow-flag capture of a room summons one hero NOT in the party
// as a golden spirit that fights until the room ends (or it reaches 0 HP, then it fades — no downed state, no revive).
// It is a real Player (kind 'player', team 'player', the hero's own abilities, bot.js brain) but lives in world.allies,
// NOT world.players: it never counts for a party wipe, has no P-panel, is never a revive target and is not saved to the
// run. Enemies can target it (enemy.pickTarget, combat.targetsFor include world.allies).
// V3 SUMMONS (GDD_V3 §6): spawnSummons(world, run) adds run.summons [{heroId, build, hpFrac}] as SummonAlly — the same
// tech with the hero's real stats (build), a teal SUMMON tag / HUD bar; HP carries over between rooms
// (run.summons[i].hpFrac, saved when the room ends); a summon that fell comes back at V3.summonReturnHp next room.
// V4 two-strike rule: run.summons[i].falls counts falls; the 2nd one sets entry.out (never spawned again this run).
// V5.1: summons are not party members (no H panel, not in MAX_PARTY / party scaling) and any number may join a room.
import { Player, RUN_LIVES, overheadLift, drawLeader } from './player.js';
import { HEROES, heroDisabled } from '../data/heroes.js';
import { FLAG_ZONE, V3, MAX_PARTY } from '../data/config.js';
import { classBuild } from './stats.js';
import * as PROF from './profile.js';   // heroUnlocked (META, optional) / getProfile
import { rng } from '../core/math.js';
import { drawSprite, glow, text, bar } from '../core/render.js';
import { drawAnim } from '../core/anim.js';
import { drawActor } from '../core/rig.js';

export const SPIRIT_COL = '#ffc93a';
const LINES = ['A spirit answers the flag!', 'I fight beside you!', 'For the light!'];

export class SpiritAlly extends Player {
  constructor(world, heroId, x, y, extra = null) {
    super(world, Object.assign({ heroId, isBot: true, colorIdx: 3, slot: MAX_PARTY + 1, spirit: true, hpFrac: 1, sanity: 100, energy: 0,
      track: { dmg: 0, taken: 0, heal: 0, kills: 0, prays: 0, revives: 0 } }, extra || {}), x, y);
    this.isSpirit = true;
    this.auraCol = SPIRIT_COL; this.auraTint = '#ffd75a'; this.auraLight = '#ffe6a0'; this.tagText = 'SPIRIT';
    this.color = SPIRIT_COL;
    this.summonT = 1;            // summon flash 1 -> 0
    this.invuln = 1.2;
  }
  recalcStats() {
    const hp = this.hp, max = this.maxHp;
    super.recalcStats();               // (would rescale hp against the hero's full max HP)
    if (!this.slotData || !this.slotData.spirit) return;
    const w = this.world, act = Math.max(0, Math.min(2, (w && w.run && w.run.act) || 0));
    this.maxHp = Math.max(1, Math.round((this.cs ? this.cs.hp : this.hero.hp) * FLAG_ZONE.spiritHp * (FLAG_ZONE.spiritActHp[act] || 1)));
    if (hp != null && max) this.hp = Math.min(hp, this.maxHp);
  }
  update(dt, world) {
    this.summonT = Math.max(0, this.summonT - dt * 1.2);
    this.sanity = 100;
    super.update(dt, world);
  }
  /** 0 HP: the spirit fades (no downed state). */
  setDowned(world) { this.despawn(world, 'FADED'); }
  despawn(world, label) {
    if (this.dead) return;
    this.dead = true; this.downed = false; this.hp = 0;
    const cy = this.y - this.height * 0.5;
    world.particles.burst('holy', this.x, cy, 22, { r: 40 });
    world.particles.burst('smoke', this.x, cy, 12, { r: 34 });
    world.particles.burst('spark', this.x, cy, 14, { r: 30, color: SPIRIT_COL });
    world.fx.ring(this.x, this.y, 20, 160, SPIRIT_COL, 0.5, 8);
    if (label) world.fx.number(this.x, this.y - this.height - 20, 0, { text: label, color: SPIRIT_COL });
  }
  saveToSlot() { /* never carried over */ }

  render(ctx, world) {
    if (this.skin != null && !this._skinOn) { this.skinned(() => this.render(ctx, world)); return; }   // COSTUMES: own costume (player.js)
    const h = this.height * (this.scaleK || 1), t = this.age, zoom = world.camera ? world.camera.zoom : 1;
    glow(ctx, this.x, this.y - h * 0.5, h * 0.75, this.auraCol, 0.28 + 0.08 * Math.sin(t * 3));
    // golden outline: the frame drawn as a gold silhouette, offset in 4 directions behind the hero
    const id = `${this.hero.sprite}_${this.frame()}`, flip = this.facing < 0, a = 0.75 + 0.2 * Math.sin(t * 4);
    const F = this.animSample();   // smooth anim pose (outline uses one sprite, no cross-fade)
    for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) {
      if (F) drawActor(ctx, this._rigSt || (this._rigSt = {}), this.hero.sprite.slice(7), this.actorQuery(F), this.x + dx, this.y + dy, { h, flip, tint: this.auraTint, tintAlpha: 1, alpha: a, zoom, blend: false, smear: false, ghosts: false, rot: this.moving ? this.lean : 0 });
      else drawSprite(ctx, id, this.x + dx, this.y + dy, { h, flip, tint: this.auraTint, tintAlpha: 1, alpha: a, zoom });
    }
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * 0.9;
    super.render(ctx, world);
    ctx.globalAlpha = a0;
    if (this.summonT > 0) glow(ctx, this.x, this.y - h * 0.5, h * (1.4 - this.summonT * 0.5), '#fff2b0', this.summonT * 0.9);
  }
  renderTop(ctx, world) {
    super.renderTop(ctx, world);
    const t = this.age, h = this.height;
    // rising golden motes
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = this.auraLight;
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.7 + i / 5) % 1, px = this.x + Math.sin(i * 2.1 + t) * 30, py = this.y - ph * h * 1.1;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  addLights(L) { L.add(this.x, this.y - 45, 170, { color: this.auraLight, intensity: 0.55, glow: 0.2, soft: 0.75 }); }
  /** V5.1: a smaller tag than a party hero's ("SUMMON Lv10" / "SPIRIT" + a 74 px bar) — see player.overheadLift. */
  ohBox() { return { l: -50, r: 50, t: -27, b: 5 }; }
  renderOverhead(ctx, world) {
    const top = this.y - this.height * (this.scaleK || 1) - 30 - this.hopOffset();
    const bw = 74, x0 = this.x - bw / 2 + 4;
    const sum = !!this.isSummon;
    const lift = overheadLift(this, world);
    ctx.save();
    if (lift > 0.5) { drawLeader(ctx, this, lift); ctx.translate(0, -lift); }
    text(ctx, sum && this.heroLevel > 1 ? `${this.tagText} Lv${this.heroLevel}` : this.tagText, this.x, top - 17,
      { size: 14, color: sum ? '#d8fff8' : '#fff3c4', stroke: sum ? '#04332e' : '#5a3a00', sw: 4 });
    bar(ctx, x0, top - 6, bw, 10, this.hp / this.maxHp, { fill: this.auraCol, skew: 5, ghostFrac: this.hpGhost / this.maxHp, back: sum ? '#08302c' : '#3a2a0a', borderW: 2 });
    ctx.restore();
  }
}

/** Summon the room's spirit ally next to a flag (no-op when the room already had one or every hero is in the party). */
/** MYTEAM army (user 2026-10-24: "ลงได้ 9 หรือมากสุด 15 ตัวเท่านั้น ระบบไหนติดขัดให้เอาระบบนั้นออกก่อน หรือปิด"): the yellow-flag spirit
 *  ally added a hero past the army, so it is switched off. Set true to bring it back. */
export const SPIRIT_ALLY_ON = false;
export function summonSpirit(world, flag) {
  if (!SPIRIT_ALLY_ON) return null;
  if (!world || world.over || world._spiritSummoned) return null;
  // V5.1: never a hero already in the room (party, summons or another spirit) - with 8 heroes + summons the pool may be empty
  const party = new Set(world.players.map((p) => p.hero && p.hero.id));
  for (const a of world.allies || []) if (a && a.hero) party.add(a.hero.id);
  const pool = Object.keys(HEROES).filter((id) => !party.has(id) && !heroDisabled(id));
  if (!pool.length) return null;
  world._spiritSummoned = true;
  const id = rng.pick(pool);
  const ang = rng.angle(), x = flag.x + Math.cos(ang) * 110, y = flag.y + 60 + Math.abs(Math.sin(ang)) * 50;
  // V3: the spirit fights at the party's average hero level (class AP spread, no gear) so it keeps up with the party
  const L = world.mods && world.mods.partyLevel ? Math.round(world.mods.partyLevel()) : 1;
  const s = new SpiritAlly(world, id, x, y, L > 1 ? { build: classBuild(id, L, 'none') } : null);
  if (world.clampToArena) world.clampToArena(s);
  world.add(s);
  const cy = s.y - s.height * 0.5;
  world.fx.ring(s.x, s.y, 20, 220, SPIRIT_COL, 0.6, 12);
  world.particles.burst('holy', s.x, cy, 30, { r: 50 });
  world.particles.burst('spark', s.x, cy, 20, { r: 40, color: SPIRIT_COL });
  world.fx.sticker(s.x, s.y - s.height - 80, 'SPIRIT ALLY!', SPIRIT_COL);
  if (world.game) world.game.audio.sfx('blessing', { vol: 0.6, pitch: 1.2 });
  s.say(rng.pick(LINES), 2.2, true);
  world.events.emit('spiritSummoned', { spirit: s, flag });
  return s;
}

/** Room end: summons save their HP to the run, then every spirit / summon fades. */
export function dismissSpirits(world) {
  for (const s of world.allies || []) if (s && s.isSummon && s.saveToSlot) s.saveToSlot();
  for (const s of world.allies || []) if (!s.dead && s.despawn) s.despawn(world, null);
}

// ================================================================== V3 summons
export const SUMMON_COL = V3.summonColor;

export class SummonAlly extends SpiritAlly {
  /** entry = run.summons[i] ({heroId, build, hpFrac}) — kept as this.entry so HP carries over between rooms. */
  constructor(world, entry, idx, x, y) {
    super(world, entry.heroId, x, y, Object.assign({ spirit: false, summon: true, slot: MAX_PARTY + 2 + idx, build: entry.build || null }, typeof entry.skin === 'string' ? { skin: entry.skin } : null));   // COSTUMES: entry.skin ('default' = PvP opponent's base look)
    this.isSummon = true; this.entry = entry; this.summonIdx = idx;
    this.auraCol = SUMMON_COL; this.auraTint = '#7af5e6'; this.auraLight = '#a8fff2'; this.tagText = 'SUMMON';
    this.color = SUMMON_COL;
    const f = entry.hpFrac == null ? 1 : entry.hpFrac > 0 ? entry.hpFrac : V3.summonReturnHp;
    this.hp = Math.max(1, Math.round(this.maxHp * Math.min(1, f)));
    this.hpGhost = this.hp; this._lastHp = this.hp;
    this.invuln = 1.0;
  }
  /** 0 HP: fades for the rest of the room; returns next room at V3.summonReturnHp. V4 two-strike rule: the 2nd fall
   *  of the run makes the summon OUT (entry.out) — gone for the rest of the run. */
  setDowned(world) {
    const en = this.entry;
    en.hpFrac = 0;
    en.falls = (en.falls || 0) + 1;
    if (en.falls >= RUN_LIVES) {
      en.out = true; this.out = true;
      this.despawn(world, null);
      world.fx.sticker(this.x, this.y - this.height - 90, 'OUT!', '#ff4a5a');
      world.events.emit('summonOut', { summon: this, entry: en });
      return;
    }
    this.despawn(world, 'FADED');
    world.fx.sticker(this.x, this.y - this.height - 96, 'LAST LIFE!', '#ffb02e');
  }
  saveToSlot() { if (!this.dead && this.maxHp > 0) this.entry.hpFrac = Math.max(0.01, Math.min(1, this.hp / this.maxHp)); }
}

/** Summon entries that may join this room: real heroes, each hero once, never a hero of the party (run.players /
 *  world.players), not OUT, and (profile runs) only heroes the adventurer has unlocked — profile.heroUnlocked when
 *  META provides it; debug entries (?summons=, build._debug) skip the lock check. Returns [{entry, idx}]. */
export function summonEntries(world, run) {
  const list = run && Array.isArray(run.summons) ? run.summons : [];
  const party = new Set();
  for (const sl of (run && run.players) || []) if (sl && sl.heroId) party.add(sl.heroId);
  for (const p of (world && world.players) || []) if (p && p.hero) party.add(p.hero.id);
  const game = world && world.game, prof = game && run && run.profileId && typeof PROF.getProfile === 'function' ? PROF.getProfile(game, run.profileId) : null;
  const locked = (id) => !!prof && typeof PROF.heroUnlocked === 'function' && !PROF.heroUnlocked(prof, id);
  const seen = new Set(), out = [];
  list.forEach((entry, idx) => {
    if (!entry || !HEROES[entry.heroId] || entry.out) return;   // V4: OUT summons are gone for the run
    if (party.has(entry.heroId) || seen.has(entry.heroId)) return;
    if (!(entry.build && entry.build._debug) && locked(entry.heroId)) return;
    seen.add(entry.heroId);
    out.push({ entry, idx });
  });
  return out;
}
/** Spawn point k of n summons: rings (10 per ring) around the party spawn, outside the hero ring (world.setup). */
export function summonSpot(sp, k, n, partyN = 4) {
  const per = 10, ring = Math.floor(k / per), inRing = Math.min(per, n - ring * per), j = k % per;
  const rk = Math.max(1, Math.sqrt(Math.max(1, partyN) / 4));
  const ang = Math.PI * 0.5 + (j + 0.5) / Math.max(1, inRing) * Math.PI * 2 + ring * 0.31;
  const rx = 70 * rk + 95 + ring * 85, ry = 45 * rk + 62 + ring * 52;
  return { x: sp.x + Math.cos(ang) * rx, y: sp.y + Math.sin(ang) * ry };
}
/** V3: spawn the run's summons (run.summons = [{heroId, build}]) next to the party. Called by the room scene after
 *  the World is built; safe to call with no / empty summons. Returns the SummonAlly list.
 *  V5.1: any number of summons (STAT_RULES.maxSummons), placed on rings around the party (summonSpot). */
export function spawnSummons(world, run) {
  const list = run && Array.isArray(run.summons) ? run.summons : [];
  if (!world || !list.length) return [];
  if (world._summonsSpawned) return world.allies.filter((a) => a.isSummon);
  world._summonsSpawned = true;
  const a = world.arena || {}, b = a.bounds || { x: 0, y: 0, w: 1600, h: 900 };
  const sp = a.playerSpawn || { x: b.x + b.w / 2, y: b.y + b.h * 0.6 };
  const ok = summonEntries(world, run), partyN = ((run && run.players) || world.players || []).length;
  const out = [];
  ok.forEach(({ entry, idx }, k) => {
    const pos = summonSpot(sp, k, ok.length, partyN);
    const s = new SummonAlly(world, entry, idx, pos.x, pos.y);
    if (world.clampToArena) world.clampToArena(s);
    world.add(s);
    if (world.fx) world.fx.ring(s.x, s.y, 20, 160, SUMMON_COL, 0.5, 10);
    if (world.particles) world.particles.burst('spark', s.x, s.y - s.height * 0.5, 14, { r: 34, color: SUMMON_COL });
    out.push(s);
  });
  if (out.length && world.events) world.events.emit('summonsSpawned', { summons: out });
  return out;
}
