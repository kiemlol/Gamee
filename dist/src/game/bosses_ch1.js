// CHAPTER 1 BOSSES (user 2026-10-25: "ด่าน 30 กำหนดให้ เตียวก๊กเป็นบอส / ด่านที่ 20 เตียวโป้เป็นบอส / ด่านที่ 10 เตียวเหลียงเป็นบอส").
// The three Zhang brothers fight with their own hero art (data/enemies_ch1.js CH1_BOSSES) and boss kits put together from
// moves that already exist (bosses.js merges this after every other kit):
//   ch1_zhangliang  archer   ARROW VOLLEY (fan of real arrows, below) + RAIN OF ARROWS (the phoenix sky shower) + call archers
//   ch1_zhangbao    sword    great-sword SLAM + CHARGE (Xu Zhu's kit) + SWORD STORM spin (the panda spin) + call bandits
//   ch1_zhangjiao   sorcerer LIGHTNING strikes (griffin) + homing THUNDER ORBS (qilin) + call bandits
// Must NOT import enemy.js.
import { sfx, rayToBounds, setLine } from './enemy_ai.js';
import { koiPrison } from './enemy_fish.js';
import { whaleThunderfall, whaleTsunami, whaleChainstorm } from './enemy_whale.js';
import { jellyConstellation, jellyGalaxy, jellyAbyss, jellySupernova } from './enemy_jelly.js';
import { bearHurl, crocPrison, craneBlades, catPrism, sabFangs } from './enemy_nb.js';   // user 2026-11-08
import { foxFireRain, foxSpirits, foxFan, foxBlink, foxSweep, foxNear, bullCharge, bullStomp, bullAxe, bullChop, bullFissure, bullRoar, bearSpin, bearLeap, bearSwing, bearHoney, wolfSlash, wolfThrust, wolfLunge, wolfSweep, crocStorm, crocSpear, crocBite, crocGeyser, turtleShell, turtleSpin, turtleSlam, turtleMace, turtleSpit, nbSwing, deerVolley, deerRainbow, deerFan, deerHop, owlDark, owlStars, owlFeathers, owlSwoop, yakHammer, yakStorm, yakStomp, yakZap, craneFlurry, craneDance, craneLotus, catBelly, catSlash, catPounce, catYarn, gorThrow, gorHurl, gorRoll, gorLeap, gorBeat, iceAxes, iceSpikes, iceNova, iceShards, coonSmoke, coonCrit, coonBombs, coonTail, panRush, panHaste, panWarp, panChain, panUpdate, ramSpin, ramBeams, ramOrbs, ramBell, hawkRain, hawkBarrage, hawkSpiral, hawkGust, tigerFire, tigerLava, tigerPounce, tigerClaw, sabAxes, sabRam, sabCleave, sabRoar, frogBubbles, frogSpears, frogTongue, frogHop, yinChop, yinWaves, yinWall, yinBurst, warRage, warChase, warWhirl, warCross, warUpdate, apeThunder, apeFlame, apePillar, apeFlurry, jadeLeaves, jadeBundle, jadeStaff, jadeSteps } from './enemy_nb.js';
import { CLONE, pandaClones, pandaSplit, pandaClonesVanish } from './enemy_panda.js';
import { inEvent } from './boss_signatures.js';

const pick = (kit, id) => kit && kit.attacks.find((a) => a.id === id);

/** Fan of arrows at the target (telegraph lines, then real arrows - not the griffin's feathers). */
function ylVolley(w, e, t) {
  const F = e.def.attacks.volley, n = F.n + (e.phase === 2 ? 2 : 0), spread = F.spread;
  e.aimAngle = e.angleTo(t); e.faceAngle(e.aimAngle);
  const ang = (i, base) => base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
  const lenAt = (x, y, a) => Math.min(F.len, rayToBounds(w, x, y, a, 0) + 40);
  const tels = [];
  for (let i = 0; i < n; i++) {
    const a = ang(i, e.aimAngle), tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 18, F.time, { alpha: 0.8 });
    setLine(tel, e.x, e.y, a, lenAt(e.x, e.y, a)); tels.push(tel);
  }
  sfx(w, 'arrow', e.x, { vol: 0.6, pitch: 0.9 });
  e.startAction({ windup: F.time, tels, pose: 2, light: '#ffe08a', active: 0.2, recover: 0.5,
    windupTick(w2, en, dt, k) {
      if (k < 0.5 && en.target) { en.aimAngle = en.angleTo(en.target); en.faceAngle(en.aimAngle); }
      for (let i = 0; i < n; i++) { const a = ang(i, en.aimAngle); setLine(tels[i], en.x, en.y, a, lenAt(en.x, en.y, a)); }
    },
    strike(w2, en) {
      for (let i = 0; i < n; i++) {
        const a = ang(i, en.aimAngle);
        w2.spawnProjectile({ x: en.x + Math.cos(a) * 40, y: en.y + Math.sin(a) * 16, angle: a, speed: F.speed, dmg: en.dmg(F.dmg), team: 'enemy', source: en,
          draw: 'arrow', color: '#ffe08a', glow: 40, radius: 12, life: lenAt(en.x, en.y, a) / F.speed, z: en.drawH * 0.45, knockback: 60, kind: 'phys' });
      }
      sfx(w2, 'arrow', en.x, { vol: 0.8, pitch: 1.1 });
    } });
}

/** Called once from bosses.js after every kit is merged: the three brothers borrow the moves above. */
/** DRAGON STAGE boss (data/enemies_dragon.js dr_boss): the Cinder Drake's sweeping BREATH + TAIL swipe, the storm griffin's
 *  LIGHTNING strikes and a roar that calls dragon monsters (Xu Zhu's horn with a dragon pool). */
function addDragonKit(KITS) {
  const cd = KITS.cinder_drake, sg = KITS.storm_griffin, xz = KITS.yt_xuzhu;
  KITS.dr_boss = {
    aura: 'fire',
    attacks: [pick(cd, 'breath'), pick(cd, 'tail'), pick(sg, 'lightning'), pick(xz, 'horn')].filter(Boolean),
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#7affb0'); w.fx.flashScreen('#c8ffe0', 0.3, 0.3); },
  };
  // bosses 2-5 (picked at random per fight): tail + summon roar + their own borrowed moves (data/enemies_dragon.js DRAGON_BORROW)
  const ql = KITS.thunder_qilin, yk = KITS.yeti_king, base = [pick(cd, 'tail'), pick(xz, 'horn')];
  const mk = (moves, col, flash) => ({ aura: 'fire', attacks: moves.concat(base).filter(Boolean),
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, col); w.fx.flashScreen(flash, 0.3, 0.3); } });
  KITS.dr_boss2 = mk([pick(cd, 'breath'), pick(cd, 'meteors')], '#ffb04a', '#ffd0a0');
  KITS.dr_boss3 = mk([pick(cd, 'breath'), pick(ql, 'orbs')], '#7ac8ff', '#c8e8ff');
  KITS.dr_boss4 = mk([pick(xz, 'slam'), pick(xz, 'charge')], '#ffcc33', '#fff0b0');
  KITS.dr_boss5 = mk([pick(yk, 'breath'), pick(yk, 'snowballs')], '#bfe8ff', '#e8f6ff');
}

/** QILIN STAGE bosses (data/enemies_qilin.js): the Thunder Qilin's stomp + zig-zag charge + a roar that calls qilin minions (Xu Zhu's horn
 *  with a qilin pool), plus each colour's own element borrowed from the other bosses. */
function addQilinKit(KITS) {
  const tq = KITS.thunder_qilin, cd = KITS.cinder_drake, sg = KITS.storm_griffin, ph = KITS.vermilion_phoenix, yk = KITS.yeti_king, xz = KITS.yt_xuzhu;
  const base = [pick(tq, 'stomp'), pick(tq, 'zigzag'), pick(xz, 'horn')];
  const mk = (moves, col, flash) => ({ aura: 'spark', attacks: moves.concat(base).filter(Boolean),
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, col); w.fx.flashScreen(flash, 0.3, 0.3); } });
  KITS.ql_jade = mk([pick(tq, 'orbs')], '#7affb0', '#c8ffe0');
  KITS.ql_gold = mk([pick(cd, 'breath')], '#ffd04a', '#fff0b0');
  KITS.ql_azure = mk([pick(sg, 'lightning')], '#7ac8ff', '#c8e8ff');
  KITS.ql_crimson = mk([pick(ph, 'embers')], '#ff7a4a', '#ffd0a0');
  KITS.ql_silver = mk([pick(yk, 'snowballs')], '#bfe8ff', '#e8f6ff');
  KITS.ql_star = mk([pick(sg, 'lightning'), pick(tq, 'orbs')], '#c88aff', '#e8d0ff');
}

/** WILD ALPHA bosses (data/enemies_wild.js WILD_ALPHAS): natural animals, no elements - Xu Zhu's CHARGE, his ground SLAM as the maul and
 *  his HORN as a roar that calls 2-3 normal wild beasts (def.attacks.horn.pool); a dust aura instead of embers. */
function addWildKit(KITS) {
  const xz = KITS.yt_xuzhu;
  for (const id of ['wa_boar', 'wa_tiger', 'wa_wolf', 'wa_bear', 'wa_panther'])
    KITS[id] = { aura: 'dust', attacks: [pick(xz, 'slam'), pick(xz, 'charge'), pick(xz, 'horn')].filter(Boolean),
      phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffd8a0'); } };
}

export function addCh1Kits(KITS) {
  addDragonKit(KITS);
  addQilinKit(KITS);
  addWildKit(KITS);
  const xz = KITS.yt_xuzhu, sg = KITS.storm_griffin, ph = KITS.vermilion_phoenix, ql = KITS.thunder_qilin, pd = KITS.panda_sage;
  const horn = pick(xz, 'horn');
  KITS.ch1_zhangliang = {
    aura: 'fire',
    attacks: [
      { id: 'volley', weight: (w, e, d) => (d > 180 ? 3.2 : 1.4), start: ylVolley },
      Object.assign({}, pick(ph, 'embers'), { id: 'embers' }),
      horn,
    ],
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffd23f'); },
  };
  KITS.ch1_zhangbao = {
    aura: 'fire',
    attacks: [pick(xz, 'slam'), pick(xz, 'charge'), pick(pd, 'spin'), horn],
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffd23f'); },
  };
  KITS.ch1_zhangjiao = {
    aura: 'fire',
    attacks: [pick(sg, 'lightning'), pick(ql, 'orbs'), horn],
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffe45a'); w.fx.flashScreen('#fff3a0', 0.3, 0.3); },
  };
  // CHAPTER 2 bosses (data/enemies_zs2.js ZS2_BOSSES): the same proven moves, each with its own minions (def.attacks.horn.pool)
  const sticker = (c) => function (w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, c); };
  // the PANDA EVENT boss: the old panda sage kit + teapot rain + the war drum that calls the panda army (def.attacks in data/enemies.js)
  const pdEmbers = Object.assign({}, pick(ph, 'embers'), { id: 'embers' });
  // + the split into 3 copies, event fights only (game/enemy_panda.js); a copy has his moves, never the drum or the split
  KITS.ev_panda = Object.assign({}, pd, { attacks: pd.attacks.concat([pdEmbers, horn, { id: 'split', weight: (w, e) => (e.mem.cloneCd <= 0 && inEvent(w) && !pandaClones(w).length ? 900 : 0), start: pandaSplit }]),
    update(w, e, dt) { if (pd.update) pd.update(w, e, dt); const m = e.mem; if (m.cloneCd == null) m.cloneCd = CLONE.first; m.cloneCd -= dt; },
    death(w, e) { if (pd.death) pd.death(w, e); pandaClonesVanish(w); } });
  KITS.ev_panda_clone = Object.assign({}, pd, { attacks: pd.attacks.concat([pdEmbers]) });
  // the FISH EVENT boss: the old koi kit + the WATER PRISON (game/enemy_fish.js), the first one soon after the fight starts
  const lk = KITS.lotus_koi;
  if (lk) KITS.ev_koi = Object.assign({}, lk, { attacks: lk.attacks.concat([{ id: 'prison', weight: (w, e) => (e.mem.prisonCd <= 0 ? 8 : 0), start: koiPrison }]),
    update(w, e, dt) { if (lk.update) lk.update(w, e, dt); const m = e.mem; if (m.prisonCd == null) m.prisonCd = 5; m.prisonCd -= dt; } });
  // the JELLY boss: the old star jelly kit + the starry sea moves (game/enemy_jelly.js); the supernova in phase 2 only
  const sj = KITS.star_jelly;
  if (sj) KITS.ev_jelly = Object.assign({}, sj, { attacks: sj.attacks.concat([{ id: 'constellation', weight: (w, e) => (e.mem.consCd <= 0 ? 7 : 0), start: jellyConstellation }, { id: 'galaxy', weight: (w, e) => (e.mem.galaxyCd <= 0 ? 7 : 0), start: jellyGalaxy }, { id: 'abyss', weight: (w, e) => (e.mem.abyssCd <= 0 ? 6 : 0), start: jellyAbyss }, { id: 'supernova', weight: (w, e) => (e.phase === 2 && e.mem.novaCd <= 0 ? 20 : 0), start: jellySupernova }]),
    update(w, e, dt) { if (sj.update) sj.update(w, e, dt); const m = e.mem; if (m.consCd == null) { m.consCd = 4; m.galaxyCd = 9; m.abyssCd = 14; m.novaCd = 3; } m.consCd -= dt; m.galaxyCd -= dt; m.abyssCd -= dt; m.novaCd -= dt; } });
  // the WHALE EVENT boss: the old cloud whale kit + lightning and water moves (game/enemy_whale.js)
  const cw = KITS.cloud_whale;
  if (cw) KITS.ev_whale = Object.assign({}, cw, { attacks: cw.attacks.concat([{ id: 'thunderfall', weight: (w, e) => (e.mem.thunderCd <= 0 ? 7 : 0), start: whaleThunderfall }, { id: 'tsunami', weight: (w, e) => (e.mem.tsunamiCd <= 0 ? 6 : 0), start: whaleTsunami }, { id: 'chainstorm', weight: (w, e) => (e.mem.chainCd <= 0 ? 6 : 0), start: whaleChainstorm }]),
    update(w, e, dt) { if (cw.update) cw.update(w, e, dt); const m = e.mem; if (m.thunderCd == null) { m.thunderCd = 4; m.tsunamiCd = 8; m.chainCd = 12; } m.thunderCd -= dt; m.tsunamiCd -= dt; m.chainCd -= dt; } });
  // THE NEW BOSSES (data/enemies_nb.js, game/enemy_nb.js). The fox: the user's fire ball move in two looks, the first one soon after the fight starts
  KITS.nb_1 = { aura: 'fire', attacks: [{ id: 'firerain', weight: (w, e) => (e.mem.rainCd <= 0 ? 9 : 0), start: foxFireRain }, { id: 'spirits', weight: (w, e) => (e.mem.spiritCd <= 0 ? 8 : 0), start: foxSpirits }, { id: 'blink', weight: (w, e) => (e.mem.blinkCd <= 0 ? 3 : 0), start: foxBlink }, { id: 'sweep', weight: (w, e) => (e.mem.sweepCd <= 0 && foxNear(w, e, e.def.attacks.sweep.near) ? 7 : 0), start: foxSweep }, { id: 'fan', weight: () => 4, start: foxFan }],
    update(w, e, dt) { const m = e.mem; if (m.rainCd == null) { m.rainCd = 3; m.spiritCd = 9; m.blinkCd = 6; m.sweepCd = 2; } m.rainCd -= dt; m.spiritCd -= dt; m.blinkCd -= dt; m.sweepCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ff9a3a'); w.fx.flashScreen('#ff9a3a', 0.25, 0.3); } };
  // The buffalo: the user's rainbow charge + the leap that splits the ground
  KITS.nb_2 = { aura: 'fire', attacks: [{ id: 'charge', weight: (w, e) => (e.mem.chargeCd <= 0 ? 9 : 0), start: bullCharge }, { id: 'stomp', weight: (w, e) => (e.mem.stompCd <= 0 ? 9 : 0), start: bullStomp }, { id: 'axe', weight: (w, e) => (e.mem.axeCd <= 0 ? 8 : 0), start: bullAxe }, { id: 'roar', weight: (w, e) => (e.mem.roarCd <= 0 && foxNear(w, e, e.def.attacks.roar.r) ? 5 : 0), start: bullRoar }, { id: 'chop', weight: (w, e) => (e.mem.chopCd <= 0 && foxNear(w, e, e.def.attacks.chop.near) ? 7 : 0), start: bullChop }, { id: 'fissure', weight: () => 4, start: bullFissure }],
    update(w, e, dt) { const m = e.mem; if (m.chargeCd == null) { m.chargeCd = 3; m.stompCd = 8; m.axeCd = 5.5; m.roarCd = 12; m.chopCd = 2; } m.axeCd -= dt; m.chargeCd -= dt; m.stompCd -= dt; m.roarCd -= dt; m.chopCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffe14d'); w.fx.flashScreen('#ffe14d', 0.2, 0.3); } };
  // The bear: the user's spin (takes far less damage while spinning) + the leap with the club
  KITS.nb_3 = { aura: 'spark', attacks: [{ id: 'spin', weight: (w, e) => (e.mem.spinCd <= 0 ? 9 : 0), start: bearSpin }, { id: 'leap', weight: (w, e) => (e.mem.leapCd <= 0 ? 9 : 0), start: bearLeap }, { id: 'swing', weight: (w, e) => (e.mem.swingCd <= 0 && foxNear(w, e, e.def.attacks.swing.near) ? 7 : 0), start: bearSwing }, { id: 'honey', weight: (w, e) => (e.mem.honeyCd <= 0 ? 5 : 0), start: bearHoney }, { id: 'hurl', weight: (w, e) => (e.mem.hurlCd <= 0 ? 9 : 0), start: bearHurl }],
    update(w, e, dt) { const m = e.mem; if (m.spinCd == null) { m.spinCd = 7; m.leapCd = 3; m.swingCd = 1; m.honeyCd = 5; m.hurlCd = 6; } m.spinCd -= dt; m.leapCd -= dt; m.swingCd -= dt; m.honeyCd -= dt; m.hurlCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#a8f070'); w.fx.flashScreen('#a8f070', 0.2, 0.3); } };
  // The silver wolf: the user's blue slashes in many directions + the rapid thrusts of light
  KITS.nb_5 = { aura: 'spark', attacks: [{ id: 'slash', weight: (w, e) => (e.mem.slashCd <= 0 ? 9 : 0), start: wolfSlash }, { id: 'thrust', weight: (w, e) => (e.mem.thrustCd <= 0 ? 9 : 0), start: wolfThrust }, { id: 'sweep', weight: (w, e) => (e.mem.sweepCd <= 0 && foxNear(w, e, e.def.attacks.sweep.near) ? 7 : 0), start: wolfSweep }, { id: 'lunge', weight: (w, e) => (e.mem.lungeCd <= 0 ? 5 : 0), start: wolfLunge }],
    update(w, e, dt) { const m = e.mem; if (m.slashCd == null) { m.slashCd = 3; m.thrustCd = 8; m.sweepCd = 1; m.lungeCd = 5; } m.slashCd -= dt; m.thrustCd -= dt; m.sweepCd -= dt; m.lungeCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#5fb4ff'); w.fx.flashScreen('#5fb4ff', 0.2, 0.3); } };
  // The crocodile: the user's water storm + the water prison + the green and blue spear
  KITS.nb_10 = { aura: 'frost', attacks: [{ id: 'storm', weight: (w, e) => (e.mem.stormCd <= 0 ? 9 : 0), start: crocStorm }, { id: 'prison', weight: (w, e) => (e.mem.prisonCd <= 0 ? 9 : 0), start: crocPrison }, { id: 'spear', weight: (w, e) => (e.mem.spearCd <= 0 ? 8 : 0), start: crocSpear }, { id: 'bite', weight: (w, e) => (e.mem.biteCd <= 0 && foxNear(w, e, e.def.attacks.bite.near) ? 7 : 0), start: crocBite }, { id: 'geyser', weight: (w, e) => (e.mem.geyserCd <= 0 ? 5 : 0), start: crocGeyser }],
    update(w, e, dt) { const m = e.mem; if (m.stormCd == null) { m.stormCd = 3; m.spearCd = 7; m.prisonCd = 11; m.biteCd = 1; m.geyserCd = 5; } m.stormCd -= dt; m.spearCd -= dt; m.prisonCd -= dt; m.biteCd -= dt; m.geyserCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#39d6e0'); w.fx.flashScreen('#39d6e0', 0.2, 0.3); } };
  // The turtle: the user's shell armour (reflects physical damage) + the spinning charge + the shell slam with its bubbles
  KITS.nb_12 = { aura: 'spark', attacks: [{ id: 'shell', weight: (w, e) => (e.mem.shellCd <= 0 ? 12 : 0), start: turtleShell }, { id: 'spin', weight: (w, e) => (e.mem.tSpinCd <= 0 ? 9 : 0), start: turtleSpin }, { id: 'slam', weight: (w, e) => (e.mem.slamCd <= 0 ? 9 : 0), start: turtleSlam }, { id: 'mace', weight: (w, e) => (e.mem.maceCd <= 0 && foxNear(w, e, e.def.attacks.mace.near) ? 7 : 0), start: turtleMace }, { id: 'spit', weight: () => 4, start: turtleSpit }],
    update(w, e, dt) { const m = e.mem; if (m.shellCd == null) { m.shellCd = 2; m.tSpinCd = 6; m.slamCd = 10; m.maceCd = 1; } m.shellCd -= dt; m.tSpinCd -= dt; m.slamCd -= dt; m.maceCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#5fe07a'); w.fx.flashScreen('#5fe07a', 0.2, 0.3); } };
  // The deer: the user's arrows of many colours everywhere + the charged rainbow arrow that hunts one hero
  KITS.nb_13 = { aura: 'spark', attacks: [{ id: 'volley', weight: (w, e) => (e.mem.volleyCd <= 0 ? 9 : 0), start: deerVolley }, { id: 'rainbow', weight: (w, e) => (e.mem.rainbowCd <= 0 ? 10 : 0), start: deerRainbow }, { id: 'hop', weight: (w, e) => (e.mem.hopCd <= 0 && foxNear(w, e, e.def.attacks.hop.near) ? 9 : 0), start: deerHop }, { id: 'fan', weight: (w, e) => (e.mem.fanCd <= 0 ? 7 : 0), start: deerFan }],
    update(w, e, dt) { const m = e.mem; if (m.volleyCd == null) { m.volleyCd = 3; m.rainbowCd = 8; m.hopCd = 1; m.fanCd = 1; } m.volleyCd -= dt; m.rainbowCd -= dt; m.hopCd -= dt; m.fanCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffd23f'); w.fx.flashScreen('#ffd23f', 0.2, 0.3); } };
  // The owl: the user's darkness that blinds everyone + the moon's glowing stars
  KITS.nb_14 = { aura: 'spark', attacks: [{ id: 'dark', weight: (w, e) => (e.mem.darkCd <= 0 ? 10 : 0), start: owlDark }, { id: 'stars', weight: (w, e) => (e.mem.starsCd <= 0 ? 9 : 0), start: owlStars }, { id: 'swoop', weight: (w, e) => (e.mem.swoopCd <= 0 ? 6 : 0), start: owlSwoop }, { id: 'feathers', weight: (w, e) => (e.mem.featherCd <= 0 ? 7 : 0), start: owlFeathers }],
    update(w, e, dt) { const m = e.mem; if (m.darkCd == null) { m.darkCd = 9; m.starsCd = 3; m.swoopCd = 6; m.featherCd = 1; } m.darkCd -= dt; m.starsCd -= dt; m.swoopCd -= dt; m.featherCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#8fa8ff'); w.fx.flashScreen('#8fa8ff', 0.2, 0.3); } };
  // The yak: the user's thunder hammer + the rain of lightning
  KITS.nb_26 = { aura: 'spark', attacks: [{ id: 'hammer', weight: (w, e) => (e.mem.hammerCd <= 0 ? 9 : 0), start: yakHammer }, { id: 'storm', weight: (w, e) => (e.mem.stormCd <= 0 ? 10 : 0), start: yakStorm }, { id: 'stomp', weight: (w, e) => (e.mem.stompCd <= 0 && foxNear(w, e, e.def.attacks.stomp.near) ? 7 : 0), start: yakStomp }, { id: 'zap', weight: (w, e) => (e.mem.zapCd <= 0 ? 6 : 0), start: yakZap }],
    update(w, e, dt) { const m = e.mem; if (m.hammerCd == null) { m.hammerCd = 3; m.stormCd = 8; m.stompCd = 1; m.zapCd = 2; } m.hammerCd -= dt; m.stormCd -= dt; m.stompCd -= dt; m.zapCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#7fd8ff'); w.fx.flashScreen('#7fd8ff', 0.2, 0.3); } };
  // The crane: the user's sword thrusts in every direction; fights up close, fast and hard
  KITS.nb_28 = { aura: 'spark', attacks: [{ id: 'flurry', weight: (w, e) => (e.mem.flurryCd <= 0 ? 10 : 0), start: craneFlurry }, { id: 'dance', weight: (w, e) => (e.mem.danceCd <= 0 ? 8 : 0), start: craneDance }, { id: 'lotus', weight: (w, e) => (e.mem.lotusCd <= 0 ? 7 : 0), start: craneLotus }, { id: 'blades', weight: (w, e) => (e.mem.bladesCd <= 0 ? 9 : 0), start: craneBlades }],
    update(w, e, dt) { const m = e.mem; if (m.flurryCd == null) { m.flurryCd = 2; m.danceCd = 5; m.lotusCd = 7; m.bladesCd = 4; } m.flurryCd -= dt; m.danceCd -= dt; m.lotusCd -= dt; m.bladesCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#7fffc0'); w.fx.flashScreen('#7fffc0', 0.2, 0.3); } };
  // The cat: the user's belly charge + the slashes of many colours all around it
  KITS.nb_29 = { aura: 'spark', attacks: [{ id: 'belly', weight: (w, e) => (e.mem.bellyCd <= 0 ? 10 : 0), start: catBelly }, { id: 'slash', weight: (w, e) => (e.mem.slashCd <= 0 ? 9 : 0), start: catSlash }, { id: 'pounce', weight: (w, e) => (e.mem.pounceCd <= 0 && foxNear(w, e, e.def.attacks.pounce.near) ? 7 : 0), start: catPounce }, { id: 'yarn', weight: (w, e) => (e.mem.yarnCd <= 0 ? 6 : 0), start: catYarn }, { id: 'prism', weight: (w, e) => (e.mem.prismCd <= 0 ? 9 : 0), start: catPrism }],
    update(w, e, dt) { const m = e.mem; if (m.bellyCd == null) { m.bellyCd = 3; m.slashCd = 7; m.pounceCd = 5; m.yarnCd = 9; m.prismCd = 6; } m.bellyCd -= dt; m.slashCd -= dt; m.pounceCd -= dt; m.yarnCd -= dt; m.prismCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffb347'); w.fx.flashScreen('#ffb347', 0.2, 0.3); } };
  // The gorilla: the user's big glowing rocks (thrown, hurled, rolled) + the leap and smash
  KITS.nb_39 = { aura: 'spark', attacks: [{ id: 'throw', weight: (w, e) => (e.mem.throwCd <= 0 ? 9 : 0), start: gorThrow }, { id: 'hurl', weight: (w, e) => (e.mem.hurlCd <= 0 ? 10 : 0), start: gorHurl }, { id: 'roll', weight: (w, e) => (e.mem.rollCd <= 0 ? 8 : 0), start: gorRoll }, { id: 'leap', weight: (w, e) => (e.mem.leapCd <= 0 ? 9 : 0), start: gorLeap }, { id: 'beat', weight: (w, e) => (e.mem.beatCd <= 0 && foxNear(w, e, e.def.attacks.beat.near) ? 7 : 0), start: gorBeat }],
    update(w, e, dt) { const m = e.mem; if (m.throwCd == null) { m.throwCd = 2; m.leapCd = 6; m.rollCd = 9; m.hurlCd = 12; m.beatCd = 3; } m.throwCd -= dt; m.hurlCd -= dt; m.rollCd -= dt; m.leapCd -= dt; m.beatCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffc23f'); w.fx.flashScreen('#ffc23f', 0.2, 0.3); } };
  // The ice bear: the user's glowing axes thrown everywhere + the ice spears out of the ground
  KITS.nb_52 = { aura: 'frost', attacks: [{ id: 'axes', weight: (w, e) => (e.mem.axesCd <= 0 ? 9 : 0), start: iceAxes }, { id: 'spikes', weight: (w, e) => (e.mem.spikesCd <= 0 ? 9 : 0), start: iceSpikes }, { id: 'nova', weight: (w, e) => (e.mem.novaCd <= 0 && foxNear(w, e, e.def.attacks.nova.near) ? 7 : 0), start: iceNova }, { id: 'shards', weight: (w, e) => (e.mem.shardsCd <= 0 ? 6 : 0), start: iceShards }],
    update(w, e, dt) { const m = e.mem; if (m.axesCd == null) { m.axesCd = 3; m.spikesCd = 7; m.novaCd = 2; m.shardsCd = 5; } m.axesCd -= dt; m.spikesCd -= dt; m.novaCd -= dt; m.shardsCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#a8e4ff'); w.fx.flashScreen('#a8e4ff', 0.2, 0.3); } };
  // The raccoon: the user's wide poison smoke + fast critical cuts
  KITS.nb_55 = { aura: 'spark', attacks: [{ id: 'smoke', weight: (w, e) => (e.mem.smokeCd <= 0 ? 9 : 0), start: coonSmoke }, { id: 'crit', weight: (w, e) => (e.mem.critCd <= 0 ? 9 : 0), start: coonCrit }, { id: 'bombs', weight: (w, e) => (e.mem.bombsCd <= 0 ? 6 : 0), start: coonBombs }, { id: 'tail', weight: (w, e) => (e.mem.tailCd <= 0 && foxNear(w, e, e.def.attacks.tail.near) ? 7 : 0), start: coonTail }],
    update(w, e, dt) { const m = e.mem; if (m.smokeCd == null) { m.smokeCd = 2; m.critCd = 4; m.bombsCd = 7; m.tailCd = 3; } m.smokeCd -= dt; m.critCd -= dt; m.bombsCd -= dt; m.tailCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#7dff5a'); w.fx.flashScreen('#3fbf5a', 0.2, 0.3); } };
  // The panther: the user's running critical cuts, speed buff and warp behind a hero
  KITS.nb_61 = { aura: 'spark', attacks: [{ id: 'haste', weight: (w, e) => (e.mem.hasteCd <= 0 && !(e.mem.hasteT > 0) ? 12 : 0), start: panHaste }, { id: 'rush', weight: (w, e) => (e.mem.rushCd <= 0 ? 9 : 0), start: panRush }, { id: 'warp', weight: (w, e) => (e.mem.warpCd <= 0 ? 8 : 0), start: panWarp }, { id: 'chain', weight: (w, e) => (e.mem.chainCd <= 0 ? 6 : 0), start: panChain }],
    update(w, e, dt) { const m = e.mem; if (m.rushCd == null) { m.rushCd = 1.5; m.hasteCd = 3; m.warpCd = 5; m.chainCd = 8; } panUpdate(w, e, dt); },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#a56bff'); w.fx.flashScreen('#5a2fa0', 0.2, 0.3); } };
  // The ram: the user's spinning yellow lightning, golden beams all around and balls of light
  KITS.nb_64 = { aura: 'spark', attacks: [{ id: 'spin', weight: (w, e) => (e.mem.spinCd <= 0 ? 9 : 0), start: ramSpin }, { id: 'beams', weight: (w, e) => (e.mem.beamsCd <= 0 ? 9 : 0), start: ramBeams }, { id: 'orbs', weight: (w, e) => (e.mem.orbsCd <= 0 ? 8 : 0), start: ramOrbs }, { id: 'bell', weight: (w, e) => (e.mem.bellCd <= 0 && foxNear(w, e, e.def.attacks.bell.near) ? 7 : 0), start: ramBell }],
    update(w, e, dt) { const m = e.mem; if (m.spinCd == null) { m.spinCd = 7; m.beamsCd = 3; m.orbsCd = 5; m.bellCd = 2; } m.spinCd -= dt; m.beamsCd -= dt; m.orbsCd -= dt; m.bellCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffd21e'); w.fx.flashScreen('#ffd21e', 0.2, 0.3); } };
  // The hawk: the user's arrows thrown everywhere in every colour, shot again and again
  KITS.nb_66 = { aura: 'spark', attacks: [{ id: 'rain', weight: (w, e) => (e.mem.rainCd <= 0 ? 9 : 0), start: hawkRain }, { id: 'barrage', weight: (w, e) => (e.mem.barrageCd <= 0 ? 9 : 0), start: hawkBarrage }, { id: 'spiral', weight: (w, e) => (e.mem.spiralCd <= 0 ? 8 : 0), start: hawkSpiral }, { id: 'gust', weight: (w, e) => (e.mem.gustCd <= 0 && foxNear(w, e, e.def.attacks.gust.near) ? 8 : 0), start: hawkGust }],
    update(w, e, dt) { const m = e.mem; if (m.rainCd == null) { m.rainCd = 4; m.barrageCd = 1.5; m.spiralCd = 7; m.gustCd = 2; } m.rainCd -= dt; m.barrageCd -= dt; m.spiralCd -= dt; m.gustCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffe14d'); w.fx.flashScreen('#ffe14d', 0.2, 0.3); } };
  // The golden tiger: the user's fireballs + glowing lava on the ground
  KITS.nb_83 = { aura: 'spark', attacks: [{ id: 'fireballs', weight: (w, e) => (e.mem.fireballsCd <= 0 ? 9 : 0), start: tigerFire }, { id: 'lava', weight: (w, e) => (e.mem.lavaCd <= 0 ? 9 : 0), start: tigerLava }, { id: 'pounce', weight: (w, e) => (e.mem.pounceCd <= 0 ? 7 : 0), start: tigerPounce }, { id: 'claw', weight: (w, e) => (e.mem.clawCd <= 0 && foxNear(w, e, e.def.attacks.claw.near) ? 7 : 0), start: tigerClaw }],
    update(w, e, dt) { const m = e.mem; if (m.fireballsCd == null) { m.fireballsCd = 2; m.lavaCd = 5; m.pounceCd = 7; m.clawCd = 3; } m.fireballsCd -= dt; m.lavaCd -= dt; m.pounceCd -= dt; m.clawCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ff8a14'); w.fx.flashScreen('#ff5a14', 0.2, 0.3); } };
  // The saber tiger: the user's axes thrown at a locked target + the charge that slams
  KITS.nb_85 = { aura: 'spark', attacks: [{ id: 'axes', weight: (w, e) => (e.mem.axesCd <= 0 ? 9 : 0), start: sabAxes }, { id: 'ram', weight: (w, e) => (e.mem.ramCd <= 0 ? 9 : 0), start: sabRam }, { id: 'cleave', weight: (w, e) => (e.mem.cleaveCd <= 0 && foxNear(w, e, e.def.attacks.cleave.near) ? 8 : 0), start: sabCleave }, { id: 'roar', weight: (w, e) => (e.mem.roarCd <= 0 ? 5 : 0), start: sabRoar }, { id: 'fangs', weight: (w, e) => (e.mem.fangsCd <= 0 ? 9 : 0), start: sabFangs }],
    update(w, e, dt) { const m = e.mem; if (m.axesCd == null) { m.axesCd = 2; m.ramCd = 4; m.cleaveCd = 2; m.roarCd = 8; m.fangsCd = 5; } m.axesCd -= dt; m.ramCd -= dt; m.cleaveCd -= dt; m.roarCd -= dt; m.fangsCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffb03a'); w.fx.flashScreen('#ff8a1a', 0.2, 0.3); } };
  // The frog: the user's bubbles of every colour + glowing bamboo spears
  KITS.nb_102 = { aura: 'spark', attacks: [{ id: 'bubbles', weight: (w, e) => (e.mem.bubblesCd <= 0 ? 9 : 0), start: frogBubbles }, { id: 'spears', weight: (w, e) => (e.mem.spearsCd <= 0 ? 9 : 0), start: frogSpears }, { id: 'tongue', weight: (w, e) => (e.mem.tongueCd <= 0 ? 6 : 0), start: frogTongue }, { id: 'hop', weight: (w, e) => (e.mem.hopCd <= 0 ? 6 : 0), start: frogHop }],
    update(w, e, dt) { const m = e.mem; if (m.bubblesCd == null) { m.bubblesCd = 4; m.spearsCd = 2; m.tongueCd = 6; m.hopCd = 8; } m.bubblesCd -= dt; m.spearsCd -= dt; m.tongueCd -= dt; m.hopCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#7df0a0'); w.fx.flashScreen('#7df0a0', 0.2, 0.3); } };
  // The black bear: the user's chops again and again + black and white waves over the whole screen
  KITS.nb_123 = { aura: 'spark', attacks: [{ id: 'chop', weight: (w, e) => (e.mem.chopCd <= 0 ? 9 : 0), start: yinChop }, { id: 'waves', weight: (w, e) => (e.mem.wavesCd <= 0 ? 9 : 0), start: yinWaves }, { id: 'wall', weight: (w, e) => (e.mem.wallCd <= 0 ? 7 : 0), start: yinWall }, { id: 'burst', weight: (w, e) => (e.mem.burstCd <= 0 && foxNear(w, e, e.def.attacks.burst.near) ? 7 : 0), start: yinBurst }],
    update(w, e, dt) { const m = e.mem; if (m.chopCd == null) { m.chopCd = 2; m.wavesCd = 4; m.wallCd = 8; m.burstCd = 3; } m.chopCd -= dt; m.wavesCd -= dt; m.wallCd -= dt; m.burstCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffffff'); w.fx.flashScreen('#ffffff', 0.2, 0.3); } };
  // The twin-axe bear: the user's buff (power + cutting speed) + chasing and cutting again and again
  KITS.nb_125 = { aura: 'spark', attacks: [{ id: 'rage', weight: (w, e) => (e.mem.rageCd <= 0 && !(e.mem.rageT > 0) ? 12 : 0), start: warRage }, { id: 'chase', weight: (w, e) => (e.mem.chaseCd <= 0 ? 9 : 0), start: warChase }, { id: 'whirl', weight: (w, e) => (e.mem.whirlCd <= 0 ? 7 : 0), start: warWhirl }, { id: 'cross', weight: (w, e) => (e.mem.crossCd <= 0 ? 7 : 0), start: warCross }],
    update(w, e, dt) { const m = e.mem; if (m.chaseCd == null) { m.chaseCd = 1.5; m.rageCd = 3; m.whirlCd = 6; m.crossCd = 8; } warUpdate(w, e, dt); },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#4fa8ff'); w.fx.flashScreen('#4fa8ff', 0.2, 0.3); } };
  // The monkey: the user's thunder staff + fire staff
  KITS.nb_140 = { aura: 'spark', attacks: [{ id: 'thunder', weight: (w, e) => (e.mem.thunderCd <= 0 ? 9 : 0), start: apeThunder }, { id: 'flame', weight: (w, e) => (e.mem.flameCd <= 0 ? 9 : 0), start: apeFlame }, { id: 'pillar', weight: (w, e) => (e.mem.pillarCd <= 0 ? 7 : 0), start: apePillar }, { id: 'flurry', weight: (w, e) => (e.mem.flurryCd <= 0 ? 8 : 0), start: apeFlurry }],
    update(w, e, dt) { const m = e.mem; if (m.thunderCd == null) { m.thunderCd = 2; m.flameCd = 5; m.pillarCd = 8; m.flurryCd = 3.5; } m.thunderCd -= dt; m.flameCd -= dt; m.pillarCd -= dt; m.flurryCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffb03a'); w.fx.flashScreen('#ffb03a', 0.2, 0.3); } };
  // The wandering tiger: all my moves (user: "ออกแบบได้เลยขอสกิลเรืองแสงๆ")
  KITS.nb_151 = { aura: 'spark', attacks: [{ id: 'leaves', weight: (w, e) => (e.mem.leavesCd <= 0 ? 9 : 0), start: jadeLeaves }, { id: 'bundle', weight: (w, e) => (e.mem.bundleCd <= 0 ? 9 : 0), start: jadeBundle }, { id: 'staff', weight: (w, e) => (e.mem.staffCd <= 0 ? 8 : 0), start: jadeStaff }, { id: 'steps', weight: (w, e) => (e.mem.stepsCd <= 0 ? 8 : 0), start: jadeSteps }],
    update(w, e, dt) { const m = e.mem; if (m.leavesCd == null) { m.leavesCd = 2; m.bundleCd = 6; m.staffCd = 4; m.stepsCd = 8; } m.leavesCd -= dt; m.bundleCd -= dt; m.staffCd -= dt; m.stepsCd -= dt; },
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#5ff0d8'); w.fx.flashScreen('#5ff0d8', 0.2, 0.3); } };
  // every new boss: its own moves + the general ones (a move it already has by that name stays its own)
  for (const id of Object.keys(KITS).filter((k) => /^nb_\d+$/.test(k))) {
    const K = KITS[id], up = K.update, has = new Set(K.attacks.map((a) => a.id));
    const near = (w, e) => foxNear(w, e, (e.def.keepDist || 200) + e.def.attacks.basic.step + 90);
    K.attacks = K.attacks.concat([{ id: 'basic', weight: (w, e) => (e.mem.basicCd <= 0 && near(w, e) ? 8 : 0), start: nbSwing }, !has.has('slam') && pick(xz, 'slam'), !has.has('charge') && pick(xz, 'charge')].filter(Boolean));
    K.update = function (w, e, dt) { if (up) up(w, e, dt); e.mem.basicCd = (e.mem.basicCd == null ? 1 : e.mem.basicCd) - dt; };
  }
  KITS.ev_tiger = Object.assign({}, KITS.white_tiger);   // the TIGER EVENT boss: the World Boss white tiger (numbers in data/enemies_tiger.js)
  KITS.ch2_zhoucang = { aura: 'fire', attacks: [pick(xz, 'slam'), pick(xz, 'charge'), pick(pd, 'spin'), horn], phase2: sticker('#ff9a3a') };
  KITS.ch2_xuhuang = { aura: 'fire', attacks: [pick(xz, 'slam'), pick(xz, 'charge'), pick(pd, 'spin'), horn],
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#b8f04a'); w.fx.flashScreen('#d8ffa0', 0.3, 0.3); } };
}
