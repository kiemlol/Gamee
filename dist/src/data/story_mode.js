// STORY MODE registry (docs/design/story_territory_worldboss.md §2, §6.1). Pure data, Node-safe.
// A chapter = fixed stages played in order on the Explore map art (scenes/story.js), entered from the Explore page
// (STAGES tab) or the camp bottom-bar Story button (key K). Logic: game/story_mode.js. Chapter 1 data: data/story_ch1.js.
import { CH1_ID, CH1_STAGES, CH1_BY_ID, CH1_PROLOGUE, CH1_EPILOGUE, CH1_CHESTS, CH1_CAST } from './story_ch1.js';
import { CH1_STAGES as _C1, TYPE_TEXT } from './story_ch1.js';
import { CH2_ID, CH2_STAGES, CH2_BY_ID, CH2_PROLOGUE, CH2_EPILOGUE, CH2_CHESTS } from './story_ch2.js';
import { CH3_ID, CH3_STAGES, CH3_BY_ID, CH3_PROLOGUE, CH3_EPILOGUE, CH3_CHESTS } from './story_ch3.js';

/** Rules (numbers the editor may change live: Balance Editor Story tab / Rules tab storyDropRate in config GAME_RULES).
 *  stamina: default stage cost (a stage's own `stamina` wins); refundOnLose: a lost / abandoned stage gives it back;
 *  repeatSun: Gold Tokens on a replay = this x the first-clear Sun; companionRevive: s until a fallen companion is back;
 *  companionHp / companionAtk: companion stats x the lead hero's level-scaled class numbers. */
export const STORY_RULES = { stamina: 1, refundOnLose: true, repeatSun: 0.4, companionRevive: 12, companionHp: 1.25, companionAtk: 0.8 };

/** Chapters: id, title, loc (Explore location id of the village), vol (map page), stages, chests, flag (profile flag set
 *  at the end = Territory unlock, docs §4.1), unlockTerritory (point ids opened later). */
export const CHAPTERS = {
  [CH1_ID]: {
    id: CH1_ID, n: 1, title: 'The Monkeys Behind the Hill', th: 'ฝูงลิงหลังเขา', loc: 'meadow', vol: 1, area: 'Thornback Ridge',
    stages: CH1_STAGES, byId: CH1_BY_ID, prologue: CH1_PROLOGUE, epilogue: CH1_EPILOGUE, chests: CH1_CHESTS, cast: CH1_CAST,
    flag: 'c1Done', unlockTerritory: ['t_orchard', 't_outpost', 't_troop_rock'],
  },
  // docs/design/story_ch2_ch3.md §6.1. requires = the flag of the chapter before; companionMode 'free' (pick / change any
  // time) | 'locked' (re-pick once in the prologue, locked when stage 1 of the chapter is cleared) | 'other' (automatic:
  // the companion who is not a hero yet); heroJoin 'companion' = the chapter's companion joins as a HERO on the first
  // chapter clear (game/story_mode.js grantHero); companionHp / companionAtk override STORY_RULES for this chapter.
  [CH2_ID]: {
    id: CH2_ID, n: 2, title: 'The White Troop of the Glowing Wood', th: 'ฝูงลิงขาวแห่งป่าเรืองแสง', loc: 'meadow', vol: 1, area: 'The Glowing Wood',
    stages: CH2_STAGES, byId: CH2_BY_ID, prologue: CH2_PROLOGUE, epilogue: CH2_EPILOGUE, chests: CH2_CHESTS, cast: CH1_CAST,
    flag: 'c2Done', requires: 'c1Done', companionMode: 'locked', heroJoin: 'companion', trail: '#ff5a4a', unlockTerritory: ['t_glowwood'],
  },
  [CH3_ID]: {
    id: CH3_ID, n: 3, title: 'The Red Giants of the Ruins', th: 'ยักษ์แดงแห่งซากเมืองโบราณ', loc: 'meadow', vol: 1, area: "The Giants' Seat",
    stages: CH3_STAGES, byId: CH3_BY_ID, prologue: CH3_PROLOGUE, epilogue: CH3_EPILOGUE, chests: CH3_CHESTS, cast: CH1_CAST,
    flag: 'c3Done', requires: 'c2Done', companionMode: 'other', heroJoin: 'companion', companionHp: 1.6, companionAtk: 1.0, trail: '#ffa23a',
    unlockTerritory: ['t_ruins_gate', 't_colossus_seat'],
  },
};
export const CHAPTER_ORDER = [CH1_ID, CH2_ID, CH3_ID];
/** Every story stage of every chapter (Balance Editor Story tab / overrides: stage ids are unique across chapters). */
export const ALL_STORY_STAGES = [..._C1, ...CH2_STAGES, ...CH3_STAGES];
/** Chapter id of a stage id ('s14' -> 'c2'). */
export function chapterOfStage(stageId) { for (const id of CHAPTER_ORDER) if (CHAPTERS[id].byId[stageId]) return id; return null; }
/** The number shown on the map pin / card (12..30 for chapters 2-3; chapter 1 = n). */
export const stageNum = (s) => (s ? s.num || s.n : 0);
/** Objective line of a stage (its own `goal`, else the chapter-1 TYPE_TEXT of its type). */
export const stageGoal = (s) => (s && s.goal) || TYPE_TEXT[s && s.type] || 'Clear the stage';

/** Companions (docs §3.1): CPU allies that never take a party slot. base = the hero kit they fight with (basic attack +
 *  bot brain; their own two skills are scripted in game/story_room.js), sprite = their own frames (heroes/<id>_0..3 +
 *  anim/<id>/walk_N), skills (UI text). */
export const COMPANIONS = {
  odo: {
    id: 'odo', name: 'Sergeant Odo', role: 'Tank', base: 'bram', sprite: 'heroes/story_odo', color: '#9ad07a',
    desc: 'The only soldier of Dowbrook. Serious, follows the rules, secretly afraid of monkeys. Holds the front line.',
    skills: [
      { name: 'Shield Wall', cd: 10, desc: 'Raises his shield for 3 s: blocks stones and coconuts in front of him and takes much less damage.' },
      { name: 'Taunt Shout', cd: 20, desc: 'Shouts at the troop: up to 6 nearby monsters attack Odo for 4 s.' },
    ],
    perk: 'Escort: the cart rolls 15% faster while Odo walks beside it.', hero: 'odo', heroName: 'Odo', heroRole: 'Spearman · Dowbrook Guard',
    bossPerk: 'Camp Ballista: winds it 40% faster.',
  },
  nell: {
    id: 'nell', name: 'Nell', role: 'Ranged / Support', base: 'milo', sprite: 'heroes/story_nell', color: '#ff8a6a',
    desc: "The chief's 11-year-old granddaughter. Cheeky, brave, loves animals and knows every shortcut on the hill.",
    skills: [
      { name: 'Pebble Volley', cd: 10, desc: 'Fires 3 pebbles: every monkey hit is stunned for 0.6 s.' },
      { name: 'Banana Decoy', cd: 20, desc: 'Throws a banana: small monkeys run to it for 4 s (not the big ones or the boss).' },
    ],
    perk: 'Chase: the thief stops to catch its breath longer (+10 s to catch it).', hero: 'nell', heroName: 'Nell', heroRole: 'Archer · Ridge Scout',
    bossPerk: 'Camp Ballista: aims it for +20% damage.',
  },
};
export const COMPANION_ORDER = ['odo', 'nell'];
