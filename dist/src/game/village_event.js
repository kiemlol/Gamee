// VILLAGE EVENT (user 2026-11-03: picked idea 6 of docs/event_ideas, then "ไม่ต้องมีกำแพงตัดออก", "ต้องมีเนื้อเรื่องให้ผู้เล่นได้อ่านได้ตัดสินใจ", "ใช้ร่างนี้"): ve<n>, one fenced field,
// the villagers huddle on its left. Before the fight the player reads the story and chooses (scenes/villagestory.js -> game.villageChoice). Bandits come in up to VE.waves waves; the "rushers"
// ignore the heroes and run for the villagers (enemy.js _lureUntil), each one that gets through carries one away. No villagers left, or the whole army down = the round ends and pays for the
// waves survived. A chief beaten = the player decides his fate (game/village_story.js). Hooks in march.js MarchObjective (L.villageEvent), drops panda_event.js installVillageDrops, numbers VE + VT.
import { GAME_RULES } from '../data/config.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { BANDIT_IDS } from '../data/enemies_bandit.js';
import { rng, clamp } from '../core/math.js';
import { W } from '../core/engine.js';
import { drawSprite, text, roundRect } from '../core/render.js';
import { spawnEffect } from './entity.js';
import { activeProfile } from './profile.js';
import { eventCut } from './panda_event.js';
import { StoryBox, VT, trustOf, addTrust, giveItem, giveSilver, chiefChoice } from './village_story.js';
import { VS_END, VS_CHIEF, VS_CHIEF_AFTER } from '../data/village_story.js';

export const VE = {
  waves: 10, bossWaves: [5, 10], gapS: 28, restS: 2,   // the next wave comes restS after the field is empty, or after gapS at the latest
  rushShare: 0.5, grabZone: 60, waveHp: 0.14, waveDmg: 0.06, chiefHp: [2.5, 4], backHp: 1.3, heads: 4, headsPer: 1,   // wave n: (heads + headsPer x (n - 1)) x the army size rule
  potEvery: 1.8, potFlight: 0.7, potDmg: 0.09, potBoss: 0.006, potRange: 1100, fenceX: 480, viewW: 1920, spots: 12, folkH: 92,
};
// the end of the round pays for the waves survived (materials x the event drop rate; no Star Tokens, no Stamina items)
const PAY = [[2, 'leather', 3], [4, 'iron_ore', 3], [5, 'monster_fang', 3], [7, 'beast_horn', 2], [10, 'beast_horn', 3]];
export const villagePay = (waves) => PAY.filter(([at]) => waves >= at).map(([, id, n]) => [id, n]);
export const villageSilver = (waves) => waves * 40;

const liveFoe = (e) => !e.dead && !e._killed;
/** march.js beginStage: the villagers stand, the first wave comes. */
export function villageBegin(o) {
  const w = o.world, b = w.arena.bounds, y = (w.arena.ground[0] + w.arena.ground[1]) / 2, g = w.game, p = g && activeProfile(g), ch = (g && g.villageChoice) || { id: 'help' }, t = trustOf(p);
  if (g) g.villageChoice = null;
  const max = t <= VT.fewAt ? VT.fewSafe : VT.safe;
  o.vd = { choice: ch.id, back: ch.back, best: (p && p.villageBest) || 0, rest: 0, safe: max, max, wave: 0, cleared: 0, gap: 0, potT: 1.5, pots: [], x: b.x - 130, y, hitX: b.x + 10, end: 0, why: '', chiefDown: false, at: 0,
    throws: ch.id === 'teach' || (ch.id !== 'pay' && t >= VT.potsAt), spots: [] };
  for (let i = 0; i < VE.spots; i++) o.vd.spots.push({ x: o.vd.x + (i % 3) * 74 - 40 + rng.range(-10, 10), y: b.y + 30 + (b.h - 60) * ((i % 4 + 0.5) / 4) + rng.range(-10, 10), art: 'event/vl_' + (1 + ((i % 4) + (i % 3)) % 4), ph: rng.range(0, 6) });
  o.vd.spots.sort((a, c) => a.y - c.y);
  w.partyLost = () => false;   // this round ends in villageTick: it always pays out
  w.camExtra = { x: o.vd.x, y };   // the villagers stay in the picture
  w.events.on('kill', ({ enemy }) => { if (enemy && enemy.def && enemy.def.id === 'bb_chief') o.vd.chiefDown = true; });
  spawnEffect(w, { x: o.vd.x, y: y - 60, life: 1e9, sortBias: -60, render: (e, ctx) => drawFolk(ctx, o.vd), top: (e, ctx) => drawPots(ctx, o.vd) });
  nextWave(o);
}
function nextWave(o) {
  const w = o.world, V = o.vd, n = ++V.wave, b = w.arena.bounds, L = o.L, boss = VE.bossWaves.indexOf(n);
  V.gap = 0; V.rest = 0; w.wave = n;
  const mul = clamp(0.55 + Math.max(1, w.players.length) * 0.14, 0.7, 2.7), heads = Math.round((VE.heads + VE.headsPer * (n - 1)) * mul);
  const hpK = (L.power || 1) * (L.hpBoost || 1) * (1 + VE.waveHp * (n - 1)), dmgK = (L.power || 1) * (L.foeDmg || 1) * (1 + VE.waveDmg * (n - 1));
  for (let k = 0; k < heads; k++) {
    const id = BANDIT_IDS[(k + n) % BANDIT_IDS.length], y = b.y + 40 + (b.h - 80) * ((k % 7 + 0.5) / 7);
    const e = w.spawnEnemy(id, b.x + b.w - 40 - (k % 3) * 70 + rng.range(-20, 20), y + rng.range(-20, 20), { portal: false, wave: n, hpMul: hpK, dmgMul: dmgK });
    if (!e) continue;
    e.stateT = 0.12 + k * 0.05; e.noSpawnFx = true; e.spawnTint = '#3a2a10'; e.facing = -1;
    if (ALL_ENEMIES[id].ai !== 'archer' && rng.chance(VE.rushShare)) rush(e, V, w);
  }
  if (boss >= 0) {
    const evK = GAME_RULES.eventBossHpMul == null ? 1 : GAME_RULES.eventBossHpMul, evD = GAME_RULES.eventBossDmgMul == null ? 1 : GAME_RULES.eventBossDmgMul;
    const c = w.spawnEnemy('bb_chief', b.x + b.w - 260, (b.y + b.y + b.h) / 2, { boss: true, portal: false, hpMul: hpK * VE.chiefHp[boss] * evK * (V.back === 'foe' ? VE.backHp : 1), dmgMul: dmgK * evD });
    if (c) { c.facing = -1; o.boss = c; w.events.emit('bossIntro', { boss: c }); }
    o.say(`ระลอก ${n} หัวหน้าโจรมาแล้ว!`);
  } else o.say(n === VE.waves ? 'ระลอกสุดท้าย!' : `ระลอก ${n}`);
}
/** A rusher runs for the villagers and takes one away if nobody stops it. */
function rush(e, V, w) {
  const b = w.arena.bounds;
  e.vdRush = true; e._lureUntil = 1e12; e._lureX = V.hitX; e._lureY = clamp(V.y + rng.range(-170, 170), b.y + 20, b.y + b.h - 20);
}

/** march.js tick, instead of the normal fight. */
export function villageTick(o, dt) {
  const w = o.world, V = o.vd;
  if (V.box) return;
  if (V.end) { if ((V.end -= dt) <= 0) { V.end = 0; roundOver(o); } return; }
  V.at = 0;
  for (const e of w.enemies) {
    if (!e.vdRush || !liveFoe(e) || e.state === 'spawn') continue;
    if (e.x < V.hitX + 500) V.at++;
    if (e.x > V.hitX + VE.grabZone) continue;
    V.safe = Math.max(0, V.safe - 1);
    e._killed = true; e.dead = true; e.hp = 0;   // he runs off with his prize: no kill, no loot
    w.particles.burst('dust', e.x, e.y - 40, 14, { r: 70 });
    if (w.fx.sticker) w.fx.sticker(e.x + 40, e.y - 190, 'ชาวบ้านถูกจับ!', '#ff8a6a');
    if (w.game && w.game.audio) w.game.audio.sfx('ui_back', { vol: 0.5 });
  }
  if (V.throws) tickPots(o, dt);
  const down = !w.players.some((p) => !p.downed && !p.dead && !p.out);
  if (V.safe <= 0 || down) { V.why = down ? 'wiped' : 'lost'; V.end = 1.8; o.say(down ? 'ทัพล้มหมดแล้ว!' : 'ชาวบ้านถูกจับหมดแล้ว!'); return; }
  const live = w.enemyCount();
  o.progress = V.cleared / VE.waves;
  if (live > 0) { if (V.wave < VE.waves && (V.gap += dt) > VE.gapS) { V.cleared = V.wave; nextWave(o); } return; }   // too slow: they keep coming
  V.cleared = V.wave;
  if (V.wave >= VE.waves) { V.why = 'win'; V.end = 1.8; o.say('ป้องกันหมู่บ้านสำเร็จ!'); return; }
  if (!V.rest) { V.rest = VE.restS; if (w.fx.sticker) w.fx.sticker(V.hitX + 300, V.y - 260, `รอดระลอก ${V.cleared}!`, '#ffe07a'); }
  if ((V.rest -= dt) > 0) return;
  nextWave(o);
}

/** The round is over: the pay, the trust, the best score, then the story cards over the paused battle. */
function roundOver(o) {
  const w = o.world, V = o.vd, g = w.game, p = g && activeProfile(g), run = g && g.run, tst = run && run.test;
  w.paused = true;
  if (p && !tst) {
    p.villageBest = Math.max(p.villageBest || 0, V.cleared);
    const k = (V.choice === 'teach' ? VT.teachPay : 1) * (trustOf(p) >= VT.bonusAt ? VT.bonus : 1);
    for (const [id, n0] of villagePay(V.cleared)) { const n = eventCut(Math.max(1, Math.round(n0 * k))); if (n > 0) giveItem(p, run, id, n); }
    const s = Math.round(villageSilver(V.cleared) * k);
    if (s > 0) giveSilver(g, p, run, s);
    if (V.choice === 'help' || V.choice === 'teach') addTrust(p, V.cleared > 0 ? VT.trust[V.choice] : 0);
    if (V.why === 'win') addTrust(p, VT.trust.win);
    if (g.persist) g.persist();
  }
  const name = p && p.name, close = () => { V.box = null; w.paused = false; o.progress = 1; o.complete = true; };
  const fate = () => { V.box = new StoryBox(VS_CHIEF, name, { onChoice: (id) => { if (p && !tst) chiefChoice(g, p, id, run); V.box = new StoryBox(VS_CHIEF_AFTER[id], name, { onDone: close }); } }); };
  V.box = new StoryBox(VS_END[V.why] || VS_END.lost, name, { onDone: () => { if (V.chiefDown && V.why !== 'wiped') fate(); else close(); } });
}
/** march.js uiUpdate: the story cards read the mouse while the world is paused. */
export function villageUi(o, dt) { if (o.vd && o.vd.box) o.vd.box.update(dt == null ? 1 / 60 : dt); }

// ---------------------------------------------------------------- the villagers
function tickPots(o, dt) {
  const w = o.world, V = o.vd;
  for (const q of V.pots) {
    q.t += dt / VE.potFlight;
    if (q.t >= 1 && !q.done) {
      q.done = true;
      if (liveFoe(q.to) && !q.to.invulnerable) {
        const src = w.players.find((p) => !p.dead && !p.out) || null, amt = Math.max(1, Math.round(q.to.maxHp * (q.to.boss ? VE.potBoss : VE.potDmg)));
        w.damage(q.to, amt, { source: src, kind: 'physical' });
      }
      w.particles.burst('dust', q.tx, q.ty, 6, { r: 40 });
    }
  }
  V.pots = V.pots.filter((q) => !q.done);
  if ((V.potT -= dt) > 0) return;
  V.potT = VE.potEvery;
  const near = w.enemies.filter((e) => liveFoe(e) && e.state !== 'spawn' && e.x - V.x < VE.potRange);
  if (!near.length) return;
  const to = near[Math.floor(Math.random() * near.length)], s = V.spots[Math.floor(Math.random() * V.spots.length)];
  V.pots.push({ t: 0, to, x: s.x, y: s.y - 120, tx: to.x, ty: to.y - 50, spin: rng.range(4, 9), kind: Math.random() < 0.5 ? 1 : 0 });
}
function drawFolk(ctx, V) {
  const n = Math.ceil(V.safe / V.max * VE.spots), t = performance.now() / 1000;
  for (let i = 0; i < V.spots.length; i++) {
    if (i >= n) continue;
    const s = V.spots[i], scared = V.at > 0 ? Math.abs(Math.sin(t * 7 + s.ph)) * 8 : Math.abs(Math.sin(t * 2 + s.ph)) * 3;
    drawSprite(ctx, s.art, s.x, s.y - scared, { h: VE.folkH });
  }
}
function drawPots(ctx, V) {
  for (const q of V.pots) {
    const k = clamp(q.t, 0, 1), x = q.x + (q.tx - q.x) * k, y = q.y + (q.ty - q.y) * k - Math.sin(k * Math.PI) * 170;
    ctx.save(); ctx.translate(x, y); ctx.rotate(k * q.spin);
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a1608'; ctx.fillStyle = q.kind ? '#8ad05a' : '#b8703a';
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!q.kind) { ctx.fillStyle = '#8a4e24'; ctx.fillRect(-9, -22, 18, 8); ctx.strokeRect(-9, -22, 18, 8); }
    ctx.restore();
  }
}

/** march.js renderHUD: the wave count and the villagers bar at the top; the story cards over everything. */
export function villageHud(ctx, o) {
  const V = o.vd; if (!V) return;
  if (V.box) { V.box.render(ctx); return; }
  const bw = 400, x = 24, y = 178, cx = x + bw / 2, k = V.safe / V.max;   // under the F1-F4 buttons, never over the boss bar at the top centre (user 2026-11-03)
  ctx.save();
  roundRect(ctx, x - 10, y - 8, bw + 20, 88, 16); ctx.fillStyle = 'rgba(24,14,8,0.82)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#d9b45a'; ctx.stroke();
  text(ctx, `ระลอก ${Math.min(V.wave, VE.waves)}/${VE.waves}  ·  รอด ${V.cleared}${V.best ? `  ·  ดีที่สุด ${V.best}` : ''}`, cx, y + 14, { size: 22, font: 'body', weight: 900, color: '#ffe7a0', sw: 0, maxWidth: bw - 10 });
  roundRect(ctx, x, y + 34, bw, 34, 10); ctx.fillStyle = '#3a1a10'; ctx.fill();
  if (k > 0) { roundRect(ctx, x, y + 34, Math.max(20, bw * k), 34, 10); ctx.fillStyle = k > 0.5 ? '#6fd04a' : k > 0.25 ? '#ffc24a' : '#ff5a3a'; ctx.fill(); }
  roundRect(ctx, x, y + 34, bw, 34, 10); ctx.lineWidth = 3; ctx.strokeStyle = '#f6e0a0'; ctx.stroke();
  text(ctx, V.at ? `ชาวบ้าน ${V.safe}/${V.max}  โจรวิ่งเข้าหา ${V.at} คน!` : `ชาวบ้านปลอดภัย ${V.safe}/${V.max}`, cx, y + 52, { size: 21, font: 'body', weight: 900, color: '#fff', stroke: '#2a0a04', sw: 4, maxWidth: bw - 16 });
  ctx.restore();
}
