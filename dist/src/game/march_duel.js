// MARCH DUEL + CAPTIVES (user 2026-10-24: "ระบบดวลขุนพลน่าสนใจมากเอามาใช้ หลังจบด่าน 1 จะสุ่มมีการดวลหรือไม่ ถ้ามีการดวล
// เราต้องเลือกตัวที่จะดวลหรือเราจะสู้เอง ... บอทด่าน 1 ให้ดึงตัว Dianwei 5 มา ให้ตัวใหญ่ขึ้นแค่ 20% ... ถ้าเราชนะ มีโอกาสจับศัตรู
// ได้เป็นเชลย ทั้งตัวที่ประลองและตัวบอสเลย").
// After a stage listed in the level's `duel` ({after: stage index, champion: enemy id}) is cleared, DUEL.chance rolls a duel
// (?duel=1 / ?duel=0 force it on / off). The champion walks out and challenges the army; the game pauses on a pick
// screen: every standing hero is a card - the commander's card is "สู้เอง" (the player steers), any other hero fights
// as CPU. Then 1 vs 1: the champion only targets the duelist (enemy.js pickTarget) and only the duelist can hurt it
// (combat.js dealDamage); the other heroes walk to the side and watch (bot.js botHold). Win: DUEL.captureDuel chance to
// take the champion prisoner. Lose: the champion laughs and walks off, the duelist gets up at 35 %. The boss of the last
// stage rolls DUEL.captureBoss when it falls. Prisoners go to profile.captives [{id (assets/BOT folder), enemy, name, th,
// from, at}] at once (saved), and run.captives for the results screen.
import { dealDamage } from './combat.js';   // the champion's counter strike
import { GAME_RULES } from '../data/config.js';   // duelHpMul (หลังบ้าน Rules)
import { input } from '../core/input.js';
import { CH1_FOE, ch1FoeDmg } from './chapter1.js';   // Chapter 1 foes x hp / x dmg (user 2026-10-28)
import { W, H } from '../core/engine.js';
import { text, drawSprite, roundRect, glow, rgba } from '../core/render.js';
import { rng, clamp, easeOutBack } from '../core/math.js';
import { assets } from '../core/assets.js';
import { heroHead } from '../scenes/hub_ui.js';   // portraits in the bronze duel UI
import { ALL_ENEMIES } from '../data/enemies.js';
import { HEROES as HERO_DB } from '../data/heroes_db.js';
import { heroDrawScale } from '../data/heroes.js';
import { activeProfile, addGold } from './profile.js';
import { bossRage } from './boss_rage.js';
import { PERSUADE, decideCaptive, persuadeChance } from './captives.js';
import { AUTO } from './autoplay.js';   // AUTO answers the duel pick + the captive popup (2026-11-06)

export const DUEL = { chance: 0.5, captureDuel: 0.4, captureBoss: 0.3, hpMul: 3.5, dmgMul: 1.15 };   // hpMul/dmgMul: champion is tougher than a normal enemy (user 2026-10-25 "ขุนพลที่มาดวลด้วย อาจจะเพิ่มเลือด") - a duel lasts ~20 s   // normal values (the 100% test is over, user 2026-10-24)

const TH_NAME = {};
for (const k in HERO_DB) { const r = HERO_DB[k]; if (r && r.Name2 && r.Name) TH_NAME[String(r.Name2).toLowerCase()] = r.Name; }
const heroTh = (p) => (p && p.hero && (TH_NAME[String(p.hero.name).toLowerCase()] || p.hero.name)) || '?';

/** Does a duel happen after this stage? */
export function duelRoll(o) {
  const L = o.L, D = L.duel;
  if (!D || D.after !== o.stage || o._duelDone) return false;
  const P = (o.world.game && o.world.game.params) || {};
  if (P.duel === '1' || P.duel === 1) return true;
  if (P.duel === '0' || P.duel === 0) return false;
  return rng.chance(DUEL.chance);
}

/** The champion walks out and shouts the challenge (phase 'duelIntro'). */
export function startDuel(o) {
  const w = o.world, b = w.arena.bounds, D = o.L.duel;
  o._duelDone = true;
  o.phase = 'duelIntro'; o.phaseT = 0;
  const y = b.y + b.h / 2;
  o.ring = { x: b.x + b.w * 0.58, y, r: 360 };
  const champ = D.champion || rng.pick(D.pool);   // Chapter 1 boss stages: one general at random (data/enemies_ch1.js CH1_DUEL_POOL)
  const pw = o.L.power || 1;
  const e = w.spawnEnemy(champ, b.x + b.w - 120, y, { portal: false, hpMul: pw * (GAME_RULES.duelHpMul != null ? GAME_RULES.duelHpMul : DUEL.hpMul) * (o.L.ch1 ? CH1_FOE.hp : (o.L.hpBoost || 1)), dmgMul: pw * DUEL.dmgMul * ch1FoeDmg(o.L) });   // Chapter 1: CH1_FOE
  if (!e) { o.phase = 'clear'; return; }
  e.facing = -1; e.invulnerable = true; e.untargetable = true; e.ignoreCount = true;
  e.stateT = 0.1; e.noSpawnFx = true;
  o.champ = e;
  o.say(`${e.def.th || e.name} ท้าดวล!`);
  w.fx.ring(e.x, e.y, 30, 380, '#ff8a3a', 0.8, 12);
  if (w.game && w.game.audio) w.game.audio.sfx('boss_roar', { vol: 0.7, pitch: 1.2 });
  w.fx.number(e.x, e.y - e.drawH - 60, 0, { text: 'ใครกล้าออกมาดวลกับข้า!', color: '#ffd0a0' });
}

/** (user 2026-11-08: "อย่าให้ตัวที่ดวลเดินออกนอกวง") Keeps a fighter inside the ring drawn on the floor: an ellipse, r wide and r * 0.45 deep. */
function holdInRing(a, R) {
  if (!a || a.dead) return;
  const m = 0.95, dx = a.x - R.x, dy = (a.y - R.y) / 0.45, d = Math.hypot(dx, dy), max = R.r * m;
  if (d <= max) return;
  a.x = R.x + (dx / d) * max; a.y = R.y + (dy / d) * max * 0.45;
}

/** Per tick while a duel phase runs. */
export function duelTick(o, dt) {
  const w = o.world, e = o.champ;
  if (o.phase === 'duelIntro') {
    if (e && !e.dead) { const dx = o.ring.x + 170 - e.x; if (Math.abs(dx) > 10) { e.x += Math.sign(dx) * Math.min(Math.abs(dx), 160 * dt); e.moving = true; } }
    if (o.phaseT > 2.2) openPick(o);
    return;
  }
  if (o.phase !== 'duel') return;
  const d = w.march.duelist;
  if (!e || e.dead || e._killed || e.hp <= 0) return duelWon(o);
  holdInRing(d, o.ring); holdInRing(e, o.ring);
  if (!d || d.downed || d.dead || d.out) return duelLost(o);
  if (o.phaseT >= duelSecs()) return duelTimeUp(o, e, d);
  duelBrain(o, e, d, dt);
}

// ------------------------------------------------------------------ SMARTER CHAMPION (user 2026-10-29: "ปรับเลยให้บอทเก่งขึ้นได้ แต่เลือดเท่านี้พอแล้ว")
//   DODGE    when our duelist winds up a skill / ult (or a melee basic in reach), a `dodge` chance (หลังบ้าน Rules: duelDodge) to hop back
//            and aside (0.28 s, untouchable while it hops); 2.5 s between dodges
//   ENRAGE   below 50% HP once: game/boss_rage.js (hits twice as hard, 1.5 times as tough), speed x1.25, attacks 30% more often, a red aura + "คลั่ง!"
//   COUNTER  hit 3 times within 2 s: raises its guard for 0.5 s (blocks everything) and strikes back if the duelist is near
//            (2.2x its hit, knockback, 0.6 s stun); 6 s between counters
function duelBrain(o, e, d, dt) {
  const w = o.world, B = o.brain || (o.brain = { dodgeCd: 1.5, dodgeT: 0, dx: 0, dy: 0, hits: [], guardT: 0, counterCd: 2, enraged: false, seenAct: null });
  B.dodgeCd -= dt; B.counterCd -= dt;
  // ---- DODGE
  if (B.dodgeT > 0) {
    B.dodgeT -= dt; e.x += B.dx * dt; e.y += B.dy * dt; if (w.clampToArena) w.clampToArena(e);
    if (B.dodgeT <= 0 && !(B.guardT > 0)) e.invulnerable = false;
  } else {
    const a = d.act || {}, near = Math.hypot(d.x - e.x, d.y - e.y);
    const threat = a.on && !a.fired && a !== B.seenAct && (a.slot === 'skill' || a.slot === 'ult' || (a.slot === 'basic' && near < 230 && d.hero && d.hero.attackType === 'melee'));
    if (threat) {
      B.seenAct = a;
      const ch = GAME_RULES.duelDodge != null ? GAME_RULES.duelDodge : 0.45;
      if (B.dodgeCd <= 0 && rng.chance(ch)) {
        B.dodgeCd = 2.5; B.dodgeT = 0.28; e.invulnerable = true;
        const away = e.x >= d.x ? 1 : -1, side = rng.chance(0.5) ? 1 : -1;
        B.dx = away * 620; B.dy = side * 340;
        w.fx.afterimage && e.frames && w.fx.afterimage(e.frames[0], e.x, e.y, { h: e.drawH || 120, flip: e.facing < 0, color: '#ffd27a', dur: 0.3, alpha: 0.35 });
        w.particles.burst('dust', e.x, e.y, 8, { r: 20 });
        w.fx.sticker && w.fx.sticker(e.x, e.y - (e.drawH || 120) - 40, 'หลบ!', '#ffd27a');
      }
    }
    if (!a.on) B.seenAct = null;
  }
  // ---- ENRAGE (once, below half HP)
  if (!B.enraged && e.hp < e.maxHp * 0.5) {
    B.enraged = true; o.enraged = true;
    bossRage(e); e.baseSpeed = (e.baseSpeed || e.speed) * 1.25; e.speed = e.baseSpeed;
    if (e.def && e.def.cooldown) e.def = Object.assign({}, e.def, { cooldown: e.def.cooldown * 0.7 });
    w.fx.sticker && w.fx.sticker(e.x, e.y - (e.drawH || 120) - 60, 'คลั่ง!', '#ff4a3a');
    w.fx.ring(e.x, e.y, 20, 200, '#ff4a3a', 0.7, 12); w.shake && w.shake(6, 0.25);
    if (w.game && w.game.audio) w.game.audio.sfx('boss_roar', { vol: 0.6 });
  }
  if (B.enraged && Math.random() < dt * 8) w.particles.burst('spark', e.x + (Math.random() - 0.5) * 50, e.y - (e.drawH || 120) * Math.random(), 1, { colors: ['#ff4a3a', '#ffb070'], speed: 0.8 });
  // ---- COUNTER (guard then strike back)
  if (B.guardT > 0) {
    B.guardT -= dt;
    if (B.guardT <= 0) {
      e.invulnerable = B.dodgeT > 0;
      if (Math.hypot(d.x - e.x, d.y - e.y) < 260 && !d.dead && !d.downed) {
        dealDamage(w, d, e.dmg() * 2.2, { source: e, kind: 'phys', knockback: 90, stun: 0.6, color: '#ff8a3a' });
        w.fx.sticker && w.fx.sticker(d.x, d.y - (d.height || 100) - 60, 'สวนกลับ!', '#ff8a3a');
        w.shake && w.shake(7, 0.2); if (w.game && w.game.audio) w.game.audio.sfx('hit_heavy', { vol: 0.7, pitch: 0.8 });
      }
    }
  }
}
// ------------------------------------------------------------------ DUEL CLOCK (user 2026-10-30: "การดวลให้มีเวลา 3 นาที เวลาหมดใครเลือดน้อยกว่าหรือทำดาเมจน้อยกว่าแพ้
// ถ้าเป็นของผู้เล่นแพ้จะเสียหัวใจ 1 ดวง ถ้าหัวใจหมดก็ตายทันที"): GAME_RULES.duelTime s (หลังบ้าน Rules), then the lower HP % loses, a tie
// (within 1 %) goes to the bigger damage dealt. Our duelist losing on time loses 1 heart (slot.falls, like a fall); the last heart = OUT now.
// (A KO already costs the heart through Player.setDowned.)
const duelSecs = () => (GAME_RULES.duelTime > 0 ? GAME_RULES.duelTime : 180);
function duelTimeUp(o, e, d) {
  const w = o.world, R = o.ring, hd = d.hp / Math.max(1, d.maxHp), he = e.hp / Math.max(1, e.maxHp);
  const weLose = Math.abs(hd - he) > 0.01 ? hd < he : (o.dmgUs || 0) < (o.dmgFoe || 0);
  w.fx.sticker(R.x, R.y - 340, 'หมดเวลา!', '#ffe08a');
  if (!weLose) { e.ignoreCount = true; e.dead = true; return duelWon(o); }   // the beaten champion leaves the field
  const slot = d.slotData;
  if (slot && !d.isSpirit) {
    slot.falls = (slot.falls || 0) + 1;
    if (slot.falls >= (w.runLives || 2)) d.goOut(w);   // no heart left: out at once
    else w.fx.sticker(d.x, d.y - (d.height || 100) - 90, '-1 หัวใจ', '#ff6a7a');
  }
  duelLost(o);
}

/** The champion took a hit from the duelist: 3 within 2 s -> GUARD + counter. */
function duelHitTaken(o, ev) {
  if (o.phase === 'duel' && o.champ && ev.amount > 0) {   // damage totals for the time-up tie break
    const d = o.world.march.duelist, src = ev.source, mine = src && d && (src === d || src.owner === d);
    if (ev.target === o.champ && mine) o.dmgUs = (o.dmgUs || 0) + ev.amount;
    else if (ev.target === d && src === o.champ) o.dmgFoe = (o.dmgFoe || 0) + ev.amount;
  }
  const B = o.brain, e = o.champ, w = o.world;
  if (!B || !e || ev.target !== e || o.phase !== 'duel' || B.guardT > 0 || B.counterCd > 0) return;
  B.hits = B.hits.filter((t) => w.time - t < 2); B.hits.push(w.time);
  if (B.hits.length >= 3) {
    B.hits = []; B.counterCd = 6; B.guardT = 0.5; e.invulnerable = true;
    w.fx.sticker && w.fx.sticker(e.x, e.y - (e.drawH || 120) - 40, 'ตั้งการ์ด!', '#7ab8ff');
    w.fx.ring(e.x, e.y, 10, 120, '#7ab8ff', 0.5, 8);
  }
}

function openPick(o) {
  const w = o.world;
  o.phase = 'duelPick'; o.phaseT = 0;
  const lead = w.players.find((p) => !p.isBot && !p.downed && !p.dead);
  o.pick = { list: [lead].concat(w.players.filter((p) => p !== lead && !p.downed && !p.dead && !p.out)).filter(Boolean), sel: 0, t: 0, rects: [] };
  w.paused = true;
}

function choose(o, p) {
  const w = o.world, e = o.champ, R = o.ring;
  o.pick = null; w.paused = false;
  o.phase = 'duel'; o.phaseT = 0;
  w.march.duelist = p; w.command = null;
  o.brain = null; o.enraged = false; o.dmgUs = 0; o.dmgFoe = 0;
  if (!o._duelEv) { o._duelEv = true; w.events.on('damage', (ev) => duelHitTaken(o, ev)); }
  e.duelFoe = p; e.invulnerable = false; e.untargetable = false;
  p.x = R.x - 170; p.y = R.y; p.facing = 1;
  e.x = R.x + 170; e.y = R.y; e.facing = -1;
  for (const q of w.players) { const s = holdSpot(o, q); if (s && q !== p) { q.x = s.x; q.y = s.y; q.facing = 1; } }
  w.fx.sticker(R.x, R.y - 260, 'ดวล!', '#ff8a3a');
  w.fx.ring(R.x, R.y, 40, R.r, '#ffd27a', 0.9, 14);
  if (p.say) p.say(p.isBot ? 'ข้าขอรับคำท้า!' : 'มาสิ!', 2);
  if (w.game && w.game.audio) w.game.audio.sfx('level_up', { vol: 0.6, pitch: 0.8 });
}

function endDuel(o) {
  const w = o.world;
  w.march.duelist = null;
  if (o.champ) o.champ.duelFoe = null;
  o.champ = null;
  o.phase = 'clear'; o.phaseT = 0;
}

function duelWon(o) {
  const w = o.world, e = o.champ, d = w.march.duelist, R = o.ring;
  w.fx.sticker(R.x, R.y - 280, 'ชนะการดวล!', '#ffd23f');
  w.particles.burst('confetti', R.x, R.y - 160, 60, { r: 260 });
  if (d && d.say) d.say('ข้าชนะแล้ว!', 2);
  if (w.game && w.game.audio) w.game.audio.sfx('blessing', { vol: 0.7 });
  if (rng.chance(DUEL.captureDuel)) capture(o, e && e.def, 'duel', R.x, R.y - 200);
  else w.fx.number(R.x, R.y - 200, 0, { text: `${(e && e.def && (e.def.th || e.def.name)) || 'ขุนพลศัตรู'}หนีไปได้...`, color: '#e6d4ab' });
  endDuel(o);
}

function duelLost(o) {
  const w = o.world, e = o.champ, d = w.march.duelist, R = o.ring;
  w.fx.sticker(R.x, R.y - 280, 'แพ้การดวล...', '#a8b4c8');
  if (e) w.fx.number(e.x, e.y - e.drawH - 60, 0, { text: 'ฮ่าๆ อ่อนนัก!', color: '#ffd0a0' });
  if (e) { e.ignoreCount = true; e.dead = true; }   // he walks off the field
  if (d && d.downed && d.revive) d.revive(w, null, 0.35);
  endDuel(o);
}

/** Take a defeated enemy prisoner: profile.captives (saved now) + run.captives (results screen). */
/** Take a defeated enemy prisoner. A general we already have / already jailed is ransomed at once (returns false).
 *  Otherwise the world pauses on the CAPTIVE POPUP (ประหาร / รับเข้าทีม, captives.js decideCaptive); onDone runs after the
 *  choice (the boss capture holds the room end until then). Returns true while the popup is open. */
export function capture(o, def, from, x, y, onDone = null) {
  const w = o.world;
  if (!def) return false;
  if (w.run && w.run.test) return false;   // BATTLE TEST (?scene=battletest): no prisoners / ransom - the save stays untouched
  // NO PRISONERS outside the war stories (user 2026-11-01: "ในดันเจี้ยน หรืออะไรก็แล้วแต่ เราจะไม่มีจับเชลย จับบอสกิเลน ได้ยังไง ไปแก้ไข"):
  // only a GENERAL (an enemy drawn from a playable hero, def.bot) can be taken, and never in dungeons, the qilin hunt / raid, dragons or wild beasts
  const L = o.L || {}, lv = String((w.run && w.run.march) || (w.game && w.game.run && w.game.run.march) || '');
  if (!def.bot || L.exd || L.qilinEvent || L.dragonPool || /^(q[te]|exd|wb|dr)/.test(lv)) return false;
  const c = { id: def.bot || def.id, enemy: def.id, name: def.name, th: def.th || def.name, from, at: Date.now() };
  const g = w.game, p = g ? activeProfile(g) : null;
  // (2026-11-01, user: "การจับเชลย ไม่สนใจว่าเรามีตัวนั้นแล้วหรือไม่ จะจับได้ตลอด ตัวซ้ำไม่เป็นไร"): no ransom for a general we already have /
  // already jailed - always the popup; joining gives a COPY (captives.js decideCaptive -> profile.grantCopy)
  w.fx.sticker(x, y, `จับ ${c.th} เป็นเชลย!`, '#7fe0ff');
  if (g && g.audio) g.audio.sfx('level_up', { vol: 0.7, pitch: 1.2 });
  o.captivePop = { c, x, y, t: 0, sel: 1, rects: [], onDone };
  w.paused = true;
  return true;
}

function decide(o, choice) {
  const w = o.world, P = o.captivePop, g = w.game, p = g ? activeProfile(g) : null;
  if (!P || P.t < 0.5) return;
  const c = P.c, fate = decideCaptive(g, p, c, choice);
  if (w.run) (w.run.captives || (w.run.captives = [])).push(c);
  o.captivePop = null; w.paused = false;
  const msg = fate === 'joined' ? [`${c.th} เข้าร่วมทัพแล้ว!${c.copy ? ' (ตัวซ้ำ)' : ''}`, '#b8f07a'] : fate === 'prison' ? [`${c.th} ยังไม่ยอม · ส่งเข้าคุกเชลย`, '#ffcf8a'] : [`ประหาร ${c.th} · +${PERSUADE.execute} Gold Token`, '#ff8a6a'];
  w.fx.sticker(P.x, P.y - 40, msg[0], msg[1]);
  if (g && g.audio) g.audio.sfx(fate === 'executed' ? 'hit_heavy' : fate === 'joined' ? 'blessing' : 'ui_back', { vol: 0.7 });
  if (P.onDone) P.onDone();
}

/** Where a hero waits while the others duel (a line on the left of the ring), or null = no hold. */
export function holdSpot(o, p) {
  if (!o.ring || !(o.phase === 'duelIntro' || o.phase === 'duelPick' || o.phase === 'duel')) return null;
  const w = o.world;
  if (p === w.march.duelist) return null;
  const L0 = w.players.filter((q) => q !== w.march.duelist && !q.out);
  const k = Math.max(0, L0.indexOf(p)), n = Math.max(1, L0.length), b = w.arena.bounds;
  const col = k % 2, row = Math.floor(k / 2), rows = Math.ceil(n / 2);
  return { x: o.ring.x - o.ring.r - 140 - col * 90, y: clamp(o.ring.y + (row - (rows - 1) / 2) * 110, b.y + 50, b.y + b.h - 50), stop: 14 };
}

// ------------------------------------------------------------------ pick screen (screen space, the world is paused)
const CW = 170, CH = 230, GAP = 18;
const PICK_SECS = 15;
export function duelUi(o) {
  // AUTO (user 2026-11-06: "เวลามันดูประลอง แล้วสุ่มได้ตัวหลัก ปุ่มอัตโนมัติมันจะปิด ให้มันกดเปิดเองแล้วสู้ต่อ / เมื่อขึ้นให้จับเชลยหรือประหารจะเลือกจับเชลย
  // ให้เลย โดยปุ่มอัตโนมัติ ยังทำงานอยู่เสมอ"): with AUTO on the popups answer themselves - the prisoner is taken (recruit) after a moment,
  // and a random general walks out to duel (no 15 s wait); a lead duelist is steered by AUTO like the rest of the run.
  if (o.captivePop) {
    if (AUTO.on) { o.captivePop.t += 1 / 60; if (o.captivePop.t > 1.1) decide(o, 'recruit'); return; }
    return popUi(o);
  }
  const P = o.pick;
  if (!P) return;
  if (AUTO.on && P.list.length) { P.t += 1 / 60; if (P.t > 1.4) choose(o, P.list[rng.int(0, P.list.length - 1)]); return; }   // a random general (user 2026-11-09: it always took the same one); the lead may come up too and AUTO keeps fighting
  P.t += 1 / 60;
  const m = input.menuAny ? input.menuAny() : {}, mouse = input.mouse || { x: -1, y: -1 }, click = !!(input.menu('kb1') || {}).click;
  const n = P.list.length, per = Math.min(n, 7);
  if (m.left) P.sel = (P.sel + n - 1) % n;
  if (m.right) P.sel = (P.sel + 1) % n;
  if (m.up) P.sel = Math.max(0, P.sel - per);
  if (m.down) P.sel = Math.min(n - 1, P.sel + per);
  const hit = P.rects.findIndex((r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h);
  if (hit >= 0 && (mouse.x !== P.mx || mouse.y !== P.my)) P.sel = hit;
  P.mx = mouse.x; P.my = mouse.y;
  if (P.t > 0.4 && (m.confirm || (click && hit >= 0))) return choose(o, P.list[click && hit >= 0 ? hit : P.sel]);
  if (P.t >= PICK_SECS && P.list.length) choose(o, P.list[rng.int(0, P.list.length - 1)]);   // 15 s to pick (user 2026-10-29), else a random general
}

// STATUS UNDER THE BARS (user 2026-10-29: "ใส่สถานะผิดปกติไปใต้หลอดด้วย ของเราและของบอท ให้เห็นว่าติดสถานะอะไร"): every active status of a fighter
// (effects.js levels + stun / silence / buffs that block) as small coloured chips with the Thai name, level and seconds left
const ST_TH = { bleed: ['เลือดไหล', '#ff4a5a'], poison: ['พิษ', '#9aff5a'], burn: ['ไฟไหม้', '#ffa04a'], freeze: ['แช่แข็ง', '#a8e8ff'], cold: ['หนาว', '#8fd4ff'],
  wet: ['เปียก', '#5ab0ff'], paralysis: ['อัมพาต', '#ffe04a'], blind: ['ตาบอด', '#c0c0c0'], fear: ['หวาดกลัว', '#ff6a9a'], stun: ['มึนงง', '#ffd23f'], silence: ['ใบ้', '#b07aff'], slow: ['ช้าลง', '#7ab8ff'] };
export function statusList(u, world) {
  const out = [];
  if (!u) return out;
  for (const [id, f] of Object.entries(u.effects || {})) if (f && f.t > 0 && ST_TH[id]) out.push({ id, lvl: f.lvl || 1, t: f.t });
  const st = u.status || {};
  if (st.stun > 0) out.push({ id: 'stun', lvl: 0, t: st.stun });
  if (u._silenceUntil > world.time) out.push({ id: 'silence', lvl: 0, t: u._silenceUntil - world.time });
  if (st.slow && st.slow.t > 0) out.push({ id: 'slow', lvl: 0, t: st.slow.t });
  return out;
}
function drawStatus(ctx, list, x, y, al) {
  let cx = x;
  for (const s of list.slice(0, 6)) {
    const [th, col] = ST_TH[s.id], label = `${th}${s.lvl > 1 ? ' Lv' + s.lvl : ''} ${s.t.toFixed(1)}s`;
    ctx.save(); ctx.font = '800 18px sans-serif'; const w = Math.ceil(ctx.measureText(label).width) + 34; ctx.restore();
    const bx = al === 'left' ? cx : cx - w;
    roundRect(ctx, bx, y, w, 30, 15); ctx.fillStyle = 'rgba(12,8,20,0.88)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(bx + 15, y + 15, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, bx + 26, y + 16, { size: 18, font: 'body', weight: 800, color: '#fff3d8', sw: 0, align: 'left' });
    cx = al === 'left' ? cx + w + 8 : cx - w - 8;
  }
}

export function duelHud(ctx, o) {
  const w = o.world;
  if (o.captivePop) return drawPop(ctx, o);
  if (o.pick) return drawPick(ctx, o);
  if (o.phase !== 'duel' || !o.ring) return;
  // ring on the ground + the two fighters' bars on top
  const R = o.ring, cam = w.camera, c = cam.toScreen(R.x, R.y), rr = R.r * cam.zoom;
  ctx.save();
  ctx.strokeStyle = rgba('#ffd27a', 0.55); ctx.lineWidth = 5; ctx.setLineDash && ctx.setLineDash([18, 12]);
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rr, rr * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash && ctx.setLineDash([]);
  ctx.restore();
  const d = w.march.duelist, e = o.champ;
  if (!d || !e) return;
  if (o.duelUi !== 'old' && assets.has('ui/duel/plate')) return duelHudBronze(ctx, o, d, e);   // DUEL UI design 1 (bronze war plaque), the main duel screen since 2026-10-29
  const bar = (x, k, col, label, al) => {
    roundRect(ctx, x, 120, 520, 30, 15); ctx.fillStyle = 'rgba(12,8,20,0.85)'; ctx.fill();
    roundRect(ctx, al === 'left' ? x + 4 : x + 4 + 512 * (1 - k), 124, 512 * clamp(k, 0, 1), 22, 11); ctx.fillStyle = col; ctx.fill();
    text(ctx, label, al === 'left' ? x + 6 : x + 514, 98, { size: 30, color: '#fff3d8', stroke: '#140a10', sw: 6, align: al });
  };
  bar(W / 2 - 560, d.hp / Math.max(1, d.maxHp), '#5ad06a', heroTh(d), 'left');
  bar(W / 2 + 40, e.hp / Math.max(1, e.maxHp), '#e0402a', e.def.th || e.name, 'right');
  text(ctx, 'VS', W / 2, 134, { size: 46, color: '#ffd23f', stroke: '#3a1404', sw: 8 });
  { const s = Math.max(0, Math.ceil(duelSecs() - (o.phaseT || 0))); text(ctx, Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), W / 2, 184, { size: 28, color: s <= 10 ? '#ff6a5a' : '#ffe8b0', stroke: '#2a0806', sw: 5 }); }
  drawStatus(ctx, statusList(d, w), W / 2 - 560, 160, 'left');
  drawStatus(ctx, statusList(e, w), W / 2 + 560, 160, 'right');
}

function drawPick(ctx, o) {
  const P = o.pick, e = o.champ, k = easeOutBack(clamp(P.t / 0.35, 0, 1));
  ctx.fillStyle = 'rgba(8,4,12,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, 150); ctx.scale(k, k);
  glow(ctx, 0, 0, 420, '#ff8a3a', 0.25);
  text(ctx, `${(e && e.def.th) || 'ขุนพลศัตรู'} ท้าดวล!`, 0, 0, { size: 78, color: '#ffd23f', stroke: '#3a1404', sw: 10 });
  ctx.restore();
  text(ctx, 'เลือกขุนพลที่จะออกไปดวล  ·  การ์ดผู้นำ = สู้เอง (บังคับเอง)  ·  ชนะมีโอกาสจับเป็นเชลย', W / 2, 236, { size: 26, font: 'body', weight: 800, color: '#f3e3c0', stroke: '#140a10', sw: 4 });
  if (e) drawSprite(ctx, e.frames[0], W - 230, 560, { h: 330, flip: true });
  const n = P.list.length, per = Math.min(n, 7), rows = Math.ceil(n / per);
  const x0 = W / 2 - 110 - (per * CW + (per - 1) * GAP) / 2, y0 = 300 + (rows > 1 ? 0 : 80);
  P.rects = [];
  P.list.forEach((p, i) => {
    const cx = x0 + (i % per) * (CW + GAP), cy = y0 + Math.floor(i / per) * (CH + GAP), sel = i === P.sel, lead = !p.isBot;
    P.rects.push({ x: cx, y: cy, w: CW, h: CH });
    if (sel) glow(ctx, cx + CW / 2, cy + CH / 2, 160, '#ffd27a', 0.35);
    roundRect(ctx, cx, cy, CW, CH, 16); ctx.fillStyle = sel ? '#4a2c14' : '#2a1c12'; ctx.fill();
    ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#ffd27a' : lead ? '#e0b060' : '#8a6a3a'; ctx.stroke();
    drawSprite(ctx, `heroes/${p.heroId || (p.hero && p.hero.id)}_0`, cx + CW / 2, cy + 160, { h: 130 * heroDrawScale(p.hero && p.hero.id) });
    text(ctx, heroTh(p), cx + CW / 2, cy + 186, { size: 22, color: '#fff3d8', stroke: '#140a10', sw: 4, maxWidth: CW - 12 });
    const hpK = p.hp / Math.max(1, p.maxHp);
    roundRect(ctx, cx + 16, cy + 204, CW - 32, 10, 5); ctx.fillStyle = '#1a0e0a'; ctx.fill();
    roundRect(ctx, cx + 16, cy + 204, (CW - 32) * clamp(hpK, 0, 1), 10, 5); ctx.fillStyle = hpK > 0.5 ? '#5ad06a' : hpK > 0.25 ? '#e0b040' : '#e0402a'; ctx.fill();
    if (lead) text(ctx, 'สู้เอง', cx + CW / 2, cy + 22, { size: 22, color: '#ffd23f', stroke: '#3a1404', sw: 5 });
  });
  { const left = Math.max(0, PICK_SECS - P.t), cx = W - 230, cy = 620, k = left / PICK_SECS;   // the 15 s countdown ring, under the challenger's feet (user 2026-11-01: it covered the cards)
    ctx.save(); ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(20,10,8,0.85)'; ctx.beginPath(); ctx.arc(cx, cy, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = left < 5 ? '#ff5a3a' : '#ffd27a'; ctx.beginPath(); ctx.arc(cx, cy, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke(); ctx.restore();
    text(ctx, String(Math.ceil(left)), cx, cy + 2, { size: 36, color: left < 5 ? '#ff8a6a' : '#fff3d8', stroke: '#140a10', sw: 5 });
    text(ctx, 'ไม่เลือกภายในเวลา = สุ่มขุนพลให้', cx, cy + 66, { size: 20, font: 'body', weight: 800, color: '#cdbb98', stroke: '#140a10', sw: 3, maxWidth: 400 }); }
  text(ctx, 'คลิกการ์ด หรือ ลูกศร + Enter / Space', W / 2 - 110, H - 60, { size: 22, font: 'body', weight: 800, color: '#cdbb98', sw: 0 });
}

// ------------------------------------------------------------------ captive popup (screen space, the world is paused)
const POP = { w: 980, h: 560 };
function popUi(o) {
  const P = o.captivePop;
  P.t += 1 / 60;
  const m = input.menuAny ? input.menuAny() : {}, mouse = input.mouse || { x: -1, y: -1 }, click = !!(input.menu('kb1') || {}).click;
  if (m.left) P.sel = 0;
  if (m.right) P.sel = 1;
  const hit = P.rects.findIndex((r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h);
  if (hit >= 0 && (mouse.x !== P.mx || mouse.y !== P.my)) P.sel = hit;
  P.mx = mouse.x; P.my = mouse.y;
  if (click && hit >= 0) return decide(o, hit === 0 ? 'execute' : 'recruit');
  if (m.confirm) decide(o, P.sel === 0 ? 'execute' : 'recruit');
}

function drawPop(ctx, o) {
  const P = o.captivePop, c = P.c, k = easeOutBack(clamp(P.t / 0.35, 0, 1));
  ctx.fillStyle = 'rgba(8,4,12,0.7)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
  const x = W / 2 - POP.w / 2, y = H / 2 - POP.h / 2;
  roundRect(ctx, x, y, POP.w, POP.h, 28); ctx.fillStyle = 'rgba(30,18,12,0.96)'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = '#d9b45a'; ctx.stroke();
  glow(ctx, W / 2, y + 60, 300, '#7fe0ff', 0.18);
  text(ctx, 'จับเชลยได้!', W / 2, y + 62, { size: 56, color: '#bff2ff', stroke: '#0a1a24', sw: 8 });
  const def = ALL_ENEMIES[c.enemy] || {}, spr = def.sprite ? def.sprite + '_0' : null;
  if (spr) drawSprite(ctx, spr, x + 200, y + 400, { h: 270, flip: true });
  text(ctx, c.th, x + 200, y + 450, { size: 36, color: '#fff3d8', stroke: '#140a10', sw: 6 });
  text(ctx, c.from === 'boss' ? 'หัวหน้าโจรถูกจับได้' : 'ผู้แพ้การดวล', x + 200, y + 490, { size: 22, font: 'body', weight: 800, color: '#cdbb98', sw: 0 });
  text(ctx, 'จะทำอย่างไรกับเชลยคนนี้?', x + 640, y + 140, { size: 32, color: '#ffe6b0', stroke: '#140a10', sw: 5 });
  const ch = Math.round(persuadeChance(c) * 100);
  const opts = [
    { label: 'ประหาร', sub: `ได้ +${PERSUADE.execute} Gold Token`, col: '#b8281e' },
    { label: 'รับเข้าทีม', sub: `ชักชวนทันที โอกาส ${ch}% · ไม่ยอมจะถูกส่งเข้าคุกเชลย`, col: '#2e9447' },
  ];
  P.rects = [];
  opts.forEach((op, i) => {
    const bx = x + 400, by = y + 200 + i * 150, bw = 500, bh = 120, sel = P.sel === i;
    P.rects.push({ x: bx, y: by, w: bw, h: bh });
    if (sel) glow(ctx, bx + bw / 2, by + bh / 2, 300, i ? '#8aff9a' : '#ff6a4a', 0.3);
    roundRect(ctx, bx, by, bw, bh, 22); ctx.fillStyle = op.col; ctx.fill();
    ctx.lineWidth = sel ? 6 : 3; ctx.strokeStyle = sel ? '#fff3c0' : '#2a1408'; ctx.stroke();
    text(ctx, op.label, bx + bw / 2, by + 44, { size: 42, color: '#fff8e8', stroke: '#2a1408', sw: 6 });
    text(ctx, op.sub, bx + bw / 2, by + 90, { size: 20, font: 'body', weight: 800, color: '#fff0d0', sw: 0, maxWidth: bw - 30 });
  });
  ctx.restore();
}

// ------------------------------------------------------------------ DUEL UI design 1 "bronze war plaque" (TEST, user 2026-10-29: "เอาแบบ 1 แต่ ลองทำทดสอบก่อน")
// art assets/img/ui/duel/plate|vs|timer|banner|chip (assets/src/duel_ui/duel_kit_1.txt, cut from the codex kit); slots measured on the cut pieces
const DK = {
  plate: { w: 1556, h: 320, ring: { x: 180, y: 147, r: 112 }, name: { x: 337, y: 77, w: 913, h: 63 }, bar: { x: 337, y: 170, w: 1090, h: 54 } },
  timer: { w: 248, h: 246, cx: 124, cy: 120, r: 80 },
  chip: { w: 467, h: 152, ring: { x: 76, y: 65, r: 56 }, body: { x: 158, y: 34, w: 290, h: 63 } },
};
const ST_SYM = { bleed: '💧', poison: '☠', burn: '🔥', freeze: '❄', cold: '❄', wet: '💦', paralysis: '⚡', blind: '◌', fear: '!', stun: '★', silence: '✕', slow: '↓' };
function plate(ctx, x, y, wpx, flip, who, k, col, name, portrait) {
  const s = wpx / DK.plate.w, P = DK.plate, X = (px) => (flip ? x + wpx - px * s : x + px * s);
  const bx0 = X(P.bar.x), bx1 = X(P.bar.x + P.bar.w), by = y + P.bar.y * s, bh = P.bar.h * s, bw = Math.abs(bx1 - bx0), kk = clamp(k, 0, 1);
  ctx.save();
  if (flip) { ctx.translate(x + wpx, y); ctx.scale(-1, 1); drawSprite(ctx, 'ui/duel/plate', 0, 0, { w: wpx, h: P.h * s, ax: 0, ay: 0, raw: true }); }
  else drawSprite(ctx, 'ui/duel/plate', x, y, { w: wpx, h: P.h * s, ax: 0, ay: 0, raw: true });
  ctx.restore();
  // HP fill INSIDE the groove (the groove is painted dark in the art, so the fill goes over the frame)
  { const ins = 4, gx = Math.min(bx0, bx1) + ins, gw = bw - ins * 2, fx = flip ? gx + gw * (1 - kk) : gx;
    const g = ctx.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
    ctx.save(); roundRect(ctx, fx, by + ins, gw * kk, bh - ins * 2, (bh - ins * 2) / 2); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(fx + 4, by + ins + 2, Math.max(0, gw * kk - 8), (bh - ins * 2) * 0.28); ctx.restore(); }
  // portrait in the ring
  const rx = X(P.ring.x), ry = y + P.ring.y * s, rr = P.ring.r * s;
  ctx.save(); ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = '#1a1010'; ctx.fillRect(rx - rr, ry - rr, rr * 2, rr * 2); portrait(rx, ry, rr); ctx.restore();
  // name on the red strip + hp numbers on the bar
  const nx = flip ? X(P.name.x) - 18 : X(P.name.x) + 18, ny = y + (P.name.y + P.name.h / 2) * s;
  text(ctx, name, nx, ny, { size: 30, color: '#ffe8b0', stroke: '#2a0806', sw: 5, align: flip ? 'right' : 'left', maxWidth: P.name.w * s - 30 });
  text(ctx, `${Math.max(0, Math.ceil(who.hp))} / ${Math.ceil(who.maxHp)}`, flip ? Math.min(bx0, bx1) + 14 : Math.max(bx0, bx1) - 14, by + bh / 2 + 1,
    { size: 18, font: 'body', weight: 900, color: '#ffffff', stroke: '#140a08', sw: 4, align: flip ? 'left' : 'right' });
}
function chips(ctx, list, x, y, flip) {
  const C = DK.chip, h = 44, s = h / C.h, w = C.w * s;
  list.slice(0, 5).forEach((st, i) => {
    const cx = flip ? x - (i + 1) * (w + 8) : x + i * (w + 8), [th, col] = ST_TH[st.id];
    drawSprite(ctx, 'ui/duel/chip', cx, y, { w, h, ax: 0, ay: 0, raw: true });
    const ix = cx + C.ring.x * s, iy = y + C.ring.y * s;
    glow(ctx, ix, iy, C.ring.r * s * 1.6, col, 0.45); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ix, iy, C.ring.r * s * 0.7, 0, Math.PI * 2); ctx.fill();
    text(ctx, ST_SYM[st.id] || '•', ix, iy + 1, { size: 15, color: '#140a08', sw: 0 });
    text(ctx, `${th}${st.lvl > 1 ? ' ' + st.lvl : ''} ${Math.ceil(st.t)}s`, cx + (C.body.x + C.body.w / 2) * s, iy + 1, { size: 14, font: 'body', weight: 800, color: '#fff3d8', sw: 0, maxWidth: C.body.w * s - 6 });
  });
}
function duelHudBronze(ctx, o, d, e) {
  const w = o.world, PW = 740, top = 18;
  plate(ctx, 26, top, PW, false, d, d.hp / Math.max(1, d.maxHp), ['#7aff6a', '#2a9a34'], heroTh(d), (x, y, r) => heroHead(ctx, d.heroId || (d.hero && d.hero.id), x, y + r * 0.1, r * 1.05));
  plate(ctx, W - 26 - PW, top, PW, true, e, e.hp / Math.max(1, e.maxHp), ['#ff6a5a', '#a01818'], e.def.th || e.name,
    (x, y, r) => { const f = e.frames && e.frames[0]; if (f) drawSprite(ctx, f, x + r * 0.05, y + r * 2.6, { h: r * 4.2, flip: true }); });
  const ph = DK.plate.h * PW / DK.plate.w;
  chips(ctx, statusList(d, w), 26 + 150, top + ph - 4, false);
  chips(ctx, statusList(e, w), W - 26 - 150, top + ph - 4, true);
  // VS medallion + the fight clock under it
  const vw = 210, vh = vw * 442 / 476;
  drawSprite(ctx, 'ui/duel/vs', W / 2 - vw / 2, top - 6, { w: vw, h: vh, ax: 0, ay: 0, raw: true });
  const T = DK.timer, tw = 96, ts = tw / T.w, tx = W / 2 - tw / 2, ty = top + vh - 20;
  drawSprite(ctx, 'ui/duel/timer', tx, ty, { w: tw, h: T.h * ts, ax: 0, ay: 0, raw: true });
  const left = Math.max(0, Math.ceil(duelSecs() - (o.phaseT || 0))), lastSecs = left <= 10;   // the 3-minute duel clock, m:ss (red + pulse in the last 10 s)
  text(ctx, Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'), tx + T.cx * ts, ty + T.cy * ts + 2, { size: (lastSecs ? 26 + Math.sin((o.phaseT || 0) * 10) * 2 : 24), color: lastSecs ? '#ff6a5a' : '#ffe8b0', stroke: '#2a0806', sw: 4 });
  // DUEL banner at the bottom
  const bw = 400, bh = bw * 215 / 1006;
  drawSprite(ctx, 'ui/duel/banner', W / 2 - bw / 2, H - bh - 200, { w: bw, h: bh, ax: 0, ay: 0, raw: true });   // above the line cards
}
/** hud.js: the bronze duel UI owns the top corners while a duel is on (no F1-F4 orders / minimap under the plates). */
export function duelOwnsTop(world) { const o = world && world.objective; return !!(o && o.duelUi !== 'old' && o.type === 'march' && (o.phase === 'duel' || o.phase === 'duelIntro')); }
