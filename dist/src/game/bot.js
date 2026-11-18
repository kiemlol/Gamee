// CPU ally brain (Heroes agent) — also drives the sim autopilot for kb1.
// botThink(world, player, dt) -> PlayerInput (same shape as input.state(), plus `aimDist` = exact aim distance).
// Priorities: dodge enemy telegraphs / projectiles (dash when walking out is too slow) > revive downed allies >
// capture flags (V2: altars are flags; neutral / Hold < 40% / Flag Capture quest; a contested flag is cleared of
// monsters first) > fight by role (tank / bruiser / ranged kiter / healer) while spaced out, leashed to the flag
// light only at night > objective target / regroup in the light.
// V2 heroes: Brakka dives in and whirls in crowds, Lisa (sera) drops Inferno Field on clusters / threats and sends the
// Phoenix down the longest line, Garrick stands still for Steady Aim at long range and snipes lines with Heavy Shot.
// V4 Sora (ranged): keeps her distance, drops Starfall on the densest cluster in reach (or on a big target / a crowd
// closing in) and fires Constellation Nova when surrounded (3+ monsters within the ult radius, a boss close, or hurt).
import { zeroInput } from '../core/input.js';
import { angleDiff } from '../core/math.js';
import { ALTAR, REVIVE } from '../data/config.js';
import { ultArea } from './abilities.js';
import { dcHealSpot, dcAllies } from './abilities_diaochan.js';   // C050 Diao Chan: heal-spot pick + team list for her bot case
import { commandGoal } from './command.js';   // F1 / F2 / F3 battle orders
import { BOT_CAST } from '../data/bot_cast.js';   // real reach + depth-squash flag per hero move (tools/bot_aim_probe.mjs --write)

// V5: thorgar / milo = ranged, rei = 'assassin' (melee diver like a tank, but backs off when hurt and is never the
// party's "tank" for buddy / prayer choices)
const ROLE = { bram: 'tank', gus: 'bruiser', mira: 'ranged', fen: 'ranged', yuki: 'ranged', rosa: 'healer', brakka: 'tank', sera: 'ranged', garrick: 'ranged', sora: 'ranged',
  thorgar: 'ranged', rei: 'assassin', milo: 'ranged', liubei: 'assassin', guanyu: 'bruiser', zhangfei: 'bruiser', zhaoyun: 'assassin', zhugeliang: 'ranged', machao: 'bruiser', pangtong: 'ranged', huangzhong: 'ranged', xiahouyuan: 'ranged', hansui: 'ranged', yuantan: 'ranged', huojun: 'ranged', xuhuang: 'bruiser', zhangliao: 'bruiser', jiling: 'bruiser', gongsundu: 'assassin', guojia: 'ranged', xiahoudun: 'bruiser', gongsungong: 'ranged', chendeng: 'ranged', simayi: 'ranged', zhugejin: 'ranged', sunquan: 'bruiser', zhoutai: 'bruiser', ganning: 'ranged', taishici: 'bruiser', sunce: 'ranged', caohong: 'ranged', lumeng: 'ranged', caimao: 'ranged', gongsunxi: 'ranged', sunjian: 'bruiser', luxun: 'ranged', lingtong: 'bruiser', zhouyu: 'ranged', zhujun: 'ranged', dingyuan: 'ranged', lubu2: 'bruiser', yuanshu: 'ranged', yuanshao: 'ranged', yuejin: 'ranged', zhugeke: 'ranged', dongzhuo: 'bruiser', zhanghe: 'bruiser', yangang: 'bruiser', gongsunzan: 'bruiser', yanliang: 'assassin', gongsunfan: 'assassin', zhangbao2: 'bruiser', guanxing: 'bruiser', wenchou: 'bruiser', handang: 'assassin', menghuo: 'bruiser', chengong: 'ranged', zhenji: 'ranged', caiwenji: 'ranged', daqiao: 'ranged', dufuren: 'ranged', bianshi: 'ranged', xiaoqiao: 'ranged', xushu: 'ranged', masu: 'ranged', maliang: 'ranged', zhoucang: 'bruiser', guanping: 'bruiser', guanyinping: 'bruiser', zhurong: 'assassin', huangyueying: 'ranged', lulingqi: 'ranged', ladymi: 'ranged', wuguotai: 'ranged', zhangshiping: 'bruiser', shamoke: 'ranged', madai: 'bruiser', yanyan: 'ranged', caopi: 'assassin', caozhi: 'ranged', jiaxu: 'ranged', pangde: 'assassin', zumao: 'bruiser', xusheng: 'assassin', chengpu: 'bruiser', huanggai: 'tank', chenwu: 'bruiser', wangkuang: 'bruiser', luzhi: 'bruiser', yushe: 'assassin', yuanshang: 'assassin', yushe2: 'bruiser', dingfeng: 'assassin', mawan: 'assassin', dengai: 'bruiser', huaxiong: 'tank', zangba: 'bruiser', lidian: 'tank', xiahouba: 'bruiser', liupi: 'assassin', peiyuanshao: 'assassin', mateng: 'bruiser', gaoshun: 'bruiser', zhangji: 'bruiser', xunyu: 'ranged', fazheng: 'ranged', lusu: 'ranged', chengyu: 'ranged', maxiu: 'ranged', huangfusong: 'assassin', lijue: 'ranged', guosi: 'ranged', liru: 'ranged', zoujing: 'bruiser', taoqian: 'ranged', dongtuna: 'bruiser', mulu: 'ranged', mengjie: 'ranged', liubiao: 'ranged', wangyun: 'ranged', shenpei: 'ranged', sunqian: 'ranged', zhonghui: 'ranged', hejin: 'ranged', zhangmiao: 'ranged', kongrong: 'ranged', dianwei: 'bruiser', xuzhu: 'bruiser', gongsunkang: 'bruiser', guanhai: 'bruiser', dengmao: 'ranged', zhangjiao: 'ranged', zhangbao: 'bruiser', zhangliang: 'ranged', liaohua: 'ranged', yujin: 'tank', jiangqin: 'bruiser', dongmin: 'tank', caoren: 'tank', heyi: 'tank', gongsunyuan: 'bruiser', mengyou: 'bruiser', yuanxi: 'bruiser', caocao: 'bruiser', weiyan: 'assassin', sumi: 'ranged', solenne: 'healer', invo: 'ranged', zenvoker: 'ranged', brynn: 'bruiser', raija: 'ranged', ayame: 'assassin', tobin: 'ranged', barley: 'bruiser', nils: 'bruiser', oren: 'assassin', aurel: 'bruiser', corin: 'tank', celine: 'tank', swordman: 'tank', thief: 'assassin', magefire: 'ranged', mageice: 'ranged', acograce: 'tank', acoward: 'tank', archer: 'ranged', merchant: 'tank' };   // Corin / Celine close in like tanks (as 'bruiser' they hovered at 150 px and archers kited them)
const PROJ_SPEED = { akrifle: 1700, guojia: 900, gongsungong: 900, chendeng: 900, zhouyu: 900, simayi: 900, zhugejin: 1000, mira: 900, fen: 1250, rosa: 700, yuki: 1000, sera: 1100, garrick: 2000, sora: 1050, thorgar: 1250, milo: 1000, zhugeliang: 980, pangtong: 820, huangzhong: 1500, xiahouyuan: 1500, hansui: 1500, yuantan: 1500, huojun: 1500, dengmao: 1450, zhangjiao: 980, zhangliang: 1450, liaohua: 1450, sumi: 900, solenne: 760, invo: 950, zenvoker: 950, raija: 1000, tobin: 1600 };
const SHOOTERS = new Set(['archer', 'mage', 'shaman', 'eye', 'crystal']);
const REACH = { akrifle: 660, bram: 120, gus: 205, mira: 720, fen: 860, rosa: 680, yuki: 720, brakka: 135, sera: 790, garrick: 1100, sora: 780, thorgar: 860, rei: 118, milo: 720, liubei: 128, guanyu: 185, zhangfei: 200, zhaoyun: 190, zhugeliang: 760, machao: 195, pangtong: 720, huangzhong: 880, xiahouyuan: 860, hansui: 860, yuantan: 860, huojun: 860, xuhuang: 135, zhangliao: 185, jiling: 185, gongsundu: 185, guojia: 720, xiahoudun: 130, gongsungong: 720, chendeng: 720, simayi: 720, zhugejin: 720, sunquan: 130, zhoutai: 140, ganning: 420, taishici: 130, sunce: 880, caohong: 880, lumeng: 420, caimao: 420, gongsunxi: 420, sunjian: 130, luxun: 880, lingtong: 120, zhouyu: 720, zhujun: 880, dingyuan: 880, lubu2: 200, yuanshu: 720, yuanshao: 420, yuejin: 420, zhugeke: 420, dongzhuo: 150, zhanghe: 130, yangang: 190, gongsunzan: 190, yanliang: 110, gongsunfan: 110, zhangbao2: 190, guanxing: 190, wenchou: 190, handang: 190, menghuo: 150, chengong: 700, zhenji: 720, caiwenji: 720, daqiao: 720, dufuren: 420, bianshi: 680, xiaoqiao: 720, xushu: 700, masu: 650, maliang: 650, zhoucang: 150, guanping: 180, guanyinping: 160, zhurong: 118, huangyueying: 500, lulingqi: 860, ladymi: 720, wuguotai: 520, zhangshiping: 130, shamoke: 380, madai: 150, yanyan: 750, caopi: 150, caozhi: 700, jiaxu: 650, pangde: 120, zumao: 150, xusheng: 120, chengpu: 180, huanggai: 150, chenwu: 180, wangkuang: 180, luzhi: 180, yushe: 180, yuanshang: 180, yushe2: 180, dingfeng: 120, mawan: 120, dengai: 180, huaxiong: 170, zangba: 180, lidian: 170, xiahouba: 180, liupi: 120, peiyuanshao: 120, mateng: 180, gaoshun: 180, zhangji: 150, xunyu: 650, fazheng: 650, lusu: 650, chengyu: 650, maxiu: 650, huangfusong: 180, lijue: 720, guosi: 720, liru: 420, zoujing: 150, taoqian: 420, dongtuna: 150, mulu: 650, mengjie: 650, liubiao: 650, wangyun: 520, shenpei: 650, sunqian: 600, zhonghui: 500, hejin: 500, zhangmiao: 720, kongrong: 680, dianwei: 125, xuzhu: 130, gongsunkang: 130, guanhai: 125, dengmao: 860, zhangjiao: 760, zhangbao: 130, zhangliang: 820, liaohua: 840, yujin: 115, jiangqin: 115, dongmin: 115, caoren: 115, heyi: 115, gongsunyuan: 115, mengyou: 115, yuanxi: 115, caocao: 125, weiyan: 112, sumi: 740, solenne: 700, invo: 740, zenvoker: 740, brynn: 128, raija: 730, ayame: 112, tobin: 860, barley: 125, nils: 125, oren: 120, aurel: 130, corin: 125, celine: 120, swordman: 125, thief: 112, magefire: 720, mageice: 720, acograce: 120, acoward: 120, archer: 500, merchant: 125 };
// V8 nature: Alice heals like Rosa, Isabel kites while her bear brawls
Object.assign(ROLE, { diaochan: 'healer' });   // C050 Diao Chan: group healer (stays with the party, abilities_diaochan.js)
Object.assign(ROLE, { huatuo: 'healer' }); Object.assign(REACH, { huatuo: 720 });   // C099 Hua Tuo: group healer + healing weather (abilities_huatuo.js)
Object.assign(ROLE, { caifuren: 'healer' }); Object.assign(PROJ_SPEED, { caifuren: 1000 }); Object.assign(REACH, { caifuren: 720 });   // C095 Lady Cai: aura healer that stays with the party + life-drain ult (abilities_caifuren.js)
Object.assign(ROLE, { xingcai: 'ranged' }); Object.assign(PROJ_SPEED, { xingcai: 900 }); Object.assign(REACH, { xingcai: 720 });   // C096 Zhang Xingcai (abilities_xingcai.js)
Object.assign(ROLE, { simahui: 'ranged' }); Object.assign(PROJ_SPEED, { simahui: 950 }); Object.assign(REACH, { simahui: 740 });   // C098 Sima Hui (abilities_simahui.js; Invo's numbers)
Object.assign(ROLE, { cuizhouping: 'ranged' }); Object.assign(PROJ_SPEED, { cuizhouping: 950 }); Object.assign(REACH, { cuizhouping: 740 });   // C100 Cui Zhouping (abilities_cuizhouping.js; Zenvoker's numbers)
Object.assign(ROLE, { celeste: 'healer', briar: 'ranged' });Object.assign(PROJ_SPEED, { celeste: 760, briar: 950 }); Object.assign(REACH, { celeste: 700, briar: 740 });
// V8 gunner: Durgan brawls at blunderbuss range, Rurik / Harok shoot from afar
Object.assign(ROLE, { durgan: 'bruiser', rurik: 'ranged', hawke: 'ranged' }); Object.assign(PROJ_SPEED, { durgan: 1250, rurik: 1350, hawke: 2400 }); Object.assign(REACH, { durgan: 500, rurik: 850, hawke: 1100 });
// V8 sword: Rook dives like an assassin, Sylas / Hrolf / Morgash wade into melee like Brakka
Object.assign(ROLE, { rook: 'assassin', sylas: 'tank', hrolf: 'tank', morgash: 'tank' }); Object.assign(REACH, { rook: 125, sylas: 128, hrolf: 135, morgash: 132 });
// V8 mage: Nova / Emma / Mary kite at range like Mira
Object.assign(ROLE, { nive: 'ranged', nyx: 'ranged', coralie: 'ranged' }); Object.assign(PROJ_SPEED, { nive: 880, nyx: 980, coralie: 900 }); Object.assign(REACH, { nive: 700, nyx: 760, coralie: 740 });
// V8 thief: Kitty / Zahra / Mei (melee twin swords since 2026-10-18) dive like Sakura, Alex / Vesper skirmish at range,
// Hana fights at fan (boomerang) range
Object.assign(ROLE, { jinx: 'ranged', vesper: 'ranged', kit: 'assassin', hana: 'ranged', mei: 'assassin', zahra: 'assassin' });
Object.assign(PROJ_SPEED, { jinx: 1100, vesper: 1500 }); Object.assign(REACH, { jinx: 720, vesper: 860, kit: 112, hana: 360, mei: 100, zahra: 128 });   // mei: reach < blade range (112) + monster r, so she swings only once in range
// STORY heroes: Odo holds the front like Bram, Nell kites at slingshot range
Object.assign(ROLE, { odo: 'tank', nell: 'ranged' }); Object.assign(PROJ_SPEED, { nell: 1300 }); Object.assign(REACH, { odo: 170, nell: 820 });
Object.assign(ROLE, { lubu: 'bruiser' }); Object.assign(REACH, { lubu: 200 });   // Lu Bu (abilities_lubu.js)
const capRange = () => ALTAR.captureRange || ALTAR.prayRange;
/** Spot around a flag / light for party slot `slot` (8-hero parties): slots 0-3 keep their classic angles, slots 4+
 *  fill the gaps with golden-angle steps on a slightly smaller ring so nobody stacks. -> {a (rad), k (radius scale)} */
function guardSpot(slot, base) {
  const i = Math.max(0, slot | 0);
  if (i < base.length) return { a: base[i], k: 1 };
  return { a: base[0] + i * 2.39996, k: 0.72 + 0.12 * ((i >> 2) % 2) };
}
/** Leash the party to the flag light only when the dark matters (night phases; always without a day/night system). */
function darkMatters(world, p) {
  const dn = world.daynight;
  if (!dn) return true;
  const dark = typeof dn.drains === 'function' ? dn.drains() : typeof dn.isNight === 'function' ? dn.isNight() : true;
  return dark || p.sanity < 35;
}

function mem(p) {
  if (p._bot) return p._bot;
  return (p._bot = {
    s: zeroInput(), t: Math.random() * 5, strafe: Math.random() < 0.5 ? -1 : 1, strafeT: 1 + Math.random() * 2,
    react: 0.12 + Math.random() * 0.14, skillWant: 0, ultWant: 0, target: null, retarget: 0,
    tpx: 0, tpy: 0, tvx: 0, tvy: 0, chkX: p.x, chkY: p.y, chkT: 0.4, unstick: 0, ux: 0, uy: 0,
    clT: 0, cl: {}, aimT: 0, aimX: 0, aimY: 0, aimFoe: false, relT: 0, relX: 0, relY: 0, relR: null, relFoe: false, dashLock: 0, seen: new WeakMap(), sortie: null, leashT: 0,
  });
}

function reset(s) {
  s.mx = 0; s.my = 0; s.ax = 0; s.ay = 0; s.aimActive = false; s.aimMouse = false; s.aimDist = null;
  s.attack = s.skill = s.ult = s.dash = s.interact = s.pause = false;
  s.attackP = s.skillP = s.ultP = s.dashP = s.interactP = s.pauseP = false;
}

/** Chance that a CPU hero notices an enemy warning too late (keeps CPU allies fallible, sims honest). */
const BOT_MISS = 0.04;
const alive = (e) => !e.dead && !e._killed && e.hp > 0 && !e.untargetable;
// Bot Battle (game/bot_battle.js): the red team thinks with world._battleSide = 'red' (its telegraphs / shots are tagged
// team 'red'); outside a battle only monster warnings ('enemy' / untagged) and monster shots are threats.
const ownTeam = (world) => (world && world._battleSide === 'red' ? 'red' : 'player');
const ownTel = (world, t) => t.team === ownTeam(world);
const hostileShot = (world, pr) => (world && world._battle ? pr.team !== ownTeam(world) : pr.team === 'enemy');

// ------------------------------------------------------------------ danger sensing
/**
 * Escape info if (x, y) is inside an enemy telegraph: {dx, dy, need (px to walk), time (s left)} or null.
 * speed > 0 = "just in time" mode: ignore warnings there is still plenty of time to walk out of, and thin aim lines
 * (archers) until their aim locks. speed = 0 = any armed warning counts (used to avoid walking into them).
 */
function telegraphThreat(world, x, y, pad, strafe, speed = 0, m = null) {
  const tels = world.fx && world.fx.telegraphs;
  if (!tels) return null;
  let best = null;
  for (const t of tels) {
    if (t.done || t.cancelled || ownTel(world, t)) continue;
    // human-like reaction: a warning is noticed only after m.react s, and now and then far too late
    if (m && speed > 0) {
      let late = m.seen.get(t);
      if (late === undefined) { late = Math.random() < BOT_MISS ? 0.8 : 0; m.seen.set(t, late); }
      if (t.progress * t.dur < m.react || t.progress < late) continue;
    }
    const thin = t.type === 'line' && t.width <= 16;
    if (thin && (speed === 0 || t.progress < 0.5)) continue;
    let need = 0, dx = 0, dy = 0;
    if (t.type === 'circle') {
      const vx = x - t.x, vy = y - t.y, d = Math.hypot(vx, vy);
      if (d >= t.r + pad) continue;
      need = t.r + pad - d;
      if (d < 1) { dx = strafe; dy = 0; } else { dx = vx / d; dy = vy / d; }
    } else if (t.type === 'cone') {
      const vx = x - t.x, vy = y - t.y, d = Math.hypot(vx, vy) || 1;
      const off = angleDiff(t.angle, Math.atan2(vy, vx)), half = t.arc / 2 + Math.atan2(pad, d);
      if (d >= t.r + pad || Math.abs(off) >= half) continue;
      const radial = t.r + pad - d, lateral = (half - Math.abs(off)) * d;
      if (radial < lateral || t.arc > Math.PI * 1.2) { need = radial; dx = vx / d; dy = vy / d; }
      else { need = lateral; const sg = off >= 0 ? 1 : -1; const pa = Math.atan2(vy, vx) + sg * Math.PI / 2; dx = Math.cos(pa); dy = Math.sin(pa); }
    } else if (t.type === 'line') {
      const vx = t.x2 - t.x1, vy = t.y2 - t.y1, l2 = vx * vx + vy * vy || 1;
      const u = ((x - t.x1) * vx + (y - t.y1) * vy) / l2;
      if (u < -0.05 || u > 1.05) continue;
      const px = t.x1 + vx * u, py = t.y1 + vy * u, ox = x - px, oy = y - py, pd = Math.hypot(ox, oy);
      if (pd >= t.width / 2 + pad) continue;
      need = t.width / 2 + pad - pd;
      const l = Math.sqrt(l2);
      if (pd > 2) { dx = ox / pd; dy = oy / pd; } else { dx = (-vy / l) * strafe; dy = (vx / l) * strafe; }
    } else continue;
    const time = Math.max(0, (1 - t.progress) * t.dur);
    if (speed > 0 && time > need / speed + 0.35) continue;
    if (!best || time - need / 300 < best.time - best.need / 300) best = { dx, dy, need, time };
  }
  return best;
}

/** Number of armed enemy warnings covering (x, y) (aim lines count once they are half-way). */
function threatCount(world, x, y, pad) {
  let n = 0;
  for (const t of world.fx.telegraphs) {
    if (t.done || t.cancelled || ownTel(world, t)) continue;
    if (t.type === 'circle') { if ((x - t.x) ** 2 + (y - t.y) ** 2 < (t.r + pad) ** 2) n++; }
    else if (t.type === 'cone') {
      const vx = x - t.x, vy = y - t.y, d = Math.hypot(vx, vy) || 1;
      if (d < t.r + pad && Math.abs(angleDiff(t.angle, Math.atan2(vy, vx))) < t.arc / 2 + Math.atan2(pad, d)) n++;
    } else if (t.type === 'line') {
      if (t.width <= 16 && t.progress < 0.4) continue;
      const vx = t.x2 - t.x1, vy = t.y2 - t.y1, l2 = vx * vx + vy * vy || 1;
      const u = Math.max(0, Math.min(1, ((x - t.x1) * vx + (y - t.y1) * vy) / l2));
      if ((x - t.x1 - vx * u) ** 2 + (y - t.y1 - vy * u) ** 2 < (t.width / 2 + pad) ** 2) n++;
    }
  }
  return n;
}
const DIRS = [];
for (let i = 0; i < 12; i++) DIRS.push({ x: Math.cos((i / 12) * Math.PI * 2), y: Math.sin((i / 12) * Math.PI * 2) });

/** Pick the escape direction whose landing spot is covered by the fewest warnings (ties: closest to the natural exit). */
function escapeDir(world, p, tel) {
  const step = tel.need + 26, b = world.arena && world.arena.bounds;
  let best = { x: tel.dx, y: tel.dy }, bs = Infinity;
  const test = (d) => {
    const qx = p.x + d.x * step, qy = p.y + d.y * step;
    let sc = threatCount(world, qx, qy, p.r + 6) * 10 - (d.x * tel.dx + d.y * tel.dy);
    if (b && (qx < b.x + 30 || qx > b.x + b.w - 30 || qy < b.y + 20 || qy > b.y + b.h - 20)) sc += 6;
    if (sc < bs) { bs = sc; best = d; }
  };
  test({ x: tel.dx, y: tel.dy });
  for (const d of DIRS) test(d);
  return best;
}

/** Incoming enemy projectile on a collision course: {dx, dy (sidestep), time} or null. */
function projectileThreat(world, p) {
  let best = null;
  for (const pr of world.projectiles) {
    if (pr.dead || !hostileShot(world, pr) || (pr.delay || 0) > 0) continue;
    if (pr.gravityArc) {
      if (!pr.aoe) continue;
      const lx = pr.x + pr.vx * pr.life, ly = pr.y + pr.vy * pr.life, vx = p.x - lx, vy = p.y - ly, d = Math.hypot(vx, vy);
      if (d > pr.aoe.r + p.r + 12) continue;
      if (!best || pr.life < best.time) best = { dx: d > 1 ? vx / d : 1, dy: d > 1 ? vy / d : 0, time: pr.life, need: pr.aoe.r + p.r + 12 - d, big: true };
      continue;
    }
    const rx = p.x - pr.x, ry = p.y - pr.y;
    if (rx * rx + ry * ry > 420 * 420) continue;
    const v2 = pr.vx * pr.vx + pr.vy * pr.vy;
    if (v2 < 100) continue;
    const tc = (rx * pr.vx + ry * pr.vy) / v2;
    if (tc < 0 || tc > 0.55) continue;
    const cx = pr.x + pr.vx * tc - p.x, cy = pr.y + pr.vy * tc - p.y, miss = Math.hypot(cx, cy);
    const hitR = p.r + (pr.r || 10) + 10;
    if (miss > hitR) continue;
    const sp = Math.sqrt(v2);
    let nx = -pr.vy / sp, ny = pr.vx / sp;
    if (nx * -cx + ny * -cy < 0) { nx = -nx; ny = -ny; }
    if (!best || tc < best.time) best = { dx: nx, dy: ny, time: tc, need: hitR - miss, big: (pr.dmg || 0) >= 12 || !!pr.aoe };
  }
  return best;
}

/** True if stepping toward (dx, dy) would walk into an armed enemy telegraph or a lingering ground hazard. */
function stepUnsafe(world, p, dx, dy) {
  const x = p.x + dx * 46, y = p.y + dy * 46;
  if (telegraphThreat(world, x, y, p.r + 6, 1)) return true;
  const h = hazardAt(world, x, y, p.r * 0.6);
  return !!h && !hazardAt(world, p.x, p.y, p.r * 0.6);   // already inside one: let the escape vector work
}

/**
 * V2 lingering enemy hazards (fire / lava / poison / ice pools, salamander fire trails; `effect.hazard`, see
 * enemy_v2_fx.js). Returns the push-out vector {x, y, depth} for the deepest hazard covering (x, y), or null.
 * Tornadoes carry their own follow telegraph and are left to telegraphThreat.
 */
function hazardAt(world, x, y, pad = 0) {
  let best = null;
  for (const e of world.effects) {
    const hz = e.hazard;
    if (!hz || e.dead || hz.kind === 'tornado') continue;
    if (hz.points) {
      for (let i = hz.points.length - 1; i >= 0; i--) {
        const q = hz.points[i];
        if (q.t != null && world.time - q.t > 3.2) break;
        const d = Math.hypot(x - q.x, y - q.y), depth = hz.r + pad - d;
        if (depth > 0 && (!best || depth > best.depth)) best = { x: d > 1 ? (x - q.x) / d : 1, y: d > 1 ? (y - q.y) / d : 0, depth };
      }
    } else {
      const d = Math.hypot(x - hz.x, y - hz.y), depth = hz.r + pad - d;
      if (depth > 0 && (!best || depth > best.depth)) best = { x: d > 1 ? (x - hz.x) / d : 1, y: d > 1 ? (y - hz.y) / d : 0, depth };
    }
  }
  return best;
}

// ------------------------------------------------------------------ perception helpers
function countIn(list, x, y, r, skip) {
  let n = 0;
  for (const e of list) {
    if (e === skip || !alive(e)) continue;
    const dx = e.x - x, dy = e.y - y, rr = r + (e.r || 0);
    if (dx * dx + dy * dy <= rr * rr) n++;
  }
  return n;
}

/** Densest enemy group: center {x, y, n} of the best R-circle seeded on enemies within maxD of p. Cached 0.3 s. */
function cluster(world, p, m, R, maxD) {
  const key = R + ':' + maxD;
  const c = m.cl[key];
  if (c && m.t - c.t < 0.3) return c;
  let best = { x: 0, y: 0, n: 0, t: m.t, boss: null };
  const E = world.enemies;
  for (const e of E) {
    if (!alive(e)) continue;
    const dx = e.x - p.x, dy = e.y - p.y;
    if (dx * dx + dy * dy > maxD * maxD) continue;
    let n = 0, sx = 0, sy = 0;
    for (const o of E) {
      if (!alive(o)) continue;
      const ox = o.x - e.x, oy = o.y - e.y;
      if (ox * ox + oy * oy <= R * R) { n += o.boss ? 4 : o.elite ? 2 : 1; sx += o.x; sy += o.y; }
    }
    if (n > best.n) { const k = countIn(E, e.x, e.y, R) || 1; best = { x: sx / k, y: sy / k, n, t: m.t, boss: e.boss || e.elite ? e : null }; }
  }
  m.cl[key] = best;
  return best;
}

function pickTarget(world, p, m, role, range) {
  m.retarget -= 1;
  const cur = m.target;
  const keep = cur && alive(cur) && Math.hypot(cur.x - p.x, cur.y - p.y) < range + 260;
  if (keep && m.retarget > 0) return cur;
  m.retarget = 15;
  let best = null, bs = Infinity;
  for (const e of world.enemies) {
    if (!alive(e)) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > 1700) continue;
    let sc = d + outsideCost(world, e);
    if (e.boss || e.elite) sc -= 70;
    // shooters / casters behind the front line are the ranged heroes' job
    const ai = e.def && e.def.ai;
    if (ai && SHOOTERS.has(ai)) sc -= role === 'tank' ? 40 : 150;
    if (role !== 'tank') sc -= (1 - e.hp / (e.maxHp || 1)) * 90;
    // peel: enemies chewing on a hurt ally are a priority (especially for the tank)
    for (const a of world.players) {
      if (a === p || a.downed) continue;
      if ((a.x - e.x) ** 2 + (a.y - e.y) ** 2 < 180 * 180 && a.hp < a.maxHp * 0.6) { sc -= role === 'tank' ? 220 : 80; break; }
    }
    if (cur === e) sc -= 60; // hysteresis
    if (sc < bs) { bs = sc; best = e; }
  }
  m.target = best;
  return best;
}
/** Extra target cost for monsters far outside the light (keeps the party fighting from the pool). */
function outsideCost(world, e) {
  let best = Infinity;
  for (const a of world.altars) {
    if (!a.lit) continue;
    const R = a.radius ? a.radius() : 0;
    const d = Math.hypot(e.x - a.x, e.y - a.y) - R;
    if (d < best) best = d;
  }
  return best === Infinity ? 0 : Math.max(0, best) * 0.8;
}

/** Best light to stand in: {x, y, r} (lit altars, sanctuaries) or null. */
function bestLight(world, p) {
  let best = null, bs = Infinity;
  for (const a of world.altars) {
    if (!a.lit) continue;
    const R = a.radius ? a.radius() : 0;
    if (R <= 60) continue;
    // V2.1 flag types: ranged / magic heroes lean to red zones, hurt heroes to green, everyone a bit to blue
    const ranged = p.hero && p.hero.attackType && p.hero.attackType !== 'melee';
    const bias = a.type === 'red' && ranged ? 160 : a.type === 'green' && p.hp < p.maxHp * 0.7 ? 200 : a.type === 'blue' ? 60 : 0;
    const d = Math.hypot(a.x - p.x, a.y - p.y) - R - bias;
    if (d < bs) { bs = d; best = { x: a.x, y: a.y, r: R }; }
  }
  for (const s of world.lightSources || []) {
    if (!(s.r > 60) || (s.life != null && s.life < 1)) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y) - s.r;
    if (d < bs) { bs = d; best = { x: s.x, y: s.y, r: s.r }; }
  }
  return best;
}

/** Where the party should hold: the altar-quest's next unlit altar (escort the prayers), else the best light. */
function anchorFor(world, p) {
  const obj = world.objective;
  if (obj && obj.type === 'altar' && obj.target && p.sanity > 22) {
    const lit = bestLight(world, p);
    if (!lit || Math.hypot(lit.x - obj.target.x, lit.y - obj.target.y) > 120) return { x: obj.target.x, y: obj.target.y + 40, r: 330 };
  }
  return bestLight(world, p);
}

function altarNeedingPrayer(world, p) {
  const obj = world.objective;
  let best = null, bd = Infinity;
  for (const a of world.altars) {
    if (a.lit && a.light >= 99.5) continue;
    const quest = obj && obj.type === 'altar' && !a.everLit;
    const need = quest || !a.lit || a.light < 40;
    if (!need) continue;
    const d = Math.hypot(a.x - p.x, a.y - p.y) - (quest ? 300 : 0) - (!a.lit ? 200 : 0);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

// ------------------------------------------------------------------ main
/** A released skill / ult keeps its checked aim to the end of the wind-up whatever branch the brain took this frame (2026-11-12: a branch
 *  that set no aim let player.js fall back to its own facing / lock-on aim, and the move went off behind him onto empty ground). */
export function botThink(world, p, dt) {
  const s = botThink0(world, p, dt), m = p._bot;
  if (s && m && m.relT > 0 && !p.downed) {
    // the foe it was released at died / moved off during the wind-up: the hittable foe nearest to that point instead
    const R = m.relR;
    if (R && m.relFoe && !world.enemies.some((e) => castable(e) && Math.hypot(e.x - m.relX, e.y - m.relY) - (e.r || 20) < 110)) {
      let best = null, bd = Infinity;
      for (const e of world.enemies) { if (!castable(e) || castHit(R, e.x - p.x, e.y - p.y) !== 1) continue; const d = Math.hypot(e.x - m.relX, e.y - m.relY); if (d < bd) { bd = d; best = e; } }
      if (best) { m.relX = best.x; m.relY = best.y; }
    }
    const dx = m.relX - p.x, dy = m.relY - p.y, d = Math.hypot(dx, dy) || 1;
    s.ax = dx / d; s.ay = dy / d; s.aimActive = true; s.aimDist = d;
  }
  return s;
}
function botThink0(world, p, dt) {
  const m = mem(p), s = m.s;
  reset(s);
  m.t += dt;
  if (!world || p.downed || world.over || world.cinematicT > 0) return s;
  // MARCH duel (game/march.js): heroes who are not dueling walk to their watching spot and stand still (no attacks)
  const hold = world.objective && typeof world.objective.botHold === 'function' ? world.objective.botHold(p) : null;
  if (hold) { const dx = hold.x - p.x, dy = hold.y - p.y, d = Math.hypot(dx, dy); if (d > (hold.stop || 16)) { s.mx = dx / d; s.my = dy / d; } return s; }
  const H = p.hero, id = H.kitId || H.id, role = ROLE[id] || (H.attackType === 'melee' ? 'bruiser' : 'ranged'), RCH = REACH[id] || basicReach(H), range = (H.botRange || 380) * (p._jwPlanUntil > world.time ? 2 : 1) * (p._zmUntil > world.time ? 1.6 : 1) * (H.attackType !== 'melee' && p._zjRangeUntil > world.time ? p._zjRange || 1 : 1);   // Jiang Wei Battle Plan: x2 toss range; kitId: captive generals use their base hero's brain
  const speed = (p.stats && p.stats.moveSpeed) || 250;
  m.dashLock -= dt; m.aimT -= dt; m.relT -= dt; m.unstick -= dt;
  HW = world;   // holdAim: was the held point put on a foe?
  trackFoes(world);
  if ((m.strafeT -= dt) <= 0) { m.strafeT = 1.2 + Math.random() * 2.2; if (Math.random() < 0.6) m.strafe = -m.strafe; }

  let gx = null, gy = null, stop = 14;             // movement goal
  let wantAttack = false;
  let target = pickTarget(world, p, m, role, range);
  trackTarget(m, target, dt);
  let dTarget = target ? Math.hypot(target.x - p.x, target.y - p.y) : Infinity;
  const E = world.enemies;
  const adjacent = countIn(E, p.x, p.y, 130);

  // ---- 1) danger: enemy telegraphs (walk out, dash if walking is too slow)
  const tel = telegraphThreat(world, p.x, p.y, p.r + 12, m.strafe, Math.max(150, speed * 0.9), m);
  if (tel) {
    const dir = escapeDir(world, p, tel);
    s.mx = dir.x; s.my = dir.y;
    const walkT = tel.need / Math.max(120, speed);
    if (p.dashCd <= 0 && m.dashLock <= 0 && walkT > tel.time - 0.06) { s.dash = s.dashP = true; m.dashLock = 0.4; }
    aimAt(s, p, m, target, id);
    if (target && dTarget < RCH + 40) s.attack = true;
    clampMove(s);
    return s;
  }
  // boss shockwave rings: dash through the band just as it arrives (walking out is impossible)
  if (p.dashCd <= 0 && m.dashLock <= 0) {
    for (const e of world.effects) {
      const R = e.ring;
      if (!R || e.dead || !R.st.live || R.hit.has(p)) continue;
      const d = Math.hypot(p.x - R.x, p.y - R.y), gap = d - (R.st.r + R.hw + p.r);
      if (gap > 0 && gap < Math.max(30, R.speed * 0.09) && Math.random() > BOT_MISS) {
        const k = d || 1;
        s.dash = s.dashP = true; s.mx = (R.x - p.x) / k; s.my = (R.y - p.y) / k; m.dashLock = 0.5;
        aimAt(s, p, m, target, id);
        clampMove(s);
        return s;
      }
    }
  }
  // incoming projectiles: sidestep (tanks only bother when hurt), keep fighting
  const hpNow = p.hp / p.maxHp;
  const proj = role !== 'tank' || hpNow < 0.4 ? projectileThreat(world, p) : null;

  // ---- 2) revive downed allies (the two closest CPU heroes go; panic skills when mobbed)
  let downed = null, dd = Infinity;
  for (const o of world.players) if (o !== p && o.downed && !o.dead) { const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < dd) { dd = d; downed = o; } }
  const hpK = hpNow;
  if (downed && (hpK > 0.3 || countIn(E, downed.x, downed.y, 170) < 2 || dd < REVIVE.range) && rankFor(world, p, downed.x, downed.y, null) < 2) {
    if (dd < REVIVE.range * 0.75) {
      if (adjacent >= 2 && panicSkill(world, p, m, s, id)) return s;
      s.interact = true; return s;
    }
    gx = downed.x; gy = downed.y; stop = REVIVE.range * 0.45;
    if (dd > 260 && p.dashCd <= 0 && m.dashLock <= 0) { s.dash = s.dashP = true; m.dashLock = 1; }
  }

  // ---- 2b) mission modes (src/game/modes): the room objective may steer CPU heroes (escort, gems, dig, totems...).
  // goal {x, y, stop, dash, target, interact (hold, stand still), press (one Interact press)} or null = play normally
  // BATTLE COMMANDS (game/command.js, F1 guard / F2 line up / F3 charge): our side obeys before the room objective
  const cg = gx == null && (world.command || world.towerSpots) ? commandGoal(world, p, target, dTarget) : undefined;
  if (cg) { gx = cg.x; gy = cg.y; stop = cg.stop != null ? cg.stop : 20; }
  if (gx == null && cg === undefined && world.objective && typeof world.objective.botGoal === 'function') {
    const g = world.objective.botGoal(p, target, dTarget);
    if (g) {
      if (g.target && alive(g.target)) { target = g.target; dTarget = Math.hypot(target.x - p.x, target.y - p.y); m.target = target; m.retarget = 10; }
      if ((g.interact || g.press) && !(H.attackType === 'melee' && !g.press && target && dTarget > RCH && dTarget < 360)) {   // a melee hero with a foe just out of reach steps out to fight it (bug 2026-10-29: bots stood idle next to foes)
        s.interact = true; if (g.press) s.interactP = true;
        if (target) { aimAt(s, p, m, target, id); if (dTarget < RCH) s.attack = true; }
        packAbilities(world, p, m, s, target, dTarget, id);
        return s;
      }
      gx = g.x; gy = g.y; stop = g.stop != null ? g.stop : 20;
      if (g.dash && p.dashCd <= 0 && m.dashLock <= 0) { const dl = Math.hypot(gx - p.x, gy - p.y) || 1; s.mx = (gx - p.x) / dl; s.my = (gy - p.y) / dl; s.dash = s.dashP = true; m.dashLock = 1.2; }
    }
  }

  // ---- 3) pray (light < 40% / unlit / altar quest); a limited number of CPU heroes pray while the rest defend
  if (gx == null) {
    const alt = altarNeedingPrayer(world, p);
    if (alt) {
      const da = Math.hypot(alt.x - p.x, alt.y - p.y);
      const quest = world.objective && world.objective.type === 'altar' && !alt.everLit;
      const urgent = !alt.lit || alt.light < 25 || quest;
      const nearAltar = countIn(E, alt.x, alt.y, 300);
      const slots = nearAltar === 0 ? 4 : urgent ? 2 : 1;
      const safe = hpK > 0.35 || adjacent === 0;
      // contested (a monster at the flag pauses the capture): clear it first
      const contester = da < 900 ? world.nearestEnemy(alt.x, alt.y, capRange() + 30) : null;
      if (contester && alive(contester)) {
        target = contester; dTarget = Math.hypot(target.x - p.x, target.y - p.y);
        m.target = contester; m.retarget = 20;
      } else if (safe && da < 1600 && rankFor(world, p, alt.x, alt.y, prayBias) < slots) {
        if (da < capRange() + p.r - 16) {
          if (adjacent >= 2 && panicSkill(world, p, m, s, id)) return s;
          packAbilities(world, p, m, s, target, dTarget, id);
          s.interact = true; return s;
        }
        const sp = guardSpot(p.slot, [0.6, 2.5, 1.25, 1.9]);
        gx = alt.x + Math.cos(sp.a) * 82 * sp.k; gy = alt.y + Math.sin(sp.a) * 52 * sp.k + 26; stop = 10;
        if (da > 420 && urgent && p.dashCd <= 0 && m.dashLock <= 0 && adjacent === 0) { s.dash = s.dashP = true; m.dashLock = 1.2; }
      }
    }
  }

  // keep shooting while running to an ally / altar
  if (gx != null && target) { aimAt(s, p, m, target, id); if (dTarget < RCH) s.attack = true; packAbilities(world, p, m, s, target, dTarget, id); }

  // ---- 4) fight
  const light = anchorFor(world, p);
  if (gx == null && target) {
    wantAttack = dTarget < RCH + (role === 'tank' || role === 'bruiser' || role === 'assassin' ? (target.r || 20) : 60);
    const ex = target.x, ey = target.y, ux = (p.x - ex) / (dTarget || 1), uy = (p.y - ey) / (dTarget || 1);
    if (role === 'tank' || role === 'assassin') {
      const want = (target.r || 20) + p.r + (role === 'assassin' ? 26 : 34);
      gx = ex + ux * want; gy = ey + uy * want;
      // V5 Rei: badly hurt and not hidden by Vanish -> step out of the crowd until healed / Vanish is ready
      if (role === 'assassin' && hpK < 0.3 && !(p.vanishT > 0) && p.energy < 100 && adjacent > 0) { gx = p.x + ux * 220; gy = p.y + uy * 220; }
      // V10 Oren: escaping under his Veil -> slip away from the fight while hidden
      if (id === 'oren' && p.vanishT > 0 && p._bot && p._bot.orEsc > world.time) { gx = p.x + ux * 240; gy = p.y + uy * 240; }
      if (dTarget < want + 30) { gx += -uy * m.strafe * 40; gy += ux * m.strafe * 40; }
      if (dTarget > 340 && p.dashCd <= 0 && m.dashLock <= 0 && hpK > 0.35) { s.dash = s.dashP = true; m.dashLock = 2.5; }
      if (p.whirl > 0) { const c = cluster(world, p, m, 150, 500); if (c.n) { gx = c.x; gy = c.y; } }
    } else {
      // firing line: spread the ranged heroes sideways so they don't stack on one spot
      const lane = laneOf(world, p);
      gx += -uy * lane * 95; gy += ux * lane * 95;
      const hurt = hpK < 0.35 && role !== 'bruiser';
      let want = role === 'bruiser' ? 150 : hurt ? range + 90 : range;
      // V4 Sora: with Constellation Nova ready she steps in close to the pack so the stars land around her
      if (id === 'sora' && p.energy >= 100 && hpK > 0.45 && countIn(E, target.x, target.y, 220) >= 2) want = Math.min(want, 170);
      if (dTarget > want + 60) { gx = ex + ux * want; gy = ey + uy * want; }
      else if (dTarget < want * (role === 'bruiser' ? 0.6 : 0.7)) { gx = p.x + ux * 160; gy = p.y + uy * 160; }
      else if (id === 'garrick' && !proj && adjacent === 0) { gx = p.x; gy = p.y; } // plant the feet: Steady Aim
      else { gx = p.x - uy * m.strafe * 90; gy = p.y + ux * m.strafe * 90; }
      // kite away from anything in melee range
      if (role !== 'bruiser' && adjacent > 0) {
        let ax = 0, ay = 0;
        for (const e of E) { if (!alive(e)) continue; const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy; if (d2 < 170 * 170) { const d = Math.sqrt(d2) || 1; ax += dx / d; ay += dy / d; } }
        const al = Math.hypot(ax, ay) || 1;
        gx = p.x + (ax / al) * 200; gy = p.y + (ay / al) * 200;
        if (hpK < 0.6 && adjacent >= 2 && p.dashCd <= 0 && m.dashLock <= 0) { s.dash = s.dashP = true; s.mx = ax / al; s.my = ay / al; m.dashLock = 1.5; }
      }
      // badly hurt: hide behind the healthiest ally (usually the tank)
      if (hurt) {
        let buddy = null, bh = 0;
        for (const a of world.players) { if (a === p || a.downed || a.dead) continue; const k = a.hp / a.maxHp + (ROLE[a.hero.id] === 'tank' ? 0.3 : 0); if (k > bh) { bh = k; buddy = a; } }
        if (buddy) { const bx = buddy.x + (buddy.x - ex) * 0.35, by = buddy.y + (buddy.y - ey) * 0.35; gx = (gx + bx * 2) / 3; gy = (gy + by * 2) / 3; }
      }
      // healer stays with the party
      if (role === 'healer') {
        const hurt = mostHurtAlly(world, p);
        if (hurt && Math.hypot(hurt.x - p.x, hurt.y - p.y) > 220) { gx = (gx + hurt.x) / 2; gy = (gy + hurt.y) / 2; }
      }
    }
    // leash to the light: the party fights from inside the pool; the tank may step just past the rim to intercept
    // sortie: when the target camps outside the light out of reach for a while (archers, casters), break the
    // leash and go get it while sanity/HP allow, then fall back to the pool to recover
    const outOfReach = dTarget > RCH + 30;
    if (m.sortie) {
      if (p.sanity < 38 || hpK < 0.3 || adjacent >= 4 || m.sortie !== target) { m.sortie = null; m.leashT = 0; }
    } else if (light) {
      const tdl = Math.hypot(target.x - light.x, target.y - light.y);
      m.leashT = outOfReach && tdl > light.r * 0.8 ? (m.leashT || 0) + dt : Math.max(0, (m.leashT || 0) - dt * 2);
      if (m.leashT > (role === 'ranged' || role === 'healer' ? 4 : 2.5) && p.sanity > 70 && hpK > 0.45) m.sortie = target;
    }
    if (light && !m.sortie && darkMatters(world, p)) {
      const tankOut = role === 'tank' && p.sanity > 55 ? 130 : 0;
      const lim = p.sanity < 35 ? light.r * 0.6 : light.r * 0.8 + tankOut;
      const lx = gx - light.x, ly = gy - light.y, ld = Math.hypot(lx, ly);
      if (ld > lim) {
        gx = light.x + (lx / ld) * lim; gy = light.y + (ly / ld) * lim;
        // target out of reach from the rim: keep moving along the rim (moving heroes dodge volleys)
        if (Math.hypot(gx - p.x, gy - p.y) < 60) { gx += (-ly / ld) * m.strafe * 110; gy += (lx / ld) * m.strafe * 110; }
      }
    }
    aimAt(s, p, m, target, id);
    if (wantAttack) s.attack = true;
    else if (m.aimT <= 0) {   // the chosen target is out of reach but another foe stands in reach: hit that one on the way (AUTO "ไม่ยอมตี", 2026-10-30)
      let nb = null, nd = Infinity;
      for (const e of E) { if (!alive(e) || e === target) continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - (e.r || 20); if (d < RCH && d < nd) { nd = d; nb = e; } }
      if (nb) { aimAt(s, p, m, nb, id); s.attack = true; }
    }
    useAbilities(world, p, m, s, target, dTarget, id);
  }

  // ---- 5) no fight: objective / regroup in the light
  if (gx == null) {
    const obj = world.objective;
    if (obj && obj.target && !target) {
      const ot = obj.target, d = Math.hypot(ot.x - p.x, ot.y - p.y);
      const reachD = ot.r || (obj.type === 'altar' ? capRange() : 48);
      if (ot.interact && d < reachD) s.interact = true;
      else { gx = ot.x + Math.cos(p.slot * 1.6) * 30; gy = ot.y + Math.sin(p.slot * 1.6) * 20; stop = 20; }
    } else {
      const lead = world.players.find((o) => o !== p && !o.downed && !o.isBot && !o._bot);
      if (lead && Math.hypot(lead.x - p.x, lead.y - p.y) > 150) { gx = lead.x + Math.cos(p.slot * 2.1) * 110; gy = lead.y + Math.sin(p.slot * 2.1) * 60; stop = 50; }
      else if (light) {
        // idle in the light: melee roles nearer the rim facing out, ranged / healers further in (8-hero parties)
        const sp = guardSpot(p.slot, [0.5, 2.6, 1.2, 1.95]), rk = sp.k * (role === 'ranged' || role === 'healer' ? 0.85 : 1.1);
        const rr = Math.min(light.r * 0.55, 190);
        gx = light.x + Math.cos(sp.a) * rr * 1.2 * rk; gy = light.y + Math.sin(sp.a) * rr * 0.8 * rk + 30; stop = 40;
      }
    }
    if (target) { aimAt(s, p, m, target, id); if (dTarget < RCH) s.attack = true; }
  }

  // ---- CORNERED (user 2026-11-01: "เวลามันถอยเข้าชิดมุมแล้ว มันไม่ยอมวิ่งออกไปอีกฝั่ง"): a kiter pressed against the end of the field with foes on it breaks out past them to the far side, along the emptier edge. PvP replays before v5 keep the old brain (same fight).
  const fence = world.arena && world.arena.bounds, pvpRun = world.run && world.run.training && world.run.training.pvp;
  if (fence && gx != null && !(pvpRun && pvpRun.v < 5)) {
    m.breakCd = (m.breakCd || 0) - dt;
    if ((m.breakT || 0) > 0) {
      m.breakT -= dt; gx = m.breakX; gy = m.breakY; stop = 14;
      if (Math.hypot(gx - p.x, gy - p.y) < 60) m.breakT = 0;
    } else {
      const atL = p.x - fence.x < 120, atR = fence.x + fence.w - p.x < 120, kiter = (role !== 'tank' && role !== 'bruiser') || hpK < 0.35;
      m.pressT = (atL || atR) && kiter && countIn(E, p.x, p.y, 240) > 0 ? (m.pressT || 0) + dt : 0;
      if (m.pressT > 0.45 && m.breakCd <= 0) {
        const midX = fence.x + fence.w * (atL ? 0.4 : 0.6), topY = fence.y + 40, lowY = fence.y + fence.h - 40;
        m.breakX = fence.x + fence.w * (atL ? 0.8 : 0.2);
        m.breakY = countIn(E, midX, topY, 260) <= countIn(E, midX, lowY, 260) ? topY : lowY;
        m.breakT = 2.4; m.breakCd = 5; m.pressT = 0;
        gx = m.breakX; gy = m.breakY; stop = 14;
        if (p.dashCd <= 0 && m.dashLock <= 0) { const l = Math.hypot(gx - p.x, gy - p.y) || 1; s.dash = s.dashP = true; s.mx = (gx - p.x) / l; s.my = (gy - p.y) / l; m.dashLock = 1.2; }
      }
    }
  }
  // ---- steering: goal -> move vector with separation, obstacle & telegraph avoidance, unsticking
  if (gx != null && !s.dashP) {
    const b = world.arena && world.arena.bounds;
    if (b) { gx = Math.max(b.x + 50, Math.min(b.x + b.w - 50, gx)); gy = Math.max(b.y + 40, Math.min(b.y + b.h - 40, gy)); }
    const dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy);
    if (d > stop) { const k = Math.min(1, d / 70); s.mx = (dx / d) * k; s.my = (dy / d) * k; }
  }
  if (!s.dashP) {
    // V2: walk out of lingering pools / fire trails (the main damage source in the Sekhara and Pyrax fights)
    const hz = hazardAt(world, p.x, p.y, p.r * 0.5);
    if (hz) {
      const k = Math.min(1, 0.45 + hz.depth / 60);
      s.mx = s.mx * (1 - k) + hz.x * k * 1.4; s.my = s.my * (1 - k) + hz.y * k * 1.4;
      if (hz.depth > 70 && hpK < 0.6 && p.dashCd <= 0 && m.dashLock <= 0) { s.dash = s.dashP = true; s.mx = hz.x; s.my = hz.y; m.dashLock = 1; }
    }
    separate(world, p, s);
    avoidObstacles(world, p, s);
    if (m.unstick > 0) { s.mx = s.mx * 0.3 + m.ux; s.my = s.my * 0.3 + m.uy; }
    const ml = Math.hypot(s.mx, s.my);
    if (ml > 0.2 && stepUnsafe(world, p, s.mx / ml, s.my / ml)) {
      // try sidestepping around the warning, else hold position
      let ok = false;
      for (const rot of [0.8, -0.8, 1.6, -1.6]) {
        const c = Math.cos(rot), sn = Math.sin(rot), rx = (s.mx * c - s.my * sn) / ml, ry = (s.mx * sn + s.my * c) / ml;
        if (!stepUnsafe(world, p, rx, ry)) { s.mx = rx; s.my = ry; ok = true; break; }
      }
      if (!ok) { s.mx = 0; s.my = 0; }
    }
  }
  if (proj && !s.dashP) {
    s.mx = s.mx * 0.25 + proj.dx; s.my = s.my * 0.25 + proj.dy;
    if (proj.time < 0.16 && p.dashCd <= 0 && m.dashLock <= 0 && (hpK < 0.35 || proj.big)) { s.dash = s.dashP = true; s.mx = proj.dx; s.my = proj.dy; m.dashLock = 1.2; }
  }
  // stuck detection
  m.chkT -= dt;
  if (m.chkT <= 0) {
    const moved = Math.hypot(p.x - m.chkX, p.y - m.chkY);
    if (Math.hypot(s.mx, s.my) > 0.5 && moved < 14 && !p.praying && !p.reviving && p.casting <= 0) {
      const a = Math.atan2(s.my, s.mx) + (Math.random() < 0.5 ? 1.7 : -1.7);
      m.ux = Math.cos(a); m.uy = Math.sin(a); m.unstick = 0.55;
    }
    m.chkX = p.x; m.chkY = p.y; m.chkT = 0.4;
  }
  clampMove(s);
  return s;
}

/** Rank of p among the CPU-driven heroes by distance to (x, y) (+ biasFn(hero) px). Humans are never counted. */
function rankFor(world, p, x, y, biasFn) {
  const cost = (o) => Math.hypot(o.x - x, o.y - y) + (biasFn ? biasFn(o) : 0);
  const mine = cost(p);
  let rank = 0;
  for (const o of world.players) {
    if (o === p || o.downed || o.dead || !o._bot) continue;
    const c = cost(o);
    if (c < mine || (c === mine && o.slot < p.slot)) rank++;
  }
  return rank;
}
/** Praying preference: Rosa prays fastest, the tank would rather hold the line. */
const prayBias = (o) => (o.hero.id === 'rosa' ? -220 : ROLE[o.hero.id] === 'tank' ? 260 : 0);

/** Self-centered emergency skill while reviving / praying in a crowd. Returns true if a button was pressed. */
function panicSkill(world, p, m, s, id) {
  if (p.casting > 0 || (p.act && p.act.on)) return false;
  // V8 thief: Hana's tea garden / fan gust and Zahra's sun dance are self-centred panic buttons
  if ((id === 'hana' || id === 'zahra') && p.energy >= 100) { s.ult = s.ultP = true; return true; }
  if (id === 'hana' && p.skillCd <= 0 && world.nearestEnemy(p.x, p.y, 220)) { s.skill = s.skillP = true; return true; }
  // (never while a re-press would END something instead: Ma Chao's ride -> the panic press dismounted him at once)
  if (p.energy >= 100 && !p.onUltRepress && (id === 'bram' || id === 'gus' || id === 'rosa' || id === 'brakka' || id === 'sora' || id === 'rei' || id === 'liubei' || id === 'zhangfei' || id === 'zhaoyun' || id === 'machao' || id === 'brynn')) { s.ult = s.ultP = true; return true; }
  if (p.skillCd <= 0 && (id === 'yuki' || id === 'rosa' || id === 'gus' || id === 'bram' || id === 'brakka' || id === 'sera' || id === 'sora' || id === 'milo' || id === 'rei' || id === 'liubei' || id === 'guanyu' || id === 'zhangfei' || id === 'zhaoyun' || id === 'brynn')) {
    if (id === 'bram' || id === 'rei' || id === 'liubei' || id === 'guanyu' || id === 'zhangfei' || id === 'zhaoyun' || id === 'brynn') { const t = world.nearestEnemy(p.x, p.y, 200); if (!t) return false; aimAt(s, p, m, t, id); }
    if (id === 'sera' || id === 'sora' || id === 'milo') { const t = world.nearestEnemy(p.x, p.y, 320); if (!t) return false; holdAim(m, t.x, t.y, 0.5); aimAt(s, p, m, t, id); }
    s.skill = s.skillP = true; return true;
  }
  return false;
}

function clampMove(s) {
  const l = Math.hypot(s.mx, s.my);
  if (l > 1) { s.mx /= l; s.my /= l; }
}

function trackTarget(m, t, dt) {
  if (!t) { m.tvx = 0; m.tvy = 0; m._tt = null; return; }
  if (m._tt !== t) { m._tt = t; m.tpx = t.x; m.tpy = t.y; m.tvx = 0; m.tvy = 0; return; }
  const vx = (t.x - m.tpx) / Math.max(dt, 1e-3), vy = (t.y - m.tpy) / Math.max(dt, 1e-3);
  const k = Math.min(1, dt * 6);
  m.tvx += (Math.max(-600, Math.min(600, vx)) - m.tvx) * k; m.tvy += (Math.max(-600, Math.min(600, vy)) - m.tvy) * k;
  m.tpx = t.x; m.tpy = t.y;
}

/** Exact aim at the target (with projectile lead) or at a held ability point. */
function aimAt(s, p, m, t, id) {
  let x, y;
  if (m.relT > 0) { x = m.relX; y = m.relY; }   // a released skill / ult: keep its checked aim through the wind-up (releaseAim)
  else if (m.aimT > 0) { x = m.aimX; y = m.aimY; }
  else if (t) {
    x = t.x; y = t.y;
    const ps = PROJ_SPEED[id];
    if (ps) { const d = Math.hypot(x - p.x, y - p.y), lt = Math.min(0.6, d / ps); x += m.tvx * lt; y += m.tvy * lt; }
  } else return;
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
  s.ax = dx / d; s.ay = dy / d; s.aimActive = true; s.aimDist = d;
}

let HW = null;   // the world of the bot thinking now (botThink)
/** Foe motion seen by the bots (releaseAim leads a moving foe): enemy -> {x, y, t, vx, vy}, refreshed once per world frame. */
const FOE_V = new WeakMap();
let fvT = -1, fvW = null;
function trackFoes(world) {
  const now = world.time || 0;
  if (fvW === world && now === fvT) return;
  const dt = fvW === world ? now - fvT : 0;
  fvW = world; fvT = now;
  for (const e of world.enemies) {
    const o = FOE_V.get(e);
    if (!o || !(dt > 0) || dt > 0.25) { FOE_V.set(e, { x: e.x, y: e.y, vx: 0, vy: 0 }); continue; }
    const k = Math.min(1, dt * 8);
    o.vx += (Math.max(-500, Math.min(500, (e.x - o.x) / dt)) - o.vx) * k; o.vy += (Math.max(-500, Math.min(500, (e.y - o.y) / dt)) - o.vy) * k;
    o.x = e.x; o.y = e.y;
  }
}
function holdAim(m, x, y, t = 0.5) {
  m.aimX = x; m.aimY = y; m.aimT = t;
  // put on a foe / a pack (not an escape spot, an ally or open ground on purpose): releaseAim re-checks that the foes are still there
  m.aimFoe = !!HW && HW.enemies.some((e) => alive(e) && Math.hypot(e.x - x, e.y - y) < 140 + (e.r || 20));
}
/** Can the move hit this foe at all (not spawning in / invulnerable / hidden)? */
const castable = (e) => alive(e) && !e.invulnerable && e.state !== 'spawn';
/** Probe hit map of a BOT_CAST move (src/data/bot_cast.js) for a foe at (dx, dy) from the hero: 1 = hit when aimed straight at it,
 *  2 = hit only with the depth squash undone, 0 = the move cannot hit it from here. */
function castHit(R, dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax > R.r + 75) return 0;
  if (ay <= 45 && ax <= R.r + 30) return 1;   // the straight-ahead line (measured every 60 px)
  const i = Math.min(5, Math.round(ax / 150)), j = Math.round(ay / 90);
  if (j > 4) return 0;
  const bit = j * 6 + i;
  return (R.e >> bit) & 1 ? 1 : (R.q >> bit) & 1 ? 2 : 0;
}
/** AUTO / CPU cast check at the moment a skill / ult is pressed (user 2026-11-12: "มันปล่อยเวทลงพื้นที่ไม่มีมอนอยู่ แก้ไขให้เก่งขึ้น"; the
 *  2026-11-12 meter tools/bot_cast_waste.mjs: 20 % of the damaging casts hit nothing). For every move in BOT_CAST (its measured reach r, hit
 *  map e / q and travel time t, tools/bot_aim_probe.mjs): no press unless a live foe stands where the move REALLY hits from here; a held aim
 *  that was put on a foe but has no hittable foe left at it (moved off / died / past the reach - the cast would land on empty ground) moves
 *  to the hittable foe nearest to it; a moving foe is led by wind-up + t; squash-only spots are aimed with the depth squash undone so the
 *  path crosses the foe. The checked point is kept through the wind-up (m.relT). Buffs / heals / summons (not in BOT_CAST), healers with a
 *  hurt friend near and held points that were not on a foe (escape dives, ally spots) keep their aim; traps wait for a foe that is close
 *  or coming at him. Returns false = do not press now. */
function releaseAim(world, p, m, s, t, slot, allyHurt) {
  const H = p.hero, R = BOT_CAST[H.id + ':' + slot] || (H.kitId ? BOT_CAST[H.kitId + ':' + slot] : null);
  const st = H.stats && H.stats[slot], E = world.enemies;
  // a TRAP (Gan Ning / Sha Moke / Lu Meng / Yue Jin mines, the Bomber's land mine: armed, then set off by a foe walking on it) lies in front
  // of him on purpose: lay it only when a melee foe is close (200 px) or coming at him (it walks onto it), never for a foe walking away /
  // standing / a shooter
  if (st && (st.trig || st.trigger) && (st.arm != null || st.life)) {
    for (const e of E) {
      if (!castable(e) || (e.def && SHOOTERS.has(e.def.ai))) continue;   // shooters / casters stop far away: they never step on it
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
      if (d < 200) return true;
      const v = FOE_V.get(e);
      if (d < 320 && v && (v.vx * dx + v.vy * dy) / (d || 1) > 60) return true;
    }
    return false;
  }
  if (!R) return true;
  if (allyHurt && ROLE[H.kitId || H.id] === 'healer') return true;
  const hitAt = (x, y) => castHit(R, x - p.x, y - p.y);
  let near = null, nd = Infinity;
  for (const e of E) { if (!castable(e) || !hitAt(e.x, e.y)) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; near = e; } }
  if (!near) return false;   // nothing the move can hit from here: hold it
  let ax, ay, onFoe = true;
  if (m.aimT > 0) { ax = m.aimX; ay = m.aimY; onFoe = m.aimFoe; } else if (t && castable(t)) { ax = t.x; ay = t.y; } else { ax = near.x; ay = near.y; }
  if (onFoe) {
    let best = null, bd = Infinity;
    for (const e of E) { if (!castable(e) || !hitAt(e.x, e.y)) continue; const d = Math.hypot(e.x - ax, e.y - ay) - (e.r || 20); if (d < bd) { bd = d; best = e; } }
    if (bd > 110 || !hitAt(ax, ay)) { ax = best.x; ay = best.y; }
    // lead a moving foe by the wind-up + the move's own travel time (probe t), if the move still hits there
    const W0 = H.windup || {}, v = FOE_V.get(best), lead = Math.min(1.1, (slot === 'ult' ? W0.ult || 0.28 : W0.skill || 0.14) + (R.t || 0));
    if (v && (v.vx || v.vy)) { const lx = ax + v.vx * lead, ly = ay + v.vy * lead; if (hitAt(lx, ly)) { ax = lx; ay = ly; } }
    if (hitAt(ax, ay) === 2) {   // rolls / flies with the depth squashed: undo it so the path crosses the foe
      const dx = ax - p.x, dy = (ay - p.y) / 0.5, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx);
      ax = p.x + Math.cos(a) * d; ay = p.y + Math.sin(a) * d;
    }
  }
  const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy) || 1;
  s.ax = dx / d; s.ay = dy / d; s.aimActive = true; s.aimDist = d;
  const W = H.windup || {};
  m.relX = ax; m.relY = ay; m.relT = (slot === 'ult' ? W.ult || 0.28 : W.skill || 0.14) + 0.12;
  m.relR = R; m.relFoe = onFoe && hitAt(ax, ay) === 1;   // (squash-aimed points lie off the foe on purpose: not re-checked)
  return true;
}
/** Basic-attack reach of a hero without a REACH entry (the MTW generals): its own basic range (user 2026-10-30: the AUTO hero
 *  "ไม่ยอมตี" - the old 150 / 400 guess left spears and bows standing out of reach or walking past their range). */
function basicReach(H) {
  const b = H.stats && H.stats.basic, r = b && (b.range || b.reach || b.len);
  if (r > 0) return H.attackType === 'melee' ? Math.max(90, r * 0.9) : Math.min(900, r * 0.85);
  return H.attackType === 'melee' ? 150 : 400;
}
/** How far a skill / ult reaches from the caster (aim point limit + its own radius). */
function abilityReach(st, fallback) {
  if (!st) return fallback;
  const r = (st.range || st.reach || st.dist || st.len || 0) + (st.r || st.area || st.width || 0) * 0.6;
  return r > 0 ? r : fallback;
}

function mostHurtAlly(world, p) {
  let best = null, bk = 0.85;
  for (const a of world.players) {
    if (a === p || a.downed || a.dead) continue;
    const k = a.hp / a.maxHp;
    if (k < bk) { bk = k; best = a; }
  }
  return best;
}

/** Lateral lane (-1.5 .. 1.5) of p among the alive non-tank heroes, by slot. */
function laneOf(world, p) {
  let n = 0, i = 0;
  for (const o of world.players) {
    if (o.downed || o.dead || ROLE[o.hero.id] === 'tank') continue;
    if (o === p) i = n;
    n++;
  }
  return n > 1 ? i - (n - 1) / 2 : 0;
}

function separate(world, p, s) {
  let sx = 0, sy = 0;
  for (const o of world.players) {
    if (o === p || o.downed || o.dead) continue;
    const dx = p.x - o.x, dy = p.y - o.y, d2 = dx * dx + dy * dy;
    if (d2 < 125 * 125 && d2 > 0.01) { const d = Math.sqrt(d2), k = (125 - d) / 125; sx += (dx / d) * k; sy += (dy / d) * k; }
  }
  s.mx += sx * 1.5; s.my += sy * 1.5;
}

function avoidObstacles(world, p, s) {
  const obs = world.arena && world.arena.obstacles;
  const ml = Math.hypot(s.mx, s.my);
  if (!obs || ml < 0.2) return;
  const fx = s.mx / ml, fy = s.my / ml;
  for (const o of obs) {
    const ox = o.x - p.x, oy = o.y - p.y;
    const ahead = ox * fx + oy * fy;
    if (ahead < 0 || ahead > o.r + 110) continue;
    const lat = ox * -fy + oy * fx, clear = o.r + p.r + 12;
    if (Math.abs(lat) > clear) continue;
    // keep the side picked for this obstacle for a moment: with the obstacle dead ahead the sign of `lat` flipped
    // every few frames and the hero jittered in place behind it (a monster standing behind a flag pole)
    const m = p._bot, now = world.time || 0;
    let side = lat > 0 ? -1 : 1;
    if (m) { if (m.avoidO === o && now - m.avoidT < 0.8) side = m.avoidSide; else { m.avoidO = o; m.avoidSide = side; } m.avoidT = now; }
    const k = 1 - Math.abs(lat) / clear;
    s.mx += -fy * side * k * 1.2; s.my += fx * side * k * 1.2;
  }
}

// ------------------------------------------------------------------ skills & ultimates
/** Busy with an objective (praying, holding a mission spot, running to a goal) but 2+ foes are on him: still use skills / the
 *  ultimate (bug 2026-10-29: bots sat on a full ult next to a pack while doing the objective). */
function packAbilities(world, p, m, s, t, dT, id) {
  if (t && countIn(world.enemies, p.x, p.y, 350) >= 2) useAbilities(world, p, m, s, t, dT, id);
}
function useAbilities(world, p, m, s, t, dT, id) {
  const E = world.enemies;
  const ultOn = p.energy >= 100 && p.casting <= 0;
  m.fullT = ultOn ? (m.fullT || 0) + 1 / 60 : 0;
  const patient = m.fullT > 5;                    // don't sit on a full ult forever
  const hurtNow = p.hp < p.maxHp * 0.42;
  let wantSkill = false, wantUlt = false;
  const big = t && (t.boss || t.elite);
  switch (id) {
    case 'bram': {
      // Sunburst Bash: lunge + a 400 px light wall -> worth it on a line of foes / a big one / to close in;
      // Aegis of Dawn: a dome around him -> crowds, mobbed allies, incoming shots (it reflects them), or when hurt
      const crowd = countIn(E, p.x, p.y, 230);
      let shots = 0;
      for (const pr of world.projectiles) if (!pr.dead && pr.team !== p.team && Math.hypot(pr.x - p.x, pr.y - p.y) < 340) shots++;
      wantSkill = t && dT < 360 && (crowd >= 2 || big || dT > 150 || countIn(E, t.x, t.y, 170) >= 2);
      wantUlt = ultOn && (crowd >= 3 || (big && dT < 220) || allyMobbed(world, p, E) || shots >= 3 || ((hurtNow || patient) && crowd >= 1) || (hurtNow && countIn(E, p.x, p.y, 520) >= 3));
      break;
    }
    case 'gus': {
      const crowd = countIn(E, p.x, p.y, 300);
      const allies = world.playersInRadius(p.x, p.y, 400).length;
      wantSkill = (allies >= 2 && countIn(E, p.x, p.y, 600) >= 1) || crowd >= 3;
      wantUlt = ultOn && (crowd >= 3 || (big && dT < 290) || ((hurtNow || patient) && crowd >= 2));
      break;
    }
    case 'rosa': {
      let hurt = 0, low = false, dread = 0;
      for (const a of world.playersInRadius(p.x, p.y, 270)) { if (a.hp < a.maxHp * 0.8) hurt++; if (a.hp < a.maxHp * 0.6) low = true; if (a.sanity < 40) dread++; }
      wantSkill = low || hurt >= 2 || dread >= 2 || countIn(E, p.x, p.y, 230) >= 3;
      let sum = 0, n = 0, sanity = 0;
      for (const a of world.playersInRadius(p.x, p.y, 260)) { sum += a.hp / a.maxHp; sanity += a.sanity; n++; }
      wantUlt = ultOn && n > 0 && ((sum / n < 0.55) || (sanity / n < 40 && !p.safe) || (n >= 2 && countIn(E, p.x, p.y, 300) >= 5) || (patient && sum / n < 0.8));
      break;
    }
    case 'yuki': {
      const close = countIn(E, p.x, p.y, 185);
      wantSkill = close >= 2 || (close >= 1 && (p.hp < p.maxHp * 0.5 || big));
      if (ultOn) {
        const c = cluster(world, p, m, ultArea(p.hero) * 0.8, 700);
        if (c.n >= 4 || (c.boss && c.n >= 2) || (c.n >= 3 && (patient || hurtNow)) || (patient && c.n >= 2)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    case 'mira': {
      if (p.skillCd <= 0) {
        const c = cluster(world, p, m, 140, 620);
        if (c.n >= 3) { wantSkill = true; holdAim(m, c.x, c.y, 0.3); }
        else if (big && dT < 620) wantSkill = true;
      }
      if (ultOn) {
        const c = cluster(world, p, m, ultArea(p.hero) * 0.75, 720);
        if (c.n >= 4 || (c.boss && c.n >= 1) || (patient && c.n >= 2)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    case 'fen': {
      if (p.skillCd <= 0 && t) {
        let inCone = 0;
        const a0 = Math.atan2(t.y - p.y, t.x - p.x);
        for (const e of E) { if (!alive(e)) continue; const dx = e.x - p.x, dy = e.y - p.y; if (dx * dx + dy * dy < 560 * 560 && Math.abs(angleDiff(a0, Math.atan2(dy, dx))) < 0.55) inCone++; }
        wantSkill = inCone >= 3 || (big && dT < 600) || (inCone >= 2 && dT < 300);
      }
      if (ultOn) {
        const c = cluster(world, p, m, ultArea(p.hero) * 0.8, 760);
        if (c.n >= 4 || (c.boss && c.n >= 1) || (patient && c.n >= 2)) { wantUlt = true; holdAim(m, c.x, c.y, 0.7); }
      }
      break;
    }
    case 'brakka': {
      const near = countIn(E, p.x, p.y, 190), crowd = countIn(E, p.x, p.y, 300);
      wantSkill = near >= 2 || (big && dT < 170) || (near >= 1 && hurtNow);
      wantUlt = ultOn && (crowd >= 3 || (big && dT < 260) || ((hurtNow || patient) && crowd >= 1));
      break;
    }
    case 'sera': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        const c = cluster(world, p, m, sk.r * 0.85, sk.reach);
        const close = world.nearestEnemy(p.x, p.y, 240);
        if (c.n >= 3) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
        else if (close && (countIn(E, p.x, p.y, 240) >= 2 || hurtNow || close.elite || close.boss)) { wantSkill = true; holdAim(m, close.x, close.y, 0.5); }
        else if (big && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.5); }
      }
      if (ultOn) {
        const L = lineBest(world, p, m, ul.len * 0.95, ul.width / 2);
        if (L.n >= 4 || (L.big && L.n >= 2) || ((patient || hurtNow) && L.n >= 2) || (patient && L.big)) { wantUlt = true; holdAim(m, L.x, L.y, 0.7); }
      }
      break;
    }
    case 'garrick': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        const L = lineBest(world, p, m, sk.range * 0.9, 34);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.8); }
        else if (t && dT < sk.range * 0.85 && (t.hp > 60 || hurtNow)) wantSkill = true;
      }
      if (ultOn) {
        const L = lineBest(world, p, m, ul.dist + 60, 70), adj = countIn(E, p.x, p.y, 130);
        if (L.n >= 3 || (L.big && p.hp > p.maxHp * 0.4) || (patient && L.n >= 2) || (adj >= 2 && hurtNow && L.n >= 1)) { wantUlt = true; holdAim(m, L.x, L.y, 0.5); }
      }
      break;
    }
    case 'sora': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        const c = cluster(world, p, m, sk.r * 0.8, sk.reach);
        const close = world.nearestEnemy(p.x, p.y, 260);
        if (c.n >= 3 || (c.boss && c.n >= 2)) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
        else if (close && (countIn(E, p.x, p.y, 260) >= 2 || hurtNow || close.elite || close.boss)) { wantSkill = true; holdAim(m, close.x, close.y, 0.5); }
        else if (big && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.5); }
        else if (patient && c.n >= 2) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
      }
      if (ultOn) {
        const around = countIn(E, p.x, p.y, ul.r * 0.95), near = countIn(E, p.x, p.y, 170);
        const boss = world.nearestEnemy(p.x, p.y, ul.r, (e) => e.boss || e.elite);
        wantUlt = around >= 3 || near >= 2 || (boss && around >= 1 && (p.hp < p.maxHp * 0.7 || patient)) || ((hurtNow || patient) && around >= 2)
          || (m.fullT > 9 && countIn(E, p.x, p.y, ul.r + 100) >= 1);   // don't sit on a full Nova forever
      }
      break;
    }
    // ---------------------------------------------------------------- V5 heroes
    case 'thorgar': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        const L = lineBest(world, p, m, sk.range * 0.85, 46);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.6); }
        else if (dT < sk.range * 0.8 && (t.hp > 50 || hurtNow || countIn(E, t.x, t.y, sk.splashR) >= 2)) wantSkill = true;
      }
      if (ultOn) {
        // the keg needs ~3.5 s: aim at packs, bosses and elites (they move less)
        const c = cluster(world, p, m, ul.r * 0.7, ul.reach);
        if (c.n >= 5 || (c.boss && c.n >= 2) || (patient && c.n >= 3) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.8); }
      }
      break;
    }
    case 'rei': {
      const sk = p.hero.stats.skill;
      const crowd = countIn(E, p.x, p.y, 220);
      if (p.skillCd <= 0 && t && dT < sk.dist + 80 && (t.hp > 25 || big || dT > 130)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      // Vanish: in a crowd, when hurt, on a boss, or when monsters are swinging at him
      let onMe = 0;
      for (const e of E) if (alive(e) && e.target === p && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 260 * 260) onMe++;
      wantUlt = ultOn && !(p.vanishT > 0) && (crowd >= 3 || onMe >= 3 || (hurtNow && crowd >= 1) || (big && dT < 220) || (patient && crowd >= 1));
      break;
    }
    case 'milo': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0) {
        const c = cluster(world, p, m, sk.r * 0.8, sk.reach);
        const close = world.nearestEnemy(p.x, p.y, 220);
        if (c.n >= 3 || (c.boss && c.n >= 2)) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
        else if (close && (countIn(E, p.x, p.y, 220) >= 2 || hurtNow)) { wantSkill = true; holdAim(m, close.x, close.y, 0.5); }   // knock them away
        else if (big && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.5); }
      }
      if (ultOn) {
        const c = cluster(world, p, m, ultArea(p.hero) * 0.75, 720);
        const allies = c.n ? world.playersInRadius(c.x, c.y, ultArea(p.hero) + 60).length : 0;
        if (c.n >= 4 || (c.boss && c.n >= 1) || (allies >= 2 && c.n >= 2) || (patient && c.n >= 2)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- V5.1 Liu Bei
    case 'liubei': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        // the two dragon waves pierce: line them up through a pack, else slash whatever is in front
        const L = lineBest(world, p, m, sk.range * 0.85, sk.width * 0.45);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.45); }
        else if (dT < 260 && (t.hp > 30 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      if (ultOn) {
        // Oath of Benevolence: heal + attack speed for everyone inside r -> when the party around him is hurt,
        // someone is low, a boss fight is on with friends close, or he has sat on it too long
        let n = 0, sum = 0, low = false;
        for (const a of world.players.concat(world.allies || [])) {
          if (a.downed || a.dead || a.out || Math.hypot(a.x - p.x, a.y - p.y) > ul.r * 0.9) continue;
          n++; sum += a.hp / a.maxHp; if (a.hp < a.maxHp * 0.4) low = true;
        }
        const avg = n ? sum / n : 1, fight = countIn(E, p.x, p.y, ul.r);
        wantUlt = (n >= 2 && avg < 0.62) || low || (hurtNow && fight >= 1) || (big && n >= 2 && dT < 400) || (n >= 3 && fight >= 4) || (patient && fight >= 2) || m.fullT > 10;
      }
      break;
    }
    // ---------------------------------------------------------------- V7 Spearmen
    case 'guanyu': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        // the dragon pierces a 150 px wide lane: line it up through a pack, else send it at whatever is close
        const L = lineBest(world, p, m, sk.range * 0.85, sk.width * 0.45);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.45); }
        else if (dT < 320 && (t.hp > 30 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      if (ultOn) {
        // Descending Green Dragon: big slam + 3 s ring -> packs, bosses, or when hurt in a fight
        const c = cluster(world, p, m, ul.r * 0.75, 720);
        if (c.n >= 4 || (c.boss && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 10 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    case 'zhangfei': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t) {
        let inCone = 0;
        const a0 = Math.atan2(t.y - p.y, t.x - p.x), half = (sk.arc * Math.PI / 180) / 2 + 0.1;
        for (const e of E) { if (!alive(e)) continue; const dx = e.x - p.x, dy = e.y - p.y; if (dx * dx + dy * dy < sk.range * sk.range * 0.8 && Math.abs(angleDiff(a0, Math.atan2(dy, dx))) < half) inCone++; }
        if (inCone >= 2 || (big && dT < sk.range * 0.8) || (dT < 260 && (t.hp > 30 || hurtNow))) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      // Drunken Fury: self buff + frenzy slashes around him -> wade into crowds, bosses, or when hurt
      const crowd = countIn(E, p.x, p.y, 300);
      wantUlt = ultOn && !(p.rage && p.rage.t > 0) && (crowd >= 3 || (big && dT < 300) || ((hurtNow || patient) && crowd >= 1));
      break;
    }
    // ---------------------------------------------------------------- V8 nature (abilities_v8/nature.js)
    // ---------------------------------------------------------------- V10 Zhao Yun (abilities_v10.js)
    case 'zhaoyun': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        // White Dragon Charge: dash THROUGH a lane of foes (dist + the finishing thrust), else charge whatever is close
        const L = lineBest(world, p, m, sk.dist + sk.thrustR * 0.6, sk.hitR);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.3); }
        else if (dT < sk.dist + 60 && (t.hp > 25 || hurtNow || big)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      }
      if (ultOn) {
        // Break Through the Ranks: warp behind a pack / boss / backline foe in reach and flurry it
        const c = cluster(world, p, m, ul.r * 0.9, ul.range * 0.95);
        const adj = countIn(E, p.x, p.y, 150);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (big && dT < ul.range) || (hurtNow && adj >= 2 && c.n >= 1) || (patient && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.5); }
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Brynn (abilities_brynn.js)
    case 'brynn': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // seconds with a FULL ult bar (unlike m.fullT this is not reset by her own lunge cast time)
      m.brFull = p.energy >= 100 ? (m.brFull || 0) + 1 / 60 : 0;
      if (ultOn) {
        // Rallying Whirl: whirls around her + shockwave + team ATK buff -> crowds, bosses, duels, allies close by, or hurt
        const crowd = countIn(E, p.x, p.y, ul.r + 30), near = countIn(E, p.x, p.y, ul.ringR);
        const allies = world.playersInRadius(p.x, p.y, ul.buffR).length;
        // full ult: 2+ foes inside ~200 px, a big foe / duel opponent in ring reach, allies fighting next to her (the
        // rally buff), or she has sat on it / is hurt with anything inside the shockwave ring
        wantUlt = crowd >= 2 || (big && dT < ul.r + 30) || (world._battle && t && dT < ul.ringR) || (allies >= 2 && near >= 1) || ((hurtNow || patient || m.brFull > 4) && near >= 1) || (world._battle && t && m.brFull > 6 && dT < 420);
      }
      // when she decides to whirl, hold the lunge for 1 s (its dash + cast time would carry her out of the pack and keep
      // the ult from firing); then the lunge is free again for 2 s (Training Arena: ult always full)
      if (wantUlt && (!m.brUltAt || world.time - m.brUltAt > 3)) m.brUltAt = world.time;
      const holdLunge = wantUlt && m.brUltAt && world.time - m.brUltAt < 1.0;
      if (p.skillCd <= 0 && t && !holdLunge) {
        // Lunge Bash: dash THROUGH a lane of foes (stuns each), else lunge at whatever is close / a big target
        const L = lineBest(world, p, m, sk.dist + 40, sk.hitR);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.3); }
        else if (dT < sk.dist + 40 && (t.hp > 20 || hurtNow || big || world._battle)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Ma Chao (abilities_v10.js)
    case 'machao': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t) {
        // Stampede of Light pierces a LANE: aim down the line with the most foes, else at a target in reach
        const L = lineBest(world, p, m, sk.len * 0.92, sk.width * 0.5);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.35); }
        else if (dT < sk.len * 0.75 && (t.hp > 20 || hurtNow || big || patient)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      if (ultOn && !p._mcRide) {
        // Iron Cavalry: ride into a pack (3+ foes), a boss / elite, a duel (Bot Battle), or when hurt with foes close
        const crowd = countIn(E, p.x, p.y, 420);
        wantUlt = crowd >= 3 || (big && dT < 420) || (world._battle && t && dT < 480) || ((hurtNow || patient) && crowd >= 1);
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Zhuge Liang (abilities_v10.js)
    case 'zhugeliang': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0) {
        // White Dragon Flock: dive onto the densest pack in reach, a big target, or whatever crowds him
        const c = cluster(world, p, m, sk.r * 0.8, sk.reach);
        const close = world.nearestEnemy(p.x, p.y, 280);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
        else if (close && (hurtNow || countIn(E, p.x, p.y, 280) >= 2 || close.elite || close.boss)) { wantSkill = true; holdAim(m, close.x, close.y, 0.5); }
        else if (t && dT < sk.reach && (big || patient || t.hp > 25)) { wantSkill = true; holdAim(m, t.x, t.y, 0.5); }
      }
      if (ultOn) {
        // Call the East Wind hits the WHOLE room: cast when several foes are up (or a boss / a duel), never to re-up a
        // storm that still has plenty of time left (a recast only refreshes it)
        const side = p._side === 'red' || p.team === 'red' ? 'red' : 'blue';
        const st = world._eastWind && world._eastWind[side];
        const left = st && !st.dead ? st.data.left : 0;
        // V10 Pang Tong: one storm rules the sky - do not wipe out an ALLY Ember Storm that still has plenty of time
        const em = world._emberStorm && world._emberStorm[side], ys = world._yellowSky && world._yellowSky[side];
        const allyLeft = Math.max(em && !em.dead && em.data.left > 0 ? em.data.left : 0, ys && !ys.dead && ys.data.left > 0 ? ys.data.left : 0);   // + Zhang Jiao's Yellow Sky
        let n = 0, boss = false;
        for (const e of E) if (alive(e)) { n++; if (e.boss || e.elite) boss = true; }
        wantUlt = left < 3 && allyLeft >= 0 && n >= 1 && (n >= 3 || boss || hurtNow || patient || (world._battle && n >= 1));   // 2026-11-06: ally weathers no longer cut each other, so no wait for an ally storm
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Pang Tong (abilities_v10.js)
    case 'pangtong': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0) {
        // Chain-Link Stratagem roots EVERY foe in the circle: the densest pack in reach, a boss / elite, a duel foe,
        // or whatever is crowding him (root them before they reach the fragile mage)
        const c = cluster(world, p, m, sk.r * 0.85, sk.reach);
        const close = world.nearestEnemy(p.x, p.y, 300);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.45); }
        else if (close && (hurtNow || countIn(E, p.x, p.y, 300) >= 2 || close.elite || close.boss || world._battle)) { wantSkill = true; holdAim(m, close.x, close.y, 0.45); }
        else if (t && dT < sk.reach && (big || patient || t.hp > 25 || world._battle)) { wantSkill = true; holdAim(m, t.x, t.y, 0.45); }
      }
      if (ultOn) {
        // Ember Storm burns the WHOLE room: cast on 3+ foes, a boss / elite, a duel, or when hurt / waited long; never
        // to re-up his own storm that still has time left, and never to wipe out an ALLY Zhuge Liang's east wind that
        // still has plenty of time (one storm rules the sky: the newest replaces the other) unless a boss is up
        const side = p._side === 'red' || p.team === 'red' ? 'red' : 'blue';
        const mine = world._emberStorm && world._emberStorm[side];
        const left = mine && !mine.dead && mine.data.left > 0 ? mine.data.left : 0;
        const ally = world._eastWind && world._eastWind[side], ys = world._yellowSky && world._yellowSky[side];
        const allyLeft = Math.max(ally && !ally.dead && ally.data.left > 0 ? ally.data.left : 0, ys && !ys.dead && ys.data.left > 0 ? ys.data.left : 0);   // + Zhang Jiao's Yellow Sky
        let n = 0, boss = false;
        for (const e of E) if (alive(e)) { n++; if (e.boss || e.elite) boss = true; }
        wantUlt = left < 3 && allyLeft >= 0 && n >= 1 && (n >= 3 || boss || hurtNow || patient || (world._battle && n >= 1));
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Huang Zhong (abilities_v10.js)
    case 'huangzhong': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) {
        // Crane-Feather Seeker locks onto ONE foe: a boss / elite, a duel foe, a tough foe, or whatever is closing in
        if (big || world._battle || t.hp > 40 || hurtNow || patient || dT < 260) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      if (ultOn) {
        // Rain of Mount Dingjun: the densest pack in reach (3+), a boss / elite, a duel foe, or when he waited long
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C014 XIAHOU YUAN (abilities_xiahouyuan.js)
    case 'xiahouyuan': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Venom Volley: 3 arrows at ONE foe - a boss / elite, a duel foe, a tough foe, or whatever is closing in
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95 && (big || world._battle || t.hp > 40 || hurtNow || patient || dT < 300)) { wantSkill = true; holdAim(m, t.x, t.y, 0.5); }
      if (ultOn) {
        // Venom Rain: the densest pack in reach (3+), a boss / elite, a duel foe, or when he waited long
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C113 HAN SUI (abilities_hansui.js)
    case 'hansui': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Piercing Shot goes through a whole line: a pack in reach (2+ along the aim), a boss / elite, a duel foe, or whatever closes in
      if (p.skillCd <= 0 && t && dT < sk.len * 0.8) {
        const line = countIn(E, (p.x + t.x) / 2, (p.y + t.y) / 2, Math.max(120, dT / 2));
        if (line >= 2 || big || world._battle || hurtNow || dT < 300) { wantSkill = true; holdAim(m, t.x, t.y, 0.4); }
      }
      if (ultOn) {
        // Iron Arrow Storm: the densest pack in reach (3+), a boss / elite, a duel foe, or when he waited long
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C115 YUAN TAN (abilities_yuantan.js)
    case 'yuantan': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Frost Arrow freezes ONE foe: a boss / elite, a duel foe, a tough foe, or whatever is closing in
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95 && (big || world._battle || t.hp > 40 || hurtNow || patient || dT < 300)) { wantSkill = true; holdAim(m, t.x, t.y, 0.4); }
      if (ultOn) {
        // Blizzard Volley: the densest pack in reach (3+), a boss / elite, a duel foe, or when he waited long
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C150 HUO JUN (abilities_huojun.js)
    case 'huojun': {
      const ul = p.hero.stats.ult;
      // Tide Quiver: whenever a foe is in arrow range (it powers up his own arrows)
      if (p.skillCd <= 0 && t && dT < p.hero.stats.basic.range * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.len * 0.85) {
        // Tidal Surge down the line: a pack along the aim (2+), a boss / elite, a duel foe, or when he waited long
        const line = countIn(E, (p.x + t.x) / 2, (p.y + t.y) / 2, Math.max(140, dT / 2));
        if (line >= 2 || big || world._battle || patient || hurtNow || m.fullT > 9) { wantUlt = true; holdAim(m, t.x, t.y, 0.5); }
      }
      break;
    }
    // ---------------------------------------------------------------- C015 XU HUANG (abilities_xuhuang.js)
    case 'xuhuang': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Spinning Axe down the line: a pack along the aim (2+), a boss / elite, a duel foe, or whatever is in reach
      if (p.skillCd <= 0 && t && dT < sk.len * 0.9) {
        const line = countIn(E, (p.x + t.x) / 2, (p.y + t.y) / 2, Math.max(120, dT / 2));
        if (line >= 2 || big || world._battle || patient || hurtNow || dT < 200) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      // Axe Cyclone (12 s): when foes crowd him (2+ close), a boss / elite or a duel foe is close
      if (ultOn && t && dT < ul.r * 1.6 && (countIn(E, p.x, p.y, ul.r * 1.4) >= 2 || big || world._battle || hurtNow)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C016 ZHANG LIAO (abilities_zhangliao.js)
    case 'zhangliao': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Black Dragon Charge down the line: a pack along the aim (2+), a boss / elite, a duel foe, or whatever is in reach
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) {
        const line = countIn(E, (p.x + t.x) / 2, (p.y + t.y) / 2, Math.max(120, dT / 2));
        if (line >= 2 || big || world._battle || patient || hurtNow || dT < 250) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      // Dragon Whirlwind: when foes crowd him (2+ close), or a boss / elite / duel foe is close
      if (ultOn && t && dT < ul.r * 1.1 && (countIn(E, p.x, p.y, ul.r) >= 2 || big || world._battle || hurtNow)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C109 JI LING (abilities_jiling.js): self buffs when a fight is on
    case 'jiling': {
      if (p.skillCd <= 0 && t && dT < 320) wantSkill = true;
      if (ultOn && t && dT < 260 && (big || world._battle || hurtNow || countIn(E, p.x, p.y, 300) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C124 GONGSUN DU (abilities_gongsundu.js)
    case 'gongsundu': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Piercing Lunge: dive at a foe within the dash, more eagerly at a boss / elite / duel foe or a line of foes
      if (p.skillCd <= 0 && t && dT < sk.dist + 80 && dT > 90) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      // Thousand Thrusts: foes in front within reach (2+), a boss / elite or a duel foe
      if (ultOn && t && dT < ul.range * 0.9 && (countIn(E, t.x, t.y, 140) >= 2 || big || world._battle || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.5); }
      break;
    }
    // ---------------------------------------------------------------- C019 GUO JIA (abilities_guojia.js)
    case 'guojia': {
      const sk = p.hero.stats.skill;
      // Avalanche Snowball: roll it at a pack in line (2+), a boss / elite / duel foe, or whatever closes in
      if (p.skillCd <= 0 && t && dT < sk.len + sk.blastR * 0.6) {
        const c = cluster(world, p, m, sk.blastR * 0.8, sk.len + sk.blastR * 0.5);
        if (c.n >= 2 || big || world._battle || hurtNow || dT < 280) { wantSkill = true; holdAim(m, c.n >= 2 ? c.x : t.x, c.n >= 2 ? c.y : t.y, 0.4); }
      }
      // Eternal Winter covers the whole room: several foes up, a boss / duel, never to re-up a winter that still runs
      const wr = world._winter && world._winter[p.team || 'player'];
      if (ultOn && !(wr && !wr.dead && wr.data.left > 3) && (countIn(E, p.x, p.y, 1400) >= 3 || big || world._battle || m.fullT > 8)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C018 XIAHOU DUN (abilities_xiahoudun.js)
    case 'xiahoudun': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Black Thunder Cleave: one big hit - a boss / elite / duel foe or the toughest foe in reach
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95 && (big || world._battle || t.hp > 40 || hurtNow || dT < 200)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      // One-Eyed Fury: when the fight is on (foes close to him) - better with allies around
      if (ultOn && t && dT < 300 && (big || world._battle || countIn(E, p.x, p.y, 350) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C122 GONGSUN GONG (abilities_gongsungong.js)
    case 'gongsungong': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn) {
        // Frost Cyclone: the densest pack in reach (3+), a boss / elite, a duel foe, or when he waited long
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C138 CHEN DENG (abilities_chendeng.js)
    case 'chendeng': {
      const ul = p.hero.stats.ult;
      // Tide Blessing: when the fight is on (a foe in range)
      if (p.skillCd <= 0 && t && dT < 760) wantSkill = true;
      if (ultOn) {
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C020 SIMA YI (abilities_simayi.js)
    case 'simayi': {
      const sk = p.hero.stats.skill;
      // Spirit Fox Pack: foes around him (the foxes pick them by themselves)
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      // Wolf's Aegis: when the fight is on
      if (ultOn && t && dT < 600 && (big || world._battle || countIn(E, p.x, p.y, 600) >= 2 || hurtNow || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C072 ZHUGE JIN (abilities_zhugejin.js)
    case 'zhugejin': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn) {
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C021 SUN QUAN (abilities_sunquan.js)
    case 'sunquan': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.8) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < 400 && (big || world._battle || countIn(E, p.x, p.y, 400) >= 2 || hurtNow || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C023 ZHOU TAI (abilities_zhoutai.js)
    case 'zhoutai': {
      if (p.skillCd <= 0 && t && dT < 300) wantSkill = true;
      if (ultOn && t && dT < 450 && (big || world._battle || hurtNow || countIn(E, p.x, p.y, 400) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C022 GAN NING (abilities_ganning.js)
    case 'ganning': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Hidden Fire Mine (a trap at his feet): plant it toward a foe that is coming at him / close by, so it walks onto it
      if (p.skillCd <= 0 && t && dT < 450) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn) {
        const c = cluster(world, p, m, ul.spread, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C024 TAISHI CI (abilities_taishici.js)
    case 'taishici': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < ul.reach * 0.9 && (big || world._battle || hurtNow || countIn(E, t.x, t.y, ul.hopR) >= 2 || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C025 SUN CE (abilities_sunce.js)
    case 'sunce': {
      if (p.skillCd <= 0 && t && dT < 880) wantSkill = true;
      // Tiger Comet Shot: 3 s charge - only when the foes are lined up in front, or a boss / duel foe, and he is not getting hit hard
      if (ultOn && t && dT < 1000 && (big || world._battle || countIn(E, t.x, t.y, 260) >= 3 || m.fullT > 8)) { wantUlt = true; holdAim(m, t.x, t.y, 0.6); }
      break;
    }
    // ---------------------------------------------------------------- C065 CAO HONG (abilities_caohong.js)
    case 'caohong': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn) {
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C026 LU MENG (abilities_lumeng.js)
    case 'lumeng': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 450) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }   // Frost Mine: a trap toward a foe coming at him
      if (ultOn) {
        const c = cluster(world, p, m, ul.spread, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C120 CAI MAO (abilities_caimao.js)
    case 'caimao': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn) {
        const c = cluster(world, p, m, ul.r, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C126 GONGSUN XI (abilities_gongsunxi.js)
    case 'gongsunxi': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 900) wantSkill = true;
      if (ultOn) {
        const c = cluster(world, p, m, ul.r, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C027 SUN JIAN (abilities_sunjian.js)
    case 'sunjian': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.r * 0.8 && (big || world._battle || countIn(E, p.x, p.y, sk.r) >= 2 || hurtNow)) wantSkill = true;
      if (ultOn && t && countIn(E, p.x, p.y, ul.r) >= 2 || (ultOn && t && dT < ul.r && (big || world._battle || m.fullT > 6))) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C030 LU XUN (abilities_luxun.js)
    case 'luxun': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < 850 && (big || world._battle || countIn(E, t.x, t.y, 260) >= 2 || m.fullT > 8)) { wantUlt = true; holdAim(m, t.x, t.y, 1.0); }
      break;
    }
    // ---------------------------------------------------------------- C028 LING TONG (abilities_lingtong.js)
    case 'lingtong': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < 450 && (big || world._battle || hurtNow || countIn(E, p.x, p.y, 400) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C029 ZHOU YU (abilities_zhouyu.js)
    case 'zhouyu': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && (big || world._battle || countIn(E, p.x, p.y, 900) >= 3 || m.fullT > 8)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C082 ZHU JUN (abilities_zhujun.js)
    case 'zhujun': {
      if (p.skillCd <= 0 && t && dT < 900) wantSkill = true;
      if (ultOn && t && dT < 1000 && (big || world._battle || countIn(E, p.x, p.y, 900) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C111 DING YUAN (abilities_dingyuan.js)
    case 'dingyuan': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 900) wantSkill = true;
      if (ultOn && t && dT < ul.range * 0.95 && (big || world._battle || t.hp > 30 || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C031 LU BU (abilities_lubu2.js)
    case 'lubu2': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.len * 0.8) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && !p._lb2Ride) { const crowd = countIn(E, p.x, p.y, 420); wantUlt = crowd >= 2 || (big && dT < 420) || (world._battle && t && dT < 480) || m.fullT > 6; }
      break;
    }
    // ---------------------------------------------------------------- C032 YUAN SHU (abilities_yuanshu.js)
    case 'yuanshu': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) { const c = cluster(world, p, m, sk.r * 0.8, sk.reach); if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.35); } else if (t && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); } }
      if (ultOn && t && dT < ul.range * 0.95 && (big || world._battle || t.hp > 30 || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.7); }
      break;
    }
    // ---------------------------------------------------------------- C033 YUAN SHAO (abilities_yuanshao.js)
    case 'yuanshao': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0) { const c = cluster(world, p, m, sk.r, sk.reach); if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.35); } else if (t && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); } }
      if (ultOn && (hurtNow || countIn(E, p.x, p.y, 380) >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C067 YUE JIN (abilities_yuejin.js)
    case 'yuejin': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 450) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }   // Earth Mine: a trap toward a foe coming at him
      if (ultOn) { const c = cluster(world, p, m, ul.r, ul.reach); if (c.n >= 2 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || (m.fullT > 8 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); } }
      break;
    }
    // ---------------------------------------------------------------- C141 ZHUGE KE (abilities_zhugeke.js)
    case 'zhugeke': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 900) wantSkill = true;
      if (ultOn && t && dT < ul.reach * 0.95 && (big || world._battle || t.hp > 30 || countIn(E, t.x, t.y, ul.r) >= 2 || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.6); }
      break;
    }
    // ---------------------------------------------------------------- C061 DONG ZHUO (abilities_dongzhuo.js)
    case 'dongzhuo': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) { const c = cluster(world, p, m, sk.r, sk.reach); if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.35); } else if (t && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); } }
      if (ultOn && (countIn(E, p.x, p.y, ul.r) >= 2 || (big && dT < ul.r) || (world._battle && t && dT < ul.r) || (m.fullT > 6 && t && dT < ul.r))) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C034 ZHANG HE (abilities_zhanghe.js)
    case 'zhanghe': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) { const c = cluster(world, p, m, sk.r, sk.reach); if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.3); } else if (t && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); } }
      if (ultOn && (countIn(E, p.x, p.y, ul.r) >= 2 || (big && dT < ul.r) || (world._battle && t && dT < ul.r) || (m.fullT > 6 && t && dT < ul.r))) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C133 YAN GANG (abilities_yangang.js)
    case 'yangang': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 700) wantSkill = true;
      if (ultOn && t && dT < ul.range * 0.95 && (big || world._battle || t.hp > 30 || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C035 GONGSUN ZAN (abilities_gongsunzan.js)
    case 'gongsunzan': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.dist * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && !p._gszRide) { const crowd = countIn(E, p.x, p.y, 420); wantUlt = crowd >= 2 || (big && dT < 420) || (world._battle && t && dT < 480) || m.fullT > 6; }
      break;
    }
    // ---------------------------------------------------------------- C036 YAN LIANG (abilities_yanliang.js)
    case 'yanliang': {
      if (p.skillCd <= 0 && t && dT < 600) wantSkill = true;
      if (ultOn && t && (big || world._battle || hurtNow || countIn(E, p.x, p.y, 400) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C125 GONGSUN FAN (abilities_gongsunfan.js)
    case 'gongsunfan': {
      if (p.skillCd <= 0 && t && dT < 500) wantSkill = true;
      if (ultOn && t && (big || world._battle || hurtNow || countIn(E, p.x, p.y, 400) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C059 ZHANG BAO (abilities_zhangbao2.js)
    case 'zhangbao2': {
      if (p.skillCd <= 0 && t && dT < 500) wantSkill = true;
      if (ultOn && t && dT < 650 && (big || world._battle || countIn(E, p.x, p.y, 500) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C058 GUAN XING (abilities_guanxing.js)
    case 'guanxing': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT > 160 && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.range * 0.95 && (big || world._battle || t.hp > 30 || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C037 WEN CHOU (abilities_wenchou.js)
    case 'wenchou': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && !(p._wcMarkUntil > world.time) && (hurtNow || p.hp < p.maxHp * 0.5 || big || world._battle || countIn(E, p.x, p.y, 400) >= 3)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C075 HAN DANG (abilities_handang.js)
    case 'handang': {
      if (p.skillCd <= 0 && t && dT < 500) wantSkill = true;
      if (ultOn && t && (big || world._battle || hurtNow || countIn(E, p.x, p.y, 400) >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C038 MENG HUO (abilities_menghuo.js)
    case 'menghuo': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.8) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.reach * 0.95 && (countIn(E, t.x, t.y, ul.r) >= 2 || big || world._battle || hurtNow || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C039 CHEN GONG (abilities_chengong.js)
    case 'chengong': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && (E.length >= 3 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C051 XU SHU (abilities_xushu.js)
    case 'xushu': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && (E.length >= 3 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C052 MA SU (abilities_masu.js)
    case 'masu': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.len * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && t && dT < ul.reach && (countIn(E, t.x, t.y, ul.r) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C053 MA LIANG (abilities_maliang.js)
    case 'maliang': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && t && dT < ul.reach && (countIn(E, t.x, t.y, ul.r) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C054 ZHOU CANG (abilities_zhoucang.js)
    case 'zhoucang': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < ul.reach * 0.95 && (countIn(E, t.x, t.y, ul.r) >= 2 || big || world._battle || hurtNow || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C055 GUAN PING (abilities_guanping.js)
    case 'guanping': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && (countIn(E, p.x, p.y, sk.r) >= 2 || big || world._battle)) wantSkill = true;
      if (ultOn && t && dT < ul.r * 1.5 && (countIn(E, p.x, p.y, ul.r * 1.5) >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C056 SHA MOKE (abilities_shamoke.js)
    case 'shamoke': {
      const ul = p.hero.stats.ult;
      // (fix 2026-11-06) Dynamite Trap like the other trap heroes (Gan Ning's mine): plant it toward a foe coming at him. He kites
      // at ~380 px, so the old 'closer than 260 px' almost never came and the CPU Sha Moke never laid a trap in a whole soak run
      if (p.skillCd <= 0 && t && dT < 450) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.reach * 0.95 && (countIn(E, t.x, t.y, ul.spread * 1.3) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C057 MA DAI (abilities_madai.js)
    case 'madai': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && t && dT < ul.reach * 0.95 && (countIn(E, t.x, t.y, ul.r) >= 2 || big || world._battle || hurtNow || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C060 YAN YAN (abilities_yanyan.js)
    case 'yanyan': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.reach * 0.95 && ((t.status && t.status.stun > 0.5) || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.5); }
      break;
    }
    // ---------------------------------------------------------------- C062 CAO PI (abilities_caopi.js)
    case 'caopi': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.9 && !(t._cpMarkUntil > world.time + 5)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < 500 && (E.length >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C063 CAO ZHI (abilities_caozhi.js)
    case 'caozhi': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.4); }
      if (ultOn && (E.length >= 3 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C064 JIA XU (abilities_jiaxu.js)
    case 'jiaxu': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.len * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && t && dT < ul.reach && (countIn(E, t.x, t.y, ul.r) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C066 PANG DE (abilities_pangde.js)
    case 'pangde': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < 400 && (big || world._battle || hurtNow || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C078 XU SHENG (abilities_xusheng.js)
    case 'xusheng': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < 400 && (big || world._battle || hurtNow || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C076 CHENG PU (abilities_chengpu.js)
    case 'chengpu': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.len * 0.85) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C077 HUANG GAI (abilities_huanggai.js)
    case 'huanggai': {
      if (p.skillCd <= 0 && (hurtNow || (t && dT < 400) || world._battle)) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.len * 0.9) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C080 CHEN WU (abilities_chenwu.js)
    case 'chenwu': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, 220) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C105 WANG KUANG (abilities_wangkuang.js)
    case 'wangkuang': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < 220) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C081 LU ZHI (abilities_luzhi.js)
    case 'luzhi': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.len * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.r * 1.1 && (countIn(E, p.x, p.y, p.hero.stats.ult.r) >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C110 YU SHE (abilities_yushe.js)
    case 'yushe': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.r && (countIn(E, p.x, p.y, p.hero.stats.ult.r) >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C117 YUAN SHANG (abilities_yuanshang.js)
    case 'yuanshang': {
      if (p.skillCd <= 0 && t && dT < 300) wantSkill = true;
      if (ultOn && t && dT < 400 && (big || world._battle || hurtNow || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C146 YU SHE (2) (abilities_yushe2.js)
    case 'yushe2': {
      if (p.skillCd <= 0 && t && (dT < 300 || hurtNow)) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.r && (countIn(E, p.x, p.y, p.hero.stats.ult.r) >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C079 DING FENG (abilities_dingfeng.js)
    case 'dingfeng': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < 400 && (big || world._battle || hurtNow || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C131 MA WAN (abilities_mawan.js)
    case 'mawan': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < 400 && (big || world._battle || hurtNow || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C069 DENG AI (abilities_dengai.js)
    case 'dengai': {
      if (p.skillCd <= 0 && t && (dT < 400 || hurtNow || world._battle)) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.len * 0.9) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C044 ZHEN JI (abilities_zhenji.js)
    case 'zhenji': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && (E.length >= 3 || big || world._battle || m.fullT > 6)) wantUlt = true;   // weather: every foe on the map
      break;
    }
    // ---------------------------------------------------------------- C047 XIAO QIAO (abilities_xiaoqiao.js)
    case 'xiaoqiao': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Fire Tornado: 3 tornadoes travel forward along the aim (they reach len px); Heaven Fire Beam: a big single-target beam, so the
      // boss / elite first, else any foe in reach when 2+ are around or the bar has been full a while
      if (p.skillCd <= 0 && t && dT < sk.len * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && t && dT < ul.reach * 0.9 && (big || world._battle || E.length >= 2 || m.fullT > 4)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C098 SIMA HUI (abilities_simahui.js = Invo's kit + brain, new looks)
    case 'simahui': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        // Water Mirror Wave: down the lane with the most foes (it stuns + pushes all of them), else at a big / duel foe or a foe closing in
        const L = lineBest(world, p, m, sk.len * 0.85, sk.width * 0.5);
        if (L.e && (L.n >= 2 || L.big || world._battle)) { wantSkill = true; holdAim(m, L.x, L.y, 0.35); }
        else if (dT < sk.len * 0.7 && (t.hp > 25 || hurtNow || big || patient || dT < 280)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      if (ultOn) {
        // Mirror Star: COMBO first - drop it just behind foes the wave is pushing (it rolls on through them); else the densest pack in reach,
        // a boss / elite, a duel foe
        let pushed = null;
        for (const e of E) if (alive(e) && e._smhPushUntil > world.time + 0.6 && Math.hypot(e.x - p.x, e.y - p.y) < ul.reach) { pushed = e; break; }
        const c = cluster(world, p, m, ul.r * 0.9, ul.reach);
        if (pushed) { wantUlt = true; holdAim(m, pushed.x - (pushed._smhPush ? pushed._smhPush.dx * 60 : 0), pushed.y - (pushed._smhPush ? pushed._smhPush.dy * 60 : 0), 0.6); }
        else if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C096 ZHANG XINGCAI (abilities_xingcai.js)
    case 'xingcai': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Fan Burst: 5 fans in a spread along the aim, each explodes + stuns on the first foe it meets; Thousand Fan Storm: fans fly at
      // foes within ul.r of HER, so only when the target is in that circle and 2+ foes are there, a boss / elite, or a full bar a while
      if (p.skillCd <= 0 && t && dT < sk.range * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      const inR = ultOn ? countIn(E, p.x, p.y, ul.r * 0.95) : 0;
      if (ultOn && t && inR >= 1 && (inR >= 2 || (big && dT < ul.r) || world._battle || m.fullT > 3)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C046 DA QIAO (abilities_daqiao.js)
    case 'daqiao': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Fire Pillar on the target (it burns there 8 s); Meteor Rain: the 3 s cast locks her, so a pack (2+ in the circle), a boss / elite,
      // nobody in her face, or a full bar for a while
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && t && dT < ul.reach + ul.r * 0.6 && (countIn(E, t.x, t.y, ul.r) >= 2 || big || countIn(E, p.x, p.y, 150) === 0 || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }   // the circle (clamped to reach) still covers a target a little past reach
      break;
    }
    // ---------------------------------------------------------------- C045 CAI WENJI (abilities_caiwenji.js)
    case 'caiwenji': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }   // whirlpool on the target: pulls its pack in
      if (ultOn && t && dT < ul.reach * 0.9 && (countIn(E, t.x, t.y, ul.r) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C099 HUA TUO (abilities_huatuo.js)
    case 'huatuo': {
      const sk = p.hero.stats.skill;
      // Jade Herb Circle: on the spot covering the most missing HP of hurt allies (Diao Chan's dcHealSpot), when someone there is below 75 %
      // (in a hero duel below 90 %); Heaven's Remedy (healing weather, 10 s, INT/2 every 2 s to every ally): 2+ allies below 65 %, one below
      // 40 % with foes on them, or a big fight (3+ allies fighting, or a boss / elite with 2+), or a full bar a while - never while his own
      // weather still runs (a recast only refreshes it)
      if (p.skillCd <= 0) {
        const spot = dcHealSpot(world, p, sk.reach, sk.r);
        if (spot && spot.low < (world._battle ? 0.9 : 0.75)) { wantSkill = true; holdAim(m, spot.x, spot.y, 0.35); }
      }
      if (ultOn) {
        let lows = 0, vlow = 0, fight = 0;
        for (const a of dcAllies(world, p)) {
          const f = a.hp / Math.max(1, a.maxHp), inFight = countIn(E, a.x, a.y, 420) >= 1;
          if (f < 0.65) lows++; if (f < 0.4 && inFight) vlow++; if (inFight) fight++;
        }
        const wx = world._healWeather && world._healWeather[p.team || 'player'], held = wx && !wx.dead && wx.data && wx.data.left > 1.5;
        if (!held && (lows >= 2 || vlow >= 1 || fight >= 3 || (big && fight >= 2) || ((patient || world._battle) && t && dT < 420))) wantUlt = true;
      }
      break;
    }
    // ---------------------------------------------------------------- C095 LADY CAI (abilities_caifuren.js)
    case 'caifuren': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Butterfly Waltz (aura on her, r 220, 8 s, 1 %/s): when she or 1+ ally inside the aura is below 85 %, or 2+ allies are inside and a foe
      // is near (sustain for the fight), or a boss / elite is close. Blossom Snare (grab + drain at the aim, r 200): on the target when 2+ foes
      // are in the bloom, a boss / elite, a hero duel, she is hurt (< 55 %: the drain heals her), or a full bar a while.
      if (p.skillCd <= 0) {
        let hurt = p.hp < p.maxHp * 0.85 ? 1 : 0, near = 0;
        for (const a of dcAllies(world, p)) { if (a === p || Math.hypot(a.x - p.x, a.y - p.y) > sk.r) continue; near++; if (a.hp < a.maxHp * 0.85) hurt++; }
        if (hurt >= 1 || (near >= 2 && t && dT < 520) || (big && t && dT < 600)) wantSkill = true;
      }
      if (ultOn && t && dT < ul.reach * 0.9 && (countIn(E, t.x, t.y, ul.r) >= 2 || big || world._battle || p.hp < p.maxHp * 0.55 || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C050 DIAO CHAN (abilities_diaochan.js)
    case 'diaochan': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Blossom Grace: on the spot covering the most missing HP of hurt allies (dcHealSpot), when someone there is below 75 % (in a hero
      // duel below 90 %); Hundred-Flower Blessing: 2+ allies below 60 %, one below 35 % with foes on them, or a big fight (3+ allies
      // fighting, or a boss / elite with 2+), or a full bar a while - never while her last blessing still holds (unless 2+ are below 35 %)
      if (p.skillCd <= 0) {
        const spot = dcHealSpot(world, p, sk.reach, sk.r);
        if (spot && spot.low < (world._battle ? 0.9 : 0.75)) { wantSkill = true; holdAim(m, spot.x, spot.y, 0.35); }
      }
      if (ultOn) {
        let lows = 0, vlow = 0, fight = 0;
        for (const a of dcAllies(world, p)) {
          const f = a.hp / Math.max(1, a.maxHp), inFight = countIn(E, a.x, a.y, 420) >= 1;
          if (f < 0.6) lows++; if (f < 0.35 && inFight) vlow++; if (inFight) fight++;
        }
        const held = p._dcUlt && p._dcUlt.until > world.time;
        if ((!held || vlow >= 2) && (lows >= 2 || vlow >= 1 || fight >= 3 || (big && fight >= 2) || ((patient || world._battle) && t && dT < 420))) wantUlt = true;
      }
      break;
    }
    // ---------------------------------------------------------------- C041 GUAN YINPING (abilities_gyp.js)
    case 'guanyinping': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.85) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C084 HUA XIONG (abilities_huaxiong.js)
    case 'huaxiong': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.8 && (big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C118 ZANG BA (abilities_zangba.js)
    case 'zangba': {
      if (p.skillCd <= 0 && t && dT < 400) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, p.hero.stats.ult.r) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C144 LI DIAN (abilities_lidian.js)
    case 'lidian': {
      if (p.skillCd <= 0 && t && (dT < 300 || hurtNow)) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C148 XIAHOU BA (abilities_xiahouba.js)
    case 'xiahouba': {
      if (p.skillCd <= 0 && t && dT < 400) wantSkill = true;
      if (ultOn && t && dT < 500 && (big || world._battle || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C147 LIU PI (abilities_liupi.js)
    case 'liupi': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < 400 && (big || world._battle || hurtNow || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C130 PEI YUANSHAO (abilities_peiyuanshao.js)
    case 'peiyuanshao': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < 400 && (big || world._battle || hurtNow || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C085 MA TENG (abilities_mateng.js)
    case 'mateng': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.dist * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < 500 && (big || world._battle || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C112 GAO SHUN (abilities_gaoshun.js)
    case 'gaoshun': {
      if (p.skillCd <= 0 && t && (dT < 400 || hurtNow)) wantSkill = true;
      if (ultOn && t && dT < 500 && (big || world._battle || E.length >= 2 || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C145 ZHANG JI (abilities_zhangji.js)
    case 'zhangji': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.r * 1.3 && (countIn(E, p.x, p.y, p.hero.stats.ult.r * 1.3) >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- AK-47 test heroes (abilities_akrifle.js, kitId akrifle)
    case 'akrifle': {
      if (p.skillCd <= 0 && t && dT < 700) wantSkill = true;
      if (ultOn && t && dT < 760 && (countIn(E, t.x, t.y, 300) >= 2 || big || world._battle || m.fullT > 4)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C149 KONG RONG (abilities_kongrong.js)
    case 'kongrong': {
      if (p.skillCd <= 0 && t && dT < 760) wantSkill = true;
      if (ultOn && t && dT < 760 && (countIn(E, t.x, t.y, 260) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C142 ZHANG MIAO (abilities_zhangmiao.js)
    case 'zhangmiao': {
      if (p.skillCd <= 0 && t && dT < 1000) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.range * 0.9 && (big || world._battle || m.fullT > 4 || t.hp < t.maxHp * 0.5)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C135 HE JIN (abilities_hejin.js)
    case 'hejin': {
      if (p.skillCd <= 0 && t && dT < 560) wantSkill = true;
      if (ultOn && t && dT < 760 && (countIn(E, t.x, t.y, 240) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C121 ZHONG HUI (abilities_zhonghui.js)
    case 'zhonghui': {
      if (p.skillCd <= 0 && t && dT < 560) wantSkill = true;
      if (ultOn && t && dT < 720 && (countIn(E, t.x, t.y, 200) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C136 SUN QIAN (abilities_sunqian.js)
    case 'sunqian': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.len * 0.85 && (countIn(E, t.x, t.y, 220) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C134 SHEN PEI (abilities_shenpei.js)
    case 'shenpei': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, 200) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C128 WANG YUN (abilities_wangyun.js)
    case 'wangyun': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && (countIn(E, p.x, p.y, p.hero.stats.ult.r) >= 2 || (big && dT < p.hero.stats.ult.r) || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C107 LIU BIAO (abilities_liubiao.js)
    case 'liubiao': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.range * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, 200) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C137 MENG JIE (abilities_mengjie.js)
    case 'mengjie': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.len * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.len * 0.85 && (countIn(E, t.x, t.y, 200) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C102 KING MULU (abilities_mulu.js)
    case 'mulu': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.len * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, 160) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C106 DONG TUNA (abilities_dongtuna.js)
    case 'dongtuna': {
      if (p.skillCd <= 0 && t && dT < 500) wantSkill = true;
      if (ultOn && t && dT < 450 && (countIn(E, t.x, t.y, 200) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C119 TAO QIAN (abilities_taoqian.js)
    case 'taoqian': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, 190) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C129 ZOU JING (abilities_zoujing.js)
    case 'zoujing': {
      if (p.skillCd <= 0 && t && dT > 140 && dT < p.hero.stats.skill.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.2); }
      if (ultOn && t && dT < 260 && (countIn(E, p.x + (p.facing || 1) * 110, p.y, 190) >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C088 LI RU (abilities_liru.js)
    case 'liru': {
      if (p.skillCd <= 0 && t && dT < 700) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, 260) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C086 LI JUE / C087 GUO SI (abilities_lijue.js / abilities_guosi.js)
    case 'lijue': case 'guosi': {
      if (p.skillCd <= 0 && t && dT < 760) wantSkill = true;
      if (ultOn && t && dT < 900 && (big || world._battle || m.fullT > 6 || countIn(E, t.x, t.y, 200) >= 2)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C083 HUANGFU SONG (abilities_huangfusong.js)
    case 'huangfusong': {
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && (big || world._battle || m.fullT > 6 || p.hp < p.maxHp * 0.5)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C104 CHENG YU (abilities_chengyu.js)
    case 'chengyu': {
      if (p.skillCd <= 0 && t && dT < (p.hero.stats.skill.reach || 600) * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < (p.hero.stats.ult.reach || p.hero.stats.ult.len || 600) * 0.85 && (countIn(E, t.x, t.y, 200) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C132 MA XIU (abilities_maxiu.js)
    case 'maxiu': {
      if (p.skillCd <= 0 && t && dT < (p.hero.stats.skill.reach || 600) * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < (p.hero.stats.ult.reach || p.hero.stats.ult.len || 600) * 0.85 && (countIn(E, t.x, t.y, 200) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C071 LU SU (abilities_lusu.js)
    case 'lusu': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, p.hero.stats.ult.r) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C103 FA ZHENG (abilities_fazheng.js)
    case 'fazheng': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.len * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, p.hero.stats.ult.r) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C068 XUN YU (abilities_xunyu.js)
    case 'xunyu': {
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.len * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < p.hero.stats.ult.reach * 0.9 && (countIn(E, t.x, t.y, p.hero.stats.ult.r) >= 2 || big || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C074 ZU MAO (abilities_zumao.js)
    case 'zumao': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && t && dT < ul.r * 1.4 && (countIn(E, p.x, p.y, ul.r * 1.4) >= 2 || big || world._battle || m.fullT > 6)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- V10 elf archmages (abilities_elves.js)
    case 'sumi': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        // Seal Glyph stuns everything on it: the densest pack in reach, a big / duel foe, or whatever crowds the fragile mage
        const c = cluster(world, p, m, sk.r * 0.85, sk.reach);
        const close = world.nearestEnemy(p.x, p.y, 300);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
        else if (close && (hurtNow || countIn(E, p.x, p.y, 300) >= 2 || close.elite || close.boss || world._battle)) { wantSkill = true; holdAim(m, close.x, close.y, 0.5); }
        else if (t && dT < sk.reach && (big || patient || t.hp > 30)) { wantSkill = true; holdAim(m, t.x, t.y, 0.5); }
      }
      if (ultOn) {
        // Thousand-Character Scroll: a wide band - aim at the biggest pack in reach (3+), a boss / elite, a duel foe
        const c = cluster(world, p, m, Math.min(ul.width, 340), ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.7); }
      }
      break;
    }
    case 'solenne': {
      // Sunwell Circle: heal + ward the hurt allies around her (or push a crowd off her); Solar Tide on a hurt party / a pack
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      let hurt = 0, low = false, dread = 0;
      for (const a of world.playersInRadius(p.x, p.y, sk.r * 0.95)) { if (a.hp < a.maxHp * 0.8) hurt++; if (a.hp < a.maxHp * 0.6) low = true; if (a.sanity < 40) dread++; }
      wantSkill = low || hurt >= 2 || dread >= 2 || countIn(E, p.x, p.y, sk.r * 0.8) >= 3 || (hurtNow && countIn(E, p.x, p.y, 260) >= 1) || (world._battle && ((t && dT < sk.r * 0.8) || p.hp < p.maxHp * 0.85));
      if (ultOn) {
        let sum = 0, n = 0, dying = false;
        for (const a of world.playersInRadius(p.x, p.y, ul.r * 0.9)) { sum += a.hp / a.maxHp; n++; if (a.hp < a.maxHp * 0.4) dying = true; }
        const foes = countIn(E, p.x, p.y, ul.r * 0.9);
        wantUlt = n > 0 && ((sum / n < 0.55) || (dying && (foes >= 1 || p.skillCd > 0)) || foes >= 4 || (big && foes >= 1 && dT < ul.r) || (world._battle && foes >= 1) || (patient && (sum / n < 0.85 || foes >= 2)) || (m.fullT > 10 && foes >= 1));
      }
      break;
    }
    // ---------------------------------------------------------------- V10 orb-mage elves (abilities_invo_zen.js)
    case 'invo': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        // Moonlit Crescent: send the wave down the lane with the most foes (it stuns + pushes all of them), else at a
        // big / duel foe or whatever closes in on the fragile mage
        const L = lineBest(world, p, m, sk.len * 0.85, sk.width * 0.5);
        if (L.e && (L.n >= 2 || L.big || world._battle)) { wantSkill = true; holdAim(m, L.x, L.y, 0.35); }
        else if (dT < sk.len * 0.7 && (t.hp > 25 || hurtNow || big || patient || dT < 280)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      if (ultOn) {
        // Falling Star: COMBO first - drop it just in front of foes the crescent is pushing (it rolls on through them);
        // else the densest pack in reach, a boss / elite, a duel foe
        let pushed = null;
        for (const e of E) if (alive(e) && e._moonPushUntil > world.time + 0.6 && Math.hypot(e.x - p.x, e.y - p.y) < ul.reach) { pushed = e; break; }
        const c = cluster(world, p, m, ul.r * 0.9, ul.reach);
        if (pushed) { wantUlt = true; holdAim(m, pushed.x - (pushed._moonPush ? pushed._moonPush.dx * 60 : 0), pushed.y - (pushed._moonPush ? pushed._moonPush.dy * 60 : 0), 0.6); }
        else if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Nils (abilities_nils.js)
    case 'nils': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      m.nsFull = p.energy >= 100 ? (m.nsFull || 0) + 1 / 60 : 0;   // full-bar time (not reset by his own swing casts)
      let fire = false;
      if (p.energy >= 100) {
        // Cosy Campfire: heals + DEF for whoever stands at it -> hurt allies close to him, himself hurt, a fight on top of
        // him, or he has sat on it a while with a fight going
        let hurt = 0;
        for (const a of world.players) if (!a.downed && !a.dead && Math.hypot(a.x - p.x, a.y - p.y) < ul.r * 1.4 && a.hp < a.maxHp * 0.75) hurt++;
        const crowd = countIn(E, p.x, p.y, 260);
        fire = hurt >= 2 || p.hp < p.maxHp * 0.55 || (crowd >= 3 && hurt >= 1) || ((patient || m.nsFull > 3) && t && dT < 400) || (world._battle && t && dT < 300);
      }
      if (fire && ultOn) wantUlt = true;
      if (fire && (!m.nsUltAt || world.time - m.nsUltAt > 3)) m.nsUltAt = world.time;
      const hold = fire && m.nsUltAt && world.time - m.nsUltAt < 1.0;
      if (p.skillCd <= 0 && t && dT < sk.range + 60 && !hold) {
        // Home-Run Swing: the target in reach (packs in front are a bonus) - or a foe crowding a hurt friend
        wantSkill = true; holdAim(m, t.x, t.y, 0.25);
      }
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB #6 MERCHANT (abilities_merchant_job.js)
    case 'merchant': {
      const ul = p.hero.stats.ult;
      // Snack Break: hurt (it is a big heal on a long cooldown)
      if (p.skillCd <= 0 && p.hp < p.maxHp * (world._battle ? 0.8 : 0.6)) wantSkill = true;
      // Coin Crash: the best pack within leap range, a big foe / enemy hero, or a full bar for a while
      if (ultOn) {
        const c = cluster(world, p, m, ul.r * 0.8, ul.range + ul.r * 0.5);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.5); }
        else if (t && dT < ul.range + 40 && (big || t.kind === 'player' || patient)) { wantUlt = true; holdAim(m, t.x, t.y, 0.5); }
      }
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB #5 ARCHER (abilities_archer_job.js)
    case 'archer': {
      const ul = p.hero.stats.ult;
      // Eagle Eye: a fight is on (it lasts 10 s); Twin Prism: a big foe / enemy hero / hurt target in reach, or a full bar a while
      if (p.skillCd <= 0 && !(p._eagleUntil > world.time) && t && dT < 900) wantSkill = true;
      if (ultOn && t && dT < ul.reach && (big || t.kind === 'player' || t.hp > 40 || patient || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C100 CUI ZHOUPING (abilities_cuizhouping.js = Zenvoker's kit + brain, new looks)
    case 'cuizhouping': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        // Heaven's Gale Pillar reaches anywhere on screen: the densest pack in view, a boss / elite / duel foe, else any target
        const c = cluster(world, p, m, sk.r * 0.85, 1000);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.75); }
        else if (t && (big || world._battle || patient || t.hp > 25 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.75); }
      }
      if (ultOn) {
        // Mist-Mountain Sanctum: a big slow field - the densest pack in reach (3+), a boss / elite, a duel foe, or foes crowding him
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        const close = countIn(E, p.x, p.y, 280);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
        else if (hurtNow && close >= 1) { wantUlt = true; holdAim(m, p.x, p.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- C094 LADY BIAN (abilities_bianshi.js)
    case 'bianshi': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Silk Tide pulls + stuns every ground foe within sk.r of HER: any foe (or enemy hero) inside that circle; Leaping Water Orb: the target in reach with another foe within bounceR of it (so it
      // bounces), a boss / elite / enemy hero, or a full bar a while
      const nearN = p.skillCd <= 0 ? countIn(E, p.x, p.y, sk.r * 0.9) : 0;
      if (p.skillCd <= 0 && t && (nearN >= 1 || (t.kind === 'player' && dT < sk.r * 0.9))) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.reach * 0.95 && (countIn(E, t.x, t.y, ul.bounceR) >= 2 || big || t.kind === 'player' || world._battle || patient || m.fullT > 5)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C093 LADY DU (abilities_dufuren.js)
    case 'dufuren': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Flower Bomb on the target (stun 2 s in r); Blooming Time-Bomb: sticks on the target and blows 3 s later, so a pack round it (2+),
      // a boss / elite / enemy hero, or a full bar for a while
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.reach * 0.95 && (countIn(E, t.x, t.y, ul.r) >= 2 || big || t.kind === 'player' || world._battle || patient || m.fullT > 5)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB BOMBER (abilities_bomber_job.js)
    case 'bomber': {
      const ul = p.hero.stats.ult;
      // Land Mine: a foe is coming close; Fire Rain: foes in reach (a group, a big one, an enemy hero) or a full bar a while
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;
      if (ultOn && t && dT < ul.reach && (big || t.kind === 'player' || patient || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C010 WEI YAN (abilities_weiyan.js)
    case 'weiyan': {
      // Raider's Fury: a fight is near; Shadow Raid: hurt (vanish to escape), a big foe / enemy hero, or a full bar a while
      if (p.skillCd <= 0 && !(p._wySkUntil > world.time) && t && dT < 380) wantSkill = true;
      if (ultOn && !(p._wyUltUntil > world.time) && t && (p.hp < p.maxHp * 0.5 || hurtNow || big || t.kind === 'player' || patient)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C011 CAO CAO (abilities_caocao.js)
    case 'caocao': {
      const sk = p.hero.stats.skill;
      // Tidal Surge: a foe inside the wave's reach; Wei Bulwark: a fight is on and the team / he is hurt (or a full bar a while)
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.2); }
      if (ultOn && t && dT < 500 && (p.hp < p.maxHp * 0.75 || hurtNow || big || patient)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C139 GUAN HAI (abilities_guanhai.js)
    case 'guanhai': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 380) wantSkill = true;   // War Cry: a fight is on
      if (ultOn && t && dT < ul.reach && (big || t.kind === 'player' || patient || hurtNow || t.hp > 60)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C143 DENG MAO (abilities_dengmao.js)
    case 'dengmao': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 900 && !(p._dmFireUntil > world.time)) wantSkill = true;   // Fire Arrows before the fight
      if (ultOn && t && dT < ul.reach * 0.95 && (big || t.kind === 'player' || patient || hurtNow || t.hp > 60)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C116 YUAN XI (abilities_yuanxi.js)
    case 'yuanxi': {
      if (p.skillCd <= 0 && t && dT < 300) wantSkill = true;   // Tempo right before he hits
      if (ultOn && t && dT < 260 && !(p._yxAtkUntil > world.time) && (big || hurtNow || patient || world._battle || t.hp > 60)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C127 MENG YOU (abilities_mengyou.js)
    case 'mengyou': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 500) wantSkill = true;   // Totem as the fight starts
      if (ultOn && t) {   // Stomp onto the thickest pack in reach
        const c = cluster(world, p, m, ul.slamR, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (big && dT < ul.reach) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.3); }
      }
      break;
    }
    // ---------------------------------------------------------------- C123 GONGSUN YUAN (abilities_gongsunyuan.js)
    case 'gongsunyuan': {
      if (p.skillCd <= 0 && t && dT < 400) wantSkill = true;   // Charge: closing in
      if (ultOn && !(p._gyReflectUntil > world.time)) {
        let n = 0; for (const e of E) if (alive(e) && Math.hypot(e.x - p.x, e.y - p.y) < 500) n++;
        wantUlt = n >= 3 || big || hurtNow || patient || (world._battle && n >= 1);
      }
      break;
    }
    // ---------------------------------------------------------------- C140 HE YI (abilities_heyi.js)
    case 'heyi': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) { wantSkill = true; holdAim(m, t.x, t.y, 0.25); }   // Piercing Shield down the line
      if (ultOn && !(p._hyDefUntil > world.time)) {
        let n = 0; for (const e of E) if (alive(e) && Math.hypot(e.x - p.x, e.y - p.y) < 600) n++;
        wantUlt = n >= 3 || big || hurtNow || patient || (world._battle && n >= 1);
      }
      break;
    }
    // ---------------------------------------------------------------- C017 CAO REN (abilities_caoren.js)
    case 'caoren': {
      let n = 0, hurt = 0;
      for (const e of E) if (alive(e) && Math.hypot(e.x - p.x, e.y - p.y) < 600) n++;
      for (const a of world.players) if (!a.dead && !a.out && !a.downed && a !== p && a.hp < a.maxHp * 0.6 && Math.hypot(a.x - p.x, a.y - p.y) < 300) hurt++;
      if (p.skillCd <= 0 && t && (n >= 2 || big || hurtNow)) wantSkill = true;   // Aegis when the fight starts
      if (ultOn && !(p._crGuardUntil > world.time) && (hurt >= 1 || n >= 4 || big || patient || world._battle) && p.hp > p.maxHp * 0.4) wantUlt = true;   // take the hits while he is still healthy
      break;
    }
    // ---------------------------------------------------------------- C108 DONG MIN (abilities_dongmin.js)
    case 'dongmin': {
      let n = 0;
      for (const e of E) if (alive(e) && Math.hypot(e.x - p.x, e.y - p.y) < 500) n++;
      if (p.skillCd <= 0 && t && dT < 260 && (n >= 2 || big || hurtNow)) wantSkill = true;   // Tortoise: when the fight is on top of the team
      if (ultOn && t && dT < 300 && (n >= 3 || big || hurtNow || patient || world._battle)) wantUlt = true;   // Banner where the fight is
      break;
    }
    // ---------------------------------------------------------------- C073 JIANG QIN (abilities_jiangqin.js)
    case 'jiangqin': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 300) wantSkill = true;   // Resolve: right before he hits
      if (ultOn && t && dT < ul.reach && (big || t.kind === 'player' || patient || hurtNow || t.hp > 60)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C070 YU JIN (abilities_yujin.js)
    case 'yujin': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t) {   // Shield Quake: a group in reach, else a big foe
        const c = cluster(world, p, m, sk.r * 0.8, sk.reach);
        if (c.n >= 2 || c.boss) { wantSkill = true; holdAim(m, c.x, c.y, 0.3); }
        else if (dT < sk.reach && (big || world._battle || hurtNow || patient)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      }
      if (ultOn && !(p._yjWardUntil > world.time)) {   // Iron Wall: when the team is under pressure
        let n = 0, hurt = 0;
        for (const e of E) if (alive(e)) n++;
        for (const a of world.players) if (!a.dead && !a.out && !a.downed && a.hp < a.maxHp * 0.7) hurt++;
        wantUlt = n >= 3 || hurt >= 1 || hurtNow || patient || (big && dT < 400) || (world._battle && n >= 1);
      }
      break;
    }
    // ---------------------------------------------------------------- C101 LIAO HUA (abilities_liaohua.js)
    case 'liaohua': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 1000 && !(p._lhVenomUntil > world.time)) wantSkill = true;   // Venom Arrows before the fight
      if (ultOn && t && dT < ul.reach * 0.95 && (big || t.kind === 'player' || patient || hurtNow || t.hp > 60)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }
      break;
    }
    // ---------------------------------------------------------------- C089 ZHANG LIANG (abilities_zhangliang.js)
    case 'zhangliang': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 1400 && !(p._zlAtkUntil > world.time)) wantSkill = true;   // Aim before the fight
      if (ultOn) {   // Arrow Rain: the densest pack in reach, a boss / elite, or anything once he has waited
        const c = cluster(world, p, m, ul.r * 0.85, ul.reach);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (big && dT < ul.reach) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.4); }
      }
      break;
    }
    // ---------------------------------------------------------------- C090 ZHANG BAO (abilities_zhangbao.js)
    case 'zhangbao': {
      const ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < 260) wantSkill = true;   // Fury: right before he hits
      if (ultOn && t) {   // Sword Storm: a pack around him, a boss, or anything once he has waited
        const c = cluster(world, p, m, ul.r, 260);
        if (c.n >= 3 || (c.boss && dT < 220) || (big && dT < 220) || (world._battle && dT < 220) || ((patient || hurtNow) && dT < 220)) wantUlt = true;
      }
      break;
    }
    // ---------------------------------------------------------------- C040 ZHANG JIAO (abilities_zhangjiao.js)
    case 'zhangjiao': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {   // Yellow Heaven Thunder: a group in reach, else a big / duel foe
        const c = cluster(world, p, m, sk.r * 0.8, sk.reach);
        if (c.n >= 2 || c.boss) { wantSkill = true; holdAim(m, c.x, c.y, 0.3); }
        else if (dT < sk.reach && (big || world._battle || hurtNow || patient)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      }
      if (ultOn) {   // Yellow Sky hits the WHOLE room (one team storm at a time): like Zhuge Liang / Pang Tong
        const side = p._side === 'red' || p.team === 'red' ? 'red' : 'blue', reg = (r) => (r && r[side] && !r[side].dead && r[side].data.left > 0 ? r[side].data.left : 0);
        const left = reg(world._yellowSky), allyLeft = Math.max(reg(world._eastWind), reg(world._emberStorm));
        let n = 0, boss = false;
        for (const e of E) if (alive(e)) { n++; if (e.boss || e.elite) boss = true; }
        wantUlt = left < 3 && allyLeft >= 0 && n >= 1 && (n >= 3 || boss || hurtNow || patient || (world._battle && n >= 1));
      }
      break;
    }
    // ---------------------------------------------------------------- C013 DIAN WEI (abilities_dianwei.js)
    // ---------------------------------------------------------------- C012 XU ZHU (abilities_xuzhu.js)
    // ---------------------------------------------------------------- C114 GONGSUN KANG (abilities_gongsunkang.js)
    case 'gongsunkang': {
      const ul = p.hero.stats.ult;
      // War Fury: a fight is on (foe close); Earth Shatter: foes inside the blast (a big one, a hero, or a full bar a while)
      if (p.skillCd <= 0 && t && dT < 300) wantSkill = true;
      if (ultOn && t && dT < ul.r * 0.7 && (big || t.kind === 'player' || patient || hurtNow)) wantUlt = true;
      break;
    }
    case 'xuzhu': {
      const ul = p.hero.stats.ult;
      // Azure Whirl: foes close around him; Tiger Lane: foes in the lane reach (a big one, a hero, or a full bar a while)
      if (p.skillCd <= 0 && t && dT < p.hero.stats.skill.r) wantSkill = true;
      if (ultOn && t && dT < ul.len * 0.8 && (big || t.kind === 'player' || patient || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    case 'dianwei': {
      const ul = p.hero.stats.ult;
      // Iron Guard: a fight is on (foe close) or he / the team is hurt; Triple Cleave: a foe in dash reach (big one, hero, or a full bar a while)
      if (p.skillCd <= 0 && t && dT < 350) wantSkill = true;
      if (ultOn && t && dT < ul.reach && (big || t.kind === 'player' || patient || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C009 JIANG WEI (abilities_jiangwei.js)
    case 'jiangwei': {
      const ul = p.hero.stats.ult;
      // Battle Plan: a fight is on (foe inside the doubled toss range); Prism Thunderbomb: foes in reach (a big one, a hero) or a full bar a while
      if (p.skillCd <= 0 && t && dT < p.hero.stats.basic.range * 1.8) wantSkill = true;
      if (ultOn && t && dT < ul.reach && (big || t.kind === 'player' || patient || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB SWORD + SHIELD (abilities_shield_job.js)
    case 'shieldman': {
      const ul = p.hero.stats.ult;
      // Iron Guard: in a fight and hurt (or a big foe close); Shield Comet: a foe in the throw line (or a full bar a while)
      if (p.skillCd <= 0 && t && dT < 400 && (p.hp < p.maxHp * 0.75 || big || hurtNow)) wantSkill = true;
      if (ultOn && t && (dT < ul.range * 0.8 || patient)) { wantUlt = true; holdAim(m, t.x, t.y, 0.3); }
      break;
    }
    // ---------------------------------------------------------------- C097 ZHANG SHIPING (abilities_zhangshiping.js)
    case 'zhangshiping': {
      const sk = p.hero.stats.skill;
      // Hammer Burst: leap in on a target within reach (best on a pack / a big one; not when already spinning); Fortune's Favour: a fight is
      // on - 2+ allies with a foe close, a boss / elite / enemy hero, hurt, or a full bar a while; never while his last blessing still holds
      if (p.skillCd <= 0 && !(p.whirl > 0) && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && !(p._zspLuckUntil > world.time)) {
        const mates = dcAllies(world, p).filter((a) => a !== p && Math.hypot(a.x - p.x, a.y - p.y) < 900).length;
        if ((mates >= 1 && dT < 600) || big || t.kind === 'player' || hurtNow || world._battle || m.fullT > 6) wantUlt = true;
      }
      break;
    }
    // ---------------------------------------------------------------- C092 LADY WU (abilities_wuguotai.js)
    case 'wuguotai': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Tiger Barrage: a foe in reach (10 locked shots, bleed +1 each; best a big one); Tiger Mother's Storm: leap onto the thickest pack in
      // reach (2+ foes, a boss / elite, an enemy hero, or a full bar a while / hurt with one foe), landing on its centre
      if (p.skillCd <= 0 && t && dT < sk.range * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t) {
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach + ul.r * 0.5);
        if (c.n >= 2 || (c.boss && c.n >= 1) || (t.kind === 'player' && dT < ul.reach + ul.r * 0.5) || ((patient || hurtNow || world._battle) && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.4); }
      }
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB SPEARMAN (abilities_spear_job.js)
    case 'spearman': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Comet Lance: a foe within charge + thrust reach (not already in his face); Blossom Whirl: foes close around him
      if (p.skillCd <= 0 && t && dT > 90 && dT < sk.dist + sk.thrustR * 0.6) { wantSkill = true; holdAim(m, t.x, t.y, 0.2); }
      if (ultOn && t && (dT < ul.r * 0.85 || patient)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C091 LADY MI (abilities_ladymi.js)
    case 'ladymi': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Stone Dance: on the target in reach (the spinning rocks stun the pack once); Petrify: 2+ foes in the circle round the target,
      // a boss / elite / enemy hero, she is hurt with a foe close, or a full bar a while
      if (p.skillCd <= 0 && t && dT < sk.reach * 0.95) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      if (ultOn && t && dT < ul.reach + ul.r * 0.4 && (countIn(E, t.x, t.y, ul.r) >= 2 || big || t.kind === 'player' || hurtNow || world._battle || m.fullT > 6)) { wantUlt = true; holdAim(m, t.x, t.y, 0.35); }   // the circle still reaches a foe just past the aim limit
      break;
    }
    // ---------------------------------------------------------------- C049 LU LINGQI (abilities_lulingqi.js)
    case 'lulingqi': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Stunning Arrow: a foe in reach that is not already stunned (best a big one / one closing in); Flying General's Storm: 2+ foes
      // inside the ring, a boss / elite / enemy hero inside it, she is hurt with a foe on her, or a full bar a while with a foe in the ring
      if (p.skillCd <= 0 && t && dT < sk.range * 0.95 && !(t.status && t.status.stun > 0)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.r * 0.9 && (countIn(E, p.x, p.y, ul.r * 0.9) >= 2 || big || t.kind === 'player' || hurtNow || patient)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- C042 HUANG YUEYING (abilities_hyy.js)
    case 'huangyueying': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Frost Round: a foe in reach (best a big one / one closing in); Elemental Barrage: a foe in reach and nobody in her face
      // (the 3 s charge locks her in place), or a boss / elite in reach, or a full bar for a while
      if (p.skillCd <= 0 && t && dT < sk.range * 0.95 && !(t.status && t.status.freeze > 0)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn && t && dT < ul.range * 0.9 && (big || countIn(E, p.x, p.y, 150) === 0 || patient || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- C048 SUN SHANGXIANG (abilities_ssx.js)
    case 'sunshangxiang': {
      const ul = p.hero.stats.ult;
      // Flame Volley: a fight is on (10 s self-buff, not while it still runs); Phoenix Lock-On: a foe in reach and nobody in her face
      // (the 3 s charge locks her in place), or a boss / elite / enemy hero in reach, or a full bar for a while
      if (p.skillCd <= 0 && !(p._ssxUntil > world.time) && t && dT < 900) wantSkill = true;
      if (ultOn && t && dT < ul.range * 0.9 && (big || t.kind === 'player' || countIn(E, p.x, p.y, 150) === 0 || patient || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.4); }
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB GUNNER (abilities_gunner_job.js)
    case 'gunner': {
      const ul = p.hero.stats.ult;
      // Quick Draw: a fight is on; Bullet Storm: foes close around him (or a full bar a while)
      if (p.skillCd <= 0 && !(p._gunUntil > world.time) && t && dT < 800) wantSkill = true;
      if (ultOn && t && (dT < ul.r * 0.8 || patient)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB #4 ACOLYTE Grace / Ward (abilities_acolyte_job.js)
    case 'acograce': case 'acoward': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Mend: the most hurt ally in reach below 70 % (or himself below 60 %; in a hero duel below 85 %)
      if (p.skillCd <= 0) {
        let need = p.hp < p.maxHp * (world._battle ? 0.85 : 0.6);
        for (const a of world.players) if (a !== p && !a.downed && !a.dead && !a.out && Math.hypot(a.x - p.x, a.y - p.y) < sk.range && a.hp < a.maxHp * 0.7) need = true;
        if (need) wantSkill = true;
      }
      // ult: allies fighting around (Grace) / an ally under a bad status or hurt in a fight (Ward), or a full bar a while
      m.acFull = p.energy >= 100 ? (m.acFull || 0) + 1 / 60 : 0;
      if (p.energy >= 100) {
        let fight = 0, bad = 0, hurt = 0;
        for (const a of world.players) {
          if (a.downed || a.dead || a.out || Math.hypot(a.x - p.x, a.y - p.y) > ul.r) continue;
          if (countIn(E, a.x, a.y, 420) >= 1) fight++;
          const s2 = a.status;
          if (s2 && (s2.stun > 0 || s2.freeze > 0 || (s2.root || 0) > 0 || (s2.burn && s2.burn.t > 0) || (a._ayPoison && a._ayPoison.t > 0) || (a._v8poison && a._v8poison.t > 0))) bad++;
          if (a.hp < a.maxHp * 0.6) hurt++;
        }
        const fire = id === 'acoward' ? bad >= 1 || (hurt >= 1 && fight >= 1) || fight >= 3 : fight >= 2;
        const live = p._marchUntil > world.time || p._wardUntil > world.time;   // its blessing / ward is still up: no recast (Training Arena refills energy)
        if (!live && (fire || ((patient || m.acFull > 3) && t && dT < 420) || (world._battle && t && dT < 320))) wantUlt = ultOn;
      }
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB #2 THIEF (abilities_thief.js)
    // ---------------------------------------------------------------- C043 LADY ZHURONG (abilities_zhurong.js)
    case 'zhurong': {
      // Fire Shadow: vanish to dive in (a fight close) or to escape when hurt; Flying Blade Storm: foes round her (2+ / a big one / patient)
      if (p.skillCd <= 0 && !(p.vanishT > 0) && t && (dT < 380 || hurtNow)) wantSkill = true;
      if (ultOn && t && dT < p.hero.stats.ult.r * 0.9 && (countIn(E, p.x, p.y, p.hero.stats.ult.r) >= 2 || big || t.kind === 'player' || patient)) wantUlt = true;
      break;
    }
    case 'thief': {
      // Lucky Streak: a fight is near (it lasts 15 s) or he is hurt (more dodge); Frenzy: in reach of a target with
      // a fight going (it is all about basic hits), a big foe / enemy hero, or a full bar for a while
      if (p.skillCd <= 0 && !(p._luckUntil > world.time) && t && (dT < 420 || hurtNow)) wantSkill = true;
      if (ultOn && !(p._dblUntil > world.time) && t && dT < 200 && (countIn(E, p.x, p.y, 260) >= 2 || big || t.kind === 'player' || patient || hurtNow)) wantUlt = true;
      break;
    }
    // ---------------------------------------------------------------- MAIN JOB #1 Swordman (abilities_swordman.js)
    case 'swordman': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Prism Spirit: heal + speed -> when hurt, when closing in on a far target, or in a hero duel
      if (p.skillCd <= 0 && !(p._prismUntil > world.time) && (p.hp < p.maxHp * 0.7 || (t && dT > 260 && dT < 700) || (world._battle && t && dT < 500))) wantSkill = true;
      // Leap Slam: the best pack within leap range (2+), a big foe / enemy hero in range, or a full bar for a while
      if (ultOn) {
        const c = cluster(world, p, m, ul.r * 0.8, ul.range + ul.r * 0.5);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.5); }
        else if (t && dT < ul.range + 40 && (big || t.kind === 'player' || patient)) { wantUlt = true; holdAim(m, t.x, t.y, 0.5); }
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Corin (abilities_corin.js)
    case 'corin': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Tide of the Shell: an ally (him too) in the wave under crowd control -> cleanse at once; or 2+ hurt allies,
      // him hurt, or a crowd on him (the wave pushes)
      if (p.skillCd <= 0) {
        let cc = 0, hurt = 0;
        for (const a of world.players) {
          if (a.downed || a.dead || a.out || Math.hypot(a.x - p.x, a.y - p.y) > sk.r) continue;
          const s2 = a.status;
          if (s2 && (s2.stun > 0 || s2.freeze > 0 || (s2.root || 0) > 0 || s2.chill > 0 || (s2.slow && s2.slow.t > 0.3 && s2.slow.amt > 0))) cc++;
          if (a.hp < a.maxHp * 0.6) hurt++;
        }
        if (cc >= 1 || hurt >= 2 || hurtNow || countIn(E, p.x, p.y, sk.r * 0.6) >= 3 || (t && dT < sk.r * 0.5 && (big || t.kind === 'player'))) wantSkill = true;   // + the wave as a push / hit on a hero or a big foe
      }
      // Wayfarer's Wind: allies fighting around him (haste helps everyone), or sat on a full bar with a fight going
      m.coFull = p.energy >= 100 ? (m.coFull || 0) + 1 / 60 : 0;
      if (p.energy >= 100) {
        let fight = 0;
        for (const a of world.players) if (!a.downed && !a.dead && !a.out && Math.hypot(a.x - p.x, a.y - p.y) < ul.r && countIn(E, a.x, a.y, 420) >= 1) fight++;
        if (fight >= 2 || ((patient || m.coFull > 3) && t && dT < 420) || (world._battle && t && dT < 320)) wantUlt = ultOn;
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Celine (abilities_celine.js)
    case 'celine': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Lightthread: the most hurt ally in reach below 70 % (or her below 60 %)
      if (p.skillCd <= 0) {
        let need = p.hp < p.maxHp * (world._battle ? 0.85 : 0.6);   // hero duels: thread herself early
        for (const a of world.players) if (a !== p && !a.downed && !a.dead && !a.out && Math.hypot(a.x - p.x, a.y - p.y) < sk.range && a.hp < a.maxHp * 0.7) need = true;
        if (need) wantSkill = true;
      }
      // Sanctuary of Wings: an ally near her in danger (low, or mobbed), 2+ allies fighting near her, or a full bar
      m.ceFull = p.energy >= 100 ? (m.ceFull || 0) + 1 / 60 : 0;
      if (p.energy >= 100) {
        let near = 0, danger = false;
        for (const a of world.players) {
          if (a.downed || a.dead || a.out || Math.hypot(a.x - p.x, a.y - p.y) > ul.r * 1.1) continue;
          near++;
          if (a.hp < a.maxHp * 0.45 && countIn(E, a.x, a.y, 400) >= 1) danger = true;
        }
        const live = p._sanctUntil > world.time;   // standing in her own sanctuary: no recast
        if (!live && (danger || (near >= 2 && countIn(E, p.x, p.y, 420) >= 2) || ((patient || m.ceFull > 3) && t && dT < 380) || (world._battle && t && dT < 300))) wantUlt = ultOn;
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Aurel (abilities_aurel.js)
    case 'aurel': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Halo Mercy: hurt allies (him included) in reach, or sat on a full bar with a fight going
      m.auFull = p.energy >= 100 ? (m.auFull || 0) + 1 / 60 : 0;
      if (p.energy >= 100) {
        let hurt = 0;
        for (const a of world.players) if (!a.downed && !a.dead && !a.out && Math.hypot(a.x - p.x, a.y - p.y) < ul.r && a.hp < a.maxHp * 0.8) hurt++;
        const fire = hurt >= 2 || p.hp < p.maxHp * 0.6 || ((patient || m.auFull > 3) && t && dT < 400) || (world._battle && t && dT < 320);
        if (fire && ultOn) wantUlt = true;
        if (fire && (!m.auUltAt || world.time - m.auUltAt > 3)) m.auUltAt = world.time;
      }
      const hold = m.auUltAt && world.time - m.auUltAt < 1.0;
      // Binding Flail: a group (2+) in throwing range, a big / hero target, or a foe on a hurt friend
      if (p.skillCd <= 0 && t && !hold) {
        const c = cluster(world, p, m, sk.r * 0.9, sk.range);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.35); }
        else if (dT < sk.range && (big || t.kind === 'player' || hurtNow || patient)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Oren (abilities_oren.js)
    case 'oren': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Dawn Blessing: allies (him included) fighting near him -> bless them; or sat on a full bar with a fight going
      m.orFull = p.energy >= 100 ? (m.orFull || 0) + 1 / 60 : 0;
      if (p.energy >= 100) {
        let fight = 0;
        for (const a of world.players) if (!a.downed && !a.dead && !a.out && Math.hypot(a.x - p.x, a.y - p.y) < ul.r && world.nearestEnemy && world.nearestEnemy(a.x, a.y, 420)) fight++;
        const fire = fight >= 2 || (t && dT < 260 && (big || countIn(E, p.x, p.y, 300) >= 3)) || ((patient || m.orFull > 3) && t && dT < 420) || (world._battle && t && dT < 320);
        if (fire && ultOn) wantUlt = true;
        if (fire && (!m.orUltAt || world.time - m.orUltAt > 3)) m.orUltAt = world.time;
      }
      const hold = m.orUltAt && world.time - m.orUltAt < 1.0
      // Veil of Silence: ESCAPE when badly hurt with foes on him (then back off while hidden), or an OPENER on a target
      // a short walk away (he strikes out of it)
      if (p.skillCd <= 0 && !(p.vanishT > 0) && !hold) {
        let onMe = 0;
        for (const e of E) if (alive(e) && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 200 * 200) onMe++;
        if (hurtNow && onMe >= 1) { wantSkill = true; m.orEsc = world.time + sk.dur * 0.7; }
        else if (t && dT < 420 && (t.hp > 30 || big || t.kind === 'player' || onMe >= 3)) { wantSkill = true; m.orEsc = 0; }   // opener (in reach: veil + strike at once)
      }
      // escaping: no swings while the Veil is up (the first swing would break it)
      if (p.vanishT > 0 && m.orEsc > world.time) s.attack = false;
      break;
    }
    // ---------------------------------------------------------------- V10 Barley (abilities_barley.js)
    case 'barley': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      m.blFull = p.energy >= 100 ? (m.blFull || 0) + 1 / 60 : 0;   // full-bar time (not reset by his own smash casts)
      let feast = false, fx = p.x, fy = p.y;
      if (p.energy >= 100) {
        // Harvest Feast heals: drop it on the most hurt group of allies (him included) in reach; hurt himself, or
        // sat on it with a fight going -> drop it at his own feet
        let best = null, bn = 0;
        const F = world.players.filter((a) => !a.downed && !a.dead && !a.out && Math.hypot(a.x - p.x, a.y - p.y) < ul.reach);
        for (const a of F) {
          let n = 0;
          for (const b2 of F) if (Math.hypot(b2.x - a.x, b2.y - a.y) < ul.r && b2.hp < b2.maxHp * 0.75) n++;
          if (n > bn) { bn = n; best = a; }
        }
        if (best && (bn >= 2 || (bn >= 1 && best.hp < best.maxHp * 0.5))) { feast = true; fx = best.x; fy = best.y; }
        else if (p.hp < p.maxHp * 0.55 || ((patient || m.blFull > 3) && t && dT < 400)) feast = true;
      }
      if (feast && ultOn) { wantUlt = true; holdAim(m, fx, fy, 0.5); }
      // when he decides to feast, hold the smash for 1 s (its dash + cast time would keep the ult from firing), then the
      // smash is free again for 2 s (Training Arena: ult always full)
      if (feast && (!m.blUltAt || world.time - m.blUltAt > 3)) m.blUltAt = world.time;
      const hold = feast && m.blUltAt && world.time - m.blUltAt < 1.0;
      if (p.skillCd <= 0 && t && dT < sk.dist + sk.r * 0.6 && !hold) {
        // Mace Smash: dash + slam + stun -> the target in reach (a pack around it is a bonus)
        wantSkill = true; holdAim(m, t.x, t.y, 0.25);
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Tobin (abilities_tobin.js)
    case 'tobin': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      const tu = p._tbTurret;
      if (p.skillCd <= 0 && tu && tu.active && tu.active() && Math.hypot(tu.x - p.x, tu.y - p.y) < 900) {
        // Clockwork Owl already up: re-cast = OVERCHARGE, worth it while the owl has something to shoot
        if (tu.target) { wantSkill = true; holdAim(m, tu.x, tu.y, 0.2); }
      } else if (p.skillCd <= 0) {
        // Clockwork Owl: drop it between him and the nearest pack / target in reach of its 550 px gun
        const c = cluster(world, p, m, 160, sk.range + sk.reach);
        const near = world.nearestEnemy(p.x, p.y, sk.range + sk.reach * 0.5);
        const tg = c.n >= 2 ? c : near || (t && dT < sk.range + sk.reach ? t : null);
        if (tg) { const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy) || 1, k = Math.min(sk.reach, d * 0.5); wantSkill = true; holdAim(m, p.x + dx / d * k, p.y + dy / d * k, 0.3); }
      }
      if (ultOn) {
        // Ballista Bolt pierces a LANE: aim down the line with the most foes, else a big / duel foe, or anything once patient
        const L = lineBest(world, p, m, ul.len * 0.8, ul.width * 0.5);
        if (L.e && (L.n >= 2 || L.big || world._battle || ((patient || hurtNow) && L.n >= 1))) { wantUlt = true; holdAim(m, L.x, L.y, 0.4); }
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Ayame (abilities_ayame.js)
    case 'ayame': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        // Toxic Kunai: a fan -> aim at the pack in range (2+ foes), else her target / the closest foe in range
        const c = cluster(world, p, m, 110, sk.range * 0.8);
        const near = world.nearestEnemy(p.x, p.y, sk.range * 0.8);
        if (c.n >= 2) { wantSkill = true; holdAim(m, c.x, c.y, 0.25); }
        else if (t && dT < sk.range * 0.8) { wantSkill = true; holdAim(m, t.x, t.y, 0.25); }
        else if (near) { wantSkill = true; holdAim(m, near.x, near.y, 0.25); }
      }
      if (ultOn) {
        // Venom Cloud: the densest pack in reach, a boss / elite, a duel foe, or anything once she has sat on it
        const c = cluster(world, p, m, ul.r * 0.85, ul.reach);
        if (c.n >= 2 || (c.boss && c.n >= 1) || (big && dT < ul.reach) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.5); }
      }
      break;
    }
    // ---------------------------------------------------------------- V10 Raija (abilities_raija.js)
    case 'magefire': case 'mageice':   // MAIN JOB MAGE: same shape as Raija (5-strike skill on one foe, area ult)
    case 'raija': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        // Lightning Strike: 5 bolts on ONE foe (+ whoever stands next to it) -> the tightest pair in reach, a big / duel
        // foe, else whatever is in reach
        const c = cluster(world, p, m, sk.hitR * 1.2, sk.reach);
        if (c.n >= 2 || c.boss) { wantSkill = true; holdAim(m, c.x, c.y, 0.3); }
        else if (dT < sk.reach && (big || world._battle || t.hp > 20 || hurtNow || patient)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      }
      if (ultOn) {
        // Storm Circle: the densest pack in reach, a boss / elite, a duel foe, or anything once she has sat on it
        const c = cluster(world, p, m, ul.r * 0.85, ul.reach);
        if (c.n >= 2 || (c.boss && c.n >= 1) || (big && dT < ul.reach) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.5); }
      }
      break;
    }
    case 'zenvoker': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        // Starfall Beam reaches anywhere on screen: the densest pack in view, a boss / elite / duel foe, else any target
        const c = cluster(world, p, m, sk.r * 0.85, 1000);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.75); }
        else if (t && (big || world._battle || patient || t.hp > 25 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.75); }
      }
      if (ultOn) {
        // Glacial Sanctum: a big ice field - the densest pack in reach (3+), a boss / elite, a duel foe, or foes crowding him
        const c = cluster(world, p, m, ul.r * 0.8, ul.reach);
        const close = countIn(E, p.x, p.y, 280);
        if (c.n >= 3 || (c.boss && c.n >= 1) || (world._battle && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 9 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
        else if (hurtNow && close >= 1) { wantUlt = true; holdAim(m, p.x, p.y, 0.6); }
      }
      break;
    }
    case 'celeste': {
      // Lantern Blessing: heal + ward the most wounded allies in reach; Firefly Tempest on packs / bosses / a hurt party
      const sk = p.hero.stats.skill;
      let hurt = 0, low = false, dread = 0, near = 0;
      for (const a of world.playersInRadius(p.x, p.y, sk.r)) { near++; if (a.hp < a.maxHp * 0.85) hurt++; if (a.hp < a.maxHp * 0.6) low = true; if (a.sanity < 40) dread++; }
      // (the light wards also make it worth casting before a big pack hits the party)
      wantSkill = low || hurt >= 2 || dread >= 2 || (hurtNow && countIn(E, p.x, p.y, 260) >= 1) || (near >= 2 && countIn(E, p.x, p.y, 420) >= 4);
      if (ultOn) {
        const c = cluster(world, p, m, ultArea(p.hero) * 0.8, 720);
        if (c.n >= 4 || (c.boss && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 10 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    case 'briar': {
      // Bramble Leap onto a pack / a big target / whatever crowds her; Wildroot Grasp on packs and bosses
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0) {
        const c = cluster(world, p, m, sk.r * 0.85, sk.reach);
        const close = world.nearestEnemy(p.x, p.y, 240);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
        else if (close) { wantSkill = true; holdAim(m, close.x, close.y, 0.5); }
        else if (t && dT < sk.reach && (big || patient || t.hp > 40)) { wantSkill = true; holdAim(m, t.x, t.y, 0.5); }
      }
      if (ultOn) {
        const c = cluster(world, p, m, ultArea(p.hero) * 0.75, 720);
        if (c.n >= 4 || (c.boss && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 10 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- V8 gunner (abilities_v8/gunner.js)
    case 'durgan': {
      // Mountain Breaker: point-blank cone into a pack / a big target, or to blast away what is mobbing him
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.9) {
        let inCone = 0;
        const a0 = Math.atan2(t.y - p.y, t.x - p.x), half = (sk.arc * Math.PI / 180) / 2 + 0.1;
        for (const e of E) { if (!alive(e)) continue; const dx = e.x - p.x, dy = e.y - p.y; if (dx * dx + dy * dy < sk.range * sk.range * 0.8 && Math.abs(angleDiff(a0, Math.atan2(dy, dx))) < half) inCone++; }
        if (inCone >= 2 || big || (hurtNow && dT < 220) || (patient && t.hp > 40)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      // King of the Mountain: spire ring around him + damage-reduction stance -> crowds, bosses, or when hurt
      const crowd = countIn(E, p.x, p.y, ul.r);
      wantUlt = ultOn && !((p._dgKingT || 0) > world.time) && (crowd >= 2 || (big && dT < ul.r) || ((hurtNow || patient) && crowd >= 1) || (m.fullT > 9 && crowd >= 1));
      break;
    }
    case 'rurik': {
      // Thunder Rune chains through packs; Rune of Ruin on clusters / bosses
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.range * 0.85 && (countIn(E, t.x, t.y, sk.chainR) >= 2 || big || t.hp > 40 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.4); }
      if (ultOn) {
        const c = cluster(world, p, m, ultArea(p.hero) * 0.75, 720);
        if (c.n >= 4 || (c.boss && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 10 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    case 'hawke': {
      // Sentry Turret whenever a fight is on in its range; Orb Drones for crowds / bosses (not while drones are up)
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      const near = countIn(E, p.x, p.y, sk.range + 60);
      if (p.skillCd <= 0 && t && (near >= 2 || (big && dT < sk.range + 100) || (near >= 1 && (hurtNow || patient)))) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      const dronesUp = (p._drones || []).some((d) => !d.dead && !d.data.leaving);
      const around = countIn(E, p.x, p.y, ul.range);
      wantUlt = ultOn && !dronesUp && (around >= 2 || (big && dT < ul.range) || ((hurtNow || patient) && around >= 1) || (m.fullT > 9 && around >= 1));
      break;
    }
    // ---------------------------------------------------------------- V8 sword (abilities_v8/sword.js)
    case 'rook': {
      // Boarding Rush: dash through a target in reach; Ghost Ship Broadside on packs / big targets
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t && dT < sk.dist + 40 && (t.hp > 25 || big || countIn(E, t.x, t.y, 160) >= 2 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn) {
        const c = cluster(world, p, m, ultArea(p.hero) * 0.75, 720);
        if (c.n >= 3 || (c.boss && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 10 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    case 'sylas': {
      // Thornward: roots the crowd around him and shields friends close by; Spirit Stag down the best lane
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      let hurtFriends = 0;
      for (const a of world.players) if (!a.downed && !a.dead && a.hp < a.maxHp * 0.7 && Math.hypot(a.x - p.x, a.y - p.y) < sk.allyR) hurtFriends++;
      const near = countIn(E, p.x, p.y, sk.r);
      wantSkill = near >= 2 || (near >= 1 && (big || hurtNow)) || (hurtFriends >= 2 && countIn(E, p.x, p.y, 500) >= 1);
      if (ultOn) {
        const L = lineBest(world, p, m, ul.len * 0.9, ul.width * 0.45);
        if (L.n >= 3 || (L.big && L.n >= 1) || ((patient || hurtNow || hurtFriends >= 2) && L.n >= 1)) { wantUlt = true; holdAim(m, L.x, L.y, 0.6); }
      }
      break;
    }
    case 'hrolf': {
      // Hurl Axe pierces out and back: line it up through a pack; Call of Valhalla when the fight is thick
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0 && t) {
        const L = lineBest(world, p, m, sk.range * 0.9, sk.width * 0.5);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.45); }
        else if (dT < 320 && (t.hp > 30 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      const crowd = countIn(E, p.x, p.y, p.hero.stats.ult.r);
      wantUlt = ultOn && (crowd >= 3 || (big && dT < 300) || ((hurtNow || patient) && crowd >= 1) || (m.fullT > 10 && countIn(E, p.x, p.y, 600) >= 1));
      break;
    }
    case 'morgash': {
      // Shadow Step behind a target in reach; Eclipse Reaper on clusters / bosses
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t && dT < sk.dist + 60 && (t.hp > 30 || big || hurtNow || dT > 160)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn) {
        const c = cluster(world, p, m, ul.r * 0.75, 720);
        if (c.n >= 4 || (c.boss && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 10 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    // ---------------------------------------------------------------- V8 mage (abilities_v8/mage.js)
    case 'nive': case 'coralie': {
      // rolling snowball / tidal wave pierce a lane: line them up through a pack, else send them at whatever is close
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        const L = lineBest(world, p, m, sk.range * 0.85, id === 'nive' ? sk.r1 + 12 : sk.width * 0.45);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.45); }
        else if (dT < 340 && (t.hp > 30 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      if (ultOn && id === 'nive') {
        // Glowing Blizzard follows her: monsters crowding the party, a boss close, or hurt
        const around = countIn(E, p.x, p.y, ul.r * 0.9);
        wantUlt = around >= 3 || (big && dT < ul.r) || ((patient || hurtNow) && around >= 1) || (m.fullT > 8 && countIn(E, p.x, p.y, ul.r + 150) >= 1);
      } else if (ultOn) {
        // Water Prison: lock down the biggest threat, else the target when mobbed / hurt / waiting too long
        const vip = world.nearestEnemy(p.x, p.y, 700, (e) => e.boss || e.elite);
        if (vip) { wantUlt = true; holdAim(m, vip.x, vip.y, 0.6); }
        else if (t && dT < 700 && (countIn(E, t.x, t.y, ul.boomR) >= 3 || patient || hurtNow)) { wantUlt = true; holdAim(m, t.x, t.y, 0.6); }
      }
      break;
    }
    case 'nyx': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        // Midnight Orb: drop the gravity well on the densest pack (or a big target)
        const c = cluster(world, p, m, sk.r * 0.8, sk.reach);
        if (c.n >= 3 || (c.boss && c.n >= 2)) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
        else if (big && dT < sk.reach) { wantSkill = true; holdAim(m, t.x, t.y, 0.5); }
        else if ((patient || hurtNow) && c.n >= 2) { wantSkill = true; holdAim(m, c.x, c.y, 0.5); }
      }
      if (ultOn) {
        const n = countIn(E, p.x, p.y, ul.range * 0.8);
        wantUlt = n >= 4 || (big && dT < ul.range * 0.7) || ((patient || hurtNow) && n >= 2) || (m.fullT > 10 && n >= 1);
      }
      break;
    }
    // ---------------------------------------------------------------- V8 thief (abilities_v8/thief.js)
    case 'jinx': case 'vesper': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        // Alex: poison-dagger fan at whatever is in front; Vesper: line the silver stake up through a pack / a big target
        if (id === 'jinx') { if (dT < sk.range * 0.85 && (countIn(E, t.x, t.y, 160) >= 2 || big || t.hp > 25 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); } }
        else {
          const L = lineBest(world, p, m, sk.range * 0.85, sk.width * 0.5);
          if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.4); }
          else if (dT < 260 || (dT < sk.range * 0.8 && (t.hp > 40 || hurtNow))) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
        }
      }
      if (ultOn) {
        const c = cluster(world, p, m, ul.r * 0.75, 720);
        if (c.n >= 4 || (c.boss && c.n >= 1) || ((patient || hurtNow) && c.n >= 2) || (m.fullT > 10 && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.6); }
      }
      break;
    }
    case 'kit': case 'zahra': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0 && t) {
        // dash THROUGH the pack: line it up, else go at the closest monster
        const L = lineBest(world, p, m, sk.dist * 0.9, sk.width * 0.5);
        if (L.e && (L.n >= 2 || L.big)) { wantSkill = true; holdAim(m, L.x, L.y, 0.3); }
        else if (dT < 240 && (t.hp > 25 || hurtNow)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      }
      if (ultOn) {
        const crowd = countIn(E, p.x, p.y, id === 'kit' ? ul.r * 0.8 : ul.r);
        wantUlt = crowd >= 3 || (big && dT < 320) || ((hurtNow || patient) && crowd >= 1) || m.fullT > 10;
      }
      break;
    }
    case 'hana': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0) {
        let hurt = 0;
        for (const a of world.playersInRadius(p.x, p.y, sk.healR)) if (a.hp < a.maxHp * 0.75) hurt++;
        wantSkill = countIn(E, p.x, p.y, sk.r) >= 1 || hurt >= 1 || (hurtNow && countIn(E, p.x, p.y, sk.r + 60) >= 1);
      }
      if (ultOn) {
        const ul = p.hero.stats.ult;
        let n = 0, sum = 0;
        for (const a of world.playersInRadius(p.x, p.y, ul.r * 0.9)) { n++; sum += a.hp / a.maxHp; }
        const fight = countIn(E, p.x, p.y, ul.r);
        wantUlt = (n >= 2 && sum / n < 0.65) || fight >= 4 || (big && dT < ul.r) || ((patient || hurtNow) && fight >= 2) || m.fullT > 10;
      }
      break;
    }
    case 'mei': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      if (p.skillCd <= 0) {
        // Swallow Dive lands a burst: dive onto a pack (or a big target) in reach; when mobbed, dive back out
        const c = cluster(world, p, m, sk.r * 0.8, sk.dist + 40);
        const close = countIn(E, p.x, p.y, 150);
        if (c.n >= 3 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.4); }
        else if (close >= 2 && hurtNow && t) { wantSkill = true; holdAim(m, p.x - (t.x - p.x), p.y - (t.y - p.y), 0.4); }
        else if (patient && c.n >= 2) { wantSkill = true; holdAim(m, c.x, c.y, 0.4); }
      }
      if (ultOn) {
        const n = countIn(E, p.x, p.y, ul.range * 0.85);
        wantUlt = n >= 4 || (big && dT < ul.range * 0.7) || ((patient || hurtNow) && n >= 2) || (m.fullT > 10 && n >= 1);
      }
      break;
    }
    // ---------------------------------------------------------------- Lu Bu (abilities_lubu.js)
    case 'lubu': {
      const sk = p.hero.stats.skill;
      if (p.skillCd <= 0) {
        // Sky-Splitting Halberd: throw it onto the densest pack in reach (dizzy shockwave), a big foe, or a duel target
        const c = cluster(world, p, m, sk.r * 0.8, sk.reach);
        if (c.n >= 2 || (c.boss && c.n >= 1)) { wantSkill = true; holdAim(m, c.x, c.y, 0.35); }
        else if (t && dT < sk.reach && (big || patient || hurtNow || world._battle || t.hp > 25)) { wantSkill = true; holdAim(m, t.x, t.y, 0.35); }
      }
      if (ultOn && !p._lbRide) {
        // Red Hare: ride into a pack, a boss / elite, a duel, or when hurt (lifesteal) with foes close
        const crowd = countIn(E, p.x, p.y, 420);
        wantUlt = crowd >= 3 || (big && dT < 420) || (world._battle && t && dT < 480) || ((hurtNow || patient) && crowd >= 1);
      }
      break;
    }
    // ---------------------------------------------------------------- STORY Odo (abilities_story_heroes.js)
    case 'odo': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      const crowd = countIn(E, p.x, p.y, 230);
      let shots = 0, sx = 0, sy = 0;
      for (const pr of world.projectiles) if (!pr.dead && pr.team !== p.team && Math.hypot(pr.x - p.x, pr.y - p.y) < 420) { shots++; sx += pr.x; sy += pr.y; }
      const W = p._odoWall;
      if (W && !W.done) {
        // Bulwark is up: face the incoming shots, else the target (the wall turns with the aim); it bashes on its own
        if (shots) holdAim(m, sx / shots, sy / shots, 0.2); else if (t) holdAim(m, t.x, t.y, 0.2);
      } else if (p.skillCd <= 0) {
        // Bulwark: incoming shots (it blocks them), a pack in front, a big foe, or to close in (the bash ends it)
        if (shots >= 1 && (t || shots >= 2)) { wantSkill = true; holdAim(m, sx / shots, sy / shots, 0.3); }
        else if (t && dT < sk.r + sk.dist && (crowd >= 2 || big || t.kind === 'player' || countIn(E, t.x, t.y, 160) >= 2)) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      }
      // For Dowbrook!: pull + taunt + Valor Shield -> crowds, a mobbed friend, a big foe close, or when hurt
      if (ultOn) {
        const n = countIn(E, p.x, p.y, ul.r * 0.8);
        wantUlt = n >= 3 || allyMobbed(world, p, E) || (big && dT < 260) || ((hurtNow || patient) && n >= 1) || (world._battle && t && dT < 300);
      }
      break;
    }
    // ---------------------------------------------------------------- STORY Nell (abilities_story_heroes.js)
    case 'nell': {
      const sk = p.hero.stats.skill, ul = p.hero.stats.ult;
      // Glowberry Volley: stuns + Startle -> the target in range (a pack around it is a bonus), or a foe on a hurt friend
      if (p.skillCd <= 0 && t && dT < sk.range * 0.85) { wantSkill = true; holdAim(m, t.x, t.y, 0.25); }
      if (ultOn) {
        // Picnic Basket: lure the densest pack in reach away from the party (heals whoever stands at it), or drop it
        // on hurt friends with foes on them
        const c = cluster(world, p, m, ul.r, ul.reach + 80);
        let hurt = 0, hx = 0, hy = 0;
        for (const a of world.players) if (!a.downed && !a.dead && a.hp < a.maxHp * 0.6 && Math.hypot(a.x - p.x, a.y - p.y) < ul.reach) { hurt++; hx += a.x; hy += a.y; }
        if (c.n >= 3 || (c.boss && c.n >= 2)) { wantUlt = true; holdAim(m, c.x, c.y, 0.5); }
        else if (hurt >= 2 && countIn(E, hx / hurt, hy / hurt, ul.lureR) >= 2) { wantUlt = true; holdAim(m, hx / hurt, hy / hurt, 0.5); }
        else if ((patient || hurtNow || world._battle) && c.n >= 1) { wantUlt = true; holdAim(m, c.x, c.y, 0.5); }
      }
      break;
    }
    default: {   // MTW generals (no own case): skill on the target in reach, ult on the densest pack in reach, aimed (no blind casts)
      const sk = p.hero.stats.skill, sr = abilityReach(sk, 300);
      if (t && p.skillCd <= 0 && dT < sr) { wantSkill = true; holdAim(m, t.x, t.y, 0.3); }
      if (ultOn) {
        const ur = Math.max(ultArea(p.hero), 200), c = cluster(world, p, m, ur * 0.8, Math.max(ur, abilityReach(p.hero.stats.ult, 400)));
        if (c.n >= 3 || (c.boss && c.n >= 1) || ((patient || hurtNow) && c.n >= 1)) { wantUlt = true; holdAim(m, c.x, c.y, 0.5); }
      }
    }
  }
  // still hidden by his own vanish ult (_wyHide, stealth rule): a 2nd cast is wasted - the 1st one's end reveals him early (2026-10-28 audit:
  // Han Dang / Yan Liang bots re-cast every ~1.5 s while hidden)
  if (p._wyHide) wantUlt = false;
  // NO CASTS INTO EMPTY SPACE (user 2026-10-30: "ปล่อยสกิลไปตรงไม่มีศัตรู"): a skill / ult needs a living foe within its reach of the
  // caster or of the held aim point; buffs / heals on hurt allies keep their own rules (a hurt ally nearby lets it through)
  let allyHurt = false;
  if (wantSkill || wantUlt) {
    const ally = mostHurtAlly(world, p); allyHurt = !!ally && ally.hp < ally.maxHp * 0.6 && Math.hypot(ally.x - p.x, ally.y - p.y) < 500;
    const st = p.hero.stats || {}, ax = m.aimT > 0 ? m.aimX : null, ay = m.aimT > 0 ? m.aimY : null;
    const foeIn = (r) => E.some((e) => alive(e) && !e.untargetable && (Math.hypot(e.x - p.x, e.y - p.y) < r || (ax != null && Math.hypot(e.x - ax, e.y - ay) < Math.max(180, r * 0.4))));
    if (wantSkill && !allyHurt && !foeIn(abilityReach(st.skill, 320) + 60)) wantSkill = false;
    if (wantUlt && !allyHurt && !foeIn(Math.max(ultArea(p.hero), abilityReach(st.ult, 360)) + 60)) wantUlt = false;
  }
  // human-like reaction delay before committing (after the empty-space check: until 2026-11-12 the skill delay was counted before it,
  // so the check never stopped a skill)
  m.skillWant = wantSkill && p.skillCd <= 0 ? m.skillWant + 1 / 60 : 0;
  m.ultWant = wantUlt ? m.ultWant + 1 / 60 : 0;
  if (m.ultWant >= m.react) { if (releaseAim(world, p, m, s, t, 'ult', allyHurt)) s.ult = s.ultP = true; m.ultWant = 0; }
  else if (m.skillWant >= m.react) { if (releaseAim(world, p, m, s, t, 'skill', allyHurt)) s.skill = s.skillP = true; m.skillWant = 0; }
}

/** Best straight line from p (length len, half width hw) through a monster: {n (weighted), x, y, e, big}. Cached 0.3 s. */
function lineBest(world, p, m, len, hw) {
  const key = 'L' + len + ':' + hw;
  const c = m.cl[key];
  if (c && m.t - c.t < 0.3 && (!c.e || alive(c.e))) return c;
  let best = { n: 0, x: 0, y: 0, e: null, big: false, t: m.t };
  const E = world.enemies;
  for (const e of E) {
    if (!alive(e)) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
    if (d > len || d < 1) continue;
    const ca = dx / d, sa = dy / d;
    let n = 0, big = false;
    for (const o of E) {
      if (!alive(o)) continue;
      const ox = o.x - p.x, oy = o.y - p.y, u = ox * ca + oy * sa;
      if (u < 0 || u > len) continue;
      if (Math.abs(oy * ca - ox * sa) > hw + (o.r || 16)) continue;
      n += o.boss ? 3 : o.elite ? 2 : 1;
      if (o.boss || o.elite) big = true;
    }
    if (n > best.n) best = { n, x: e.x, y: e.y, e, big, t: m.t };
  }
  m.cl[key] = best;
  return best;
}

function allyMobbed(world, p, E) {
  for (const a of world.players) {
    if (a === p || a.downed || a.dead) continue;
    if (a.hp < a.maxHp * 0.5 && countIn(E, a.x, a.y, 160) >= 2 && Math.hypot(a.x - p.x, a.y - p.y) < 260) return true;
  }
  return false;
}

export { ROLE as BOT_ROLES };
