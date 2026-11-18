// V8: 18 Explore heroes (recruitable NPC characters, unlock: 'explore'), split by class group so they can be edited
// independently. Merged into HEROES / HERO_ORDER at the end of src/data/heroes.js.
import { HEROES_V8_SWORD, ORDER_V8_SWORD } from './sword.js';
import { HEROES_V8_MAGE, ORDER_V8_MAGE } from './mage.js';
import { HEROES_V8_GUNNER, ORDER_V8_GUNNER } from './gunner.js';
import { HEROES_V8_THIEF, ORDER_V8_THIEF } from './thief.js';
import { HEROES_V8_NATURE, ORDER_V8_NATURE } from './nature.js';
export const HEROES_V8 = Object.assign({}, HEROES_V8_SWORD, HEROES_V8_MAGE, HEROES_V8_NATURE, HEROES_V8_GUNNER, HEROES_V8_THIEF);
export const ORDER_V8 = [...ORDER_V8_SWORD, ...ORDER_V8_MAGE, ...ORDER_V8_NATURE, ...ORDER_V8_GUNNER, ...ORDER_V8_THIEF];
