// HUNT BOOK in the fight (game/hunt_book.js rules): a kill of a book boss rolls its parts + relic, into the save and onto the results page. Hooked by game/march.js marchRoomSetup.
import { HB_BY_BOSS, hbIcon, hbRelicId } from '../data/hunt_book.js';
import { runDropRate } from '../data/items.js';
import { activeProfile } from './profile.js';
import { loadBag, saveBag } from './qilin_hunt.js';
import { hbKill, hbRank, hbBountyEvent, hbRecord } from './hunt_book.js';
import { reportHuntWin, reportHunterPts } from './online.js';
import { addPet } from './inventory.js';
import { PETS } from '../data/pets.js';

// Rolls per counted World Boss hunt, by grade: the boss never dies in its room and tickets are few (game/wb_fight.js finish).
export const WB_GRADE_ROLLS = { C: 1, B: 2, A: 3, S: 4, SS: 5 };
/** A counted World Boss hunt of a book boss: rolls by grade, pays into the save. -> [{icon, name}] of what dropped. */
export function wbHuntDrops(game, boss, grade) {
  const p = activeProfile(game), row = HB_BY_BOSS[boss], out = [];
  if (!p || !row || row.where.kind !== 'wb') return out;
  for (let i = 0, n = WB_GRADE_ROLLS[grade] || 1; i < n; i++) {
    const r = hbKill(p, boss, runDropRate({})); if (!r) break;
    if (r.part != null) out.push({ icon: hbIcon(boss, r.part + 1), name: row.parts[r.part].th });
    if (r.relic) { const id = hbRelicId(boss), b = loadBag('yt', p); b.gear = b.gear || {}; b.gear[id] = (b.gear[id] || 0) + 1; saveBag(b, 'yt', p, game); out.push({ icon: hbIcon(boss, 0), name: row.relic.th }); }
    if (r.pet) { addPet(game, p, row.pet, 1); out.push({ icon: PETS[row.pet].sprite + '_0', name: PETS[row.pet].th }); }
  }
  if (game.persist) game.persist();
  return out;
}

export function installHuntBook(w, game) {
  const run = game.run, p = activeProfile(game);
  if (!p || (run && run.test) || w._huntBook) return;
  w._huntBook = true;
  const loot = (id, icon, name) => { if (run) { run.huntLoot = run.huntLoot || []; run.huntLoot.push({ id, n: 1, icon, name }); } };
  // HUNTER BOUNTIES: only the fights that have a book boss count (stage list on the level, a dungeon, or an event / hunt run)
  const huntFight = () => { const L = w.objective && w.objective.L; return !!(run && run.eventKind) || !!(L && L.exd) || !!(L && (L.stages || []).some((s) => s.boss && [].concat(s.boss).some((b) => HB_BY_BOSS[b]))); };
  const sync = () => { try { const q = reportHunterPts(hbRank(p).pts); if (q && q.catch) q.catch(() => {}); } catch (e) { /* the fight goes on */ } };
  const rankUp = (before, x, y) => { const a = hbRank(p); if (a.idx > before && w.fx && w.fx.sticker) w.fx.sticker(x, y - 420, `เลื่อนยศ ${a.rank.th}!`, a.rank.color); };
  const bounty = (ev, x, y) => {
    const before = hbRank(p).idx, done = hbBountyEvent(p, ev);
    done.forEach((b, i) => { if (w.fx && w.fx.sticker) w.fx.sticker(x, y - 330 - i * 60, `ใบประกาศสำเร็จ +${b.pts}`, '#ffd84a'); });
    rankUp(before, x, y);
    if (done.length) { sync(); if (game.persist) game.persist(); }
  };
  w.events.on('kill', ({ enemy }) => {
    const def = enemy && enemy.def, row0 = def && HB_BY_BOSS[def.id], row = row0 && row0.where.kind !== 'wb' ? row0 : null;   // a World Boss pays through wbHuntDrops only, wherever else it may be met
    if (def && !row && !def.boss && huntFight()) bounty({ kind: 'minion' }, enemy.x, enemy.y);
    if (!row && def && def.boss && w.objective && w.objective.boss === enemy && huntFight()) bounty({ kind: 'boss', secs: w.time || 0, fell: w.players.some((q) => q.downed || q.dead) }, enemy.x, enemy.y);
    if (!row) return;
    const main = w.objective && w.objective.boss;
    if (!main || main === enemy) { const fell = w.players.some((q) => q.downed || q.dead); hbRecord(p, def.id, w.time || 0, fell); bounty({ kind: 'boss', secs: w.time || 0, fell }, enemy.x, enemy.y); }
    if (!main || main === enemy) { try { const q = reportHuntWin(def.id); if (q && q.catch) q.catch(() => {}); } catch (e) { /* the fight goes on */ } }   // the Notice Board's BOSS HUNTERS: the main boss only, not its helpers
    const r0 = hbRank(p).idx, r = hbKill(p, def.id, runDropRate(run)); if (!r) return;
    rankUp(r0, enemy.x, enemy.y);
    if (r.first) sync();
    if (r.part != null) {
      const th = row.parts[r.part].th;
      loot('hb_' + def.id + '_' + r.part, hbIcon(def.id, r.part + 1), th);
      if (w.fx && w.fx.sticker) w.fx.sticker(enemy.x, enemy.y - 300, `ปลดล็อก ${th}!`, '#f0cf85');
    }
    if (r.relic) {
      const id = hbRelicId(def.id), b = loadBag('yt', p);
      b.gear = b.gear || {}; b.gear[id] = (b.gear[id] || 0) + 1; saveBag(b, 'yt', p, game);
      loot(id, hbIcon(def.id, 0), row.relic.th);
      if (w.fx && w.fx.sticker) w.fx.sticker(enemy.x, enemy.y - 370, `ไอเทมพิเศษ ${row.relic.th}!`, '#ffd84a');
    }
    if (r.pet) {
      addPet(game, p, row.pet, 1);
      loot('pet:' + row.pet, PETS[row.pet].sprite + '_0', PETS[row.pet].th);
      if (w.fx && w.fx.sticker) w.fx.sticker(enemy.x, enemy.y - 440, `สัตว์เลี้ยง ${PETS[row.pet].th}!`, '#ffd84a');
    }
    if (game.persist) game.persist();
  });
}
