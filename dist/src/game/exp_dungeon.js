// EXPLORE DUNGEONS (user 2026-10-30: "ทำดันเจี้ยนต่อ" - the Zombie Mine and the Waterfall Cave on the Explore map). A run = the side-view
// march battle (game/march.js) with 3 rooms: room 1 and room 2 = waves of the dungeon's own minions, room 3 = one of its 5 bosses
// (random each run; Hell: the other bosses may come to help). Only the dungeon foes fight here (data/enemies_exd.js), never story ones.
// Difficulty: Normal / Hard / Hell = power 1.6 / 2.6 / 3.8 (Chapter 1 ends at 2.7; the foes' base stats are ~1.4x Chapter 1's) and more materials.
// Drops (installExdDrops, on every kill): the dungeon's materials (data/exp_items.js EX_MATS: commons, a rare, the boss part) + basic
// resources of the old game (ores, leather, cloth, gems...) - NO wearables, NO story items. Into the main bag at once, listed on the
// results page (run.huntLoot). Entry: scenes/dungeon.js (from the Explore page pins), costs 1 Stamina like any battle.
import { EXD_MINIONS, EXD_BOSS_IDS } from '../data/enemies_exd.js';
import { EX_MATS } from '../data/exp_items.js';
import { itemIcon, itemName } from '../data/items.js';
import { storeEntry } from './profile.js';

export const DUNGEONS = {
  zombie: { id: 'zombie', name: 'Zombie Mine', th: 'เหมืองซอมบี้', loc: 'quarry', bg: 'dz', bgs: ['dz'],   // user 2026-10-30 "ใช้ทั้ง 3 แบบสุ่ม": the old mine + crystal cavern / flooded gallery / open pit, random each run
    ground: [0.63, 0.82], col: '#7aff6a',
    blurb: 'Yellow Turban dead still dig in the dark. Green armour is forged from what they leave.',
    blurbTh: 'ซากกบฏผ้าเหลืองยังขุดอยู่ในความมืด เก็บของที่พวกมันทิ้งไว้ไปตีเกราะเขียวที่ Bruno',
    mats: ['ex_ghost_jade', 'ex_rotten_cloth'], rare: 'ex_cursed_bone', part: 'ex_ghostfire', basic: ['iron_ore', 'leather', 'cloth', 'silk_thread', 'coal'] },
  monkey: { id: 'monkey', name: 'Waterfall Cave', th: 'ถ้ำน้ำตก', loc: 'ruins', bg: 'dm', ground: [0.62, 0.82], col: '#4ab8ff',
    blurb: 'A cave behind the falls, full of thieving monkeys. Rings and charms are made from their treasures.',
    blurbTh: 'ถ้ำลับหลังน้ำตก เต็มไปด้วยลิงขโมยของ เอาสมบัติของพวกมันไปทำแหวนและเครื่องประดับ',
    mats: ['ex_monkey_fur', 'ex_fall_pearl'], rare: 'ex_spirit_vine', part: 'ex_golden_hair', basic: ['gold_ore', 'silver_ore', 'emerald_shard', 'sapphire_shard', 'monster_fang', 'pearl'] },
};
export const DUNGEON_ORDER = ['zombie', 'monkey'];
export const DIFFS = {
  normal: { id: 'normal', name: 'Normal', th: 'ปกติ', col: '#3aa84a', power: 1.6, mats: 1, rare: 0.06, part: [1, 1], waves: [2, 3], per: 4, rec: 2500, bossCall: 0.3 },
  hard: { id: 'hard', name: 'Hard', th: 'ยาก', col: '#e8862a', power: 2.6, mats: 1.5, rare: 0.1, part: [1, 2], waves: [3, 3], per: 5, rec: 4500, bossCall: 0.5 },
  hell: { id: 'hell', name: 'Hell', th: 'นรก', col: '#d0302a', power: 3.8, mats: 2.2, rare: 0.15, part: [2, 3], waves: [3, 4], per: 6, rec: 7000, bossCall: 0.8 },
};
// bossCall (user 2026-10-30: "ระดับง่ายสุดมี โอกาส 30% ที่มันจะเรียกบอสตัวอื่นออกมา ระดับยากขึ้น 50% ระดับยากสุด 80%"): the chance the
// room-3 boss calls ONE other boss of its dungeon in (game/march.js beginStage). The story fight has a single boss: no call.
export const DIFF_ORDER = ['normal', 'hard', 'hell'];
export const levelIdOf = (dg, diff) => `exd_${dg}_${diff}`;
/** Difficulties open one by one (user 2026-10-30: "เจอเควสแล้วไปสู้ด่าน 3 เลย ไม่สู้ 1 2"): Hard after a Normal win, Hell after a
 *  Hard win of that dungeon. Wins live in profile.exd[dg].won {normal, hard, hell}. */
export function diffOpen(p, dg, diff) {
  const i = DIFF_ORDER.indexOf(diff);
  if (i <= 0) return true;
  const won = (p && p.exd && p.exd[dg] && p.exd[dg].won) || {};
  return (won[DIFF_ORDER[i - 1]] || 0) > 0;
}
export function recordExdWin(p, dg, diff) {
  if (!p || !DUNGEONS[dg] || !DIFFS[diff]) return;
  p.exd = p.exd && typeof p.exd === 'object' ? p.exd : {};
  const d = p.exd[dg] = Object.assign({}, p.exd[dg]);
  d.won = Object.assign({}, d.won); d.won[diff] = (d.won[diff] || 0) + 1;
}

/** Build the march levels (registered into MARCH_LEVELS by game/march.js). */
export function buildDungeonLevels() {
  const out = {};
  for (const dg of DUNGEON_ORDER) for (const df of DIFF_ORDER) {
    const D = DUNGEONS[dg], F = DIFFS[df], M = EXD_MINIONS[dg];
    let k = 0;
    const wave = (n) => { const w = {}; for (let i = 0; i < n; i++) { const id = M[(i + k) % M.length]; w[id] = (w[id] || 0) + 1; } k += 2; return w; };
    const room = (nw, extra) => Array.from({ length: nw }, (_, i) => wave(F.per + i + extra));
    out[levelIdOf(dg, df)] = {
      title: `${D.name} · ${F.name}`, th: `${D.th} · ${F.th}`, heading: D.name, sideView: true,
      strip: [0, 1, 2, 3, 4].map((i) => `bg/exd/${D.bg}_${i}`), fitH: 1080, layers: null, ground: D.ground,
      power: F.power, exd: { dg, diff: df }, bossHelp: F.bossHelp || 0, bossCall: F.bossCall || 0, bgPool: D.bgs || null,
      hpBoost: 0.35, foeDmg: 0.07,   // the same HP / damage scale as Chapter 1 (chapter1.js CH1_FOE): the foes' own base stats are ~1.4x Chapter 1's
      stages: [
        { x: [0.0, 0.205], waves: room(F.waves[0], 0) },
        { x: [0.40, 0.60], waves: room(F.waves[1], 1) },
        { x: [0.80, 1.0], boss: EXD_BOSS_IDS[dg].slice(), waves: [wave(F.per)] },
      ],
    };
  }
  for (const dg of DUNGEON_ORDER) {   // the Explore story fight (game/exp_story.js): Normal, always the first boss, a guest fights with you
    const L = Object.assign({}, out[levelIdOf(dg, 'normal')]);
    L.title += ' · Story'; L.th = `${DUNGEONS[dg].th} · เนื้อเรื่อง`; L.exd = { dg, diff: 'normal', story: true };
    L.stages = L.stages.map((s) => (s.boss ? Object.assign({}, s, { boss: EXD_BOSS_IDS[dg][0] }) : s));
    out[storyLevelOf(dg)] = L;
  }
  return out;
}
export const storyLevelOf = (dg) => `exd_${dg}_story`;
/** A dungeon with several paintings (DUNGEONS[dg].bgs) rolls one each run, never the same twice in a row (game/march.js startMarch). */
const lastBg = {};
export function exdRollBg(L) {
  const pool = L && L.exd && L.bgPool;
  if (!pool || pool.length < 2) return;
  const dg = L.exd.dg, pick = pool.filter((b) => b !== lastBg[dg]), b = pick[Math.floor(Math.random() * pick.length)];
  lastBg[dg] = b; L.strip = [0, 1, 2, 3, 4].map((i) => `bg/exd/${b}_${i}`); L.exdBg = b;
}

// ------------------------------------------------------------------ drops
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (l) => l[Math.floor(Math.random() * l.length)];
/** What one kill drops: [[id, n], ...]. */
export function rollExdDrops(dg, diff, kind) {
  const D = DUNGEONS[dg], F = DIFFS[diff], out = [], add = (id, n) => { n = Math.max(0, Math.round(n)); if (n > 0) out.push([id, n]); };
  if (kind === 'boss') {
    add(D.part, ri(F.part[0], F.part[1]));
    add(D.rare, ri(1, 2) * F.mats);
    for (const m of D.mats) add(m, ri(4, 8) * F.mats);
    for (let i = 0; i < 3; i++) add(pick(D.basic), ri(2, 4) * F.mats);
    return out;
  }
  // per minion (a Normal run kills ~60): ~15 of each dungeon material, a few rares, ~12 basic resources -> about one craft's worth
  if (Math.random() < 0.25) add(D.mats[0], 1 * F.mats);
  if (Math.random() < 0.2) add(D.mats[1], 1 * F.mats);
  if (Math.random() < F.rare * 0.6) add(D.rare, 1);
  if (Math.random() < 0.2) add(pick(D.basic), 1 * F.mats);
  return out;
}
/** Merge a drop list (same id -> one entry). */
function merge(list) { const m = new Map(); for (const [id, n] of list) m.set(id, (m.get(id) || 0) + n); return [...m]; }
/** Room setup hook (game/march.js): every dungeon kill drops into the main bag and onto the results page. */
export function installExdDrops(w, L, p) {
  if (!L || !L.exd || !p) return;
  const run = w.game && w.game.run;
  w.events.on('kill', ({ enemy }) => {
    const def = enemy && enemy.def; if (!def || !def.exd) return;   // only the dungeon's own foes drop (no summons of other kinds)
    const drops = merge(rollExdDrops(L.exd.dg, L.exd.diff, def.boss ? 'boss' : 'minion'));
    for (const [id, n] of drops) {
      const k = storeEntry(p, { id, n });
      if (k > 0 && run) { run.huntLoot = run.huntLoot || []; run.huntLoot.push({ id, n: k, icon: itemIcon(id), name: (EX_MATS[id] || {}).th || itemName(id) }); }
    }
    if (drops.length && w.fx && w.fx.sticker && def.boss) w.fx.sticker(enemy.x, enemy.y - 260, `${(EX_MATS[DUNGEONS[L.exd.dg].part] || {}).th || ''}!`, '#ffd84a');
    if (w.game && w.game.persist) w.game.persist();
  });
}
/** Drop preview for the entry page: [{id, tag}] (tag: 'boss' | 'rare' | ''). */
export function dropPreview(dg) {
  const D = DUNGEONS[dg];
  return [...D.mats.map((id) => ({ id, tag: '' })), { id: D.rare, tag: 'rare' }, { id: D.part, tag: 'boss' }, ...D.basic.slice(0, 4).map((id) => ({ id, tag: '' }))];
}
