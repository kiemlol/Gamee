// PANDA EVENT drops + the Panda Master set effects (user 2026-11-01; the plan: materials from every panda, the boss's Bamboo Heart, a small chance of a
// ready-made piece from elites and the boss; no Star Tokens, no Stamina items). Materials go to the main bag, pieces to the wearable bag huntBags.yt.gear
// (game/hunt_equip.js), the tokens to the wallet, all listed on the results page (run.huntLoot). Gear + recipes: data/exp_items.js set 'panda'.
import { EX_GEAR, EX_MATS } from '../data/exp_items.js';
import { itemIcon, itemName } from '../data/items.js';
import { activeProfile, storeEntry } from './profile.js';
import { loadBag, saveBag, rollCoins, bankHuntCoins } from './qilin_hunt.js';
import { huntWorn } from './hunt_equip.js';
import { storySilverRate, GAME_RULES } from '../data/config.js';
import { exIcon } from '../data/exp_items.js';

export const PD_GEAR_IDS = Object.keys(EX_GEAR).filter((id) => EX_GEAR[id].set === 'panda');
/** kind 'minion' | 'elite' | 'boss' -> [[id, n], ...] (r = the random source, a test may pass its own). */
export function rollPandaDrops(kind, r = Math.random) {
  const out = [], add = (id, n = 1) => out.push([id, n]), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  if (kind === 'boss') {
    add('pd_heart'); add('pd_token', ri(5, 8)); add('pd_beads', ri(1, 2)); add('pd_fur', ri(3, 5)); add('pd_bamboo', ri(3, 5)); add('pd_tea', ri(3, 5));
    return out;
  }
  if (kind === 'elite') { add('pd_token', ri(1, 2)); if (r() < 0.5) add('pd_beads'); add(['pd_fur', 'pd_bamboo', 'pd_tea'][ri(0, 2)], ri(1, 2)); return out; }
  if (r() < 0.25) add('pd_fur'); if (r() < 0.2) add('pd_bamboo'); if (r() < 0.2) add('pd_tea'); if (r() < 0.3) add('pd_token');
  return out;
}
/** n x the event drop rate, a fraction rolled (2 x 0.5 = 1, 1 x 0.5 = 1 half the time). */
export const eventCut = (n, r = Math.random) => { const v = n * (GAME_RULES.eventDropRate == null ? 0.5 : GAME_RULES.eventDropRate); return Math.floor(v + r()); };
export const PD_PIECE_CHANCE = { minion: 0, elite: 0.03, boss: 0.2 };

/** Room hook shared by the event fights: every foe of the event pays into the save. */
function installEventDrops(w, game, flag, roll, pieces, partId) {
  const p = activeProfile(game), run = game.run;
  if (!p || (run && run.test)) return;
  w.events.on('kill', ({ enemy }) => {
    const def = enemy && enemy.def; if (!def || !def[flag]) return;
    const kind = def.boss ? 'boss' : def.elite ? 'elite' : 'minion';
    for (const [id, n0] of roll(kind)) {
      const n = id === partId ? n0 : eventCut(n0); if (n <= 0) continue;
      const k = storeEntry(p, { id, n });
      if (k > 0 && run) { run.huntLoot = run.huntLoot || []; run.huntLoot.push({ id, n: k, icon: itemIcon(id), name: (EX_MATS[id] || {}).th || itemName(id) }); }
    }
    if (Math.random() < PD_PIECE_CHANCE[kind] * (GAME_RULES.eventDropRate == null ? 0.5 : GAME_RULES.eventDropRate) && pieces.length) {
      const id = pieces[Math.floor(Math.random() * pieces.length)], b = loadBag('yt', p);
      b.gear = b.gear || {}; b.gear[id] = (b.gear[id] || 0) + 1; saveBag(b, 'yt', p, game);
      if (run) { run.huntLoot = run.huntLoot || []; run.huntLoot.push({ id, n: 1, icon: exIcon(id), name: EX_GEAR[id].th }); }
      if (w.fx && w.fx.sticker) w.fx.sticker(enemy.x, enemy.y - 240, `${EX_GEAR[id].th}!`, '#ffd84a');
    }
    const coins = rollCoins(def, 'qilin', 1).map(([k, n]) => [k, eventCut(k === 'silver' ? Math.floor(n * storySilverRate() + Math.random()) : n)]).filter(([, n]) => n > 0);
    if (coins.length) { const got = bankHuntCoins(game, p, coins); if (run) { run.coinSilver = (run.coinSilver || 0) + got.silver; run.coinGold = (run.coinGold || 0) + got.gold; } }
    if (game.persist) game.persist();
  });
}
export function installPandaDrops(w, game) { installEventDrops(w, game, 'panda', rollPandaDrops, PD_GEAR_IDS, 'pd_heart'); }
export const TG_GEAR_IDS = Object.keys(EX_GEAR).filter((id) => EX_GEAR[id].set === 'tiger');
/** Tiger event drops, same shape as the panda's (no prayer-bead tier). */
export function rollTigerDrops(kind, r = Math.random) {
  const out = [], add = (id, n = 1) => out.push([id, n]), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  if (kind === 'boss') { add('tg_paw'); add('tg_token', ri(5, 8)); add('tg_fur', ri(3, 5)); add('tg_fang', ri(3, 5)); add('tg_leather', ri(3, 5)); return out; }
  if (kind === 'elite') { add('tg_token', ri(1, 2)); add(['tg_fur', 'tg_fang', 'tg_leather'][ri(0, 2)], ri(1, 2)); return out; }
  if (r() < 0.25) add('tg_fur'); if (r() < 0.2) add('tg_fang'); if (r() < 0.2) add('tg_leather'); if (r() < 0.3) add('tg_token');
  return out;
}
/** Dragon hunt drops: existing materials; the Dragon Scale is the prize (a sure drop only from the dragon itself). */
export function rollDragonDrops(kind, r = Math.random) {
  const out = [], add = (id, n = 1) => out.push([id, n]), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  if (kind === 'boss') { add('dragon_scale'); add('ruby_shard', ri(2, 3)); add('beast_horn', ri(3, 5)); add('monster_fang', ri(3, 5)); return out; }
  if (kind === 'elite') { add('beast_horn', ri(1, 2)); add('ancient_bone', ri(1, 2)); if (r() < 0.15) add('ruby_shard'); if (r() < 0.04) add('dragon_scale'); return out; }
  if (r() < 0.3) add('monster_fang'); if (r() < 0.2) add('ancient_bone'); if (r() < 0.1) add('beast_horn'); if (r() < 0.05) add('ruby_shard');
  return out;
}
// THE NEW BOSSES' HUNT: ordinary materials from the existing list; what is special about them is the book's parts, relic and pet (game/hunt_book_drops.js)
export function rollNewBossDrops(kind, r = Math.random) {
  const out = [], add = (id, n = 1) => out.push([id, n]), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  add('ruby_shard', ri(1, 2)); add('beast_horn', ri(2, 4)); add('monster_fang', ri(2, 4)); add('leather', ri(2, 4));
  return out;
}
export function installNewBossDrops(w, game) { installEventDrops(w, game, 'nbHunt', rollNewBossDrops, [], null); }
export function installDragonDrops(w, game) { installEventDrops(w, game, 'dragonEv', rollDragonDrops, [], 'dragon_scale'); }
// FISH EVENT (user 2026-11-02): waterfall pearls + ordinary materials from the existing list, no set of its own yet
export function rollFishDrops(kind, r = Math.random) {
  const out = [], add = (id, n = 1) => out.push([id, n]), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  if (kind === 'boss') { add('ex_fall_pearl', ri(3, 5)); add('monster_fang', ri(2, 4)); add('leather', ri(2, 4)); return out; }
  if (kind === 'elite') { add('ex_fall_pearl', ri(1, 2)); if (r() < 0.5) add('monster_fang'); return out; }
  if (r() < 0.2) add('ex_fall_pearl'); if (r() < 0.2) add('leather');
  return out;
}
// WHALE EVENT (user 2026-11-03): sky materials from the existing list, no set of its own yet
export function rollWhaleDrops(kind, r = Math.random) {
  const out = [], add = (id, n = 1) => out.push([id, n]), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  if (kind === 'boss') { add('storm_feather', ri(2, 3)); add('sea_glass', ri(3, 5)); add('monster_fang', ri(2, 4)); return out; }
  if (kind === 'elite') { add('sea_glass', ri(1, 2)); if (r() < 0.2) add('storm_feather'); return out; }
  if (r() < 0.2) add('sea_glass'); if (r() < 0.15) add('leather');
  return out;
}
export function installWhaleDrops(w, game) { installEventDrops(w, game, 'whaleEv', rollWhaleDrops, [], ''); }
// JELLY EVENT (user 2026-11-03): sea and star materials from the existing list, no set of its own yet
export function rollJellyDrops(kind, r = Math.random) {
  const out = [], add = (id, n = 1) => out.push([id, n]), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  if (kind === 'boss') { add('star_dust', ri(2, 3)); add('sea_glass', ri(3, 5)); add('moon_stone', ri(1, 2)); return out; }
  if (kind === 'elite') { add('sea_glass', ri(1, 2)); if (r() < 0.2) add('star_dust'); return out; }
  if (r() < 0.2) add('sea_glass'); if (r() < 0.1) add('star_dust');
  return out;
}
export function installJellyDrops(w, game) { installEventDrops(w, game, 'jellyEv', rollJellyDrops, [], ''); }
// VILLAGE GATE EVENT (user 2026-11-03): ordinary materials from the existing list + the pay for the waves survived (game/village_event.js)
export function rollVillageDrops(kind, r = Math.random) {
  const out = [], add = (id, n = 1) => out.push([id, n]), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  if (kind === 'boss') { add('monster_fang', ri(3, 5)); add('iron_ore', ri(3, 5)); add('beast_horn', ri(1, 2)); return out; }
  if (kind === 'elite') { add('leather', ri(1, 2)); if (r() < 0.5) add('iron_ore'); return out; }
  if (r() < 0.2) add('leather'); if (r() < 0.12) add('iron_ore');
  return out;
}
export function installVillageDrops(w, game) { installEventDrops(w, game, 'bandit', rollVillageDrops, [], ''); }
export function installFishDrops(w, game) { installEventDrops(w, game, 'fishEv', rollFishDrops, [], ''); }
export function installTigerDrops(w, game) { installEventDrops(w, game, 'tigerEv', rollTigerDrops, TG_GEAR_IDS, 'tg_paw'); }

/** Panda Master set worn: 4 pieces = heal 1 % max HP every 5 s, 6 pieces = under 30 % HP meditate for 15 % (60 s cooldown). player.js, every frame.
 *  Not in PvP / World Boss lockstep fights (the set bonus there would read this player's save for the other side too). */
export function pandaSetTick(u, dt, world) {
  if (u._pdW !== world) {
    u._pdW = world; u._pdT = 0; u._pdCd = 0; u._pdN = 0;
    const g = world.game, p = g && !world.lockstep && !world.pvp && !(g.run && g.run.test) ? activeProfile(g) : null;
    if (p && u.heroId) { try { u._pdN = new Set(huntWorn(p, u.heroId).filter((x) => x.set === 'panda').map((x) => x.id)).size; } catch (e) { u._pdN = 0; } }
  }
  if (u._pdN < 4 || u.downed || u.dead) return;
  if ((u._pdT += dt) >= 5) { u._pdT = 0; if (u.hp < u.maxHp) world.heal(u, u.maxHp * 0.01, u); }
  if (u._pdN >= 6) {
    u._pdCd -= dt;
    if (u._pdCd <= 0 && u.hp < u.maxHp * 0.3) { u._pdCd = 60; world.heal(u, u.maxHp * 0.15, u); if (world.fx && world.fx.sticker) world.fx.sticker(u.x, u.y - 170, 'นั่งสมาธิ!', '#c8ffa0'); }
  }
}
