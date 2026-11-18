// V8 Explore heroes: ability modules per class group, merged into ABILITIES in src/game/abilities.js.
import { ABILITIES_V8_SWORD } from './sword.js';
import { ABILITIES_V8_MAGE } from './mage.js';
import { ABILITIES_V8_GUNNER } from './gunner.js';
import { ABILITIES_V8_THIEF } from './thief.js';
import { ABILITIES_V8_NATURE } from './nature.js';
export const ABILITIES_V8 = Object.assign({}, ABILITIES_V8_SWORD, ABILITIES_V8_MAGE, ABILITIES_V8_NATURE, ABILITIES_V8_GUNNER, ABILITIES_V8_THIEF);
