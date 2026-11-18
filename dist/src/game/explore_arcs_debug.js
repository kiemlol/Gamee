// V8 Hero Tales — debug / screenshot seeding (docs/ARCH.md §21). ?expdemoarc=<tale>:<step> (scene expedition, also
// tools/shot.mjs --expdemoarc): open that tale at a battle step (earlier steps done, its hero met) and put a party on a
// trip there that is waiting at the tale battle right now (red "!" + Fight card), like ?expdemo=4 does for the main story.
import { ARC_BY_ID } from '../data/explore_heroes.js';
import { LOCATIONS } from '../data/expeditions.js';
import { MAX_CAMP } from '../data/expeditions.js';
import { expOf, startExpedition, planOf, snapshotHero, heroState } from './expedition.js';
import { seedArcDemo } from './explore_arcs.js';
import { withoutNew } from './newitems.js';   // demo seeding is never NEW

/** (demo seeding never marks items NEW) */
export function seedArcBattleDemo(...a) { return withoutNew(() => seedArcBattleDemo_(...a)); }
function seedArcBattleDemo_(game, p, spec, now = Date.now()) {
  const [id, n] = String(spec || '').split(':');
  const a = ARC_BY_ID[id];
  const e = expOf(p);
  if (!a || e.arcDemo === spec) return false;
  e.arcDemo = spec;
  const k = Math.max(0, Math.min(a.steps.length - 1, +n || 0));
  const step = a.steps[k], b = step.objective && step.objective.battle;
  seedArcDemo(game, p, `${id}:${k}`);
  if (!b) return true;
  e.camp = MAX_CAMP;
  if (!e.unlocked.includes(b.loc)) e.unlocked.push(b.loc);
  const ids = ['yuki', 'sora', 'zhangfei', 'brakka', 'mira', 'gus', 'fen'].filter((h) => h !== p.heroId && heroState(p, h, now).kind === 'free').slice(0, 3);
  let seed = 77;
  for (let sd = 77; sd < 600; sd++) {   // a seed whose FIRST waiting battle is the tale battle
    const probe = { id: 'probeA', loc: b.loc, heroes: ids.map((h) => snapshotHero(p, h)), stance: 'balanced', tool: false, start: 0, dur: 1, seed: sd, speed: 1, fight: 'ask', fights: [], story: step.id, perks: {} };
    probe.power = probe.heroes.reduce((q, h) => q + h.power, 0);
    const P0 = planOf(probe);
    if (P0.pause && P0.pause.story === step.id) { seed = sd; break; }
  }
  for (const x of e.active.filter((q) => q.loc === b.loc)) e.active.splice(e.active.indexOf(x), 1);
  const r = startExpedition(game, p, b.loc, ids, { now: now - 3 * 60000, seed, stance: 'balanced', fight: 'ask' });
  if (r.ok) { const P = planOf(r.entry); if (P.pause) r.entry.start = now - r.entry.dur * P.pause.at - 20000; }
  if (game && game.persist) game.persist();
  return !!(r && r.ok && LOCATIONS[b.loc]);
}
