// Start a Chapter 1 stage with the saved army + the stage's story guests (game/chapter1.js ch1Guests). Used by the war map
// (scenes/warmap.js) and right after the job pick of a new adventurer (scenes/tutorial.js: Liu Bei takes us into stage 1).
import { armyParty, startMarch } from './march.js';
import { activeProfile, heroBuild } from './profile.js';
import { HEROES } from '../data/heroes.js';
import { ch1Guests, ch1Level } from './chapter1.js';
import { ch2Guests } from './chapter2.js';

export function withGuests(game, players, no, level) {
  const prof = activeProfile(game);
  const ids = level && level.startsWith('ch2_') ? ch2Guests(prof) : ch1Guests(prof, no);   // Chapter 2: Guan Yu + Zhang Fei every stage
  for (const id of ids) {
    if (!HEROES[id] || players.some((q) => q.heroId === id)) continue;
    const i = players.length;
    players.push({ heroId: id, dev: 'bot' + i, isBot: true, colorIdx: i, profile: false, build: heroBuild(null, id), row: id === 'liubei' ? 'mid' : 'front', lineBuff: null, guest: true });
  }
  return players;
}

export function startCh1Stage(game, no, phase = 'day', hostDev) {
  const players = withGuests(game, armyParty(game, hostDev), no);
  game.lobby = players; game.lobbySummons = []; game.lobbyFrom = 'warmap';
  startMarch(game, players, ch1Level(no), phase);
}
